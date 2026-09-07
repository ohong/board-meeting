# Kling 3 Pro image-to-video runner

This isolated runner uses `fal-ai/kling-video/v3/pro/image-to-video`. It accepts local storyboard frames and original character references. It also creates native voices through `fal-ai/kling-video/create-voice`. It never changes prompt text.

We chose an isolated Kling runner over extending the pilot runner. Extending it would share code, but could mix model schemas and budgets. This runner has a separate project identity and rejects the pilot ledger.

## Commands

Run from this directory with Node.js and `ffprobe` available:

```sh
node kling.mjs dry-run ../configs/shot01.json
node kling.mjs submit ../configs/shot01.json
node kling.mjs status shot01
node kling.mjs download shot01
node kling.mjs dry-run ../configs/voice01.json
node kling.mjs create-voice ../configs/voice01.json
node kling.mjs result voice01
node --test kling.test.mjs
```

`dry-run` reads files, checks metadata, and calculates the reservation. It makes no network requests and does not create a ledger. `submit` requires `FAL_KEY` in the process environment. It uploads assets, submits once, saves the request ID, and exits. Status and download use GET requests and the saved model and request ID.

The SDK is imported from the existing `../../director-boardroom-v1/runtime/node_modules/@fal-ai/client` installation. Tests mock all network activity. The real image metadata test also requires `ffmpeg`.

## Config

Paths resolve relative to the config file. Explicit integer durations become API strings.

```json
{
  "shot_id": "shot01",
  "start_image_path": "../storyboards/shot01.png",
  "prompt": "@Element1 looks across the table and says, \"we have a problem.\"",
  "duration": 5,
  "generate_audio": true,
  "elements": [
    {
      "frontal_image_path": "../references/original-headshot.jpg",
      "reference_image_paths": ["../references/original-headshot.jpg"]
    }
  ]
}
```

An image element requires one frontal image and one to three references. Each request allows at most three image elements and one video element. The three-image limit comes from the saved provider HTTP 422 response for `kling-04-listeners-01`; the OpenAPI array omits it. The same original headshot may occupy both roles. The runner retains both API fields and uploads identical file bytes once. It does not synthesize extra views. An element may instead contain `video_path`. Only a video element may include an existing `voice_id`. Voice binding requires audio enabled. Image elements with a voice ID are rejected, following the model page restriction.

The only accepted top-level fields are `shot_id`, optional fixed `model`, `start_image_path`, `end_image_path`, `elements`, `prompt`, `multi_prompt`, `duration`, `generate_audio`, `shot_type`, `negative_prompt`, and `cfg_scale`. Fields such as `voice_ids`, `audio_paths`, and `resolution` fail clearly.

- Duration: integer 3–15 seconds.
- Audio: boolean, default `true`.
- Prompt: nonempty text, at most 2,500 characters. Text is preserved exactly.
- Multi-shot: use `multi_prompt` instead of `prompt`, with one to six `{ "prompt": "…", "duration": 3 }` objects. Each duration is an integer 1–15. Their sum must equal the total duration.
- Shot type: `customize` by default; `intelligent` is also accepted.
- Negative prompt: text up to 2,500 characters; omission uses the provider default.
- CFG scale: number 0–1; omission uses the provider default.
- Images: PNG, JPEG, or WebP, at most 10 MiB, minimum 300 pixels each side, aspect ratio 0.4–2.5. Dry-run reports dimensions and aspect ratio. Supply 16:9 storyboards when that framing is wanted.
- Element video: MP4, MOV, or WebM, at most 200 MiB, dimensions 720–2160 pixels each side, duration 3–10.05 seconds, and 24–60 FPS.

## Create a native voice

Voice configs accept only `shot_id`, `audio_path`, and optional `model`. An `audio_path` config selects the voice model automatically. An explicit model must match:

```json
{
  "shot_id": "voice01",
  "model": "fal-ai/kling-video/create-voice",
  "audio_path": "../references/speaker.wav"
}
```

Use `dry-run` to validate it, then `create-voice` to submit. `submit` also accepts a voice config. MP3 and WAV are supported locally. `ffprobe` must find an audio stream lasting 5–30 seconds. Supply clean audio with one speaker; metadata checks cannot verify speaker count or recording quality. The voice schema states no file-size cap, so this runner does not invent one.

The API input is exactly `{ "voice_url": "<uploaded URL>" }`. Voice creation costs $0.007 per generation. Each job reserves **2 cents** from the same $30 ledger. This fixed voice allowance replaces the video's percentage-and-ten-cent formula.

`status voice01` checks the queue. `result voice01` retrieves and saves the returned `voice_id`; `download voice01` is an alias for retrieval and does not download a video. Repeated retrieval returns the saved voice ID without another request. Put that ID in a video element's `voice_id` field. Status and result use the model saved with that job, so video and voice IDs cannot be routed interchangeably.

