import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { editPlan, FPS, MAX_FRAMES, prepareEdit, probe } from './video-tools.mjs';

const FADE_SECONDS = 0.01;
const ROOM_TONE_GAIN_DB = -36;
function check(condition, message) { if (!condition) throw new Error(message); }
function command(name, args) {
  return execFileSync(name, args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
}
function frameAt(seconds, label) {
  check(Number.isFinite(seconds) && seconds >= 0, `${label} must be a nonnegative number`);
  const frame = Math.round(seconds * FPS);
  check(Math.abs(frame / FPS - seconds) < 1e-6, `${label} must land on a 24 fps frame`);
  return frame;
}
function audioDuration(stream, info) {
  const streamSeconds = Number(stream?.duration);
  return Number.isFinite(streamSeconds) ? streamSeconds : Number(info.format?.duration);
}
function atempoChain(speed) {
  check(Number.isFinite(speed) && speed > 0, 'Invalid audio retime speed');
  const parts = [];
  let value = speed;
  while (value > 100) { parts.push(100); value /= 100; }
  while (value < 0.5) { parts.push(0.5); value /= 0.5; }
  parts.push(value);
  return parts.map(part => `atempo=${part}`).join(',');
}

export function scenePlan(manifest, base) {
  check(manifest && typeof manifest === 'object' && !Array.isArray(manifest), 'Manifest must be an object');
  const allowedManifestKeys = new Set(['duration', 'pictures', 'audio_segments', 'room_tone_path', 'opening_fade_frames']);
  const unknownManifestKeys = Object.keys(manifest).filter(key => !allowedManifestKeys.has(key));
  check(unknownManifestKeys.length === 0, `Unsupported manifest field(s): ${unknownManifestKeys.join(', ')}`);
  const durationFrames = frameAt(manifest.duration, 'duration');
  check(durationFrames > 0 && durationFrames <= MAX_FRAMES, `duration must be at most ${MAX_FRAMES / FPS} seconds`);
  check(Array.isArray(manifest.pictures) && manifest.pictures.length > 0, 'pictures must be a nonempty array');
  const pictures = manifest.pictures.map((shot, index) => {
    check(typeof shot.path === 'string' && shot.path.length > 0, `Picture ${index + 1} needs a local path`);
    const startFrame = frameAt(shot.start, `Picture ${index + 1} start`);
    const endFrame = frameAt(shot.end, `Picture ${index + 1} end`);
    check(endFrame > startFrame, `Picture ${index + 1} end must follow start`);
    const allowed = new Set(['path', 'in', 'out', 'start', 'end']);
    const unknown = Object.keys(shot).filter(key => !allowed.has(key));
    check(unknown.length === 0, `Unsupported picture field(s): ${unknown.join(', ')}`);
    return { ...shot, path: resolve(base, shot.path), start_frame: startFrame, end_frame: endFrame, output_frames: endFrame - startFrame };
  });
  check(pictures[0].start_frame === 0, 'Picture timeline must start at frame 0');
  for (let index = 1; index < pictures.length; index++) {
    check(pictures[index].start_frame === pictures[index - 1].end_frame, `Picture timeline has a gap or overlap before picture ${index + 1}`);
  }
  check(pictures.at(-1).end_frame === durationFrames, 'Picture timeline must end at manifest duration');
  editPlan({ clips: pictures.map(shot => ({
    path: shot.path, in: shot.in, out: shot.out,
    output_frames: shot.output_frames, audio_mode: 'silence',
  })) }, base);

  const openingFadeFrames = manifest.opening_fade_frames ?? 0;
  check(Number.isInteger(openingFadeFrames) && openingFadeFrames >= 0 && openingFadeFrames <= pictures[0].output_frames, 'opening_fade_frames must fit inside the first picture');
  check(manifest.room_tone_path === undefined || (typeof manifest.room_tone_path === 'string' && manifest.room_tone_path.length > 0), 'room_tone_path must be a local path');
  const roomTonePath = manifest.room_tone_path === undefined ? undefined : resolve(base, manifest.room_tone_path);
  if (roomTonePath) {
    const info = probe(roomTonePath);
    check(info.streams.some(stream => stream.codec_type === 'audio'), `Room tone has no audio stream: ${roomTonePath}`);
  }
  check(Array.isArray(manifest.audio_segments) && manifest.audio_segments.length > 0, 'audio_segments must be a nonempty array');
  const audio = manifest.audio_segments.map((segment, index) => {
    const allowed = new Set(['path', 'in', 'out', 'start', 'duration', 'gain_db']);
    const unknown = Object.keys(segment).filter(key => !allowed.has(key));
    check(unknown.length === 0, `Unsupported audio field(s): ${unknown.join(', ')}`);
    check(typeof segment.path === 'string' && segment.path.length > 0, `Audio segment ${index + 1} needs a local path`);
    const path = resolve(base, segment.path);
    const info = probe(path);
    const stream = info.streams.find(item => item.codec_type === 'audio');
    check(stream, `No audio stream: ${path}`);
    const sourceDuration = audioDuration(stream, info);
    const inputStart = segment.in;
    const inputEnd = segment.out;
    check(Number.isFinite(inputStart) && Number.isFinite(inputEnd) && inputStart >= 0 && inputEnd > inputStart && inputEnd <= sourceDuration + 0.001, `Invalid source trim for audio segment ${index + 1}`);
    check(Number.isFinite(segment.start) && segment.start >= 0, `Invalid start for audio segment ${index + 1}`);
    check(Number.isFinite(segment.duration) && segment.duration > 0, `Invalid duration for audio segment ${index + 1}`);
    check(segment.start + segment.duration <= manifest.duration + 1e-6, `Audio segment ${index + 1} exceeds scene duration`);
    const gain = segment.gain_db ?? 0;
    check(Number.isFinite(gain) && gain >= -24 && gain <= 24, `Invalid gain_db for audio segment ${index + 1}`);
    return {
      path, in: inputStart, out: inputEnd, start: segment.start,
      duration: segment.duration, gain_db: gain,
      speed: (inputEnd - inputStart) / segment.duration,
    };
  }).sort((a, b) => a.start - b.start);
  for (let index = 1; index < audio.length; index++) {
    check(audio[index].start >= audio[index - 1].start + audio[index - 1].duration - 1e-6, `Audio segments overlap before segment ${index + 1}`);
  }
  return {
    duration: manifest.duration,
    duration_frames: durationFrames,
    pictures,
    audio_segments: audio,
    room_tone_path: roomTonePath,
    room_tone_gain_db: ROOM_TONE_GAIN_DB,
    opening_fade_frames: openingFadeFrames,
  };
}

export function measureLoudness(path) {
  const result = spawnSync('ffmpeg', [
    '-hide_banner', '-nostats', '-i', path, '-filter_complex', 'ebur128=peak=true', '-f', 'null', '-',
  ], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  check(result.status === 0, result.stderr || 'Loudness measurement failed');
  const summary = result.stderr.slice(result.stderr.lastIndexOf('Summary:'));
  const integrated = /I:\s+(-?[\d.]+) LUFS/.exec(summary);
  const peak = /Peak:\s+(-?[\d.]+) dBFS/.exec(summary);
  check(integrated && peak, 'Could not parse loudness measurement');
  return { integrated_lufs: Number(integrated[1]), true_peak_dbfs: Number(peak[1]) };
}

function renderPremix(plan, output) {
  const args = ['-hide_banner', '-loglevel', 'error', '-n'];
  for (const segment of plan.audio_segments) args.push('-i', segment.path);
  const roomIndex = plan.audio_segments.length;
  if (plan.room_tone_path) args.push('-stream_loop', '-1', '-i', plan.room_tone_path);
  const filters = [];
  for (const [index, segment] of plan.audio_segments.entries()) {
    const fade = Math.min(FADE_SECONDS, segment.duration / 2);
    const fadeOut = Math.max(0, segment.duration - fade);
    const delayMs = Math.round(segment.start * 1000);
    const gain = segment.gain_db === 0 ? '' : `,volume=${segment.gain_db}dB`;
    filters.push(`[${index}:a:0]atrim=start=${segment.in}:end=${segment.out},asetpts=PTS-STARTPTS,${atempoChain(segment.speed)},atrim=duration=${segment.duration},afade=t=in:st=0:d=${fade},afade=t=out:st=${fadeOut}:d=${fade},aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo${gain},adelay=${delayMs}:all=1,apad=whole_dur=${plan.duration},atrim=duration=${plan.duration}[s${index}]`);
  }
  let bed;
  if (plan.room_tone_path) {
    filters.push(`[${roomIndex}:a:0]atrim=duration=${plan.duration},asetpts=PTS-STARTPTS,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,volume=${plan.room_tone_gain_db}dB[bed]`);
    bed = '[bed]';
  } else {
    filters.push(`anullsrc=r=48000:cl=stereo,atrim=duration=${plan.duration}[bed]`);
    bed = '[bed]';
  }
  const inputs = `${plan.audio_segments.map((_, index) => `[s${index}]`).join('')}${bed}`;
  filters.push(`${inputs}amix=inputs=${plan.audio_segments.length + 1}:duration=longest:normalize=0,atrim=duration=${plan.duration}[premix]`);
  args.push('-filter_complex', filters.join(';'), '-map', '[premix]', '-c:a', 'pcm_s24le', '-ar', '48000', '-t', String(plan.duration), output);
  command('ffmpeg', args);
}

function loudnormMeasurement(path) {
  const result = spawnSync('ffmpeg', [
    '-hide_banner', '-nostats', '-i', path,
    '-af', 'loudnorm=I=-17:LRA=11:TP=-1.5:print_format=json', '-f', 'null', '-',
  ], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  check(result.status === 0, result.stderr || 'Loudness analysis failed');
  const json = result.stderr.match(/\{\s*"input_i"[\s\S]*?\}/g)?.at(-1);
  check(json, 'Could not parse loudness analysis');
  const measurement = JSON.parse(json);
  for (const key of ['input_i', 'input_lra', 'input_tp', 'input_thresh', 'target_offset']) {
    check(Number.isFinite(Number(measurement[key])), `Invalid loudness measurement: ${key}`);
  }
  return measurement;
}

function renderMaster(plan, output) {
  const temporary = mkdtempSync(resolve(tmpdir(), 'scene-premix-'));
  const premix = resolve(temporary, 'premix.wav');
  try {
    renderPremix(plan, premix);
    const measured = loudnormMeasurement(premix);
    const normalize = [
      'loudnorm=I=-17:LRA=11:TP=-1.5',
      `measured_I=${measured.input_i}`,
      `measured_LRA=${measured.input_lra}`,
      `measured_TP=${measured.input_tp}`,
      `measured_thresh=${measured.input_thresh}`,
      `offset=${measured.target_offset}`,
      'linear=true',
    ].join(':');
    command('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-n', '-i', premix,
      '-af', `${normalize},alimiter=limit=0.841395:attack=5:release=50:latency=1:level=false`,
      '-c:a', 'pcm_s24le', '-ar', '48000', '-t', String(plan.duration), output,
    ]);
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
  const info = probe(output);
  check(info.streams.some(stream => stream.codec_type === 'audio'), 'Master WAV has no audio stream');
  check(Math.abs(Number(info.format.duration) - plan.duration) <= 1 / 48000 + 1e-6, 'Master WAV duration does not match scene');
}

export function assembleScene(manifestPath, outputPath) {
  const manifestFile = resolve(manifestPath);
  const output = resolve(outputPath);
  check(extname(output).toLowerCase() === '.mp4', 'Output path must end in .mp4');
  const stem = output.slice(0, -extname(output).length);
  const master = `${stem}.master.wav`;
  const editInput = `${stem}.edit-input.json`;
  const sceneRecord = `${stem}.scene.json`;
  for (const path of [output, `${output}.edit.json`, master, editInput, sceneRecord]) {
    check(!existsSync(path), `Output exists: ${path}`);
  }
  mkdirSync(dirname(output), { recursive: true });
  const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
  const plan = scenePlan(manifest, dirname(manifestFile));
  renderMaster(plan, master);
  const loudness = measureLoudness(master);
  check(loudness.integrated_lufs >= -18 && loudness.integrated_lufs <= -16, `Master loudness is ${loudness.integrated_lufs} LUFS; expected around -17`);
  check(loudness.true_peak_dbfs <= -1.4, `Master true peak is ${loudness.true_peak_dbfs} dBFS; expected at or below -1.5`);
  const edit = {
    clips: plan.pictures.map((shot, index) => ({
      path: shot.path,
      in: shot.in,
      out: shot.out,
      output_frames: shot.output_frames,
      audio_mode: 'carryover',
      audio_path: master,
      audio_in: shot.start_frame / FPS,
      monochrome: true,
      fade_in_frames: index === 0 ? plan.opening_fade_frames : 0,
    })),
  };
  // Validate the derived edit before persisting it or starting the video encode.
  editPlan(edit, dirname(editInput));
  writeFileSync(editInput, `${JSON.stringify(edit, null, 2)}\n`);
  const video = prepareEdit(editInput, output);
  const record = { manifest: manifestFile, output, master, edit_input: editInput, loudness, plan, video };
  writeFileSync(sceneRecord, `${JSON.stringify(record, null, 2)}\n`);
  return { output, master, scene_record: sceneRecord, duration: plan.duration, frames: plan.duration_frames, loudness };
}

async function main() {
  const [commandName, manifestPath, outputPath] = process.argv.slice(2);
  const usage = 'Usage: node assemble-scene.mjs plan MANIFEST.json | assemble MANIFEST.json OUTPUT.mp4';
  check(['plan', 'assemble'].includes(commandName) && manifestPath, usage);
  if (commandName === 'plan') {
    check(!outputPath && process.argv.length === 4, usage);
    const path = resolve(manifestPath);
    return scenePlan(JSON.parse(readFileSync(path, 'utf8')), dirname(path));
  }
  check(outputPath && process.argv.length === 5, usage);
  return assembleScene(manifestPath, outputPath);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then(result => console.log(JSON.stringify(result, null, 2))).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
