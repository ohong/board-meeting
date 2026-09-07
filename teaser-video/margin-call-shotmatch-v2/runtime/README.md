# H3 Max shot runner

This isolated Node 20+ runner accepts one JSON file per shot. It supports exact first-frame animation through `minimax/h3-max/image-to-video` and multi-image/voice-reference shots through `minimax/h3-max/reference-to-video`. It reuses the installed sibling `@fal-ai/client`; this folder has no package installation or root dependency changes.

Two designs were considered: import the pilot runner and add a second endpoint, or keep this production pass independent. This folder keeps its own runner, records, outputs, lock, and $15 ledger so concurrent pilot changes cannot alter an in-flight shot. The trade-off is duplicated queue safety code.

## Exact first frame

```json
{
  "shot_id": "mc-001-establishing",
  "model": "minimax/h3-max/image-to-video",
  "prompt": "A locked camera holds on the supplied first frame. Subtle office motion only.",
  "image_path": "../firstframes/mc-001.png",
  "end_image_path": "../firstframes/mc-001-end.png",
  "duration": 5,
  "resolution": "768P"
}
```

`end_image_path` and integer `seed` are optional. The uploaded `image_path` maps to fal's singular `image_url`; the last frame maps to `end_image_url`. The output aspect ratio follows the first image.

## Image and voice references

```json
{
  "shot_id": "mc-012-dialogue",
  "model": "minimax/h3-max/reference-to-video",
  "prompt": "Image 1 is the composition. Image 2 is the speaker. Follow Audio 1 for the speaker's cadence.",
  "image_paths": ["../firstframes/mc-012.png", "../portraits/speaker.png"],
  "audio_paths": ["../voice-reference/speaker.wav"],
  "duration": 5,
  "resolution": "768P"
}
```

Reference mode requires 1–9 images and accepts up to three audio files, with 12 files total. Each audio file must be 2–15 seconds and their combined duration cannot exceed 15 seconds. Image files are capped at 30 MiB and audio files at 15 MiB. Both modes require an integer duration from 5–15 seconds, `768P`, balanced prompt expansion, and the safety checker.

Relative assets resolve from the shot JSON file. URLs are rejected. `FAL_KEY` is read only from the process environment for live commands and is redacted from errors.

```sh
node shot-runner.mjs dry-run /absolute/path/shot.json
FAL_KEY=... node shot-runner.mjs submit /absolute/path/shot.json
FAL_KEY=... node shot-runner.mjs status mc-001-establishing
FAL_KEY=... node shot-runner.mjs download mc-001-establishing
node --test shot-runner.test.mjs video-tools.test.mjs
```

`dry-run` validates and prices without network calls or writes. `submit` reserves the full estimate before upload, makes at most one queue POST, durably saves any returned request ID, and exits without polling. `status` and `download` can only use the saved ID and model. A shot ID is never released automatically; upload errors, unknown network outcomes, and provider failures all retain the reservation and block duplicates. There is no retry, reset, or release command.

The local cap in `budget-ledger.json` is exactly $15.00. At 768P, output is estimated at $0.08 per second. Reference mode adds pooled tokens using the pilot formula: image width × height ÷ 1024 and audio seconds × 80; 4096 tokens are included and the remainder costs $0.02 per 1000. Each request reserves the estimate plus 10% and $0.10, rounded up. This is a conservative local guard, not a provider invoice or provider-side limit. The pilot currently reserves $14.79, so both folder caps together allow at most $29.79.

## Frame-exact edit preparation

The optional edit command creates a 1280×720, 24 fps H.264/AAC file and verifies the decoded video frame count. Every clip declares its exact `output_frames`; `in`/`out` select source time and the video is retimed to those frames.

```json
{
  "clips": [
    { "path": "outputs/mc-001.mp4", "in": 0, "out": 5, "output_frames": 96, "audio_mode": "source" },
    { "path": "outputs/mc-002.mp4", "in": 0, "out": 5, "output_frames": 72, "audio_mode": "silence" },
    { "path": "outputs/mc-003.mp4", "in": 0, "out": 5, "output_frames": 120, "audio_mode": "carryover", "audio_path": "../reference/source-audio.wav", "audio_in": 8.25 }
  ]
}
```

`source` retimes native audio with its video. `silence` explicitly inserts silence. `carryover` takes uninterrupted audio from `audio_path` at `audio_in`, which lets the source dialogue continue across generated reaction shots. The edit is capped at 1800 frames (75 seconds), leaving enough room to finish the source sentence around 67.5 seconds.

```sh
node shot-runner.mjs prepare-edit /absolute/path/edit.json /absolute/path/rough-cut.mp4
```

The command refuses to overwrite an output and saves the normalized plan beside it as `rough-cut.mp4.edit.json`.

## Source-timed scene assembly

`assemble-scene.mjs` builds a complete monochrome scene from picture shots and word-timed source audio. Picture cuts must cover every 24 fps frame without gaps or overlaps. Audio may contain intentional gaps; segments may not overlap. Each audio segment is trimmed, retimed to its declared timeline duration, faded for 10 ms at each edge, and mixed with an optional room-tone file at -36 dB. The master is normalized around -17 LUFS with a -1.5 dBFS true-peak ceiling.

```json
{
  "duration": 69,
  "opening_fade_frames": 12,
  "room_tone_path": "../reference/room-tone.wav",
  "audio_segments": [
    { "path": "../reference/source-dialogue.wav", "in": 0.42, "out": 2.31, "start": 0.5, "duration": 1.93 },
    { "path": "../reference/source-dialogue.wav", "in": 3.02, "out": 4.6, "start": 3.15, "duration": 1.55, "gain_db": -1 }
  ],
  "pictures": [
    { "path": "outputs/mc-001.mp4", "in": 0, "out": 5, "start": 0, "end": 3.5 },
    { "path": "outputs/mc-002.mp4", "in": 0.25, "out": 5, "start": 3.5, "end": 7 }
  ]
}
```

Picture `start` and `end` values must land exactly on 24 fps frames. Audio `start` and `duration` retain the source word timing and may use sub-frame precision. `opening_fade_frames` affects only the first picture; all other cuts are hard cuts. The scene may run up to 75 seconds, which accommodates the intended 68–70 second source-order recreation.

```sh
node assemble-scene.mjs plan /absolute/path/scene.json
node assemble-scene.mjs assemble /absolute/path/scene.json /absolute/path/final-scene.mp4
```

Assembly never overwrites. It writes `final-scene.master.wav`, `final-scene.edit-input.json`, the final MP4 and its edit record, and `final-scene.scene.json`. Every picture shot uses the master WAV as carryover audio so dialogue and room tone remain continuous across hard cuts.
