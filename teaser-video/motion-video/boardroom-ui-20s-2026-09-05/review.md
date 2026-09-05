# Review and delivery

## What changed

The video now uses actual boardmeet.ing captures. The website occupies a 1728×972 window in a 1920×1080 frame, about 81% of the canvas before the close. The previous reconstructed interface occupied about 46%. Small step captions replace large promotional headlines. The memo remains visible beneath the closing brand and domain.

The launch-versus-beta example, four core benefits, 20-second duration, soft blue/ivory background, and original music are retained. The real briefing screen and more memo detail are now included. No application code changed; earlier image and video projects have no diff against 7024f62.

## Product evidence

The live walkthrough successfully selected advisers, started a meeting, sent the chair’s @DHH question, opened the agent invitation, joined as Codex through WebMCP, contributed fictional demo context, received a DHH response, requested synthesis, and ended the meeting through the chair UI. The actual generated memo was captured. Source review used specs-checkpoint at dd4d7733d7db1f7aec0d0411d8464303315a209c. Capture appearance follows the deployment where it differs from that branch.

## Visual checks and fixes

Inspected initial selection, chair, and close style frames at 1920×1080. Reduced the chair zoom and held the full room for two seconds to preserve the adviser seats and composer. Inspected the agent-reply and next-steps proof frames. The next-steps screenshot has a different aspect ratio and is cropped proportionally, never stretched.

The full-page memo capture had stitching artifacts. It was moved into review/rejected-captures and is not referenced by the compositor. Normal viewport captures show the recommendation and next actions instead.

Final review uses 51 timeline samples, including both endpoints, plus selected transition samples. Reviewed the catalog-to-selection, briefing, room, invitation, connected guest, agent reply, memo, actions, and shrinking-memo close. The scene boundary stays fixed, UI transitions are brief, and the final domain remains readable. The camera close-ups intentionally crop peripheral site content while the full-room hold establishes the layout.

These are timestamped still sequences and full-resolution frame checks, not continuous playback. The screenshot-based edit compresses more than four minutes of interaction and does not claim real-time response speed. Dense website text is supporting product detail; viewers are not expected to read the complete transcript in twenty seconds.

## Technical checks

- TypeScript passed.
- The autoreview helper ran with `--mode local --no-web-search`, scoped to this video project. It exited 0 with no actionable findings.
- Final video, audio, and container are exactly 20.000 seconds.
- 1920×1080, 30 fps, 600 frames, H.264 yuv420p, AAC stereo.
- Both streams decode; no black intervals were detected.
- The detected quiet tail at approximately 19.663–20s is the intended music fade.
- Dependencies are ignored; package and lock files, local captures, generator, and render instructions are retained.

The soundtrack is unchanged from the prior original 20-second composition. Its earlier numerical verification remains applicable; final AAC loudness is recorded in review/final-loudness.txt. Listening review remains incomplete. No new paid integration, external music, or publication was used.
