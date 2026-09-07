# H3 interruption-01 audio review

Checked 2026-09-04 with local Whisper `base.en`, English decoding, and word timestamps.

- Requested line: `Marc, it's a little early for all that. How about in English? Actually, I'd like to hear from the guy who put this thing together.`
- ASR: **all requested words present in order**. `Marc` is rendered as `Mark`, which is an ASR spelling variant for the same spoken name.
- Speech interval: **00:00.800–00:11.140**. The requested start was 00:00.200 and completion target was 00:10.300, so the line finishes about 0.84 seconds late.
- Actual media: 11.552 seconds; H.264 1344x768 at 24 fps; AAC stereo 32 kHz.
- Decode: passed with `ffmpeg -v error`.
- Audio: mean **-20.2 dB**, peak **-1.9 dB**, integrated **-15.8 LUFS**, LRA **4.0 LU**. No clipping or excessive quietness observed.

The full word-timed transcript is in `asr/h3-interruption-01.json` and `asr/h3-interruption-01.srt`.
