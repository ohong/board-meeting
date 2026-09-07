import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { MODEL, VOICE_MODEL, PROJECT_ID, validateConfig, pricing, reservation, prepare, readLedger, checkBudget, atomicJson, singleQueuePost, submit, resume, describeError } from './kling.mjs';
import { createFalClient } from '../../director-boardroom-v1/runtime/node_modules/@fal-ai/client/src/index.js';

const config = { shot_id: 'shot1', prompt: '  @Element1 says "Hello, ACME."\nNo edits.  ', start_image_path: 'start.png', duration: 5 };
const probe = () => ({ streams: [{ codec_type: 'video', width: 1280, height: 720, avg_frame_rate: '30/1' }], format: { duration: '5' } });
const withRoot = async fn => { const root = mkdtempSync(resolve(tmpdir(), 'kling-test-')); try { await fn(root); } finally { rmSync(root, { recursive: true, force: true }); } };
function fixture(root, changes = {}, probeImpl = probe) {
  for (const path of ['start.png', 'head.png', 'video.mp4']) writeFileSync(resolve(root, path), path);
  atomicJson(resolve(root, 'config.json'), { ...config, ...changes });
  return prepare(resolve(root, 'config.json'), { probe: probeImpl });
}
const saved = root => JSON.parse(readFileSync(resolve(root, 'runtime/requests/shot1.json')));
const fake = overrides => ({ storage: { async upload() { return 'https://assets.example/image.png'; } }, queue: { async submit() { return { request_id: 'request1' }; } }, ...overrides });

