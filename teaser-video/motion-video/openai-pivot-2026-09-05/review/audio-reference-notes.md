# Reference audio inspection

Source: `/Users/ohong/dev/board-meeting/teaser-video/reference-videos/reference-22s.mp4`.

`ffprobe` confirms one stereo AAC track, 48 kHz, approximately 128 kbit/s, duration 21.589333 seconds. Audio is present.

A local Whisper run used the already cached `tiny.en` model on CPU. No model download or paid service was used. Its transcript reads “Can you build me an app?” at 0–4 seconds. The segment has average log probability -0.651 and no-speech probability 0.155. This is automatic speech recognition evidence, not a listening review. The timing is coarse and the text may contain recognition errors.

The transcript is in `audio-reference/reference-22s.json`. It contains no later speech segment. Absence of a transcript segment does not prove absence of speech.

Music presence and musical character were not assessed by listening. No soundtrack content was reused in the Boardroom mixes.

Command used:

```sh
whisper teaser-video/reference-videos/reference-22s.mp4 --model tiny.en --device cpu --fp16 False --language English --output_dir teaser-video/motion-video/openai-pivot-2026-09-05/review/audio-reference --output_format json
```
