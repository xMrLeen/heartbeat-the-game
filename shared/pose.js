import { clamp, lerp, smooth } from './math.js';
/** One skeleton for everything: the visible soldier is bent into this pose and bullets are tested against the same joints. */
export const BONES = { thigh: .44, shin: .43, upper: .285, fore: .265, hipW: .095, shoulderW: .185 };
const P = (x, y, z) => ({ x, y, z }), L = (a, b, t) => P(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t)), add = (a, b) => P(a.x + b.x, a.y + b.y, a.z + b.z), sub = (a, b) => P(a.x - b.x, a.y - b.y, a.z - b.z), mul = (a, s) => P(a.x * s, a.y * s, a.z * s), len = a => Math.hypot(a.x, a.y, a.z), dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
/** Middle joint of a two-bone limb from a to b, bent towards `pole`. b is pulled in when out of reach. */
function ik(a, b, l1, l2, pole) {
  let d = sub(b, a), D = len(d) || 1e-4; const u = mul(d, 1 / D), max = (l1 + l2) * .998; if (D > max) { D = max; b = add(a, mul(u, D)); }
  const c = clamp((l1 * l1 + D * D - l2 * l2) / (2 * D), -l1, l1), h = Math.sqrt(Math.max(0, l1 * l1 - c * c)); let q = sub(pole, mul(u, dot(pole, u))); const ql = len(q) || 1; q = mul(q, 1 / ql); return [add(add(a, mul(u, c)), mul(q, h)), b];
}
/** Where the weapon is held: distance of the gun's origin from the eye along the aim, and of the support hand from that origin. */
export const HOLD = { rifle: [.345, .055, -.115], sniper: [.36, .09, -.115], smg: [.47, -.15, -.10], pistol: [.57, -.15, -.10], melee: [.42, 0, 0] };
/**
 * Joints in local space (origin at the feet, -Z forward, +X right, not yet turned by yaw).
 * s: { eye, pitch, lean, speed, dist, vx, vz, yaw, sprinting, grounded, gait, kind, act, dead }
 */
