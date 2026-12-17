// ================= world / plaza =================
// Half extents of the current room (walkable area is [-W, W] x [-D, D]); each room layout sets its own size.
let W = 16, D = 12;
function setRoomSize(w, d) { W = w; D = d; }
const matCache = new Map();
function M(color, extra) {
  const key = color + (extra ? JSON.stringify(extra) : '');
  let m = matCache.get(key);
  if (!m) { m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.88, metalness: 0, flatShading: true }, extra || {})); matCache.set(key, m); }
  return m;
}
function mk(geo, mat, x = 0, y = 0, z = 0, parent = null, cast = true) {
  const m = new THREE.Mesh(geo, typeof mat === 'string' ? M(mat) : mat);
  m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}
const BOX = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, s = 10) => new THREE.CylinderGeometry(rt, rb, h, s);
const SPH = (r, w = 10, h = 8) => new THREE.SphereGeometry(r, w, h);
const ICO = (r, d = 0) => new THREE.IcosahedronGeometry(r, d);
const CONE = (r, h, s = 8) => new THREE.ConeGeometry(r, h, s);
function shade(hex, k) { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); }
function luminance(hex) { const c = new THREE.Color(hex); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; }

const world = { group: null, colliders: [], fadeables: [], animated: [], reserved: [], breakables: [], grid: null };
const fxRoot = new THREE.Group(); scene.add(fxRoot);

function clearWorld() {
  if (world.group) {
    scene.remove(world.group);
    world.group.traverse((o) => {
      if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
      if (o.userData.ownMat && o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
    });
  }
  world.group = new THREE.Group(); scene.add(world.group);
  world.colliders = []; world.fadeables = []; world.animated = []; world.reserved = []; world.breakables = []; world.grid = null;
}
function addCircle(x, z, r) { world.colliders.push({ t: 'c', x, z, r }); }
function addBox(x, z, hw, hd, low = false) { const c = { t: 'b', x, z, hw, hd, low }; world.colliders.push(c); return c; }

// low colliders (water) stop walkers but let projectiles and flying enemies pass (skipLow).
// Big maps (the battle royale) keep their static colliders in a grid (world.grid); world.colliders then only
// holds the few dynamic ones (pots, chests). Rotated boxes ('r') follow buildings that sit at an angle.
function collidersNear(x, z, r) {
  const g = world.grid; if (!g) return world.colliders;
  const out = g.out; out.length = 0; const stamp = ++g.stamp;
  const c0 = Math.max(0, Math.floor((x - r - g.x0) / g.cell)), c1 = Math.min(g.cols - 1, Math.floor((x + r - g.x0) / g.cell));
  const r0 = Math.max(0, Math.floor((z - r - g.z0) / g.cell)), r1 = Math.min(g.rows - 1, Math.floor((z + r - g.z0) / g.cell));
  for (let cz = r0; cz <= r1; cz++) for (let cx = c0; cx <= c1; cx++) for (const c of g.cells[cz * g.cols + cx]) if (c.stamp !== stamp) { c.stamp = stamp; out.push(c); }
  for (const c of world.colliders) out.push(c);
  return out;
}
function buildColliderGrid(list, halfW, halfD, cell = 8) {
  const cols = Math.ceil(halfW * 2 / cell) + 1, rows = Math.ceil(halfD * 2 / cell) + 1;
  const g = { cell, cols, rows, x0: -halfW - cell / 2, z0: -halfD - cell / 2, cells: Array.from({ length: cols * rows }, () => []), stamp: 0, out: [] };
  for (const c of list) {
    const ext = c.t === 'c' ? c.r : c.t === 'b' ? Math.max(c.hw, c.hd) : Math.hypot(c.hw, c.hd);
    const c0 = Math.max(0, Math.floor((c.x - ext - g.x0) / cell)), c1 = Math.min(cols - 1, Math.floor((c.x + ext - g.x0) / cell));
    const r0 = Math.max(0, Math.floor((c.z - ext - g.z0) / cell)), r1 = Math.min(rows - 1, Math.floor((c.z + ext - g.z0) / cell));
    for (let cz = r0; cz <= r1; cz++) for (let cx = c0; cx <= c1; cx++) g.cells[cz * cols + cx].push(c);
    c.stamp = 0;
  }
  world.grid = g;
}
// Box rotated by `a` (radians) in the ground plane: its local x axis points along (cos a, sin a) in (x, z).
function addRotBox(x, z, hw, hd, a, low = false, list = world.colliders) { const c = { t: 'r', x, z, hw, hd, c: Math.cos(a), s: Math.sin(a), low }; list.push(c); return c; }
function pushOutOfBox(p, r, hw, hd, lx, lz) {
  const cx = clamp(lx, -hw, hw), cz = clamp(lz, -hd, hd), dx = lx - cx, dz = lz - cz, d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return null;
  if (d2 > 1e-6) { const d = Math.sqrt(d2); return { x: cx + dx / d * r, z: cz + dz / d * r }; }
  const ox = hw - Math.abs(lx) + r, oz = hd - Math.abs(lz) + r;
  return ox < oz ? { x: lx + Math.sign(lx || 1) * ox, z: lz } : { x: lx, z: lz + Math.sign(lz || 1) * oz };
}
function resolveCollision(p, r, ignoreBounds = false, skipLow = false) {
  let hit = false;
  for (const c of collidersNear(p.x, p.z, r)) {
    if (skipLow && c.low) continue;
    if (c.t === 'c') {
      const dx = p.x - c.x, dz = p.z - c.z, d2 = dx * dx + dz * dz, rr = c.r + r;
      if (d2 < rr * rr) { const d = Math.sqrt(d2) || 0.001; p.x = c.x + dx / d * rr; p.z = c.z + dz / d * rr; hit = true; }
    } else if (c.t === 'r') {
      const dx = p.x - c.x, dz = p.z - c.z;
      const out = pushOutOfBox(p, r, c.hw, c.hd, dx * c.c + dz * c.s, -dx * c.s + dz * c.c);
      if (out) { p.x = c.x + out.x * c.c - out.z * c.s; p.z = c.z + out.x * c.s + out.z * c.c; hit = true; }
    } else {
      const cx = clamp(p.x, c.x - c.hw, c.x + c.hw), cz = clamp(p.z, c.z - c.hd, c.z + c.hd);
      const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        if (d2 > 1e-6) { const d = Math.sqrt(d2); p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
        else {
          const ox = c.hw - Math.abs(p.x - c.x) + r, oz = c.hd - Math.abs(p.z - c.z) + r;
          if (ox < oz) p.x += Math.sign(p.x - c.x || 1) * ox; else p.z += Math.sign(p.z - c.z || 1) * oz;
        }
        hit = true;
      }
    }
  }
  if (!ignoreBounds) {
    if (p.x < -W + r) { p.x = -W + r; hit = true; } if (p.x > W - r) { p.x = W - r; hit = true; }
    if (p.z < -D + r) { p.z = -D + r; hit = true; } if (p.z > D - r) { p.z = D - r; hit = true; }
  }
  return hit;
}
function projectileCollide(p, r) {
  const ox = p.x, oz = p.z;
  if (!resolveCollision(p, r, false, true)) return null;
  const nx = p.x - ox, nz = p.z - oz, l = Math.hypot(nx, nz);
  return l < 1e-5 ? { x: 0, z: 1 } : { x: nx / l, z: nz / l };
}
function spotFree(x, z, r) {
  if (x < -W + r || x > W - r || z < -D + r || z > D - r) return false;
  for (const c of collidersNear(x, z, r)) {
    if (c.t === 'c') { if (Math.hypot(x - c.x, z - c.z) < c.r + r) return false; }
    else if (c.t === 'r') { const dx = x - c.x, dz = z - c.z; if (pushOutOfBox(null, r, c.hw, c.hd, dx * c.c + dz * c.s, -dx * c.s + dz * c.c)) return false; }
    else { const cx = clamp(x, c.x - c.hw, c.x + c.hw), cz = clamp(z, c.z - c.hd, c.z + c.hd); if (Math.hypot(x - cx, z - cz) < r) return false; }
  }
  for (const q of world.reserved) if (Math.hypot(x - q.x, z - q.z) < q.r + r) return false;
  return true;
}
function makeFadeable(obj, x, z, r) {
  const mats = [];
  obj.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.userData.ownMat = true; mats.push(o.material); } });
  world.fadeables.push({ x, z, r, mats, op: 1 });
}
function updateFadeables(dt, px, pz) {
  for (const f of world.fadeables) {
    const behind = pz < f.z + 0.5 && pz > f.z - f.r - 3.5 && Math.abs(px - f.x) < f.r + 0.6;
    const target = behind || Math.hypot(px - f.x, pz - f.z) < f.r ? 0.16 : 1;
    f.op = damp(f.op, target, 10, dt);
    for (const m of f.mats) { m.opacity = f.op; m.depthWrite = f.op > 0.95; }
  }
}

