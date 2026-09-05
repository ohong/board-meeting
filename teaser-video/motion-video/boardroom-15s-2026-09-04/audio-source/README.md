# Boardroom — A Good Decision

An original instrumental cue for the 15-second Boardroom product video.

Warm mallets carry a recurring melody over round bass and quiet brushed percussion. The harmony moves through Dmaj9, Bm9, Gmaj9, and A(add4), then returns to D major. Stereo room reflections give the short plucks a gentle tail.

| Time | Musical event |
| --- | --- |
| 0.00 s | Opening D-major motif and bass |
| 3.25 s | B-minor variation and soft air accent |
| 6.50 s | G-major lift and soft air accent |
| 9.75 s | A harmony, shorter melody, soft air accent |
| 12.50 s | D-major resolution and high bell |
| 14.30–14.90 s | Tail fades to silence |

The pulse is 120 BPM. Phrase starts follow the product actions, using shortened or extended cells rather than strict four-beat bars.

## Deliverable and verification

- `../public/audio/sizzle-mix.wav`: stereo, 48 kHz, 24-bit PCM WAV.
- Exactly 15 seconds / 720,000 frames.
- Measured integrated loudness: **−16.0 LUFS**.
- Measured true peak: **−2.76 dBTP**; requested ceiling: −1 dBTP.
- Measured loudness range: **3.2 LU**.
- FFmpeg `loudnorm` performed two-pass normalization and a separate measurement of the final WAV.
- FFprobe confirmed duration, sample rate, channel count, and sample format.
- The cue has not been auditioned by an audio-capable model. Verification covers signal properties and timing.

## Reproduce

Run from the video project directory, using a Python environment with NumPy installed:

```sh
python3 audio-source/generate.py
```

Dependencies: Python, NumPy, FFmpeg, and FFprobe. Seed: `9042026`.

The script writes a PCM premaster, the normalized final mix, and `technical-notes.json`. The JSON includes the final file hash and complete FFprobe output. Different FFmpeg versions can produce different output bytes.

## Source ledger

All sounds are original mathematical synthesis: sine oscillators, decaying partials, seeded filtered noise, and stereo delay taps. There are no third-party recordings, music tracks, samples, API calls, or paid resources.
