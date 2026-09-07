import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { assembleScene, scenePlan } from './assemble-scene.mjs';
import { probe } from './video-tools.mjs';

test('scene assembly builds a normalized master and exact monochrome picture timeline', () => {
  const root = mkdtempSync(resolve(tmpdir(), 'assemble-scene-test-'));
  const ffmpeg = args => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args]);
  try {
    ffmpeg(['-f', 'lavfi', '-i', 'color=red:size=320x180:rate=30:duration=2', '-c:v', 'libx264', '-an', resolve(root, 'red.mp4')]);
    ffmpeg(['-f', 'lavfi', '-i', 'color=blue:size=320x180:rate=30:duration=2', '-c:v', 'libx264', '-an', resolve(root, 'blue.mp4')]);
    ffmpeg(['-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=3', '-c:a', 'pcm_s16le', resolve(root, 'dialogue.wav')]);
    ffmpeg(['-f', 'lavfi', '-i', 'anoisesrc=color=pink:amplitude=0.03:sample_rate=48000:duration=1', '-c:a', 'pcm_s16le', resolve(root, 'room.wav')]);
    const manifest = {
      duration: 2,
      opening_fade_frames: 6,
      room_tone_path: 'room.wav',
      audio_segments: [
        { path: 'dialogue.wav', in: 0, out: 1, start: 0, duration: 0.9 },
        { path: 'dialogue.wav', in: 1, out: 2, start: 1.1, duration: 0.8, gain_db: -2 },
      ],
      pictures: [
        { path: 'red.mp4', in: 0, out: 1.2, start: 0, end: 1 },
        { path: 'blue.mp4', in: 0.25, out: 1.25, start: 1, end: 2 },
      ],
    };
    const manifestPath = resolve(root, 'scene.json');
    const output = resolve(root, 'scene.mp4');
    writeFileSync(manifestPath, JSON.stringify(manifest));
    const result = assembleScene(manifestPath, output);
    assert.equal(result.frames, 48);
    assert.ok(result.loudness.integrated_lufs >= -18 && result.loudness.integrated_lufs <= -16);
    assert.ok(result.loudness.true_peak_dbfs <= -1.4);
    const info = probe(output, true);
    assert.equal(Number(info.streams.find(stream => stream.codec_type === 'video').nb_read_frames), 48);
    const pixel = ffmpeg(['-ss', '1.5', '-i', output, '-frames:v', '1', '-vf', 'scale=1:1', '-pix_fmt', 'rgb24', '-f', 'rawvideo', 'pipe:1']);
    const channels = [...Buffer.from(pixel, 'binary')];
    assert.ok(Math.max(...channels) - Math.min(...channels) <= 3, `Expected grayscale pixel, received ${channels}`);
    const record = JSON.parse(readFileSync(result.scene_record, 'utf8'));
    assert.deepEqual(record.plan.audio_segments.map(segment => segment.speed), [1 / 0.9, 1.25]);
    assert.equal(record.plan.room_tone_gain_db, -36);
    assert.throws(() => assembleScene(manifestPath, output), /Output exists/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('scene plan rejects picture gaps, overlaps, and the 75-second boundary', () => {
  const root = mkdtempSync(resolve(tmpdir(), 'assemble-scene-invalid-'));
  try {
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=black:size=320x180:rate=24:duration=2', '-c:v', 'libx264', '-an', resolve(root, 'picture.mp4')]);
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=2', '-c:a', 'pcm_s16le', resolve(root, 'audio.wav')]);
    const base = {
      duration: 2,
      audio_segments: [{ path: 'audio.wav', in: 0, out: 1, start: 0.5, duration: 1 }],
      pictures: [
        { path: 'picture.mp4', in: 0, out: 1, start: 0, end: 1 },
        { path: 'picture.mp4', in: 0, out: 1, start: 1, end: 2 },
      ],
    };
    assert.equal(scenePlan(base, root).duration_frames, 48);
    assert.throws(() => scenePlan({ ...base, pictures: [base.pictures[0], { ...base.pictures[1], start: 1.5 }] }, root), /gap or overlap/);
    assert.throws(() => scenePlan({ ...base, pictures: [base.pictures[0], { ...base.pictures[1], start: 0.5 }] }, root), /gap or overlap/);
    assert.throws(() => scenePlan({ ...base, duration: 75 + 1 / 24 }, root), /at most 75/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
