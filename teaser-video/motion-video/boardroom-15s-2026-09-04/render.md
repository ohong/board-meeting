# Render and edit

This folder is an independent Remotion project. It does not change the Boardroom application.

The composition is `BoardroomSizzle`: 1920×1080, 30 fps, 450 frames. Audio is enabled by default. All animation derives from the frame number. The closing domain is fully opaque by frame 387 and stays in the same position through frame 449.

## Install and preview

Prerequisites: Bun or Node/npm, FFmpeg, and macOS Arial for the exact typography used in this export. Arial is system-provided; no font binaries are redistributed. A different system fallback can change line breaks.

```sh
bun install --frozen-lockfile
bun run typecheck
bun run studio
```

The initial builds reused the existing walkthrough dependencies. That temporary symlink was removed. This project now has its own dependencies installed from `bun.lock`.

## Reproduce exports

```sh
bun run rough
bun run render
```

The render helper limits each child command to five minutes and preserves its log under `renders/`. It first renders a master, then muxes the original WAV to AAC. The second step copies the H.264 stream without recompression and sets the delivery container to exactly 15 seconds.

The delivered final used these exact commands:

```sh
./node_modules/.bin/remotion render src/index.ts BoardroomSizzle renders/boardroom-15s-master.mp4 --codec=h264 --crf=18 --pixel-format=yuv420p --image-format=png --color-space=bt709 --concurrency=4 --log=error
ffmpeg -hide_banner -loglevel error -y -i renders/boardroom-15s-master.mp4 -i public/audio/sizzle-mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -t 15 -movflags +faststart renders/boardroom-15s-final.mp4
```

PNG frames and BT.709 avoid the full-range `yuvj420p` tag produced by the initial JPEG-based rough. Final verification reported H.264, `yuv420p`, 1920×1080, 30/1 fps, 450 frames, AAC 48 kHz stereo, and 15.000000 seconds for both streams and the container.

## Edit the film

- `src/scenes/` contains the five scene components and their editable copy.
- `src/primitives.tsx` defines source crop coordinates, stone masks, typography, and settling motion.
- `src/Sizzle.tsx` defines the cut frames and 13-frame horizontal reveals.
- `src/Root.tsx` defines format, duration, and the `withAudio` property.
- `public/images/` contains unchanged copies of all four source PNGs.
- `public/audio/sizzle-mix.wav` is the original 15-second instrumental mix.

All source faces and adviser labels remain in the source crops. The foreground agent contribution and memo recommendation are retyped verbatim for readability. Images are supplied marketing illustrations, not live product recordings.

## Stills

```sh
bun run still storyboard/frame-045.png --frame=45
bun run still storyboard/frame-150.png --frame=150
bun run still storyboard/frame-225.png --frame=225
bun run still storyboard/frame-330.png --frame=330
bun run still storyboard/frame-420.png --frame=420
```

The five stills were inspected at full resolution. `storyboard/storyboard-sheet.png` combines them in scene order. `renders/poster.png` is an exact copy of the closing frame at frame 420 (14 seconds).