const THEMES = [
  { name: 'Plaza de Bolívar', tiles: ['#dcb98e', '#c99c6c'], accent: '#a85b44', walls: ['#f6e7c8', '#f2c14e', '#7fb3d5', '#f4978e', '#a7c957', '#ffffff'] },
  { name: 'Plaza Santo Domingo', tiles: ['#e8d6b9', '#cdb08a'], accent: '#7a9e7e', walls: ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#fff1d0', '#f78c6b'] },
  { name: 'Parque Berrío', tiles: ['#d6a98a', '#b9876a'], accent: '#e9d8a6', walls: ['#e9c46a', '#f4a261', '#90be6d', '#fefae0', '#cdb4db', '#8ecae6'] },
  { name: 'Plaza de San Pedro', tiles: ['#ead8c0', '#d4b48c'], accent: '#c2735c', walls: ['#ffafcc', '#bde0fe', '#fdffb6', '#caffbf', '#ffc6ff', '#fff'] },
  { name: 'Parque de la Ceiba', tiles: ['#d9bf9a', '#bf9f74'], accent: '#6c8f55', walls: ['#f6bd60', '#f7ede2', '#84a59d', '#f28482', '#f5cac3', '#9cc5a1'] },
  { name: 'Chorro de Quevedo', tiles: ['#cf9f7c', '#b07a5a'], accent: '#ecd9b8', walls: ['#fcbf49', '#eae2b7', '#d62828', '#3a86ff', '#ffbe0b', '#8338ec'] },
  { name: 'Plaza de Montería', tiles: ['#d6bd91', '#c4a878'], accent: '#4f7a55', walls: ['#f6e7c8', '#e8b94f', '#7aa8a0', '#f4a49a', '#8cae65', '#ffffff'] },
];

function buildGround(th) {
  const g = world.group;
  mk(new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), '#a39382', 0, -0.06, 0, g, false);
  mk(BOX(2 * W + 3.4, 0.2, 2 * D + 3.4), '#ecdfc6', 0, -0.12, 0, g, false);
  const nx = W, nz = D; const count = nx * nz;
  const inst = new THREE.InstancedMesh(BOX(1.93, 0.1, 1.93), new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), count);
  inst.receiveShadow = true; inst.userData.ownMat = true;
  const m4 = new THREE.Matrix4(), c = new THREE.Color(); let i = 0;
  for (let ix = 0; ix < nx; ix++) for (let iz = 0; iz < nz; iz++) {
    const x = -W + 1 + ix * 2, z = -D + 1 + iz * 2;
    m4.makeTranslation(x, -0.03, z); inst.setMatrixAt(i, m4);
    const r = Math.hypot(x, z);
    let col = (ix + iz) % 2 ? th.tiles[0] : th.tiles[1];
    if ((r > 6.2 && r < 8.2) || Math.abs(x) === Math.abs(z)) col = th.accent;
    c.set(col).multiplyScalar(rand(0.93, 1.06)); inst.setColorAt(i, c); i++;
  }
  g.add(inst);
  const curb = '#cbb795';
  mk(BOX(2 * W + 0.6, 0.18, 0.3), curb, 0, 0.05, D + 0.15, g);
  mk(BOX(0.3, 0.18, 2 * D), curb, -W - 0.15, 0.05, 0, g);
  mk(BOX(0.3, 0.18, 2 * D), curb, W + 0.15, 0.05, 0, g);
}

