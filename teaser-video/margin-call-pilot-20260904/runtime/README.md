# Seedance 2.5 and H3 Max pilot runner

Requires Node 20+, `ffprobe` on PATH, and the existing sibling `@fal-ai/client` installation. Set `FAL_KEY` in the process environment for live commands. The runner never prints it.

Create a shot JSON file. Relative asset paths resolve from that JSON file's directory. Use the original local images, videos, and audio.

```json
{
  "shot_id": "boardroom-01",
  "prompt": "A quiet boardroom. Use @Image1 as the reference.",
  "image_paths": ["/absolute/path/reference.png"],
  "video_paths": [],
  "audio_paths": [],
  "duration": 10,
  "resolution": "720p",
  "aspect_ratio": "16:9"
}
```

From this runtime directory:

```sh
node seedance.mjs dry-run /absolute/path/shot.json
node seedance.mjs submit /absolute/path/shot.json
node seedance.mjs status boardroom-01
node seedance.mjs download boardroom-01
node --test seedance.test.mjs
```

`dry-run` validates assets, hashes, explicit duration, and budget without network calls or file writes. `submit` uploads assets, sends one queue POST, saves the request ID and metadata, then exits. `status` makes one status operation. `download` retrieves the existing result and saves it under `runtime/outputs`. Neither command can submit another generation. Seedance always enables generated audio and high bitrate. H3 uses its native audio behavior and sends no unsupported audio or bitrate controls.

Queue `COMPLETED` means processing ended. It does not prove generation succeeded. Status reports `generation_outcome: unverified` until the result is checked. Status and download failures save HTTP status and the provider's structured response body in the existing request record, then print a concise summary. A result HTTP 422 marks the generation failed. Budget reservations remain unchanged.

The pilot's `budget-ledger.json` has a fixed $30 cap. Reservations use $0.49/second at 720p or $0.23/second at 480p. Video references use 0.6 × rate × (measured input seconds + output seconds). Each reservation adds 5% and $0.10, rounded up to a cent. This is a conservative local spending guard, not an invoice or provider-side limit. Do not submit pilot requests outside this ledger.

Reservations are saved before upload or submission and are never released automatically. Every attempted shot ID remains blocked, including failed uploads. A failed submit may have reached fal. Inspect the saved request record and fal dashboard; never retry it with a new ID to bypass the guard. If a process dies while holding `runtime/submit.lock`, inspect the ledger and request record before manually removing the stale lock. There is deliberately no reset, release, or resubmit command.

The SDK normally retries queue POSTs. A fetch guard permits only the first POST to `queue.fal.run`, including when the first response is an HTTP error. Redirects are disabled. Request IDs and raw queue response metadata are persisted immediately upon receipt, before the SDK returns.

Schema checked against [fal's reference-to-video API](https://fal.ai/models/bytedance/seedance-2.5/reference-to-video/api). Local checks cover duration and file-size limits, video dimensions and frame rate, budget, and submission safety. Provider content acceptance remains unverified until submission.

## H3 Max

Use the same commands and ledger, with an explicit model and uppercase resolution:

```json
{
  "shot_id": "h3-boardroom-01",
  "model": "minimax/h3-max/reference-to-video",
  "prompt": "Image 1 shows the boardroom. A director quietly says: We need a better plan. Native dialogue and room tone.",
  "image_paths": ["/absolute/path/reference.png"],
  "video_paths": [],
  "audio_paths": [],
  "duration": 10,
  "resolution": "768P",
  "aspect_ratio": "16:9"
}
```

H3 requires an integer duration of 5–15 seconds and resolution `768P` or `480P`. This pilot fixes the aspect ratio to `16:9`, prompt expansion to `balanced`, and the safety checker to `true`. Reference fields sent to fal are `reference_image_urls`, `reference_video_urls`, and `reference_audio_urls`. Refer to them in prompts as `Image 1`, `Video 1`, and `Audio 1`.

Limits are nine images, three videos, three audio clips, and 12 files total. At least one image or video is required. Each video or audio clip must last 2–15 seconds. Combined video duration and combined audio duration must each stay within 15 seconds. The runner measures image and video dimensions with `ffprobe`. The existing local file-size caps also apply: 30 MiB per image, 200 MiB per video, and 15 MiB per audio file.

H3 output costs $0.08/second at 768P or $0.05/second at 480P. Reference tokens are pooled per request: image width × height / 1024; audio seconds × 80; video seconds × 7459 at 768P or × 2886 at 480P. The first 4096 tokens are free. Remaining tokens cost $0.02 per 1000. Reservations add 10% and $0.10 to the estimated total, rounded up to a cent. A ten-second 768P request within the free reference allowance reserves $0.98. The shared $30 cap still applies.

New records save the selected model. Status and download use that saved model. Records without a model retain the Seedance fallback. Omitting `model` in a new config also selects Seedance.

Checked against the current [H3 reference API schema](https://fal.ai/api/openapi/queue/openapi.json?endpoint_id=minimax/h3-max/reference-to-video) and [H3 pricing](https://fal.ai/models/minimax/h3-max/reference-to-video). The older local `h3-max-openapi.json` describes image-to-video and does not define this reference route. Tests use mocked provider calls and a local `ffprobe` image fixture; they do not submit generations.
