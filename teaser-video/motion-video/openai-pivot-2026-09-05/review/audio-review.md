# Audio technical review

All three masters decode as 24-bit PCM, stereo, 48 kHz. Each file has the exact requested duration. `ffmpeg` EBU R128 measurement uses `ebur128=peak=true`.

| Master | Samples per channel | Integrated loudness | True peak | Clipped samples | Final 50 ms RMS |
| --- | ---: | ---: | ---: | ---: | ---: |
| mix-10.wav | 480,000 | -15.6 LUFS | -4.5 dBTP | 0 | -60.9 dBFS |
| mix-20.wav | 960,000 | -15.8 LUFS | -4.0 dBTP | 0 | -66.8 dBFS |
| mix-30.wav | 1,440,000 | -15.9 LUFS | -5.3 dBTP | 0 | -77.8 dBFS |

The approximately -16 LUFS target is met. Peaks leave at least 4 dB of digital headroom. The closing tails decline inside the fixed duration. There are no samples at or above full scale. Stereo correlation is positive: 0.943, 0.936, and 0.936. Averaging channels does not show gross phase cancellation; this is a numerical check only.

`audio-waveforms.png` shows peak and RMS envelopes for both channels. Source inspection confirms separate phrases and exact action cues. Each score ends pulse activity at the brand and gives its tonic resolution time to decay. The 10 second cut has a shorter independent harmonic arc. The 20 and 30 second versions develop the motif through distinct arrangements.

One generator parsing error occurred during the first loudness pass: ffmpeg appended output after the JSON measurement. The parser now reads one JSON object. The next full generator run completed successfully for all three durations.

Picture synchronization revision: the 10 second brief click moved from 3.200 to 4.833333 seconds. The 30 second click moved from 12.100 to 12.066667 seconds. Only those masters were regenerated and measured again. Music events and all other cues remain the same. The 20 second master was not regenerated.

**Listening review is incomplete.** No tool available to this agent provides audio listening. No subjective claims about mix quality, headphone balance, speaker translation, or emotional effect are verified. The composed direction is warm and restrained; only technical properties and written musical structure are checked here.

Full evidence: `audio-metrics.json`, `audio-ebur128-10.log`, `audio-ebur128-20.log`, `audio-ebur128-30.log`, and `audio-normalization-*.log`. The source and asset ledger are in `../audio-source/README.md`.

Run signal inspection from the project directory:

```sh
.venv/bin/python audio-source/inspect_signal.py
```
