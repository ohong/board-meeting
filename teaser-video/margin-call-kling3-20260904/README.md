# Please Sit Down — Kling 3 version

Status: final cut rendered and verified on 2026-09-05. Final dialogue and decode checks are recorded in [review/final/verification.md](review/final/verification.md).

Final output: [margin-call-tech-kling3-55s.mp4](exports/margin-call-tech-kling3-55s.mp4). Runtime: 54.958 seconds. Picture: 1920×1080, 24 fps, H.264. Audio: stereo AAC, 48 kHz. This is an abridged, fictional AI homage.

The user requested a new Margin Call (2011) homage with the same seven supplied headshots, a storyboard made first with built-in imagegen, and a separate $30 fal budget. Final runtime must be below 60 seconds.

Doug is the chair. Marc presents the report. Sam is the analyst. Daniel, Brian, Tobi and Dana listen. The original filenames define the casting. This is a fictional AI performance.

## Storyboard

All eleven frames were generated and visually inspected before the first Kling video submission. The first entrance draft duplicated Sam. A targeted imagegen edit corrected the frontmost man to the supplied Marc portrait.

- `storyboard/index.html` — full shot sequence and target edit times.
- `storyboard/storyboard-contact-sheet.png` — portable overview.
- `storyboard/manifest.json` — frame sources, supplied reference paths, generation prompts, and selected files.
- `storyboard/prompts.md` — final imagegen prompt set. Mode: built-in image_gen.
- `video-prompts.md` — Kling animation prompt set.

## Production method

Separate single-shot Kling 3 Pro image-to-video calls give each storyboard frame control over the camera setup. A multi-shot prompt shares only one initial image, so later compositions depend more on the model. Use the separate-shot approach for this dialogue scene.

The video model is `fal-ai/kling-video/v3/pro/image-to-video`. Doug and Marc use custom voice IDs made from the clean public speech references from the previous pilot. Kling's documented binding requires a video element, so their prior generated character footage supplies that element. These video references are conditioning inputs; the new visual shots are Kling outputs. Sam uses a prompted adult American male voice. The four silent listeners use their original headshots as still elements.

`voice-reference/PROVENANCE.md` records the source intervals and generated-footage references. No claim of authenticated voice replication or participation is made.

## Budget

The ledger is isolated from the earlier MiniMax and Seedance work. Cap: $30. The completed production reserves $28.32, leaving $1.68. Reservations use fal's higher published element rates, a 10% buffer, and $0.10 per video request. They include eleven successful video shots, two voice creations, and the failed first listener request. The failed request supplied four image elements; the selected corrected take uses the supported three. No further paid calls are needed. This is a conservative reservation, not verified account billing.

Rates: [Kling 3 official guide](https://fal.ai/learn/tools/how-to-use-kling-3-0-pro). Base rates: [model page](https://fal.ai/models/fal-ai/kling-video/v3/pro/image-to-video). These are planning estimates, not a verified invoice.

## Edit and verification

The final timeline is 1,319 frames / 54.958 seconds, with twelve segments from eleven selected Kling shots. The listener cutaway replaces three seconds of picture while the welcome dialogue continues. Silent handles were shortened on the report, Sam's reply, and the later chair shots. Dialogue was not sped up or shifted away from its generated picture. The closing sentence is: “I didn't get here on my brains I can assure you of that.”

| Time | Picture and action |
| --- | --- |
| 0:00–0:03 | The six executives enter through glass doors. |
| 0:03–0:08 | Doug asks them to sit and takes the head chair. |
| 0:08–0:21 | Doug opens the meeting; Daniel, Brian, Tobi, and Dana listen in a cutaway. |
| 0:21–0:25 | Marc points to the report. |
| 0:25–0:34.5 | Doug interrupts and asks for an explanation in English. |
| 0:34.5–0:38.3 | Marc introduces Sam; Sam answers, “Sir.” |
| 0:38.3–0:49 | Doug asks for the child-or-golden-retriever explanation. |
| 0:49–0:50.2 | Sam holds a silent reaction. |
| 0:50.2–0:55 | Doug delivers the closing line and holds a dry expression. |

Per-shot dialogue levels were matched. A quiet, locally generated room bed joins the silent shots. Final audio measures −17.99 LUFS integrated and −1.82 dBTP. The audio finishing step copied the video stream without re-encoding it; the video payload hashes match. `exports/margin-call-tech-kling3-55s.mp4.finalization.json` records the measurements, exact commands, metadata, and hashes.

The root reviewed 36 timeline samples and the exact frames on both sides of all eleven cuts. The boardroom, wardrobe, and cast stay coherent in these views. These checks do not establish continuous audiovisual playback quality, fine lip sync, or voice resemblance. Those are subjective viewing and listening checks.

Final video and audio decoded without errors. Video and audio timestamps are monotonic. Local Whisper found all 118 approved words in order, including the complete closing sentence. The final hash matches the finalization record. Proper-name ASR spellings “Mark” and “Leon” remain spelling uncertainties; they do not establish a pronunciation error.

Reproduce the picture edit with `node runtime/video-tools.mjs assemble final-edit.json NEW_ROUGH.mp4`, then use `runtime/finalize.mjs` as documented in `runtime/README.md`. Each command refuses to overwrite an existing output.
