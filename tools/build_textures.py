# build_textures.py <rawDir> <outDir>: re-encodes the surface textures; normal maps stay JPEG to avoid chroma loss.
import sys, os, shutil, math, random
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
import numpy as np
raw, out = sys.argv[1:3]
def job(a):
    s, d = a; os.makedirs(os.path.dirname(d), exist_ok=True)
    if d.endswith('.jpg'): shutil.copyfile(s, d)
    else: Image.open(s).convert('RGB').save(d, quality=86, method=2)
def tnoise(n, f, rng):  # tileable value noise
    g = rng.random((f, f)); x = np.linspace(0, f, n, endpoint=False); i = x.astype(int); t = x-i; t = t*t*(3-2*t); j = (i+1) % f
    a = g[np.ix_(i, i)]*(1-t)+g[np.ix_(i, j)]*t; b = g[np.ix_(j, i)]*(1-t)+g[np.ix_(j, j)]*t
    return a*(1-t[:, None])+b*t[:, None]
def fbm(n, f, o, rng): return sum(tnoise(n, f*2**k, rng)*.5**k for k in range(o))/sum(.5**k for k in range(o))
def norm(h, s):
    dx = (np.roll(h, -1, 1)-np.roll(h, 1, 1))*s; dy = (np.roll(h, -1, 0)-np.roll(h, 1, 0))*s
    l = np.sqrt(dx*dx+dy*dy+1); return np.stack([-dx/l, dy/l, 1/l], -1)*.5+.5
def save(a, p): Image.fromarray((np.clip(a, 0, 1)*255).astype(np.uint8)).save(p)
def generated():
    d = out+'/gen'; os.makedirs(d, exist_ok=True); rng = np.random.default_rng(7); n = 1024
    save(np.stack([fbm(512, 4, 6, rng), fbm(512, 8, 5, rng), fbm(512, 32, 3, rng)], -1), d+'/noise.png')
    # cloth: twill weave with a ripstop grid and a muted disruptive pattern
    y, x = np.mgrid[0:n, 0:n]; tw = .5+.5*np.sin((x+y)*2*np.pi/8); rip = ((x % 64 < 5) | (y % 64 < 5)).astype(float)
    h = tw*.5+rip*.5+fbm(n, 16, 4, rng)*.6; save(norm(h, 1.1), d+'/cloth_nor.png')
    A, B = fbm(n, 4, 4, rng), fbm(n, 6, 4, rng); c = np.ones((n, n, 3))*[.235, .235, .185]
    c[A > .55] = [.165, .17, .13]; c[B > .60] = [.30, .28, .215]; c[(A < .40) & (B < .5)] = [.11, .11, .095]
    c *= (.78+.22*tw+.12*rip)[..., None]*(.8+.4*fbm(n, 8, 5, rng))[..., None]; save(c, d+'/cloth_diff.png')
    # glove: knit back
    k = np.abs(np.sin(x*np.pi/8))*np.abs(np.sin((y+4*((x//8) % 2))*np.pi/10)); save(norm(k*.9+fbm(n, 24, 4, rng)*.8, 1.0), d+'/knit_nor.png')
    # soft smoke puff and flash sprites
    m = 256; yy, xx = np.mgrid[0:m, 0:m]/(m-1)*2-1; r = np.hypot(xx, yy); s = np.clip(1-r, 0, 1)**1.3*np.clip(fbm(m, 4, 5, rng)*2.4-.55, 0, 1)
    save(np.dstack([np.ones((m, m, 3)), s]), d+'/smoke.png')
    # bullet hole decal: RGBA dark core with chipped ring, plus normal
    a = np.arctan2(yy, xx); w = sum(np.sin(a*q+p)*c for q, p, c in ((3, 1, .05), (7, 2, .04), (13, .5, .03), (21, 4, .02)))
    hole = np.clip((.13-r)/.03, 0, 1); chip = np.clip((.52+w*1.8-r)/.06, 0, 1); dust = np.clip(1-r, 0, 1)**2
    tone = .62*(1-hole)*(.75+.5*fbm(m, 16, 3, rng)); al = np.clip(np.maximum(hole, chip*.92), 0, 1); al = np.maximum(al, dust*.22)
    save(np.dstack([tone, tone*.985, tone*.95, al]), d+'/hole.png'); hh = np.clip((r-.1)/.42, 0, 1)*chip+(1-chip); save(norm(hh+fbm(m, 24, 3, rng)*.1*chip, 6), d+'/hole_nor.png')
    ho = np.clip((.17-r)/.03, 0, 1); ring = np.exp(-((r-.23)/.07)**2); save(np.dstack([.42*ring+.02]*3+[np.clip(ho+ring*.9, 0, 1)]), d+'/hole_metal.png')
    # muzzle flash: irregular star with a hot core
    fl = np.clip(1-r/(.32+.55*np.clip(np.cos(a*2.5+.6), 0, 1)**4+.18*np.abs(np.sin(a*4))), 0, 1)**1.4*(.6+.7*fbm(m, 8, 4, rng)); save(np.dstack([np.clip(fl*2, 0, 1), np.clip(fl*1.35, 0, 1), np.clip(fl*.8, 0, 1), np.clip(fl*1.6, 0, 1)]), d+'/flash.png')
if __name__ == '__main__':
    J = []
    for t in sorted(os.listdir(raw+'/tex')):
        for r in ('1k', '2k', '4k'):
            for k in ('diff', 'nor', 'arm'): J.append((f'{raw}/tex/{t}/{k}_{r}.jpg', f'{out}/{t}/{k}_{r}.' + ('jpg' if k == 'nor' else 'webp')))
    with ProcessPoolExecutor(8) as ex: list(ex.map(job, [j for j in J if not os.path.exists(j[1])]))
    generated(); print('textures', len(J))
