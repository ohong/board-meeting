# Decisions

## 2026-09-04 — Put Eve behind a server-to-server Sites proxy

Decision made independently within the user's request to make every board member live through Vercel Eve and GPT-5.6 Luna.

Two runtime approaches were considered:

1. Call OpenAI directly from the Sites Worker. This is the shortest path to generated text, but it bypasses the researched Eve persona agents and would not meet the requested runtime contract.
2. Keep the Sites-native interface and have a server-only route call a separately deployed Eve service. This adds one network boundary, but preserves the existing Site, keeps credentials out of browser code, and makes each response come from the selected declared persona or secretary.

The second approach was selected. The browser sends bounded meeting context only to its same-origin Site route. That route allowlists capabilities and member IDs, applies a best-effort per-client rate limit, authenticates to the Eve service with a server-only credential, and rejects dispatcher failures instead of displaying them as advice. It accepts the selected child's structured `action.result` only after verifying that Eve requested and completed exactly one expected persona or secretary delegation. This preserves the already validated child result instead of asking the parent model to reproduce it. Every request starts a fresh Eve session; the active page remains the only owner of meeting state. The proxy terminally resets completed sessions and attempts cancellation before reset on timeout, transport abort, or failure.

Direct browser-to-Eve calls were also rejected because they would expose a reusable service credential and make an eventual public proof of concept an unmetered model endpoint. Sites access control remains the outer audience boundary; the proxy limits are defense in depth, not production-grade billing or identity isolation.

## 2026-09-03 — Use an isolated Sites-native proof of concept

Decision made independently from the user's explicit request to use the default Sites stack.

Two approaches were considered:

1. Adapt the existing Next.js application. This retained more server-side agent scaffolding, but contradicted the requested proof-of-concept scope and made hosting through Sites less direct.
2. Build an isolated Vinext/Vite Sites application. This gives the shortest path to a polished, shareable interaction and clean WebMCP surface, at the cost of keeping agent responses deterministic in this version.

The second approach was selected. The existing application remains untouched.

## 2026-09-03 — Keep one meeting state for humans and WebMCP agents

Decision made independently to preserve the product invariant in the specification.

The six WebMCP tools call the same join, contribute, address, synthesize, inspect, and readout actions used by the visible proof-of-concept flow. A smaller alternative would have returned canned tool results without changing the page, but that would make the AI guest invisible to the human chair and violate the shared-room concept.

## 2026-09-03 — Treat Eve and GPT-5.6 Luna as the production runtime target

Decision made independently as a conservative prototype boundary.

The Sites application runs on a Cloudflare Worker-oriented stack, while Vercel Eve requires a Vercel or compatible Node runtime. This proof of concept therefore simulates board turns deterministically and labels that fact in the interface. A production build should host the durable Eve agents in a compatible service and configure every director and secretary with `openai/gpt-5.6-luna`.

## 2026-09-03 — Use Senra guest assets only for prototype evaluation

Decision made independently because the source page does not provide an explicit reuse license.

The bundled portraits and biographies are used to evaluate the concept and retain links to the source interviews. Obtain permission or replace the images before a public production launch.

## 2026-09-03 — Build the boardroom as a responsive interface, not a static scene

Decision made independently after reviewing the project's `/design` references and the user's request for a skeuomorphic table.

Two approaches were considered:

1. Use a rendered boardroom image as the stage. This would produce richer physical detail quickly, but seating, speaking state, and the WebMCP guest arrival would be frozen or require fragile overlays.
2. Construct the smoked table, brass edge, agenda folio, portraits, nameplates, and fixed 3–6 seat plans in CSS and React. This is visually quieter than an illustration, but every state remains responsive, accessible, and causally tied to the meeting.

The second approach was selected. Paper is used for preparation and readout; the room switches to near-black during the live discussion. Human activity is rust red, guest-agent activity is blue, and the central decision remains physically on the table.
