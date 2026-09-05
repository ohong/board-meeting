# Changelog

## 2026-09-04

- Removed shell, filesystem, web, todo, clarification, and skill-loading tools from the root Eve dispatcher and all 37 declared subagents. Discovery now retains only `task_update` and `task_cancel` helpers plus the root's 37 declared delegates; 88 focused backend tests and the Eve build passed.
- Configured the Eve dispatcher and all 37 declared subagents, including the secretary, to call GPT-5.6 Luna directly through OpenAI with low reasoning; raised the Node requirement to 24 per the installed Eve release.
- Added authenticated Sites service access to the Eve HTTP channel, a strict `boardroom.v1` delegation contract, and disabled root-copy delegation. Added 49 auth/provider/orchestration checks; the full 136-test suite, root TypeScript check, Eve discovery, and local Eve build passed. Static checks do not by themselves prove live model delegation.
- Corrected Sites parsing for Eve 0.51 background delegation: working receipts now bind the exact task to the requested child, and only its completed notification followed by session parking releases the answer. Preserved inline/native result support and correlated progress updates; 42 executable parser cases, the captured production-stream replay, Site lint/typecheck/build, and the combined 132-test focused suite passed.
- Changed Site-to-Eve fetches to Workers-compatible `redirect: 'manual'`, preserving unfollowed redirects. Regression tests cover rejected HTTP 301/302/307/308 streams; all 136 focused backend/stream/parser tests and Site typechecking passed.
- Retired the legacy unauthenticated direct-model and runtime-status routes so the Sites-to-Eve service boundary is the only supported live-agent path.
- Kept the independently built Sites app and generated Eve artifacts outside the root Next.js TypeScript project so the production Eve deployment validates only its own dependency graph.
- Excluded the independent Site, generated outputs, tests, design sources, and video assets from Eve's Vercel upload so the backend deploy contains only runtime inputs.

- Installed the global `/motion-video` skill for Astra, with 10/20/30-second production defaults, all 12 supplied reference films and a timestamped atlas, product-grounded directing/storyboarding, sound and budget guidance, and verified media inspection/export helpers.
- Added a dependency-free local fal.ai MiniMax H3 Max image-to-video command with safe key loading, dry-run validation, bounded queue polling, resumable request metadata, and non-overwriting MP4 downloads.
- Verified the fal key with one live H3 Max generation from the five supplied headshots; saved a first-person boardroom clip with an exactly 10-second, neutral monochrome final export under `teaser-video/fal-boardroom-pov/`.
- Excluded dependency directories at every project depth so generated packages and caches cannot enter version control or block GitHub pushes.

## 2026-09-03

- Replaced the 36 selectable Eve adviser stubs with versioned, transcript-grounded persona instructions, maintainer research ledgers, and transparent evaluation records.
- Added a catalog-derived persona-package contract test covering Eve discovery metadata, prompt structure, Senra provenance, boardroom behavior, and evaluation coverage.
- Added an isolated Sites proof of concept under `site/` without changing the existing application.
- Completed the Sites proof of concept with the `/design`-inspired interactive boardroom table, WebMCP guest seat, live minutes, and executive readout.
