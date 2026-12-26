# Boardroom

Run the interactive app from `site/`. The repository root serves Eve and redirects visitors to the published site.

1. Run `bun install` in this directory.
2. Copy `.dev.vars.example` to `.dev.vars` and set `GEMINI_API_KEY` for voice. Keep this file local. For a hosted site, set the same secret on the Worker.
3. Run `bun run dev` and open the local URL it prints. Use localhost or HTTPS for microphone access.

Choose **Build your board** to open `/board`, or **Try this meeting** to load the sample board and pricing question. For your own meeting, select three to six advisers or choose **Use demo board**. Choose **Brief the board**, enter your decision, then choose **Start voice meeting**. One Gemini Live session voices all selected perspectives. Turn on your microphone to speak or interrupt, or type a question. Select a portrait to address that adviser. **End meeting** stops audio and prepares a downloadable readout.

**Download minutes** saves every entry so far as a local text file. You can use it in the room, even if the readout fails, or on the finished readout. **Download readout** saves the summary separately as Markdown.

The server issues a single-use [Gemini Live token](https://aistudio.google.com/docs/live-api/ephemeral-tokens). Audio goes directly between the browser and Google. Reconnecting starts a new session with the brief and up to 32 recent transcript entries. Gemini Flash uses the same context for the readout. Refreshing clears the page state.

For independent text turns and WebMCP guests, set `EVE_BACKEND_URL` and `BOARDROOM_EVE_PASSWORD` on the same Worker. Restrict site access before enabling paid providers. The per-client request limit is local to each Worker instance.

## Browser tests

Run `bunx playwright install chromium` once, then `bun run test:browser` from this directory. The tests build the site and run a local Worker with mocked meeting providers. No API keys are needed. Set `BOARD_TEST_PORT` if port 8787 is in use.