test('strict config rejects unsupported fields, invalid durations, and mixed prompt modes', () => {
  validateConfig(config);
  for (const duration of [2, 16, 3.5, '5', null, true]) assert.throws(() => validateConfig({ ...config, duration }));
  for (const change of [{ model: 'other/model' }, { audio_paths: [] }, { voice_ids: [] }, { aspect_ratio: '16:9' }, { resolution: '1080p' }, { cfg_scale: -0.1 }, { cfg_scale: 1.1 }, { cfg_scale: null }, { generate_audio: 'true' }, { start_image_path: 'https://example.com/x.png' }, { prompt: '' }, { prompt: 'x'.repeat(2501) }, { negative_prompt: 'x'.repeat(2501) }, { multi_prompt: [{ prompt: 'x', duration: 5 }] }]) assert.throws(() => validateConfig({ ...config, ...change }));
  assert.throws(() => validateConfig({ ...config, prompt: undefined }));
});
test('multi prompts use 1–6 integer shots and exact total; elements support original image reuse', () => {
  const multi = { ...config, prompt: undefined, multi_prompt: [{ prompt: 'one', duration: 2 }, { prompt: 'two', duration: 3 }] };
  validateConfig(multi);
  for (const shots of [[], Array(7).fill({ prompt: 'x', duration: 1 }), [{ prompt: 'x', duration: 4 }], [{ prompt: 'x', duration: '5' }], [{ prompt: 'x', duration: 0 }], [{ prompt: 'x', duration: 5, extra: 1 }]]) assert.throws(() => validateConfig({ ...multi, multi_prompt: shots }));
  validateConfig({ ...config, elements: Array(3).fill({ frontal_image_path: 'head.png', reference_image_paths: ['head.png'] }) });
  validateConfig({ ...config, elements: [{ video_path: 'video.mp4', voice_id: 'existing-id' }] });
  assert.throws(() => validateConfig({ ...config, elements: [{ frontal_image_path: 'head.png', reference_image_paths: ['head.png'], voice_id: 'existing-id' }] }), /only on video/);
  assert.throws(() => validateConfig({ ...config, generate_audio: false, elements: [{ video_path: 'video.mp4', voice_id: 'existing-id' }] }), /requires generate_audio/);
  for (const elements of [[{ frontal_image_path: 'head.png' }], [{ frontal_image_path: 'head.png', reference_image_paths: [] }], [{ frontal_image_path: 'head.png', reference_image_paths: Array(4).fill('x.png') }], [{ video_path: 'v.mp4' }, { video_path: 'v.mp4' }], [{ video_path: 'v.mp4', frontal_image_path: 'head.png' }], [{ frontal_image_path: 'head.png', reference_image_paths: ['head.png'], voice_ids: ['x'] }]]) assert.throws(() => validateConfig({ ...config, elements }));
});
test('provider limits allow three image elements plus one video, but reject either count exceeding its limit', () => {
  const images = Array(3).fill({ frontal_image_path: 'head.png', reference_image_paths: ['head.png'] });
  const video = { video_path: 'video.mp4', voice_id: 'existing-id' };
  validateConfig({ ...config, elements: [...images, video] });
  for (const elements of [[...images, images[0]], [...images, video, images[0]]]) {
    assert.throws(() => validateConfig({ ...config, elements }), /Maximum three image elements/);
    assert.throws(() => reservation({ ...config, elements }), /Maximum three image elements/);
  }
  assert.throws(() => validateConfig({ ...config, elements: [...images, video, video] }), /Only one video element/);
});
test('conservative price bounds reserve 10% plus ten cents rounded upward', () => {
  assert.equal(reservation(config), 103);
  assert.equal(reservation({ ...config, generate_audio: false }), 72);
  const elements = [{ frontal_image_path: 'head.png', reference_image_paths: ['head.png'] }];
  assert.equal(reservation({ ...config, elements }), 195);
  assert.equal(reservation({ ...config, elements, generate_audio: false }), 134);
  assert.equal(pricing({ ...config, elements: [{ video_path: 'video.mp4', voice_id: 'voice' }] }).rate_cents_per_second, 39.2);
  assert.equal(reservation({ ...config, elements: [{ video_path: 'video.mp4', voice_id: 'voice' }] }), 226);
});
test('new ledger identity, cap, reservations, and permanent duplicate blocking', async () => withRoot(root => {
  const ledger = readLedger(root);
  assert.equal(ledger.project_id, PROJECT_ID);
  assert.equal(existsSync(resolve(root, 'budget-ledger.json')), false);
  ledger.shots.before = { reserved_cents: 2900 };
  checkBudget(ledger, { shot_id: 'fits', reserved_cents: 100 });
  assert.throws(() => checkBudget(ledger, { shot_id: 'over', reserved_cents: 101 }), /exceeds/);
  assert.throws(() => checkBudget(ledger, { shot_id: 'before', reserved_cents: 1 }), /Duplicate/);
  for (const invalid of [{ cap_cents: 3000, currency: 'USD', shots: {} }, { ...ledger, project_id: 'margin-call-pilot-20260904' }, { ...ledger, model: 'minimax/h3-max/reference-to-video' }, { ...ledger, shots: { bad: { reserved_cents: -10 } } }]) {
    atomicJson(resolve(root, 'budget-ledger.json'), invalid);
    assert.throws(() => readLedger(root));
  }
}));
test('preparation validates all assets without ledger or network writes', async () => withRoot(root => {
  const record = fixture(root, { end_image_path: 'head.png', elements: [{ frontal_image_path: 'head.png', reference_image_paths: ['head.png'] }] });
  assert.equal(record.assets.length, 4);
  assert.equal(record.assets[2].sha256, record.assets[3].sha256);
  assert.equal(record.assets[0].width, 1280);
  assert.equal(record.config.prompt, config.prompt);
  assert.match(record.config_file_sha256, /^[0-9a-f]{64}$/);
  assert.equal(existsSync(resolve(root, 'budget-ledger.json')), false);
  for (const dimensions of [[299, 720], [1280, 299], [400, 1200], [2000, 700]]) assert.throws(() => fixture(root, {}, () => ({ streams: [{ codec_type: 'video', width: dimensions[0], height: dimensions[1] }] })));
  assert.throws(() => fixture(root, {}, () => ({ streams: [] })));
}));
test('actual ffprobe validates a real 16:9 image', async () => withRoot(root => {
  const image = resolve(root, 'real.png');
  execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=black:s=640x360', '-frames:v', '1', image]);
  atomicJson(resolve(root, 'config.json'), { ...config, start_image_path: 'real.png' });
  const record = prepare(resolve(root, 'config.json'));
  assert.equal(record.assets[0].width, 640);
  assert.equal(record.assets[0].height, 360);
}));
test('video limits enforce dimensions duration fps and size', async () => withRoot(root => {
  const element = { elements: [{ video_path: 'video.mp4' }] };
  for (const change of [{ width: 719 }, { height: 2161 }, { avg_frame_rate: '23/1' }, { avg_frame_rate: '61/1' }, { avg_frame_rate: '0/0' }, { duration: '2.99' }, { duration: '10.051' }]) {
    assert.throws(() => fixture(root, element, path => path.endsWith('.mp4') ? { streams: [{ ...probe().streams[0], ...change }], format: { duration: change.duration ?? '5' } } : probe()));
  }
  fixture(root, element);
  writeFileSync(resolve(root, 'start.png'), Buffer.alloc(10 * 1024 * 1024 + 1));
  assert.throws(() => prepare(resolve(root, 'config.json'), { probe }), /file size/);
}));
test('queue guard stops retry after HTTP failure and accepts Request method detection', async () => {
  let calls = 0;
  const guard = singleQueuePost(async () => { calls++; return new Response('{}', { status: 503 }); });
  await guard(new Request(`https://queue.fal.run/${MODEL}`, { method: 'POST' }));
  await assert.rejects(guard(`https://queue.fal.run/${MODEL}`, { method: 'POST' }), /already attempted/);
  assert.equal(calls, 1);
  await assert.rejects(singleQueuePost(async () => { throw new Error('unexpected'); })(`https://queue.fal.run/other/model`, { method: 'POST' }), /Unexpected queue/);
});
test('installed SDK retries cannot deliver a second queue POST', async () => {
  let calls = 0;
  const fal = createFalClient({ credentials: 'local-test-only', fetch: singleQueuePost(async () => { calls++; return new Response(JSON.stringify({ detail: 'Temporary failure' }), { status: 503, headers: { 'content-type': 'application/json' } }); }) });
  await assert.rejects(fal.queue.submit(MODEL, { input: { prompt: 'Local only' } }), /already attempted/);
  assert.equal(calls, 1);
});
test('reservation precedes uploads; duplicate original headshots upload once and exact input persists', async () => withRoot(async root => {
  const record = fixture(root, { elements: [{ frontal_image_path: 'head.png', reference_image_paths: ['head.png'] }] });
  let uploads = 0;
  let submits = 0;
  const fal = fake({ storage: { async upload() { assert.equal(readLedger(root).shots.shot1.reserved_cents, 195); return `https://assets.example/${++uploads}.png`; } }, queue: { async submit(model, { input }) {
    submits++;
    assert.equal(model, MODEL);
    assert.equal(saved(root).state, 'submission_outcome_unknown');
    assert.equal(input.prompt, config.prompt);
    assert.equal(input.duration, '5');
    assert.equal(input.generate_audio, true);
    assert.equal(input.shot_type, 'customize');
    assert.equal(input.elements[0].voice_id, undefined);
    assert.equal(input.elements[0].frontal_image_url, input.elements[0].reference_image_urls[0]);
    return { request_id: 'request1' };
  } } });
  await submit(record, { root, fal });
  assert.equal(uploads, 2);
  assert.equal(submits, 1);
  assert.equal(saved(root).request_id, 'request1');
  assert.match(saved(root).input_sha256, /^[0-9a-f]{64}$/);
  await assert.rejects(submit(record, { root, fal }), /Duplicate/);
}));
test('unknown submission retains reservation and blocks all retries', async () => withRoot(async root => {
  const record = fixture(root);
  let calls = 0;
  const fal = fake({ queue: { async submit() { calls++; throw new Error('Connection lost'); } } });
  await assert.rejects(submit(record, { root, fal }), /Connection lost/);
  assert.equal(saved(root).state, 'submission_outcome_unknown');
  assert.equal(saved(root).last_error.operation, 'submit');
  assert.equal(readLedger(root).shots.shot1.reserved_cents, 103);
  await assert.rejects(submit(record, { root, fal }), /Duplicate/);
  assert.equal(calls, 1);
}));
test('upload failure retains reservation and changed asset cannot reach queue', async () => withRoot(async root => {
  const record = fixture(root);
  writeFileSync(record.assets[0].path, 'changed');
  let calls = 0;
  await assert.rejects(submit(record, { root, fal: fake({ storage: { upload() { calls++; } }, queue: { submit() { calls++; } } }) }), /changed after validation/);
  assert.equal(calls, 0);
  assert.equal(saved(root).state, 'upload_failed');
  assert.equal(readLedger(root).shots.shot1.reserved_cents, 103);
}));
test('over budget, wrong ledger, and altered quote fail before network', async () => withRoot(async root => {
  const record = fixture(root);
  const ledger = readLedger(root);
  ledger.shots.previous = { reserved_cents: 2990 };
  atomicJson(resolve(root, 'budget-ledger.json'), ledger);
  const fal = { storage: { upload() { assert.fail('Network must not run'); } }, queue: { submit() { assert.fail('Network must not run'); } } };
  await assert.rejects(submit(record, { root, fal }), /exceeds/);
  await assert.rejects(submit({ ...record, reserved_cents: 1 }, { root, fal }), /changed/);
  atomicJson(resolve(root, 'budget-ledger.json'), { cap_cents: 3000, currency: 'USD', shots: {} });
  await assert.rejects(submit(record, { root, fal }), /wrong project/);
}));
test('queue response hook persists request ID before SDK parsing finishes', async () => withRoot(async root => {
  const record = fixture(root);
  // Fake storage, real SDK queue, and its transport hook exercise the crash window.
  const output = resolve(root, 'runtime/requests/shot1.json');
  const fal = createFalClient({ credentials: 'local-test-only', fetch: singleQueuePost(async () => new Response(JSON.stringify({ request_id: 'early-id' }), { headers: { 'content-type': 'application/json' } }), async response => {
    const metadata = await response.json();
    record.request_id = metadata.request_id;
    atomicJson(output, record);
    assert.equal(saved(root).request_id, 'early-id');
    throw new Error('SDK interrupted after ID persistence');
  }) });
  fal.storage.upload = async () => 'https://assets.example/start.png';
  await assert.rejects(submit(record, { root, fal }), /interrupted|already attempted/);
  assert.equal(saved(root).request_id, 'early-id');
  assert.equal(saved(root).state, 'submission_outcome_unknown');
}));
test('resume routes only to Kling using saved ID; COMPLETED remains unverified', async () => withRoot(async root => {
  await submit(fixture(root), { root, fal: fake() });
  let calls = 0;
  const fal = { queue: { async status(model, options) { calls++; assert.equal(model, MODEL); assert.equal(options.requestId, 'request1'); return { status: 'COMPLETED' }; } } };
  const result = await resume('status', 'shot1', { root, fal });
  assert.equal(result.generation_outcome, 'unverified');
  assert.match(result.note, /unverified/);
  const record = saved(root);
  atomicJson(resolve(root, 'runtime/requests/shot1.json'), { ...record, model: 'minimax/h3-max/reference-to-video' });
  await assert.rejects(resume('status', 'shot1', { root, fal }), /mismatch/);
  assert.equal(calls, 1);
}));
test('download stores result, bytes, and hash; repeated download makes no calls', async () => withRoot(async root => {
  await submit(fixture(root), { root, fal: fake() });
  let calls = 0;
  const fal = { queue: { async result(model, options) { calls++; assert.equal(model, MODEL); assert.equal(options.requestId, 'request1'); return { data: { video: { url: 'https://assets.example/video.mp4' } } }; } } };
  const fetchImpl = async (url, options) => { calls++; assert.equal(options.method, 'GET'); return new Response('mock-video-bytes'); };
  await resume('download', 'shot1', { root, fal, fetchImpl });
  assert.equal(saved(root).generation_outcome, 'succeeded');
  assert.equal(saved(root).output_bytes, 16);
  assert.ok(saved(root).result.data.video.url);
  assert.equal((await resume('download', 'shot1', { root, fal, fetchImpl })).already_downloaded, true);
  assert.equal(calls, 2);
}));
test('provider failure persists structured redacted details and preserves reservation', async () => withRoot(async root => {
  await submit(fixture(root), { root, fal: fake() });
  const previous = process.env.FAL_KEY;
  process.env.FAL_KEY = 'secret-test-value';
  try {
    const body = { detail: [{ type: 'content_policy_violation', msg: 'secret-test-value failure' }], authorization: 'Key other-secret' };
    const fal = createFalClient({ credentials: 'local-test-only', fetch: async (_, options) => { assert.equal(options.method, 'GET'); return new Response(JSON.stringify(body), { status: 422, headers: { 'content-type': 'application/json' } }); } });
    await assert.rejects(resume('download', 'shot1', { root, fal }), /HTTP 422.*content_policy_violation/);
    assert.equal(saved(root).last_error.http_status, 422);
    assert.equal(saved(root).generation_outcome, 'failed');
    assert.equal(saved(root).last_error.body.authorization, '[REDACTED]');
    assert.doesNotMatch(JSON.stringify(saved(root)), /secret-test-value|other-secret/);
    assert.equal(readLedger(root).shots.shot1.reserved_cents, 103);
  } finally { if (previous === undefined) delete process.env.FAL_KEY; else process.env.FAL_KEY = previous; }
}));
test('read-only transport rejects POST and error fallback remains useful', async () => {
  await assert.rejects(singleQueuePost(async () => { assert.fail(); }, undefined, { readOnly: true })(`https://queue.fal.run/${MODEL}`, { method: 'POST' }), /GET/);
  assert.match(describeError({ name: 'ApiError', message: '', status: 503, body: { error: 'provider unavailable' } }, 'status').message, /HTTP 503.*provider unavailable/);
});

