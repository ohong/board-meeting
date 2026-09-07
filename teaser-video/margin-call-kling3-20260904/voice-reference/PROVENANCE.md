# Kling 3 voice-element references

Checked 2026-09-04. These files are local preparation only. No files were uploaded and no Kling generation call was made.

## Video elements

### Doug Leone

- Prepared file: `doug-leone-h3-closing-element-8s.mp4`
- Source: `/Users/ohong/dev/board-meeting/teaser-video/margin-call-pilot-20260904/runtime/outputs/h3-closing-01.mp4`
- Source config: `/Users/ohong/dev/board-meeting/teaser-video/margin-call-pilot-20260904/shots/h3-closing-01.json`
- Source model: MiniMax H3 Max `minimax/h3-max/reference-to-video`
- Selected interval: **00:00.000–00:08.000**; the complete source clip is used.
- Source ASR: exact line begins at about **00:00.560** and ends at **00:04.900**. No added speech was reported.
- Identity check: manual 1 fps review across the full eight seconds, compared with the user-supplied `/Users/ohong/dev/board-meeting/teaser-video/headshots/doug.jpeg` and the seated keyframe `/Users/ohong/dev/board-meeting/teaser-video/margin-call-pilot-20260904/frames/doug-closeup.png`. Bald head, thin rectangular glasses, facial proportions, navy suit and burgundy tie remain stable. No cut or visible face morph was found.
- Frame contact sheet: `frame-check/doug-1fps.png`

### Marc Andreessen

- Prepared file: `marc-andreessen-h3-report-element-5s.mp4`
- Source: `/Users/ohong/dev/board-meeting/teaser-video/margin-call-pilot-20260904/runtime/outputs/h3-report-01.mp4`
- Source config: `/Users/ohong/dev/board-meeting/teaser-video/margin-call-pilot-20260904/shots/h3-report-01.json`
- Source model: MiniMax H3 Max `minimax/h3-max/reference-to-video`
- Selected interval: **00:00.000–00:05.000** from the 6.592-second source. The cut ends before the source review's low-confidence extra phrase, which begins near 00:05.060.
- Source ASR: required Marc line ends at about **00:04.460**. The prepared clip contains no later source audio.
- Identity check: manual 1 fps review across the full five seconds, compared with the user-supplied `/Users/ohong/dev/board-meeting/teaser-video/headshots/marc.jpeg` and the seated keyframe `/Users/ohong/dev/board-meeting/teaser-video/margin-call-pilot-20260904/frames/marc-closeup.png`. Bald head, facial proportions, charcoal suit, pale blue shirt and blue tie remain stable. No cut or visible face morph was found.
- Frame contact sheet: `frame-check/marc-1fps.png`

Both prepared videos are H.264, 1344x768, 24 fps, yuv420p, with AAC stereo audio at 48 kHz. They are 8.000 seconds / 2.2 MB and 5.000 seconds / 1.6 MB, respectively. Both decode cleanly and remain below the Kling video-element limits.

## Public audio references for create-voice

These are copied from the earlier pilot. They are public podcast excerpts used for the authorized creative pilot. They do not imply endorsement or participation by either person. Attribution confirms source-page speaker labels, chapter timing, and matching transcript text; it does not claim biometric speaker verification.

### Doug Leone

- File: `doug-leone-reference-10s.mp3`
- Source page: [David Senra episode: Doug Leone on Sequoia, Fear, Great Founders & Starting Over at 69](https://www.davidsenra.com/episode/doug-leone)
- Public audio enclosure: `https://traffic.megaphone.fm/SCIM5576191063.mp3`
- Source interval: approximately **00:22:15–00:22:25**, inside the `Doug's Three Investment Heuristics` chapter beginning at 00:22:13.
- Local check: continuous Doug speech; no host segment in the ten-second file.

### Marc Andreessen

- File: `marc-andreessen-reference-8s6.mp3`
- Source page: [David Senra episode: Marc Andreessen, co-founder of a16z & Netscape](https://www.davidsenra.com/episode/marc-andreessen)
- Public audio enclosure: `https://traffic.megaphone.fm/SCIM6305522807.mp3`
- Source interval: approximately **01:37:12–01:37:20.6**, inside the `Engineer First Truth` chapter.
- Local check: this existing 8.6-second trim ends before the host/question tail found in the earlier ten-second extraction near 01:37:21.4–01:37:22.0.

## Integrity hashes

- `doug-leone-h3-closing-element-8s.mp4`: `74d8bb313fde1a03d0db884843ee01839537eb0f0c2c62b6b6f106ddd0d5774d`
- `marc-andreessen-h3-report-element-5s.mp4`: `a3d291c075398fb6f08ce66a9e3c9920b1ad140d93218277cf567d795ff1962f`
- `doug-leone-reference-10s.mp3`: `cfccd4aa6ccb7a868a605052bee07e32823a80ed532564253a397efe0f9bdb18`
- `marc-andreessen-reference-8s6.mp3`: `16678ef86e2aeb44897cb57dd7cb8ed4b4e9f58c01e875f59f2498420b2b1b2c`
