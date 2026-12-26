# Boardroom

Bring a decision to three to six AI advisers, chair the meeting and download the minutes and readout. Refreshing clears the session.

## Run the meeting app

Start in `site/`. The repository root serves the Eve backend and redirects visitors to the published site.

```bash
cd site
bun install
bun run dev
```

Open the local URL the server prints. Visit `/board` to choose advisers or `/board?sample=pricing` to try a brief about replacing a free plan with a 14-day trial. You can inspect either screen without a provider key.

For voice, copy `.dev.vars.example` to `.dev.vars` inside `site/`, set `GEMINI_API_KEY` and restart the server. Use localhost or HTTPS for the microphone. See the [site guide](site/README.md) for text meetings, WebMCP guests and access controls. Keep credentials out of Git.

### Test a meeting without API keys

From `site/`, install Chromium once and run the browser tests. They build the site, start a local Worker and mock meeting providers.

```bash
bunx playwright install chromium
bun run test:browser
```

## Check the backend

From the repository root, use Node.js 24 or later and Bun. The `test` script runs Vitest. Plain `bun test` selects Bun’s own runner.

```bash
bun install
bun run test
bun run typecheck
bun run build
```

## Local fal.ai image-to-video

Run these optional video commands from the repository root.

Create an **API**-scoped key at [fal.ai/dashboard/keys](https://fal.ai/dashboard/keys), then add it to the repository-root `.env.local`:

```dotenv
FAL_KEY=your-key-here
```

Preview and validate a request locally without using the key or network:

```bash
bun run video:generate -- --image ./starting-frame.png --prompt "Slow first-person push toward a black-and-white boardroom table" --duration 10 --dry-run
```

Remove `--dry-run` to submit to `minimax/h3-max/image-to-video`. Local PNG, JPG, JPEG, WEBP, GIF, and AVIF files are encoded as data URIs; public HTTPS image URLs also work. Duration is 5–15 seconds, resolution is `480P` or `768P`, and `--end-image` supplies an optional final keyframe.

```bash
bun run video:generate -- --image ./first.png --end-image ./last.png --prompt "The camera glides between the advisers" --duration 10 --resolution 768P --output ./exports/fal-video/boardroom.mp4
```

The command prints and saves the request ID before polling. If it stops before the video downloads, use the printed command to resume without submitting or paying for a second generation:

```bash
bun run video:generate -- --request-id <request-id>
```

By default, the MP4 and its `.fal.json` request metadata are saved under `exports/fal-video/`. Existing MP4 files are never overwritten. Run `bun run video:generate -- --help` for every option.
