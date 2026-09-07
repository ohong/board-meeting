# Render and edit

Project directory:

```sh
cd /Users/ohong/dev/board-meeting/teaser-video/motion-video/openai-pivot-2026-09-05
```

Render the three films using the existing local assets:

```sh
npm ci
npm run typecheck
npm run render -- all
```

Individual cuts:

```sh
npm run render -- Teaser10
npm run render -- Product20
npm run render -- Complete30
```

The explicit compositions are 300, 600, and 900 frames at 30 fps. The render runner creates a silent H.264/yuv420p master at CRF 18, then muxes its matching 48 kHz WAV as 192 kbps AAC. It limits the MP4 to the exact cut duration and places metadata at the front for playback. Each subprocess has a five-minute timeout. No model API or network asset request is part of rendering.

The delivery files are renders/teaser-10s.mp4, product-20s.mp4, and complete-30s.mp4. Files ending in -silent.mp4 are intermediate masters. Files ending in -rough.mp4 are review exports at half resolution and are not the delivery files.

For a lower-resolution proof and designed still frames:

```sh
npm run rough -- Product20
npm run stills
```

Edit in src/Films.tsx, src/MeetingStage.tsx, src/design.tsx, and the named scene components in src/scenes/. Text, shapes, layout, cursor, portrait positions, and timings are editable. Portraits and the app-bundled Inter font are stored in public/. Do not remove these assets before rendering.

Open the timeline:

```sh
npm run studio
```

Studio's withAudio composition property defaults to false. Set it to true to preview the local music. Final exports always receive their audio through the render runner when the provided WAV files are present.

## Rebuild original music

The supplied WAV files are ready to use. To recreate them:

```sh
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python audio-source/generate.py
```

The music generator requires ffmpeg and ffprobe on PATH. Its score, source, licensing record, and measured results are in audio-source/ and review/audio-*. Individual duration rebuild options are documented in the generator.

## Verify exported files

The inspection helpers were copied from the installed motion-video skill into scripts/. They use local ffmpeg/ffprobe; the visual inspection helper also uses Pillow.

```sh
.venv/bin/python scripts/verify_video.py renders/teaser-10s.mp4 --duration 10 --width 1920 --height 1080 --fps 30 --aspect 16:9 --video-codec h264 --audio-codec aac --expect-audio --decode --diagnostics --json review/teaser-10s-verification.json --overwrite
.venv/bin/python scripts/verify_video.py renders/product-20s.mp4 --duration 20 --width 1920 --height 1080 --fps 30 --aspect 16:9 --video-codec h264 --audio-codec aac --expect-audio --decode --diagnostics --json review/product-20s-verification.json --overwrite
.venv/bin/python scripts/verify_video.py renders/complete-30s.mp4 --duration 30 --width 1920 --height 1080 --fps 30 --aspect 16:9 --video-codec h264 --audio-codec aac --expect-audio --decode --diagnostics --json review/complete-30s-verification.json --overwrite
```

Generate timestamped frames of a changed transition:

```sh
.venv/bin/python scripts/inspect_video.py renders/product-20s.mp4 --output-dir review/new-transition --overview-samples 0 --sample-fps 12 --range 4.5-5.2 --columns 4
```

Changing a shared asset or scene requires rerendering each affected cut. Numeric verification does not replace visual or listening review. See review.md for the checks and remaining limits of this delivery.
