import { RAPIER, GROUP } from './physics.js';
import { clamp, damp } from './math.js';
export const STAND = 0, CROUCH = 1, PRONE = 2;
const R = .27, HEIGHT = [1.80, 1.22, .62], EYE = [1.66, 1.10, .34], SPEED = [3.8, 1.9, .7], SPRINT = 5.8, JUMP = 3.35;
/** One fixed-step character. Same code runs in the browser (prediction) and later on the server (authority). */
export class Mover {
  constructor(phys, p, yaw = 0) {
    this.phys = phys; const w = phys.world;
    this.body = w.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    this.col = w.createCollider(RAPIER.ColliderDesc.capsule(HEIGHT[0] / 2 - R, R).setCollisionGroups(GROUP.player), this.body); phys.meta.set(this.col.handle, { surface: 'soft', player: this });
    const c = this.ctl = w.createCharacterController(.02); c.enableAutostep(.36, .12, false); c.setMaxSlopeClimbAngle(.9); c.setMinSlopeSlideAngle(.95); c.enableSnapToGround(.3); c.setSlideEnabled(true);
    this.s = { x: p[0], y: p[1], z: p[2], vx: 0, vy: 0, vz: 0, yaw, stance: STAND, eye: EYE[0], lean: 0, grounded: true, stamina: 1, sprinting: false, dist: 0, land: 0, speed: 0 }; this.h = HEIGHT[0]; this._sync();
  }
  _sync() { const p = { x: this.s.x, y: this.s.y + this.h / 2, z: this.s.z }; this.body.setTranslation(p, true); this.body.setNextKinematicTranslation(p); this.col.setTranslation(p); }
  _fits(h) { return !this.phys.world.intersectionWithShape({ x: this.s.x, y: this.s.y + .05 + h / 2, z: this.s.z }, { x: 0, y: 0, z: 0, w: 1 }, new RAPIER.Capsule(Math.max(.01, h / 2 - R - .03), R - .02), undefined, GROUP.moveQuery, this.col); }
  setStance(n) { if (n === this.s.stance) return true; if (HEIGHT[n] > this.h && !this._fits(HEIGHT[n])) return false; this.s.stance = n; this.h = HEIGHT[n]; this.col.setHalfHeight(Math.max(.01, this.h / 2 - R)); this._sync(); return true; }
  /** cmd: { x: strafe -1..1, z: forward -1..1, yaw, sprint, jump, stance, lean, slow } ; limits: { maxSpeed, noJump, noSprint } for injuries. */
  step(cmd, dt, limits = {}) {
    const s = this.s; s.yaw = cmd.yaw; s.land = 0;
    if (cmd.stance !== undefined) this.setStance(cmd.stance);
    let mx = clamp(cmd.x, -1, 1), mz = clamp(cmd.z, -1, 1); const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
    const wantSprint = cmd.sprint && mz > .5 && s.stance === STAND && !limits.noSprint && s.stamina > (s.sprinting ? 0 : .2) && !cmd.slow; s.sprinting = wantSprint && s.grounded | 0 ? true : wantSprint && s.sprinting;
    s.stamina = clamp(s.stamina + (s.sprinting ? -dt / 9 : dt / 7), 0, 1);
    let sp = s.sprinting ? SPRINT : SPEED[s.stance]; if (mz < 0) sp *= .75; sp *= 1 - .15 * Math.abs(mx); if (limits.pace) sp *= limits.pace; if (cmd.slow) sp *= .5; if (limits.maxSpeed) sp = Math.min(sp, limits.maxSpeed); if (s.sprinting) mx *= .35;
    const sy = Math.sin(s.yaw), cy = Math.cos(s.yaw), tx = (mx * cy - mz * sy) * sp, tz = (-mx * sy - mz * cy) * sp, k = s.grounded ? (l > .01 ? (s.vx * tx + s.vz * tz < 0 ? 24 : 12) : 16) : .8; /* pressing the opposite key stops at once */
    s.vx = damp(s.vx, tx, k, dt); s.vz = damp(s.vz, tz, k, dt);
    if (s.grounded && cmd.jump && s.stance !== PRONE && !limits.noJump && s.stamina > .12) { if (s.stance === CROUCH) this.setStance(STAND); s.vy = JUMP; s.grounded = false; s.stamina -= .12; this.ctl.disableSnapToGround(); } else if (s.vy <= 0) this.ctl.enableSnapToGround(.3);
    s.vy = s.grounded && s.vy <= 0 ? 0 : s.vy - 9.81 * dt; // ground snapping handles slopes; pushing down makes the capsule stick
    this.ctl.computeColliderMovement(this.col, { x: s.vx * dt, y: s.vy * dt, z: s.vz * dt }, undefined, GROUP.moveQuery);
    const m = this.ctl.computedMovement(), was = s.grounded, fall = s.vy; s.x += m.x; s.y += m.y; s.z += m.z; s.grounded = this.ctl.computedGrounded() && s.vy <= .01;
    if (s.grounded) { if (!was && fall < -2) s.land = -fall; s.vy = 0; } else if (s.vy > 0 && m.y < s.vy * dt * .3) s.vy = 0;
    const hs = Math.hypot(m.x, m.z) / dt; if (hs < Math.hypot(s.vx, s.vz) * .6) { s.vx = m.x / dt; s.vz = m.z / dt; } // hit a wall: lose the speed into it
    s.speed = hs; if (s.grounded) s.dist += hs * dt;
    let lean = s.stance === PRONE || s.sprinting ? 0 : clamp(cmd.lean ?? 0, -1, 1); // lean only as far as the wall allows
    if (lean) { const e = { x: s.x, y: s.y + EYE[s.stance], z: s.z }, d = { x: cy * Math.sign(lean), y: 0, z: -sy * Math.sign(lean) }, h = this.phys.ray(e, d, .62); if (h) lean *= clamp((h.t - .24) / .38, 0, 1); }
    s.lean = damp(s.lean, lean, 10, dt); s.eye = damp(s.eye, EYE[s.stance], s.stance === PRONE ? 5 : 9, dt); this._sync();
  }
  /** Eye position including lean. */
  eye(s = this.s) { return { x: s.x + Math.cos(s.yaw) * s.lean * .36, y: s.y + s.eye - Math.abs(s.lean) * .07, z: s.z - Math.sin(s.yaw) * s.lean * .36 }; }
  dispose() { this.phys.world.removeCharacterController(this.ctl); this.phys.world.removeRigidBody(this.body); }
}
