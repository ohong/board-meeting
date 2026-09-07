# Please Sit Down

A 58.125-second fictional AI homage to the supplied Margin Call (2011) boardroom scene, recast with the seven supplied headshots.

## Deliverable

- `margin-call-tech-58s.mp4`: final 720p, 24 fps MP4 with sound.
- `poster.jpg`: extracted final-film frame.
- `review.md`: completed checks, limits, and budget accounting.

## Editable production files

- `edit-final.json`: clip selection, trims, audio replacement, and gain.
- `shots/*.json`: exact prompts and original local reference paths.
- `frames/`: generated composition references.
- `voice-reference/`: short speech references and provenance.
- `runtime/outputs/`: all source videos, including the discarded entrance.
- `runtime/requests/`: saved fal request IDs, inputs, results, reference hashes, and errors.
- `budget-ledger.json` and `cost-summary.json`: conservative $30 spending guard and cost estimates.
- `../margin-call-screenplay/margin-call-homage-58s.fountain`: abridged script.

The cast follows the user's filenames: Doug is the chair, Marc presents the report, Sam is the analyst, and Daniel, Brian, Tobi and Dana are the reacting executives. No casting substitution was made.

## Rendering an edit

From the repository root, use the local helper and choose a new output path:

```sh
node teaser-video/margin-call-pilot-20260904/runtime/video-tools.mjs assemble /Users/ohong/dev/board-meeting/teaser-video/margin-call-pilot-20260904/edit-final.json /Users/ohong/dev/board-meeting/teaser-video/margin-call-pilot-20260904/exports/new-edit.mp4
```

The helper requires ffmpeg, ffprobe, Node.js and the existing workspace dependencies. It rejects overwrites and edits longer than 59.5 seconds. See `runtime/VIDEO_TOOLS.md`.

## Model choice

[H3 Max reference-to-video](https://fal.ai/models/minimax/h3-max/reference-to-video) was selected for finite shots, original image/audio references, and selective retakes. [H3 Max Director](https://fal.ai/models/minimax/h3-max/director) is intended for continuous live sessions. The separate-shot route gives this dialogue scene direct control over cuts and timing.

Seedance 2.5 rejected the first real-person reference request. That error is archived in `runtime/requests/closing-01-provider-result.json`; its allowance remains in the budget. The user then explicitly approved the MiniMax switch.

No public upload, posting, or message to another person was performed.
