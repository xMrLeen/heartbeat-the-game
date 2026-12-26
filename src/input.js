/** Keyboard, mouse and pointer lock. Physical key codes, so it works on any keyboard layout. Ctrl is not used: Ctrl+W would close the tab. */
export class Input {
  constructor(canvas) {
    this.c = canvas; this.k = new Set(); this.dx = this.dy = this.wheel = 0; this.fire = this.ads = false; this.once = new Set(); this.locked = false; this.onLock = null;
    addEventListener('keydown', e => { if (!this.locked) return; if (e.code !== 'F11' && e.code !== 'F12') e.preventDefault(); if (!e.repeat) { this.k.add(e.code); this.once.add(e.code); } }); addEventListener('keyup', e => { this.k.delete(e.code); this.once.add('-' + e.code); }); addEventListener('blur', () => { this.k.clear(); this.fire = this.ads = false; });
    addEventListener('mousemove', e => { if (this.locked && performance.now() - this.since > 120) { this.dx += e.movementX; this.dy += e.movementY; } }); addEventListener('mousedown', e => { if (!this.locked) return; if (e.button === 0) this.fire = true; if (e.button === 2) this.ads = true; }); addEventListener('mouseup', e => { if (e.button === 0) this.fire = false; if (e.button === 2) this.ads = false; }); addEventListener('contextmenu', e => e.preventDefault()); addEventListener('wheel', e => { if (this.locked) this.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; this.since = performance.now(); this.dx = this.dy = 0; this.once.clear(); if (!this.locked) { this.k.clear(); this.fire = this.ads = false; } this.onLock?.(this.locked); });
  }
  async lock() { try { await this.c.requestPointerLock({ unadjustedMovement: true }); } catch { try { await this.c.requestPointerLock(); } catch { /* the user pressed Esc a moment ago; the next click works */ } } }
  down(c) { return this.k.has(c); } hit(c) { return this.once.delete(c); } scroll() { const w = this.wheel; this.wheel = 0; return w; } look() { const r = [this.dx, this.dy]; this.dx = this.dy = 0; return r; }
}
