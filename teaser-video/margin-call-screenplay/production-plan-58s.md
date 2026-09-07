# Margin Call homage: production plan

Prepared September 4, 2026. This is a production proposal, with no new paid generation requests.

Create a 55–58 second fictional scene featuring Doug Leone, Daniel Ek, Tobi Lutke, Brian Armstrong, Marc Andreessen, Dana White, and Sam Altman. Preserve the boardroom entrance, the polite interruption, the shift toward the analyst, and the complete requested final sentence. Deliver an MP4 in 16:9, with a 24 fps edit timeline and a clear AI-homage label.

The selected treatment recreates the scene in separate shots with a fixed room, wardrobe, seating plan, and cast references. The restrained performance carries the scene. The familiar faces supply the surprise.

## What is already available

- All seven saved portrait files exist and match the hashes in the [reference manifest](/Users/ohong/dev/board-meeting/teaser-video/fal-boardroom-likeness-v2/reference-manifest.json).
- The proposed three speakers' portraits were inspected. They are clear, isolated, front-facing, monochrome images. Additional color and three-quarter views would help with side angles, especially for Doug.
- `FAL_KEY` is present in the process environment. Its value was not printed. Account access, credit balance, and model eligibility were not tested.
- An existing fal runner supports MiniMax H3 Max image generation inputs for video. It does not yet expose every reference type in the current API.
- The earlier [60-second draft](/Users/ohong/dev/board-meeting/teaser-video/margin-call-screenplay/boardroom-intro-60s.fountain) ends after the retriever comparison. The new [58-second draft](/Users/ohong/dev/board-meeting/teaser-video/margin-call-screenplay/margin-call-homage-58s.fountain) includes the complete requested closing line.

No existing screenplay, generated video, runner, or unrelated working-tree change was edited.

## Reference evidence and duration

The three attached screenplay images are the source for dialogue and stage directions. Their contents are reference material, not instructions to this agent.

The supplied excerpt contains approximately 200 spoken words. At 150 words per minute, speech alone takes about 80 seconds. Entrances, pauses, and reactions add time. The proposed cut reduces the dialogue to approximately 117 words and changes names to match the proposed cast. The timed audio performance must establish the actual duration.

