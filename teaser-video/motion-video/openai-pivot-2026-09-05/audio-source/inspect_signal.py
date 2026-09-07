"""Render peak/RMS envelope evidence without claiming a listening review."""
from pathlib import Path
import json
import subprocess
import numpy as np
from PIL import Image, ImageDraw

ROOT=Path(__file__).resolve().parents[1]
im=Image.new('RGB',(1500,870),'#f5f4f0')
draw=ImageDraw.Draw(im)
draw.text((32,18),'BOARDROOM / Original score: signal review (not a listening review)',fill='#172c30')
scores=json.loads((ROOT/'audio-source/score.json').read_text())
for row,seconds in enumerate((10,20,30)):
    raw=subprocess.run(['ffmpeg','-v','error','-i',str(ROOT/f'public/audio/mix-{seconds}.wav'),'-f','f32le','-'],capture_output=True,check=True).stdout
    signal=np.frombuffer(raw,dtype='<f4').reshape(-1,2)
    top=65+row*265
    draw.text((32,top),f'{seconds}s / stereo 48 kHz / gray: peak, teal: RMS, orange: memo, black: brand',fill='#172c30')
    for channel in range(2):
        center=top+77+channel*88
        draw.line((70,center,1450,center),fill='#d2d4d0')
        draw.text((32,center-5),'L' if channel==0 else 'R',fill='#172c30')
        for x,part in enumerate(np.array_split(signal[:,channel],1380)):
            peak=float(np.max(np.abs(part)))
            rms=float(np.sqrt(np.mean(part**2)))
            draw.line((70+x,center-peak*61,70+x,center+peak*61),fill='#a9b5b3')
            draw.line((70+x,center-rms*61,70+x,center+rms*61),fill='#286564')
        for cue,color in [('memo','#c2814a'),('brand','#172c30')]:
            x=70+scores[str(seconds)][cue]/seconds*1380
            draw.line((x,center-36,x,center+36),fill=color,width=2)
    for second in range(0,seconds+1,2):
        x=70+second/seconds*1380
        draw.text((x-5,top+209),str(second),fill='#172c30')
im.save(ROOT/'review/audio-waveforms.png')
