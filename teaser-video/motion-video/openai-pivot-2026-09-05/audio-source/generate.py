#!/usr/bin/env python3
"""Original Boardroom score. Reproduce with ../.venv/bin/python audio-source/generate.py.

All pitches, phrases, envelopes, and sounds are authored here. No sampled assets.
Time values are seconds; MIDI pitches use A4=69=440 Hz. Seed fixes noise texture.
"""
from pathlib import Path
import json
import argparse
import subprocess
import wave
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SR = 48000
RNG = np.random.default_rng(50926)


def hz(midi):
    return 440 * 2 ** ((midi - 69) / 12)


def key(midi, length=2.7, velocity=1):
    """Rounded electric piano/mallet: mostly harmonic modes, decaying brightness."""
    t = np.arange(int(length * SR)) / SR
    f = hz(midi)
    body = np.sin(2 * np.pi * f * t + .75 * np.exp(-t * 7) * np.sin(2 * np.pi * f * t))
    body *= np.exp(-t / .78)
    body += .22 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t / .3)
    body += .07 * np.sin(2 * np.pi * f * 3.002 * t) * np.exp(-t / .14)
    return body * (1 - np.exp(-t * 400)) * velocity


def pad(midi, length):
    t = np.arange(int(length * SR)) / SR
    f = hz(midi)
    a = np.sin(2 * np.pi * f * t) + .35 * np.sin(2 * np.pi * f * 1.0012 * t)
    a += .13 * np.sin(2 * np.pi * f * 2 * t)
    attack = np.minimum(t / .38, 1)
    release = np.minimum((length - t) / .95, 1)
    return a * np.sin(attack * np.pi / 2) ** 2 * np.sin(release * np.pi / 2) ** 2


def bass(midi, length=.85):
    t = np.arange(int(length * SR)) / SR
    f = hz(midi)
    return (np.sin(2*np.pi*f*t) + .23*np.sin(2*np.pi*f*2*t)) * (1-np.exp(-t*70)) * np.exp(-t*4.2)


def tick(strength=1):
    t = np.arange(int(.13 * SR)) / SR
    n = RNG.normal(0, 1, len(t))
    # Small moving average removes abrasive ultrasonic energy from the wood texture.
    n = np.convolve(n, np.ones(12)/12, mode='same')
    return strength * (n * .4 + np.sin(2*np.pi*740*t)*.26 + np.sin(2*np.pi*1170*t)*.1) * np.exp(-t*65) * (1-np.exp(-t*1500))


