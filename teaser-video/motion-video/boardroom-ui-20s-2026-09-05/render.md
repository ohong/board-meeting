# Render the Boardroom website cut

The editable project uses Remotion 4.0.520, React 19, TypeScript, and the captured website PNGs in `public/captures/`. The prior cuts remain unchanged.

## Install and render

From this directory, use Node.js, Bun, and FFmpeg on your PATH:

```sh
bun install --frozen-lockfile
bun run typecheck
bun run render
```

`node_modules` is ignored. This checkout uses an ignored relative dependency symlink to the previous project. A fresh checkout uses `bun install` normally.

Output: `renders/boardroom-ui-20s-final.mp4`.

`src/render.mjs` renders 600 frames at 1920×1080 and 30 fps, with PNG intermediate frames, H.264, CRF 18, yuv420p, and BT.709 limited-range color. The master is explicitly muted. FFmpeg then muxes the original PCM soundtrack into AAC at 192 kbps, with a 20-second container duration and fast-start metadata. No footage or audio is fetched from the network while rendering.

## Preview and stills

```sh
bun run studio
bun run still storyboard/frame-340.png --frame=340
bun run still storyboard/frame-490.png --frame=490
bun run still renders/poster.png --frame=575
```

The soundtrack is reused unchanged from the prior 20-second cut. Its copied deterministic generator is in `audio-source/generate.py`; run it with Python and NumPy to reproduce the mix. See `audio-source/README.md` for its signal checks and listening-review limit.

## Capture composition

The website window is 1728×972 inside the 1920×1080 frame, with a small step caption above it. Every product pixel comes from an unmodified website screenshot; the window and outer typography are compositor layers. The 1144×758 next-steps capture fills the window proportionally, anchored at the top, so its lower portion is cropped instead of stretched.

State changes dissolve over 10 frames. Shared-camera focus moves use eased position and scale. The room stays at full framing for two seconds before the chair-composer focus. The closing memo remains visible while the window recedes under the product name and domain.

The screenshot edit compresses a longer live meeting; it is not real-time video. No text is fabricated or retyped over the product. Capture provenance and excluded assets are recorded in `assets.md`.