function bougainvillea(parent, x, y, z, n = 7) {
  const cols = ['#e0218a', '#ff4fa3', '#c9184a', '#ff85c0', '#d81159'];
  for (let i = 0; i < n; i++) mk(ICO(rand(0.2, 0.42)), pick(cols), x + rand(-0.9, 0.9), y - rand(0, 1.3), z + rand(-0.05, 0.3), parent);
  for (let i = 0; i < 3; i++) mk(ICO(rand(0.2, 0.3)), '#4f7a34', x + rand(-0.8, 0.8), y - rand(0, 1), z + 0.1, parent);
}
function house(parent, cx, w, depth, th) {
  const h = rand(5.2, 8), wall = pick(th.walls), trim = pick(['#ffffff', '#f7ede2', '#3d5a80', '#2a9d8f', '#e76f51', '#6b4226']);
  mk(BOX(w, h, depth), wall, cx, h / 2, -depth / 2, parent);
  mk(BOX(w + 0.03, 0.9, depth + 0.03), shade(wall, 0.72), cx, 0.45, -depth / 2, parent);
  mk(BOX(w + 0.12, 0.25, 0.35), trim, cx, h - 0.1, 0.12, parent);
  const eave = mk(BOX(w + 0.3, 0.16, 1.4), '#b5523b', cx, h + 0.32, -0.15, parent); eave.rotation.x = 0.42;
  mk(BOX(w + 0.05, 0.7, depth - 0.8), '#a8432f', cx, h + 0.35, -depth / 2 - 0.4, parent);
  const doorX = cx + rand(-w / 5, w / 5);
  mk(BOX(1.3, 2.4, 0.15), pick(['#6b3e26', '#3d5a80', '#2a6f4e', '#8c2f39', '#5e548e']), doorX, 1.2, 0.05, parent);
  mk(BOX(1.6, 0.22, 0.25), trim, doorX, 2.5, 0.1, parent);
  const nWin = w > 5 ? 2 : 1;
  for (let i = 0; i < nWin; i++) {
    const wx = cx + (nWin === 1 ? 0 : (i ? 1 : -1) * w * 0.26), wy = h - 2.2;
    mk(BOX(1.0, 1.5, 0.12), '#4a3326', wx, wy, 0.04, parent);
    mk(BOX(1.25, 0.15, 0.22), trim, wx, wy + 0.85, 0.1, parent);
    if (Math.random() < 0.75) {
      mk(BOX(1.9, 0.14, 0.85), '#6b4226', wx, wy - 0.8, 0.42, parent);
      for (let k = -2; k <= 2; k++) mk(BOX(0.06, 0.6, 0.06), '#5a3620', wx + k * 0.44, wy - 0.45, 0.8, parent, false);
      mk(BOX(1.9, 0.08, 0.08), '#5a3620', wx, wy - 0.15, 0.8, parent, false);
      if (Math.random() < 0.65) bougainvillea(parent, wx, wy - 0.6, 0.85);
    }
    if (Math.abs(wx - doorX) > 1.3 && Math.random() < 0.7) {
      mk(BOX(0.9, 1.2, 0.1), '#3d2b1f', wx, 1.7, 0.04, parent);
      for (let k = -1; k <= 1; k++) mk(BOX(0.05, 1.2, 0.08), '#222', wx + k * 0.25, 1.7, 0.12, parent, false);
    }
  }
  if (Math.random() < 0.3) bougainvillea(parent, cx + w / 2 - 0.4, h - 0.3, 0.2, 10);
}
function church(parent, cx) {
  const w = 11, h = 9, white = '#fbf6ec', yel = '#f2c14e';
  mk(BOX(w, h, 8), white, cx, h / 2, -4, parent);
  mk(BOX(w + 0.1, 0.9, 8.1), yel, cx, 0.45, -4, parent);
  for (const s of [-1, 1]) {
    const tx = cx + s * (w / 2 - 1.3);
    mk(BOX(2.6, h + 5, 2.6), white, tx, (h + 5) / 2, -1.1, parent);
    mk(BOX(2.9, 0.35, 2.9), yel, tx, h + 5, -1.1, parent);
    const roof = mk(CONE(2.1, 2.8, 4), '#c0583f', tx, h + 6.5, -1.1, parent); roof.rotation.y = Math.PI / 4;
    mk(BOX(1.1, 1.7, 0.2), '#3b2a1a', tx, h + 3.2, 0.22, parent);
    mk(SPH(0.38), '#d4a017', tx, h + 3.0, 0.1, parent);
  }
  const ped = mk(CYL(3.6, 3.6, 0.6, 3), white, cx, h + 1.2, -0.6, parent); ped.rotation.x = -Math.PI / 2;
  mk(BOX(w + 0.2, 0.3, 0.6), yel, cx, h, 0.05, parent);
  const rose = mk(CYL(0.9, 0.9, 0.2, 16), '#5fa8d3', cx, h - 1.6, 0.05, parent); rose.rotation.x = Math.PI / 2;
  mk(BOX(2.6, 4, 0.2), yel, cx, 2, 0.04, parent);
  const cross = new THREE.Group(); cross.position.set(cx, h + 3.4, -0.6); parent.add(cross);
  mk(BOX(0.15, 1.1, 0.15), yel, 0, 0, 0, cross); mk(BOX(0.6, 0.15, 0.15), yel, 0, 0.18, 0, cross);
}
// A row of facades facing +z, from x=-len/2..len/2, then rotated/positioned by caller.
function facadeRow(len, th, withChurch) {
  const g = new THREE.Group();
  let x = -len / 2, churchDone = !withChurch;
  while (x < len / 2 - 0.5) {
    if (!churchDone && x >= -5.6) { church(g, 0); x = 5.5; churchDone = true; continue; }
    let w = Math.min(rand(4, 6.5), len / 2 - x);
    if (!churchDone && x + w > -5.5) w = -5.5 - x;
    if (w < 1.5) { x += w; continue; }
    house(g, x + w / 2, w, 5, th);
    x += w;
  }
  return bakeStatic(g);
}

