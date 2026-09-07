# Room for a decision — original Boardroom score

Three independent instrumental phrases support the 10, 20, and 30 second films. Warm electric piano and mallet tones carry a short melody. A quiet chord layer and rounded bass establish the pulse. The opening uses suspended D harmony. The memo opens into D major harmony. The brand receives a final D chord and a decaying tail.

The score uses selected note onsets, pauses, and different harmonic arcs for each duration. These are separate compositions with a shared motif. They are not truncated copies. The long edits use a 100 BPM underlying pulse; the short edit compresses the musical phrase with its own onsets.

I considered cleared stock music and original synthesis. Stock music could supply more realistic instruments, but a verified asset and appropriate license were not already available. Original synthesis gives exact phrase endings and full source reproducibility, at the cost of synthesized instrument realism. This project uses original synthesis.

## Reproduce

From the video project directory:

```sh
.venv/bin/python audio-source/generate.py
```

Use `--durations 10` to rebuild only the 10 second cut. Omitted cuts keep their existing files and measurements. Random texture remains reproducible across full and selected renders.

Requires Python, NumPy, and local `ffmpeg`/`ffprobe`. The project virtual environment already supplies NumPy. The generator makes 16-bit premaster WAV files, then applies measured two-pass loudness normalization to 24-bit stereo 48 kHz masters. Target: approximately -16 LUFS integrated, with -1.5 dBTP normalization ceiling. Final measurements live in `review/audio-metrics.json` and `review/audio-ebur128-*.log`.

`score.json` records every melody/chord event and each action cue. `generate.py` is the complete instrument and arrangement source. No API call, downloaded sound, instrument sample, reference soundtrack, or outside composition enters the mixes.

## Source and rights ledger

| Title / creator | Source / local filename | Date | License / attribution / use | Used in |
| --- | --- | --- | --- | --- |
| Room for a decision / Codex, composed for this project | Original code: `generate.py`; score: `score.json` | 2026-09-05 | Created locally for this project. No third-party audio license or attribution requirement. No Content ID asset used or notice encountered. | All three music mixes |
| Rounded keys and sustained harmony / Codex | Oscillator and envelope definitions in `generate.py` | 2026-09-05 | Original synthesized signal; no source recording | Melody, chords, and memo accent |
| Soft bass / Codex | `bass()` in `generate.py` | 2026-09-05 | Original synthesized signal; no source recording | Pulse and brand resolution |
| Tactile selection / Codex | Seeded noise and resonant tones in `tick()` | 2026-09-05 | Original synthesized signal; no source recording | Board gathering and brief submission |
| Supplied 22 second reference / original creator not identified here | `teaser-video/reference-videos/reference-22s.mp4` | Inspected 2026-09-05 | Study only; no audio reused | Reference transcription only |

## Cue contract

| Cut | Board ticks | Brief click | Memo opening | Brand resolution |
| --- | --- | --- | --- | --- |
| 10 s | 2.200, 2.315, 2.445 | 4.833333 | 5.600; high accent 5.655 | 8.000; melody resolves 8.050 |
| 20 s | 3.000, 3.115, 3.245 | 7.500 | 14.200; high accent 14.255 | 17.500; melody resolves 17.550 |
| 30 s | 6.200, 6.315, 6.445 | 12.066667 | 22.600; high accent 22.655 | 27.000; melody resolves 27.060 |

No voiceover. No constant transition swooshes. No new note or percussion pattern follows the brand resolution. The last 380 ms has a smooth fade inside each exact duration.

## Review limits

Technical measurement and signal inspection do not replace listening. This agent has no audio listening tool. Headphone, speaker, and subjective mono listening remain incomplete. The waveform measures can identify clipping, duration, tail level, and gross stereo cancellation only.
