# Boardroom product evidence — 2026-09-05

This is a read-only source survey for the motion teaser. **Source** means files in this checkout. **Live capture** means the parent’s browser capture or a public HTML fetch; it is separate from source behavior. No secrets were read, no model request was made, and no product files were changed.

## Product boundary and deployed targets

The checkout contains two generations of the product:

- The root app is the older dark walnut/brass interface. It uses initials, not portraits (`app/globals.css:3-20,48-190`, `components/LetterMark.tsx:1-25`). The root page currently redirects to `https://board-meeting.ohong2.chatgpt.site/` (`app/page.tsx:1-5`).
- `site/` is the newer light proof of concept. It uses portrait cards and a light canvas with a dark board rail (`site/app/globals.css:51-110`). Its change log calls the journey “select 3–6 directors, brief board, synchronous discussion, review/share/download readout” (`site/CHANGELOG.md:6-20`).
- `boardmeet.ing` is the public CTA in the teaser source (`teaser-video/motion-video/boardroom-20s-2026-09-05/brief.md:18`, `src/Sizzle.tsx:944-966`). The parent’s live capture reports a bright white UI, 16 advisers, and “Board Setup / Live Boardroom / Executive Memo.” That live roster does not match this checkout’s `site` roster; treat it as current live evidence, not local source behavior.

## Actual source flow

1. **Choose board.** `site/app/board-app.tsx:1080-1235` renders “Choose your board,” search, “Use demo board,” a `0 of 3–6 selected` counter, and “Brief the board.” `site/app/board-app.tsx:460-474` caps selection at six. The source `site/lib/board-data.ts:18-149` has 12 members.
2. **Brief board.** `site/app/board-app.tsx:1237-1350` collects one decision question (500 characters) and context (3,000 characters). “Load sample decision” fills the old free-tier example. “Start the meeting” begins the room.
3. **Run meeting.** `site/app/board-app.tsx:489-615` sends parallel opening-position requests, then cycles board turns after the openings are recorded. `site/app/room-meeting.tsx:111-287` shows the table, minutes, chair composer, agent seat, and “End meeting.” The WebMCP guest must join before contributing, addressing a member, or requesting synthesis (`site/lib/webmcp.ts:97-197`).
4. **Readout.** `site/app/board-app.tsx:617-681,1353-1533` requests closing views and then a readout. The visible sections are recommendation, board agreement, tensions, options, assumptions, open questions, next 30 days, and closing views. Share and Markdown download are local UI actions (`site/app/board-app.tsx:706-756`).

The six WebMCP actions are `inspect_board_meeting`, `join_board_meeting`, `contribute_to_board_meeting`, `address_board_member`, `request_board_synthesis`, and `get_board_meeting_readout` (`site/lib/webmcp.ts:97-197`). Readout retrieval is gated until the human chair ends the meeting.

## Members and portrait assets

The root catalog is frozen on 2026-09-03 and contains 36 selectable entries (`lib/catalog.ts:3-63`). All 36 resolve to a persona package in `lib/personas.ts:17-124`, but the root UI only displays initials. The newer `site` source exposes these 12 members and local browser paths:

| Member | Source image URL | Local file |
| --- | --- | --- |
| Daniel Ek | `/guests/daniel-ek.webp` | `site/public/guests/daniel-ek.webp` |
| David Heinemeier Hansson | `/guests/david-heinemeier-hansson.webp` | `site/public/guests/david-heinemeier-hansson.webp` |
| Lulu Cheng Meservey | `/guests/lulu-cheng-meservey.webp` | `site/public/guests/lulu-cheng-meservey.webp` |
| Sam Altman | `/guests/sam-altman.webp` | `site/public/guests/sam-altman.webp` |
| Michael Ovitz | `/guests/michael-ovitz.webp` | `site/public/guests/michael-ovitz.webp` |
| Micky Malka | `/guests/micky-malka.webp` | `site/public/guests/micky-malka.webp` |
| Jonathan Ross | `/guests/jonathan-ross.webp` | `site/public/guests/jonathan-ross.webp` |
| Scott Wu | `/guests/scott-wu.webp` | `site/public/guests/scott-wu.webp` |
| Steve Stoute | `/guests/steve-stoute.webp` | `site/public/guests/steve-stoute.webp` |
| Ed Catmull | `/guests/ed-catmull.webp` | `site/public/guests/ed-catmull.webp` |
| Rick Rubin | `/guests/rick-rubin.webp` | `site/public/guests/rick-rubin.webp` |
| Marc Andreessen | `/guests/marc-andreessen.webp` | `site/public/guests/marc-andreessen.webp` |

