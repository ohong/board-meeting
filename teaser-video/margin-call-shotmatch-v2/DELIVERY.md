# Delivered video

Open `margin-call-recreation.mp4`. This is the corrected, verified delivery export: 69.25 seconds, 1280 × 720, 24 fps, H.264 video and AAC dialogue audio.

The edit follows the reference's entrance, chairman angles, executive pairs, report exchange, and reaction cuts. The main cast uses the seven supplied portraits. Doug is addressed as Mr. Leone; the analyst is Sam Altman. Images were rebuilt with imagegen, then animated with fal H3 Max image-to-video and reference-to-video. Separate shots permit deliberate editing; this pass does not use Director's automatic montage.

`final-manifest.json` records 18 picture sections and the dialogue source trims. The boundaries were estimated from captured reference frames, generally spaced about half a second apart. This is a generated recreation, not a frame-exact replacement. Background extras, facial details, movement, and lip timing can differ from the film and between shots.

The final picture contains 1,662 decoded frames. Independent local Whisper transcription of the corrected export confirms the dialogue runs from “Please sit down” at 5.72 seconds through the complete last sentence at 68.48 seconds. The transcript is `qa/final/margin-call-recreation.json`; its spelling of names is automatic. `qa/final-contact.jpg` shows every picture section.

An initial export had an audio placement error. The delivered file uses explicit PCM sample placement, a separately normalized master, and unchanged verified picture. The invalid earlier mix is retained only as an intermediate; do not use `margin-call-recreation-final.mp4` or its master. The delivered master is `margin-call-recreation-master.wav`.

Generation prompts and requests are under `shots/`, `image-prompts.json`, and `runtime/requests/`. The local generation ledger reserves $14.48 for this pass; this is a conservative estimate, not a provider invoice.
