function ricochetVelocity(vx, vz, nx, nz, remaining) {
  const dot = vx * nx + vz * nz;
  if (dot >= -1e-8) return { type: 'ignore', vx, vz, remaining };
  if (remaining <= 0) return { type: 'exhausted', vx, vz, remaining: 0 };
  return {
    type: 'bounce',
    vx: vx - 2 * dot * nx,
    vz: vz - 2 * dot * nz,
    remaining: remaining - 1,
  };
}

// Hero powers where the hero stands still for the whole effect also lock the player's movement.
// Matheus spins in place to aim the sun ray, so he stands still too.
const MOVEMENT_LOCKING_SPECIALS = ['var', 'embarrass', 'sunray', 'guitar'];
function specialLocksMovement(kind, remaining) {
  return remaining > 0 && MOVEMENT_LOCKING_SPECIALS.includes(kind);
}
// Hero powers that make the hero immune while they last: no damage, knockback or status reaches them.
// Matheusinho is inside the sedan for the whole power (Vitor's rule).
const IMMUNE_SPECIALS = ['sedan'];
function heroPowerImmune(kind, remaining) {
  return remaining > 0 && IMMUNE_SPECIALS.includes(kind);
}

// World direction (camera looks north) towards the closest screen edge, used to send enemies off-screen.
function nearestScreenExit(sx, sy, width, height) {
  const exits = [
    { distance: sx, x: -1, z: 0 },
    { distance: width - sx, x: 1, z: 0 },
    { distance: sy, x: 0, z: -1 },
    { distance: height - sy, x: 0, z: 1 },
  ];
  const best = exits.reduce((a, b) => (b.distance < a.distance ? b : a));
  return { x: best.x, z: best.z };
}
// The hero power is ready after this many consecutive seconds without taking damage (the HUD counts them down):
// 20 s in the story mode (campaign, co-op, Pool Party) and 40 s in the battle royale.
const HERO_POWER_CHARGE = { story: 20, br: 40 };
function heroPowerChargeTime(royale) { return royale ? HERO_POWER_CHARGE.br : HERO_POWER_CHARGE.story; }
// The hero power only charges while a fight is actually happening: never in the hub, shops,
// fountains, boon menus or once a room is cleared. The training dummy does not count as a fight.
function heroPowerCharges({ state, begun, cleared, hostiles, pending }) {
  return state === 'play' && begun && !cleared && (hostiles > 0 || pending > 0);
}

// Distance from a point to the segment A-B on the ground plane (used by the fishing-rod whip).
function segmentDistance(px, pz, ax, az, bx, bz) {
  const sx = bx - ax, sz = bz - az, lenSq = sx * sx + sz * sz;
  const k = lenSq ? Math.max(0, Math.min(1, ((px - ax) * sx + (pz - az) * sz) / lenSq)) : 0;
  return Math.hypot(px - (ax + sx * k), pz - (az + sz * k));
}

// Ber's pizza dough: an outward spiral around the launch point. `u` is seconds since launch.
const PIZZA_SPIRAL = { r0: 1.5, growth: 2.3, accel: 2.1, omega: 8.4, size0: 0.75, sizeGrowth: 0.4, sizeMax: 1.6, damage: 50 };
function pizzaSpiralPoint(u, angle0 = 0, o = PIZZA_SPIRAL) {
  const r = o.r0 + o.growth * u + o.accel * u * u, angle = angle0 + o.omega * u;
  return { r, angle, x: Math.sin(angle) * r, z: Math.cos(angle) * r, size: Math.min(o.sizeMax, o.size0 + o.sizeGrowth * u) };
}

