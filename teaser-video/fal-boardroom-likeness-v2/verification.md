# Direct-reference likeness revision

The user rejected the previous clip's facial likenesses and supplied the identity mapping. This generation used all seven original headshots directly, without either synthetic group starting frame.

- Model: `minimax/h3-max/reference-to-video`
- Request: `01a06e81-cb24-7b00-a5cc-db447894d4fa`
- Submitted: 2026-09-04T22:19:55.232Z
- Download completed: 2026-09-04T22:20:40.488Z
- Exactly one new paid generation was submitted for this correction.
- Ordered original paths and SHA256 hashes: `reference-manifest.json`
- Exact instructions and user-provided names: `prompts.md`
- Raw request/result metadata: `boardroom-likeness-raw.fal.json`
- Final: `boardroom-likeness-bw-10s.mp4`

## Media checks

FFprobe reports 10.000000 seconds for the container, video, and audio. The final contains H.264 video at 1344×768, 24 fps, plus stereo AAC at 32 kHz; file size is 3,954,092 bytes. The returned resolution is approximately 16:9 despite the API input of 16:9.

The raw file was 10.144 seconds. FFmpeg trimmed it to ten seconds, applied neutral desaturation, and encoded a browser-compatible MP4 with faststart. A complete decode passed. Signalstats checked all 240 final frames: maximum saturation is zero.

Visual review inspected the full-resolution first frame and samples at 0, 2, 4, 6, 8, and 9.958 seconds. All seven remain visible in those samples. Compared with the rejected contact sheet and original portraits, the revised frame more clearly retains the supplied facial proportions, eyewear, beard, and hairstyle differences. This is a qualitative assessment; it does not guarantee exact likeness at every frame. The camera remains seated and stable while the near-left, near-right, and center participants gesture and speak. The scene includes the viewer's notebook at the near edge of the table.

Continuous playback and subjective listening are not claimed. Native dialogue is checked separately with local speech recognition; generated voices are not authenticated voices of the named people.

Local Whisper `tiny.en`, using the cached model on MPS without an expected-text prompt, independently transcribed the final ten-second export as:

> Let's test it with ten customers.
> Only if they come back.
> Then we measure retention first.

All three lines match the fictional script. Raw ASR outputs are in `audio-qa/`. FFmpeg reports mean audio volume −20.5 dBFS and peak −1.5 dBFS. Speech recognition establishes intelligible words; it does not measure voice identity, subjective sound quality, or exact lip synchronization.

## CLI checks

The implementation agent reported 135/135 full tests passed, scoped ESLint and diff checks passed. The primary agent reviewed the changes and reran the eleven focused fal tests: all passed. These code checks are distinct from the successful live fal generation and media inspection.

The live process loaded the CLI before the seed-persistence change, so its metadata does not include the returned seed. Later calls save the seed when the API provides one.
