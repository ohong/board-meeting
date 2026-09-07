# Director audio QA

Source: `../director-boardroom.webm` (80.059 s, 1344x768 VP9, mono Opus 48 kHz). The recording metadata reports `all_tracks_ended` after the final silent hold.

## Dialogue

Independent local Whisper passes used `/opt/homebrew/bin/whisper` with `tiny.en` and `base.en`, MPS, `--fp16 False`, segment timestamps only, and no initial prompt. Full-file and focused clips together recover all eight cue lines in order:

- CUE1–CUE4: `Please sit down`; `Welcome, everyone`; the apology; the urgency line; the weeks-ago pressure line; and `So. What's the problem?`.
- CUE5: `Mr. Leone, if you look at the first page of this printout—` followed by `Marc. In plain English.`. Short `tiny.en` and `base.en` clips render the names as `Mr. Leon` and `Mark`; the full-file tiny pass renders `Mr. Leone`. No pass detects spoken `Doug`.
- CUE6–CUE7: `I'd like to hear from the person who put this together`; `That's Sam Altman, right here`; and `Sam. Tell me what you think is going on here.`.
- CUE8: focused `tiny.en` and `base.en` clips recover `And please speak as you might to a young child, or a golden retriever.`. `retriever` is rendered as `retrieter` in one short pass. The final lexical word is `retriever`.

A separate 8–20 s opening clip confirms `Please sit down. Welcome everyone.` with `base.en`; the 12 s `tiny.en` opening clip returned no text, so the full-file tiny result is retained as the tiny evidence for CUE1.

No cue omission or repeated cue is evident in the combined ASR evidence. The full-file tiny pass adds low-confidence hallucinated text after `golden`; it is absent from the focused tail passes and is not counted as dialogue.

## Level and silence checks

`volumedetect`: mean `-28.6 dB`, max `-5.9 dB`.

At `silencedetect=noise=-35dB:d=0.35`, startup silence runs from 0 to `8.885 s`. Long detected midtake gaps (threshold-defined) include approximately `10.55–14.26 s` (3.72 s, with a frame-boundary split), `18.060–20.168 s` (2.11 s), `37.501–40.998 s` (3.50 s), `50.736–53.057 s` (2.32 s), `55.450–58.675 s` (3.22 s), `60.249–63.810 s` (3.56 s), `64.115–66.564 s` (2.45 s), and `68.145–71.028 s` (2.88 s).

The final sustained silence begins at `76.502 s` at the same threshold and continues to the 80.059 s container end. Threshold checks place it at `76.445 s` (−30 dB, 0.1 s) to `76.560 s` (−45 dB, 0.35 s). The −45 dB pass reports low-level transients after that point, but no additional spoken words are transcribed.

Derived artifacts are in this directory: `director-boardroom-16k.wav`, `tiny/`, `tiny-short/`, `tiny-opening/`, `base-short/`, and the `silencedetect-*.log`/`volumedetect.log` files. This is media/ASR QA only; no subjective listening or lip-sync judgment was performed.
