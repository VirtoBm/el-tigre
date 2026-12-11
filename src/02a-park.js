// ================= the plaza as a park (Montería) =================
// Seen from above, the real plaza is a dense wood with a paved court in a clearing, dirt paths winding
// between the trees, an avenue along the west side and houses packed around it. Every stretch of the
// campaign is built that way: a painted park floor, a belt of trees around the arena (dithered away
// around the hero so the canopy never hides the fight), the avenue with its cars and the facades beyond.
const PARK = {
  grass: ['#7aa44f', '#6f9a47', '#86ad58', '#92b35e', '#6a9144', '#80a955'],
  dry: ['#b3a067', '#c2ad70', '#a89a60'],
  litter: ['#5e8a3c', '#9a8a52', '#c4a870'],
  dirt: '#c9a775', dirtEdge: '#a8895b',
  court: '#5c6065', courtJoint: '#6b7075', courtLight: '#6a6f74', courtRim: '#d9c7a3',
  walk: '#d4cab4', walkJoint: '#bfb49c', road: '#50555a', roadLine: '#e6e1d3', curb: '#b9ad95',
};
// How far the painted floor, the streets and the facades reach past the arena.
const PARK_MARGIN = 16;
const PARK_WEST = { walk: [4.0, 5.6], road: [5.6, 11.2], farWalk: [11.2, 12.6], facade: 12.8 };
const PARK_NORTH = { walk: [4.0, 5.2], road: [5.2, 7.8], farWalk: [7.8, 8.5], facade: 8.4 };
const PARK_EAST = { walk: [4.0, 5.7], facade: 5.9 };

