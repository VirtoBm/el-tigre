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
const MOVEMENT_LOCKING_SPECIALS = ['var', 'embarrass'];
function specialLocksMovement(kind, remaining) {
  return remaining > 0 && MOVEMENT_LOCKING_SPECIALS.includes(kind);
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
