# Kling 3 output verification

Date: 2026-09-05

This review covers the eleven selected shots: 01, 02, 03, 04-listeners-02, 05, 06, 07, 08, 09, 10, and 11. The failed `kling-04-listeners-01` request remains recorded as failed and was not retried.

## Checks run

- Status and download used the saved request IDs through `runtime/kling.mjs`. No new request was submitted.
- Each selected MP4 was probed with `ffprobe` through `runtime/video-tools.mjs probe`.
- Each selected MP4 was fully decoded with `ffmpeg -map 0:v:0 -f null -`; all eleven completed without a decode error.
- Each selected MP4 was sampled at 12 timestamps with `runtime/video-tools.mjs inspect`. Contact sheets and `probe.json` files are in each shot directory below.
- Whisper `base.en` ran locally on CPU with word timestamps for every clip with an audio stream. Silent clips have no audio stream, so Whisper was not applicable to them.
- `silencedetect` was used as a second audio timing check. It reports signal boundaries, not a phonetic transcript.

All generated video streams are H.264, 1916x1080, 24 fps. The file durations are slightly longer than the integer request durations because of the encoded frame count.

## Output inventory and visual review

| Shot | File duration | Audio | Sampled-frame result |
| --- | ---: | --- | --- |
| 01 entrance | 3.0417 s | none | Six entrants stay distinct. Doors, table, reflections, and the empty head chair remain coherent. No obvious duplicate, text, or face morph appears in sampled frames. |
| 02 chair | 5.0417 s | AAC stereo | Doug and the other six executives remain distinct while they sit. The boardroom and wardrobe stay stable. No obvious duplicate, text, or face morph appears in sampled frames. |
| 03 welcome | 13.0417 s | AAC stereo | Doug remains the bald man with glasses, navy suit, and burgundy tie. His seated boardroom composition stays stable. No obvious extra face, text, or morph appears in sampled frames. |
| 04 listeners-02 | 3.0417 s | none | The four listeners remain in the requested Daniel/Brian/Tobi/Dana left-to-right order. Glasses, wardrobe, and the table stay stable. No obvious duplicate, text, or face morph appears in sampled frames. |
| 05 report | 6.0417 s | AAC stereo | Marc remains bald and without glasses in the charcoal suit, blue shirt, and blue tie. He looks down and points at the report. No obvious extra face, text, or morph appears in sampled frames. |
| 06 English | 10.0417 s | AAC stereo | Doug remains consistent in the glasses, navy suit, burgundy tie, and boardroom close-up. No obvious extra face, text, or morph appears in sampled frames. |
| 07 introduce | 3.0417 s | AAC stereo | Marc stays on the left and Sam on the right. Their hair, clothing, and faces remain distinct. No obvious extra face, text, or morph appears in sampled frames. |
| 08 Sir | 3.0420 s | AAC stereo | Sam remains visually stable, but mouth/head movement continues outside the requested short speech window. See the timing risk below. |
| 09 golden retriever | 12.0420 s | AAC stereo | Doug remains consistent with glasses, navy suit, burgundy tie, report, and boardroom props. No obvious extra face, text, or morph appears in sampled frames. |
| 10 reaction | 3.0417 s | none | Sam remains a stable close-up with no obvious extra person, text, or identity drift in sampled frames. |
| 11 closing | 6.0417 s | AAC stereo | Doug remains the same bald man with thin rectangular glasses. The sentence movement and later expression hold stay visually coherent in sampled frames. |

The sampled frames support cast and composition continuity. They do not establish continuous playback quality, fine lip sync, or voice resemblance.

## Dialogue transcription and edit timings

Times below are the exact relative word timestamps emitted by the local Whisper JSON files. They are suitable as edit evidence, but the editor should listen before setting hard cuts. Whisper may include padding around a word, and proper names have lower confidence.

### 02 — `Please sit down.`

Target: start 0.30 s, finish by 1.50 s.

`Please` 0.00–0.48; `sit` 0.48–0.72; `down.` 0.72–1.00.

The audio signal remains silent until about 0.33 s. The transcript text matches exactly. The 0.00 segment start is model padding, so listen for the first audible consonant before trimming.

### 03 — welcome dialogue

Target: start 0.20 s, finish by 12.60 s.

`Welcome` 0.00–0.94; `everyone.` 0.94–1.20; `I` 2.34–2.46; `must` 2.46–2.64; `apologize` 2.64–3.16; `for` 3.16–3.70; `dragging` 3.70–4.00; `you` 4.00–4.30; `all` 4.30–4.52; `here` 4.52–4.78; `at` 4.78–4.96; `such` 4.96–5.18; `an` 5.18–5.34; `uncommon` 5.34–5.56; `hour.` 5.56–6.16; `So` 8.40–8.84; `why` 8.84–9.06; `doesn't` 9.06–9.32; `someone` 9.32–9.62; `please` 9.62–10.02; `try` 10.02–10.42; `to` 10.42–10.58; `explain` 10.58–11.02; `to` 11.02–11.28; `me` 11.28–11.40; `what's` 11.40–11.68; `the` 11.68–11.78; `problem` 11.78–12.10; `here?` 12.10–12.36.

The transcript matches the requested sentence. The signal onset is about 0.27 s, and the last word ends at 12.36 s.

### 05 — report dialogue

Target: start 0.20 s, finish by 5.40 s.

