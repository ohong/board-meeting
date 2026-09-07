# Asset and source ledger

Created and retrieved on 2026-09-05. Production files use local assets; renders make no model or asset-download calls.

## Picture, product, and type

| Asset | Source | Local file | Treatment and use |
|---|---|---|---|
| Doug Leone portrait | https://boardmeet.ing/portraits/doug-leone.webp | public/portraits/doug-leone.webp | Existing portrait from the user's deployed product. Unchanged file; circle crop and grayscale in composition. Identifies an AI adviser in selection and debate. |
| Lulu Cheng Meservey portrait | https://boardmeet.ing/portraits/lulu-cheng-meservey.webp | public/portraits/lulu-cheng-meservey.webp | Existing product portrait; circle crop and grayscale. AI adviser, not actual participation. |
| David Heinemeier Hansson portrait | https://boardmeet.ing/portraits/david-heinemeier-hansson.webp | public/portraits/david-heinemeier-hansson.webp | Existing product portrait; circle crop and grayscale. AI adviser, not an actual statement by DHH. |
| Inter variable Latin font | Deployed CSS: https://boardmeet.ing/_next/static/chunks/16-y1y_ytpixn.css; font: https://boardmeet.ing/_next/static/media/83afe278b6a6bb3c-s.p.2bn3s6zvc0dyp.woff2 | public/fonts/inter-latin.woff2 | Typeface identified in the current app. Used for all editable type. Inter Project Authors; SIL Open Font License 1.1. License retained in public/fonts/OFL.txt from https://raw.githubusercontent.com/rsms/inter/master/LICENSE.txt. |
| Boardroom wordmark and table motif | Existing product name; original vector composition in src/design.tsx | Editable source | The small table motif is an original film graphic, not a claim that the deployed app already uses this icon. |
| Product controls and memo grammar | Live Chrome inspection of https://boardmeet.ing and completed sample room https://boardmeet.ing/m/ajdevmvba9r7 | captures/brief.png; board-selection.png; executive-memo-layout.png; board-selection-ax.txt | Observation evidence. Final film retypesets and simplifies UI for legibility. The unrelated completed room is used only to verify memo layout. |
| Scenario, sample questions, and recommendation | User-selected fictional scenario; original editorial demonstration copy | src/ and brief.md | Example labels remain visible. Numbers describe the fictional startup and proposed test. No actual startup outcome, benchmark, testimonial, or generated-live-session claim. |

Portrait reuse follows the user's request to make a film for this product using its existing assets. No new portrait license was purchased. The source files are kept as retrieved; their existing product provenance is preserved. The film does not show actual people speaking or endorsing the app.

SHA-256:

```text
feb9a4f2f96db41b8f239833316f2ad1b33658dd596417cf22e73ab89f4d780c  david-heinemeier-hansson.webp
2535c6acd7572e7fbebfc1efa585cb460aaf640efc03cbf03f5d943933c8c230  doug-leone.webp
94bbcd877859e141e7280df15b9324061a1434507d3fae876016ad28c3b704bf  lulu-cheng-meservey.webp
c940764593d0fe5d596be327ca7558855e018039fb78509aa21921fd3644c3e4  inter-latin.woff2
```

## Reconstruction and timing

Observed live: selection of three advisers, briefing input, enabled Start Board Meeting control, and a completed Executive Memo with recommendation and next steps. Captures were made in Chrome at a 1144x758 visible viewport. Final compositions are independently built at 1920x1080.

Reconstructed: the enlarged brief, rail of advisers, turn highlights, text excerpts, and memo. Secondary navigation and long text are omitted. The live meeting response time is not measured or depicted; the edit compresses waiting. No live generation was run for this scenario. All example dialogue and the proposed legal-demand test are authored for the film.

## Music and effects

Room for a decision is original instrumental synthesis created for this project. See audio-source/README.md for the full ledger, instrument source, musical choices, cues, and reproduction commands. The 10-, 20-, and 30-second mixes have independent phrases and endings. No reference audio, third-party samples, paid asset, or external music-generation service is used.

## References — study only

The user's primary file is ../../reference-videos/reference-22s.mp4. The project preserves overview and dense transition sheets in reference-study/. These were reused from the prior boardroom-20s-2026-09-05 study and inspected in this task. Original capture timestamps are retained in 22s-coverage.json. Original reference footage, artwork, soundtrack, and branding are excluded from public/ and the final exports.

Supporting reference studies were read from /Users/ohong/.codex/skills/motion-video/references: Motion Agent, Use This Formula, Use Storyboard, Quick Teaser, and Apple-style. They inform direction and do not supply production media.

## Dependencies

Remotion 4.0.520, React 19.2.0, TypeScript 5.9.3, local ffmpeg/ffprobe, Python 3.14, NumPy 2.5.2, Pillow 12.3.0. The video project has its own package manifest and lockfile. Installed packages, browser cache, and .venv remain ignored by Git. No product package graph was changed.