function bench(x, z, rot = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; world.group.add(g);
  for (let i = 0; i < 3; i++) mk(BOX(2.2, 0.08, 0.18), '#a0522d', 0, 0.55, -0.2 + i * 0.2, g);
  mk(BOX(2.2, 0.45, 0.08), '#a0522d', 0, 0.85, -0.32, g).rotation.x = -0.15;
  for (const s of [-1, 1]) { mk(BOX(0.08, 0.55, 0.6), '#2b2d42', s * 0.9, 0.27, -0.05, g); }
  bakeStatic(g);
  if (Math.abs(Math.sin(rot)) > 0.5) addBox(x, z, 0.4, 1.15); else addBox(x, z, 1.15, 0.4);
}
function planter(x, z, w = 2.4, d = 1.4) {
  const g = new THREE.Group(); g.position.set(x, 0, z); world.group.add(g);
  mk(BOX(w, 0.6, d), '#d4a373', 0, 0.3, 0, g);
  mk(BOX(w - 0.2, 0.1, d - 0.2), '#5c4033', 0, 0.6, 0, g, false);
  const cols = ['#e63946', '#ffb703', '#ff70a6', '#ffffff', '#c77dff'];
  for (let i = 0; i < Math.round(w * d * 2.2); i++) mk(ICO(rand(0.15, 0.32)), Math.random() < 0.5 ? '#4f8a3a' : pick(cols), rand(-w / 2 + 0.3, w / 2 - 0.3), 0.75, rand(-d / 2 + 0.3, d / 2 - 0.3), g);
  bakeStatic(g);
  addBox(x, z, w / 2, d / 2);
}
function lamp(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); world.group.add(g);
  mk(CYL(0.08, 0.13, 3.4, 8), '#1f2a30', 0, 1.7, 0, g);
  mk(CYL(0.25, 0.18, 0.15, 8), '#1f2a30', 0, 3.45, 0, g);
  mk(BOX(0.34, 0.45, 0.34), M('#ffe08a', { emissive: '#ffb703', emissiveIntensity: 0.6 }), 0, 3.75, 0, g);
  mk(CONE(0.3, 0.3, 4), '#1f2a30', 0, 4.12, 0, g).rotation.y = Math.PI / 4;
  bakeStatic(g);
  addCircle(x, z, 0.25);
}
function palm(x, z, h = rand(4.5, 6), withPlanter = true) {
  const g = new THREE.Group(); g.position.set(x, 0, z); world.group.add(g);
  if (withPlanter) { mk(CYL(0.85, 0.95, 0.5, 10), '#d4a373', 0, 0.25, 0, g); mk(CYL(0.75, 0.75, 0.08, 10), '#5c4033', 0, 0.52, 0, g, false); }
  const segs = 7, lean = rand(-0.4, 0.4), leanZ = rand(-0.3, 0.3);
  let top = new THREE.Vector3();
  for (let i = 0; i < segs; i++) {
    const k = i / segs, y = 0.4 + (i + 0.5) * h / segs;
    mk(CYL(0.2, 0.26, h / segs + 0.02, 7), i % 2 ? '#a58a65' : '#8f7552', lean * k * k * 2, y, leanZ * k * k * 2, g);
    top.set(lean * k * k * 2, y + h / segs / 2, leanZ * k * k * 2);
  }
  const crown = new THREE.Group(); crown.position.copy(top); crown.userData.live = true; g.add(crown);
  for (let i = 0; i < 8; i++) {
    const piv = new THREE.Group(); piv.rotation.y = i * TAU / 8 + rand(-0.2, 0.2); crown.add(piv);
    const inner = new THREE.Group(); inner.rotation.x = rand(0.35, 0.7); piv.add(inner);
    mk(BOX(0.55, 0.05, 2.6), i % 2 ? '#4d9a3a' : '#3e8530', 0, 0, 1.25, inner);
    mk(BOX(0.35, 0.05, 1.0), '#5fb04a', 0, -0.25, 2.6, inner).rotation.x = 0.5;
  }
  for (let i = 0; i < 3; i++) mk(SPH(0.17, 6, 5), '#6b4f2a', rand(-0.25, 0.25), -0.25, rand(-0.25, 0.25), crown);
  world.animated.push((t) => { crown.rotation.z = Math.sin(t * 1.3 + x) * 0.05; crown.rotation.x = Math.cos(t * 1.1 + z) * 0.04; });
  makeFadeable(bakeStatic(crown), x + top.x, z + top.z, 2.6);
  bakeStatic(g);
  addCircle(x, z, withPlanter ? 0.9 : 0.3);
}
function fruitCart(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rand(-0.3, 0.3); world.group.add(g);
  const col = pick(['#2a9d8f', '#e76f51', '#3a86ff', '#ffbe0b']);
  mk(BOX(1.9, 0.8, 1.0), col, 0, 0.85, 0, g);
  mk(BOX(2.0, 0.1, 1.1), '#fefae0', 0, 1.3, 0, g);
  for (const s of [-1, 1]) { const wh = mk(CYL(0.35, 0.35, 0.12, 12), '#222', s * 0.6, 0.35, 0.55, g); wh.rotation.x = Math.PI / 2; }
  const fruits = ['#ffbe0b', '#fb8500', '#e63946', '#8ac926', '#ffd60a', '#ff006e'];
  for (let i = 0; i < 16; i++) mk(SPH(rand(0.1, 0.17), 6, 5), pick(fruits), rand(-0.85, 0.85), 1.45, rand(-0.42, 0.42), g);
  mk(CYL(0.04, 0.04, 2.0, 6), '#ddd', 0, 2.2, 0, g);
  const umb = new THREE.Group(); umb.position.set(0, 3.1, 0); g.add(umb);
  mk(CONE(1.5, 0.6, 8), pick(['#e63946', '#ffbe0b', '#3a86ff', '#06d6a0']), 0, 0, 0, umb);
  mk(CONE(0.6, 0.3, 8), '#ffffff', 0, 0.35, 0, umb);
  bakeStatic(g);
  addBox(x, z, 1.0, 0.6);
}
function fountain(x, z, big = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(big); world.group.add(g);
  const stone = '#e3d5b8';
  mk(CYL(2.5, 2.7, 0.7, 16), stone, 0, 0.35, 0, g);
  const water = M('#56cfe1', { emissive: '#1b6f8f', emissiveIntensity: 0.35, roughness: 0.15, flatShading: false });
  const wat = mk(CYL(2.2, 2.2, 0.1, 20), water, 0, 0.62, 0, g, false); wat.userData.live = true;
  mk(CYL(0.35, 0.55, 1.8, 8), stone, 0, 1.2, 0, g);
  mk(CYL(1.15, 0.4, 0.45, 12), stone, 0, 2.1, 0, g);
  mk(CYL(0.95, 0.95, 0.08, 12), water, 0, 2.3, 0, g, false);
  mk(SPH(0.3, 8, 6), stone, 0, 2.6, 0, g);
  const jet = mk(CONE(0.3, 1.3, 8), M('#bde0fe', { transparent: true, opacity: 0.65 }), 0, 3.2, 0, g, false); jet.userData.live = true;
  bakeStatic(g);
  world.animated.push((t, dt) => {
    jet.scale.y = 1 + Math.sin(t * 7) * 0.15; wat.position.y = 0.62 + Math.sin(t * 2) * 0.02;
    if (Math.random() < dt * 25) particle(x + rand(-0.4, 0.4) * big, 3.6 * big, z + rand(-0.4, 0.4) * big, rand(-2, 2), rand(1, 3), rand(-2, 2), '#bde0fe', 0.12, 0.8, -10, 0.2);
  });
  addCircle(x, z, 2.6 * big);
}
function statue(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); world.group.add(g);
  mk(BOX(2.8, 0.5, 2.8), '#d8c8a8', 0, 0.25, 0, g);
  mk(BOX(2.0, 2.0, 2.0), '#e8dcc4', 0, 1.5, 0, g);
  mk(BOX(2.2, 0.25, 2.2), '#c9b48f', 0, 2.6, 0, g);
  const br = '#5f8f7a';
  const fig = new THREE.Group(); fig.position.y = 2.7; g.add(fig);
  mk(CYL(0.28, 0.35, 1.2, 8), br, 0, 0.6, 0, fig);
  mk(CYL(0.5, 0.7, 1.3, 8), shade(br, 0.85), 0, 0.85, -0.12, fig);
  mk(SPH(0.27, 8, 6), br, 0, 1.45, 0, fig);
  const arm = mk(BOX(0.14, 0.9, 0.14), br, 0.35, 1.4, 0.1, fig); arm.rotation.z = -0.6;
  const sw = mk(BOX(0.06, 1.0, 0.06), '#8fb8a5', 0.75, 2.1, 0.1, fig); sw.rotation.z = -0.2;
  makeFadeable(bakeStatic(fig), x, z, 1.4); fig.userData.live = true;
  bakeStatic(g);
  addBox(x, z, 1.4, 1.4);
}
function ceiba(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); world.group.add(g);
  mk(CYL(0.6, 1.1, 5.5, 9), '#8a7968', 0, 2.75, 0, g);
  for (let i = 0; i < 6; i++) { const b = mk(BOX(0.25, 1.2, 1.4), '#7d6c5c', Math.sin(i) * 0.9, 0.6, Math.cos(i) * 0.9, g); b.rotation.y = i; }
  const can = new THREE.Group(); can.position.y = 6; can.userData.live = true; g.add(can);
  const greens = ['#5a8f3e', '#6aa84f', '#4f7a34', '#7cb35a'];
  for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; const rr = i ? rand(1.8, 3.6) : 0; const c = mk(ICO(rand(1.4, 2.3), 0), pick(greens), Math.sin(a) * rr, rand(-0.4, 1.2), Math.cos(a) * rr, can); c.scale.y = 0.65; }
  for (let i = 0; i < 8; i++) mk(ICO(0.2), '#ff70a6', rand(-3.5, 3.5), rand(-0.6, 0.8), rand(-3.5, 3.5), can);
  world.animated.push((t) => { can.rotation.y = Math.sin(t * 0.6) * 0.03; });
  makeFadeable(bakeStatic(can), x, z, 4.2);
  bakeStatic(g);
  addCircle(x, z, 1.2);
}
function bunting(z, y = 6.8) {
  const cols = ['#ffd100', '#0033a0', '#ce1126', '#ffffff', '#2a9d8f', '#ff70a6'];
  const g = new THREE.Group(); g.position.set(0, y, z); world.group.add(g);
  const len = 2 * W + 2; const n = 24;
  mk(BOX(len, 0.03, 0.03), '#3b2a1a', 0, 0.05, 0, g, false);
  // All flags are one instanced mesh (one draw call) that sways flag by flag.
  const flags = new THREE.InstancedMesh(CONE(0.28, 0.6, 3), M('#ffffff'), n);
  flags.castShadow = flags.receiveShadow = true; g.add(flags);
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  const sway = (t) => {
    for (let i = 0; i < n; i++) {
      const x = -len / 2 + (i + 0.5) * len / n, sag = -Math.sin((i + 0.5) / n * Math.PI) * 0.8;
      dummy.position.set(x, sag - 0.3, 0); dummy.rotation.set(Math.PI, 0, Math.sin(t * 3 + i) * 0.15); dummy.scale.set(1, 1, 0.12);
      dummy.updateMatrix(); flags.setMatrixAt(i, dummy.matrix);
    }
    flags.instanceMatrix.needsUpdate = true;
  };
  for (let i = 0; i < n; i++) flags.setColorAt(i, col.set(cols[i % 3 === 0 ? 0 : i % 3 === 1 ? 1 : 2]));
  sway(0); flags.computeBoundingSphere();
  world.animated.push(sway);
}
function southEdge() {
  const g = new THREE.Group(); world.group.add(g);
  mk(BOX(2 * W + 3, 0.55, 0.5), '#e9dcc3', 0, 0.27, D + 1.2, g);
  for (let x = -W; x <= W; x += 2.2) mk(ICO(rand(0.45, 0.7), 0), pick(['#4f8a3a', '#5b9a45', '#3e7a2e']), x + rand(-0.3, 0.3), 0.7, D + 1.8, g);
  for (let x = -W; x <= W; x += 1.3) if (Math.random() < 0.5) mk(ICO(0.18), pick(['#ff70a6', '#ffd166', '#e63946']), x, 1.1, D + 1.7, g);
  // pigeon-free sidewalk props outside arena
  for (const x of [-W + 1, -6, 6, W - 1]) { const l = new THREE.Group(); l.position.set(x, 0, D + 1.6); g.add(l); mk(CYL(0.08, 0.12, 3, 8), '#1f2a30', 0, 1.5, 0, l); mk(BOX(0.32, 0.4, 0.32), M('#ffe08a', { emissive: '#ffb703', emissiveIntensity: 0.6 }), 0, 3.2, 0, l); }
  bakeStatic(g);
}
function plazaEntrance() {
  const g = new THREE.Group(), z = D + 1.2; world.group.add(g);
  const fence = W + 1.5 - 4;
  for (const s of [-1, 1]) mk(BOX(fence, 0.55, 0.55), '#e9dcc3', s * (4 + fence / 2), 0.27, z, g);
  for (const x of [-4, 4]) {
    mk(BOX(0.9, 4.7, 0.9), '#f1d8a6', x, 2.35, z, g);
    mk(BOX(1.15, 0.3, 1.1), '#3f807a', x, 4.75, z, g);
  }
  // the lintel and its sign fade while the hero walks in under them
  const top = new THREE.Group(); top.userData.live = true; g.add(top);
  mk(BOX(8.7, 0.7, 0.8), '#f1d8a6', 0, 4.9, z, top);
  mk(BOX(6.7, 0.85, 0.16), '#8c2f39', 0, 4.05, z + 0.5, top);
  makeFadeable(bakeStatic(top), 0, z, 4.5);
  bakeStatic(g);
}
function schoolBuilding() {
  const g = new THREE.Group(); g.position.set(0, 0, -D - 8.5); world.group.add(g);
  mk(BOX(13, 6.8, 1.5), '#f1d8a6', 0, 3.4, -0.5, g);
  mk(BOX(13.5, 0.4, 1.8), '#3f807a', 0, 6.9, -0.5, g);
  mk(BOX(4.4, 3.6, 0.22), '#b75f43', 0, 1.8, 0.33, g);
  mk(BOX(3.2, 0.3, 0.25), '#f2c14e', 0, 3.8, 0.34, g);
  for (const x of [-4.6, -2.7, 2.7, 4.6]) {
    mk(BOX(1.25, 1.4, 0.18), '#69a9bf', x, 4.4, 0.31, g);
    mk(BOX(1.4, 0.14, 0.22), '#fff4d6', x, 5.18, 0.34, g);
    mk(BOX(0.1, 1.55, 0.2), '#fff4d6', x, 4.4, 0.35, g);
  }
  const flag = mk(BOX(2.4, 0.9, 0.08), '#e9b64a', 0, 5.7, 0.36, g);
  mk(BOX(2.4, 0.3, 0.09), '#34689a', 0, 5.4, 0.36, g);
  mk(BOX(2.4, 0.3, 0.09), '#b64942', 0, 5.1, 0.36, g);
  flag.position.y = 5.7;
  bakeStatic(g);
  makeLabel('<span class="ic">🏫</span>ESCUELA DE MONTERÍA', 0, 8, -D - 8.5, { compact: '<span class="ic">🏫</span>', near: 9, z: -D });
}
function armyBarricade(x, z, color) {
  const g = new THREE.Group(); g.position.set(x, 0, z); world.group.add(g);
  mk(BOX(3.4, 1.2, 0.45), color, 0, 0.6, 0, g);
  mk(BOX(3.6, 0.16, 0.5), '#f2c14e', 0, 1.23, 0, g);
  for (let i = -1; i <= 1; i++) mk(BOX(0.12, 0.55, 0.52), '#263238', i * 0.95, 0.6, 0.02, g);
  bakeStatic(g);
  addBox(x, z, 1.7, 0.3);
}

