# H3 Max Director capture runtime

This isolated localhost runner opens the exact `minimax/h3-max/director` WebRTC endpoint through fal's alpha browser client and server proxy. Chrome records both inbound tracks with `MediaRecorder`; one-second WebM chunks and event metadata are persisted during the session. `FAL_KEY` stays in Node and is never included in browser code, URLs, logs, or output metadata.

The cue file is a JSON array of 2-20 strings. Cue 1 is the `configure` prompt. The next cue is sent after the first `chunk` event carrying the current `prompt_version`, so duplicate or prefetched chunks cannot advance more than once. A final chunk event means the segment was generated, not that it finished playing. The runner sends a silent holding prompt, waits the final chunk's `buffer_depth_seconds + playback_seconds + 2s`, then sends `stop` and drains. The duration timer applies to single-prompt captures; cue decks use this event-derived stop, with the 145-second session guard as fallback.

```sh
cd /Users/ohong/dev/board-meeting/teaser-video/director-boardroom-v1/runtime
npm install --ignore-scripts --no-audit --no-fund
npm run check
npm run capture -- --image ../starting-frame.png --cues ../cues.json --duration 70 --resolution 768p --aspect-ratio 16:9 --memory 12
```

Use `--dry-run` to validate without loading the key or opening a paid session. During a TTY run, enter a line for a live prompt update or `/stop`.

Each run creates a new directory under `../runs/` with the raw `director-boardroom.webm`, `events.ndjson`, `recording.json`, `session.json`, and `verification.json`. The command requires both an audio and video stream in ffprobe. On failure, the event log and `director-boardroom.partial.webm` remain for diagnosis. It never falls back to a standard queued endpoint.

The realtime API and both fal SDK packages are alpha releases. The service controls generation latency, prompt expansion, chunk duration, and audiovisual continuity; `prompt_applied` confirms acceptance but does not by itself prove that a unique chunk was generated for that prompt.
