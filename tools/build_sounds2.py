# build_sounds2.py <sndDir> <fantozziOggDir> <outDir>: weapon recordings, layered boot steps, blasts, body sounds. Extends manifest.json.
import sys, os, glob, json
import numpy as np, soundfile as sf
src, fan, out = sys.argv[1:4]; SR = 48000; rng = np.random.default_rng(7)
def load(p, mono=False):
    a, r = sf.read(p, always_2d=True, dtype='float32')
    if r > SR and r % SR == 0:
        k = r//SR; n = np.arange(-48, 49); h = np.sinc(n/k*.92)*np.hanning(97); h /= h.sum(); a = np.stack([np.convolve(a[:, c], h, 'same')[::k] for c in range(a.shape[1])], 1)
    elif r != SR: t = np.arange(int(len(a)*SR/r))*r/SR; a = np.stack([np.interp(t, np.arange(len(a)), a[:, c]) for c in range(a.shape[1])], 1)
    return a.mean(1, keepdims=True) if mono else a
def pitch(a, f): t = np.arange(int(len(a)/f))*f; return np.stack([np.interp(t, np.arange(len(a)), a[:, c]) for c in range(a.shape[1])], 1)
def fade(a, i=.0005, o=.05): a = a.copy(); n, m = max(1, int(i*SR)), max(1, min(len(a), int(o*SR))); a[:n] *= np.linspace(0, 1, n)[:, None]; a[-m:] *= (np.linspace(1, 0, m)**2)[:, None]; return a
def filt(a, lo=None, hi=None):
    F = np.fft.rfft(a, axis=0); f = np.fft.rfftfreq(len(a), 1/SR)[:, None]; g = np.ones_like(f)
    if lo: g = g/np.sqrt(1+(lo/np.maximum(f, 1))**6)
    if hi: g = g/np.sqrt(1+(f/hi)**6)
    return np.fft.irfft(F*g, len(a), axis=0).astype(np.float32)
