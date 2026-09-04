# Decisions

## 2026-09-04 — Restrict boardroom agents to supplied context and declared delegation

**Status:** accepted
**Decision maker:** Codex, independently within the authorized public boardroom runtime hardening.

Each of the 38 agent roots explicitly disables `bash`, `read_file`, `write_file`, `web_fetch`, `web_search`, `todo`, `ask_question`, and `load_skill`. The root retains its existing root-copy `agent` disable. Only Eve's task lifecycle helpers and the 37 declared persona/secretary delegates remain; specialists answer from their packaged instructions and the supplied meeting context.

We compared duplicating `disableTool()` definitions in every slot with re-exporting one shared removal sentinel. Both satisfy Eve's filesystem discovery and the rule that declared children do not inherit root tools. Re-exports preserve those explicit per-agent slots while centralizing the meaning of the restriction in `agent/lib/disabled-tool.ts`. Eve 0.51 discovery and build accept this pattern. Source-contract tests cover all 38 roots, and compiled-manifest inspection confirms each contains exactly `task_cancel` and `task_update`, with no shell, file, or network tools. These helpers remain available according to Eve's session-specific orchestration rules.

## 2026-09-04 - Call OpenAI directly from every Eve boardroom agent

**Status:** accepted
**Decision maker:** Oscar requested a new OpenAI key and Luna for every agent; Codex independently chose the channel and delegation implementation within that scope.

The root dispatcher and all 37 declared subagents use `defineAgent({ model: openai("gpt-5.6-luna"), reasoning: "low" })`. The existing `@ai-sdk/openai` dependency resolves `OPENAI_API_KEY` at runtime. The secretary follows the same model policy, while persona descriptions and researched instructions remain intact.

We compared a direct provider key with the previous AI Gateway model strings authenticated through Vercel OIDC. Gateway/OIDC reduces provider-secret management and integrates with Vercel billing, but would not use the newly requested OpenAI key. Direct provider objects honor the user's explicit credential path and avoid Gateway routing for model generation; they require `OPENAI_API_KEY` on the Eve deployment. OIDC remains an independent inbound channel authenticator for trusted Vercel runtime callers.

The Sites server calls the standard Eve channel using HTTP Basic username `boardroom-sites` and `BOARDROOM_EVE_PASSWORD`. Basic verification reads the password on each request, rejects missing/empty/whitespace-only configuration, and refuses failed Basic attempts before any fallback. OIDC follows it, then Eve's development-only authenticator. The shared service credential must stay server-side; it does not provide end-user or per-session ownership isolation. The health endpoint remains public by Eve design.

For boardroom orchestration, we compared answering directly in the root with dispatching to the existing researched persona packages. Direct answering would save one orchestration model call, but bypass the selected specialist's instructions. The root instead delegates each `boardroom.v1` operation to exactly the requested declared persona or the secretary and waits for its result. Root-copy delegation is disabled. The HTTP client takes the typed payload from Eve's correlated child lifecycle and requires exactly one expected delegation; the root emits only an inert completion marker. This avoids asking a second model step to copy already validated JSON, which produced an `OUTPUT_SCHEMA_NOT_FULFILLED` failure in the first production smoke test.

Eve 0.51 production evidence showed that `subagent.completed` and `action.result` initially carry admission receipts, followed by an early `session.waiting` while the child still works. We compared treating that first parking event as completion with correlating the requested call ID to the exact working task ID and expected child. The latter preserves the actual asynchronous lifecycle: only an anchored task-completion notification containing valid JSON, followed by a later `session.waiting`, releases the answer. Inline tool/subagent result envelopes remain supported, and correlated framework progress updates do not release an answer. Unknown or mismatched tasks, failed/cancelled outcomes, duplicate lifecycles, malformed output, and EOF before final parking fail closed. A replay of the captured production NDJSON returned the child's 657-character answer; 42 executable parser cases cover these boundaries. This replay validates the parser against observed production events, but a fresh deployed request remains necessary to verify the complete current system.

The installed Eve 0.51.0 documentation and package require Node 24 or newer. The project engine now declares that minimum. The independently packaged `site/` app and generated `.eve`/`.output` trees are excluded from the root TypeScript project. We compared duplicating the Site's aliases and dependencies into the root with enforcing the existing project boundary. Duplication would make the root build understand an application it never bundles; exclusion keeps each deployable validated by its own successful build. Final local verification covered all 221 tests, targeted lint for changed root files, scoped Site lint, root and Site typechecking, 37-subagent discovery with no diagnostics, and successful Next, Sites, and Eve builds.