// exits: big wooden gates on the north facades
function buildExit(ex) {
  const grp = new THREE.Group(); grp.position.set(ex.x, 0, -D - 1.15); world.group.add(grp);
  const stone = '#efe3c8';
  for (const s of [-1, 1]) { mk(BOX(0.65, 4, 0.7), stone, s * 1.6, 2, 0.25, grp); mk(BOX(0.8, 0.3, 0.85), shade(stone, 0.85), s * 1.6, 0.15, 0.25, grp); }
  mk(BOX(4, 0.65, 0.8), stone, 0, 4.2, 0.25, grp);
  const cap = mk(CYL(0.01, 0.9, 0.7, 4), stone, 0, 4.85, 0.25, grp); cap.rotation.y = Math.PI / 4; cap.scale.x = 2.2;
  mk(BOX(2.6, 3.9, 0.1), '#1d140d', 0, 1.95, 0.0, grp, false);
  const glowMat = new THREE.MeshBasicMaterial({ color: ex.color || '#ffd27a', transparent: true, opacity: 0 });
  const glow = mk(new THREE.PlaneGeometry(2.6, 3.9), glowMat, 0, 1.95, 0.08, grp, false); glow.userData.ownMat = true;
  const floorMat = new THREE.MeshBasicMaterial({ color: ex.color || '#ffd27a', transparent: true, opacity: 0, depthWrite: false });
  const floor = mk(new THREE.CircleGeometry(1.6, 24).rotateX(-Math.PI / 2), floorMat, 0, 0.05, 1.4, grp, false); floor.userData.ownMat = true;
  const leaves = [];
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(s * 1.3, 0, 0.12); piv.userData.live = true; grp.add(piv);
    mk(BOX(1.3, 3.8, 0.14), '#7a4a2a', -s * 0.65, 1.9, 0, piv);
    for (let k = 0; k < 3; k++) mk(BOX(1.2, 0.1, 0.18), '#4e2f1a', -s * 0.65, 0.6 + k * 1.3, 0.02, piv);
    mk(SPH(0.07, 6, 4), '#d4a017', -s * 1.1, 1.8, 0.1, piv);
    bakeStatic(piv);
    leaves.push(piv);
  }
  bakeStatic(grp);
  ex.obj = { grp, glowMat, floorMat, leaves, open: 0 };
}
function updateExits(dt, t, unlocked) {
  for (const ex of game.exits) {
    if (!ex.obj) continue;
    const o = ex.obj; o.open = damp(o.open, unlocked ? 1 : 0, 4, dt);
    o.leaves[0].rotation.y = -o.open * 1.65; o.leaves[1].rotation.y = o.open * 1.65;
    o.glowMat.opacity = o.open * (0.75 + Math.sin(t * 4) * 0.15);
    o.floorMat.opacity = o.open * (0.25 + Math.sin(t * 4) * 0.08);
  }
}

