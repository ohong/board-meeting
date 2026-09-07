# Director boardroom take — final verification

Final: `boardroom-mr-leone-director-final.mp4`.

## Result
- 71.508-second container; 71.500 seconds of H.264 video at1344×756,24fps, and71.508 seconds of mono AAC audio at48kHz.
- Both streams begin at0.000seconds. Final size25,432,181bytes.
- Full-file FFmpeg decode passed. All1716video frames have maximum saturation0.
- Captured from `minimax/h3-max/director`, requested768p,16:9,memory12.
- Selected run: `runs/2026-09-05T00-50-48.046Z/`. Eight dialogue cues produced once in order, followed by one silent holding cue. The server reported no deadline misses.
- The reference manifest records all seven original headshots and their hashes. Director receives the composite opening frame; the original portraits were incorporated through two built-in imagegen passes.

## Dialogue
Independent local Whisper tiny.en and base.en, without expected-text prompting, recover all eight screenplay cues in order. The formal address “Mr. Leone” is present; ASR sometimes spells the name “Leon”. No spoken “Doug” was detected. The closing child/golden-retriever sentence is complete. No cue omissions or repeated cues are evident in the combined full-file and short-clip transcripts. See `runs/2026-09-05T00-50-48.046Z/audio-qa/QA.md` and its raw ASR outputs.

The raw recording's final speech ends around76.5seconds; the final export subtracts the8.319-second startup gap and preserves the sentence plus a short room-tone hold. No replacement speech, music, or cloned reference voice was added. Finishing applies only a0.15-second audio fade at the end.

## Visual review
Inspected eight regularly spaced sampled views and the final MP4 at0and70seconds. The second take keeps the same broad first-person table composition with all seven people visible in those samples, unlike the rejected first take's later push-in. It contains the chair's arrival, settling, report handling, gestures, the interruption, and attention turning toward Sam. The long rectangular table and comfortable seating spacing remain.

Likeness is imperfect and can drift: Doug's eyewear disappears later and his face changes; some other facial proportions soften or shift. This is a review take, not a claim of exact identity preservation. The camera is steadier than take one but generative motion remains. Exact lip sync, speaker-by-speaker attribution, subjective listening, and every-frame face consistency have not been independently verified.

## Capture and finishing
Three Director sessions were attempted. The first connected but failed before configuration/generation because the image data URI exceeded the WebRTC control channel's message capacity. Server-side fal image upload fixed that. The next session generated all cues but closed before the final cue played: its68.587-second container included7.979seconds before its first video packet, leaving only60.608seconds of actual video.

The corrected session waits for the final chunk's playback time plus buffer and margin, then stops after a silent holding cue. It produced80.059seconds of recorded media with the first video packet at8.319seconds, leaving71.740seconds of actual video. Native capture and lossless WebM remux are preserved. The final MP4 removes startup8.319seconds, keeps71.5seconds, crops six pixels from the top and bottom for true16:9, enforces neutral black and white, and encodes24fps H.264/AAC with faststart.

The isolated recorder's `npm run check` passed, including syntax checks and a localhost smoke test without fal calls. Project record whitespace checks passed. Runtime dependencies and code are local to this media folder; application dependencies were not changed.

