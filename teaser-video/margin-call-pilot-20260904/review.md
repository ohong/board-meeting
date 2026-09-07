# Final review — Please Sit Down

Delivered `margin-call-tech-58s.mp4`: 58.125 seconds, 1280×720, 24 fps, H.264 with stereo 48 kHz AAC audio. The film is a fictional AI homage to the supplied Margin Call scene.

## Creative result

The edit retains the glass-door entrance, deference to the chair, printed report, interruption, analyst introduction, golden-retriever comparison, and exact closing sentence. All seven supplied headshots were passed as original references across the relevant H3 requests. The filename-to-cast mapping remains unchanged. Doug, Marc and Sam carry the dialogue; the other four appear in the room and reaction coverage.

Doug and Marc were generated with short public speech references. Sam uses a model-selected voice. These are fictional generated performances, not authenticated voice clones or recordings of the depicted people performing this scene.

## Verification performed

- Full final MP4 decode passed without errors.
- Duration, dimensions, frame rate and audio format checked with ffprobe.
- Every source shot was sampled across its timeline. The assembled film was inspected through 36 timestamped samples, plus exact frames at the last Sam-to-Doug join.
- An independent reviewer checked sampled frames and exact joins. No blocking visual defect remained. An apparent flash in seek-based samples was disproved by exact frame extraction.
- Local Whisper base.en verified the complete edited dialogue. The requested closing sentence finishes at approximately 56.02 seconds.
- The added phrase after Marc's printout line was removed by cutting the source at 4.70 seconds.
- Please sit down is intact. Sam's reply occurs once. The added silent reaction contains no duplicate dialogue.
- Mix measures approximately −17.0 LUFS, with a −2.2 dB sample peak and no clipping.
- The final export's decoded PCM hash exactly matches the audio of the fully checked rough cut. Its picture-only reaction adjustment does not alter dialogue or sound. See `review/final-audio-equivalence.json`.

## Review limits

Review used sampled and exact video frames, speech recognition, and technical audio checks. Continuous audiovisual playback and listening were not verified. Voice resemblance, accents, acting cadence, and fine lip synchronization still need an ear-and-motion review. Minor AI facial or movement artifacts may remain. No claim is made that the named people participated.

## Budget

Nine H3 generations were submitted, including one discarded entrance take. Their estimated cost is about $9.05 using measured output durations and published reference pricing.

The shared $30 guard conservatively reserves $14.79: $10.57 for H3 requests and $4.22 for the failed Seedance request. Reservations are local accounting estimates, not provider credit holds or an invoice. Exact billing is unverified because the current key cannot read billing events. No further generation is running.

## Changes after first review

The first entrance take included the chair with the arriving group. A new entrance uses only the other six people's references. Marc's extra trailing phrase was cut. Pauses were shortened without speeding up speech. A brief silent Sam reaction separates the golden-retriever line from the ending. The final reaction uses a slightly earlier source range; exact checks confirm a clean cut.
