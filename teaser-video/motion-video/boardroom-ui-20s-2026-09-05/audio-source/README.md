# Boardroom — Room to Decide

An original instrumental cue composed for the 20-second Boardroom revision.

Warm mallets carry a connected melody over soft keys, round bass, and quiet brushed percussion. The harmony moves through Dmaj9, Bm9, Gmaj9, and A(add4), then resolves to D major. Quiet key voicings and stereo room reflections bridge each scene. This version has no transition whooshes.

| Time | Musical event |
| --- | --- |
| 0.00 s | Opening D-major motif and bass |
| 4.00 s | B-minor variation |
| 8.00 s | G-major lift |
| 12.50 s | A harmony supports the recommendation |
| 17.00 s | D-major resolution and soft high bell |
| 19.10–19.90 s | Tail fades to silence |

The pulse is 120 BPM. The first two phrases last four seconds; the next two last four and a half seconds. The final three seconds hold the resolved harmony. The cue was recomposed for this timing, without stretching or repeating the old export.

## Deliverable and verification

- `../public/audio/sizzle-mix.wav`: stereo, 48 kHz, 24-bit PCM WAV.
- Exactly 20 seconds / 960,000 frames.
- Integrated loudness: **−16.0 LUFS**.
- True peak: **−1.52 dBTP**; ceiling: −1 dBTP.
- Loudness range: **3.7 LU**.
- The last 100 ms are digital silence. The first and final samples are zero.
- FFmpeg performed two-pass loudness normalization and measured the final mix independently. FFprobe verified its format. Decoded PCM checks verified the frame count, finite samples, silent ending, and peak ceiling.
- A second generation produced the same SHA-256 hash. Exact output bytes can vary between FFmpeg versions.
- The cue has not had a listening review. These checks cover signal properties and timing only.

## Reproduce

From the video project directory, use a Python environment with NumPy installed:

```sh
python3 audio-source/generate.py
```

Dependencies: Python, NumPy, FFmpeg, and FFprobe. Seed: `9052026`.

The script writes a PCM premaster, the normalized final mix, and `technical-notes.json`. The JSON includes the final file hash, measurements, signal checks, and complete FFprobe output.

## Source ledger

The cue adapts the project's original 15-second procedural composition. All sounds use mathematical synthesis: sine oscillators, decaying partials, seeded filtered noise, and stereo delay taps. It contains no third-party recordings, music tracks, samples, reference soundtracks, API calls, or paid resources.