// ---------- layout obstacles ----------
const waterMat = M('#3fa7c9', { emissive: '#126b8a', emissiveIntensity: 0.45, roughness: 0.15, flatShading: false });
function waterPool(o, ducks = false) {
  const g = new THREE.Group(); world.group.add(g);
  mk(BOX(o.hw * 2, 0.06, o.hd * 2), '#1d4f5e', o.x, -0.01, o.z, g, false);
  const surf = mk(BOX(o.hw * 2 - 0.3, 0.05, o.hd * 2 - 0.3), waterMat, o.x, 0.05, o.z, g, false); surf.receiveShadow = true; surf.userData.live = true;
  // stone curb on the edges that are not against the plaza walls
  const curb = '#d9c7a3', t = 0.3, h = 0.3;
  if (o.z - o.hd > -D + 0.1) mk(BOX(o.hw * 2, h, t), curb, o.x, h / 2, o.z - o.hd + t / 2, g);
  if (o.z + o.hd < D - 0.1) mk(BOX(o.hw * 2, h, t), curb, o.x, h / 2, o.z + o.hd - t / 2, g);
  if (o.x - o.hw > -W + 0.1) mk(BOX(t, h, o.hd * 2), curb, o.x - o.hw + t / 2, h / 2, o.z, g);
  if (o.x + o.hw < W - 0.1) mk(BOX(t, h, o.hd * 2), curb, o.x + o.hw - t / 2, h / 2, o.z, g);
  const pads = Math.max(2, Math.round(o.hw * o.hd / 3));
  for (let i = 0; i < pads; i++) {
    const px = o.x + rand(-o.hw + 0.6, o.hw - 0.6), pz = o.z + rand(-o.hd + 0.6, o.hd - 0.6);
    const pad = mk(CYL(rand(0.25, 0.42), rand(0.25, 0.42), 0.03, 9), '#4f9d4a', px, 0.09, pz, g, false); pad.rotation.y = rand(0, TAU);
    if (Math.random() < 0.4) mk(ICO(0.1), pick(['#ff8fab', '#ffffff', '#ffd166']), px + 0.1, 0.15, pz, g, false);
  }
  bakeStatic(g);
  const phase = rand(0, 10);
  world.animated.push((tm, dt) => {
    waterMat.emissiveIntensity = 0.42 + Math.sin(tm * 1.4) * 0.07;
    if (Math.random() < dt * o.hw * o.hd * 0.15) particle(o.x + rand(-o.hw + 0.5, o.hw - 0.5), 0.12, o.z + rand(-o.hd + 0.5, o.hd - 0.5), 0, 0.6, 0, '#e8fbff', 0.06, 0.5, -1);
    surf.position.y = 0.05 + Math.sin(tm * 1.7 + phase) * 0.008;
  });
  if (ducks) for (let i = 0; i < 3; i++) {
    const duck = new THREE.Group(); world.group.add(duck);
    mk(SPH(0.22, 8, 6), '#f7f3e3', 0, 0.18, 0, duck).scale.set(1, 0.7, 1.35);
    mk(SPH(0.12, 8, 6), '#f7f3e3', 0, 0.36, 0.2, duck);
    mk(CONE(0.05, 0.14, 6), '#f4a261', 0, 0.35, 0.34, duck).rotation.x = Math.PI / 2;
    const a0 = i * TAU / 3, sp = rand(0.25, 0.4) * (i % 2 ? 1 : -1);
    world.animated.push((tm) => {
      const a = a0 + tm * sp; duck.position.set(o.x + Math.cos(a) * (o.hw - 1.3), 0.05 + Math.sin(tm * 3 + i) * 0.03, o.z + Math.sin(a) * (o.hd - 1));
      duck.rotation.y = -a + (sp > 0 ? 0 : Math.PI);
    });
  }
  addBox(o.x, o.z, o.hw, o.hd, true);
}
function hedgeBlock(o) {
  const g = new THREE.Group(); world.group.add(g);
  mk(BOX(o.hw * 2, 0.4, o.hd * 2), '#cbb795', o.x, 0.2, o.z, g);
  mk(BOX(o.hw * 2 - 0.25, 0.95, o.hd * 2 - 0.25), '#4f8a3a', o.x, 0.85, o.z, g);
  const greens = ['#5b9a45', '#4a8536', '#68a852'], flowers = ['#ff70a6', '#ffd166', '#e63946', '#ffffff', '#c77dff'];
  const nx = Math.max(1, Math.round(o.hw / 0.9)), nz = Math.max(1, Math.round(o.hd / 0.9));
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
    if (i > 0 && i < nx && j > 0 && j < nz && Math.random() < 0.6) continue;
    mk(ICO(rand(0.38, 0.55), 0), pick(greens), o.x - o.hw + 0.25 + (i / nx) * (o.hw * 2 - 0.5), 1.35, o.z - o.hd + 0.25 + (j / nz) * (o.hd * 2 - 0.5), g);
    if (Math.random() < 0.3) mk(ICO(0.13), pick(flowers), o.x - o.hw + 0.25 + (i / nx) * (o.hw * 2 - 0.5) + 0.2, 1.75, o.z - o.hd + 0.25 + (j / nz) * (o.hd * 2 - 0.5), g);
  }
  bakeStatic(g);
  addBox(o.x, o.z, o.hw, o.hd);
}
function stallRow(o) {
  const g = new THREE.Group(); g.position.set(o.x, 0, o.z); world.group.add(g);
  const n = Math.max(1, Math.round(o.hw / 2)), seg = o.hw * 2 / n;
  const awnings = [['#e63946', '#ffffff'], ['#2a9d8f', '#fefae0'], ['#ffb703', '#ffffff'], ['#3a86ff', '#fefae0']];
  const goods = ['#ffbe0b', '#fb8500', '#e63946', '#8ac926', '#ffd60a', '#ff006e', '#7a4419'];
  const tops = new THREE.Group(); tops.userData.live = true; g.add(tops);
  for (let i = 0; i < n; i++) {
    const cx = -o.hw + seg * (i + 0.5), [c1, c2] = pick(awnings);
    mk(BOX(seg - 0.2, 0.95, o.hd * 2), '#8c5a3c', cx, 0.475, 0, g);
    mk(BOX(seg - 0.1, 0.1, o.hd * 2 + 0.15), '#f6e7c8', cx, 1, 0, g);
    for (let k = 0; k < 10; k++) mk(SPH(rand(0.09, 0.15), 6, 5), pick(goods), cx + rand(-seg / 2 + 0.3, seg / 2 - 0.3), 1.14, rand(-o.hd + 0.2, o.hd - 0.2), g);
    for (const s of [-1, 1]) mk(BOX(0.1, 2.6, 0.1), '#6b4226', cx + s * (seg / 2 - 0.2), 1.3, o.hd - 0.05, g);
    const stripes = 5;
    for (let k = 0; k < stripes; k++) { const st = mk(BOX((seg - 0.1) / stripes, 0.08, o.hd * 2 + 0.6), k % 2 ? c1 : c2, cx - (seg - 0.1) / 2 + (k + 0.5) * (seg - 0.1) / stripes, 2.55, 0.15, tops); st.rotation.x = 0.2; }
  }
  makeFadeable(bakeStatic(tops), o.x, o.z, o.hw);
  bakeStatic(g);
  addBox(o.x, o.z, o.hw, o.hd);
}
function column(o) {
  const g = new THREE.Group(); g.position.set(o.x, 0, o.z); world.group.add(g);
  const stone = '#e8dcc4';
  mk(BOX(o.r * 2.3, 0.4, o.r * 2.3), '#d4c3a1', 0, 0.2, 0, g);
  const top = new THREE.Group(); top.userData.live = true; g.add(top);
  mk(CYL(o.r * 0.82, o.r * 0.92, 4.2, 12), stone, 0, 2.5, 0, top);
  mk(BOX(o.r * 2.2, 0.35, o.r * 2.2), '#d4c3a1', 0, 4.75, 0, top);
  if (Math.random() < 0.6) bougainvillea(top, 0, 4.5, o.r * 0.8, 6);
  makeFadeable(bakeStatic(top), o.x, o.z, o.r + 0.4);
  bakeStatic(g);
  addCircle(o.x, o.z, o.r);
}
function buildObstacles(list, layoutId) {
  for (const o of list) {
    if (o.k === 'water') waterPool(o, layoutId === 'lago');
    else if (o.k === 'hedge') hedgeBlock(o);
    else if (o.k === 'stall') stallRow(o);
    else if (o.k === 'col') column(o);
    else if (o.k === 'tree') parkTreeObstacle(o);
    else if (o.k === 'monument') monument(o);
  }
}

