# Changelog

## 2026-09-04

- Replaced deterministic board statements, direct replies, synthesis, closing views, and the executive readout with live calls to the selected Eve persona or secretary.
- Added a server-only Sites proxy with strict request limits, member allowlisting, structured outputs, a two-minute turn deadline, and a protected Eve service credential that never reaches the browser.
- Added best-effort cancellation and terminal reset for each short-lived Eve session so abandoned browser requests do not leave durable agent work behind.
- Kept independent openings parallel, made live turn and readout progress visible in the room, and removed the preview action that fabricated personal-agent context.
- Updated the share, download, and WebMCP readout paths to use the actual meeting result.

## 2026-09-03

- Built a complete interactive Boardroom proof of concept in the default Sites stack.
- Added a four-step journey: select 3–6 directors, brief the board, hold a synchronous discussion, and review/share/download the readout.
- Added 12 monochrome guest portraits and biographies sourced from David Senra's guest directory for prototype use.
- Added six imperative WebMCP tools backed by the same meeting state as the visible interface.
- Added an explicit in-product distinction between the deterministic prototype and the intended Vercel Eve / GPT-5.6 Luna runtime.
- Reworked the experience around a skeuomorphic brass-edged boardroom table, fixed 3–6 seat layouts, a human chair, and a blue WebMCP guest chair.
- Replaced the generic progress rail with a live seating plan and nameplates that update as the board changes.
- Added a paper agenda folio, auto-following meeting minutes, a right-side WebMCP guest pass, and an expanded executive readout covering options and assumptions.
- Verified desktop and phone layouts, all six WebMCP tools, guarded preconditions, the visible guest contribution flow, and final readout retrieval.
