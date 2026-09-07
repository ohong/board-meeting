# H3 report-01 audio review

Checked 2026-09-04 with local Whisper `base.en`, English decoding, and word timestamps.

- Requested line: `Well, Mr. Leone, if you look here at the top page of this printout...`
- ASR: `Well, Mr. Leon, if you look here at the top page of this printout, which Duptane is taking`.
- Difference: `Leone` is recognized as `Leon`; after `printout` the clip adds an unrequested, low-confidence phrase (`which Duptane is taking`). The required words through `printout` are present.
- Speech interval: **00:00.000–00:06.020**. `printout` ends at about 00:04.460; the extra phrase starts at about 00:05.060.
- Actual media: 6.592 seconds; H.264 1344x768 at 24 fps; AAC stereo 32 kHz.
- Decode: passed with `ffmpeg -v error`.
- Audio: mean **-21.1 dB**, peak **-3.5 dB**, integrated **-17.4 LUFS**, LRA **2.9 LU**. No clipping or excessive quietness observed.

Use the clip only after trimming at or shortly after `printout` if exact dialogue is required. The full word-timed transcript is in `asr/h3-report-01.json` and `asr/h3-report-01.srt`.
