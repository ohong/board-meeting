# Margin Call shot-match v3 runtime

This folder is isolated from v2. It reuses the installed sibling `@fal-ai/client` package. It does not install dependencies.

## H3 Max shot commands

Dry-run validation performs no network requests and writes no files.

```sh
node shot-runner.mjs dry-run /absolute/path/shot.json
```

Live commands read `FAL_KEY` from the process environment. They also load it from the repository root `.env.local` when available.

```sh
node shot-runner.mjs submit /absolute/path/shot.json
node shot-runner.mjs status SHOT_ID
node shot-runner.mjs download SHOT_ID
```

`submit` reserves the full estimate before upload. It permits one queue POST and never retries that POST. Failed or uncertain submissions retain their reservation and shot ID.

The reference-to-video request schema is:

```json
{
  "shot_id": "s01-opening",
  "model": "minimax/h3-max/reference-to-video",
  "prompt": "Video 1 supplies the restrained camera and body motion. Image 1 supplies the speaker identity.",
  "image_paths": ["../references/speaker.png"],
  "video_paths": ["../references/motion.mp4"],
  "audio_paths": ["../references/voice.wav"],
  "duration": 10,
  "resolution": "768P",
  "prompt_expansion_mode": "quality"
}
```

At least one image or video is required. Audio cannot be the only reference. All reference lists can contain at most 12 files combined.

Each audio or video file must last 2–15 seconds. Each list has a combined duration limit of 15 seconds. Local files only are accepted.

The folder ledger has a hard $30 cap. The estimate uses $0.08 per output second. It uses 7,460 tokens per reference-video second and 80 tokens per reference-audio second. Image tokens equal width multiplied by height, then divided by 1,024. The first 4,096 pooled reference tokens are free. Later tokens cost $0.02 per 1,000.

These rates were checked on September 5, 2026 against the official [reference endpoint](https://fal.ai/models/minimax/h3-max/reference-to-video) and [API schema](https://fal.ai/models/minimax/h3-max/reference-to-video/api). The video token rate rounds the documented 7,459 tokens upward. Each reservation also adds 10% and $0.10.

## Scene assembly

The manifest keeps `pictures` and `audio_segments`. Every audio segment needs a unique `id`. A picture can use `sync_audio_id` when its visible mouth must follow that segment.

```json
{
  "duration": 1.8333333333333333,
  "audio_segments": [
    {
      "id": "welcome",
      "path": "../reference/dialogue.wav",
      "in": 1.2,
      "out": 3.033333333333333,
      "start": 0,
      "duration": 1.8333333333333333
    }
  ],
  "pictures": [
    {
      "path": "outputs/welcome.mp4",
      "in": 0,
      "out": 5,
      "start": 0,
      "end": 1.8333333333333333,
      "sync_audio_id": "welcome"
    }
  ]
}
```

Picture boundaries must land on 24 fps frames. The picture timeline must cover the full scene without gaps or overlaps.

`sync_audio_id` derives the picture source trim from the linked audio timing. Use it only for shots with visible mouth movement. Pictures without that field keep their declared `in` and `out` values.

```sh
node assemble-scene.mjs plan /absolute/path/scene.json
node assemble-scene.mjs assemble /absolute/path/scene.json /absolute/path/final-scene.mp4
```

Assembly decodes every dialogue segment to stereo 48 kHz PCM16. It places samples at explicit timeline indices before one normalization pass and final mux. This prevents timestamp or delay-filter metadata from moving all dialogue to the start.

Run all runtime tests with:

```sh
node --test shot-runner.test.mjs assemble-scene.test.mjs
```