export function localPose(s) {
  const k = smooth((1.66 - s.eye) / .56), pr = smooth((1.10 - s.eye) / .76), pitch = clamp(s.pitch ?? 0, -1.2, 1.2), lean = s.lean ?? 0, sp = s.speed ?? 0, run = s.sprinting ? 1 : 0;
  const cy = Math.cos(s.yaw ?? 0), sy = Math.sin(s.yaw ?? 0), mvx = ((s.vx ?? 0) * cy - (s.vz ?? 0) * sy), mvz = ((s.vx ?? 0) * sy + (s.vz ?? 0) * cy), ml = Math.hypot(mvx, mvz), mx = ml > .1 ? mvx / ml : 0, mz = ml > .1 ? mvz / ml : 0;
  const stride = run ? 1.25 : k > .5 ? .7 : .98, ph = (s.dist ?? 0) / stride * Math.PI, A = Math.min(.44, sp * .155) * (1 - k * .25), limp = s.gait === -1 || s.gait === 1 ? s.gait : 0, dip = limp ? Math.max(0, Math.sin(ph + (limp < 0 ? 0 : Math.PI))) * .07 * Math.min(1, sp) : 0;
  // upright: standing to crouching
  const bob = Math.abs(Math.cos(ph)) * .03 * Math.min(1, sp / 3), hipY = lerp(.93, .52, k) - bob - dip, bend = lerp(.10, .34, k) + run * .22, twist = Math.sin(ph) * .10 * Math.min(1, sp / 3) * (1 - k * .5);
  const pel = P(-lean * .02, hipY, lerp(.02, .12, k)), chestDir = P(Math.sin(lean * .42) + (limp * dip * 1.4), Math.cos(bend) * Math.cos(lean * .42), -Math.sin(bend)), chest = add(pel, mul(chestDir, .46)), neck = add(chest, mul(chestDir, .09)), head = add(neck, P(chestDir.x * .1, .13, -.055 - Math.sin(bend) * .04));
  const J = { pelvis: pel, chest, neck, head };
  const foot = (side, off) => { // side -1 left, +1 right
    const p = ph + (side > 0 ? Math.PI : 0), hurt = limp === side, a = A * (hurt ? .6 : 1), lift = Math.max(0, Math.sin(p)) * Math.min(.22, .03 + sp * .035) * (hurt ? .35 : 1) * (sp > .15 ? 1 : 0), c = Math.cos(p) * a * (sp > .15 ? 1 : 0);
    const st = side < 0 ? P(-.12 - k * .03, 0, lerp(-.10, -.26, k)) : P(.13 + k * .05, 0, lerp(.14, .36, k)); const still = clamp(1 - sp / 1.2, 0, 1); return P(lerp(side * .11, st.x, still) + mx * c, .085 + lift + off, lerp(.02, st.z, still) + mz * c);
  };
  const air = s.grounded === false ? .16 : 0, legs = side => { const hip = add(pel, P(side * BONES.hipW, -.03, 0)), f0 = foot(side, 0), f = side > 0 && k > .5 ? P(f0.x, lerp(f0.y, .11, k), f0.z) : add(f0, P(0, air * (side < 0 ? 1.4 : .7), side * air * .6)), pole = P(side * .22, side > 0 ? lerp(0, -.9, k * clamp(1 - sp, 0, 1)) : 0, -1), [kn, an] = ik(hip, f, BONES.thigh, BONES.shin, pole); return [hip, kn, an, add(an, P(side * .03, -.05, -.17))]; };
  [J.hipL, J.kneeL, J.ankleL, J.toeL] = legs(-1); [J.hipR, J.kneeR, J.ankleR, J.toeR] = legs(1);
  const right = P(Math.cos(twist), -Math.sin(lean * .42), Math.sin(twist)); J.shL = add(add(chest, mul(right, -BONES.shoulderW)), P(0, .01, 0)); J.shR = add(add(chest, mul(right, BONES.shoulderW)), P(0, .01, 0));
  if (pr > .001) { // lying: head forward, propped on the elbows; crawling pulls the limbs alternately
    const c = Math.sin(ph * .8) * Math.min(1, sp / .4), Q = { pelvis: P(0, .13, .42), chest: P(0, .24, -.02), neck: P(0, .29, -.10), head: P(0, .36, -.20), shL: P(-.18, .23, -.03 - c * .04), shR: P(.18, .23, -.03 + c * .04) };
    Object.assign(Q, { hipL: P(-.095, .12, .44), hipR: P(.095, .12, .44), kneeL: P(-.19 - Math.max(0, c) * .12, .09, .86 - Math.max(0, c) * .22), kneeR: P(.19 + Math.max(0, -c) * .12, .09, .86 - Math.max(0, -c) * .22) });
    Q.ankleL = P(-.23, .09, 1.27 - Math.max(0, c) * .20); Q.ankleR = P(.23, .09, 1.27 - Math.max(0, -c) * .20); Q.toeL = add(Q.ankleL, P(-.06, -.05, .15)); Q.toeR = add(Q.ankleR, P(.06, -.05, .15)); for (const j in Q) J[j] = L(J[j], Q[j], pr);
  }
  // weapon: along the aim from the shoulder, lowered while running or busy
  const H = HOLD[s.kind] ?? HOLD.rifle, low = clamp(run + (s.low ?? 0), 0, 1), pi = pitch - low * .55, f = P(Math.sin(low * .7) * -Math.cos(pi), Math.sin(pi), -Math.cos(pi) * Math.cos(low * .7)), up = P(0, Math.cos(pi), Math.sin(pi)), base = add(J.head, add(mul(up, -.075 - low * .16), P(.045, 0, 0))); J.aim = f; J.gun = add(base, mul(f, H[0])); J.up = up;
  const gr = add(J.gun, add(mul(f, -.155), mul(up, -.075))); let sup = add(J.gun, add(add(mul(f, H[1]), mul(up, H[2])), P(s.kind === 'rifle' || s.kind === 'sniper' ? -.062 : -.05, 0, 0))); if (s.kind === 'melee') sup = add(J.chest, P(-.16, -.05, -.28)); if (s.act) sup = add(J.chest, P(-.04 + Math.sin((s.t ?? 0) * 5) * .04, -.16, -.24));
  [J.elR, J.haR] = ik(J.shR, gr, BONES.upper, BONES.fore, P(.55, -1, .25)); [J.elL, J.haL] = ik(J.shL, sup, BONES.upper, BONES.fore, P(-.45, -1, .1)); return J;
}
/** Turns a local pose into the world. */
export function worldPose(s) { const J = localPose(s), c = Math.cos(s.yaw), n = Math.sin(s.yaw); for (const k in J) { const p = J[k], o = k === 'aim' || k === 'up' ? P(0, 0, 0) : s; J[k] = P(p.x * c + p.z * n + o.x, p.y + o.y, -p.x * n + p.z * c + o.z); } return J; }
// Capsules of the hit zones: [zone, from, to, radius]
const HIT = [['head', 'neck', 'head', .105, .06], ['torso', 'pelvis', 'chest', .165, 0], ['torso', 'shL', 'shR', .115, 0], ['armL', 'shL', 'elL', .058, 0], ['armL', 'elL', 'haL', .048, 0], ['armR', 'shR', 'elR', .058, 0], ['armR', 'elR', 'haR', .048, 0], ['legL', 'hipL', 'kneeL', .082, 0], ['legL', 'kneeL', 'ankleL', .062, 0], ['legR', 'hipR', 'kneeR', .082, 0], ['legR', 'kneeR', 'ankleR', .062, 0], ['footL', 'ankleL', 'toeL', .055, 0], ['footR', 'ankleR', 'toeR', .055, 0]];
/** Ray against a capsule: distance or -1. */
function rayCap(o, d, a, b, r) {
  const ba = sub(b, a), oa = sub(o, a), bb = dot(ba, ba), bd = dot(ba, d), bo = dot(ba, oa), dO = dot(d, oa), oo = dot(oa, oa), A = bb - bd * bd, B = bb * dO - bo * bd, C = bb * oo - bo * bo - r * r * bb; let h = B * B - A * C;
  if (h >= 0 && A > 1e-9) { const t = (-B - Math.sqrt(h)) / A, y = bo + t * bd; if (y > 0 && y < bb) return t; const oc = y <= 0 ? oa : sub(o, b), b2 = dot(d, oc), c2 = dot(oc, oc) - r * r; h = b2 * b2 - c2; if (h > 0) return -b2 - Math.sqrt(h); } else if (A <= 1e-9) { const oc = bd > 0 ? oa : sub(o, b), b2 = dot(d, oc), c2 = dot(oc, oc) - r * r; h = b2 * b2 - c2; if (h > 0) return -b2 - Math.sqrt(h); } return -1;
}
/** Zone hit by a ray, or null. Arms do not shield the body: a round that goes through an arm into the head or chest counts there. */
export function rayBody(s, o, d, max) {
  // cheap reject: distance of the ray to the middle of the body
  const m = sub(P(s.x, s.y + s.eye * .5, s.z), o), t = clamp(dot(m, d), 0, max); if (len(sub(m, mul(d, t))) > 1.45) return null; const J = worldPose(s); let best = null, vital = null;
  for (const [zone, a, b, r, ext] of HIT) { let B = J[b]; if (ext) { const u = sub(B, J[a]), l = len(u) || 1; B = add(B, mul(u, ext / l)); } const h = rayCap(o, d, J[a], B, r); if (h < 0 || h > max) continue; if (!best || h < best.t) best = { t: h, zone }; if ((zone === 'head' || zone === 'torso') && (!vital || h < vital.t)) vital = { t: h, zone }; } if (!best) return null; if (vital && best.zone.startsWith('arm')) best.zone = vital.zone; best.point = add(o, mul(d, best.t)); return best;
}
/** Points used to judge how exposed somebody is (sight, explosions). */
export const VITALS = [['head', 'head'], ['torso', 'chest'], ['torso', 'pelvis'], ['armL', 'elL'], ['armR', 'elR'], ['legL', 'kneeL'], ['legR', 'kneeR'], ['footL', 'ankleL'], ['footR', 'ankleR']];