// ---------- breakable props (pots, jugs, crates): break them for pesos ----------
function breakableMesh(kind) {
  if (kind === 'bau' || kind === 'carga') return brChestMesh(kind);
  const g = new THREE.Group();
  if (kind === 'vaso') {
    mk(CYL(0.36, 0.26, 0.55, 10), '#c0643c', 0, 0.275, 0, g); mk(CYL(0.4, 0.4, 0.1, 10), '#a9532f', 0, 0.56, 0, g);
    mk(CYL(0.33, 0.33, 0.04, 10), '#5c4033', 0, 0.6, 0, g, false);
    for (let i = 0; i < 4; i++) mk(ICO(rand(0.15, 0.24), 0), pick(['#4f8a3a', '#5b9a45', '#3e7a2e']), rand(-0.15, 0.15), 0.75 + rand(0, 0.2), rand(-0.15, 0.15), g);
    if (Math.random() < 0.6) mk(ICO(0.1), pick(['#ff70a6', '#ffd166', '#e63946']), 0.05, 1.0, 0, g);
  } else if (kind === 'jarro') {
    const body = mk(SPH(0.34, 10, 8), '#3a6ea5', 0, 0.38, 0, g); body.scale.y = 1.15;
    mk(CYL(0.35, 0.35, 0.07, 10), '#f6e7c8', 0, 0.42, 0, g);
    mk(CYL(0.13, 0.17, 0.26, 8), '#3a6ea5', 0, 0.82, 0, g); mk(CYL(0.18, 0.18, 0.05, 8), '#f6e7c8', 0, 0.95, 0, g);
  } else {
    mk(BOX(0.95, 0.7, 0.95), '#a0703c', 0, 0.35, 0, g);
    for (const y of [0.12, 0.58]) mk(BOX(0.98, 0.08, 0.98), '#7a5230', 0, y, 0, g);
    mk(BOX(0.08, 0.72, 0.98), '#7a5230', 0, 0.36, 0, g);
    for (let i = 0; i < 6; i++) mk(SPH(rand(0.11, 0.16), 6, 5), pick(['#ffbe0b', '#fb8500', '#e63946', '#8ac926']), rand(-0.3, 0.3), 0.8, rand(-0.3, 0.3), g);
  }
  return bakeStatic(g);
}
function spawnBreakable(kind, x, z) {
  const def = BREAKABLES[kind], g = breakableMesh(kind);
  g.position.set(x, 0, z); g.rotation.y = rand(0, TAU); world.group.add(g);
  const col = { t: 'c', x, z, r: def.r }; world.colliders.push(col);
  world.breakables.push({ kind, x, z, r: def.r, hp: def.hp, g, col, lastHit: -9, wobble: 0 });
}
// Clusters of 1–3 props near the walls and obstacles, like urns in Hades.
function placeBreakables(count) {
  let placed = 0;
  for (let tries = 0; tries < 120 && placed < count; tries++) {
    const edge = Math.random() < 0.6;
    const cx = edge ? pick([-1, 1]) * (W - rand(1.1, 2.2)) : rand(-W + 2, W - 2), cz = edge ? rand(-D + 3, D - 3.5) : rand(-D + 3, D - 4);
    const n = Math.min(count - placed, randi(1, 3)), kind = pick(['vaso', 'vaso', 'jarro', 'caixote']);
    for (let k = 0; k < n; k++) {
      const x = clamp(cx + rand(-1.1, 1.1), -W + 0.8, W - 0.8), z = cz + rand(-1.1, 1.1), r = BREAKABLES[kind].r;
      if (!spotFree(x, z, r + 0.35)) continue;
      spawnBreakable(k ? pick(['vaso', 'jarro', kind]) : kind, x, z); placed++;
    }
  }
}
function breakBreakable(b) {
  const i = world.breakables.indexOf(b); if (i < 0) return;
  world.breakables.splice(i, 1);
  const ci = world.colliders.indexOf(b.col); if (ci >= 0) world.colliders.splice(ci, 1);
  world.group.remove(b.g);
  const shards = b.kind === 'bau' ? ['#8d5a2b', '#5c3a1e', '#ffd166', '#c9a227'] : b.kind === 'carga' ? ['#1d3557', '#457b9d', '#f1faee', '#adb5bd'] : b.kind === 'vaso' ? ['#c0643c', '#a9532f', '#5c4033', '#4f8a3a'] : b.kind === 'jarro' ? ['#3a6ea5', '#f6e7c8', '#2a5580'] : ['#a0703c', '#7a5230', '#ffbe0b', '#e63946'];
  burst(b.x, 0.5, b.z, shards, 18, 4.5, 0.17, 0.7, -16, 4);
  burst(b.x, 0.2, b.z, '#efe3c8', 6, 2, 0.25, 0.4, -4, 1);
  AudioSys.sfx(b.kind === 'caixote' ? 'wood' : 'crash', b.x); addShake(0.08);
  netBreakableBroken(b);
  if (br.active) { brChestOpened(b); return; }
  if (net.applying) return; // broken by a teammate: the loot is theirs
  const drop = breakableDrop(b.kind);
  if (game.state === 'play') { spawnCoins(b.x, b.z, drop.coins); if (drop.heal) spawnFood(b.x, b.z, drop.heal); }
  player.broken = (player.broken || 0) + 1;
}
function damageBreakable(b) {
  // Battle royale chests and supply crates are opened by hand (brOpenChest), not broken by hits.
  if (b.kind === 'bau' || b.kind === 'carga') return false;
  if (game.time - b.lastHit < 0.18) return false;
  b.lastHit = game.time; b.hp--; b.wobble = 1;
  if (b.hp <= 0) breakBreakable(b); else { AudioSys.sfx('wood', b.x); burst(b.x, 0.6, b.z, ['#a0703c', '#7a5230'], 6, 2.5, 0.12, 0.35); }
  return true;
}
function hitBreakablesCircle(x, z, r) {
  let hit = false;
  for (let i = world.breakables.length - 1; i >= 0; i--) { const b = world.breakables[i]; if (Math.hypot(b.x - x, b.z - z) < b.r + r && damageBreakable(b)) hit = true; }
  return hit;
}
// Props along a line (the fishing line's crack): `seen` keeps a prop from being hit twice by the same crack.
function hitBreakablesSegment(x1, z1, x2, z2, width, seen) {
  for (let i = world.breakables.length - 1; i >= 0; i--) {
    const b = world.breakables[i];
    if (seen?.has(b) || segmentDistance(b.x, b.z, x1, z1, x2, z2) > width + b.r) continue;
    seen?.add(b); damageBreakable(b);
  }
}
function hitBreakablesArc(px, pz, face, range, arc) {
  for (let i = world.breakables.length - 1; i >= 0; i--) {
    const b = world.breakables[i], dx = b.x - px, dz = b.z - pz, d = Math.hypot(dx, dz);
    if (d > range + b.r) continue;
    if (arc < TAU - 0.01 && d > b.r && Math.abs(angDiff(face, Math.atan2(dx, dz))) > arc / 2 + 0.25) continue;
    damageBreakable(b);
  }
}
function updateBreakables(dt) {
  for (const b of world.breakables) if (b.wobble > 0) { b.wobble = Math.max(0, b.wobble - dt * 4); b.g.rotation.z = Math.sin(b.wobble * 22) * 0.18 * b.wobble; }
}

