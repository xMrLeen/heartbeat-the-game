# build_sounds.py <downloadsDir> <outDir>: cuts, cleans and normalises the CC0 recordings into short OGG clips.
import sys, os, glob, json, zipfile
import numpy as np, soundfile as sf
src, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True); SR = 48000
def load(p):
    a, r = sf.read(p, always_2d=True, dtype='float32')
    if r != SR:
        if r % SR == 0:  # windowed-sinc low pass, then decimate
            k = r//SR; n = np.arange(-48, 49); h = np.sinc(n/k*.92)*np.hanning(97); h /= h.sum()
            a = np.stack([np.convolve(a[:, c], h, 'same')[::k] for c in range(a.shape[1])], 1)
        else:
            t = np.arange(int(len(a)*SR/r))*r/SR; a = np.stack([np.interp(t, np.arange(len(a)), a[:, c]) for c in range(a.shape[1])], 1)
    return a
def fade(a, i=.0005, o=.05):
    a = a.copy(); n, m = max(1, int(i*SR)), min(len(a), int(o*SR)); a[:n] *= np.linspace(0, 1, n)[:, None]; a[-m:] *= (np.linspace(1, 0, m)**2)[:, None]; return a
def save(n, a, peak=.9): a = a/max(1e-6, np.abs(a).max())*peak; sf.write(f'{out}/{n}.ogg', a, SR, format='OGG', subtype='VORBIS')
def onsets(a, th=.35, gap=.12):
    m = np.abs(a).max(1); h = int(.005*SR); e = m[:len(m)//h*h].reshape(-1, h).max(1); g = int(gap/.005); t = th*e.max()
    return [i*h for i in range(1, len(e)) if e[i] > t and e[max(0, i-g):i].max(initial=0) < t*.6]
man = {}
ak = glob.glob(src+'/sfx/x/*/AK-47')[0]
def shots(f, tag, length):
    a = load(f'{ak}/{f}.wav'); os_ = onsets(a); k = 0
    for i, s in enumerate(os_):
        e = min(len(a), int(s+length*SR), (os_[i+1]-int(.05*SR)) if i+1 < len(os_) else len(a))
        if e-s < .9*SR: continue
        save(f'{tag}{k}', fade(a[max(0, s-int(.002*SR)):e], o=.4)); k += 1
    man[tag] = k; print(tag, k, [round(x/SR, 2) for x in os_])
shots('C_28P', 'ak_near', 2.2); shots('C_31P', 'ak_far', 2.6)
fs = sorted(glob.glob(src+'/fant/x/**/flac/*.flac', recursive=True)) or sorted(glob.glob(src+'/fant/x/**/*.ogg', recursive=True))
for tag, key in (('step_stone', 'Stone'), ('step_sand', 'Sand')):
    k = 0
    for f in fs:
        if key in os.path.basename(f): save(f'{tag}{k}', fade(load(f).mean(1, keepdims=True)[:int(.6*SR)]), .7); k += 1
    man[tag] = k
z = zipfile.ZipFile(src+'/mw/a.zip'); os.makedirs(src+'/mw/x', exist_ok=True)
names = [n for n in z.namelist() if n.lower().endswith(('.ogg', '.wav', '.flac'))]
for n in names: open(f'{src}/mw/x/{os.path.basename(n)}', 'wb').write(z.read(n))
info = {}
for n in sorted(os.listdir(src+'/mw/x')):
    a = load(f'{src}/mw/x/{n}').mean(1, keepdims=True); m = np.abs(a[:, 0]); nz = np.nonzero(m > .02*m.max())[0]; a = a[nz[0]:nz[-1]+1]
    S = np.abs(np.fft.rfft(a[:, 0])); info[n] = (round(len(a)/SR, 2), int((S*np.fft.rfftfreq(len(a), 1/SR)).sum()/S.sum()), len(onsets(a, .3, .05)))
    globals().setdefault('MW', {})[n] = a
for n, v in info.items(): print(n, v)
def pick(tag, keys, ln=1.2, pk=.8):
    k = 0
    for n in sorted(MW):
        if any(n.startswith(q) for q in keys): save(f'{tag}{k}', fade(MW[n][:int(ln*SR)], o=.08), pk); k += 1
    man[tag] = k
pick('metal_hit', ['metal_hit'], 1.0); pick('wood_hit', ['wood_hit'], .7); pick('lock', ['lock_open', 'metal_close', 'metal_open'], .8); pick('spring', ['metal_spring'], .6); pick('slam', ['metal_slam'], .9); pick('tools', ['tools'], .5)
json.dump(man, open(out+'/manifest.json', 'w')); print(man)
