#!/usr/bin/env python3
"""Original deterministic Boardroom cue. Requires numpy and ffmpeg only."""
from pathlib import Path
import hashlib
import json
import math
import subprocess
import wave

import numpy as np

SR = 48_000
DURATION = 20.0
SEED = 9052026
ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "audio-source"
OUTPUT = ROOT / "public" / "audio"
rng = np.random.default_rng(SEED)
dry = np.zeros((int(SR * DURATION), 2), dtype=np.float64)
wet = np.zeros_like(dry)


def hz(midi):
    return 440.0 * 2.0 ** ((midi - 69) / 12)


def filtered_noise(length, cutoff=3500):
    noise = rng.normal(0, 1, length)
    spectrum = np.fft.rfft(noise)
    frequencies = np.fft.rfftfreq(length, 1 / SR)
    spectrum *= 1 / np.sqrt(1 + (frequencies / cutoff) ** 8)
    return np.fft.irfft(spectrum, length)


def add(signal, start, gain=1.0, pan=0.0, room=0.24):
    first = round(start * SR)
    count = min(len(signal), len(dry) - first)
    if count <= 0:
        return
    angle = (pan + 1) * math.pi / 4
    stereo = signal[:count, None] * np.array([math.cos(angle), math.sin(angle)]) * gain
    dry[first:first + count] += stereo
    wet[first:first + count] += stereo * room


def mallet(note, velocity=1.0, length=1.65):
    t = np.arange(round(length * SR)) / SR
    f = hz(note)
    attack = 1 - np.exp(-t / 0.0035)
    signal = np.zeros_like(t)
    # A harmonic wooden core, with a quiet inharmonic glass partial.
    for ratio, amplitude, decay in [(1, 1, .54), (2, .21, .22), (3, .055, .12), (2.756, .065, .18)]:
        phase = 2 * np.pi * f * ratio * t
        phase += .32 * np.sin(2 * np.pi * f * t) * np.exp(-t / .018)
        signal += amplitude * np.sin(phase) * np.exp(-t / decay)
    signal += .015 * filtered_noise(len(t), 2900) * np.exp(-t / .012)
    signal *= attack * np.minimum(1, (length - t) / .07)
    return signal * velocity * .16


def bass(note, length=.72):
    t = np.arange(round(length * SR)) / SR
    envelope = (1 - np.exp(-t / .014)) * np.exp(-t / .43)
    envelope *= np.minimum(1, (length - t) / .10)
    f = hz(note)
    return .22 * envelope * (np.sin(2 * np.pi * f * t) + .16 * np.sin(4 * np.pi * f * t) + .045 * np.sin(6 * np.pi * f * t))


def key(note, length=2.5):
    t = np.arange(round(length * SR)) / SR
    envelope = (1 - np.exp(-t / .032)) * np.exp(-t / .80)
    envelope *= np.minimum(1, (length - t) / .14)
    f = hz(note)
    return .055 * envelope * (np.sin(2 * np.pi * f * t) + .17 * np.sin(2 * np.pi * f * 2.002 * t))


def percussion(kind):
    length = .20 if kind == "brush" else .12
    t = np.arange(round(length * SR)) / SR
    noise = filtered_noise(len(t), 4800 if kind == "brush" else 2400)
    if kind == "brush":
        noise -= filtered_noise(len(t), 400) * .15
        return .027 * noise * (1 - np.exp(-t / .002)) * np.exp(-t / .035)
    return .031 * (noise * .3 + np.sin(2 * np.pi * 570 * t)) * np.exp(-t / .012) * (1 - np.exp(-t / .001))


# Four connected cells share a 120 BPM pulse. The longer final cell lets the
# recommendation settle; sustained keys overlap each change without air sweeps.
phrases = [
    (0.0, 4.0, 38, [62, 66, 69, 73], [74, 78, 81, 78, 76, 73, 74]),
    (4.0, 4.0, 35, [62, 66, 69, 73], [78, 81, 85, 81, 78, 76, 73]),
    (8.0, 4.5, 31, [59, 62, 66, 69], [74, 78, 81, 83, 81, 78, 76]),
    (12.5, 4.5, 33, [61, 64, 69, 74], [76, 81, 78, 76, 73, 69, 73]),
]
offsets = [0, .5, 1.0, 1.75, 2.5, 3.0, 3.5]
for index, (start, duration, root, chord, melody) in enumerate(phrases):
    for j, note in enumerate(chord):
        add(key(note, 3.1), start + .026 * j, pan=(j - 1.5) * .25, room=.52)
        # A quiet second voicing bridges into the next scene.
        add(key(note, 2.4), start + 2.5 + .020 * j, gain=.38,
            pan=(1.5 - j) * .20, room=.58)
    for j, (offset, note) in enumerate(zip(offsets, melody)):
        add(mallet(note, [1, .60, .79, .61, .72, .52, .67][j], 2.0), start + offset,
            pan=[-.22, .22, .05, -.13, .23, -.17, .05][j], room=.43)
    for offset, note, gain in [(0, root, .88), (1.5, root + 12, .38),
                              (2.5, root + 7, .48), (3.5, root, .58)]:
        add(bass(note, .9), start + offset, gain=gain, room=.10)
    for j, offset in enumerate(np.arange(.5, duration, .5)):
        add(percussion("brush"), start + offset,
            gain=.54 if j % 2 == 0 else .68, pan=.30, room=.16)
    for offset in [1.25, 3.25]:
        add(percussion("wood"), start + offset, gain=.40, pan=-.24, room=.30)

# The brand resolves to D major at exactly 17 seconds, then rings out for 3s.
for j, note in enumerate([50, 62, 66, 69, 74]):
    add(key(note, 2.8), 17 + .018 * j, gain=1.0, pan=(j - 2) * .20, room=.55)