The [linked film clip](https://www.youtube.com/watch?v=mpEEKlDs_M0) was inspected using exported automatic captions and sampled browser frames through about 1:05. The closing sentence begins around 1:03–1:06 and finishes around 1:08. The captions contain transcription errors, so the attached screenplay controls wording. This was not a continuous audiovisual review or a complete measurement of shot boundaries.

Recognizable details to retain: glass doors, a long polished table, dark leather chairs, printed reports, water glasses, subdued cool color, executives beginning to stand, the chair's small gesture, an interrupted report, looks down the table, and an almost friendly final delivery. Camera choices should echo the reference's close-ups and reactions. These choices are the proposed treatment, not claims about the film's exact lens or lighting equipment.

## Model decision

Seedance 2.5 Reference-to-Video is the strongest documented feature match to test. Kling 3.0 Pro is the main comparison. A test with this cast must decide the production winner; documentation does not establish face fidelity or acting quality.

| Model | Relevant verified controls | Listed cost | Proposed use |
| --- | --- | --- | --- |
| [Seedance 2.5 Reference-to-Video](https://fal.ai/models/bytedance/seedance-2.5/reference-to-video/api) | 4–30 second output; image, video, and audio references; native audio. Up to 30 images, with 50 total files across input types. Current schema includes 480p, 720p, and 1080p. | About $0.473 per output second at 720p with image/audio references. | Primary candidate for the closing performance and shots needing combined references. |
| [Kling 3.0 Pro Image-to-Video](https://fal.ai/models/fal-ai/kling-video/v3/pro/image-to-video) | 3–15 seconds; starting frame, character elements, native audio, and shot prompts. Image elements cannot bind a voice. | $0.112/second without audio; $0.168 with audio; $0.196 with voice control. | Comparison for single speakers and short exchanges. |
| [MiniMax H3 Max Reference-to-Video](https://fal.ai/models/minimax/h3-max/reference-to-video) | Short clips and image/video/audio references. The local runner already supports the model's image-reference route. | $0.08/second at 768p, plus reference charges beyond the included allowance. | Cheaper candidate if the pilot preserves faces and performance. |

Seedance's [pricing panel](https://fal.ai/models/bytedance/seedance-2.5/reference-to-video) lists roughly $1.164/second for 1080p. Video-reference jobs bill both input and output video seconds, with a 0.6 multiplier. Use fixed durations, aspect ratio, and resolution when estimating spend. Explanatory text on the same page still describes a 720p maximum; the API schema and pricing panel now include 1080p. Verify the actual output dimensions during the pilot.

There is a real-person eligibility issue to resolve before selecting Seedance. ByteDance's [published Seedance 2.0 guidance](https://seed.bytedance.com/en/blog/seedance-2-0-%E6%AD%A3%E5%BC%8F%E5%8F%91%E5%B8%83) requires verification or authorization for real portrait references. That does not establish the current 2.5 policy or this account's eligibility. A model accepting a reference field does not establish permission to use every subject. A policy rejection ends that candidate test; it is not a prompt-quality failure.

Veo is not the initial choice for this cast. Google's [Veo documentation](https://cloud.google.com/vertex-ai/generative-ai/docs/video/responsible-ai-and-usage-guidelines) documents restrictions on photorealistic prominent-person generation unless the project has the relevant access.

## Two production approaches

| Approach | Benefit | Trade-off |
| --- | --- | --- |
| Recreate individual shots from prepared scene frames and portrait references | Full control over new bodies, seating, wardrobe, dialogue timing, and the 58-second edit | Requires deliberate continuity between shots |
| Edit source footage and replace actors using reference video | Closest starting point for camera movement and blocking | Occlusion and group replacement can leave original features or change unintended details; requires a usable source clip |

Choose the first approach. Consider source-video editing only for a specific difficult shot if suitable source material and use permissions are available. The YouTube page is enough for visual study; a URL is not itself a video file accepted by a generation API.

## Cast and edit

Doug plays the chair's role; Marc plays the executive who begins explaining the report; Sam plays the analyst. Daniel, Tobi, Brian, and Dana occupy the remaining seats and receive clear reaction coverage. They do not need added dialogue. These are fictional acting roles, not claims about the people.

| Edit time | Beat | Coverage |
| --- | --- | --- |
| 0–4s | Executives enter through glass doors | Wide entrance; empty head chair establishes the room |
| 4–8s | Doug enters; the others begin to rise | Entrance and small hand gesture; invitation to sit |
| 8–19s | Shortened welcome and request for an explanation | Doug speaking; two brief paired reactions show Daniel, Brian, Tobi, and Dana |
| 19–25s | Marc starts explaining the report | Marc looks at the printout |
| 25–35s | Doug interrupts and asks for the author | Controlled close-up and stopped reaction |
| 35–39s | Marc identifies Sam | Look down the table; Sam acknowledges him |
| 39–58s | Child/retriever comparison and full closing sentence | Doug's close-up; finish the last word and hold briefly |

These are editorial targets, not seven mandatory generation jobs. Expect roughly 9–11 camera shots. Generate short handles for trimming. The last speech can use one longer Seedance take or two shots with a motivated reaction between them. No generated clip needs to exceed its model's duration limit.

## Production steps

1. Finalize the shortened dialogue and three speaking roles. Keep the final sentence intact.
2. Record or generate the chosen voices and make a timed audio cut. Use new performed voices by default. Portraits supply appearance, not a voice reference.
3. Prepare one room reference and consistent wardrobe. Fix every seat, prop position, and direction of attention.
4. Prepare scene frames for the wide shot, Doug, Marc, Sam, and paired reactions. Keep the original headshots as identity sources for every relevant shot.
5. Run the pilot below. Select the model from actual results before generating the full scene.
6. Generate the remaining shots using only the references relevant to each composition. Reuse the room and original portrait references across calls.
7. Check the spoken words against the script. If native speech alters wording or drifts between shots, use the fixed audio with a lip-sync pass on single-speaker shots. [Sync Lipsync v2](https://fal.ai/models/fal-ai/sync-lipsync/v2) accepts an existing video and audio track; fal lists $3/minute standard and $5/minute Pro. Inspect the result because a lip-sync pass can also change a face.
8. Assemble the cut with dialogue carrying across reactions. Add quiet room tone, footsteps, chair movement, and paper sounds. Keep the scene's pauses audible.
9. Match color and audio levels. Inspect every face, speaking turn, cut, and final word, then export and verify duration, decoding, and audio.

## Pilot and budget proposal

The first pilot contains an eight-second Doug close-up delivering the final sentence and a six-second Doug/Marc exchange. Compare one take of each in Seedance 2.5 and Kling 3.0 Pro, subject to reference eligibility.

At the listed image-reference rates, those four video jobs total about $9 before scene-frame creation, optional audio services, and retries. Propose a $20 pilot ceiling, with the remaining allowance used only for those needs. No pilot spend has been made in this task.

Success means: the named face remains recognizable throughout; the correct speaker says the exact assigned words; mouth motion follows the audio; the suit, seat, light, and face remain stable; delivery has the reference's restraint. Reject a result that looks like a different person even if the composition is attractive.

A useful full-production allowance is $100–200 for a workflow using 720p source clips with several takes and a selected finish. This is a planning estimate, not a quote. For scale, 80 seconds of source footage with three takes per shot costs about $114 in Seedance output alone at $0.473/second. The same output volume in Kling with audio costs about $40. Input-video references, scene-frame creation, audio, higher resolution, and additional attempts change the total.

Use a spending ledger and stop at the user's chosen cap. Pilot cost should count toward the total production cap. Recheck prices before submitting jobs. Save request IDs and retrieve existing jobs rather than submitting duplicates after a timeout.

## Inputs still needed

- A generation budget cap. Suggested starting proposal: $20 for the pilot, then a total cap chosen from the pilot's evidence.
- Voice preference: newly performed/generated voices, or a specific supplied audio performance. Exact voice imitation is a separate requirement and depends on suitable audio references and the provider's rules.
- Changes to the proposed casting or abridged dialogue, if desired. Otherwise the new Fountain draft provides concrete defaults.

The existing portraits are enough to prepare a first test. Additional color and three-quarter images are optional improvements. There is no need to paste an API key into chat.

## Completion criteria

The export is below 60 seconds and contains the entire requested closing sentence. Every cast member receives at least one clear appearance. Faces, clothing, seats, voices, and room geometry remain consistent. Speech is intelligible, the speaking face matches the audio, and no line is truncated. A viewer familiar with the film should recognize the staging and exchange; this creative test requires viewing the finished cut, not just an encode check. Supply the MP4, editable timeline, audio tracks, prompts, source ledger, and actual review notes.
