import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { assemble, editPlan, inspect, probe } from './video-tools.mjs';

test('local assembly preserves native 1080p framing and sound, pads silent clips, enforces cap, and creates a timestamped contact sheet', async () => {
  const root = mkdtempSync(resolve(dirname(fileURLToPath(import.meta.url)), '.video-test-'));
  try {
    const sound = resolve(root, 'sound.mp4');
    const silent = resolve(root, 'silent.mp4');
    const output = resolve(root, 'edit.mp4');
    const configPath = resolve(root, 'edit.json');
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=white:size=1916x1080:rate=24:duration=1.5', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=1.5', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', sound]);
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=blue:size=640x480:rate=24:duration=1', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', silent]);
    const config = { clips: [{ path: sound, in: 0.25, out: 1.25 }, { path: silent, out: 0.5 }] };
    writeFileSync(configPath, JSON.stringify(config));
    const plan = editPlan(config, root);
    assert.equal(plan.duration, 1.5);
    assert.deepEqual([plan.width, plan.height, plan.fps], [1920, 1080, 24]);
    assert.equal(plan.interpolation, false);
    assert.throws(() => editPlan({ clips: Array.from({ length: 40 }, () => ({ path: sound })) }, root), /maximum is 59.5/);
    assert.throws(() => editPlan({ clips: [{ path: sound, out: 10 }] }, root), /Invalid trim/);
    const result = assemble(configPath, output);
    assert.equal(result.duration, 1.5);
    assert.throws(() => assemble(configPath, output), /Output exists/);
    const info = probe(output);
    const video = info.streams.find(s => s.codec_type === 'video');
    assert.deepEqual([video.width, video.height, video.avg_frame_rate, video.codec_name, video.sample_aspect_ratio, Number(video.nb_frames)], [1920, 1080, '24/1', 'h264', '1:1', 36]);
    const audio = info.streams.find(s => s.codec_type === 'audio');
    assert.deepEqual([audio.codec_name, Number(audio.sample_rate), audio.channels], ['aac', 48000, 2]);
    const frame = execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', output, '-frames:v', '1', '-pix_fmt', 'gray', '-f', 'rawvideo', 'pipe:1'], { maxBuffer: 4 * 1024 * 1024 });
    const luma = (x, y) => frame[y * 1920 + x];
    for (const x of [0, 1, 1918, 1919]) assert.ok(luma(x, 540) < 20, 'Native frame must have two black columns on each side');
    for (const x of [2, 3, 1916, 1917]) assert.ok(luma(x, 540) > 230, 'Native frame must retain its full 1916-pixel width');
    for (const y of [0, 1079]) assert.ok(luma(960, y) > 230, 'Native frame must retain its full 1080-pixel height');
    const pcm = execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', output, '-map', '0:a:0', '-ac', '1', '-ar', '48000', '-f', 's16le', 'pipe:1']);
    const rms = (start, end) => {
      let sum = 0;
      for (let i = start; i < end; i++) sum += (pcm.readInt16LE(i * 2) / 32768) ** 2;
      return Math.sqrt(sum / (end - start));
    };
    assert.ok(rms(4800, 24000) > 0.03, 'Native audio must remain audible');
    assert.ok(rms(62400, 67200) < 0.002, 'Silent source must remain silent');
    const sheet = await inspect(output, resolve(root, 'inspection'), 3);
    assert.ok(existsSync(sheet.contact_sheet));
    assert.ok(existsSync(sheet.probe));
    assert.equal(sheet.count, 3);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('replacement audio uses its own trim and gain, and rejects unavailable audio', () => {
  const root = mkdtempSync(resolve(tmpdir(), 'reaction-audio-test-'));
  const ffmpeg = args => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args]);
  try {
    const picture = resolve(root, 'picture.mp4');
    const donor = resolve(root, 'donor.wav');
    const silent = resolve(root, 'silent.mp4');
    const shortAudio = resolve(root, 'short-audio.mp4');
    ffmpeg(['-f', 'lavfi', '-i', 'color=blue:size=320x180:rate=24:duration=2', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=2', '-c:v', 'libx264', '-c:a', 'aac', picture]);
    ffmpeg(['-f', 'lavfi', '-i', 'sine=frequency=880:sample_rate=48000:duration=1', '-af', 'adelay=500:all=1', '-c:a', 'pcm_s16le', donor]);
    ffmpeg(['-i', picture, '-an', '-c:v', 'copy', silent]);
    ffmpeg(['-i', picture, '-f', 'lavfi', '-i', 'sine=frequency=880:sample_rate=48000:duration=0.25', '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', shortAudio]);
    const replacement = { path: 'picture.mp4', in: 0.25, out: 0.76, audio_path: 'donor.wav', audio_in: 0.5 };
    const planFor = clip => editPlan({ clips: [clip] }, root);
    const planned = planFor(replacement).clips[0];
    assert.equal(planned.duration, 0.5, 'Replacement length follows rounded output frames');
    assert.equal(planned.audio_path, donor, 'Relative paths resolve from the edit directory');
    assert.equal(planned.audio_in, 0.5);
    assert.equal(planned.gain_db, 0);
    assert.equal(planFor({ ...replacement, audio_in: undefined }).clips[0].audio_in, 0);
    assert.doesNotThrow(() => planFor({ ...replacement, audio_in: 1 }));
    assert.throws(() => planFor({ ...replacement, audio_in: 1.001 }), /Replacement audio is too short/);
    assert.throws(() => planFor({ ...replacement, audio_path: 'silent.mp4' }), /No audio stream/);
    assert.throws(() => planFor({ ...replacement, audio_path: 'missing.wav' }));
    assert.ok(Number(probe(shortAudio).format.duration) > 1.9);
    assert.throws(() => planFor({ ...replacement, audio_path: 'short-audio.mp4', audio_in: 0 }), /Replacement audio is too short/);
    assert.throws(() => planFor({ path: 'picture.mp4', audio_in: 0 }), /audio_in without audio_path/);
    for (const invalid of [null, '0', -0.1, Infinity, NaN]) {
      assert.throws(() => planFor({ ...replacement, audio_in: invalid }), /Invalid audio_in/);
    }
    for (const invalid of [null, '0', -12.01, 12.01, Infinity, NaN]) {
      assert.throws(() => planFor({ ...replacement, gain_db: invalid }), /Invalid gain_db/);
    }
    for (const gain_db of [-12, 12]) assert.doesNotThrow(() => planFor({ ...replacement, gain_db }));

    const configPath = resolve(root, 'edit.json');
    const output = resolve(root, 'edit.mp4');
    // Compare the chosen tones and gains within one encode, away from AAC boundaries.
    writeFileSync(configPath, JSON.stringify({ clips: [
      replacement,
      { ...replacement, gain_db: -6 },
      { path: 'picture.mp4', in: 0.25, out: 0.75 },
      { path: 'picture.mp4', in: 0.25, out: 0.75, gain_db: 6 },
    ] }));
    const result = assemble(configPath, output);
    assert.equal(result.duration, 2);
    const record = JSON.parse(readFileSync(result.edit_record, 'utf8'));
    assert.equal(record.clips[1].gain_db, -6);
    assert.equal(record.clips[1].audio_path, donor);
    const pcm = ffmpeg(['-i', output, '-map', '0:a:0', '-ac', '1', '-ar', '48000', '-f', 'f32le', 'pipe:1']);
    const rms = start => {
      let sum = 0;
      for (let i = start; i < start + 12000; i++) sum += pcm.readFloatLE(i * 4) ** 2;
      return Math.sqrt(sum / 12000);
    };
    const tone = (start, frequency) => {
      let real = 0;
      let imaginary = 0;
      for (let i = 0; i < 12000; i++) {
        const sample = pcm.readFloatLE((start + i) * 4);
        const phase = 2 * Math.PI * frequency * i / 48000;
        real += sample * Math.cos(phase);
        imaginary += sample * Math.sin(phase);
      }
      return Math.hypot(real, imaginary) / 12000;
    };
    assert.ok(rms(4800) > 0.03, 'audio_in must skip the donor silence');
    assert.ok(tone(4800, 880) > 20 * tone(4800, 440), 'Reaction picture must use donor audio');
    assert.ok(tone(52800, 440) > 20 * tone(52800, 880), 'Default must preserve native audio');
    assert.ok(Math.abs(rms(28800) / rms(4800) - 10 ** (-6 / 20)) < 0.025, 'Replacement gain must be -6 dB');
    assert.ok(Math.abs(rms(76800) / rms(52800) - 10 ** (6 / 20)) < 0.04, 'Native gain must be +6 dB');
  } finally { rmSync(root, { recursive: true, force: true }); }
});
