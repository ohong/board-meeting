# Final MP4 technical verification

Verified: 2026-09-05

Final file: `exports/margin-call-tech-kling3-55s.mp4`  
Finalization record: `exports/margin-call-tech-kling3-55s.mp4.finalization.json`

## Checks

- The finalization record is present. Its output SHA-256 matches the downloaded final file.
- Full video and audio decode passed with `ffmpeg -loglevel error`.
- `ffprobe` reports 1,319 H.264 video frames at 24 fps, with a duration of 54.958333 seconds.
- `ffprobe` reports AAC LC stereo audio at 48 kHz. Video and audio PTS are monotonic.
- Whisper `base.en` ran locally on CPU with word timestamps. The outputs are in `review/final/asr/`.
- `loudnorm` measured the final source audio at -17.99 LUFS integrated loudness and -1.82 dBTP true peak.
- No generation calls or source clip changes were made during this review.

## Decode and timing evidence

| Stream | Codec | Format | Duration | Count | PTS result |
| --- | --- | --- | ---: | ---: | --- |
| Video | H.264 High | 1920x1080, yuv420p, 24 fps | 54.958333 s | 1,319 frames | 0.000000–54.916667 s; 0.041666–0.041667 s steps; monotonic |
| Audio | AAC LC | 48 kHz, 2-channel stereo | 54.958000 s | 2,578 metadata frames; 2,577 decoded frames | 0.000000–54.954667 s; 0.021333–0.021334 s steps; monotonic |

The full decode command returned exit code 0:

```sh
ffmpeg -hide_banner -loglevel error -nostdin \
  -i exports/margin-call-tech-kling3-55s.mp4 \
  -map 0:v:0 -map 0:a:0 -f null -
```

The encoded output SHA-256 is `b56e366fe6c1c42cbfae5b7d511f7c4abb4b4d724991c1900ee0ea8e4108c5a9`, matching the finalization record.

## Final ASR comparison

Whisper observed 118 words across 14 segments. Words are compared case-insensitively with punctuation ignored. `Mark`/`Marc` and `Leon`/`Leone` are accepted as spelling uncertainty. There are no missing, truncated, or extra words after those name variants.

| Shot | Final time range | Result |
| --- | ---: | --- |
| 02 chair | 2.98–4.00 s | `Please sit down.` — exact word match |
| 03 welcome | 8.32–20.36 s | Full 29-word welcome line — exact word match |
| 05 report | 21.16–24.72 s | Full 14-word line — `Leon` observed for intended `Leone` |
| 06 English | 25.36–33.88 s | Full 25-word line — `Mark` observed for intended `Marc` |
| 07 introduce | 34.66–36.76 s | `Well, that's Sam Altman here.` — exact word match |
| 08 Sir | 37.44–37.84 s | `Sir.` — exact word match |
| 09 golden retriever | 38.42–48.36 s | Full 28-word line — exact word match |
| 11 closing | 50.40–53.58 s | `I didn't get here on my brains I can assure you of that.` — exact closing words |

The final ASR transcript is saved as [JSON](asr/margin-call-tech-kling3-55s.json), [TXT](asr/margin-call-tech-kling3-55s.txt), and [word-timestamp TSV](asr/margin-call-tech-kling3-55s.tsv).

The line comparison checks word presence and order. It does not establish fine lip sync, voice authenticity, or subjective listening quality. The root agent owns picture and join review.

## Loudness

The source-only measurement command returned exit code 0:

```sh
ffmpeg -hide_banner -nostats \
  -i exports/margin-call-tech-kling3-55s.mp4 \
  -map 0:a:0 -vn \
  -af 'loudnorm=I=-18:TP=-1.5:LRA=11:print_format=json' \
  -f null -
```

The meter reported:

- Integrated loudness: **-17.99 LUFS**
- True peak: **-1.82 dBTP**
- Loudness range: **6.70 LU**

The filter output was discarded. It did not alter the final MP4. These values match `final_loudnorm` in the companion finalization record.
