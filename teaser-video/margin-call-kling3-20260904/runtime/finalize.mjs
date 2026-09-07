import { existsSync, readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, linkSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const TITLE = 'Please Sit Down — Margin Call tech homage';
const COMMENT = 'Fictional AI-generated homage to Margin Call (2011). Public figures did not perform or participate. Visuals: Kling 3 Pro; storyboard: built-in imagegen.';
const check = (condition, message) => { if (!condition) throw new Error(message); };
const sha256 = path => createHash('sha256').update(readFileSync(path)).digest('hex');

export async function finalize(inputPath, outputPath) {
  const input = resolve(inputPath);
  const output = resolve(outputPath);
  const editPath = `${input}.edit.json`;
  const reportPath = `${output}.finalization.json`;
  check(input !== output && !existsSync(output) && !existsSync(reportPath), 'Choose an unused final output path');
  // The assembly record is written only after encoding and its format checks finish.
  const deadline = Date.now() + 15 * 60 * 1000;
  while (!existsSync(input) || !existsSync(editPath)) {
    check(Date.now() < deadline, 'Timed out waiting for rough MP4 and its .edit.json');
    await new Promise(resolveWait => setTimeout(resolveWait, 1000));
  }
  const commands = [];
  const run = (executable, args) => {
    commands.push({ executable, args });
    const result = spawnSync(executable, args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
    check(!result.error && result.status === 0, `${executable} failed: ${result.error?.message || result.stderr}`);
    return result;
  };
  const probe = path => JSON.parse(run('ffprobe', ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', path]).stdout);
  const measure = path => {
    // loudnorm is used only as a meter, with its processed audio discarded.
    const result = run('ffmpeg', ['-hide_banner', '-nostdin', '-i', path, '-map', '0:a:0', '-af', 'loudnorm=I=-18:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-']);
    const match = result.stderr.match(/\{\s*"input_i"[\s\S]*?\}/);
    check(match, 'Loudness meter did not return measurements');
    const values = JSON.parse(match[0]);
    check(Number.isFinite(Number(values.input_i)) && Number.isFinite(Number(values.input_tp)), 'Invalid loudness measurement');
    return values;
  };
  const edit = JSON.parse(readFileSync(editPath, 'utf8'));
  const duration = edit.frames / edit.fps;
  check(Number.isFinite(duration) && duration > 0.04 && duration <= 59.5 && edit.fps === 24, 'Invalid rough edit duration or frame rate');
  const source = probe(input);
  const sourceVideo = source.streams.find(stream => stream.codec_type === 'video');
  check(sourceVideo?.codec_name === 'h264' && sourceVideo.width === 1920 && sourceVideo.height === 1080 && sourceVideo.avg_frame_rate === '24/1' && Number(sourceVideo.nb_frames) === edit.frames, 'Rough video does not match the 1080p/24 fps edit record');
  check(source.streams.some(stream => stream.codec_type === 'audio'), 'Rough video has no audio');
  mkdirSync(dirname(output), { recursive: true });
  const temporary = mkdtempSync(resolve(dirname(output), '.finalize-'));
  const ffmpegVersion = run('ffmpeg', ['-version']).stdout.split('\n')[0];
  const mixFilter = `[0:a:0]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[rough];anoisesrc=color=pink:amplitude=0.002:sample_rate=48000:duration=${duration}:seed=20260905,highpass=f=70,lowpass=f=1200,aformat=sample_fmts=fltp:channel_layouts=stereo[room];[rough][room]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,atrim=duration=${duration},afade=t=in:st=0:d=0.02,afade=t=out:st=${duration - 0.02}:d=0.02[a]`;
  try {
    const mixed = resolve(temporary, 'mixed.wav');
    run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-nostdin', '-n', '-i', input, '-filter_complex', mixFilter, '-map', '[a]', '-c:a', 'pcm_f32le', '-ar', '48000', '-ac', '2', mixed]);
    const mixedLoudness = measure(mixed);
    const targetGain = -18 - Number(mixedLoudness.input_i);
    const peakSafeGain = -1.7 - Number(mixedLoudness.input_tp);
    // Leave an already suitable mix at unity. Otherwise use only static gain.
    let gainDb = Math.abs(targetGain) <= 0.5 && peakSafeGain >= 0 ? 0 : Math.min(targetGain, peakSafeGain);
    const attempts = [];
    let candidate;
    let finalLoudness;
    for (let attempt = 0; attempt < 3; attempt++) {
      candidate = resolve(temporary, `final-${attempt + 1}.mp4`);
      run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-nostdin', '-n', '-i', input, '-i', mixed, '-map', '0:v:0', '-map', '1:a:0', '-map_metadata', '-1', '-c:v', 'copy', '-af', `volume=${gainDb}dB`, '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', '-t', String(duration), '-metadata', `title=${TITLE}`, '-metadata', `comment=${COMMENT}`, '-movflags', '+faststart', candidate]);
      finalLoudness = measure(candidate);
      attempts.push({ gain_db: gainDb, loudnorm: finalLoudness });
      if (Number(finalLoudness.input_tp) <= -1.5) break;
      // AAC can raise reconstructed peaks slightly; retain headroom after encoding.
      gainDb -= Number(finalLoudness.input_tp) + 1.7;
    }
    check(Number(finalLoudness.input_tp) <= -1.5, 'Final AAC true peak exceeds -1.5 dBTP');
    check(Math.abs(Number(finalLoudness.input_i) + 18) <= 1, `Static gain cannot meet the target within 1 LUFS: ${finalLoudness.input_i} LUFS; dynamics processing requires review`);
    const finalProbe = probe(candidate);
    const video = finalProbe.streams.find(stream => stream.codec_type === 'video');
    const audio = finalProbe.streams.find(stream => stream.codec_type === 'audio');
    check(video?.width === 1920 && video.height === 1080 && video.codec_name === 'h264' && video.avg_frame_rate === '24/1' && Number(video.nb_frames) === edit.frames, 'Final video format or frame count changed');
    check(audio?.codec_name === 'aac' && Number(audio.sample_rate) === 48000 && audio.channels === 2, 'Final audio format is invalid');
    check(Number(finalProbe.format.duration) <= 59.5, 'Final output exceeds the duration cap');
    check(finalProbe.format.tags.title === TITLE && finalProbe.format.tags.comment === COMMENT, 'Final metadata did not survive muxing');
    const videoHash = path => run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-nostdin', '-i', path, '-map', '0:v:0', '-c:v', 'copy', '-f', 'hash', '-hash', 'sha256', '-']).stdout.trim();
    const sourceVideoHash = videoHash(input);
    const finalVideoHash = videoHash(candidate);
    check(sourceVideoHash === finalVideoHash, 'Encoded video payload changed');
    const report = {
      created_at: new Date().toISOString(), input, output, edit_record: editPath,
      input_sha256: sha256(input), edit_sha256: sha256(editPath), output_sha256: sha256(candidate),
      ffmpeg_version: ffmpegVersion, frames: edit.frames, duration_seconds: duration,
      room_bed: { generator: 'ffmpeg anoisesrc', color: 'pink', amplitude: 0.002, seed: 20260905, highpass_hz: 70, lowpass_hz: 1200, sample_rate: 48000, channels: 2 },
      whole_cut_fades_seconds: 0.02, amix_normalize: false, dynamic_normalization: false,
      static_gain_db: attempts.at(-1).gain_db, mixed_loudnorm: mixedLoudness, encoded_attempts: attempts, final_loudnorm: finalLoudness,
      source_video_payload_sha256: sourceVideoHash, final_video_payload_sha256: finalVideoHash,
      metadata: { title: TITLE, comment: COMMENT }, final_probe: finalProbe, commands,
    };
    // Publish only a verified file. A hard link creates the final path atomically without overwriting.
    linkSync(candidate, output);
    writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`, { flag: 'wx' });
    return { output, report: reportPath, duration, frames: edit.frames, loudness_lufs: Number(finalLoudness.input_i), true_peak_dbtp: Number(finalLoudness.input_tp), static_gain_db: attempts.at(-1).gain_db, video_payload_unchanged: true };
  } finally { rmSync(temporary, { recursive: true, force: true }); }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [input, output] = process.argv.slice(2);
  if (!input || !output) { console.error('Usage: node finalize.mjs ROUGH.mp4 FINAL.mp4'); process.exitCode = 1; }
  else finalize(input, output).then(result => console.log(JSON.stringify(result, null, 2))).catch(error => { console.error(error.message); process.exitCode = 1; });
}
