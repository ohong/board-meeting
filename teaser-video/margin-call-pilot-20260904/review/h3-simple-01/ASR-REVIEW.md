# H3 simple-01 audio review

Checked 2026-09-04 with local Whisper `base.en`, English decoding, and word timestamps.

- Requested line: `So Sam, why don't you tell me what you think is going on here and please speak as you might to a young child or a golden retriever.`
- ASR: **exact word match**.
- Speech interval: **00:00.500–00:09.680**. The requested start was 00:00.250 and completion target was 00:12.100; the line finishes well before the target.
- Actual media: 13.696 seconds; H.264 1344x768 at 24 fps; AAC stereo 32 kHz.
- Decode: passed with `ffmpeg -v error`.
- Audio: mean **-22.1 dB**, peak **-3.3 dB**, integrated **-17.5 LUFS**, LRA **4.9 LU**. No clipping or excessive quietness observed.

The full word-timed transcript is in `asr/h3-simple-01.json` and `asr/h3-simple-01.srt`.
