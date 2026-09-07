# Source and verification notes

## User-supplied screenplay

Source: `/Users/ohong/Downloads/Margin Call 2011.pdf` (97 PDF pages).

- Printed p. 47 = PDF page 48: executive-boardroom scene heading, waiting group, empty head chair, arrival, partial standing, seating, late-hour welcome and urgency.
- Printed p. 48 = PDF page 49: executive starts with his report, chair interrupts the technical explanation and redirects attention to the analyst.
- Printed p. 49 = PDF page 50: chair requests an explanation suitable for a child or dog before the analyst begins.

The relevant pages were extracted with pypdf, rendered with Poppler, and visually inspected. The script is a condensed recasting of this user-supplied text. Names, cast size, blocking and timing were adapted; the dialogue is not represented as real statements by the chosen people.

## Linked scene

[MARGIN CALL | Full Executive Boardroom Scene](https://www.youtube.com/watch?v=mpEEKlDs_M0), Flix & Clips. The browser displayed a 9:33 player; yt-dlp metadata rounded its duration to 574 seconds.

Web fetching was throttled. yt-dlp read the title/duration but the attempted 0–60-second media download received HTTP 403. The in-app browser successfully played the exact URL and exported automatic English captions. Its relevant caption times were checked against the supplied PDF.

Observed caption sequence, summarized rather than transcribed:

| Approximate upload time | Beat |
|---|---|
| 00:05 | Invitation to sit |
| 00:09–00:28 | Late-hour welcome, urgency, and demand for an explanation |
| 00:29–00:39 | Executive begins referencing figures; chair interrupts and asks for ordinary language |
| 00:40–00:52 | Chair requests the author of the analysis; the executive identifies him |
| 00:53–01:07 | Chair addresses the analyst and asks him to simplify the explanation |

Browser frame samples were inspected at 00:00, 00:05, approximately 00:09 during playback, 00:30 and 00:55. They show the opening black frame, the chair entering/passing other participants, the chair speaking, the executive looking toward his report, and the executive directing attention along the table. These are sampled visual observations, not a complete shot-boundary analysis. Subjective listening is not claimed; audio wording was checked through the automatic captions and PDF. Caption transcription errors were resolved against the supplied screenplay where appropriate.

The draft includes the child/retriever comparison, which finishes beyond the upload's first minute, and retimes it to end within 60 seconds. It preserves the opening scene's progression rather than reproducing its edit or every line.

## Model contract

[fal H3 Max image-to-video API](https://fal.ai/models/minimax/h3-max/image-to-video/api).

The live OpenAPI schema was downloaded to `reference/h3-max-openapi.json`. `H3MaxImageToVideoInput.duration` has minimum 5 and maximum 15 seconds. It exposes `image_url`, optional `end_image_url`, `prompt`, `prompt_expansion_mode`, `resolution`, and the safety-checker flag. Separate portrait arrays and voice-reference inputs are not part of that route's documented input schema.

Four requests of 15 seconds target a 60-second edit. Prompt timing, voice consistency, lip sync and likeness remain unverified until the actual video is generated and inspected. This task made no paid generation requests.