// ---- Pool Party: two layers, the water surface and the pool floor ----
const POOL_DEPTH = 3.6;
// Things on different layers never touch. `both` (the DJ Polvo) reaches every layer; dry rooms have no layer at all.
function layersMeet(a, b) {
  if (!a || !b || a === 'both' || b === 'both') return true;
  return a === b;
}
// The camera stays on the player's layer and the world slides instead: `view` is 0 when the player is at the
// surface and 1 on the floor, so whatever sits on `layer` is drawn this much higher or lower.
function layerRenderOffset(view, layer, depth = POOL_DEPTH) {
  if (!layer) return 0;
  return (view - (layer === 'deep' ? 1 : 0)) * depth;
}
// Air lasts 9s on the floor and refills in ~1.4s at the surface.
const AIR = { drain: 1 / 9, refill: 1 / 1.4 };
function stepAir(air, deep, dt) {
  return deep ? Math.max(0, air - AIR.drain * dt) : Math.min(1, air + AIR.refill * dt);
}

// ---- Shadow Pedro's circuit board: a boomerang that flies out on one side and comes back on the other ----
// `u` runs 0 → 1 over the flight; `f` is the distance ahead of the launch point, `s` the sideways offset
// (positive = the thrower's right when `sign` is 1). Out along the right, back along the left: a closed loop.
const CIRCUIT_PATH = { len: 7.6, width: 2.5, dur: 1.05 };
function circuitBoardPoint(u, sign = 1, o = CIRCUIT_PATH) {
  const k = Math.max(0, Math.min(1, u));
  return { f: o.len * Math.sin(Math.PI * k), s: sign * o.width * Math.sin(2 * Math.PI * k) };
}

// ---- Luigi's green shells: `n` directions evenly spread around the circle, the first one where he faces ----
function shellDirections(face, n = 5) {
  return Array.from({ length: n }, (_, i) => {
    const a = face + i * 2 * Math.PI / n;
    return { angle: a, x: Math.sin(a), z: Math.cos(a) };
  });
}

// ---- Matheus' sun ray: does the reflected beam (from the bald head, along `angle`) touch a circle? ----
function beamHits(px, pz, angle, len, width, ex, ez, er) {
  const bx = px + Math.sin(angle) * len, bz = pz + Math.cos(angle) * len;
  return segmentDistance(ex, ez, px, pz, bx, bz) <= width + er;
}

// ---------- the Tia as an ally bot (end of the El Tigre phase) ----------
// Once El Reyna calls her in, the Tia walks and fights on her own: she picks the closest enemy near her that is
// still within `leash` of the player (so she never leaves the hero behind), walks up to it and swings her chancla.
// She cannot be hurt; without a target she follows the player a step behind.
const TIA_BOT = { speed: 6.6, sight: 13, leash: 9, reach: 1.75, arc: 2.1, dmg: 12, bossDmg: 9, knock: 3.5, cd: 0.7, swing: 0.24, follow: { side: 1.25, back: 1.1 } };
// `list` holds { x, z, r, boss? } candidates (alive, visible enemies). Returns the index of the one to fight, or -1.
function tiaPickTarget(tx, tz, px, pz, list, rules = TIA_BOT) {
  let best = -1, bestD = Infinity;
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (Math.hypot(e.x - px, e.z - pz) > rules.leash + e.r) continue;
    const d = Math.hypot(e.x - tx, e.z - tz) - e.r;
    if (d > rules.sight) continue;
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}
// What she does this frame against a target `d` away whose body radius is `r`.
function tiaAction(d, r, atkCd, rules = TIA_BOT) {
  if (d > rules.reach + r) return 'chase';
  return atkCd <= 0 ? 'swing' : 'wait';
}
// Whether an enemy stands inside her swing (in front of her, within reach).
function tiaSwingHits(face, dx, dz, r, rules = TIA_BOT) {
  const d = Math.hypot(dx, dz);
  if (d > rules.reach + r + 0.3) return false;
  if (d <= r) return true;
  let a = (Math.atan2(dx, dz) - face) % (Math.PI * 2);
  if (a > Math.PI) a -= Math.PI * 2; if (a < -Math.PI) a += Math.PI * 2;
  return Math.abs(a) <= rules.arc / 2 + 0.2;
}
