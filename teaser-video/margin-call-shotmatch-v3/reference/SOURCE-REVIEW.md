# Margin Call source review

## Source and evidence

The original was acquired from the user-supplied YouTube URL with yt-dlp's `mweb` client and progressive format 18. The first 75 seconds are stored at `source-original-mweb-0-75.mp4`.

- URL: https://www.youtube.com/watch?v=mpEEKlDs_M0
- Source file: 640 x 360, 30 fps, H.264 video, AAC stereo at 44.1 kHz.
- Duration: 75.000 seconds. SHA-256: `259c7614b88ef48dfe291568a1354e4e7c6847c6fd3a1f50342e45cf17000baf`.
- Audio was extracted to `source-original-0-75.wav` and transcribed locally with Whisper base. The JSON transcript is under `source-transcript/`.
- `source-scene-threshold-016.txt` records the FFmpeg scene candidates and the manual review.
- The prior 720p DASH and progressive Android URLs returned HTTP 403. The successful `mweb` download used no API budget.

## Reviewed hard cuts

The source is 30 fps, so each time below is a source frame boundary at 1/30 second. Intervals are half-open: `[start, end)`. The H3 source clips use these same boundaries and retain source audio.

| Clip | Source interval | Duration | Reviewed framing and blocking | v2 interval | v2 start delta |
| --- | ---: | ---: | --- | ---: | ---: |
| 01 | 0.000–4.033 | 4.033 s | Wide arrival; executives settle in the predawn room. | 0.000–4.000 | 0.000 s |
| 02 | 4.033–7.167 | 3.133 s | Lateral tracking shot; chairman walks behind seated executives and foreground bodies occlude him. | 4.000–8.250 | -0.033 s |
| 03 | 7.167–14.233 | 7.067 s | Chairman medium close; direct address with restrained head and hand motion. | 8.250–14.125 | +1.083 s |
| 04 | 14.233–18.633 | 4.400 s | Woman and man listen in a paired close reaction. | 14.125–19.125 | -0.108 s |
| 05 | 18.633–21.300 | 2.667 s | Chairman side seated; blue-shirt analyst stays soft in the background. | 19.125–21.125 | +0.492 s |
| 06 | 21.300–25.133 | 3.833 s | Close reaction of the older bespectacled executive, hand under chin; v2 maps Dana White to this pose. | 21.125–25.250 | -0.175 s |
| 07 | 25.133–28.933 | 3.800 s | Chairman front close; the question continues without a new gesture pattern. | 25.250–29.500 | +0.117 s |
| 08 | 28.933–34.000 | 5.067 s | Paired executives look down and listen. | 29.500–33.750 | +0.567 s |
| 09 | 34.000–36.133 | 2.133 s | Report row; older bespectacled executive and analyst sit along the table. | 33.750–36.250 | -0.250 s |
| 10 | 36.133–38.600 | 2.467 s | Chairman close over a large blurred foreground head. | 36.250–38.292 | +0.117 s |
| 11 | 38.600–41.700 | 3.100 s | Later paired executive reaction. | 38.292–41.833 | -0.308 s |
| 12 | 41.700–45.567 | 3.867 s | Chairman side seated; blue-shirt analyst remains behind him. | 41.833–45.417 | +0.133 s |
| 13 | 45.567–48.633 | 3.067 s | Wider row of executives; the analyst and colleagues listen. | 45.417–48.417 | -0.150 s |
| 14 | 48.633–50.000 | 1.367 s | Wide table view; a gray-haired head fills the foreground, with the red-tie speaker at right and two attendees behind him. | 48.417–49.958 | -0.217 s |
| 15 | 50.000–52.367 | 2.367 s | Woman and man pair; the response begins over their reaction. | 49.958–52.500 | -0.042 s |
| 16 | 52.367–55.333 | 2.967 s | Wider two-shot of the woman and light-tie man; he gestures toward the table while she watches. | 52.500–55.500 | +0.133 s |
| 17 | 55.333–58.567 | 3.233 s | Executive row reaction; subtle gaze changes only. | 55.500–58.500 | +0.167 s |
| 18 | 58.567–69.250 | 10.683 s | Chairman seated closing; small hand gestures and final line. | 58.500–69.250 | -0.067 s |

The scene detector also flagged 4.567, 4.667, 4.767, 5.000, 5.100, and 30.333 seconds. Frame review shows continuous camera or subject motion at those points, so they are not cuts. The detector's actual retained candidates are recorded in `source-cut-map.json`.

## Cadence and acting notes

The source opens with near-silence and a short “John.” at 2.46–2.90 seconds. “Please sit down” runs 5.34–6.54 seconds. “Welcome, everyone” starts at 9.70 seconds, followed by the apology at 11.54 seconds. The apology ends at 14.22, just before the 14.233 cut.

The source voice is calm and authoritative, with quick but deliberate clauses. Pauses separate most clauses, and several lines continue across a picture cut. The 21.300–25.133 Dana-mapped reaction is almost static: the older man holds his knuckles at his chin and makes small eye and head changes. The later reaction rows use the same restrained performance grammar.

For the requested 21–25-second check, the source says “So urgently…” at 18.52–21.24, “But that is spilt milk under the bridge” at 21.46–23.54, and “So why doesn't somebody tell me what they think is going on here?” at 24.08–27.84. The 21.300 cut lands during the first clause's tail, and the 25.133 cut lands during the final question.

Audio QA measured a -21.5 dB mean sample level, -2.3 dB sample peak, and -20.73 LUFS integrated loudness. Silence detection found the opening bed through 0.907 seconds, then short pauses around 37.964–38.254, 39.305–39.557, 40.649–40.901, and 46.175–46.766 seconds. These measurements and the full word timing remain in the local transcript and command outputs.

The v2 timing is close around the Dana reaction: its picture starts 0.175 seconds before the source cut and ends 0.117 seconds after it. The opening has a larger timing difference. V2 holds its first generated arrival through 8.250 seconds, while the source cuts from lateral movement to chairman close at 7.167 seconds. V2 starts the welcome and apology earlier than the source by about 0.78 seconds, then finishes the apology later.

The largest visible mismatch is framing and motion. The source is a color, teal-lit live-action scene. Its first 7.167 seconds combine a wide crowded room with a hard cut to a moving lateral shot. V2 is monochrome and generated. It shows fewer, cleaner silhouettes and a mostly fixed standing chairman. It does not reproduce the source's walking path, foreground occlusions, or crowded entrance blocking. At 21–25 seconds, v2 preserves the close reaction layout and hand-under-chin gesture, but substitutes Dana White's bald face for the source's older bespectacled executive.

## Comparison artifacts

- `comparison-side-by-side-source-audio.mp4` is a 960 x 270, 30 fps, 69.250-second synchronized side-by-side. The source is on the left, v2 on the right, and the audio is the original source track.
- `comparison-contact-sheet.jpg` samples every reviewed hard cut and several closing points.
- `opening-comparison-0-14.jpg` samples the opening at one-second cadence plus the exact 4.033, 7.167, and 14.233 boundaries.
- `dana-reaction-comparison-21-25.jpg` samples the Dana-mapped reaction every 0.5 seconds plus exact boundaries.
- `source-contact-00-15.jpg`, `source-contact-15-30.jpg`, `source-contact-30-60.jpg`, and `source-contact-60-75.jpg` show the source cadence across the full acquired window.
- `h3-source-clips/` contains 18 source clips named with exact start and end times. `h3-source-clips/README.txt` repeats the interval list.
