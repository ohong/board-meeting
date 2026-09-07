import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { createFalClient } from '../../director-boardroom-v1/runtime/node_modules/@fal-ai/client/src/index.js';
import {
  CAP_CENTS, IMAGE_MODEL, REFERENCE_MODEL, atomicJson, checkBudget,
  prepare, pricing, readLedger, resume, singleQueuePost, submit, validateConfig,
} from './shot-runner.mjs';

const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRusAAAAASUVORK5CYII=', 'base64');
const imageConfig = {
  shot_id: 'image-shot', model: IMAGE_MODEL, prompt: 'A slow push into the room.',
  image_path: 'first.png', duration: 10, resolution: '768P',
};
const referenceConfig = {
  shot_id: 'reference-shot', model: REFERENCE_MODEL, prompt: 'Image 1 speaks with the voice cadence from Audio 1.',
  image_paths: ['first.png'], audio_paths: [], duration: 10, resolution: '768P',
};
const withRoot = async fn => {
  const root = mkdtempSync(resolve(tmpdir(), 'shot-runner-test-'));
  try { await fn(root); } finally { rmSync(root, { recursive: true, force: true }); }
};
const saveConfig = (root, config) => {
  writeFileSync(resolve(root, 'first.png'), pixel);
  const path = resolve(root, 'shot.json');
  atomicJson(path, config);
  return path;
};

test('the two modes use disjoint, strict input schemas', () => {
  validateConfig(imageConfig);
  validateConfig(referenceConfig);
  for (const duration of [4, 16, 5.5, '10']) assert.throws(() => validateConfig({ ...imageConfig, duration }));
  for (const change of [
    { resolution: '480P' }, { model: 'other/model' }, { image_paths: ['x.png'] },
    { prompt_expansion_mode: 'quality' }, { enable_safety_checker: false },
  ]) assert.throws(() => validateConfig({ ...imageConfig, ...change }));
  for (const change of [
    { image_paths: [] }, { image_paths: Array(10).fill('x.png') },
    { audio_paths: Array(4).fill('x.wav') }, { image_path: 'x.png' },
  ]) assert.throws(() => validateConfig({ ...referenceConfig, ...change }));
});

test('pricing reserves 768P output and pooled reference tokens conservatively', () => {
  assert.deepEqual(pricing(imageConfig), {
    rate_cents_per_second: 8,
    reference_tokens: 0,
    included_reference_tokens: 0,
    billable_reference_tokens: 0,
    reference_cents_per_1000_tokens: 0,
    estimated_cents: 80,
    reserved_cents: 98,
    buffer: '10% plus $0.10',
  });
  const result = pricing(referenceConfig, [
    { kind: 'image', width: 2048, height: 2048 },
    { kind: 'audio', duration_seconds: 10 },
  ]);
  assert.equal(result.reference_tokens, 4896);
  assert.equal(result.billable_reference_tokens, 800);
  assert.equal(result.estimated_cents, 81.6);
  assert.equal(result.reserved_cents, 100);
});

test('dry preparation hashes and measures first and optional last frames without writes', async () => withRoot(async root => {
  writeFileSync(resolve(root, 'last.png'), pixel);
  const path = saveConfig(root, { ...imageConfig, end_image_path: 'last.png' });
  const record = prepare(path);
  assert.deepEqual(record.assets.map(asset => asset.role), ['first_frame', 'last_frame']);
  assert.deepEqual(record.assets.map(asset => [asset.width, asset.height]), [[1, 1], [1, 1]]);
  assert.equal(record.reserved_cents, 98);
  assert.equal(existsSync(resolve(root, 'budget-ledger.json')), false);
  assert.equal(existsSync(resolve(root, 'requests')), false);
}));

test('the $15 ledger and durable shot IDs block duplicate or excess submissions', () => {
  assert.equal(CAP_CENTS, 1500);
  const ledger = { shots: { used: { reserved_cents: 1400 } } };
  assert.throws(() => checkBudget(ledger, { shot_id: 'next', reserved_cents: 101 }), /\$15 cap/);
  assert.throws(() => checkBudget(ledger, { shot_id: 'used', reserved_cents: 1 }), /Duplicate/);
  assert.doesNotThrow(() => checkBudget(ledger, { shot_id: 'next', reserved_cents: 100 }));
});

