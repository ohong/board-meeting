# Final rough-cut audio review

Checked 2026-09-04 with local Whisper `base.en`, English decoding, and word timestamps.

## File and mix

- File: `exports/margin-call-tech-rough-01.mp4`
- Duration: **58.125 seconds**; H.264 1280x720 at 24 fps.
- Audio: AAC stereo 48 kHz, approximately 195 kb/s.
- Full decode: passed with `ffmpeg -v error`.
- Full mix: mean **-21.5 dB**, peak **-2.2 dB**, integrated **-17.0 LUFS**, LRA **4.8 LU**. No clipping observed.
- Dialogue windows measure approximately **-16.5 to -17.0 LUFS**, including the report line at approximately **-16.5 LUFS**.

## Dialogue verification

- `Please sit down.` — **present and complete**, 00:03.760–00:04.820. The first word is intact; the chair clip provides approximately 0.26 seconds before speech.
- Welcome line — **all words present**, 00:09.740–00:22.060.
- Report line — **required words present through `printout`**, 00:22.720–00:26.760. No added phrase follows. The next ASR word, `Mark` (the generated `Marc` line), starts at 00:27.220 after a 0.46-second gap.
- Interruption — **all words present**, 00:27.220–00:37.440. ASR renders `Marc` as `Mark`.
- Analyst turns — **both present in order**: `Well, that's Sam Altman here.` at 00:38.040–00:39.520, then `Sir.` at 00:39.580–00:40.620.
- Sam cutaway line — **present once**, 00:41.200–00:50.400. No duplicate dialogue appears during the cutaway or closing room tone.
- Closing line — **complete**, 00:51.720–00:56.020: `I didn't get here on my brains. I can assure you of that.`

## Silence checks

Dialogue gaps are approximately 0.66 seconds after welcome, 0.46 seconds between report and interruption, 0.60 seconds before the analyst turn, 0.58 seconds before the Sam line, and 1.32 seconds before closing. The 4.92-second gap from the chair phrase to welcome covers the chair-settling/action beat. The ending retains approximately 2.1 seconds of room tone after the closing line.

Whisper outputs with word timestamps are in `asr/`.