// ---------- room assembly ----------
// Every stretch of the plaza is a clearing in the wood (see 02a-park.js): the painted park floor, the belt
// of trees around the arena, the avenue to the west, the street to the north and the houses beyond.
function buildRoom(type, th, exits, layoutId = 'praca') {
  clearWorld();
  const layout = ROOM_LAYOUTS[layoutId] || ROOM_LAYOUTS.praca;
  const obstacles = layout.obstacles(W, D);
  buildParkFloor(layout, exits, type, game.room);
  if (type === 'boss' || type === 'army') {
    const len = W + 6;
    for (const s of [-1, 1]) { const side = facadeRow(len, th, false); side.position.set(s * (8 + len / 2), 0, -D - PARK_NORTH.facade); world.group.add(side); }
    schoolBuilding();
  } else {
    const north = facadeRow(2 * W + 30, th, false);
    north.position.set(0, 0, -D - PARK_NORTH.facade); world.group.add(north);
  }
  const west = facadeRow(2 * D + 30, th, false); west.rotation.y = Math.PI / 2; west.position.set(-W - PARK_WEST.facade, 0, 1); world.group.add(west);
  const east = facadeRow(2 * D + 22, th, false); east.rotation.y = -Math.PI / 2; east.position.set(W + PARK_EAST.facade, 0, 1); world.group.add(east);
  if (game.room === 0) plazaEntrance();
  for (const ex of exits) buildExit(ex);
  buildParkStreets(type, exits);

  world.reserved.push({ x: 0, z: D - 2, r: 3.4 });
  for (const ex of exits) world.reserved.push({ x: ex.x, z: -D + 1.2, r: 3 });
  buildObstacles(obstacles, layoutId);
  buildParkTrees(type, exits, obstacles.filter((o) => o.k === 'tree'), game.room);
  // lamps at the corners of the court
  const court = parkCourt(layout, W, D);
  if (court && court.shape !== 'cross') for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * court.rx * 0.78, z = court.z + sz * court.rz * 0.82; if (spotFree(x, z, 1.3)) lamp(x, z); }

  if (type === 'shop') { shopStall(); bunting(-D * 0.35); bunting(D * 0.42, 6.2); }
  else if (type === 'rest') { fountain(0, -1, 1.15); world.reserved.push({ x: 0, z: -1, r: 4.5 }); }
  else if (type === 'boss') { for (const sx of [-1, 1]) for (const sz of [-1, 1]) planter(sx * W * 0.6, sz * D * 0.5, 2, 2); }
  else if (type === 'army') { for (const [x, z] of [[-9, 3], [9, 1], [-9, -4], [9, -6]]) planter(x, z, 2.2, 2); armyBarricade(-5, -2, '#4f673d'); armyBarricade(5, -7, '#456344'); }
  else {
    // A centerpiece only where the layout leaves the middle open (the monument already fills the praça).
    const centerFree = spotFree(0, -1, 3.4);
    const center = !centerFree ? 'vazio' : game.room >= 1 && game.room <= 7 ? (Math.random() < 0.55 ? 'ceiba' : 'palmeiras') : pick(['fonte', 'estatua', 'ceiba', 'fonte', 'vazio', 'palmeiras']);
    if (center === 'fonte') fountain(0, -1);
    else if (center === 'estatua') statue(0, -1);
    else if (center === 'ceiba') ceiba(0, -1);
    else if (center === 'palmeiras') { palm(-3, -1); palm(3, -1); }
    if (centerFree) world.reserved.push({ x: 0, z: -1, r: center === 'vazio' ? 2 : 3.2 });
    const props = randi(layout.props[0], layout.props[1]);
    for (let i = 0, tries = 0; i < props && tries < 200; tries++) {
      const x = rand(-W + 2.5, W - 2.5), z = rand(-D + 3, D - 3.5);
      const kind = pick(['bench', 'planter', 'palm', 'cart', 'lamp', 'bench', 'bench']);
      const r = kind === 'lamp' ? 1 : kind === 'palm' ? 1.6 : 2.2;
      if (!spotFree(x, z, r + 1.2)) continue;
      if (kind === 'bench') bench(x, z, pick([0, Math.PI / 2, Math.PI]));
      else if (kind === 'planter') planter(x, z, rand(1.8, 3), rand(1.2, 1.8));
      else if (kind === 'palm') palm(x, z);
      else if (kind === 'cart') fruitCart(x, z);
      else lamp(x, z);
      i++;
    }
  }
  const breakables = type === 'army' ? 0 : type === 'boss' ? 4 : type === 'shop' || type === 'rest' ? randi(3, 5) : randi(6, 10);
  placeBreakables(breakables);
}
