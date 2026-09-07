import { readFileSync, writeFileSync, renameSync, mkdirSync, openSync, closeSync, fsyncSync, unlinkSync, existsSync } from 'node:fs';
import { dirname, resolve, basename, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createFalClient } from '../../director-boardroom-v1/runtime/node_modules/@fal-ai/client/src/index.js';

export const MODEL = 'bytedance/seedance-2.5/reference-to-video';
export const H3_MODEL = 'minimax/h3-max/reference-to-video';
function modelFor(config) {
  const model = config.model ?? MODEL;
  check([MODEL, H3_MODEL].includes(model), 'Unsupported model');
  return model;
}
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CAP_CENTS = 3000;
const now = () => new Date().toISOString();
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.bmp': 'image/bmp', '.tiff': 'image/tiff', '.tif': 'image/tiff', '.gif': 'image/gif', '.heic': 'image/heic', '.heif': 'image/heif', '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };

function check(condition, message) { if (!condition) throw new Error(message); }
export function atomicJson(path, data) {
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.${randomUUID()}.tmp`;
  const fd = openSync(temporary, 'wx', 0o600);
  try { writeFileSync(fd, JSON.stringify(data, null, 2) + '\n'); fsyncSync(fd); }
  finally { closeSync(fd); }
  renameSync(temporary, path);
}
function paths(root) { return { ledger: resolve(root, 'budget-ledger.json'), lock: resolve(root, 'runtime/submit.lock'), requests: resolve(root, 'runtime/requests') }; }
function shotPath(root, id) { check(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(id), 'Invalid shot_id'); return resolve(paths(root).requests, `${id}.json`); }
export function readLedger(root) {
  const path = paths(root).ledger;
  const ledger = existsSync(path) ? readJson(path) : { cap_cents: CAP_CENTS, currency: 'USD', shots: {} };
  check(ledger.cap_cents === CAP_CENTS && ledger.currency === 'USD' && ledger.shots && !Array.isArray(ledger.shots), 'Invalid budget ledger');
  for (const shot of Object.values(ledger.shots)) check(Number.isInteger(shot.reserved_cents) && shot.reserved_cents > 0, 'Invalid budget reservation');
  check(total(ledger) <= CAP_CENTS, 'Ledger already exceeds $30 cap');
  return ledger;
}
function total(ledger) { return Object.values(ledger.shots).reduce((sum, shot) => sum + shot.reserved_cents, 0); }
export function reservation(config, inputSeconds = 0) {
  if (modelFor(config) === H3_MODEL) return h3Pricing(config, inputSeconds).reserved_cents;
  const rate = config.resolution === '720p' ? 49 : 23;
  const base = inputSeconds > 0 ? rate * 0.6 * (Number(config.duration) + inputSeconds) : rate * Number(config.duration);
  // Round up and add 5% plus ten cents. Reservations are never automatically released.
  return Math.ceil(base * 1.05 + 10);
}
export function h3Pricing(config, assets = []) {
  check(Array.isArray(assets) || assets === 0, 'H3 pricing requires measured reference assets');
  check(['768P', '480P'].includes(config.resolution), 'Invalid H3 resolution');
  const rate = config.resolution === '768P' ? 8 : 5;
  const videoRate = config.resolution === '768P' ? 7459 : 2886;
  let referenceTokens = 0;
  for (const asset of assets || []) {
    const tokens = asset.kind === 'image' ? asset.width * asset.height / 1024 : asset.duration_seconds * (asset.kind === 'video' ? videoRate : 80);
    check(Number.isFinite(tokens) && tokens > 0, 'Reference dimensions or duration missing for H3 pricing');
    referenceTokens += tokens;
  }
  const billableTokens = Math.max(0, referenceTokens - 4096);
  const base = rate * Number(config.duration) + billableTokens * 2 / 1000;
  return { rate_cents_per_second: rate, reference_tokens: referenceTokens, included_reference_tokens: 4096, billable_reference_tokens: billableTokens, reference_cents_per_1000_tokens: 2, video_tokens_per_second: videoRate, audio_tokens_per_second: 80, estimated_cents: base, reserved_cents: Math.ceil(base * 1.10 + 10), buffer: '10% plus $0.10' };
}
export function validateConfig(config) {
  check(config && typeof config === 'object', 'Config must be an object');
  check(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(config.shot_id ?? ''), 'Invalid shot_id');
  check(typeof config.prompt === 'string' && config.prompt.trim().length > 0, 'prompt is required');
  const h3 = modelFor(config) === H3_MODEL;
  if (h3) {
    check(config.prompt.length <= 50000, 'prompt exceeds 50000 characters');
    check(Number.isInteger(config.duration) && config.duration >= 5 && config.duration <= 15, 'H3 duration must be an explicit integer from 5 to 15');
    check(['480P', '768P'].includes(config.resolution), 'H3 resolution must be 480P or 768P');
    check(config.prompt_expansion_mode === undefined || config.prompt_expansion_mode === 'balanced', 'prompt_expansion_mode is fixed to balanced');
    check(config.enable_safety_checker === undefined || config.enable_safety_checker === true, 'enable_safety_checker is fixed to true');
    check(config.generate_audio === undefined && config.bitrate_mode === undefined, 'H3 does not accept generate_audio or bitrate_mode');
  } else {
    check(/^(?:[4-9]|[12][0-9]|30)$/.test(String(config.duration)), 'duration must be an explicit integer from 4 to 30');
    check(['480p', '720p'].includes(config.resolution), 'resolution must be 480p or 720p');
  }
  check(config.aspect_ratio === '16:9', 'aspect_ratio must be 16:9');
  for (const kind of ['image', 'video', 'audio']) {
    const list = config[`${kind}_paths`] ?? [];
    check(Array.isArray(list) && list.every(p => typeof p === 'string' && p.length > 0), `${kind}_paths must be local paths`);
    check(list.length <= (h3 ? (kind === 'image' ? 9 : 3) : (kind === 'image' ? 30 : 10)), `Too many ${kind} references`);
  }
  const count = ['image', 'video', 'audio'].reduce((sum, kind) => sum + (config[`${kind}_paths`]?.length ?? 0), 0);
  check(count <= (h3 ? 12 : 50) && ((config.image_paths?.length ?? 0) + (config.video_paths?.length ?? 0)) > 0, `Require an image or video, with at most ${h3 ? 12 : 50} total references`);
  check(config.generate_audio === undefined || config.generate_audio === true, 'generate_audio is fixed to true');
  check(config.bitrate_mode === undefined || config.bitrate_mode === 'high', 'bitrate_mode is fixed to high');
}
function probeFile(path) {
  return JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', path], { encoding: 'utf8' }));
}
export function prepare(configPath, { probe = probeFile } = {}) {
  const original = readJson(configPath);
  validateConfig(original);
  const model = modelFor(original);
  const h3 = model === H3_MODEL;
  const assets = [];
  for (const kind of ['image', 'video', 'audio']) {
    let combined = 0;
    for (const originalPath of original[`${kind}_paths`] ?? []) {
      check(!/^https?:/.test(originalPath), 'References must be original local files');
      const path = resolve(dirname(resolve(configPath)), originalPath);
      const bytes = readFileSync(path);
      const type = TYPES[extname(path).toLowerCase()];
      check(type?.startsWith(`${kind}/`), `Unsupported ${kind} file: ${path}`);
      check(bytes.length > 0 && bytes.length <= ({ image: 30, video: 200, audio: 15 }[kind]) * 1024 * 1024, `Invalid ${kind} file size: ${path}`);
      const asset = { kind, original_path: originalPath, path, sha256: hash(bytes), bytes: bytes.length, content_type: type };
      if (kind !== 'image' || h3) {
        const metadata = probe(path);
        if (kind !== 'audio') {
          const stream = metadata.streams?.find(s => s.codec_type === 'video');
          check(stream && Number.isInteger(stream.width) && stream.width > 0 && Number.isInteger(stream.height) && stream.height > 0, `Cannot measure reference dimensions: ${path}`);
          asset.width = stream.width;
          asset.height = stream.height;
        }
        if (kind !== 'image') {
          const seconds = Number(metadata.format?.duration);
          check(Number.isFinite(seconds) && seconds >= (h3 ? 2 : 1.8) && seconds <= (h3 ? 15 : 30.2), `Reference duration must be ${h3 ? '2–15' : '1.8–30.2'} seconds: ${path}`);
          combined += seconds;
          asset.duration_seconds = seconds;
          if (kind === 'video' && !h3) {
            const stream = metadata.streams.find(s => s.codec_type === 'video');
            const [n, d] = String(stream?.avg_frame_rate).split('/').map(Number);
            check(stream && stream.width >= 300 && stream.height >= 300 && stream.width <= 6000 && stream.height <= 6000 && stream.width / stream.height >= 0.4 && stream.width / stream.height <= 2.5 && n / d >= 24 && n / d <= 60, `Invalid reference video dimensions or frame rate: ${path}`);
          }
        }
      }
      assets.push(asset);
    }
    check(combined <= (h3 ? 15 : 30.2), `Combined ${kind} reference duration exceeds ${h3 ? 15 : 30.2} seconds`);
  }
  const videoSeconds = assets.filter(a => a.kind === 'video').reduce((sum, a) => sum + a.duration_seconds, 0);
  return { model, shot_id: original.shot_id, config: original, config_sha256: hash(JSON.stringify(original)), assets, reserved_cents: reservation(original, h3 ? assets : videoSeconds), pricing: h3 ? h3Pricing(original, assets) : { rate_cents_per_second: original.resolution === '720p' ? 49 : 23, reference_video_seconds: videoSeconds, video_multiplier: videoSeconds ? 0.6 : null, buffer: '5% plus $0.10' } };
}
export function checkBudget(ledger, record) {
  check(!Object.hasOwn(ledger.shots, record.shot_id), 'Duplicate shot_id: existing reservations block all retries');
  check(total(ledger) + record.reserved_cents <= CAP_CENTS, `Request exceeds $30 cap: reserved $${(total(ledger) / 100).toFixed(2)}, new $${(record.reserved_cents / 100).toFixed(2)}`);
}
export function singleQueuePost(fetchImpl, onResponse = async () => {}) {
  let attempted = false;
  return async (url, options = {}) => {
    const target = new URL(typeof url === 'string' || url instanceof URL ? url : url.url);
    const isQueuePost = target.hostname === 'queue.fal.run' && (options.method ?? 'GET').toUpperCase() === 'POST';
    if (isQueuePost) {
      check(!attempted, 'Queue POST already attempted; blind retry blocked');
      attempted = true;
    }
    let response;
    try { response = await fetchImpl(url, { ...options, redirect: 'error', signal: options.signal ?? AbortSignal.timeout(60000) }); }
    catch { throw new Error('Network request failed; reservation retained. Do not resubmit.'); }
    if (isQueuePost) await onResponse(response.clone());
    return response;
  };
}
function client(fetchImpl, onResponse) {
  check(Boolean(process.env.FAL_KEY), 'FAL_KEY must be set in the process environment');
  return createFalClient({ credentials: () => process.env.FAL_KEY, retry: { maxRetries: 0 }, fetch: singleQueuePost(fetchImpl ?? fetch, onResponse) });
}
export async function submit(record, { root = ROOT, fal, fetchImpl } = {}) {
  const model = modelFor(record.config);
  check(record.model === undefined || record.model === model, 'Record model does not match config');
  mkdirSync(resolve(root, 'runtime'), { recursive: true });
  const lock = openSync(paths(root).lock, 'wx', 0o600);
  let reserved = false;
  const output = shotPath(root, record.shot_id);
  try {
    const ledger = readLedger(root);
    checkBudget(ledger, record);
    check(!existsSync(output), 'Existing shot record blocks resubmission');
    // Create the client before reserving, so a missing key cannot consume budget.
    const api = fal ?? client(fetchImpl, async response => {
      let metadata;
      try { metadata = await response.json(); } catch { return; }
      record.queue_http_status = response.status;
      record.queue_metadata = metadata;
      if (metadata.request_id) record.request_id = metadata.request_id;
      atomicJson(output, record);
    });
    Object.assign(record, { model, created_at: now(), state: 'reserved' });
    ledger.shots[record.shot_id] = { reserved_cents: record.reserved_cents, created_at: record.created_at, record_path: output };
    atomicJson(paths(root).ledger, ledger);
    reserved = true;
    atomicJson(output, record);
    for (const asset of record.assets) {
      const bytes = readFileSync(asset.path);
      check(hash(bytes) === asset.sha256, 'Reference changed after validation');
      asset.url = await api.storage.upload(new File([bytes], basename(asset.path), { type: asset.content_type }));
      atomicJson(output, record);
    }
    const config = record.config;
    record.input = { prompt: config.prompt, duration: model === H3_MODEL ? config.duration : String(config.duration), resolution: config.resolution, aspect_ratio: '16:9', ...(model === H3_MODEL ? { prompt_expansion_mode: 'balanced', enable_safety_checker: true } : { generate_audio: true, bitrate_mode: 'high' }) };
    for (const kind of ['image', 'video', 'audio']) {
      const urls = record.assets.filter(a => a.kind === kind).map(a => a.url);
      if (urls.length) record.input[`${model === H3_MODEL ? 'reference_' : ''}${kind}_urls`] = urls;
    }
    record.state = 'submission_outcome_unknown';
    record.submit_started_at = now();
    atomicJson(output, record);
    const result = await api.queue.submit(model, { input: record.input });
    check(typeof result.request_id === 'string' && result.request_id.length > 0, 'Queue response omitted request_id; do not retry');
    Object.assign(record, { request_id: result.request_id, queue_metadata: result, state: 'submitted', submitted_at: now() });
    atomicJson(output, record);
    return { shot_id: record.shot_id, request_id: record.request_id, reserved_usd: record.reserved_cents / 100, total_reserved_usd: total(ledger) / 100, record_path: output };
  } catch (error) {
    if (reserved) {
      record.error = 'Operation failed. Reservation and shot ID remain locked. Inspect metadata; never blindly resubmit.';
      if (record.state === 'reserved') record.state = 'upload_failed';
      atomicJson(output, record);
    }
    throw error;
  } finally { closeSync(lock); unlinkSync(paths(root).lock); }
}
function redact(value) {
  const secret = process.env.FAL_KEY;
  if (!secret) return value;
  if (typeof value === 'string') return value.split(secret).join('[REDACTED]');
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [redact(key), redact(item)]));
  return value;
}
export function describeError(error, operation, httpError) {
  const status = httpError?.http_status ?? error.status ?? null;
  const body = redact(httpError?.body ?? error.body ?? null);
  const details = body && typeof body === 'object' ? body.detail ?? body.error ?? body : body;
  const summary = (Array.isArray(details) ? details.map(item => {
    if (typeof item !== 'object' || !item) return String(item);
    return [item.type ?? item.code, Array.isArray(item.loc) ? item.loc.join('.') : item.loc, item.msg ?? item.message].filter(Boolean).join(': ');
  }).join('; ') : typeof details === 'string' ? details : details ? JSON.stringify(details) : String(error.message || error.name || 'Unknown error')).slice(0, 700);
  return { operation, at: now(), http_status: status, error_name: error.name || 'Error', body, message: redact(`${operation} failed${status ? ` (HTTP ${status})` : ''}: ${summary || 'Provider returned no error message'}`) };
}
export async function resume(command, id, { root = ROOT, fal, fetchImpl = fetch } = {}) {
  const path = shotPath(root, id);
  const record = readJson(path);
  const model = modelFor(record);
  check(record.request_id, 'No saved request_id. Resolve the uncertain submission manually; do not resubmit');
  if (command === 'download' && record.output_path && existsSync(record.output_path)) return { shot_id: id, output_path: record.output_path, already_downloaded: true };
  let httpError;
  let operation = command === 'status' ? 'status' : 'result';
  const observedFetch = async (...args) => {
    const response = await fetchImpl(...args);
    if (!response.ok) {
      const text = await response.clone().text();
      let body;
      try { body = JSON.parse(text); } catch { body = text; }
      httpError = { http_status: response.status, body };
    }
    return response;
  };
  const api = fal ?? client(observedFetch);
  try {
  if (command === 'status') {
    const status = await api.queue.status(model, { requestId: record.request_id, logs: true, abortSignal: AbortSignal.timeout(60000) });
    record.last_status = status;
    record.last_checked_at = now();
    record.generation_outcome ??= record.output_path ? 'succeeded' : 'unverified';
    atomicJson(path, record);
    return { shot_id: id, request_id: record.request_id, ...status, generation_outcome: record.generation_outcome, ...(status.status === 'COMPLETED' && record.generation_outcome === 'unverified' ? { note: 'Queue processing ended. Generation success is unverified; run download to retrieve the result.' } : {}) };
  }
  const result = await api.queue.result(model, { requestId: record.request_id, abortSignal: AbortSignal.timeout(60000) });
  record.result = result;
  atomicJson(path, record);
  const url = result.data?.video?.url;
  check(typeof url === 'string' && new URL(url).protocol === 'https:', 'Result has no HTTPS video URL');
  operation = 'download';
  httpError = undefined;
  const response = await observedFetch(url, { signal: AbortSignal.timeout(60000) });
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
    if (operation === 'result' && detail.http_status === 422) {
      record.state = 'generation_failed';
      record.generation_outcome = 'failed';
    }
    atomicJson(path, record);
    throw new Error(`${detail.message}. Details saved in ${path}. Reservation retained.`);
  }
}
async function main() {
  const [command, argument] = process.argv.slice(2);
  check(['dry-run', 'submit', 'status', 'download'].includes(command) && argument && process.argv.length === 4, 'Usage: node seedance.mjs dry-run|submit CONFIG.json | status|download SHOT_ID');
  if (command === 'status' || command === 'download') return resume(command, argument);
  const record = prepare(resolve(argument));
  if (command === 'submit') return submit(record);
  const ledger = readLedger(ROOT);
  checkBudget(ledger, record);
  check(!existsSync(shotPath(ROOT, record.shot_id)), 'Existing shot record blocks resubmission');
  return { valid: true, network_requests: 0, shot_id: record.shot_id, assets: record.assets, reserved_usd: record.reserved_cents / 100, total_after_usd: (total(ledger) + record.reserved_cents) / 100, pricing: record.pricing };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then(result => console.log(JSON.stringify(result, null, 2))).catch(error => {
    const secret = process.env.FAL_KEY;
    const message = String(error.message ?? 'Operation failed');
    console.error(secret ? message.split(secret).join('[REDACTED]') : message);
    process.exitCode = 1;
  });
}