// Court shape and size for a layout: the paved clearing in the middle of the room.
function parkCourt(layout, W, D) {
  const shape = layout.court || 'oval';
  if (shape === 'none') return null;
  // layouts with the small side court keep the clearing a little shorter so the two never touch
  return { shape, x: 0, z: -0.5, rx: W - 4.5, rz: layout.sideCourt ? D - 5 : D - 4 };
}
function parkPaintFloor(W, D, layout, exits, type, room) {
  const MG = PARK_MARGIN, S = 18;
  const cv = document.createElement('canvas'); cv.width = Math.ceil((2 * W + 2 * MG) * S); cv.height = Math.ceil((2 * D + 2 * MG) * S);
  const ctx = cv.getContext('2d'); ctx.setTransform(S, 0, 0, S, (W + MG) * S, (D + MG) * S);
  const x0 = -W - MG, x1 = W + MG, z0 = -D - MG, z1 = D + MG;
  const rect = (x, z, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, z, w, h); };
  const speck = (n, cols, x, z, w, h, sz = 0.4, alpha = 1) => { ctx.globalAlpha = alpha; for (let i = 0; i < n; i++) { ctx.fillStyle = cols[i % cols.length]; ctx.fillRect(x + Math.random() * w, z + Math.random() * h, sz * rand(0.6, 1.5), sz * rand(0.6, 1.5)); } ctx.globalAlpha = 1; };
  // A smooth stroke through a list of points (quadratic through the midpoints).
  const curve = (pts) => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1]; ctx.quadraticCurveTo(ax, az, (ax + bx) / 2, (az + bz) / 2); } const l = pts[pts.length - 1]; ctx.lineTo(l[0], l[1]); };
  const path = (pts, w) => { ctx.lineCap = 'round'; ctx.lineJoin = 'round'; curve(pts); ctx.lineWidth = w + 0.5; ctx.strokeStyle = PARK.dirtEdge; ctx.stroke(); curve(pts); ctx.lineWidth = w; ctx.strokeStyle = PARK.dirt; ctx.stroke(); };
  const disc = (x, z, r, c) => { ctx.beginPath(); ctx.arc(x, z, r, 0, TAU); ctx.fillStyle = c; ctx.fill(); };
  const shapePath = (c, inset = 0) => {
    const rx = c.rx - inset, rz = c.rz - inset; ctx.beginPath();
    if (c.shape === 'oval') { const n = 2.7, N = 80; for (let i = 0; i <= N; i++) { const a = i / N * TAU, co = Math.cos(a), si = Math.sin(a); const px = c.x + Math.sign(co) * Math.abs(co) ** (2 / n) * rx, pz = c.z + Math.sign(si) * Math.abs(si) ** (2 / n) * rz; i ? ctx.lineTo(px, pz) : ctx.moveTo(px, pz); } }
    else { const r = Math.max(0.3, 2.4 - inset), l = c.x - rx, t = c.z - rz, rgt = c.x + rx, b = c.z + rz; ctx.moveTo(l + r, t); ctx.arcTo(rgt, t, rgt, b, r); ctx.arcTo(rgt, b, l, b, r); ctx.arcTo(l, b, l, t, r); ctx.arcTo(l, t, rgt, t, r); }
    ctx.closePath();
  };
  // Paved area: sandstone rim, dark paving, joints and a few worn slabs.
  const pave = (fill, inset = 0.8) => {
    ctx.fillStyle = PARK.courtRim; ctx.fill();
    fill(inset); ctx.fillStyle = PARK.court; ctx.fill();
    ctx.save(); fill(inset); ctx.clip();
    ctx.strokeStyle = PARK.courtJoint; ctx.lineWidth = 0.07;
    for (let x = Math.ceil(x0 / 1.6) * 1.6; x < x1; x += 1.6) { ctx.beginPath(); ctx.moveTo(x, z0); ctx.lineTo(x, z1); ctx.stroke(); }
    for (let z = Math.ceil(z0 / 1.6) * 1.6; z < z1; z += 1.6) { ctx.beginPath(); ctx.moveTo(x0, z); ctx.lineTo(x1, z); ctx.stroke(); }
    ctx.globalAlpha = 0.5; ctx.fillStyle = PARK.courtLight;
    for (let i = 0; i < 70; i++) rect(Math.floor(rand(-W, W) / 1.6) * 1.6 + 0.05, Math.floor(rand(-D, D) / 1.6) * 1.6 + 0.05, 1.5, 1.5, PARK.courtLight);
    ctx.globalAlpha = 1; ctx.restore();
  };

  // 1. lawn with dry patches and leaf litter
  rect(x0, z0, x1 - x0, z1 - z0, PARK.grass[0]);
  speck(Math.round((x1 - x0) * (z1 - z0) * 1.6), PARK.grass, x0, z0, x1 - x0, z1 - z0, 0.5);
  ctx.globalAlpha = 0.32; for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.ellipse(rand(x0, x1), rand(z0, z1), rand(2, 5), rand(1.2, 3), rand(0, Math.PI), 0, TAU); ctx.fillStyle = pick(PARK.dry); ctx.fill(); } ctx.globalAlpha = 1;
  speck(500, PARK.litter, x0, z0, x1 - x0, z1 - z0, 0.25, 0.55);

  // 2. streets around the park
  const walk = (x, z, w, h) => { rect(x, z, w, h, PARK.walk); ctx.strokeStyle = PARK.walkJoint; ctx.lineWidth = 0.05; ctx.globalAlpha = 0.6; for (let v = Math.ceil(x / 1.2) * 1.2; v < x + w; v += 1.2) { ctx.beginPath(); ctx.moveTo(v, z); ctx.lineTo(v, z + h); ctx.stroke(); } for (let v = Math.ceil(z / 1.2) * 1.2; v < z + h; v += 1.2) { ctx.beginPath(); ctx.moveTo(x, v); ctx.lineTo(x + w, v); ctx.stroke(); } ctx.globalAlpha = 1; };
  const dashed = (ax, az, bx, bz) => { ctx.setLineDash([1.6, 1.4]); ctx.lineWidth = 0.14; ctx.strokeStyle = PARK.roadLine; ctx.beginPath(); ctx.moveTo(ax, az); ctx.lineTo(bx, bz); ctx.stroke(); ctx.setLineDash([]); };
  const zebra = (x, z, w, h, along = 'z') => { ctx.fillStyle = PARK.roadLine; if (along === 'z') for (let v = z + 0.3; v < z + h - 0.3; v += 0.8) ctx.fillRect(x, v, w, 0.4); else for (let v = x + 0.3; v < x + w - 0.3; v += 0.8) ctx.fillRect(v, z, 0.4, h); };
  const west = PARK_WEST, north = PARK_NORTH, east = PARK_EAST;
  // west: the avenue (two lanes), with sidewalks on both sides
  walk(-W - west.walk[1], z0, west.walk[1] - west.walk[0], z1 - z0);
  rect(-W - west.road[1], z0, west.road[1] - west.road[0], z1 - z0, PARK.road);
  walk(-W - west.farWalk[1], z0, west.farWalk[1] - west.farWalk[0], z1 - z0);
  dashed(-W - (west.road[0] + west.road[1]) / 2, z0, -W - (west.road[0] + west.road[1]) / 2, z1);
  // north: a narrower street between the trees and the houses (or the school)
  walk(-W - west.walk[1], -D - north.walk[1], x1 + W + west.walk[1], north.walk[1] - north.walk[0]);
  rect(-W - west.road[0], -D - north.road[1], x1 + W + west.road[0], north.road[1] - north.road[0], PARK.road);
  walk(-W - west.road[0], -D - north.farWalk[1], x1 + W + west.road[0], north.farWalk[1] - north.farWalk[0]);
  dashed(-W - west.road[0], -D - (north.road[0] + north.road[1]) / 2, x1, -D - (north.road[0] + north.road[1]) / 2);
  for (const ex of exits) zebra(ex.x - 1.7, -D - north.road[1], 3.4, north.road[1] - north.road[0]);
  if (type === 'boss' || type === 'army') zebra(-2.6, -D - north.road[1], 5.2, north.road[1] - north.road[0]);
  // east: sidewalk, then the houses
  walk(W + east.walk[0], z0, east.walk[1] - east.walk[0], z1 - z0);
  // south: the street the hero came from in the first stretch; later stretches continue into the park
  if (room === 0) { walk(-W - west.walk[1], D + 1.4, x1 + W + west.walk[1], 1.6); rect(-W - west.road[0], D + 3, x1 + W + west.road[0], z1 - D - 3, PARK.road); dashed(-W - west.road[0], D + 5.5, x1, D + 5.5); zebra(-2.2, D + 3, 4.4, 2.6); }

  // 3. dirt paths: from the south into the court (or winding through the wood), and out to every gate.
  // They are painted before the paving, so a trail ends at the court's rim instead of crossing it.
  const court = parkCourt(layout, W, D);
  const south = D + 9, cz = court ? court.z + court.rz : D - 2.5;
  const main = layout.trail ? layout.trail(W, D) : [[0, south], [0.3, D + 2], [-0.4, D - 1.5], [0, -D + 3.5]];
  if (court) path([[0, south], [0.2, D + 2.5], [-0.3, D - 1.2], [0, cz - 1]], 2.6); else path(main, 2.4);
  const top = court ? court.z - court.rz : main[main.length - 1][1], topX = court ? 0 : main[main.length - 1][0];
  for (const ex of exits) path([[topX + (ex.x - topX) * 0.12, top + 1], [topX + (ex.x - topX) * 0.55, (top - D) / 2 + 0.5], [ex.x, -D + 1.2], [ex.x, -D - 6]], 2.4);
  if (layout.sideCourt) {
    // the small round court in the south-west corner of the real plaza, with a trail on through the trees
    const sx = -(W - 5), sz = D - 3.2;
    path([[-1.2, D - 1], [-W * 0.3, D - 1.8], [sx + 1.5, sz]], 1.9);
    path([[sx, sz], [-(W - 2.2), sz - 4.5], [-(W - 2.6), -0.5]], 1.6);
    ctx.beginPath(); ctx.arc(sx, sz, 2.6, 0, TAU); pave((inset) => { ctx.beginPath(); ctx.arc(sx, sz, 2.6 - inset, 0, TAU); }, 0.6);
  }

  // 4. the paved court in the clearing
  if (court && court.shape !== 'cross') {
    shapePath(court); pave((inset) => shapePath(court, inset));
    // a lighter ring marks the middle of the court
    ctx.save(); shapePath(court, 0.8); ctx.clip();
    ctx.beginPath(); ctx.arc(court.x, court.z, 4.6, 0, TAU); ctx.lineWidth = 0.9; ctx.strokeStyle = PARK.courtRim; ctx.globalAlpha = 0.55; ctx.stroke(); ctx.globalAlpha = 1; ctx.restore();
  } else if (court) {
    // garden in a cross: two paved bands between the four flower beds, a round in the middle
    const bands = [{ shape: 'rect', x: 0, z: 0, rx: 4.3, rz: D - 3.6 }, { shape: 'rect', x: 0, z: 0, rx: W - 3, rz: 3.1 }];
    for (const b of bands) { shapePath(b); pave((inset) => shapePath(b, inset), 0.6); }
    disc(0, 0, 4.6, PARK.courtRim); disc(0, 0, 3.9, PARK.court);
  }
  // 5. landings: the stone step where the hero arrives, and one before every gate
  disc(0, D - 0.9, 2.7, PARK.walk); disc(0, D - 0.9, 2.3, PARK.curb); disc(0, D - 0.9, 2.1, PARK.walk);
  for (const ex of exits) { disc(ex.x, -D + 0.6, 2.4, PARK.walk); disc(ex.x, -D + 0.6, 2.0, PARK.curb); disc(ex.x, -D + 0.6, 1.8, PARK.walk); }
  // the school forecourt
  if (type === 'boss' || type === 'army') walk(-8, -D - north.farWalk[1] - 0.2, 16, 0.9);
  return cv;
}
function buildParkFloor(layout, exits, type, room) {
  const g = world.group;
  mk(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), '#8f8a76', 0, -0.06, 0, g, false);
  const cv = parkPaintFloor(W, D, layout, exits, type, room);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.96, metalness: 0 });
  const floor = mk(new THREE.PlaneGeometry(2 * W + 2 * PARK_MARGIN, 2 * D + 2 * PARK_MARGIN).rotateX(-Math.PI / 2), mat, 0, 0, 0, g, false);
  floor.userData.ownMat = true;
  return floor;
}

