# Render the 20-second Boardroom film

This project preserves the approved 15-second cut in its original folder. It reconstructs the demonstrated screens with editable React text and shapes. The three adviser portraits and stone background fragments are CSS crops of the approved product image; no old decision text is visible.

## Install and preview

Run these commands from this project directory. Node.js, Bun, and FFmpeg must be available on PATH.

```sh
bun install --frozen-lockfile
bun run typecheck
bun run studio
```

The local working copy reuses the preceding project's installed dependencies through an ignored `node_modules` symlink. A fresh checkout uses the lockfile above. The Studio composition includes the finished soundtrack.

## Render

```sh
bun run rough
bun run render
```

The render script creates a silent H.264 master using PNG frames, limited-range BT.709 color, and `yuv420p`. It then muxes the original PCM mix with AAC audio into the exact 20-second deliverable. The final is 1920 × 1080, 30 fps, 600 frames. The rough cut is 960 × 540.

```text
renders/boardroom-20s-final.mp4
renders/boardroom-20s-final-master.mp4
renders/boardroom-20s-rough.mp4
```

To regenerate a representative still:

```sh
./node_modules/.bin/remotion still src/index.ts BoardroomSizzle storyboard/frame-315.png --frame=315
```

The editable timeline is in `src/Sizzle.tsx`. The shared window stays in place through setup, discussion, agent context, and the executive memo. Adviser portraits move between layouts over about one second. Headlines fade in sequence to avoid overlapping text. The final brand and `boardmeet.ing` hold through frame 599.

| Beat | Frames | Time |
| --- | --- | --- |
| Choose your board | 0–119 | 0–4s |
| You lead the conversation | 120–239 | 4–8s |
| Bring your own agent | 240–374 | 8–12.5s |
| Executive summary | 375–509 | 12.5–17s |
| Brand and domain | 510–599 | 17–20s |

Transitions begin slightly before each beat and settle after it. This is an illustrative product walkthrough with AI-simulated advisers. It does not claim a real conversation with the named people.
