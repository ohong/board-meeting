# P02 speech audit

This audit compares the new P02 pilot with the prior v2 speech clip and the
original scene audio. It uses local Whisper word timestamps, FFmpeg silence
and loudness measurements, and sampled video frames. It does not claim a
subjective speaker listening test.

## Inputs

| Track | File | Duration | Video |
| --- | --- | ---: | --- |
| Original scene | `source-original-mweb-0-75.mp4`, source line window 18.520–27.840 s | 75.000 s | 640×360, 30 fps, color |
| Prior v2 | `../../margin-call-shotmatch-v2/runtime/outputs/s03-urgency.mp4` | 12.256 s | 1344×768, 24 fps, monochrome |
| New P02 | `../../runtime/outputs/p02-chair-natural-speech.mp4` | 10.144 s | 1344×768, 24 fps, monochrome |

The original line is 33 words. Its Whisper timings are `18.520–21.240`,
`21.460–23.540`, and `24.080–27.840` seconds. The first clause therefore
starts 0.113 seconds before the source picture cut at 18.633 seconds. The
source has a 0.220-second pause before “But” and a 0.540-second pause before
the final question.

## Timing comparison

| Clause | Original | Prior v2 | New P02 | Finding |
| --- | ---: | ---: | ---: | --- |
| “So urgently … weeks ago” | 2.720 s | 4.420 s | 3.480 s | P02 is 0.940 s faster than v2, but 0.760 s slower than source. |
| Pause before “But” | 0.220 s | 0.560 s | 0.220 s | P02 matches the source pause. |
| “But … the bridge” | 2.080 s | 2.440 s | 2.120 s | P02 is within 0.040 s of source. |
| Pause before “So why” | 0.540 s | 0.880 s | 0.820 s | P02 is closer than v2, but remains 0.280 s long. |
| “So why … here?” | 3.760 s | 3.580 s | 3.160 s | P02 is 0.600 s faster than source; v2 is 0.180 s faster. |
| Full spoken window | 9.320 s | 11.880 s | 9.800 s | P02 is 0.480 s longer than source; v2 is 2.560 s longer. |

Gross cadence is 212.4 words per minute for the source, 166.7 for v2, and
202.0 for P02. P02 is much closer to the source. Its timing is uneven: the
first clause is still slow, while the final question is fast.

## Audio evidence

At a `-32 dB` silence threshold, P02 has silence windows at `0.000–0.258`,
`1.569–1.725`, `3.463–4.059`, `5.993–6.982`, and `9.798–10.144` seconds.
The 0.990-second lull before the final question is the main timing defect.
The prior v2 clip has a 0.880-second pause before that question, plus a
0.560-second pause before “But”.

P02 measures `-20.2 LUFS`, `-2.1 dBTP`, and `1.3 LU` LRA. The prior v2 clip
measures `-16.7 LUFS`, `-1.7 dBTP`, and `1.3 LU` LRA. The source full-window
audio measures `-20.73 LUFS`, `-2.01 dBTP`, and `11.40 LU` LRA. P02 therefore
has source-like integrated level, while its dynamics remain much flatter than
the live source.

## Acting and framing evidence

The original uses three relevant picture intervals: the red-tie speaker at
18.633–21.300, an older bespectacled executive holding his hand under his
chin at 21.300–25.133, and a return to the speaker at 25.133–28.933. The P02
pilot holds one static frontal close shot throughout. It matches the v2
identity and layout, but it does not reproduce those source cuts or blocking.

Sampled P02 frames show a stable bald, bespectacled speaker, synchronized
mouth shapes, and a low hand gesture. The prior v2 samples show a wider
frontal composition and visible smiling frames, which conflict with the dry,
serious direction. P02 keeps a more serious face and a more stable identity.

The P02 video stills are in `p02-audio-audit/p02-stills-contact.jpg`. The v2
comparison is in `p02-audio-audit/v2-stills-contact.jpg`. The extracted
`p02.wav`, `v2-s03-urgency.wav`, and `source-chair-lines-18-30.wav` files,
Whisper JSON, and waveforms are in `p02-audio-audit/`.

## Actionable retime target

For a standalone P02 take that follows the source line window, target these
relative timings: first clause `0.000–2.720`, pause `0.220`, second clause
`2.940–5.020`, pause `0.540`, final question `5.560–9.320`. This keeps the
source's brisk first clause, near-current “But” clause, and slightly slower
final question. A future take should also begin audible speech near 0.15 s,
as requested in the P02 prompt.