test('queue transport permits only one POST even when the SDK would retry', async () => {
  let calls = 0;
  const fal = createFalClient({
    credentials: 'test-only',
    fetch: singleQueuePost(async () => {
      calls++;
      return new Response(JSON.stringify({ detail: 'temporary failure' }), {
        status: 503, headers: { 'content-type': 'application/json' },
      });
    }),
  });
  await assert.rejects(fal.queue.submit(IMAGE_MODEL, { input: { prompt: 'test' } }), /already attempted/);
  assert.equal(calls, 1);
});

test('unknown submit outcome retains budget and permanently blocks the same ID', async () => withRoot(async root => {
  const record = prepare(saveConfig(root, imageConfig));
  let calls = 0;
  const fal = {
    storage: { async upload() { return 'https://example.test/first.png'; } },
    queue: { async submit() { calls++; throw new Error('connection lost'); } },
  };
  await assert.rejects(submit(record, { root, fal }), /connection lost/);
  assert.equal(readLedger(root).shots['image-shot'].reserved_cents, 98);
  const saved = JSON.parse(readFileSync(resolve(root, 'requests/image-shot.json')));
  assert.equal(saved.state, 'submission_outcome_unknown');
  await assert.rejects(submit(prepare(resolve(root, 'shot.json')), { root, fal }), /Duplicate/);
  assert.equal(calls, 1);
}));

test('image submission maps exact first and last frame fields and stops after submit', async () => withRoot(async root => {
  writeFileSync(resolve(root, 'last.png'), pixel);
  const record = prepare(saveConfig(root, { ...imageConfig, end_image_path: 'last.png', seed: 42 }));
  const uploaded = [];
  const fal = {
    storage: { async upload(file) { uploaded.push(file.name); return `https://example.test/${file.name}`; } },
    queue: { async submit(model, { input }) {
      assert.equal(model, IMAGE_MODEL);
      assert.deepEqual(input, {
        prompt: imageConfig.prompt, duration: 10, resolution: '768P',
        prompt_expansion_mode: 'balanced', enable_safety_checker: true, seed: 42,
        image_url: 'https://example.test/first.png', end_image_url: 'https://example.test/last.png',
      });
      return { request_id: 'image-request-id', status: 'IN_QUEUE' };
    } },
  };
  const result = await submit(record, { root, fal });
  assert.deepEqual(uploaded, ['first.png', 'last.png']);
  assert.equal(result.request_id, 'image-request-id');
  assert.equal(JSON.parse(readFileSync(result.record_path)).state, 'submitted');
}));

test('reference submission maps image and voice references', async () => withRoot(async root => {
  const path = saveConfig(root, { ...referenceConfig, audio_paths: ['voice.wav'] });
  const original = JSON.parse(readFileSync(path));
  // Replace only ffprobe-facing audio with a real two-second fixture.
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=2', resolve(root, 'voice.wav')]);
  atomicJson(path, original);
  const record = prepare(path);
  const fal = {
    storage: { async upload(file) { return `https://example.test/${file.name}`; } },
    queue: { async submit(model, { input }) {
      assert.equal(model, REFERENCE_MODEL);
      assert.deepEqual(input.reference_image_urls, ['https://example.test/first.png']);
      assert.deepEqual(input.reference_audio_urls, ['https://example.test/voice.wav']);
      assert.equal(input.aspect_ratio, '16:9');
      return { request_id: 'reference-request-id' };
    } },
  };
  assert.equal((await submit(record, { root, fal })).request_id, 'reference-request-id');
}));

test('status and download use the saved model and never submit', async () => withRoot(async root => {
  const record = { ...prepare(saveConfig(root, imageConfig)), request_id: 'saved-request', state: 'submitted' };
  atomicJson(resolve(root, 'requests/image-shot.json'), record);
  const calls = [];
  const fal = { queue: {
    async status(model) { calls.push(['status', model]); return { status: 'COMPLETED' }; },
    async result(model) { calls.push(['result', model]); return { data: { video: { url: 'https://example.test/output.mp4' } } }; },
  } };
  const status = await resume('status', 'image-shot', { root, fal });
  assert.equal(status.generation_outcome, 'unverified');
  assert.match(status.note, /Run download/);
  const download = await resume('download', 'image-shot', {
    root, fal, fetchImpl: async () => new Response('mock-video'),
  });
  assert.equal(readFileSync(download.output_path, 'utf8'), 'mock-video');
  assert.deepEqual(calls, [['status', IMAGE_MODEL], ['result', IMAGE_MODEL]]);
  assert.equal((await resume('download', 'image-shot', { root, fal })).already_downloaded, true);
}));