// ---------- trees ----------
// Broadleaf trees of the hot plains: a short trunk, a wide flat crown, now and then one in bloom
// (the pink and yellow of the robles and guayacanes).
function parkTree(g, x, z, s = 1, kind = 'broad') {
  const h = rand(2.4, 3.4) * s, bark = pick(['#6b4a32', '#7a5a3c', '#5e4530']);
  mk(CYL(0.2 * s, 0.32 * s, h, 7), bark, x, h / 2, z, g);
  for (let i = 0; i < 3; i++) { const a = rand(0, TAU); mk(BOX(0.14 * s, 0.3 * s, 0.6 * s), shade(bark, 0.9), x + Math.sin(a) * 0.32 * s, 0.14 * s, z + Math.cos(a) * 0.32 * s, g).rotation.y = a; }
  const greens = ['#4f8a3a', '#5b9a45', '#3e7a2e', '#6aa84f', '#47843b', '#5f9c3d'];
  const base = pick(greens), n = s > 1.25 ? 4 : 3;
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + rand(-0.5, 0.5), rr = i ? rand(0.5, 1.1) * s : 0;
    const c = mk(ICO(rand(1.35, 1.9) * s, 0), i ? shade(base, pick([0.86, 0.93, 1.07, 1.14])) : base, x + Math.sin(a) * rr, h + rand(0.4, 1.2) * s, z + Math.cos(a) * rr, g);
    c.scale.y = rand(0.58, 0.74); c.rotation.set(rand(0, TAU), rand(0, TAU), 0);
  }
  if (kind === 'flower') { const fc = pick(['#ff70a6', '#ffd166', '#f4a261', '#e0218a']); for (let i = 0; i < 7; i++) mk(ICO(0.24 * s, 0), fc, x + rand(-1.5, 1.5) * s, h + rand(1.1, 2.1) * s, z + rand(-1.5, 1.5) * s, g); }
}
const parkTreeMats = {};
// One vertex-coloured mesh for the belt and one for the trees inside the arena, with the Viking
// see-through so the crowns between the camera and the hero dissolve into a dither instead of hiding
// the fight; the trees in the arena open a wider hole, since enemies fight under them too.
function parkTreeMaterial(kind) {
  if (!parkTreeMats[kind]) {
    const uniforms = kind === 'inside' ? { uSeeP: vkSee.uSeeP, uSeeD: vkSee.uSeeD, uSeeR: { value: 4.4 } } : vkSee;
    const m = seeThrough(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 }), uniforms);
    m.customProgramCacheKey = () => 'seeThrough';
    parkTreeMats[kind] = m;
  }
  return parkTreeMats[kind];
}
function buildParkTrees(type, exits, inside, room) {
  const g = new THREE.Group(); world.group.add(g);
  const spots = [], step = 2.5;
  const gate = (x) => exits.some((ex) => Math.abs(x - ex.x) < 3.3);
  const school = type === 'boss' || type === 'army' ? 8.5 : 0;
  // west and east belts, two staggered rows
  for (const sx of [-1, 1]) for (let z = -D - 3.6; z <= D + 3.6; z += step) {
    spots.push([sx * (W + 1.5) + rand(-0.3, 0.3), z + rand(-0.5, 0.5), rand(1.05, 1.35)]);
    spots.push([sx * (W + 3.6) + rand(-0.3, 0.3), z + step / 2 + rand(-0.5, 0.5), rand(1.1, 1.5)]);
  }
  // north belt, open at the gates (and in front of the school)
  for (let x = -W - 1; x <= W + 1; x += step) {
    const xa = x + rand(-0.5, 0.5), xb = x + step / 2 + rand(-0.5, 0.5);
    if (!gate(xa) && Math.abs(xa) > school) spots.push([xa, -D - 1.7 + rand(-0.3, 0.3), rand(1.0, 1.3)]);
    if (!gate(xb) && Math.abs(xb) > school && xb <= W + 1) spots.push([xb, -D - 3.7 + rand(-0.3, 0.3), rand(1.1, 1.5)]);
  }
  // south belt: behind the plaza gate in the first stretch, around the path the hero walked otherwise.
  // Rows sit a little further back so their crowns never hang over the arena's edge.
  const southGap = room === 0 ? 6 : 2.8;
  for (let x = -W - 1; x <= W + 1; x += step) {
    const xa = x + rand(-0.5, 0.5), xb = x + step / 2 + rand(-0.5, 0.5);
    if (Math.abs(xa) > southGap) spots.push([xa, D + 3.0 + rand(-0.3, 0.3), rand(0.95, 1.2)]);
    if (Math.abs(xb) > southGap && xb <= W + 1) spots.push([xb, D + 5.0 + rand(-0.3, 0.3), rand(1.1, 1.45)]);
  }
  for (const [x, z, s] of spots) parkTree(g, x, z, s, Math.random() < 0.16 ? 'flower' : 'broad');
  bakeStatic(g);
  g.traverse((o) => { if (o.userData.baked) o.material = parkTreeMaterial('belt'); });
  if (inside.length) {
    const gi = new THREE.Group(); world.group.add(gi);
    for (const t of inside) parkTree(gi, t.x, t.z, t.s || rand(1.0, 1.15), t.flower || Math.random() < 0.25 ? 'flower' : 'broad');
    bakeStatic(gi);
    gi.traverse((o) => { if (o.userData.baked) o.material = parkTreeMaterial('inside'); });
  }
  return g;
}
// A tree inside the arena: trunk collider only; the crown is drawn with the belt (see-through).
function parkTreeObstacle(o) { addCircle(o.x, o.z, o.r); }