Sources: [voice model and pricing](https://fal.ai/models/fal-ai/kling-video/create-voice), [saved voice OpenAPI schema](kling-voice-openapi.json), and [video model restrictions](https://fal.ai/models/fal-ai/kling-video/v3/pro/image-to-video).

## Budget and recovery

The parent project directory holds `budget-ledger.json`, tagged `margin-call-kling3-20260904`. Its original top-level video model remains compatible, while each new reservation and record stores its exact video or voice model. The cap is 3,000 cents. Each video request reserves its conservative estimate plus 10% and $0.10, rounded upward to cents:

| Input | Audio off | Audio on |
| --- | ---: | ---: |
| No elements | $0.112/second | $0.168/second |
| Elements | $0.224/second | $0.336/second |
| Element with existing voice ID | unsupported | $0.392/second |

These are conservative reservation bounds, not a claim of final billed cost. The API page and guide differ on element pricing. Evidence and source details are in [pricing-evidence.json](pricing-evidence.json). Sources: [official guide](https://fal.ai/learn/tools/how-to-use-kling-3-0-pro), [model API](https://fal.ai/models/fal-ai/kling-video/v3/pro/image-to-video/api), and the saved [OpenAPI schema](kling-openapi.json).

A filesystem lock serializes submissions. Reservation is written and flushed before uploads. Every accepted shot ID remains blocked permanently, including upload errors, failed generations, and unknown queue outcomes. No automatic refunds or resubmissions exist. A transport guard allows one delivered queue POST even if the SDK retries. The request ID is saved from the queue HTTP response before SDK processing completes. These same safeguards apply to voice creation.

Records in `requests/` retain the config, config hashes, asset metadata and hashes, uploaded URLs, exact input and its hash, queue response, structured redacted errors, and result. Downloaded bytes and their hash are saved under `outputs/`. A `COMPLETED` queue status alone does not establish successful generation.

After an uncertain submission, use `status` or `download` only when its record has a request ID. Otherwise inspect the provider queue manually. Do not delete a reservation or choose a new ID merely to retry. A leftover `submit.lock` can mean another process is active or a process crashed; inspect the process and saved record before any manual recovery.

## Local assembly

`video-tools.mjs` trims and joins downloaded clips without network requests:

```sh
node video-tools.mjs plan ../edit.json
node video-tools.mjs assemble ../edit.json ../final.mp4
node video-tools.mjs inspect ../final.mp4 ../final-inspection 12
node --test video-tools.test.mjs
```

The edit file contains a `clips` array. Each clip requires `path` and accepts `in` and `out` trim times in seconds. Paths resolve relative to the edit file. Output is 1920×1080 at 24 fps, H.264 video, and AAC stereo audio at 48 kHz. Frames fit within the canvas without cropping. Native 1916×1080 Kling clips retain their dimensions with two black columns on each side. Other aspect ratios receive padding. No frame interpolation is used.

Each clip duration rounds down to whole output frames. The total cannot exceed 59.5 seconds. Native sound remains by default; clips without audio receive silence. Optional `audio_path` and `audio_in` select replacement audio and its independent start time. Replacement audio must cover the entire trimmed clip. Optional `gain_db` adjusts native or replacement audio between −12 and +12 dB. The helper rejects existing output paths and writes a companion `.edit.json` record.

Local assembly tests check the 1080p canvas, native two-column padding, exact frame count, encoding formats, audible native sound, silent clips, replacement audio trim and gain, duration cap, and timestamped contact sheets.

### Final audio and metadata

```sh
node finalize.mjs ../exports/rough-01.mp4 ../exports/margin-call-tech-kling3-55s.mp4
```

Finalization waits up to 15 minutes for the rough MP4 and its `.edit.json` completion record. It copies the encoded video unchanged. It mixes a fixed-seed, quiet pink-noise room bed with 70 Hz high-pass and 1,200 Hz low-pass filters, then applies 20 ms fades at the whole cut's start and end. It adds no music. The audio mix keeps the rough cut's relative levels with `amix normalize=0`.

The helper measures loudness before and after AAC encoding. It uses static gain only when needed, targets −18 LUFS within 1 LUFS, and requires a final true peak at or below −1.5 dBTP. It rejects a mix that would require dynamics processing. It verifies the frame count, duration cap, metadata, and identical encoded video payload hashes before publishing to an unused output path. The companion `.finalization.json` saves measurements, exact command argument arrays, file hashes, room-bed settings, and FFmpeg version.

## Runner verification scope

The local suite checks strict schemas, original-image reuse, metadata limits, price bounds, ledger isolation, budget ordering, permanent duplicate blocking, changed-file rejection, SDK retry guarding, early request-ID persistence, unknown outcomes, model routing, download hashes, redacted provider errors, voice audio limits, two-cent reservations, shared budgets, video-only voice binding, and model-specific voice result retrieval. It makes no uploads or live model calls. Mock download bytes only test persistence; they do not establish model output quality.