These image fields and linked Senra sources are in `site/lib/board-data.ts:18-139`. The motion checkout also has reusable local headshots at `teaser-video/headshots/`, including `doug.jpeg`, `dhh.jpeg`, `lulu.jpeg`, `daniel.jpeg`, `sam.jpeg`, `rick.jpeg`, `marc.jpeg`, `scott.jpeg`, `tobi.jpeg`, `brian.jpeg`, and `dana.jpeg`.

**Live capture evidence supplied by the parent:** the public board currently exposes 16 adviser portraits under `/portraits/`: `doug-leone.webp`, `sam-altman.webp`, `travis-kalanick.webp`, `lulu-cheng-meservey.webp`, `david-heinemeier-hansson.webp`, `eric-glyman.webp`, `ed-catmull.webp`, `rick-rubin.webp`, `evan-spiegel.webp`, `tony-xu.webp`, `marc-andreessen.webp`, `brian-armstrong.webp`, `tobi-lutke.webp`, `james-dyson.webp`, `michael-dell.webp`, and `daniel-ek.webp`. The three requested direct source URLs are:

- `https://boardmeet.ing/portraits/doug-leone.webp`
- `https://boardmeet.ing/portraits/lulu-cheng-meservey.webp`
- `https://boardmeet.ing/portraits/david-heinemeier-hansson.webp`

The live HTML uses Next image optimization (`/_next/image?url=%2Fportraits%2F...`). The local `site` source has 12 members and no Doug Leone entry. Do not infer the live count from local source.

## Fonts and visual treatment

- Root app: `Playfair_Display`, `Instrument_Sans`, and `Newsreader` from `app/layout.tsx:1-39`; dark walnut/brass/cream styles in `app/globals.css:3-20,48-190`.
- Local `site`: `Geist` and `Geist Mono` from `site/app/layout.tsx:1-33`; body uses Geist and `.font-serif` falls back to Iowan Old Style, Baskerville, and Times (`site/app/globals.css:7-12,51-94`).
- Parent’s live HTML identifies **Inter** as the loaded display/body font. Its stylesheet is `https://boardmeet.ing/_next/static/chunks/16-y1y_ytpixn.css`; the Latin WOFF2 source is `/ _next/static/media/83afe278b6a6bb3c-s.p.2bn3s6zvc0dyp.woff2` without the space after the first slash: `https://boardmeet.ing/_next/static/media/83afe278b6a6bb3c-s.p.2bn3s6zvc0dyp.woff2`. The parent should download it if the compositor needs an exact live match.
- The motion reconstruction is Remotion, not a Python/Pillow compositor. Run commands and output paths are documented in `teaser-video/motion-video/boardroom-20s-2026-09-05/render.md:5-38`. Its editable source uses Arial/Helvetica and crops `public/images/01-choose-your-board.png` (`src/Sizzle.tsx:30-63,971-1030`).

## Safe sample dialogue and API spend

**Safe path: yes, with the root deterministic mock.** `README.md:18-22` says the app runs a deterministic mock without `OPENAI_API_KEY`. `lib/session.ts:73-102,271-329` drives selection, brief, openings, and discussion. `lib/runtime/mock.ts:40-57,116-170` contains deterministic board turns, direct answers, synthesis, and readout.

I ran a local mock session with Daniel Ek, David Heinemeier Hansson, Lulu Cheng Meservey, and a Codex guest. It used no API key and no network request. The resulting readout contained:

- Daniel: “I would not execute this as a binary kill.”
- DHH: “A leaky funnel is not a strategy. Charge.”
- Lulu: “The move is not the price; it is the sentence people repeat.”
- Synthesis: “Agreement: the current free tier is operationally expensive.”
- Recommendation: eliminate free now, narrow free around sharing, or grandfather existing workspaces and trial new ones.

This mock is safe for geometry, timing, and sample transcript capture. It is an old fictional free-tier decision, so it does not provide dialogue for the new `$3M ARR / signups down 40% / legal audit trail and private documents` scenario. The `site` UI accepts arbitrary question and context, but its runtime always POSTs to `/api/board-turn` (`site/lib/board-runtime.ts:1-75`). That route returns “The live board is not configured yet” when `EVE_BACKEND_URL` or `BOARDROOM_EVE_PASSWORD` is absent (`site/app/api/board-turn/route.ts:182-196,278-330`). Starting a real `site` meeting can therefore spend metered budget; use the root mock or static motion copy for this teaser.

The current product has no legal-specific workflow, document upload, audit trail, saved history, or live research mode in the source specs (`docs/mvp-specs.md:129-180`). The legal-versus-pivot question must enter as the brief’s question and context. That is a teaser direction decision, not a source behavior claim.