// ---------- street furniture ----------
function streetLamp(g, x, z) {
  mk(CYL(0.08, 0.12, 3.6, 7), '#1f2a30', x, 1.8, z, g);
  mk(BOX(0.34, 0.42, 0.34), M('#ffe08a', { emissive: '#ffb703', emissiveIntensity: 0.6 }), x, 3.85, z, g);
  mk(CONE(0.3, 0.3, 4), '#1f2a30', x, 4.2, z, g).rotation.y = Math.PI / 4;
}
function parkCar(x, z, dir, col) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = dir > 0 ? 0 : Math.PI; world.group.add(g);
  mk(BOX(1.8, 0.62, 3.9), col, 0, 0.66, 0, g);
  mk(BOX(1.62, 0.55, 2.0), shade(col, 0.92), 0, 1.22, -0.15, g);
  mk(BOX(1.5, 0.42, 0.1), '#9fd3e8', 0, 1.24, 0.88, g, false);
  mk(BOX(1.5, 0.42, 0.1), '#9fd3e8', 0, 1.24, -1.18, g, false);
  for (const sx of [-1, 1]) for (const sz of [-1.25, 1.25]) mk(CYL(0.32, 0.32, 0.26, 10), '#222', sx * 0.86, 0.32, sz, g).rotation.z = Math.PI / 2;
  for (const sx of [-1, 1]) { mk(BOX(0.3, 0.18, 0.08), M('#fff3c4', { emissive: '#ffe08a', emissiveIntensity: 0.6 }), sx * 0.6, 0.72, 1.97, g, false); mk(BOX(0.3, 0.18, 0.08), M('#ff5a5a', { emissive: '#e63946', emissiveIntensity: 0.5 }), sx * 0.6, 0.72, -1.97, g, false); }
  bakeStatic(g);
  return g;
}
// Lamps on the sidewalks and a few cars rolling down the avenue (and parked by the school street).
function buildParkStreets(type, exits) {
  const g = new THREE.Group(); world.group.add(g);
  for (let z = -D - 2; z <= D + 6; z += 8) { streetLamp(g, -W - PARK_WEST.walk[0] - 0.7, z); streetLamp(g, W + PARK_EAST.walk[0] + 0.7, z + 4); }
  for (let x = -W + 2; x <= W; x += 8) if (!exits.some((ex) => Math.abs(ex.x - x) < 3)) streetLamp(g, x, -D - PARK_NORTH.walk[0] - 0.6);
  bakeStatic(g);
  const cols = ['#e63946', '#f4a261', '#2a9d8f', '#ffffff', '#3a86ff', '#ffd166', '#8d99ae'];
  const lanes = [-W - (PARK_WEST.road[0] + PARK_WEST.road[1]) / 2 - 1.4, -W - (PARK_WEST.road[0] + PARK_WEST.road[1]) / 2 + 1.4];
  const L = D + PARK_MARGIN - 1;
  for (let i = 0; i < 3; i++) {
    const lane = i % 2, dir = lane ? 1 : -1, speed = rand(5, 7.5), z0 = rand(-L, L);
    const car = parkCar(lanes[lane], z0, dir, pick(cols));
    world.animated.push((t) => { const v = (((z0 + dir * t * speed + L) % (2 * L)) + 2 * L) % (2 * L) - L; car.position.z = v; });
  }
  // parked along the north street, away from the gates
  for (const x of [-W + 1, W - 5]) if (!exits.some((ex) => Math.abs(ex.x - x) < 3.5) && !(Math.abs(x) < 9 && (type === 'boss' || type === 'army'))) { const c = parkCar(x, -D - PARK_NORTH.road[1] + 1.3, 1, pick(cols)); c.rotation.y = Math.PI / 2; }
}

