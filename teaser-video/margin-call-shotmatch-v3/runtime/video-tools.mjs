import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

export const FPS = 24;
export const MAX_FRAMES = 75 * FPS;
function check(condition, message) { if (!condition) throw new Error(message); }
function command(name, args) {
  return execFileSync(name, args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
}
export function probe(path, countFrames = false) {
  return JSON.parse(command('ffprobe', [
    '-v', 'error', ...(countFrames ? ['-count_frames'] : []),
    '-show_format', '-show_streams', '-of', 'json', resolve(path),
  ]));
}

function audioDuration(stream, info) {
  if (Number.isFinite(Number(stream?.duration))) return Number(stream.duration);
  const [numerator, denominator] = String(stream?.time_base).split('/').map(Number);
  const calculated = Number(stream?.duration_ts) * numerator / denominator;
  return Number.isFinite(calculated) ? calculated : Number(info.format?.duration);
}

export function editPlan(config, base) {
  check(Array.isArray(config.clips) && config.clips.length > 0, 'Config needs a nonempty clips array');
  const clips = config.clips.map((clip, index) => {
    check(typeof clip.path === 'string' && clip.path.length > 0, `Clip ${index + 1} needs a local path`);
    check(Number.isInteger(clip.output_frames) && clip.output_frames > 0, `Clip ${index + 1} needs positive integer output_frames`);
    const path = resolve(base, clip.path);
    const info = probe(path);
    check(info.streams.some(stream => stream.codec_type === 'video'), `No video stream: ${path}`);
    const sourceDuration = Number(info.format.duration);
    const start = clip.in ?? 0;
    const end = clip.out ?? sourceDuration;
    check(Number.isFinite(start) && Number.isFinite(end) && start >= 0 && end > start && end <= sourceDuration + 0.001, `Invalid trim for clip ${index + 1}`);
    const sourceSeconds = end - start;
    const duration = clip.output_frames / FPS;
    const audioMode = clip.audio_mode ?? (info.streams.some(stream => stream.codec_type === 'audio') ? 'source' : 'silence');
    check(['source', 'silence', 'carryover'].includes(audioMode), `Invalid audio_mode for clip ${index + 1}`);
    const gain = clip.gain_db ?? 0;
    check(Number.isFinite(gain) && gain >= -12 && gain <= 12, `Invalid gain_db for clip ${index + 1}`);
    const monochrome = clip.monochrome ?? false;
    check(typeof monochrome === 'boolean', `Invalid monochrome for clip ${index + 1}`);
    const fadeInFrames = clip.fade_in_frames ?? 0;
    check(Number.isInteger(fadeInFrames) && fadeInFrames >= 0 && fadeInFrames <= clip.output_frames, `Invalid fade_in_frames for clip ${index + 1}`);
    let audioPath;
    let audioIn;
    if (audioMode === 'source') {
      check(info.streams.some(stream => stream.codec_type === 'audio'), `Source has no audio for clip ${index + 1}`);
    } else if (audioMode === 'carryover') {
      check(typeof clip.audio_path === 'string' && clip.audio_path.length > 0, `Carryover clip ${index + 1} needs audio_path`);
      audioPath = resolve(base, clip.audio_path);
      audioIn = clip.audio_in ?? 0;
      check(Number.isFinite(audioIn) && audioIn >= 0, `Invalid audio_in for clip ${index + 1}`);
      const audioInfo = probe(audioPath);
      const stream = audioInfo.streams.find(item => item.codec_type === 'audio');
      check(stream, `No audio stream: ${audioPath}`);
      check(audioIn + duration <= audioDuration(stream, audioInfo) + 1e-6, `Carryover audio is too short for clip ${index + 1}`);
    } else {
      check(clip.audio_path === undefined && clip.audio_in === undefined, `Silent clip ${index + 1} cannot set audio_path or audio_in`);
    }
    return {
      path, in: start, out: end, source_seconds: sourceSeconds,
      output_frames: clip.output_frames, duration, video_speed: sourceSeconds / duration,
      audio_mode: audioMode, audio_path: audioPath, audio_in: audioIn, gain_db: gain,
      monochrome, fade_in_frames: fadeInFrames,
    };
  });
  const frames = clips.reduce((sum, clip) => sum + clip.output_frames, 0);
  check(frames <= MAX_FRAMES, `Edit is ${frames} frames; maximum is ${MAX_FRAMES}`);
  return { clips, frames, duration: frames / FPS, width: 1280, height: 720, fps: FPS };
}

function atempoChain(speed) {
  check(Number.isFinite(speed) && speed > 0, 'Invalid audio speed');
  const parts = [];
  let value = speed;
  while (value > 100) { parts.push(100); value /= 100; }
  while (value < 0.5) { parts.push(0.5); value /= 0.5; }
  parts.push(value);
  return parts.map(part => `atempo=${part}`).join(',');
}

export function prepareEdit(configPath, outputPath) {
  const config = JSON.parse(readFileSync(configPath, 'utf8'));
  const plan = editPlan(config, dirname(resolve(configPath)));
  const output = resolve(outputPath);
  check(!existsSync(output), 'Output exists; choose a new path');
  check(!plan.clips.some(clip => clip.path === output || clip.audio_path === output), 'Output cannot replace a source');
  mkdirSync(dirname(output), { recursive: true });
  const args = ['-hide_banner', '-loglevel', 'error', '-n'];
  for (const clip of plan.clips) args.push('-i', clip.path);
  const carryoverInputs = new Map();
  for (const [index, clip] of plan.clips.entries()) {
    if (clip.audio_mode === 'carryover') {
      carryoverInputs.set(index, plan.clips.length + carryoverInputs.size);
      args.push('-i', clip.audio_path);
    }
  }
  const filters = [];
  for (const [index, clip] of plan.clips.entries()) {
    const ratio = clip.duration / clip.source_seconds;
    const monochrome = clip.monochrome ? ',hue=s=0' : '';
    const fade = clip.fade_in_frames ? `,fade=t=in:s=0:n=${clip.fade_in_frames}` : '';
    filters.push(`[${index}:v:0]trim=start=${clip.in}:end=${clip.out},setpts=${ratio}*(PTS-STARTPTS),fps=${FPS},tpad=stop_mode=clone:stop_duration=0.1,trim=end_frame=${clip.output_frames},setpts=N/(${FPS}*TB),scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1${monochrome}${fade},format=yuv420p[v${index}]`);
    const gain = clip.gain_db === 0 ? '' : `,volume=${clip.gain_db}dB`;
    if (clip.audio_mode === 'silence') {
      filters.push(`anullsrc=r=48000:cl=stereo,atrim=duration=${clip.duration}[a${index}]`);
    } else if (clip.audio_mode === 'carryover') {
      filters.push(`[${carryoverInputs.get(index)}:a:0]atrim=start=${clip.audio_in}:duration=${clip.duration},asetpts=PTS-STARTPTS,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo${gain}[a${index}]`);
    } else {
      filters.push(`[${index}:a:0]atrim=start=${clip.in}:end=${clip.out},asetpts=PTS-STARTPTS,${atempoChain(clip.video_speed)},aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,apad=whole_dur=${clip.duration},atrim=duration=${clip.duration}${gain}[a${index}]`);
    }
  }
  filters.push(`${plan.clips.map((_, index) => `[v${index}][a${index}]`).join('')}concat=n=${plan.clips.length}:v=1:a=1[v][a]`);
  args.push(
    '-filter_complex', filters.join(';'), '-map', '[v]', '-map', '[a]',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
    '-r', String(FPS), '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
    '-frames:v', String(plan.frames), '-movflags', '+faststart', output,
  );
  command('ffmpeg', args);
  const result = probe(output, true);
  const video = result.streams.find(stream => stream.codec_type === 'video');
  check(Number(video.nb_read_frames) === plan.frames, `Encoded output has ${video.nb_read_frames} frames; expected ${plan.frames}`);
  check(video.width === 1280 && video.height === 720 && video.avg_frame_rate === '24/1' && video.codec_name === 'h264', 'Encoded video failed format checks');
  check(result.streams.some(stream => stream.codec_type === 'audio'), 'Encoded video has no audio stream');
  const editRecord = `${output}.edit.json`;
  writeFileSync(editRecord, `${JSON.stringify({ ...plan, output, actual_duration: Number(result.format.duration) }, null, 2)}\n`);
  return { output, frames: plan.frames, duration: Number(result.format.duration), clips: plan.clips.length, edit_record: editRecord };
}
