import { readFileSync, writeFileSync, renameSync, mkdirSync, openSync, closeSync, fsyncSync, unlinkSync, existsSync } from 'node:fs';
import { dirname, resolve, basename, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createFalClient } from '../../director-boardroom-v1/runtime/node_modules/@fal-ai/client/src/index.js';

export const MODEL = 'fal-ai/kling-video/v3/pro/image-to-video';
export const VOICE_MODEL = 'fal-ai/kling-video/create-voice';
const MODELS = [MODEL, VOICE_MODEL];
function modelFor(config) { return config.model ?? (Object.hasOwn(config, 'audio_path') ? VOICE_MODEL : MODEL); }
export const PROJECT_ID = 'margin-call-kling3-20260904';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CAP_CENTS = 3000;
const now = () => new Date().toISOString();
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const readJson = path => JSON.parse(readFileSync(path, 'utf8'));
const check = (condition, message) => { if (!condition) throw new Error(message); };
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const localPath = value => typeof value === 'string' && value.trim().length > 0 && !/^[a-z][a-z0-9+.-]*:/i.test(value);
const validId = value => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(value);
const TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.flac': 'audio/flac', '.ogg': 'audio/ogg' };
function onlyKeys(value, keys, label) {
  check(object(value), `${label} must be an object`);
  for (const key of Object.keys(value)) check(keys.includes(key), `Unsupported ${label} key: ${key}`);
}
function prompt(value, label = 'prompt') { check(typeof value === 'string' && value.trim().length > 0 && [...value].length <= 2500, `${label} must contain 1–2500 characters`); }
export function validateConfig(config) {
  check(object(config), 'Config must be an object');
  check(MODELS.includes(modelFor(config)), 'Unsupported model');
  if (modelFor(config) === VOICE_MODEL) {
    onlyKeys(config, ['shot_id', 'model', 'audio_path'], 'voice config');
    check(validId(config.shot_id), 'Invalid shot_id');
    check(localPath(config.audio_path), 'audio_path must be a local audio file');
    return;
  }
  onlyKeys(config, ['shot_id', 'model', 'start_image_path', 'end_image_path', 'elements', 'prompt', 'multi_prompt', 'duration', 'generate_audio', 'shot_type', 'negative_prompt', 'cfg_scale'], 'config');
  check(validId(config.shot_id), 'Invalid shot_id');
  check(config.model === undefined || config.model === MODEL, 'Unsupported model');
  check(localPath(config.start_image_path), 'start_image_path must be a local original image');
  check(config.end_image_path === undefined || localPath(config.end_image_path), 'end_image_path must be a local image');
  check(Number.isInteger(config.duration) && config.duration >= 3 && config.duration <= 15, 'duration must be an explicit integer from 3 to 15');
  check(config.generate_audio === undefined || typeof config.generate_audio === 'boolean', 'generate_audio must be boolean');
  check(config.shot_type === undefined || ['customize', 'intelligent'].includes(config.shot_type), 'Invalid shot_type');
  check(config.cfg_scale === undefined || (Number.isFinite(config.cfg_scale) && config.cfg_scale >= 0 && config.cfg_scale <= 1), 'cfg_scale must be from 0 to 1');
  check(config.negative_prompt === undefined || (typeof config.negative_prompt === 'string' && [...config.negative_prompt].length <= 2500), 'negative_prompt exceeds 2500 characters or is not text');
  check((config.prompt !== undefined) !== (config.multi_prompt !== undefined), 'Provide exactly one of prompt or multi_prompt');
  if (config.prompt !== undefined) prompt(config.prompt);
  else {
    check(Array.isArray(config.multi_prompt) && config.multi_prompt.length >= 1 && config.multi_prompt.length <= 6, 'multi_prompt requires 1–6 shots');
    for (const shot of config.multi_prompt) {
      onlyKeys(shot, ['prompt', 'duration'], 'multi_prompt shot');
      prompt(shot.prompt, 'multi_prompt prompt');
      check(Number.isInteger(shot.duration) && shot.duration >= 1 && shot.duration <= 15, 'Each multi_prompt duration must be an integer from 1 to 15');
    }
    check(config.multi_prompt.reduce((sum, shot) => sum + shot.duration, 0) === config.duration, 'multi_prompt durations must sum to duration');
  }
  check(config.elements === undefined || Array.isArray(config.elements), 'elements must be an array');
  let videos = 0;
  let images = 0;
  for (const element of config.elements ?? []) {
    onlyKeys(element, ['frontal_image_path', 'reference_image_paths', 'video_path', 'voice_id'], 'element');
    check(element.voice_id === undefined || (typeof element.voice_id === 'string' && element.voice_id.trim().length > 0), 'voice_id must be an existing nonempty ID');
    check(element.voice_id === undefined || config.generate_audio !== false, 'voice_id requires generate_audio enabled');
    if (element.video_path !== undefined) {
      check(localPath(element.video_path), 'video_path must be local');
      check(element.frontal_image_path === undefined && element.reference_image_paths === undefined, 'Video elements cannot include image paths');
      videos++;
    } else {
      check(element.voice_id === undefined, 'voice_id is supported only on video elements');
      check(localPath(element.frontal_image_path), 'Image elements require frontal_image_path');
      check(Array.isArray(element.reference_image_paths) && element.reference_image_paths.length >= 1 && element.reference_image_paths.length <= 3 && element.reference_image_paths.every(localPath), 'Image elements require 1–3 local reference_image_paths');
      images++;
    }
  }
  check(videos <= 1, 'Only one video element is supported');
  // The provider enforces this limit even though its OpenAPI array omits it.
  check(images <= 3, 'Maximum three image elements are allowed');
}
export function pricing(config) {
  validateConfig(config);
  if (modelFor(config) === VOICE_MODEL) return { estimated_cents: 0.7, reserved_cents: 2, buffer: 'Conservative fixed two-cent reservation', source: 'https://fal.ai/models/fal-ai/kling-video/create-voice', pricing_basis: '$0.007 per voice generation' };
  const audio = config.generate_audio ?? true;
  const elements = Boolean(config.elements?.length);
  const voice = audio && config.elements?.some(element => element.voice_id !== undefined);
  const rate = voice ? 39.2 : elements ? (audio ? 33.6 : 22.4) : (audio ? 16.8 : 11.2);
  // Rates are conservative bounds. Reserve 10% plus ten cents before any upload.
  const estimated = rate * config.duration;
  return { rate_cents_per_second: rate, estimated_cents: estimated, reserved_cents: Math.ceil((estimated * 110 + 1000) / 100 - 1e-10), buffer: '10% plus $0.10', source: 'https://fal.ai/learn/tools/how-to-use-kling-3-0-pro', pricing_basis: voice ? 'conservative element voice plus audio bound' : elements ? 'conservative double base rate with elements' : 'base rate' };
}
export const reservation = config => pricing(config).reserved_cents;
export function atomicJson(path, data) {
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.${randomUUID()}.tmp`;
  const fd = openSync(temporary, 'wx', 0o600);
  try { writeFileSync(fd, JSON.stringify(data, null, 2) + '\n'); fsyncSync(fd); } finally { closeSync(fd); }
  renameSync(temporary, path);
}
const paths = root => ({ ledger: resolve(root, 'budget-ledger.json'), lock: resolve(root, 'runtime/submit.lock'), requests: resolve(root, 'runtime/requests') });
function shotPath(root, id) { check(validId(id), 'Invalid shot_id'); return resolve(paths(root).requests, `${id}.json`); }
const total = ledger => Object.values(ledger.shots).reduce((sum, shot) => sum + shot.reserved_cents, 0);
function validateLedger(ledger) {
  check(object(ledger) && ledger.project_id === PROJECT_ID && MODELS.includes(ledger.model) && ledger.cap_cents === CAP_CENTS && ledger.currency === 'USD' && object(ledger.shots), 'Invalid ledger or wrong project/model; never copy the pilot ledger');
  for (const [id, shot] of Object.entries(ledger.shots)) check(validId(id) && object(shot) && Number.isInteger(shot.reserved_cents) && shot.reserved_cents > 0 && (shot.model === undefined || MODELS.includes(shot.model)), 'Invalid budget reservation');
  check(total(ledger) <= CAP_CENTS, 'Ledger already exceeds $30 cap');
}
export function readLedger(root = ROOT) {
  const ledger = existsSync(paths(root).ledger) ? readJson(paths(root).ledger) : { project_id: PROJECT_ID, model: MODEL, cap_cents: CAP_CENTS, currency: 'USD', shots: {} };
  validateLedger(ledger);
  return ledger;
}
export function checkBudget(ledger, record) {
  validateLedger(ledger);
  check(Number.isInteger(record.reserved_cents) && record.reserved_cents > 0, 'Invalid proposed reservation');
  check(!Object.hasOwn(ledger.shots, record.shot_id), 'Duplicate shot_id: reservations block all retries permanently');
  check(total(ledger) + record.reserved_cents <= CAP_CENTS, `Request exceeds $30 cap: ${total(ledger)} cents reserved, ${record.reserved_cents} cents proposed`);
}
function probeFile(path) { return JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', path], { encoding: 'utf8' })); }
function assetSlots(config) {
  if (modelFor(config) === VOICE_MODEL) return [{ slot: 'voice_url', path: config.audio_path, kind: 'audio' }];
  const slots = [{ slot: 'start_image_url', path: config.start_image_path, kind: 'image' }];
  if (config.end_image_path) slots.push({ slot: 'end_image_url', path: config.end_image_path, kind: 'image' });
  (config.elements ?? []).forEach((element, index) => {
    if (element.video_path) slots.push({ slot: `elements.${index}.video_url`, path: element.video_path, kind: 'video' });
    else {
      slots.push({ slot: `elements.${index}.frontal_image_url`, path: element.frontal_image_path, kind: 'image' });
      element.reference_image_paths.forEach((path, ref) => slots.push({ slot: `elements.${index}.reference_image_urls.${ref}`, path, kind: 'image' }));
    }
  });
  return slots;
}
export function prepare(configPath, { probe = probeFile } = {}) {
  const originalBytes = readFileSync(configPath);
  const config = JSON.parse(originalBytes.toString('utf8'));
  validateConfig(config);
  const assets = assetSlots(config).map(source => {
    const path = resolve(dirname(resolve(configPath)), source.path);
    const bytes = readFileSync(path);
    const contentType = TYPES[extname(path).toLowerCase()];
    check(contentType?.startsWith(`${source.kind}/`), `Unsupported ${source.kind} file: ${path}`);
    check(source.kind !== 'audio' || ['.mp3', '.wav'].includes(extname(path).toLowerCase()), 'Voice audio must be MP3 or WAV');
    check(bytes.length > 0 && (source.kind === 'audio' || bytes.length <= (source.kind === 'image' ? 10 : 200) * 1024 * 1024), `Invalid ${source.kind} file size: ${path}`);
    const metadata = probe(path);
    if (source.kind === 'audio') {
      const stream = metadata.streams?.find(s => s.codec_type === 'audio');
      const duration = Number(stream?.duration ?? metadata.format?.duration);
      check(stream && Number.isFinite(duration) && duration >= 5 && duration <= 30, `Voice audio must contain an audio stream lasting 5–30 seconds: ${path}`);
      return { slot: source.slot, kind: source.kind, original_path: source.path, path, sha256: hash(bytes), bytes: bytes.length, content_type: contentType, duration_seconds: duration };
    }
    const stream = metadata.streams?.find(s => s.codec_type === 'video');
    check(stream && Number.isInteger(stream.width) && Number.isInteger(stream.height), `Cannot measure dimensions: ${path}`);
    const { width, height } = stream;
    const asset = { slot: source.slot, kind: source.kind, original_path: source.path, path, sha256: hash(bytes), bytes: bytes.length, content_type: contentType, width, height, aspect_ratio: width / height };
    if (source.kind === 'image') {
      check(width >= 300 && height >= 300 && width / height >= 0.4 && width / height <= 2.5, `Image must be at least 300px each side with aspect 0.4–2.5: ${path}`);
    } else {
      const duration = Number(metadata.format?.duration ?? stream.duration);
      const [n, d = 1] = String(stream.avg_frame_rate).split('/').map(Number);
      const fps = n / d;
      check(width >= 720 && height >= 720 && width <= 2160 && height <= 2160 && duration >= 3 && duration <= 10.05 && Number.isFinite(fps) && fps >= 24 && fps <= 60, `Video must be 720–2160px each side, 3–10.05 seconds, and 24–60fps: ${path}`);
      Object.assign(asset, { duration_seconds: duration, fps });
    }
    return asset;
  });
  return { project_id: PROJECT_ID, model: modelFor(config), shot_id: config.shot_id, config, config_path: resolve(configPath), config_file_sha256: hash(originalBytes), config_sha256: hash(JSON.stringify(config)), assets, pricing: pricing(config), reserved_cents: reservation(config) };
}
export function buildInput(record) {
  const config = record.config;
  const url = slot => { const asset = record.assets.find(a => a.slot === slot); check(typeof asset?.url === 'string' && new URL(asset.url).protocol === 'https:', `Missing HTTPS uploaded asset: ${slot}`); return asset.url; };
  if (modelFor(config) === VOICE_MODEL) return { voice_url: url('voice_url') };
  const input = { start_image_url: url('start_image_url'), duration: String(config.duration), generate_audio: config.generate_audio ?? true, shot_type: config.shot_type ?? 'customize' };
  for (const key of ['prompt', 'negative_prompt', 'cfg_scale']) if (config[key] !== undefined) input[key] = config[key];
  if (config.multi_prompt) input.multi_prompt = config.multi_prompt.map(shot => ({ prompt: shot.prompt, duration: String(shot.duration) }));
  if (config.end_image_path) input.end_image_url = url('end_image_url');
  if (config.elements?.length) input.elements = config.elements.map((element, index) => ({
    ...(element.video_path ? { video_url: url(`elements.${index}.video_url`) } : { frontal_image_url: url(`elements.${index}.frontal_image_url`), reference_image_urls: element.reference_image_paths.map((_, ref) => url(`elements.${index}.reference_image_urls.${ref}`)) }),
    ...(element.voice_id === undefined ? {} : { voice_id: element.voice_id }),
  }));
  return input;
}
function redact(value) {
  if (typeof value === 'string') {
    const secret = process.env.FAL_KEY;
    return (secret ? value.split(secret).join('[REDACTED]') : value).replace(/\b(Bearer|Key)\s+[^\s"',}]+/gi, '$1 [REDACTED]');
  }
  if (Array.isArray(value)) return value.map(redact);
  if (object(value)) return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, /^(authorization|api[_-]?key|fal[_-]?key|token|credentials)$/i.test(key) ? '[REDACTED]' : redact(item)]));
  return value;
}
export function describeError(error, operation, httpError) {
  const status = httpError?.http_status ?? error.status ?? null;
  const body = redact(httpError?.body ?? error.body ?? null);
  const details = body?.detail ?? body?.error ?? body;
  const summary = (typeof details === 'string' ? details : details ? JSON.stringify(details) : String(error.message || error.name || 'Unknown error')).slice(0, 1500);
  return { operation, at: now(), http_status: status, error_name: error.name || 'Error', body, message: redact(`${operation} failed${status ? ` (HTTP ${status})` : ''}: ${summary}`) };
}
export function singleQueuePost(fetchImpl, onResponse = async () => {}, { readOnly = false, model = MODEL } = {}) {
  let attempted = false;
  return async (url, options = {}) => {
    const target = new URL(typeof url === 'string' || url instanceof URL ? url : url.url);
    const method = (options.method ?? (typeof url === 'object' && url.method) ?? 'GET').toUpperCase();
    check(!readOnly || method === 'GET', 'Resume permits GET requests only');
    const queuePost = target.hostname === 'queue.fal.run' && method === 'POST';
    if (queuePost) {
      check(MODELS.includes(model) && target.pathname === `/${model}`, 'Unexpected queue POST endpoint');
      check(!attempted, 'Queue POST already attempted; blind retry blocked');
      attempted = true;
    }
    let response;
    try { response = await fetchImpl(url, { ...options, redirect: 'error', signal: options.signal ?? AbortSignal.timeout(60000) }); }
    catch { throw new Error('Network request failed; reservation retained. Do not resubmit.'); }
    if (queuePost || !response.ok) await onResponse(response.clone(), queuePost);
    return response;
  };
}
function client(fetchImpl, onResponse, readOnly = false, model = MODEL) {
  check(Boolean(process.env.FAL_KEY), 'FAL_KEY must be set in the process environment');
  return createFalClient({ credentials: () => process.env.FAL_KEY, retry: { maxRetries: 0 }, fetch: singleQueuePost(fetchImpl ?? fetch, onResponse, { readOnly, model }) });
}
async function responseBody(response) { const text = await response.text(); try { return JSON.parse(text); } catch { return text; } }
export async function submit(record, { root = ROOT, fal, fetchImpl } = {}) {
  validateConfig(record.config);
  check(record.project_id === PROJECT_ID && record.model === modelFor(record.config) && record.shot_id === record.config.shot_id, 'Record project/model/shot mismatch');
  check(record.config_sha256 === hash(JSON.stringify(record.config)) && record.reserved_cents === reservation(record.config), 'Record config or reservation changed after preparation');
  check(JSON.stringify(record.assets.map(a => a.slot)) === JSON.stringify(assetSlots(record.config).map(a => a.slot)), 'Record asset slots do not match config');
  mkdirSync(resolve(root, 'runtime'), { recursive: true });
  const lock = openSync(paths(root).lock, 'wx', 0o600);
  const output = shotPath(root, record.shot_id);
  let reserved = false;
  let operation = 'upload';
  let httpError;
  try {
    const ledger = readLedger(root);
    checkBudget(ledger, record);
    check(!existsSync(output), 'Existing shot record blocks resubmission');
    const api = fal ?? client(fetchImpl, async (response, queuePost) => {
      const metadata = redact(await responseBody(response));
      if (!response.ok) httpError = { http_status: response.status, body: metadata };
      if (queuePost) {
        record.queue_http_status = response.status;
        record.queue_metadata = metadata;
        if (typeof metadata?.request_id === 'string' && metadata.request_id) record.request_id = metadata.request_id;
        atomicJson(output, record);
      }
    }, false, record.model);
    Object.assign(record, { created_at: now(), state: 'reserved' });
    ledger.shots[record.shot_id] = { reserved_cents: record.reserved_cents, created_at: record.created_at, record_path: output, model: record.model };
    atomicJson(paths(root).ledger, ledger);
    reserved = true;
    atomicJson(output, record);
    const uploaded = new Map();
    for (const asset of record.assets) {
      const bytes = readFileSync(asset.path);
      check(hash(bytes) === asset.sha256, 'Reference changed after validation');
      if (!uploaded.has(asset.sha256)) uploaded.set(asset.sha256, await api.storage.upload(new File([bytes], basename(asset.path), { type: asset.content_type })));
      asset.url = uploaded.get(asset.sha256);
      atomicJson(output, record);
    }
    record.input = buildInput(record);
    record.input_sha256 = hash(JSON.stringify(record.input));
    operation = 'submit';
    record.state = 'submission_outcome_unknown';
    record.submit_started_at = now();
    atomicJson(output, record);
    const result = await api.queue.submit(record.model, { input: record.input });
    check(typeof result.request_id === 'string' && result.request_id.length > 0, 'Queue response omitted request_id; do not retry');
    check(!record.request_id || record.request_id === result.request_id, 'Conflicting queue request IDs; manual inspection required');
    Object.assign(record, { request_id: result.request_id, queue_metadata: redact(result), state: 'submitted', submitted_at: now() });
    atomicJson(output, record);
    return { shot_id: record.shot_id, request_id: record.request_id, reserved_usd: record.reserved_cents / 100, total_reserved_usd: total(ledger) / 100, record_path: output };
  } catch (error) {
    if (reserved) {
      const detail = describeError(error, operation, httpError);
      record.last_error = detail;
      record.errors = [...(record.errors ?? []), detail];
      if (record.state === 'reserved') record.state = 'upload_failed';
      atomicJson(output, record);
      throw new Error(`${detail.message}. Reservation retained; never blindly resubmit. Details: ${output}`);
    }
    throw error;
  } finally { closeSync(lock); unlinkSync(paths(root).lock); }
}
export async function resume(command, id, { root = ROOT, fal, fetchImpl = fetch } = {}) {
  check(['status', 'download', 'result'].includes(command), 'Invalid resume command');
  const path = shotPath(root, id);
  const record = readJson(path);
  check(record.project_id === PROJECT_ID && MODELS.includes(record.model) && record.shot_id === id, 'Saved record project/model/shot mismatch');
  check(typeof record.request_id === 'string' && record.request_id, 'No saved request_id. Resolve uncertain submission manually; do not resubmit');
  if (command !== 'status' && record.model === VOICE_MODEL && record.voice_id) return { shot_id: id, request_id: record.request_id, voice_id: record.voice_id, already_retrieved: true };
  if (command !== 'status' && record.output_path && existsSync(record.output_path)) {
    check(hash(readFileSync(record.output_path)) === record.output_sha256, 'Existing output hash mismatch');
    return { shot_id: id, output_path: record.output_path, already_downloaded: true };
  }
  let operation = command === 'status' ? 'status' : 'result';
  let httpError;
  const observe = async response => { if (!response.ok) httpError = { http_status: response.status, body: await responseBody(response) }; };
  const api = fal ?? client(fetchImpl, observe, true, record.model);
  try {
    if (command === 'status') {
      const status = await api.queue.status(record.model, { requestId: record.request_id, logs: true, abortSignal: AbortSignal.timeout(60000) });
      record.last_status = redact(status);
      record.last_checked_at = now();
      record.generation_outcome ??= 'unverified';
      atomicJson(path, record);
      return { shot_id: id, request_id: record.request_id, ...redact(status), generation_outcome: record.generation_outcome, ...(status.status === 'COMPLETED' && record.generation_outcome === 'unverified' ? { note: 'Queue processing ended. Generation success is unverified; run download.' } : {}) };
    }
    const result = await api.queue.result(record.model, { requestId: record.request_id, abortSignal: AbortSignal.timeout(60000) });
    record.result = redact(result);
    atomicJson(path, record);
    if (record.model === VOICE_MODEL) {
      const voiceId = result.data?.voice_id;
      check(typeof voiceId === 'string' && voiceId.trim().length > 0, 'Voice result omitted voice_id');
      Object.assign(record, { voice_id: voiceId, state: 'voice_created', generation_outcome: 'succeeded', completed_at: now() });
      atomicJson(path, record);
      return { shot_id: id, request_id: record.request_id, voice_id: voiceId };
    }
    const url = result.data?.video?.url;
    check(typeof url === 'string' && new URL(url).protocol === 'https:', 'Result has no HTTPS video URL');
    operation = 'download';
    httpError = undefined;
    const response = await singleQueuePost(fetchImpl, observe, { readOnly: true })(url, { method: 'GET' });
    check(response.ok, `Download HTTP ${response.status}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    check(bytes.length > 0, 'Empty video download');
    const output = resolve(root, 'runtime/outputs', `${id}.mp4`);
    mkdirSync(dirname(output), { recursive: true });
    writeFileSync(`${output}.part`, bytes, { mode: 0o600 });
    renameSync(`${output}.part`, output);
    Object.assign(record, { output_path: output, output_sha256: hash(bytes), output_bytes: bytes.length, state: 'downloaded', generation_outcome: 'succeeded', downloaded_at: now() });
    atomicJson(path, record);
    return { shot_id: id, request_id: record.request_id, output_path: output, output_bytes: bytes.length };
  } catch (error) {
    const detail = describeError(error, operation, httpError);
    record.last_error = detail;
    record.errors = [...(record.errors ?? []), detail];
    if (operation === 'result' && detail.http_status === 422) { record.state = 'generation_failed'; record.generation_outcome = 'failed'; }
    atomicJson(path, record);
    throw new Error(`${detail.message}. Details saved in ${path}. Reservation retained.`);
  }
}
async function main() {
  const [command, argument] = process.argv.slice(2);
  check(['dry-run', 'submit', 'create-voice', 'status', 'download', 'result'].includes(command) && argument && process.argv.length === 4, 'Usage: node kling.mjs dry-run|submit|create-voice CONFIG.json | status|download|result SHOT_ID');
  if (['status', 'download', 'result'].includes(command)) return resume(command, argument);
  const record = prepare(resolve(argument));
  if (command === 'create-voice') check(record.model === VOICE_MODEL, 'create-voice requires an audio_path config');
  if (command === 'submit' || command === 'create-voice') return submit(record);
  const ledger = readLedger();
  checkBudget(ledger, record);
  check(!existsSync(shotPath(ROOT, record.shot_id)), 'Existing shot record blocks resubmission');
  return { valid: true, network_requests: 0, project_id: PROJECT_ID, model: record.model, shot_id: record.shot_id, assets: record.assets, reserved_usd: record.reserved_cents / 100, total_after_usd: (total(ledger) + record.reserved_cents) / 100, pricing: record.pricing };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().then(result => console.log(JSON.stringify(result, null, 2))).catch(error => { console.error(redact(String(error.message ?? error))); process.exitCode = 1; });
