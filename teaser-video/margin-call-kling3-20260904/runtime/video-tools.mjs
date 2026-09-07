import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, existsSync } from 'node:fs';
import { resolve, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { chromium } from '../../director-boardroom-v1/runtime/node_modules/playwright-core/index.mjs';

const RUNTIME = dirname(fileURLToPath(import.meta.url));
const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 24;
const LIMIT = 59.5;
function check(condition, message) { if (!condition) throw new Error(message); }
function command(name, args) { return execFileSync(name, args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }); }
export function probe(path) {
  return JSON.parse(command('ffprobe', ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', resolve(path)]));
}
export function editPlan(config, base) {
  check(Array.isArray(config.clips) && config.clips.length > 0, 'Config needs a nonempty clips array');
  const clips = config.clips.map((clip, index) => {
    check(typeof clip.path === 'string', `Clip ${index + 1} needs a local path`);
    const path = resolve(base, clip.path);
    const info = probe(path);
    check(info.streams.some(s => s.codec_type === 'video'), `No video stream: ${path}`);
    const sourceDuration = Number(info.format.duration);
    const start = clip.in ?? 0;
    const end = clip.out ?? sourceDuration;
    check(Number.isFinite(start) && Number.isFinite(end) && start >= 0 && end > start && end <= sourceDuration + 0.001, `Invalid trim for clip ${index + 1}`);
    // Round down to whole frames. The cap must remain true after fps conversion.
    const frames = Math.floor((end - start) * FPS + 1e-6);
    check(frames > 0, `Clip ${index + 1} is shorter than one output frame`);
    const duration = frames / FPS;
    const gain = clip.gain_db === undefined ? 0 : clip.gain_db;
    check(Number.isFinite(gain) && gain >= -12 && gain <= 12, `Invalid gain_db for clip ${index + 1}; expected -12 to 12`);
    check(clip.audio_in === undefined || clip.audio_path !== undefined, `Clip ${index + 1} has audio_in without audio_path`);
    let replacement = {};
    if (clip.audio_path !== undefined) {
      check(typeof clip.audio_path === 'string' && clip.audio_path.length > 0, `Clip ${index + 1} needs a local audio_path`);
      const audioPath = resolve(base, clip.audio_path);
      const audioStart = clip.audio_in === undefined ? 0 : clip.audio_in;
      check(Number.isFinite(audioStart) && audioStart >= 0, `Invalid audio_in for clip ${index + 1}`);
      const audio = probe(audioPath).streams.find(s => s.codec_type === 'audio');
      check(audio, `No audio stream: ${audioPath}`);
      const [numerator, denominator] = String(audio.time_base).split('/').map(Number);
      const audioDuration = Number.isFinite(Number(audio.duration)) ? Number(audio.duration) : Number(audio.duration_ts) * numerator / denominator;
      // Container duration can include video after the audio ends. Never pad replacement audio.
      check(Number.isFinite(audioDuration) && audioDuration > 0, `Cannot determine audio stream duration: ${audioPath}`);
      check(audioStart + duration <= audioDuration + 1e-6, `Replacement audio is too short for clip ${index + 1}`);
      replacement = { audio_path: audioPath, audio_in: audioStart };
    }
    return { path, in: start, out: end, frames, duration, has_audio: info.streams.some(s => s.codec_type === 'audio'), ...replacement, gain_db: gain };
  });
  const frames = clips.reduce((sum, clip) => sum + clip.frames, 0);
  check(frames / FPS <= LIMIT, `Edit is ${(frames / FPS).toFixed(3)}s; maximum is ${LIMIT}s`);
  return { clips, frames, duration: frames / FPS, width: WIDTH, height: HEIGHT, fps: FPS, interpolation: false };
}
export function assemble(configPath, outputPath) {
  const config = JSON.parse(readFileSync(configPath, 'utf8'));
  const plan = editPlan(config, dirname(resolve(configPath)));
  const output = resolve(outputPath);
  check(!existsSync(output), 'Output exists; choose a new path');
  check(!plan.clips.some(clip => clip.path === output || clip.audio_path === output), 'Output cannot replace a source');
  mkdirSync(dirname(output), { recursive: true });
  const args = ['-hide_banner', '-loglevel', 'error', '-n'];
  for (const clip of plan.clips) args.push('-i', clip.path);
  const audioInputs = new Map();
  for (const [i, clip] of plan.clips.entries()) {
    if (clip.audio_path) {
      audioInputs.set(i, plan.clips.length + audioInputs.size);
      args.push('-i', clip.audio_path);
    }
  }
  const filters = [];
  for (const [i, clip] of plan.clips.entries()) {
    // Fit without cropping. Native 1916×1080 Kling frames need only 2px side padding.
    filters.push(`[${i}:v:0]trim=start=${clip.in}:end=${clip.out},setpts=PTS-STARTPTS,fps=${FPS},scale=${WIDTH}:${HEIGHT}:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=${WIDTH}:${HEIGHT}:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p,tpad=stop_mode=clone:stop_duration=0.1,trim=duration=${clip.duration}[v${i}]`);
    const gain = clip.gain_db === 0 ? '' : `,volume=${clip.gain_db}dB`;
    if (clip.audio_path) filters.push(`[${audioInputs.get(i)}:a:0]asetpts=PTS-STARTPTS,atrim=start=${clip.audio_in}:duration=${clip.duration},asetpts=PTS-STARTPTS,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo${gain}[a${i}]`);
    else if (clip.has_audio) filters.push(`[${i}:a:0]atrim=start=${clip.in}:end=${clip.out},asetpts=PTS-STARTPTS,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,apad=whole_dur=${clip.duration},atrim=duration=${clip.duration}${gain}[a${i}]`);
    else filters.push(`anullsrc=r=48000:cl=stereo,atrim=duration=${clip.duration}[a${i}]`);
  }
  filters.push(plan.clips.map((_, i) => `[v${i}][a${i}]`).join('') + `concat=n=${plan.clips.length}:v=1:a=1[v][a]`);
  args.push('-filter_complex', filters.join(';'), '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', '-t', String(plan.duration), '-movflags', '+faststart', output);
  command('ffmpeg', args);
  const result = probe(output);
  const video = result.streams.find(s => s.codec_type === 'video');
  check(Number(result.format.duration) <= LIMIT, 'Encoded output exceeds 59.5s; do not use this file');
  check(video.width === WIDTH && video.height === HEIGHT && video.avg_frame_rate === '24/1' && video.codec_name === 'h264', 'Encoded video failed format checks');
  const audio = result.streams.find(s => s.codec_type === 'audio');
  check(audio?.codec_name === 'aac' && Number(audio.sample_rate) === 48000 && audio.channels === 2, 'Encoded audio failed AAC/48 kHz/stereo format checks');
  writeFileSync(`${output}.edit.json`, JSON.stringify({ ...plan, output, actual_duration: Number(result.format.duration) }, null, 2) + '\n');
  return { output, duration: Number(result.format.duration), clips: plan.clips.length, edit_record: `${output}.edit.json` };
}
function escape(value) { return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;'); }
export async function inspect(inputPath, outputDir, count = 12) {
  check(Number.isInteger(count) && count >= 2 && count <= 36, 'Sample count must be 2–36');
  const input = resolve(inputPath);
  const directory = resolve(outputDir);
  check(!existsSync(resolve(directory, 'contact-sheet.png')), 'Contact sheet exists; choose a new directory');
  mkdirSync(directory, { recursive: true });
  const info = probe(input);
  const duration = Number(info.format.duration);
  check(Number.isFinite(duration) && duration > 0 && info.streams.some(s => s.codec_type === 'video'), 'Invalid video');
  writeFileSync(resolve(directory, 'probe.json'), JSON.stringify(info, null, 2) + '\n');
  const temporary = mkdtempSync(resolve(RUNTIME, '.frames-'));
  let browser;
  try {
    const samples = [];
    for (let i = 0; i < count; i++) {
      const seconds = i * Math.max(0, duration - 0.15) / (count - 1);
      const frame = resolve(temporary, `${i}.jpg`);
      command('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-ss', seconds.toFixed(4), '-i', input, '-frames:v', '1', '-vf', 'scale=384:216:force_original_aspect_ratio=decrease,pad=384:216:(ow-iw)/2:(oh-ih)/2', '-q:v', '3', frame]);
      samples.push({ seek_seconds: Number(seconds.toFixed(4)), image: readFileSync(frame).toString('base64') });
    }
    const html = `<!doctype html><meta charset="utf-8"><title>${escape(basename(input))} samples</title><style>*{box-sizing:border-box}body{margin:0;padding:24px;background:#151515;color:#eee;font:15px system-ui}h1{font-size:20px;margin:0 0 8px}p{margin:0 0 20px;color:#bbb}.grid{display:grid;grid-template-columns:repeat(3,384px);gap:16px}figure{margin:0;background:#222}img{display:block;width:384px;height:216px}figcaption{padding:8px;font-variant-numeric:tabular-nums}</style><h1>${escape(basename(input))}</h1><p>Analysis only · source ${duration.toFixed(3)}s · labels show seek timestamps</p><div class="grid">${samples.map((sample, i) => `<figure><img src="data:image/jpeg;base64,${sample.image}"><figcaption>${i + 1} · ${sample.seek_seconds.toFixed(3)}s</figcaption></figure>`).join('')}</div>`;
    const pagePath = resolve(directory, 'contact-sheet.html');
    writeFileSync(pagePath, html);
    const executablePath = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
    browser = await chromium.launch({ executablePath, headless: true });
    const page = await browser.newPage({ viewport: { width: 1232, height: 800 }, deviceScaleFactor: 1 });
    await page.setContent(html);
    await page.locator('img').evaluateAll(images => Promise.all(images.map(image => image.decode())));
    await page.screenshot({ path: resolve(directory, 'contact-sheet.png'), fullPage: true });
    writeFileSync(resolve(directory, 'samples.json'), JSON.stringify({ input, duration, samples: samples.map(({ seek_seconds }) => ({ seek_seconds })) }, null, 2) + '\n');
    return { probe: resolve(directory, 'probe.json'), contact_sheet: resolve(directory, 'contact-sheet.png'), html: pagePath, count, duration };
  } finally { await browser?.close(); rmSync(temporary, { recursive: true, force: true }); }
}
async function main() {
  const [mode, input, output, count] = process.argv.slice(2);
  check(input && ['probe', 'plan', 'assemble', 'inspect'].includes(mode), 'Usage: node video-tools.mjs probe VIDEO | plan EDIT.json | assemble EDIT.json OUTPUT.mp4 | inspect VIDEO OUTPUT_DIR [COUNT]');
  if (mode === 'probe') return probe(input);
  if (mode === 'plan') return editPlan(JSON.parse(readFileSync(input, 'utf8')), dirname(resolve(input)));
  check(output, 'Output path is required');
  if (mode === 'assemble') return assemble(input, output);
  return inspect(input, output, count === undefined ? 12 : Number(count));
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then(result => console.log(JSON.stringify(result, null, 2))).catch(error => { console.error(error.message); process.exitCode = 1; });
}