# Each duration has a separately voiced harmonic arc and a written melody.
# Chord entries: onset, sustain, bass MIDI, upper voices. Avoid dense low voicings.
SCORES = {
 10: {
  'board': 2.2, 'click': 4.833333, 'memo': 5.6, 'brand': 8.0,
  'chords': [(0,2.1,38,[57,62,64]), (2.2,1.7,47,[57,62,66]),
             (4,1.5,43,[59,62,66]), (5.6,2.2,38,[57,61,66]), (8,1.7,38,[57,62,66,71])],
  'melody': [(0.16,69,.66),(.72,74,.48),(1.27,76,.51),
             (2.28,78,.69),(2.82,74,.52),(3.37,71,.51),
             (4.12,74,.65),(4.67,78,.52),(5.17,76,.4),
             (5.68,78,.74),(6.22,81,.55),(6.77,78,.48),(7.31,76,.39),
             (8.05,74,.67)],
  'bass': [.2,1.29,2.3,3.39,4.1,5.65,6.74,8.03],
 },
 20: {
  'board':3, 'click':7.5, 'memo':14.2, 'brand':17.5,
  'chords': [(0,2.9,38,[57,62,64]),(3,2.85,47,[57,62,66]),
             (6,2.85,43,[57,59,62,66]),(9,2.85,42,[57,62,64]),
             (12,2.1,45,[55,59,64]),(14.2,3.2,38,[57,61,66]),(17.5,2.2,38,[57,62,66,71])],
  'melody': [(0.2,69,.59),(.8,74,.43),(1.7,76,.47),(2.3,74,.4),
             (3.15,78,.65),(3.75,74,.51),(4.65,71,.44),(5.25,74,.54),
             (6.15,78,.68),(6.75,81,.47),(7.35,78,.42),
             (8.25,74,.45),(9.15,76,.57),(9.75,74,.47),(10.65,69,.39),
             (11.25,74,.53),(12.15,71,.52),(12.75,76,.5),(13.35,73,.42),
             (14.25,78,.7),(14.85,81,.53),(15.45,78,.49),(16.05,76,.45),
             (16.65,73,.37),(17.55,74,.68)],
  'bass': list(np.arange(.2,14,.6))[::2] + [14.25,15.45,16.65,17.53],
 },
 30: {
  'board':6.2,'click':12.066667,'memo':22.6,'brand':27,
  'chords': [(0,3,38,[57,62,64]),(3.2,2.85,47,[57,62,66]),
             (6.2,2.85,43,[57,59,62,66]),(9.2,3.4,42,[57,62,64]),
             (12.8,3.2,47,[57,62,66]),(16.2,3.2,43,[57,59,62,66]),
             (19.6,2.8,45,[55,59,64]),(22.6,4.2,38,[57,61,66]),
             (27,2.6,38,[57,62,66,71])],
  'melody': [(0.2,69,.56),(.8,74,.4),(1.7,76,.45),(2.3,74,.38),
             (3.4,78,.62),(4,74,.45),(4.9,71,.45),(5.5,74,.51),
             (6.4,78,.63),(7,81,.49),(7.6,78,.46),(8.5,74,.42),
             (9.4,76,.6),(10,74,.48),(10.9,69,.4),(11.5,74,.49),
             (13,78,.62),(13.6,74,.45),(14.5,71,.47),(15.1,73,.4),
             (16.4,74,.64),(17,78,.51),(17.6,81,.45),(18.5,78,.49),
             (19.8,76,.56),(20.4,71,.41),(21,73,.5),(21.9,76,.41),
             (22.7,78,.72),(23.3,81,.57),(23.9,85,.45),(24.8,81,.49),
             (25.4,78,.45),(26,76,.36),(27.06,74,.69)],
  'bass': list(np.arange(.2,22,.6))[::2] + [22.7,23.9,25.1,26.3,27.03],
 }
}


def make_mix(seconds, score):
    tracks = {name: np.zeros((seconds*SR, 2)) for name in ['keys','harmony','bass','details']}

    def put(track, signal, start, amp, pan=0, room=0):
        at = round(start*SR)
        n = min(len(signal), seconds*SR-at)
        if n <= 0: return
        gains = np.array([np.cos((pan+1)*np.pi/4), np.sin((pan+1)*np.pi/4)])
        tracks[track][at:at+n] += signal[:n,None] * gains * amp
        if room:
            # Short diffuse reflections; deliberately below the primary musical event.
            for delay, gain, flip in [(.047,.16,True),(.091,.1,False),(.173,.07,True),(.293,.04,False)]:
                off = at+round(delay*SR)
                count = min(len(signal),seconds*SR-off)
                if count>0:
                    tracks[track][off:off+count] += signal[:count,None] * (gains[::-1] if flip else gains) * amp * gain * room

    for onset, length, root, notes in score['chords']:
        final = onset == score['brand']
        for j,note in enumerate(notes):
            put('harmony',pad(note,length),onset,.032 if final else .043,(j-(len(notes)-1)/2)*.31)
            put('keys',key(note,length+1),onset+j*.027,.035 if final else .026,(j-1.5)*.23,.9)

    for i,(onset,note,vel) in enumerate(score['melody']):
        put('keys',key(note,2.8,vel),onset,.17,[-.22,.14,-.08,.24][i%4],1)

    for i,onset in enumerate(score['bass']):
        chord = [c for c in score['chords'] if c[0]<=onset][-1]
        put('bass',bass(chord[2]),onset,.12 if onset<score['brand'] else .072)

    # Four tactile details motivate actions; there is no continuous UI beep layer.
    for delta,pan in [(0,-.25),(.115,.06),(.245,.25)]:
        put('details',tick(),score['board']+delta,.04,pan,.3)
    put('details',tick(),score['click'],.10,0,.15)
    # A quiet high octave and bowed chord open the memo without a riser/swoosh.
    put('details',key(86,2,.48),score['memo']+.055,.045,.35,1)

    time = np.arange(seconds*SR)/SR
    fade = np.minimum(time/.025,1) * np.minimum((seconds-time)/.38,1)
    # Closing chord rings alone. The score already stops writing pulse/melody at brand.
    mixed = sum(tracks.values()) * fade[:,None]
    # Gentle bus saturation catches mallet overlap while preserving attacks.
    mixed = np.tanh(mixed*1.45)/1.45
    raw = ROOT/'audio-source'/f'premaster-{seconds}.wav'
    wav(raw,mixed)
    return raw


