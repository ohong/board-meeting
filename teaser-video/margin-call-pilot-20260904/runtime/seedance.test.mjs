import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODEL, H3_MODEL, prepare, h3Pricing, reservation, validateConfig, readLedger, checkBudget, singleQueuePost, submit, atomicJson, resume, describeError } from './seedance.mjs';
import { createFalClient } from '../../director-boardroom-v1/runtime/node_modules/@fal-ai/client/src/index.js';

const config = { shot_id: 'test-shot', prompt: 'A quiet boardroom.', image_paths: ['/image.png'], duration: 10, resolution: '720p', aspect_ratio: '16:9' };
const makeRecord = (id = 'test-shot') => ({ shot_id: id, config: { ...config, shot_id: id }, assets: [], reserved_cents: reservation(config) });
const withRoot = async (fn) => {
  const root = mkdtempSync(resolve(dirname(fileURLToPath(import.meta.url)), '.test-'));
  try { await fn(root); } finally { rmSync(root, { recursive: true, force: true }); }
};
test('explicit duration and fixed output constraints', () => {
  validateConfig(config);
  for (const duration of ['auto', 3, 31, 4.5, true, null]) assert.throws(() => validateConfig({ ...config, duration }));
  assert.throws(() => validateConfig({ ...config, resolution: '1080p' }));
  assert.throws(() => validateConfig({ ...config, image_paths: [] }));
  assert.equal(reservation(config), 525);
  assert.equal(reservation({ ...config, resolution: '480p' }), 252);
  assert.equal(reservation(config, 10), 628);
});
test('hard budget cap and duplicate shot protection', () => {
  const ledger = { shots: { existing: { reserved_cents: 2500 } } };
  assert.throws(() => checkBudget(ledger, makeRecord()));
  assert.throws(() => checkBudget(ledger, { shot_id: 'existing', reserved_cents: 10 }));
  checkBudget(ledger, { shot_id: 'fits', reserved_cents: 500 });
});
test('queue guard blocks a second network POST after an HTTP error', async () => {
  let calls = 0;
  const guarded = singleQueuePost(async () => { calls++; return new Response('{}', { status: 503 }); });
  await guarded('https://queue.fal.run/bytedance/seedance-2.5/reference-to-video', { method: 'POST' });
  await assert.rejects(guarded('https://queue.fal.run/bytedance/seedance-2.5/reference-to-video', { method: 'POST' }), /already attempted/);
  assert.equal(calls, 1);
});
test('installed SDK cannot retry a failed queue POST through the guard', async () => {
  let calls = 0;
  const fal = createFalClient({ credentials: 'local-test-only', fetch: singleQueuePost(async () => {
    calls++;
    return new Response(JSON.stringify({ detail: 'Temporary failure' }), { status: 503, headers: { 'content-type': 'application/json' } });
  }) });
  await assert.rejects(fal.queue.submit('bytedance/seedance-2.5/reference-to-video', { input: { prompt: 'Local test' } }), /already attempted/);
  assert.equal(calls, 1);
});
test('reservation survives unknown submit outcome and blocks a second submission', async () => withRoot(async root => {
  let calls = 0;
  const fal = { storage: { upload() { throw new Error('Unexpected upload'); } }, queue: { async submit() { calls++; throw new Error('Connection lost'); } } };
  await assert.rejects(submit(makeRecord(), { root, fal }), /Connection lost/);
  assert.equal(readLedger(root).shots['test-shot'].reserved_cents, 525);
  const saved = JSON.parse(readFileSync(resolve(root, 'runtime/requests/test-shot.json')));
  assert.equal(saved.state, 'submission_outcome_unknown');
  await assert.rejects(submit(makeRecord(), { root, fal }), /Duplicate/);
  assert.equal(calls, 1);
}));
test('successful submission persists ID and queue metadata, without polling', async () => withRoot(async root => {
  let calls = 0;
  const fal = { queue: { async submit() { calls++; return { request_id: 'saved-id', status: 'IN_QUEUE', status_url: 'https://queue.fal.run/status' }; } } };
  const result = await submit(makeRecord(), { root, fal });
  assert.equal(result.request_id, 'saved-id');
  const saved = JSON.parse(readFileSync(resolve(root, 'runtime/requests/test-shot.json')));
  assert.equal(saved.request_id, 'saved-id');
  assert.equal(saved.input.duration, '10');
  assert.equal(saved.input.generate_audio, true);
  assert.equal(saved.input.bitrate_mode, 'high');
  assert.equal(saved.queue_metadata.status, 'IN_QUEUE');
  assert.equal(calls, 1);
}));
test('over-budget submission makes no network call', async () => withRoot(async root => {
  atomicJson(resolve(root, 'budget-ledger.json'), { cap_cents: 3000, currency: 'USD', shots: { previous: { reserved_cents: 2500 } } });
  let calls = 0;
  await assert.rejects(submit(makeRecord(), { root, fal: { queue: { submit() { calls++; } } } }), /exceeds/);
  assert.equal(calls, 0);
}));
test('upload failure cannot trigger queue submission', async () => withRoot(async root => {
  let calls = 0;
  const record = makeRecord();
  record.assets = [{ path: resolve(root, 'missing.png') }];
  await assert.rejects(submit(record, { root, fal: { queue: { submit() { calls++; } } } }));
  assert.equal(calls, 0);
  assert.equal(readLedger(root).shots['test-shot'].reserved_cents, 525);
}));
test('SDK 422 with blank message persists full detail and retains budget', async () => withRoot(async root => {
  const body = { detail: [{ type: 'content_policy_violation', loc: ['body', 'image_urls'], msg: 'partner_validation_failed' }] };
  atomicJson(resolve(root, 'runtime/requests/test-shot.json'), { ...makeRecord(), request_id: 'existing-id', state: 'submitted' });
  atomicJson(resolve(root, 'budget-ledger.json'), { cap_cents: 3000, currency: 'USD', shots: { 'test-shot': { reserved_cents: 525 } } });
  let calls = 0;
  const fal = createFalClient({ credentials: 'local-test-only', fetch: async (url, options) => {
    calls++;
    assert.equal(options.method, 'GET');
    assert.match(url, /existing-id/);
    return new Response(JSON.stringify(body), { status: 422, headers: { 'content-type': 'application/json' } });
  } });
  await assert.rejects(resume('download', 'test-shot', { root, fal }), /HTTP 422.*content_policy_violation.*image_urls.*partner_validation_failed/);
  const saved = JSON.parse(readFileSync(resolve(root, 'runtime/requests/test-shot.json')));
  assert.deepEqual(saved.last_error.body, body);
  assert.equal(saved.last_error.http_status, 422);
  assert.equal(saved.generation_outcome, 'failed');
  assert.equal(readLedger(root).shots['test-shot'].reserved_cents, 525);
  assert.equal(calls, 1);
}));
test('COMPLETED queue status explicitly leaves generation unverified', async () => withRoot(async root => {
  atomicJson(resolve(root, 'runtime/requests/test-shot.json'), { ...makeRecord(), request_id: 'existing-id', state: 'submitted' });
  const result = await resume('status', 'test-shot', { root, fal: { queue: { async status() { return { status: 'COMPLETED' }; } } } });
  assert.equal(result.generation_outcome, 'unverified');
  assert.match(result.note, /Generation success is unverified/);
}));
test('error summary has a useful fallback for empty messages', () => {
  const result = describeError({ name: 'ApiError', message: '', status: 503, body: { error: 'provider unavailable' } }, 'status');
  assert.equal(result.message, 'status failed (HTTP 503): provider unavailable');
});

