# H3 welcome-01 audio review

Checked 2026-09-04 with local Whisper `base.en`, English decoding, and word timestamps.

- Requested line: `Welcome everyone. I must apologize for dragging you all here at such an uncommon hour. So why doesn't someone please try to explain to me what's the problem here?`
- ASR: **exact word match**.
- Speech interval: **00:00.820–00:13.280**. The requested start was 00:00.300 and completion target was 00:12.300, so the line finishes about 0.98 seconds late.
- Actual media: 13.696 seconds; H.264 1344x768 at 24 fps; AAC stereo 32 kHz.
- Decode: passed with `ffmpeg -v error`.
- Audio: mean **-19.9 dB**, peak **-1.7 dB**, integrated **-16.1 LUFS**, LRA **3.1 LU**. No clipping or excessive quietness observed.

The full word-timed transcript is in `asr/h3-welcome-01.json` and `asr/h3-welcome-01.srt`.