const voiceConfig = { shot_id: 'voice1', model: VOICE_MODEL, audio_path: 'voice.wav' };
function voiceFixture(root, changes = {}, duration = 5) {
  writeFileSync(resolve(root, 'voice.wav'), 'mock-audio');
  atomicJson(resolve(root, 'voice-config.json'), { ...voiceConfig, ...changes });
  return prepare(resolve(root, 'voice-config.json'), { probe: () => ({ streams: [{ codec_type: 'audio', duration: String(duration) }], format: { duration: '100' } }) });
}
const savedVoice = root => JSON.parse(readFileSync(resolve(root, 'runtime/requests/voice1.json')));
test('voice config uses only local MP3/WAV and 5–30 seconds with two-cent reservation', async () => withRoot(root => {
  const record = voiceFixture(root);
  assert.equal(record.model, VOICE_MODEL);
  assert.equal(record.assets[0].slot, 'voice_url');
  assert.equal(record.reserved_cents, 2);
  assert.equal(record.pricing.estimated_cents, 0.7);
  assert.equal(record.assets[0].duration_seconds, 5);
  validateConfig({ shot_id: 'voice1', audio_path: 'voice.wav' });
  for (const duration of [4.99, 30.01, NaN]) assert.throws(() => voiceFixture(root, {}, duration), /5–30/);
  for (const change of [{ prompt: 'x' }, { duration: 5 }, { voice_url: 'https://example.com/audio.mp3' }, { audio_path: 'https://example.com/voice.wav' }, { start_image_path: 'start.png' }]) assert.throws(() => validateConfig({ ...voiceConfig, ...change }));
  voiceFixture(root);
  writeFileSync(resolve(root, 'voice.m4a'), 'audio');
  atomicJson(resolve(root, 'voice-config.json'), { ...voiceConfig, audio_path: 'voice.m4a' });
  assert.throws(() => prepare(resolve(root, 'voice-config.json'), { probe }), /MP3 or WAV/);
}));
test('voice creation and video share cap while preserving model-specific request routing', async () => withRoot(async root => {
  await submit(fixture(root), { root, fal: fake() });
  const ledgerBefore = readLedger(root);
  const previousEntry = structuredClone(ledgerBefore.shots.shot1);
  let queueCalls = 0;
  await submit(voiceFixture(root), { root, fal: fake({ queue: { async submit(model, { input }) {
    queueCalls++;
    assert.equal(model, VOICE_MODEL);
    assert.deepEqual(input, { voice_url: 'https://assets.example/image.png' });
    assert.equal(readLedger(root).shots.voice1.reserved_cents, 2);
    return { request_id: 'voice-request' };
  } } }) });
  assert.deepEqual(readLedger(root).shots.shot1, previousEntry);
  assert.equal(readLedger(root).model, MODEL);
  assert.equal(readLedger(root).shots.voice1.model, VOICE_MODEL);
  assert.equal(savedVoice(root).model, VOICE_MODEL);
  const fal = { queue: {
    async status(model, options) { assert.equal(model, VOICE_MODEL); assert.equal(options.requestId, 'voice-request'); return { status: 'COMPLETED' }; },
    async result(model, options) { assert.equal(model, VOICE_MODEL); assert.equal(options.requestId, 'voice-request'); return { data: { voice_id: 'native-voice-id' } }; },
  } };
  assert.equal((await resume('status', 'voice1', { root, fal })).generation_outcome, 'unverified');
  assert.equal((await resume('result', 'voice1', { root, fal })).voice_id, 'native-voice-id');
  assert.equal(savedVoice(root).generation_outcome, 'succeeded');
  assert.equal((await resume('download', 'voice1', { root, fal: {} })).already_retrieved, true);
  await assert.rejects(submit(voiceFixture(root), { root, fal }), /Duplicate/);
  assert.equal(queueCalls, 1);
}));
test('voice transport permits only selected voice endpoint and cannot retry a POST', async () => {
  let calls = 0;
  const fal = createFalClient({ credentials: 'local-test-only', fetch: singleQueuePost(async () => { calls++; return new Response('{}', { status: 503 }); }, undefined, { model: VOICE_MODEL }) });
  await assert.rejects(fal.queue.submit(VOICE_MODEL, { input: { voice_url: 'https://assets.example/voice.wav' } }), /already attempted/);
  assert.equal(calls, 1);
  await assert.rejects(singleQueuePost(async () => assert.fail(), undefined, { model: VOICE_MODEL })(`https://queue.fal.run/${MODEL}`, { method: 'POST' }), /Unexpected/);
});
test('unknown voice outcome retains reservation, and cap blocks voice uploads', async () => withRoot(async root => {
  const record = voiceFixture(root);
  await assert.rejects(submit(record, { root, fal: fake({ queue: { async submit() { throw new Error('Unknown voice outcome'); } } }) }), /Unknown voice/);
  assert.equal(savedVoice(root).state, 'submission_outcome_unknown');
  assert.equal(readLedger(root).shots.voice1.reserved_cents, 2);
  const ledger = readLedger(root);
  ledger.shots.previous = { reserved_cents: 2997, model: MODEL };
  atomicJson(resolve(root, 'budget-ledger.json'), ledger);
  await assert.rejects(submit(voiceFixture(root, { shot_id: 'voice2' }), { root, fal: { storage: { upload() { assert.fail('No upload allowed'); } } } }), /exceeds/);
}));
test('video element forwards existing voice and uses conservative voice rate', async () => withRoot(async root => {
  const record = fixture(root, { elements: [{ video_path: 'video.mp4', voice_id: 'native-voice-id' }] });
  assert.equal(record.reserved_cents, 226);
  await submit(record, { root, fal: fake({ queue: { async submit(model, { input }) {
    assert.equal(model, MODEL);
    assert.deepEqual(input.elements, [{ video_url: 'https://assets.example/image.png', voice_id: 'native-voice-id' }]);
    return { request_id: 'video-with-voice' };
  } } }) });
}));
