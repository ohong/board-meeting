import { createHash, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync,
  renameSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { basename, dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createFalClient } from '../../director-boardroom-v1/runtime/node_modules/@fal-ai/client/src/index.js';
import { prepareEdit } from './video-tools.mjs';

export const IMAGE_MODEL = 'minimax/h3-max/image-to-video';
export const REFERENCE_MODEL = 'minimax/h3-max/reference-to-video';
export const CAP_CENTS = 3000;
const ROOT = dirname(fileURLToPath(import.meta.url));
const TYPES = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.webp': 'image/webp', '.bmp': 'image/bmp', '.tiff': 'image/tiff',
  '.tif': 'image/tiff', '.gif': 'image/gif', '.heic': 'image/heic',
  '.heif': 'image/heif', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
  '.m4a': 'audio/mp4', '.aac': 'audio/aac',
  '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm',
};
const COMMON_KEYS = new Set([
  'shot_id', 'model', 'prompt', 'duration', 'resolution', 'seed',
  'prompt_expansion_mode', 'enable_safety_checker',
]);
const now = () => new Date().toISOString();
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const readJson = path => JSON.parse(readFileSync(path, 'utf8'));

function check(condition, message) { if (!condition) throw new Error(message); }
function paths(root) {
  return {
    ledger: resolve(root, 'budget-ledger.json'),
    lock: resolve(root, 'submit.lock'),
    outputs: resolve(root, 'outputs'),
    requests: resolve(root, 'requests'),
  };
}
function recordPath(root, id) {
  check(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(id), 'Invalid shot_id');
  return resolve(paths(root).requests, `${id}.json`);
}
function total(ledger) {
  return Object.values(ledger.shots).reduce((sum, shot) => sum + shot.reserved_cents, 0);
}
function probe(path) {
  return JSON.parse(execFileSync('ffprobe', [
    '-v', 'error', '-show_format', '-show_streams', '-of', 'json', path,
  ], { encoding: 'utf8' }));
}