The Vercel source upload follows the same boundary: it includes root runtime source and the complete `agent/` tree, while excluding the independently deployed Site, local build products, tests, design references, and media-generation artifacts. This avoids coupling backend releases to large unrelated assets without changing either application's runtime behavior.

## 2026-09-04 — Use the fal queue HTTP API for local video generation

**Status:** accepted
**Decision maker:** Codex, independently within the requested local fal.ai setup

The local image-to-video command calls the documented fal queue HTTP endpoints with Bun's built-in fetch and filesystem APIs. It submits once, records the request ID and returned queue URLs, polls for up to 240 seconds, and supports later retrieval by request ID. Authenticated requests are restricted to `https://queue.fal.run` with redirects disabled; the generated media download carries no API key.

We considered adding `@fal-ai/client`. Its subscription helper would reduce protocol code, but it would add a dependency and hide the submit/persist/resume boundary that prevents accidental duplicate paid generations. Direct HTTP keeps that boundary visible and leaves the application runtime unchanged. The tradeoff is maintaining a small amount of queue handling against fal's published OpenAPI contract.

## 2026-09-04 — Let Astra direct each motion film from the product and references

**Status:** accepted
**Decision maker:** Oscar specified the creative role, reference quality bar, default 10/20/30-second films, and paid-resource approval; Codex chose the packaging and implementation workflow independently.

The global `motion-video` skill uses product research, two candidate treatments, designed style frames/storyboards, editable animation, sound, and inspection. It follows the supplied formula's Dream outcome → Solution → Demo → Outro structure while giving Astra responsibility for the concept and final selection. Remotion is the preferred available compositor, with other tools chosen for specific shots; the skill does not install or assume native After Effects.

We considered a fixed Remotion starter with reusable visual layouts. It would make the first render easier but encourage repeated compositions across unrelated products. A directing workflow with technical helpers preserves creative freedom and requires actual proof, temporal review, and revisions. Each duration gets its own edit rather than a sped-up or truncated long cut.

The skill bundles all 12 supplied reference films and a timestamped atlas, using relative paths so other product repositories can use them. Keeping only links to this checkout would be smaller but fragile. Originals remain unchanged and reference assets are study material, not cleared footage for new films. Reference study used full-timeline frame sampling, denser transition sequences, and local transcription; direct continuous playback and listening were unavailable and are not claimed.

Free sound effects may come from sources such as Pixabay with asset-specific source/license records. Any new API or paid resource needs a concrete, currently priced proposal, a reasonable cap, and user approval tied to a material improvement in the output. Ordinary local preparation proceeds without a purchase checkpoint.

## 2026-09-04 — Keep dependencies out of version control at every depth

**Status:** accepted
**Decision maker:** Codex, independently within the requested Git push repair

All `node_modules/` directories are ignored, including those inside export and media subprojects. Package manifests and lockfiles remain versioned so dependencies are reproducible without committing generated packages, browser binaries, or build caches.

We considered removing only the two files above GitHub's 100 MB limit. That would make the immediate push pass, but it would leave thousands of generated dependency files in the repository and allow the same failure to recur as caches change. Ignoring dependency directories by path keeps intentional media assets versioned while excluding the generated source of the oversized blobs.

## 2026-09-03 — Keep persona behavior beside each Eve subagent

**Status:** accepted
**Decision maker:** Codex, independently within the requested persona initialization

Each of the 36 selectable advisers keeps its stable behavior-critical identity in `agent/subagents/<slug>/instructions.md`. Full provenance, contradictions, and coverage limits live in `research.md`; comparative cases and verification boundaries live in `evaluation.md`.

We considered loading transcript-heavy research into every turn. That would make provenance immediately visible but would increase prompt cost and encourage quotation mimicry. Tight always-on instructions plus separate ledgers preserve the person's reasoning, voice, boundaries, and boardroom conduct while keeping source material available for maintainers.

The official David Senra interview transcript is the canonical source. Supporting primary and long-form sources sharpen current context and contradictions. The Travis Kalanick package uses the auto-generated transcript from the public YouTube interview linked by Senra because the official episode page exposes the video but not populated transcript text; the ledger records that lower-confidence provenance.

This persona-package change does not migrate the existing direct-AI-SDK meeting runtime away from `lib/personas.ts`. The separately developed Eve-routing branch demonstrates that broader migration, but importing its runtime, security, streaming, and session changes is deferred rather than folded into this bounded persona task.

## 2026-09-03 — Keep the Sites proof of concept isolated

Decision made independently from the user's request to avoid depending on Next.js for this prototype. The new `site/` project uses the default Sites stack and leaves the existing application available as a reference implementation. Detailed product and runtime decisions are recorded in `site/DECISIONS.md`.
