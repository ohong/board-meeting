import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { editPlan, prepareEdit, probe } from './video-tools.mjs';

test('prepare-edit emits the requested frame count with retimed, silent, and carryover audio clips', () => {
  const root = mkdtempSync(resolve(tmpdir(), 'shot-edit-test-'));
  const ffmpeg = args => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args]);
  try {
    const sound = resolve(root, 'sound.mp4');
    const silent = resolve(root, 'silent.mp4');
    const donor = resolve(root, 'donor.wav');
    ffmpeg(['-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=30:duration=2', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=2', '-c:v', 'libx264', '-c:a', 'aac', '-shortest', sound]);
    ffmpeg(['-f', 'lavfi', '-i', 'color=blue:size=640x480:rate=24:duration=2', '-c:v', 'libx264', '-an', silent]);
    ffmpeg(['-f', 'lavfi', '-i', 'sine=frequency=880:sample_rate=48000:duration=3', '-c:a', 'pcm_s16le', donor]);
    const config = {
      clips: [
        { path: 'sound.mp4', in: 0, out: 1, output_frames: 12, audio_mode: 'source' },
        { path: 'silent.mp4', in: 0, out: 1, output_frames: 24, audio_mode: 'silence' },
        { path: 'silent.mp4', in: 0, out: 1.5, output_frames: 24, audio_mode: 'carryover', audio_path: 'donor.wav', audio_in: 0.5 },
      ],
    };
    const plan = editPlan(config, root);
    assert.equal(plan.frames, 60);
    assert.deepEqual(plan.clips.map(clip => clip.video_speed), [2, 1, 1.5]);
    const configPath = resolve(root, 'edit.json');
    const output = resolve(root, 'edit.mp4');
    writeFileSync(configPath, JSON.stringify(config));
    const result = prepareEdit(configPath, output);
    assert.equal(result.frames, 60);
    const info = probe(output, true);
    const video = info.streams.find(stream => stream.codec_type === 'video');
    assert.deepEqual([video.width, video.height, video.avg_frame_rate, Number(video.nb_read_frames)], [1280, 720, '24/1', 60]);
    assert.ok(info.streams.some(stream => stream.codec_type === 'audio'));
    const record = JSON.parse(readFileSync(result.edit_record, 'utf8'));
    assert.deepEqual(record.clips.map(clip => clip.audio_mode), ['source', 'silence', 'carryover']);
    assert.throws(() => prepareEdit(configPath, output), /Output exists/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('edit planning rejects ambiguous audio and non-integral frame counts', () => {
  const root = mkdtempSync(resolve(tmpdir(), 'shot-edit-invalid-'));
  try {
    const video = resolve(root, 'silent.mp4');
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=blue:size=320x180:rate=24:duration=1', '-c:v', 'libx264', '-an', video]);
    assert.throws(() => editPlan({ clips: [{ path: video, output_frames: 1.5 }] }, root), /output_frames/);
    assert.throws(() => editPlan({ clips: [{ path: video, output_frames: 12, audio_mode: 'source' }] }, root), /no audio/i);
    assert.throws(() => editPlan({ clips: [{ path: video, output_frames: 12, audio_mode: 'silence', audio_path: video }] }, root), /cannot set/);
    assert.equal(editPlan({ clips: [{ path: video, output_frames: 1800 }] }, root).frames, 1800);
    assert.throws(() => editPlan({ clips: [{ path: video, output_frames: 1801 }] }, root), /maximum is 1800/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