def wav(path,data):
    with wave.open(str(path),'wb') as out:
        out.setnchannels(2); out.setsampwidth(2); out.setframerate(SR)
        out.writeframes((np.clip(data,-.9999,.9999)*32767).astype('<i2').tobytes())


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--durations', nargs='+', type=int, choices=[10,20,30], default=[10,20,30])
    args=parser.parse_args()
    (ROOT/'public/audio').mkdir(parents=True,exist_ok=True)
    metrics_path=ROOT/'review/audio-metrics.json'
    metrics = json.loads(metrics_path.read_text()) if metrics_path.exists() else {}
    for seconds,score in SCORES.items():
        # Advance the seeded texture identically even when rendering selected durations.
        if seconds not in args.durations:
            for _ in range(4): tick()
            continue
        raw = make_mix(seconds,score)
        first = subprocess.run(['ffmpeg','-hide_banner','-i',str(raw),'-af',
                 'loudnorm=I=-16:TP=-1.5:LRA=9:print_format=json','-f','null','-'],capture_output=True,text=True,check=True)
        measurement = json.JSONDecoder().raw_decode(first.stderr[first.stderr.rfind('{'):])[0]
        params = (f"loudnorm=I=-16:TP=-1.5:LRA=9:measured_I={measurement['input_i']}:"
                  f"measured_TP={measurement['input_tp']}:measured_LRA={measurement['input_lra']}:"
                  f"measured_thresh={measurement['input_thresh']}:offset={measurement['target_offset']}:linear=true:print_format=json")
        final = ROOT/'public/audio'/f'mix-{seconds}.wav'
        proc = subprocess.run(['ffmpeg','-hide_banner','-y','-i',str(raw),'-af',params,'-ar',str(SR),'-ac','2','-c:a','pcm_s24le',str(final)],capture_output=True,text=True,check=True)
        (ROOT/'review'/f'audio-normalization-{seconds}.log').write_text(proc.stderr)
        check = subprocess.run(['ffmpeg','-hide_banner','-i',str(final),'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True,check=True)
        (ROOT/'review'/f'audio-ebur128-{seconds}.log').write_text(check.stderr)
        probe = subprocess.run(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(final)],capture_output=True,text=True,check=True)
        data = subprocess.run(['ffmpeg','-v','error','-i',str(final),'-f','f32le','-'],capture_output=True,check=True).stdout
        samples=np.frombuffer(data,dtype='<f4').reshape(-1,2)
        metrics[str(seconds)] = {'normalization_input':measurement,'probe':json.loads(probe.stdout),
              'samples_per_channel':len(samples),'sample_peak_dbfs':float(20*np.log10(np.max(np.abs(samples)))),
              'clipped_samples':int(np.sum(np.abs(samples)>=1)),
              'last_50ms_rms_dbfs':float(20*np.log10(max(np.sqrt(np.mean(samples[-2400:]**2)),1e-12))),
              'stereo_correlation':float(np.corrcoef(samples.T)[0,1]),
              'mono_rms_dbfs':float(20*np.log10(np.sqrt(np.mean(samples.mean(axis=1)**2)))),
              'ebur128_summary':check.stderr[check.stderr.rfind('Summary:'):]}
        print(seconds,metrics[str(seconds)]['ebur128_summary'])
    (ROOT/'review/audio-metrics.json').write_text(json.dumps(metrics,indent=2))
    (ROOT/'audio-source/score.json').write_text(json.dumps(SCORES,indent=2))


if __name__=='__main__': main()
