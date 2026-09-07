# H3 Max Director — Mr. Leone boardroom take

Model: `minimax/h3-max/director`. Requested settings:768p,16:9,memory12. Eight sequential event-driven cues target approximately69.5generatedseconds; actual runtime will be checked after capture. Cue advancement follows each newly generated chunk, not phrase-level timing guarantees.

The source screenplay is `../margin-call-screenplay/screenplay.md`, with Marc's address corrected to “Mr. Leone”. The new opening frame was made using all seven portraits in `../headshots/` over two built-in imagegen passes.

## Shared continuity direction

Continue one photorealistic fictional boardroom reenactment. This is staged fiction with the seven named people performing screenplay roles. Preserve the exact seven faces, clothes, seats, room and spacious RECTANGULAR wood table of the opening image. Neutral BLACK AND WHITE, landscape16:9. The unseen viewer sits at the near head; stationary first-person seated eye-height view, only tiny natural head movement, no cuts, no zooms, no orbit. Doug Leone is the older man in a LIGHT open-collar shirt and wire-rim glasses at the FAR HEAD. Viewer LEFT near-to-far: Daniel Ek (beard, dark glasses, black shirt), Dana White (bald, broad face, no glasses, black polo), Marc Andreessen (broad bald head, no glasses, light collar under black sweater). Viewer RIGHT near-to-far: Sam Altman (dark tousled hair, dark crewneck), Tobi Lutke (round glasses, light overshirt), Brian Armstrong (dark glasses, black zip cardigan). Keep faces distinct and chairs comfortably spaced. The other six stay in their chairs once seated.
Native audible English dialogue with natural synchronized mouth movement; measured dramatic voices, Mr. Leone slightly gravelly lower register and Marc rounded middle register, consistent throughout the session. Quiet ventilation, leather creaks, subtle paper movement and restrained room reverberation. No music, narration, subtitles, logos or extra people. Only the designated speaker talks; listeners react naturally with eye movements, restrained gestures and breath. ALWAYS address the chairman as "Mr. Leone", NEVER "Doug" in spoken dialogue. Complete ONLY the new lines specified in this cue, exactly once, in order. Do not repeat earlier lines or invent the next cue. No spoken character names or stage directions.

## Cue 1

CUE1 — The entrance, about10seconds. Start from the supplied frame. Mr. Leone stands behind his far-head chair. The six seated participants begin slightly rising in greeting. Mr. Leone raises an open palm and says, "Please sit down." The six immediately settle. Mr. Leone pulls the chair a little aside and sits naturally at the head. Brief leather sounds. He looks over the table and says, "Welcome, everyone." Hold a composed beat. End with all seven seated, Mr. Leone ready to continue. No other speech.

## Cue 2

CUE2 — The apology, about8.5seconds. Mr. Leone remains seated at the far head. In a calm authoritative manner he says, "I must apologize for bringing you all here at such an uncommon hour." His hands come to rest beside his report. Marc squares his report, Daniel puts down his pen, Dana eases back. Brian watches the chairman; Tobi briefly glances toward Sam. Hold one brief pause after the line. No other speech.

## Cue 3

CUE3 — Urgency, about8.5seconds. Continue seamlessly, all seven seated. Mr. Leone says, "But from what I've been told, this matter needs to be handled urgently." His gaze slowly moves across the listeners. Small emphatic downward movement of his right hand on the word "urgently". Daniel lowers his eyes to the report. The others listen. Finish the sentence and hold a restrained pause. No other speech.

## Cue 4

CUE4 — The pressure, about8.5seconds. Mr. Leone continues evenly, with pointed emphasis: "So urgently, it probably should have been addressed weeks ago." Brief silence. He turns his eyes toward Marc at the FAR LEFT-side seat and asks, "So. What's the problem?" Marc prepares to answer, touching his report, but does not speak until the next cue. No other speech.

## Cue 5

CUE5 — The interruption, about8.5seconds. Marc, the broad bald man WITHOUT GLASSES wearing a BLACK SWEATER OVER A LIGHT COLLAR in the FAR LEFT-side seat, looks at the chairman, touches the report's first page with two fingers and says, "Mr. Leone, if you look at the first page of this printout—" Before Marc can continue, Mr. Leone raises one hand slightly to stop him and says, "Marc. In plain English." Marc stops immediately and pulls his fingers back. Dana's eyes move between the two. Brief uncomfortable pause. Say "Mister Leone" clearly. No other speech.

## Cue 6

CUE6 — Who wrote it, about8.5seconds. Mr. Leone, LIGHT SHIRT at the FAR HEAD, asks firmly but quietly, "I'd like to hear from the person who put this together." A short pause. Marc, BLACK SWEATER WITH LIGHT COLLAR at the FAR LEFT-side seat, turns his eyes toward Sam nearest the viewer on the RIGHT and replies, "That's Sam Altman, right here." His small open-handed gesture indicates Sam across the table. Only those two lines, correct speakers.

## Cue 7

CUE7 — The analyst, about8.5seconds. The others follow Marc's gaze toward Sam, the DARK-HAIRED man nearest the viewer on the RIGHT. Sam straightens and looks up the table toward Mr. Leone. Mr. Leone at the far head says, "Sam. Tell me what you think is going on here." Sam's lips stay closed; he listens. A tense expectant beat follows. No one gets up or changes seats. No other speech.

## Cue 8

CUE8 — The dry joke, about8.5seconds. Mr. Leone at the far head continues, "And please speak as you might to a young child, or a golden retriever." A faint trace of dry humor, calm authority; no laughter or exaggerated smile. Sam draws breath to answer but does not speak yet. Everyone waits. End on the natural boardroom image and room tone for a brief editing handle; no generated fade or black frame. This is the final cue. No repetitions or extra dialogue.



## Take two camera correction

The first capture truncated the final cue because recording closed before the last generated segment played. Its view also pushed in after about40seconds despite the static POV instruction. Take two preserves all eight dialogue cues and adds this instruction at the start of each cue (exact prompts in `cues-v2.json`):

LOCKED CAMERA MASTER SHOT: the camera is fixed at the unseen viewer's seat. EVERY frame must retain all seven board members, including the full heads and upper bodies of nearest Daniel on left and Sam on right. Keep the same ceiling edges and table edges in frame throughout. Never push in, zoom, cut to a closer shot, crop a seated person, or move down the table. Emphasize speakers using only their gestures and the others' gaze. Sam stays in his existing right-hand chair, no leaning into the camera.

The exact built-in imagegen prompts for both opening-frame passes are saved in [image-prompts.md](image-prompts.md).
