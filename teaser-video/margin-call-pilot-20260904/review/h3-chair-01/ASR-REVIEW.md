# H3 chair-01 audio review

Checked 2026-09-04 with local Whisper `base.en`, English decoding, and word timestamps.

- Requested line: `Please sit down.`
- ASR: **exact match**, with no added speech.
- Speech interval: **00:00.000–00:01.300**. The prompt requested the line between 00:01.000 and 00:02.200, so the generated line starts earlier than requested.
- Actual media: 6.592 seconds; H.264 1344x768 at 24 fps; AAC stereo 32 kHz.
- Decode: passed with `ffmpeg -v error`.
- Full-file audio: mean **-28.8 dB**, peak **-3.9 dB**, integrated **-19.2 LUFS**, LRA **22.0 LU**. The large range reflects quiet room tone and movement.
- Speech-window audio (00:00.000–00:01.300): mean **-21.9 dB**, peak **-3.9 dB**, integrated **-17.5 LUFS**. The line is audible and not clipped.

For the requested chair action, a visual cut near **00:05.80** keeps approximately 0.3 seconds after the planned sit at 00:05.50. The full word-timed transcript is in `asr/h3-chair-01.json` and `asr/h3-chair-01.srt`.
