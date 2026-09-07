# Local inspection and assembly

These commands use local files only. They do not call generation APIs or alter requests, shot configurations, or budget reservations. Run them from this runtime directory.

Inspect codec, duration, frame rate, and audio streams:

```sh
node video-tools.mjs probe /absolute/path/clip.mp4
node video-tools.mjs inspect /absolute/path/clip.mp4 /absolute/path/new-inspection-directory 12
```

Inspection writes `probe.json`, `samples.json`, `contact-sheet.png`, and a self-contained `contact-sheet.html`. The sheet is for analysis only. Its labels show requested source seek timestamps. It samples original frames without interpolation. The screenshot uses a fresh headless Chrome instance and does not access existing browser sessions. Set `CHROME_PATH` if Chrome is installed elsewhere.

Create an edit JSON with clips in playback order. Times are seconds. Omit `in` to start at zero. Omit `out` to use the source duration. Relative paths resolve from the edit JSON directory.

```json
{
  "clips": [
    { "path": "/absolute/path/first.mp4", "in": 0.5, "out": 8.0 },
    { "path": "/absolute/path/second.mp4" }
  ]
}
```

Validate the edit, then assemble it:

```sh
node video-tools.mjs plan /absolute/path/edit.json
node video-tools.mjs assemble /absolute/path/edit.json /absolute/path/new-final.mp4
```

Assembly creates H.264 MP4 at 1280×720, 24 fps, with AAC audio. It keeps source audio without added music, speech, fades, or volume changes. Silent clips receive silence. Images fit the frame with padding when needed. Frame-rate conversion drops or repeats frames; it does not synthesize motion.

Each trim rounds down to a whole output frame. The edit must remain at or below 59.5 seconds. The runner checks the encoded file's duration and format, refuses to overwrite an existing output, and saves an adjacent `.edit.json` record.

Local smoke verification:

```sh
node --test video-tools.test.mjs
```

The test generates temporary test patterns with native tone audio and a silent clip. It checks trims, mixed dimensions and frame rates, the duration cap, audible source sound, silent padding, output format, overwrite protection, and contact-sheet creation. It deletes its temporary files.
