# v3 six-shot QA

The six requested queue jobs were already `COMPLETED`. I ran `status` once
for each shot and then `download` once for each shot. No new generation was
submitted. The review uses local Whisper `base.en` word timestamps, FFmpeg
silence checks, scene samples, and contact sheets. It does not claim a
subjective audio listening test.

## Downloaded outputs and speech timing

| Shot | Duration | First word | Last word | ASR speech intervals | Root edit finding |
| --- | ---: | --- | --- | --- | --- |
| `s03-welcome` | 11.552 s | `Welcome,` 0.000 s | `urgently.` 9.080 s | 0.000–6.380, 6.380–9.080 | Starts immediately. The 1.120 s pause after “everyone” and 0.520 s pause before “but” are longer than source pauses. The seated transition begins near 8 s. |
| `s07-question` | 5.184 s | `So` 1.820 s | `here?` 4.820 s | 1.820–4.820 | The line begins 1.72 s late. It should start near 0.1 s and finish near 3.86 s for source timing. |
| `s10-interrupt` | 6.592 s | `Mark,` 0.700 s | `English.` 5.040 s | 0.700–5.040 | This take includes the earlier sentence and “Just speak…” as requested. It has a 0.700 s pause before “Just”. The v3 wording says “Mark”; the source transcript says “John Ray”. |
| `s12-sheet` | 12.256 s | `In` 0.000 s | `mess.` 11.800 s | 0.000–2.980, 3.940–5.260, 5.960–6.800, 8.100–11.800 | The four phrases have pauses of 0.960, 0.700, and 1.300 s. The prompt target was 11.6 s. The generated wording says “Mr. Altman” and “speak with”; source says “Mr. Sullivan” and “speak for”. |
| `s18-closing` | 15.104 s | `Oh` 0.000 s | `that.` 14.620 s | 0.000–5.680, 5.680–10.060, 10.060–14.620 | Greeting 0.000–3.120; question 4.260–6.420; child/retriever 7.200–10.700; brains 11.360–13.120; final assurance 13.600–14.620. The total is close, but several internal pauses are longer than source. |
| `s09-group` | 5.184 s | `We` 0.000 s | `reality.` 4.780 s | 0.000–2.040, 2.280–4.780 | This is a silent reaction prompt. It contains unplanned dialogue and must not enter the silent cut. |

The downloaded files are under
`teaser-video/margin-call-shotmatch-v3/runtime/outputs/`. Their video streams
are 1344×768 at 24 fps with 32 kHz stereo AAC.

## Source timing comparison

The original source is
`reference/source-original-mweb-0-75.mp4`. Timings below use the local source
Whisper transcript and the user-provided dialogue wording.

| v3 shot | Source line window | Source duration | Difference |
| --- | ---: | ---: | --- |
| `s03-welcome` | 9.700–17.500 s: welcome, apology, and “But from what … urgently” | 7.800 s | v3 spoken window is 9.080 s, 1.280 s longer. |
| `s07-question` | 24.080–27.840 s: “So why … here?” | 3.760 s | v3 speech is 3.000 s, but starts 1.72 s late. |
| `s10-interrupt` | Picture cut 36.133–38.600 s; the earlier sentence starts at 35.020 s and continues across the cut, then “Just speak…” runs 36.480–37.480 s | — | Do not compare the full v3 4.340-second take with the 2.467-second picture interval. Align the offscreen first sentence across the preceding cut. |
| `s12-sheet` | 40.940–50.200 s: report request, name check, and analyst line | 9.260 s | v3 speech is 11.800 s, 2.540 s longer. Source includes the intervening reply. |
| `s18-closing` | 53.520–67.700 s: greeting through final sentence | 14.180 s | v3 speech is 14.620 s, 0.440 s longer. |

The source says “Mr. Sullivan” in these lines. The v3 prompts intentionally
substitute “Mr. Altman”. The final source ASR hears “I can show you that” at
66.960–67.700 s, while the v3 prompt requests “I can assure you of that”.

## Visual review

Contact sheets are in `qa/contact-sheets/`, with approximately one sampled
frame per second. I observed no explicit hard cut in any of the six outputs.

- `s03-welcome`: face and suit stay stable. The standing speaker lowers into
  the chair near the final third, with the chair and microphone entering the
  frame. The motion matches the requested blocking.
- `s07-question`: stable seated framing, soft foreground colleague, and no
  visible face or hand deformation in the sampled frames. Its main defect is
  the long silent lead-in shown by ASR.
- `s10-interrupt`: the speaker leans forward and uses one raised-hand gesture.
  The background colleague stays blurred. The frame remains coherent.
- `s12-sheet`: the report stays in the speaker’s lower left hand. The sheet
  and the right-hand gesture remain visible while the three-quarter framing
  stays stable.
- `s18-closing`: the seated framing stays stable and two palm-up gestures are
  visible. Early samples show a broad smile before the “golden retriever”
  phrase, although the prompt requests only a dry near-smile there.
- `s09-group`: the reaction row stays visually stable. The report movement and
  small gaze changes fit a silent reaction, but the ASR speech makes the take
  unusable for this cut.

ASR JSON files are in `qa/asr/`. They were produced from the downloaded
outputs with Whisper `base.en`, English transcription, word timestamps, and
`fp16=False`.

## Edit priorities

Use `s03-welcome` after shortening its two long pauses. Replace or regenerate
`s07-question`, because its speech begins too late. Tighten or regenerate
`s10-interrupt` and `s12-sheet` to match source cadence. Keep `s18-closing`
only after checking its internal pauses and early smile. Reject `s09-group`
until the dialogue is removed.