def drive(a, k): a = a/np.abs(a).max(); return np.tanh(a*k)/np.tanh(k)
def save(n, a, peak=.95): a = a/max(1e-6, np.abs(a).max())*peak; sf.write(f'{out}/{n}.ogg', a, SR, format='OGG', subtype='VORBIS')
def onsets(a, th=.35, gap=.12):
    m = np.abs(a).max(1); h = int(.005*SR); e = m[:len(m)//h*h].reshape(-1, h).max(1); g = int(gap/.005); t = th*e.max(); return [i*h for i in range(1, len(e)) if e[i] > t and e[max(0, i-g):i].max(initial=0) < t*.6]
def pad(a, n): return a[:n] if len(a) >= n else np.concatenate([a, np.zeros((n-len(a), a.shape[1]), np.float32)])
def env(n, d): return np.exp(-np.arange(n)/SR/d)[:, None].astype(np.float32)
def noise(n, lo, hi): return filt(rng.standard_normal((n, 1)).astype(np.float32), lo, hi)
man = json.load(open(out+'/manifest.json'))
def shots(folder, tag, near, far, ps=1., k=2.4, low=.0, length=2.0, want=4):
    fs = sorted(glob.glob(f'{src}/lib/*/{folder}/*.wav')); A = []
    for f in fs:
        a = load(f); o = onsets(a, .4, .2); good = [(s, min(len(a), s+int(length*SR), (o[i+1]-int(.03*SR)) if i+1 < len(o) else len(a))) for i, s in enumerate(o)]; seg = [a[max(0, s-int(.002*SR)):e] for s, e in good if e-s > .5*SR]
        r = np.mean([np.abs(x[int(.25*SR):int(.5*SR)]).mean()/np.abs(x).max() for x in seg]) if seg else 9; A.append((r, os.path.basename(f), seg)); print(tag, os.path.basename(f), 'shots', len(seg), 'tail %.4f' % r, 'len', [round(len(x)/SR, 2) for x in seg][:6])
    A = [x for x in A if x[2]]; A.sort(key=lambda x: x[0])
    for t, (_, n, seg) in ((near, A[0]), (far, A[-1])):
        q = seg[:want if t == near else 2]
        for i, a in enumerate(q):
            a = pitch(a, ps) if ps != 1 else a; a = drive(a, k)
            if low: b = noise(len(a), 35, 130)*env(len(a), .055); a = a+b/np.abs(b).max()*low
            save(f'{t}{i}', fade(a, o=.3))
        man[t] = len(q)
shots('PPSh', 'smg', 'smg_near', 'smg_far'); shots('Mosin Nagant', 'rifle', 'rifle_near', 'rifle_far', .95, 2.8, .5, 2.6); shots('Walther PPQ', 'pistol', 'pistol_near', 'pistol_far'); shots('1911', 'magnum', 'magnum_near', 'magnum_far', .78, 3.0, .6)
for t in ('ak_near', 'ak_far'):  # same recordings as before, more body and level
    for i in range(man[t]):
        a = load(f'{out}/{t}{i}.ogg')
        if np.sqrt((a[:int(.08*SR)]**2).mean()) < .33: b = noise(len(a), 40, 140)*env(len(a), .05); save(f'{t}{i}', fade(drive(a, 2.4)+b/np.abs(b).max()*.4, o=.3))
# boots: heel strike with weight, then the sole rolling off, plus a little gear
n = int(.42*SR); raw = {k: [pad(load(f, True), n) for f in sorted(glob.glob(f'{fan}/*{k}*.ogg'))] for k in ('Stone', 'Sand')}
def step(tag, i, k, body, lo, hi, toe, extra=None):
    r = raw[k][i % len(raw[k])]; r = r/np.abs(r).max(); s = int(np.argmax(np.abs(r) > .25)); r = pad(r[max(0, s-60):], n); heel = filt(r, 70, hi)*env(n, .075); j = raw[k][(i+3) % len(raw[k])]; j = j/np.abs(j).max(); d = int((.075+.02*rng.random())*SR); roll = np.zeros_like(r); roll[d:] = (filt(pad(j[int(np.argmax(np.abs(j) > .2)):], n), 500, 5200)*env(n, .05))[:n-d]
    th = noise(n, lo, lo*2.4)*env(n, .028); a = heel+th/np.abs(th).max()*body+roll*toe; g = noise(n, 1800, 5200)*env(n, .09)*.018; a = a+g
    if extra is not None: a = a+extra
    save(f'{tag}{i}', fade(a, .001, .1), .8)
for i in range(6):
    step('step_stone', i, 'Stone', .75, 65, 3400, .32); step('step_sand', i, 'Sand', .55, 55, 2600, .55)
    t = np.arange(n)/SR; w = sum(np.sin(2*np.pi*f*(1+.03*rng.standard_normal())*t)*np.exp(-t/d)*a for f, d, a in ((118, .05, .8), (205, .035, .5), (340, .02, .25)))[:, None]; step('step_wood', i, 'Stone', .5, 80, 2000, .18, w.astype(np.float32))
    m = sum(np.sin(2*np.pi*f*(1+.02*rng.standard_normal())*t)*np.exp(-t/d)*a for f, d, a in ((233, .10, .28), (611, .06, .16), (1270, .035, .09), (2105, .02, .05)))[:, None]; step('step_metal', i, 'Stone', .5, 75, 3800, .25, m.astype(np.float32))
for k in ('step_stone', 'step_sand', 'step_wood', 'step_metal'): man[k] = 6
# explosion: slowed gunshot + pressure wave + falling debris
rock = [load(f, True) for f in sorted(glob.glob(f'{src}/bfh/*rock_falling*.ogg'))]; base = sorted(glob.glob(f'{out}/rifle_near*.ogg'))
for i in range(3):
    N = int(3.6*SR); a = pad(pitch(load(base[i % len(base)], True), .34+.03*i), N); b = noise(N, 24, 95)*env(N, .34); c = noise(N, 90, 1400)*env(N, .16); d = np.zeros((N, 1), np.float32)
    for j in range(5): r = rock[(i*3+j) % len(rock)]; s = int((.35+.33*j+.1*rng.random())*SR); e = min(N, s+len(r)); d[s:e] += r[:e-s]/np.abs(r).max()*(.30-.045*j)
    save(f'boom{i}', fade(drive(a/np.abs(a).max()+b/np.abs(b).max()*1.1+c/np.abs(c).max()*.8, 2.6)+d, o=.8))
man['boom'] = 3
a = pitch(load(sorted(glob.glob(f'{out}/pistol_near*.ogg'))[0], True), .62); b = noise(len(a), 1500, 9000)*env(len(a), .03); save('bang0', fade(drive(a/np.abs(a).max()+b/np.abs(b).max(), 3.5), o=.3)); man['bang'] = 1
N = int(.07*SR); t = np.arange(N)/SR
for i in range(3): c = np.where(t < .0007*(1+.2*i), 1-t/.00035/(1+.2*i), 0)[:, None].astype(np.float32); c = c+noise(N, 2500, 12000)*env(N, .006)*.25; save(f'crack{i}', fade(c, .00005, .03))
man['crack'] = 3
def group(tag, pat, ln=1.4, pk=.85):
    f = sorted(glob.glob(f'{src}/bfh/{pat}'))
    for i, p in enumerate(f): save(f'{tag}{i}', fade(load(p, True)[:int(ln*SR)], o=.12), pk)
    man[tag] = len(f)
group('wood_break', '*wood_breaking*'); group('wood_fall', '*wood_falling*'); group('rock_break', '*rock_breaking*'); group('rock_fall', '*rock_falling*')
h = load(f'{src}/heart_slow.wav', True); o = onsets(h, .3, .5); print('heart', [round(x/SR, 2) for x in o]); s = o[1] if len(o) > 1 else int(np.argmax(np.abs(h[:int(1.2*SR)]))); save('heart0', fade(filt(h[max(0, s-int(.02*SR)):s+int(.55*SR)], 25, 220), .005, .15)); man['heart'] = 1
b = load(f'{src}/breath.ogg', True); print('breath len', len(b)/SR); save('breath0', fade(b, .05, .1), .8); man['breath'] = 1
p = load(f'{src}/pain.wav', True); m = np.abs(p[:, 0]); w = int(.02*SR); e = m[:len(m)//w*w].reshape(-1, w).max(1); on = e > .06*e.max(); segs = []; st = None; quiet = 0
for i, x in enumerate(on):
    if x: st = i if st is None else st; quiet = 0
    elif st is not None:
        quiet += 1
        if quiet > 9: segs.append((st*w, (i-8)*w)); st = None; quiet = 0
segs = [(a, b) for a, b in segs if .15*SR < b-a < 1.6*SR]; print('pain', len(segs), [round((b-a)/SR, 2) for a, b in segs]); short = [s for s in segs if s[1]-s[0] < .7*SR][:6]; long = sorted([s for s in segs if s[1]-s[0] >= .6*SR], key=lambda s: s[0]-s[1])[:4]
for t, L in (('pain', short), ('death', long)):
    for i, (a, b) in enumerate(L): save(f'{t}{i}', fade(p[max(0, a-400):b+1200], .004, .08), .85)
    man[t] = len(L)
json.dump(man, open(out+'/manifest.json', 'w')); print(man); print('KB', sum(os.path.getsize(f) for f in glob.glob(out+'/*'))//1024)
