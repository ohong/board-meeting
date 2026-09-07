# v3 replacement QA

This bounded review covers the downloaded replacement takes. It uses local
Whisper `base.en`, FFmpeg silence checks, and five-frame contact sheets. It
does not claim a subjective audio listening test.

## Findings

- `r02-walk-image-only`: ASR hears “Please sit down” at `0.000–1.340 s`.
  Silence threshold places audible material near `0.729–1.418 s`. The two
  intended men remain visible while Doug walks right. A partial gray-haired
  head enters along the lower edge after the first second, despite the
  two-person constraint, and Doug briefly smiles during the line.
- `r09-group-silent`: ASR was not run by request. Audio is silent for the full
  `5.184 s` at the `-32 dB` threshold, with `-64.8 dB` mean and `-44.7 dB`
  peak. Sampled visible mouths remain closed. Dana keeps the chin-rest pose;
  the analyst makes the expected small report movement.
- `r15-introduce-brisk`: Existing ASR hears “Certainly, that would be Sam
  Altman right here” at `1.180–4.220 s`. The prompt target was `0.100–2.600 s`.
  The two faces and the indicating hand stay coherent, but speech starts late
  and runs long.
- `r14-reverse-cfr`: Existing ASR hears “who seems to have stumbled across
  this mess” at `0.000–2.240 s`, within the `2.800 s` target. The red-tie
  speaker remains in the right-side profile composition, with the blurred
  foreground head and small hand motion intact. He develops a clear smile in
  the quiet tail around 4.5 s, despite the no-smile direction.
- `r11-acknowledge`: Queue status was `COMPLETED`, then the result was
  downloaded. ASR hears the required single word “Okay” at `0.000–1.880 s`,
  but the silence check places audible material around `1.624–1.930 s`.
  The remaining audio is silent, and the sampled foreground mouth opens during
  that late word. This misses the requested `0.150–0.600 s` timing; trim or
  regenerate before use. A sync-preserving edit can trim both streams from
  about `1.45 s`, placing the voiced word near `0.17–0.48 s` and retaining the
  native quiet picture tail.

Contact sheets are in `qa/contact-sheets/replacements/`. ASR JSON is in
`qa/asr/`.
