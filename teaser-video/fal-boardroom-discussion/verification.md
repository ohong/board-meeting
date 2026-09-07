# Boardroom discussion verification

- Final deliverable: `boardroom-discussion-bw-10s.mp4`.
- AI-generated fictional dialogue and generated voices; this is not a recording of an actual meeting.
- Starting frame: the built-in imagegen tool composed the first five portrait references, then inserted the remaining two into the empty seats. The initial seven-reference attempt failed before generation because the tool accepts at most five paths. All seven references are saved in attachment order under `references/`; exact successful image prompts and the video prompt are in `prompts.md`.
- One live fal generation: request `01a06e66-1bd6-7f83-b87f-81d6e50ca485`, model `minimax/h3-max/image-to-video`, duration 10, resolution 768P, prompt expansion balanced, safety checker enabled. The request completed and its video downloaded. The raw MP4 and `.fal.json` metadata are preserved.
- Final processing: trimmed the 10.144-second API output to exactly 10 seconds; applied `hue=s=0` to ensure neutral monochrome; encoded H.264 CRF 18 and the generated stereo audio as AAC at 192 kbps, with faststart enabled. No replacement speech or music was added.
- FFprobe: video, audio and container durations are each 10.000 seconds. Video is 1344 x 768 at 24 fps. Audio is stereo, 32000 Hz. Final size is 5,752,460 bytes.
- Full-file FFmpeg decoding completed without error. Signalstats reports maximum saturation 0 for all 240 frames.
- Six visual samples at 0, 2, 4, 6, 8, and approximately 9.96 seconds show active speaking poses, gestures and first-person movement following the speakers. All seven appear in the opening and ending views; the nearer left members pass partly outside the frame during the turn toward the right-hand speaker. See `contact-sheet.jpg`.
- The generated audio is present and non-silent (raw peak -2.5 dBFS). Local OpenAI Whisper `tiny.en` independently recovered all three intended lines without prompt hints. Transcript and ASR output are under `audio-qa/`.
- Verified spoken text: "Let's test it with ten customers." / "Only if they come back." / "Then we measure retention first."
- Verification limits: direct audio input is unsupported in this model runtime, so the audio check used transcription and signal measurements, not subjective listening. Whisper's final segment timestamp extends beyond the actual media duration; use FFprobe for duration and the plain transcript for words, not the ASR timing files for editing.