export function atomicJson(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.${randomUUID()}.tmp`;
  const fd = openSync(temporary, 'wx', 0o600);
  try {
    writeFileSync(fd, `${JSON.stringify(value, null, 2)}\n`);
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  renameSync(temporary, path);
}

export function readLedger(root = ROOT) {
  const path = paths(root).ledger;
  const ledger = existsSync(path)
    ? readJson(path)
    : { cap_cents: CAP_CENTS, currency: 'USD', shots: {} };
  check(
    ledger.cap_cents === CAP_CENTS && ledger.currency === 'USD'
      && ledger.shots && !Array.isArray(ledger.shots),
    'Invalid budget ledger',
  );
  for (const entry of Object.values(ledger.shots)) {
    check(Number.isInteger(entry.reserved_cents) && entry.reserved_cents > 0, 'Invalid budget reservation');
  }
  check(total(ledger) <= CAP_CENTS, 'Ledger already exceeds the $30 cap');
  return ledger;
}

export function loadFalKey(envPath = resolve(ROOT, '../../..', '.env.local')) {
  if (process.env.FAL_KEY) return;
  if (!existsSync(envPath)) return;
  const line = readFileSync(envPath, 'utf8').split(/\r?\n/)
    .find(value => /^\s*(?:export\s+)?FAL_KEY\s*=/.test(value));
  if (!line) return;
  let value = line.replace(/^\s*(?:export\s+)?FAL_KEY\s*=\s*/, '').trim();
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    value = value.slice(1, -1);
  } else {
    value = value.replace(/\s+#.*$/, '').trim();
  }
  if (value) process.env.FAL_KEY = value;
}

export function pricing(config, assets = []) {
  const reference = config.model === REFERENCE_MODEL;
  let referenceTokens = 0;
  if (reference) {
    for (const asset of assets) {
      const tokens = asset.kind === 'image'
        ? asset.width * asset.height / 1024
        : asset.duration_seconds * (asset.kind === 'video' ? 7460 : 80);
      check(Number.isFinite(tokens) && tokens > 0, 'Reference dimensions or duration missing for pricing');
      referenceTokens += tokens;
    }
  }
  const billableTokens = Math.max(0, referenceTokens - 4096);
  const estimatedCents = 8 * config.duration + billableTokens * 2 / 1000;
  return {
    rate_cents_per_second: 8,
    reference_tokens: referenceTokens,
    included_reference_tokens: reference ? 4096 : 0,
    billable_reference_tokens: billableTokens,
    reference_cents_per_1000_tokens: reference ? 2 : 0,
    estimated_cents: estimatedCents,
    reserved_cents: Math.ceil(estimatedCents * 1.10 + 10),
    buffer: '10% plus $0.10',
  };
}

export function validateConfig(config) {
  check(config && typeof config === 'object' && !Array.isArray(config), 'Config must be an object');
  check(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(config.shot_id ?? ''), 'Invalid shot_id');
  check([IMAGE_MODEL, REFERENCE_MODEL].includes(config.model), 'model must select an H3 Max image or reference endpoint');
  check(typeof config.prompt === 'string' && config.prompt.trim().length > 0 && config.prompt.length <= 50000, 'prompt must contain 1–50000 characters');
  check(Number.isInteger(config.duration) && config.duration >= 5 && config.duration <= 15, 'duration must be an integer from 5 to 15');
  check(config.resolution === '768P', 'resolution must be 768P');
  check(config.seed === undefined || Number.isSafeInteger(config.seed), 'seed must be an integer');
  check(config.prompt_expansion_mode === undefined || ['balanced', 'quality'].includes(config.prompt_expansion_mode), 'prompt_expansion_mode must be balanced or quality');
  check(config.enable_safety_checker === undefined || config.enable_safety_checker === true, 'enable_safety_checker is fixed to true');

  const specificKeys = config.model === IMAGE_MODEL
    ? ['image_path', 'end_image_path']
    : ['image_paths', 'audio_paths', 'video_paths'];
  const allowed = new Set([...COMMON_KEYS, ...specificKeys]);
  const unknown = Object.keys(config).filter(key => !allowed.has(key));
  check(unknown.length === 0, `Unsupported config field(s): ${unknown.join(', ')}`);

  if (config.model === IMAGE_MODEL) {
    check(typeof config.image_path === 'string' && config.image_path.length > 0, 'image_path is required');
    check(config.end_image_path === undefined || (typeof config.end_image_path === 'string' && config.end_image_path.length > 0), 'end_image_path must be a local path');
  } else {
    const images = config.image_paths ?? [];
    const audio = config.audio_paths ?? [];
    const videos = config.video_paths ?? [];
    for (const [name, items] of [['image_paths', images], ['audio_paths', audio], ['video_paths', videos]]) {
      check(Array.isArray(items) && items.every(path => typeof path === 'string' && path.length > 0), `${name} must contain local paths`);
    }
    check(images.length + videos.length > 0, 'Reference input requires an image or video');
    check(images.length + audio.length + videos.length <= 12, 'reference input is limited to 12 files');
  }
}

function inspectAsset(configPath, originalPath, kind, role) {
  check(!/^https?:/i.test(originalPath), 'Assets must be original local files');
  const path = resolve(dirname(resolve(configPath)), originalPath);
  const bytes = readFileSync(path);
  const contentType = TYPES[extname(path).toLowerCase()];
  check(contentType?.startsWith(`${kind}/`), `Unsupported ${kind} file: ${path}`);
  const maxBytes = (kind === 'image' ? 30 : kind === 'video' ? 100 : 15) * 1024 * 1024;
  check(bytes.length > 0 && bytes.length <= maxBytes, `Invalid ${kind} file size: ${path}`);
  const info = probe(path);
  const asset = {
    kind, role, original_path: originalPath, path, content_type: contentType,
    bytes: bytes.length, sha256: hash(bytes),
  };
  if (kind === 'image') {
    const stream = info.streams?.find(item => item.codec_type === 'video');
    check(stream && Number.isInteger(stream.width) && stream.width > 0 && Number.isInteger(stream.height) && stream.height > 0, `Cannot measure image dimensions: ${path}`);
    Object.assign(asset, { width: stream.width, height: stream.height });
  } else {
    const stream = info.streams?.find(item => item.codec_type === kind);
    const streamSeconds = Number(stream?.duration);
    const seconds = Number.isFinite(streamSeconds) ? streamSeconds : Number(info.format?.duration);
    check(stream && Number.isFinite(seconds) && seconds >= 2 && seconds <= 15, `Reference ${kind} duration must be 2–15 seconds: ${path}`);
    asset.duration_seconds = seconds;
  }
  return asset;
}

export function prepare(configPath) {
  const config = readJson(configPath);
  validateConfig(config);
  const assets = [];
  if (config.model === IMAGE_MODEL) {
    assets.push(inspectAsset(configPath, config.image_path, 'image', 'first_frame'));
    if (config.end_image_path) assets.push(inspectAsset(configPath, config.end_image_path, 'image', 'last_frame'));
  } else {
    for (const path of config.image_paths ?? []) assets.push(inspectAsset(configPath, path, 'image', 'reference'));
    for (const path of config.audio_paths ?? []) assets.push(inspectAsset(configPath, path, 'audio', 'voice_reference'));
    for (const path of config.video_paths ?? []) assets.push(inspectAsset(configPath, path, 'video', 'motion_reference'));
    const videoSeconds = assets.filter(asset => asset.kind === 'video').reduce((sum, asset) => sum + asset.duration_seconds, 0);
    check(videoSeconds <= 15, 'Combined video reference duration exceeds 15 seconds');
    const audioSeconds = assets.filter(asset => asset.kind === 'audio').reduce((sum, asset) => sum + asset.duration_seconds, 0);
    check(audioSeconds <= 15, 'Combined audio reference duration exceeds 15 seconds');
  }
  const cost = pricing(config, assets);
  return {
    model: config.model,
    shot_id: config.shot_id,
    config,
    config_sha256: hash(JSON.stringify(config)),
    assets,
    pricing: cost,
    reserved_cents: cost.reserved_cents,
  };
}

export function checkBudget(ledger, record) {
  check(!Object.hasOwn(ledger.shots, record.shot_id), 'Duplicate shot_id: an existing reservation blocks resubmission');
  check(total(ledger) + record.reserved_cents <= CAP_CENTS, `Request exceeds the $30 cap: reserved $${(total(ledger) / 100).toFixed(2)}, new $${(record.reserved_cents / 100).toFixed(2)}`);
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
    try {
      response = await fetchImpl(url, {
        ...options, redirect: 'error', signal: options.signal ?? AbortSignal.timeout(60000),
      });
    } catch {
      throw new Error('Network request failed; reservation retained. Do not resubmit');
    }
    if (isQueuePost) await onResponse(response.clone());
    return response;
  };
}

function client(fetchImpl, onResponse) {
  check(Boolean(process.env.FAL_KEY), 'FAL_KEY must be set in the process environment');
  return createFalClient({
    credentials: () => process.env.FAL_KEY,
    retry: { maxRetries: 0 },
    fetch: singleQueuePost(fetchImpl ?? fetch, onResponse),
  });
}

export function buildInput(record) {
  const input = {
    prompt: record.config.prompt,
    duration: record.config.duration,
    resolution: '768P',
    prompt_expansion_mode: record.config.prompt_expansion_mode ?? 'balanced',
    enable_safety_checker: true,
  };
  if (record.config.seed !== undefined) input.seed = record.config.seed;
  if (record.model === IMAGE_MODEL) {
    input.image_url = record.assets.find(asset => asset.role === 'first_frame').url;
    const end = record.assets.find(asset => asset.role === 'last_frame');
    if (end) input.end_image_url = end.url;
  } else {
    input.aspect_ratio = '16:9';
    input.reference_image_urls = record.assets.filter(asset => asset.kind === 'image').map(asset => asset.url);
    const audio = record.assets.filter(asset => asset.kind === 'audio').map(asset => asset.url);
    if (audio.length) input.reference_audio_urls = audio;
    const videos = record.assets.filter(asset => asset.kind === 'video').map(asset => asset.url);
    if (videos.length) input.reference_video_urls = videos;
  }
  return input;
}

export async function submit(record, { root = ROOT, fal, fetchImpl } = {}) {
  mkdirSync(root, { recursive: true });
  const lock = openSync(paths(root).lock, 'wx', 0o600);
  let reserved = false;
  const output = recordPath(root, record.shot_id);
  try {
    const ledger = readLedger(root);
    checkBudget(ledger, record);
    check(!existsSync(output), 'Existing shot record blocks resubmission');
    const api = fal ?? client(fetchImpl, async response => {
      let metadata;
      try { metadata = await response.json(); } catch { return; }
      Object.assign(record, { queue_http_status: response.status, queue_metadata: metadata });
      if (metadata.request_id) record.request_id = metadata.request_id;
      atomicJson(output, record);
    });
    Object.assign(record, { created_at: now(), state: 'reserved' });
    ledger.shots[record.shot_id] = {
      model: record.model,
      reserved_cents: record.reserved_cents,
      created_at: record.created_at,
      record_path: output,
    };
    atomicJson(paths(root).ledger, ledger);
    reserved = true;
    atomicJson(output, record);
    for (const asset of record.assets) {
      const bytes = readFileSync(asset.path);
      check(hash(bytes) === asset.sha256, 'Asset changed after validation');
      asset.url = await api.storage.upload(new File([bytes], basename(asset.path), { type: asset.content_type }));
      atomicJson(output, record);
    }
    record.input = buildInput(record);
    Object.assign(record, { state: 'submission_outcome_unknown', submit_started_at: now() });
    atomicJson(output, record);
    const result = await api.queue.submit(record.model, { input: record.input });
    check(typeof result.request_id === 'string' && result.request_id.length > 0, 'Queue response omitted request_id; do not retry');
    Object.assign(record, {
      request_id: result.request_id,
      queue_metadata: result,
      state: 'submitted',
      submitted_at: now(),
    });
    atomicJson(output, record);
    return {
      shot_id: record.shot_id,
      request_id: record.request_id,
      reserved_usd: record.reserved_cents / 100,
      total_reserved_usd: total(ledger) / 100,
      record_path: output,
    };
  } catch (error) {
    if (reserved) {
      record.error = 'Operation failed. Reservation and shot ID remain locked. Inspect metadata; never blindly resubmit.';
      if (record.state === 'reserved') record.state = 'upload_failed';
      atomicJson(output, record);
    }
    throw error;
  } finally {
    closeSync(lock);
    unlinkSync(paths(root).lock);
  }
}

function redact(value) {
  const secret = process.env.FAL_KEY;
  if (!secret) return value;
  if (typeof value === 'string') return value.split(secret).join('[REDACTED]');
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [redact(key), redact(item)]));
  }
  return value;
}

export function describeError(error, operation, httpError) {
  const status = httpError?.http_status ?? error.status ?? null;
  const body = redact(httpError?.body ?? error.body ?? null);
  const details = body && typeof body === 'object' ? body.detail ?? body.error ?? body : body;
  const summary = (Array.isArray(details)
    ? details.map(item => typeof item === 'object' && item
      ? [item.type ?? item.code, Array.isArray(item.loc) ? item.loc.join('.') : item.loc, item.msg ?? item.message].filter(Boolean).join(': ')
      : String(item)).join('; ')
    : typeof details === 'string' ? details : details ? JSON.stringify(details) : String(error.message || error.name || 'Unknown error')).slice(0, 700);
  return {
    operation, at: now(), http_status: status, error_name: error.name || 'Error', body,
    message: redact(`${operation} failed${status ? ` (HTTP ${status})` : ''}: ${summary || 'Provider returned no error message'}`),
  };
}

export async function resume(command, id, { root = ROOT, fal, fetchImpl = fetch } = {}) {
  const path = recordPath(root, id);
  const record = readJson(path);
  check([IMAGE_MODEL, REFERENCE_MODEL].includes(record.model), 'Saved record has an unsupported model');
  check(record.request_id, 'No saved request_id. Resolve the uncertain submission manually; do not resubmit');
  if (command === 'download' && record.output_path && existsSync(record.output_path)) {
    return { shot_id: id, output_path: record.output_path, already_downloaded: true };
  }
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
      const status = await api.queue.status(record.model, {
        requestId: record.request_id, logs: true, abortSignal: AbortSignal.timeout(60000),
      });
      Object.assign(record, {
        last_status: status,
        last_checked_at: now(),
        generation_outcome: record.generation_outcome ?? (record.output_path ? 'succeeded' : 'unverified'),
      });
      atomicJson(path, record);
      return {
        shot_id: id, request_id: record.request_id, ...status,
        generation_outcome: record.generation_outcome,
        ...(status.status === 'COMPLETED' && record.generation_outcome === 'unverified'
          ? { note: 'Queue processing ended. Run download to verify and retrieve the result.' }
          : {}),
      };
    }
    const result = await api.queue.result(record.model, {
      requestId: record.request_id, abortSignal: AbortSignal.timeout(60000),
    });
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
    const output = resolve(paths(root).outputs, `${id}.mp4`);
    mkdirSync(dirname(output), { recursive: true });
    writeFileSync(`${output}.part`, bytes, { mode: 0o600 });
    renameSync(`${output}.part`, output);
    Object.assign(record, {
      output_path: output,
      output_sha256: hash(bytes),
      output_bytes: bytes.length,
      state: 'downloaded',
      generation_outcome: 'succeeded',
      downloaded_at: now(),
    });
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
  const [command, argument, output] = process.argv.slice(2);
  const usage = 'Usage: node shot-runner.mjs dry-run|submit SHOT.json | status|download SHOT_ID | prepare-edit EDIT.json OUTPUT.mp4';
  check(['dry-run', 'submit', 'status', 'download', 'prepare-edit'].includes(command) && argument, usage);
  if (command === 'prepare-edit') {
    check(output && process.argv.length === 5, usage);
    return prepareEdit(resolve(argument), resolve(output));
  }
  check(!output && process.argv.length === 4, usage);
  if (['submit', 'status', 'download'].includes(command)) loadFalKey();
  if (command === 'status' || command === 'download') return resume(command, argument);
  const record = prepare(resolve(argument));
  if (command === 'submit') return submit(record);
  const ledger = readLedger();
  checkBudget(ledger, record);
  check(!existsSync(recordPath(ROOT, record.shot_id)), 'Existing shot record blocks resubmission');
  return {
    valid: true,
    network_requests: 0,
    shot_id: record.shot_id,
    model: record.model,
    assets: record.assets,
    reserved_usd: record.reserved_cents / 100,
    total_after_usd: (total(ledger) + record.reserved_cents) / 100,
    pricing: record.pricing,
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then(result => console.log(JSON.stringify(result, null, 2))).catch(error => {
    const secret = process.env.FAL_KEY;
    const message = String(error.message ?? 'Operation failed');
    console.error(secret ? message.split(secret).join('[REDACTED]') : message);
    process.exitCode = 1;
  });
}