const h3Config = { ...config, model: H3_MODEL, resolution: '768P' };
test('H3 validates its exact schema and reference limits', () => {
  validateConfig(h3Config);
  for (const duration of [4, 16, 5.5, '10', null, true]) assert.throws(() => validateConfig({ ...h3Config, duration }));
  for (const change of [
    { model: 'unknown/model' }, { resolution: '720p' }, { prompt: 'x'.repeat(50001) },
    { image_paths: Array(10).fill('x.png') }, { video_paths: Array(4).fill('x.mp4') },
    { audio_paths: Array(4).fill('x.wav') }, { image_paths: [], audio_paths: ['x.wav'] },
    { image_paths: Array(9).fill('x.png'), video_paths: Array(3).fill('x.mp4'), audio_paths: ['x.wav'] },
    { prompt_expansion_mode: 'quality' }, { enable_safety_checker: false }, { bitrate_mode: 'high' },
  ]) assert.throws(() => validateConfig({ ...h3Config, ...change }));
});
test('H3 pooled reference pricing includes image, video, and audio tokens', () => {
  const assets = [{ kind: 'image', width: 2048, height: 2048 }, { kind: 'audio', duration_seconds: 10 }, { kind: 'video', duration_seconds: 5 }];
  const price = h3Pricing(h3Config, assets);
  assert.equal(price.reference_tokens, 42191);
  assert.equal(price.billable_reference_tokens, 38095);
  assert.equal(price.reserved_cents, 182);
  assert.equal(reservation(h3Config), 98);
  assert.equal(reservation({ ...h3Config, resolution: '480P' }), 65);
  assert.equal(reservation({ ...h3Config, resolution: '480P' }, assets), 99);
  assert.equal(h3Pricing(h3Config, assets.slice(0, 1)).billable_reference_tokens, 0);
  assert.throws(() => h3Pricing(h3Config, [{ kind: 'image' }]), /dimensions/);
});
test('H3 preparation measures image dimensions with real ffprobe and never writes a ledger', async () => withRoot(async root => {
  const imagePath = resolve(root, 'pixel.png');
  writeFileSync(imagePath, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRusAAAAASUVORK5CYII=', 'base64'));
  const configPath = resolve(root, 'shot.json');
  atomicJson(configPath, { ...h3Config, image_paths: ['pixel.png'] });
  const record = prepare(configPath);
  assert.equal(record.assets[0].width, 1);
  assert.equal(record.assets[0].height, 1);
  assert.equal(record.pricing.reference_tokens, 1 / 1024);
  assert.equal(record.model, H3_MODEL);
  assert.equal(existsSync(resolve(root, 'budget-ledger.json')), false);
  assert.equal(existsSync(resolve(root, 'runtime/requests')), false);
  atomicJson(configPath, { ...config, image_paths: ['pixel.png'] });
  assert.equal(prepare(configPath).model, MODEL);
}));
test('H3 checks media length separately per modality before any upload', async () => withRoot(async root => {
  for (const name of ['image.png', 'video.mp4', 'audio.wav']) writeFileSync(resolve(root, name), 'mock-media');
  const configPath = resolve(root, 'shot.json');
  const mediaConfig = { ...h3Config, image_paths: ['image.png'], video_paths: ['video.mp4'], audio_paths: ['audio.wav'] };
  atomicJson(configPath, mediaConfig);
  const probe = () => ({ streams: [{ codec_type: 'video', width: 1024, height: 1024 }], format: { duration: '15' } });
  assert.equal(prepare(configPath, { probe }).assets.length, 3);
  for (const seconds of [1.99, 15.01, NaN]) assert.throws(() => prepare(configPath, { probe: () => ({ ...probe(), format: { duration: seconds } }) }), /duration/);
  atomicJson(configPath, { ...mediaConfig, video_paths: ['video.mp4', 'video.mp4'] });
  assert.throws(() => prepare(configPath, { probe }), /Combined video/);
  assert.equal(existsSync(resolve(root, 'budget-ledger.json')), false);
}));
test('H3 submission maps reference URL fields and preserves integer duration', async () => withRoot(async root => {
  writeFileSync(resolve(root, 'image.png'), 'mock-image');
  atomicJson(resolve(root, 'shot.json'), { ...h3Config, image_paths: ['image.png'] });
  const record = prepare(resolve(root, 'shot.json'), { probe: () => ({ streams: [{ codec_type: 'video', width: 1024, height: 1024 }] }) });
  let calls = 0;
  const fal = { storage: { async upload() { return 'https://example.test/image.png'; } }, queue: { async submit(model, { input }) {
    calls++;
    assert.equal(model, H3_MODEL);
    assert.deepEqual(input, { prompt: config.prompt, duration: 10, resolution: '768P', aspect_ratio: '16:9', prompt_expansion_mode: 'balanced', enable_safety_checker: true, reference_image_urls: ['https://example.test/image.png'] });
    return { request_id: 'h3-id' };
  } } };
  await submit(record, { root, fal });
  assert.equal(calls, 1);
  assert.equal(JSON.parse(readFileSync(resolve(root, 'runtime/requests/test-shot.json'))).model, H3_MODEL);
  assert.equal(readLedger(root).shots['test-shot'].reserved_cents, 98);
}));
test('status and result route by saved model, with Seedance fallback for old records', async () => withRoot(async root => {
  for (const savedModel of [undefined, MODEL, H3_MODEL]) {
    atomicJson(resolve(root, 'runtime/requests/test-shot.json'), { ...makeRecord(), model: savedModel, request_id: 'saved-id' });
    const calls = [];
    const fal = { queue: {
      async status(model) { calls.push(model); return { status: 'COMPLETED' }; },
      async result(model) { calls.push(model); return { data: { video: { url: 'https://example.test/output.mp4' } } }; },
    } };
    await resume('status', 'test-shot', { root, fal });
    await resume('download', 'test-shot', { root, fal, fetchImpl: async () => new Response('mock-video') });
    assert.deepEqual(calls, [savedModel ?? MODEL, savedModel ?? MODEL]);
  }
}));
