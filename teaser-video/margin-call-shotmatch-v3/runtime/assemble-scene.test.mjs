import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { assembleScene, scenePlan } from './assemble-scene.mjs';
import { probe } from './video-tools.mjs';

function monoWindow(pcm, start, duration) {
  const first = Math.round(start * 48000);
  const count = Math.round(duration * 48000);
  return Array.from({ length: count }, (_, index) => pcm.readInt16LE((first + index) * 4));
}

function rms(samples) {
  return Math.sqrt(samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length);
}

function toneMagnitude(samples, frequency) {
  let sine = 0;
  let cosine = 0;
  for (let index = 0; index < samples.length; index++) {
    const phase = 2 * Math.PI * frequency * index / 48000;
    sine += samples[index] * Math.sin(phase);
    cosine += samples[index] * Math.cos(phase);
  }
  return Math.hypot(sine, cosine) / samples.length;
}

test('scene assembly builds a normalized master and exact monochrome picture timeline', () => {
  const root = mkdtempSync(resolve(tmpdir(), 'assemble-scene-test-'));
  const ffmpeg = args => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args]);
  try {
    ffmpeg(['-f', 'lavfi', '-i', 'color=red:size=320x180:rate=30:duration=2', '-c:v', 'libx264', '-an', resolve(root, 'red.mp4')]);
    ffmpeg(['-f', 'lavfi', '-i', 'color=blue:size=320x180:rate=30:duration=2', '-c:v', 'libx264', '-an', resolve(root, 'blue.mp4')]);
    ffmpeg(['-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=2', '-c:a', 'pcm_s16le', resolve(root, 'early.wav')]);
    ffmpeg(['-f', 'lavfi', '-i', 'sine=frequency=880:sample_rate=48000:duration=2', '-c:a', 'pcm_s16le', resolve(root, 'later.wav')]);
    ffmpeg(['-f', 'lavfi', '-i', 'sine=frequency=120:sample_rate=48000:duration=1', '-filter:a', 'volume=0.3', '-c:a', 'pcm_s16le', resolve(root, 'room.wav')]);
    const manifest = {
      duration: 2,
      opening_fade_frames: 6,
      room_tone_path: 'room.wav',
      audio_segments: [
        { id: 'early', path: 'early.wav', in: 0.25, out: 0.75, start: 0, duration: 0.5 },
        { id: 'later', path: 'later.wav', in: 0.5, out: 1.5, start: 1, duration: 1, gain_db: -2 },
      ],
      pictures: [
        { path: 'red.mp4', in: 0, out: 1.2, start: 0, end: 1 },
        { path: 'blue.mp4', in: 0, out: 0.25, start: 1, end: 2, sync_audio_id: 'later' },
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
    assert.deepEqual(record.plan.audio_segments.map(segment => segment.speed), [1, 1]);
    assert.equal(record.plan.pictures[1].in, 0.5);
    assert.equal(record.plan.pictures[1].out, 1.5);
    assert.equal(record.plan.room_tone_gain_db, -36);
    const pcm = ffmpeg(['-i', result.master, '-f', 's16le', '-acodec', 'pcm_s16le', '-ar', '48000', '-ac', '2', 'pipe:1']);
    assert.equal(pcm.length, 2 * 48000 * 2 * 2);
    const early = monoWindow(pcm, 0.1, 0.25);
    const gap = monoWindow(pcm, 0.65, 0.2);
    const later = monoWindow(pcm, 1.15, 0.25);
    assert.ok(toneMagnitude(early, 440) > toneMagnitude(early, 880) * 8, 'The opening window must contain the 440 Hz segment');
    assert.ok(toneMagnitude(later, 880) > toneMagnitude(later, 440) * 8, 'The later window must contain the 880 Hz segment');
    assert.ok(rms(early) > rms(gap) * 8, 'The gap must contain only quiet room tone');
    assert.ok(rms(later) > rms(gap) * 8, 'The later segment must begin after the gap');
    assert.throws(() => assembleScene(manifestPath, output), /Output exists/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a 61.25-second master keeps dialogue at the opening and through the exact final sample', () => {
  const root = mkdtempSync(resolve(tmpdir(), 'assemble-scene-long-test-'));
  const ffmpeg = args => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args], { maxBuffer: 32 * 1024 * 1024 });
  try {
    ffmpeg(['-f', 'lavfi', '-i', 'color=black:size=32x32:rate=24:duration=1', '-c:v', 'libx264', '-an', resolve(root, 'picture.mp4')]);
    ffmpeg(['-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=1', '-c:a', 'pcm_s16le', resolve(root, 'early.wav')]);
    ffmpeg(['-f', 'lavfi', '-i', 'sine=frequency=880:sample_rate=48000:duration=1', '-c:a', 'pcm_s16le', resolve(root, 'later.wav')]);
    const manifestPath = resolve(root, 'scene.json');
    writeFileSync(manifestPath, JSON.stringify({
      duration: 61.25,
      audio_segments: [
        { id: 'early', path: 'early.wav', in: 0.2, out: 0.7, start: 0, duration: 0.5 },
        { id: 'later', path: 'later.wav', in: 0.2, out: 0.7, start: 60.75, duration: 0.5 },
      ],
      pictures: [{ path: 'picture.mp4', in: 0, out: 1, start: 0, end: 61.25 }],
    }));
    const result = assembleScene(manifestPath, resolve(root, 'scene.mp4'));
    const pcm = ffmpeg(['-i', result.master, '-f', 's16le', '-acodec', 'pcm_s16le', '-ar', '48000', '-ac', '2', 'pipe:1']);
    assert.equal(pcm.length, Math.round(61.25 * 48000) * 2 * 2);
    const early = monoWindow(pcm, 0.1, 0.25);
    const silentMiddle = monoWindow(pcm, 20, 0.25);
    const later = monoWindow(pcm, 60.85, 0.25);
    assert.ok(toneMagnitude(early, 440) > toneMagnitude(early, 880) * 8);
    assert.ok(rms(silentMiddle) < rms(early) / 100);
    assert.ok(toneMagnitude(later, 880) > toneMagnitude(later, 440) * 8);
    assert.ok(rms(later) > rms(silentMiddle) * 100);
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
      audio_segments: [{ id: 'dialogue', path: 'audio.wav', in: 0, out: 1, start: 0.5, duration: 1 }],
      pictures: [
        { path: 'picture.mp4', in: 0, out: 1, start: 0, end: 1 },
        { path: 'picture.mp4', in: 0, out: 1, start: 1, end: 2 },
      ],
    };
    assert.equal(scenePlan(base, root).duration_frames, 48);
    const synchronized = scenePlan({
      ...base,
      audio_segments: [{ id: 'dialogue', path: 'audio.wav', in: 0, out: 2, start: 0.25, duration: 1 }],
      pictures: [
        { path: 'picture.mp4', in: 0, out: 0.5, start: 0, end: 0.5 },
        { path: 'picture.mp4', in: 0, out: 0.25, start: 0.5, end: 1, sync_audio_id: 'dialogue' },
        { path: 'picture.mp4', in: 0, out: 1, start: 1, end: 2 },
      ],
    }, root);
    assert.equal(synchronized.pictures[1].in, 0.5);
    assert.equal(synchronized.pictures[1].out, 1.5);
    assert.throws(() => scenePlan({ ...base, pictures: [base.pictures[0], { ...base.pictures[1], start: 1.5 }] }, root), /gap or overlap/);
    assert.throws(() => scenePlan({ ...base, pictures: [base.pictures[0], { ...base.pictures[1], start: 0.5 }] }, root), /gap or overlap/);
    assert.throws(() => scenePlan({ ...base, duration: 75 + 1 / 24 }, root), /at most 75/);
    assert.throws(() => scenePlan({ ...base, pictures: [{ ...base.pictures[0], sync_audio_id: 'missing' }, base.pictures[1]] }, root), /unknown audio segment/);
    assert.throws(() => scenePlan({ ...base, audio_segments: [...base.audio_segments, { ...base.audio_segments[0] }] }, root), /Duplicate audio segment id/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
