"""Original short UI cues. Deterministic synthesis; no downloaded samples or dependencies."""
from pathlib import Path
import math,random,struct,wave
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'app/src/main/res/raw';OUT.mkdir(parents=True,exist_ok=True)
RATE=44100
def make(name,duration,notes):
    rng=random.Random(819);samples=[]
    for i in range(round(RATE*duration)):
        t=i/RATE;v=0.0
        for at,hz,strength,decay in notes:
            u=t-at
            if u<0:continue
            attack=1-math.exp(-u/0.004)
            body=math.sin(2*math.pi*hz*u)+.28*math.sin(2*math.pi*hz*2.01*u)+.09*math.sin(2*math.pi*hz*3.98*u)
            v+=strength*attack*math.exp(-u/decay)*body
            v+=strength*.16*rng.uniform(-1,1)*math.exp(-u/.012)*attack
        fade=min(1,max(0,(duration-t)/.035));samples.append(v*fade)
    gain=.67/max(abs(v) for v in samples)
    with wave.open(str(OUT/(name+'.wav')),'wb') as f:
        f.setparams((1,2,RATE,0,'NONE','not compressed'));f.writeframes(b''.join(struct.pack('<h',round(v*gain*32767)) for v in samples))
    rms=math.sqrt(sum((v*gain)**2 for v in samples)/len(samples))
    print(name,round(duration,2),'seconds / peak -3.48 dBFS / RMS',round(20*math.log10(rms),1),'dBFS')
make('task_start',.42,[(0,523.25,.9,.075),(.055,783.99,.22,.09)])
make('task_complete',.92,[(0,659.25,.75,.17),(.16,987.77,.65,.2),(.18,1318.51,.12,.15)])