// The monument at the head of the court: a bronze hero on a round stepped plinth, ringed by posts.
function monument(o) {
  const x = o.x, z = o.z, g = new THREE.Group(); g.position.set(x, 0, z); world.group.add(g);
  mk(CYL(2.5, 2.7, 0.3, 18), '#d8c8a8', 0, 0.15, 0, g);
  mk(CYL(1.9, 2.1, 0.32, 18), '#e3d5b8', 0, 0.46, 0, g);
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; mk(CYL(0.07, 0.07, 0.75, 6), '#2b2d42', Math.sin(a) * 3.0, 0.37, Math.cos(a) * 3.0, g); mk(SPH(0.1, 6, 5), '#d4a017', Math.sin(a) * 3.0, 0.8, Math.cos(a) * 3.0, g); }
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + Math.PI / 4; const pl = planterMesh(g, Math.sin(a) * 2.2, Math.cos(a) * 2.2); pl.rotation.y = a; }
  const top = new THREE.Group(); top.userData.live = true; g.add(top);
  mk(BOX(1.5, 2.6, 1.5), '#e8dcc4', 0, 1.9, 0, top);
  mk(BOX(1.8, 0.22, 1.8), '#c9b48f', 0, 3.3, 0, top);
  mk(BOX(1.1, 0.5, 0.1), '#c9b48f', 0, 1.3, 0.78, top);
  const br = '#5f8f7a', fig = new THREE.Group(); fig.position.y = 3.4; top.add(fig);
  mk(CYL(0.28, 0.35, 1.2, 8), br, 0, 0.6, 0, fig);
  mk(CYL(0.5, 0.7, 1.3, 8), shade(br, 0.85), 0, 0.85, -0.12, fig);
  mk(SPH(0.27, 8, 6), br, 0, 1.45, 0, fig);
  mk(BOX(0.14, 0.9, 0.14), br, 0.35, 1.4, 0.1, fig).rotation.z = -0.6;
  mk(BOX(0.06, 1.0, 0.06), '#8fb8a5', 0.75, 2.1, 0.1, fig).rotation.z = -0.2;
  makeFadeable(bakeStatic(top), x, z, 1.4);
  bakeStatic(g);
  addCircle(x, z, o.r);
}
function planterMesh(g, x, z) {
  const p = new THREE.Group(); p.position.set(x, 0, z); g.add(p);
  mk(BOX(0.9, 0.5, 0.5), '#d4a373', 0, 0.25, 0, p);
  for (let i = 0; i < 4; i++) mk(ICO(rand(0.14, 0.24)), pick(['#4f8a3a', '#e63946', '#ffb703', '#ff70a6']), rand(-0.3, 0.3), 0.62, rand(-0.12, 0.12), p);
  return p;
}
