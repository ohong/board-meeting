# H3 analyst-01 audio review

Checked 2026-09-04 with local Whisper `base.en`, English decoding, and word timestamps.

- Requested turns: Marc says `Well, that's Sam Altman here.`; Sam says `Sir.`
- ASR: **exact word match in order**: `Well, that's Sam Altman here. Sir.`
- Timings: first line **00:00.000–00:01.880**; `Sir.` **00:03.940–00:04.580**. The gap is consistent with the requested turn change at 00:02.800. ASR alone does not verify speaker identity.
- Actual media: 5.184 seconds; H.264 1344x768 at 24 fps; AAC stereo 32 kHz.
- Decode: passed with `ffmpeg -v error`.
- Audio: mean **-24.8 dB**, peak **-3.2 dB**, integrated **-18.0 LUFS**, LRA **7.2 LU**. This is the softest clip, but speech is clear in ASR and shows no clipping.

The full word-timed transcript is in `asr/h3-analyst-01.json` and `asr/h3-analyst-01.srt`.
