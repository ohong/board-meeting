# H3 closing-01 audio review

Checked 2026-09-04 with local Whisper `base.en` using English decoding and word timestamps.

- Video: 8.000 seconds, H.264, 1344x768, 24 fps.
- Audio: AAC-LC, stereo, 32 kHz, approximately 194.8 kb/s, 8.000 seconds.
- Decode check: passed with `ffmpeg -v error`.
- ASR line: **“I didn't get here on my brains. I can assure you of that.”**
- ASR segment: **00:00.560–00:04.900**.
- Word timing: first word `I` at 00:00.560; final word `that.` ends at 00:04.900.
- Audio level: mean **-22.3 dB**, peak **-3.7 dB**; integrated loudness **-16.8 LUFS**, LRA **6.0 LU**.

The Whisper outputs in `asr/` contain the transcript, SRT, VTT, TSV, and JSON word timings.
