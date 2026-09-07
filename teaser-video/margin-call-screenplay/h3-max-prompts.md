# H3 Max generation prompts — 4 × 15 seconds

Model: `minimax/h3-max/image-to-video`.

The user subsequently selected H3 Max Director. The rendered take and actual Director cue deck are in [director-boardroom-v1](../director-boardroom-v1/). The four-clip instructions below remain the alternative plan for the standard queued endpoint.

Use the four standalone `clip-01.txt` through `clip-04.txt` prompt files in order. Each contains the shared visual/audio specification plus only that segment's timed action and dialogue. Do not submit the full minute as one request.

## API settings

```json
{
  "duration": 15,
  "resolution": "768P",
  "prompt_expansion_mode": "balanced",
  "enable_safety_checker": true,
  "image_url": "<starting-frame URL or image data URI>",
  "prompt": "<the complete contents of the matching clip-NN.txt>"
}
```

The documented duration range is 5–15 seconds. The image-to-video route accepts a first-frame image and optional last-frame image; it does not accept the seven portrait references as separate identity inputs. Its output aspect ratio follows the first image. Source: [fal API documentation](https://fal.ai/models/minimax/h3-max/image-to-video/api) and the saved OpenAPI schema in `reference/h3-max-openapi.json`.

## Starting frame

Create or choose a first frame with the spacious rectangular table and fixed seating specified in the script. Doug is standing just behind the far head chair; the other six are seated and beginning to rise. The viewer remains seated at the near head. Build the faces from the seven original portraits, preserving their distinguishing features. The older, cramped oval-table image has incompatible blocking and should not be used as this scene's first frame.

For clips 2–4, use the preceding accepted clip's final frame as the next `image_url`. Check each boundary against the original portraits before continuing: chaining frames helps pose continuity but can accumulate likeness drift. If a face has drifted, correct the boundary frame before using it. Keep the same table, positions, lighting and framing. No start images or new video requests were generated for this screenplay task.

## Assembly and audio

Request 15 seconds for every segment, then trim each returned media file to exactly 15 seconds before joining. The prior H3 outputs in this task ran slightly over the requested duration. Use the short speech-free boundary beats for clean joins and subtle room-tone crossfades. Cut to black after the fourth segment without adding a long outro.

The quoted English lines request native generated speech. Independent image-to-video calls can change a voice's timbre; this endpoint's schema exposes no voice-reference input. Repeating the vocal descriptions is a prompt-level continuity measure, not a guarantee. Check the assembled dialogue and lip sync; if voices vary materially, produce a consistent dialogue track and remux it during finishing. A repeated seed is not an identity or voice lock.

The word/time intervals below are directing targets. The API does not enforce phrase-level timestamps. The four-clip plan targets 60 seconds, not a verified render.

## Production choice

Four 15-second clips allow the opening sentences and pauses to stay together and require three joins. Six 10-second clips would offer more isolated retries but require five joins and increase voice/pose continuity work. Four 15-second clips are selected. A fixed seated POV preserves the user's earlier request; the film's changing shot/reverse-shot coverage is not reproduced literally.

## Shared specification

```text
Create a photorealistic fictional cinematic reenactment, using the supplied starting image as the authoritative source for faces, room geometry, wardrobe and seating. It depicts seven named people performing fictional screenplay roles, not an actual recorded meeting.

Visual continuity: neutral BLACK AND WHITE, 16:9 landscape, before dawn in a large executive boardroom with city lights behind glass. A long straight-sided rectangular polished wood table, approximately six metres long and two metres wide. Individual leather executive chairs have generous elbow room and visible gaps, approximately 1.2 metres between adjacent chair centres. Keep this spacious geometry. Thin reports, pens and water glasses are placed separately in front of each person.

The viewer is an unseen eighth participant at the near head of the table. Doug Leone occupies the far head. On the viewer's LEFT, from near to far: Daniel Ek, Dana White, Marc Andreessen. On the viewer's RIGHT, from near to far: Sam Altman, Tobi Lutke, Brian Armstrong. Exactly seven visible people; do not exchange their seats or faces. Keep their distinctive facial proportions, age, hair, beard and eyewear from the supplied image. Clothes match the portrait-derived starting image.

Camera: stationary first-person POV at seated eye height, looking down the table. Only extremely subtle natural head movement. Preserve natural perspective and the original framing. Do not cut, orbit, zoom or cross the table within this segment. The viewer's report is just visible at the bottom edge.

Performance: restrained, natural, serious. Small glances, breaths and pauses carry the tension. Listeners follow whoever is speaking; they do not all stare into the lens or gesture simultaneously. No caricature, broad smiles or melodramatic anger.

Native audio: clearly intelligible English dialogue, natural synchronized lip movement, subtle room reverberation, faint ventilation, quiet paper and leather sounds. Doug has a measured, slightly gravelly lower male register; Marc a warm, rounded middle male register; Sam a lighter, thoughtful middle male register. These are consistent invented dramatic voices. No narration, music, subtitles, logos, watermarks or invented extra dialogue. Only the designated speaker moves his lips for each line. Finish each line inside its stated interval and preserve the pauses. Dialogue is specified below in quotation marks.

Generate exactly 15 seconds. This is one continuous segment of the same meeting.
```

## Clip 1: 00–15 seconds — The room settles

```text
STARTING STATE: Doug is standing immediately behind his chair at the far head, having just reached it. The other six are seated but beginning to rise. The viewer remains seated.

0.0-2.5 seconds: Doug reaches the far head chair and lifts a small open palm as the other six begin to rise.
2.5-3.8: Doug says, "Please sit down."
3.8-7.0: The other six settle as Doug sits. Marc squares his report; Dana eases back; Daniel puts his pen down; Brian watches Doug; Tobi glances toward Sam, whose hand remains on his report. Quiet leather creaks.
7.0-14.4: Doug says, "Welcome, everyone. I must apologize for bringing you all here at such an uncommon hour." Calm, controlled delivery.
14.4-15.0: Doug takes in the room. Hold the image, with no fade or cut.

ENDING STATE: All seven seated. Doug's hands rest near his report. Daniel's pen is down. Every chair retains its original spacing.
```

## Clip 2: 15–30 seconds — Courtesy becomes pressure

```text
STARTING STATE: All seven seated, exactly matching the previous segment's final frame. Doug has both hands beside his report. The room is quiet.

0.0-6.0 seconds: Doug says, "But from what I've been told, this matter needs to be handled urgently."
6.0-6.4: Brief pause.
6.4-11.8: Doug continues, "So urgently, it probably should have been addressed weeks ago." The final phrase is pointed but the volume stays even.
11.8-12.7: Silence. Doug looks toward Marc.
12.7-14.4: Doug asks, "So. What's the problem?"
14.4-15.0: Marc prepares to answer.
During the segment, Dana watches Marc, Daniel lowers his gaze, Brian briefly presses his lips together, and Tobi and Sam remain attentive. No one else speaks. No fade or cut.

ENDING STATE: Doug faces Marc, at the far end of the viewer's left side. Marc is poised to answer but has not spoken.
```

## Clip 3: 30–45 seconds — The report

```text
STARTING STATE: All seven remain seated in their assigned places. Doug is looking toward Marc, the man in the white-collared black sweater at the far left-side seat.

0.0-0.7 seconds: Marc draws a breath and touches his first page with two fingers.
0.7-5.5: Marc says, "Mr. Leone, if you look at the first page of this printout—" His sentence ends unfinished.
5.5-6.0: Doug makes a tiny stopping gesture; Marc stops immediately.
6.0-8.2: Doug says, "Marc. In plain English."
8.2-9.4: Hold a brief uncomfortable pause. Marc withdraws his fingers. Dana looks from Marc to Doug. Daniel holds his pen motionless above his paper.
9.4-14.0: Doug says, "I'd like to hear from the person who put this together."
14.0-15.0: Marc starts to turn his gaze toward Sam, nearest the viewer on the right. No extra speech, fade or cut.

ENDING STATE: Marc is quiet with his hand beside the report. Doug prepares to address the whole room. Sam has not yet been identified.
```

## Clip 4: 45–60 seconds — The room turns

```text
STARTING STATE: All seven remain seated with the same faces, clothing, table and spacing. Marc has just been interrupted. Doug looks over the room. Sam sits nearest the viewer on the right.

0.0-2.0 seconds: Marc looks toward Sam and says, "That's Sam Altman, right here."
2.0-3.7: The others follow Marc's gaze in successive, subtle movements. Sam straightens and meets Doug's eyes at the far head.
3.7-8.0: Doug says, "Sam. Tell me what you think is going on here."
8.0-8.5: Brief pause.
8.5-14.3: Doug says, "And please speak as you might to a young child, or a golden retriever." Deliver this with the faintest dry humor, maintaining authority. No laugh.
14.3-15.0: Sam draws breath. No one quite smiles. Hold the expectant room. Sam does not speak in this minute.
End on the natural image. Do not generate a black frame; the final cut to black will be made in editing.

ENDING STATE: Sam is ready to speak. Everyone waits. The clip holds its image through15.0 seconds; the editor makes the final cut to black.
```


