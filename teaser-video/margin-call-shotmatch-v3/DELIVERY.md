# Margin Call reenactment — revision 3

## Review files

- **Final:** `margin-call-reenactment-v3-final.mp4` — 61.25 seconds, 1280×720, 24 fps, black and white, H.264/AAC stereo.
- **Comparison:** `margin-call-side-by-side-v3-final.mp4` — original on the left; revision 3 on the right. The source is retimed separately within each of its 18 shots to align the cuts. This comparison uses the revised dialogue.
- `scene-v3.json` records every picture trim, dialogue source, volume correction and timeline placement.
- `margin-call-reenactment-v3-final.master.wav` is the continuous 48 kHz audio master.

## Changes from revision 2

The original clip was inspected through synchronized frame comparisons and its actual cut points. Short original video excerpts guided body motion, framing, head angles and gestures. The recast frames were rebuilt using the seven supplied headshots, with faces relit to match the room. Doug Leone is addressed as “Mr. Leone.”

The edit follows all 18 source camera angles in order. It corrects the late opening cut, the chairman's profile and foreground occlusions, the report handling, and the analyst's downcast reading posture. New native speech takes replace the earlier deliveries. Long pauses are shortened under reaction shots; visible speaking pictures retain matching speech timing. The final sequence is eight seconds shorter than revision 2.

Rejected takes include a speaking reaction row, a slow introduction, and walking shots that imported original actors into newly revealed foreground areas. The final walking shot uses image references without the original motion clip. A 422 response rejected one variable-frame-rate reference; a new constant-frame-rate reference completed successfully.

## Verification

- Final video and audio each run 61.250 seconds; 1,470 video frames.
- All final dialogue passages are transcribed under `qa/final/`. Automated recognition can miss very short words.
- All 18 shots were checked against the original in `qa/final-comparison-1.jpg` through `qa/final-comparison-3.jpg`.
- Replacement shots were inspected for face changes, hands, unwanted speech and continuity. Detailed findings are in `qa/V3-REPLACEMENT-QA.md`.
- The PCM mixer places audio by sample index. The master contains exactly 2,940,000 sample frames. A focused regression verified the 61.25-second output after repairing a 55 ms normalization-tail shortfall.
- Master loudness is -16.5 LUFS; true peak is -1.5 dBFS.

These checks combine frame inspection, speech recognition and waveform measurements. They are not a human listening test. This remains a generated reenactment: faces, brief smiles and minor physical details can drift between angles. The original performances are not duplicated exactly.

The final review replaced the repeated group reactions with the source's tighter analyst view and later hands-down pose. It restored the short “Sir?” reply using measured voiced boundaries. Final utterance trims include about 120 ms or more beyond the measured voiced endings, preserving the complete final syllables. The reply window is non-silent; see `qa/final-audio-window-check.json`.

## API budget

Authorized cap: **$30.00**. Ledger reservations: **$22.64**, including 10% buffers, $0.10 per request and the rejected request. The conservative model-rate estimate including the rejected request is **$18.41**. The successful-request estimate is **$17.73**. These are estimates; the fal invoice was not checked. Full request IDs and amounts are in `budget-summary.json`.

Production used `minimax/h3-max/reference-to-video` for separately controlled shots. No further API requests are scheduled. Built-in image generation is outside this fal ledger.

Files without `-final` in their v3 export names and files under `qa/pre-tail-check/` are earlier review artifacts, not the final delivery.