add(bass(38, 1.6), 17, gain=.85, room=.12)
add(mallet(86, .65, 2.7), 17, room=.62)

# Short stereo room delays make the timbre soft without blurring the motif.
for delay, gain, cross in [(.037, .18, False), (.071, .17, True), (.113, .16, False),
                           (.173, .14, True), (.257, .12, False), (.367, .09, True),
                           (.491, .065, False), (.641, .045, True)]:
    n = round(delay * SR)
    source = wet[:-n, ::-1] if cross else wet[:-n]
    dry[n:] += source * gain

# Remove DC and fade the final 800 ms to silence, ending before the video cut.
dry -= dry.mean(axis=0)
time = np.arange(len(dry)) / SR
fade = np.ones(len(dry))
fade[time < .008] = np.sin(time[time < .008] / .008 * np.pi / 2) ** 2
tail = time >= 19.1
fade[tail] = np.cos(np.clip((time[tail] - 19.1) / .8, 0, 1) * np.pi / 2) ** 2
fade[time >= 19.9] = 0
dry *= fade[:, None]
dry *= .80 / np.max(np.abs(dry))
SOURCE.mkdir(parents=True, exist_ok=True)
OUTPUT.mkdir(parents=True, exist_ok=True)
premaster = SOURCE / "sizzle-premaster.wav"
with wave.open(str(premaster), "wb") as wav:
    wav.setnchannels(2)
    wav.setsampwidth(4)
    wav.setframerate(SR)
    wav.writeframes((dry * (2**31 - 1)).astype("<i4").tobytes())


def ffmpeg_json(args):
    proc = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", *args], capture_output=True, text=True, check=True)
    return json.loads(proc.stderr[proc.stderr.rfind("{"):proc.stderr.rfind("}") + 1])


measurement = ffmpeg_json(["-i", str(premaster), "-af", "loudnorm=I=-16:TP=-1:LRA=9:print_format=json", "-f", "null", "-"])
normalizer = ("loudnorm=I=-16:TP=-1:LRA=9:linear=true:"
              f"measured_I={measurement['input_i']}:measured_TP={measurement['input_tp']}:"
              f"measured_LRA={measurement['input_lra']}:measured_thresh={measurement['input_thresh']}:"
              f"offset={measurement['target_offset']}")
final = OUTPUT / "sizzle-mix.wav"
subprocess.run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(premaster),
                "-af", normalizer, "-ar", str(SR), "-ac", "2", "-t", str(DURATION), "-c:a", "pcm_s24le", str(final)], check=True)
verified = ffmpeg_json(["-i", str(final), "-af", "loudnorm=I=-16:TP=-1:LRA=9:print_format=json", "-f", "null", "-"])
probe = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(final)], text=True))
notes = {
    "title": "Boardroom — Room to Decide", "creator": "Original procedural synthesis generated for this project",
    "source_ledger": "All sounds synthesized from mathematical oscillators and seeded noise. No samples, third-party music, APIs, or paid resources.",
    "seed": SEED, "duration_seconds": DURATION, "sample_rate": SR, "channels": 2,
    "tempo_bpm": 120, "key": "D major", "progression": ["Dmaj9", "Bm9", "Gmaj9", "A(add4)", "D major"],
    "timing_note": "Four connected cells begin at 0, 4, 8, 12.5 seconds. Sustained keys bridge scene boundaries. Final tonic and bell resolve at 17 seconds. Silent after 19.9 seconds.",
    "action_accents_seconds": [0, 4, 8, 12.5, 17],
    "swoosh_centers_seconds": [],
    "final_integrated_lufs": float(verified["input_i"]),
    "final_true_peak_dbtp": float(verified["input_tp"]),
    "final_loudness_range_lu": float(verified["input_lra"]),
    "listening_status": "Not auditioned by an audio-capable model; programmatic signal and loudness verification only.",
    "normalization": "FFmpeg loudnorm, two-pass, -16 LUFS integrated / -1 dBTP ceiling / 9 LU LRA target",
    "sha256": hashlib.sha256(final.read_bytes()).hexdigest(),
    "ffprobe": probe,
}
# Verify decoded PCM independently of the container metadata.
samples = np.frombuffer(subprocess.check_output(
    ["ffmpeg", "-v", "error", "-i", str(final), "-f", "f32le", "-"]), dtype="<f4").reshape(-1, 2)
assert len(samples) == round(SR * DURATION), "Unexpected final frame count"
assert np.isfinite(samples).all(), "Non-finite sample in final audio"
assert np.max(np.abs(samples[-round(.1 * SR):])) < 1e-6, "Tail must end in silence"
assert float(verified["input_tp"]) <= -1.0, "True peak exceeded delivery ceiling"
notes["signal_checks"] = {
    "decoded_frames": len(samples), "duration_seconds": len(samples) / SR,
    "last_100ms_peak": float(np.max(np.abs(samples[-round(.1 * SR):]))),
    "first_sample_peak": float(np.max(np.abs(samples[0]))),
    "last_sample_peak": float(np.max(np.abs(samples[-1]))),
    "stereo_correlation": float(np.corrcoef(samples.T)[0, 1]),
    "mono_rms_dbfs": float(20 * np.log10(np.sqrt(np.mean(samples.mean(axis=1) ** 2)))),
}
(SOURCE / "technical-notes.json").write_text(json.dumps(notes, indent=2) + "\n")
print(json.dumps({key: notes[key] for key in ["final_integrated_lufs", "final_true_peak_dbtp", "final_loudness_range_lu", "sha256"]}, indent=2))
print(final)