`Well,` 2.30–2.66; `Mr.` 2.76–2.98; `Leon,` 3.26–3.26; `if` 3.62–3.72; `you` 3.72–3.82; `look` 3.82–3.96; `here` 3.96–4.20; `at` 4.20–4.32; `the` 4.32–4.40; `top` 4.40–4.60; `page` 4.60–4.86; `of` 4.86–5.02; `this` 5.02–5.16; `printout...` 5.16–6.00.

Whisper text is `Well, Mr. Leon, if you look here at the top page of this printout...`. The requested name is `Leone`; `Leon` has low confidence (0.372) and a zero-length timestamp, so this is a spelling uncertainty rather than a confirmed omission. The major edit issue is timing: signal onset is about 2.54 s and the transcript starts at 2.30 s, about two seconds later than requested. The final word extends to 6.00 s, beyond the requested 5.40 s finish. Listen and trim this shot before use.

### 06 — English dialogue

Target: start 0.15 s, finish by 9.60 s.

`Mark,` 0.66–1.02; `it's` 1.10–1.24; `a` 1.24–1.30; `little` 1.30–1.44; `early` 1.44–1.68; `for` 1.68–1.96; `all` 1.96–2.14; `that.` 2.14–2.36; `How` 4.16–4.52; `about` 4.52–4.66; `in` 4.66–4.80; `English?` 4.80–5.08; `Actually,` 6.52–6.88; `I'd` 7.08–7.30; `like` 7.30–7.44; `to` 7.44–7.60; `hear` 7.60–7.72; `from` 7.72–7.90; `the` 7.90–8.02; `guy` 8.02–8.20; `who` 8.20–8.38; `put` 8.38–8.56; `this` 8.56–8.78; `thing` 8.78–8.94; `together.` 8.94–9.24.

Whisper text is `Mark, it's a little early for all that. How about in English? Actually, I'd like to hear from the guy who put this thing together.` The requested name is `Marc`; `Mark` has low confidence (0.304), so this is a spelling uncertainty rather than a confirmed extra word. The three spoken ranges are 0.66–2.36, 4.16–5.08, and 6.52–9.24. The line finishes inside the requested 9.60 s limit.

### 07 — introduction

Target: start 0.15 s, finish by 2.50 s.

`Well,` 0.00–0.60; `that's` 0.70–1.00; `Sam` 1.00–1.50; `Altman` 1.50–2.04; `here.` 2.04–2.32.

The transcript matches exactly. The signal onset is about 0.28 s and the last word ends at 2.32 s.

### 08 — `Sir.`

Target: about 0.40–0.80 s.

Whisper returns `Sir.` at 0.00–2.00, which is a coarse word span for this short clip. `silencedetect` finds the audible non-silent interval at about 2.36–2.65 s. Sampled frames also show mouth/head movement around 1.2–1.8 s. This does not support the requested 0.40–0.80 s placement. Treat the shot as an edit-timing risk and listen to the source before deciding whether to trim, shift, or replace it.

### 09 — golden-retriever dialogue

Target: start 0.20 s, finish by 11.40 s.

`So,` 0.00–0.92; `Sam,` 0.98–1.16; `why` 1.72–2.22; `don't` 2.22–2.40; `you` 2.40–2.50; `tell` 2.50–2.72; `me` 2.72–2.86; `what` 2.86–3.04; `you` 3.04–3.20; `think` 3.20–3.46; `is` 3.46–3.66; `going` 3.66–3.98; `on` 3.98–4.22; `here?` 4.22–4.50; `And` 6.12–6.60; `please` 6.60–6.86; `speak` 6.86–7.28; `as` 7.28–7.66; `you` 7.66–7.80; `might` 7.80–7.98; `to` 7.98–8.18; `a` 8.18–8.30; `young` 8.30–8.46; `child` 8.46–8.98; `or` 8.98–9.38; `a` 9.38–9.52; `golden` 9.52–9.76; `retriever.` 9.76–10.50.

The transcript matches the requested words. The spoken ranges are 0.00–4.50 and 6.12–10.50, with the intended pause between them. The signal onset is about 0.79 s and the last audible interval ends near 10.58 s.

### 11 — closing sentence

Target: start 0.20 s, finish by 5.30 s.

`I` 0.00–0.64; `didn't` 0.64–0.86; `get` 0.86–1.00; `here` 1.00–1.24; `on` 1.24–1.38; `my` 1.38–1.58; `brains.` 1.58–2.08; `I` 2.42–2.44; `can` 2.44–2.60; `assure` 2.60–2.82; `you` 2.82–3.08; `of` 3.08–3.18; `that.` 3.18–3.38.

The words match the requested sentence. The signal onset is about 0.29 s, and the final word ends at 3.38 s, leaving a silent expression hold within the six-second source.

## Silent shots

01 entrance, 04 listeners-02, and 10 reaction have no audio stream. This matches their silent prompts. Whisper was not run on these files because there was no stream to decode.

## Edit handoff

The strongest timing problems are shot 05, where speech starts near 2.3–2.5 s instead of 0.2 s and runs past the requested finish, and shot 08, where the detected audio and visible movement do not support the requested 0.4–0.8 s `Sir.` window. Shot 03 starts near the requested time and ends at 12.36 s. Shots 02, 06, 07, 09, and 11 contain the requested words; use the timestamps above as trim evidence and listen before committing cuts.

This review establishes downloaded files, codec validity, full video decode, sampled-frame continuity, and transcript evidence. It does not establish continuous multi-shot playback, fine lip sync, subjective audio quality, or voice resemblance. Those require the final assembled edit and human audiovisual review.
