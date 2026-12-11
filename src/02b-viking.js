// ================= battle royale map: Associação Viking + Volvo (Curitiba) =================
// Laid out from a satellite picture (869 x 750 px, north up): every feature below is given in picture pixels
// and converted with brPx(). Static meshes are merged per chunk (one draw call each) and static colliders go
// into the collision grid. The same ground painting feeds the 3D floor, the minimap and the full map.
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const VK_S = BR_MAP.px, VK_DEG = Math.PI / 180;
// Buildings. rot: degrees (clockwise on the picture). kind 'hall' can be walked into (the roof fades while you are
// inside); 'solid' is a closed block. doors: per side (n/s/e/w), positions along the wall in [-1, 1].
const VK_BUILDINGS = [
  { id: 'galpao1', name: 'Galpão 1 da Volvo', px: 92, py: 128, w: 128, h: 56, rot: -22, hgt: 6, kind: 'hall', wall: '#d7d9d4', roof: '#9aa3a8', floor: '#a9a59b', doors: { s: [-0.5, 0.45], n: [0.1], w: [0], e: [0] } },
  { id: 'galpao2', name: 'Galpão 2 da Volvo', px: 222, py: 58, w: 104, h: 64, rot: -22, hgt: 6.5, kind: 'hall', wall: '#d3d6d2', roof: '#b4bbbf', floor: '#a9a59b', doors: { s: [-0.3, 0.5], e: [0.2], w: [-0.2] } },
  { id: 'galpao3', px: 52, py: 38, w: 104, h: 44, rot: -22, hgt: 5.5, kind: 'solid', wall: '#cfd3d6', roof: '#8e979c' },
  { id: 'volvoNorte', px: 372, py: 42, w: 50, h: 30, rot: -22, hgt: 4, kind: 'solid', wall: '#e8e4da', roof: '#7d6e63' },
  { id: 'portaria', px: 278, py: 228, w: 16, h: 22, rot: -24, hgt: 3.2, kind: 'solid', wall: '#f2efe6', roof: '#b0533c' },
  { id: 'secretaria', px: 512, py: 197, w: 42, h: 46, rot: -26, hgt: 4.2, kind: 'solid', wall: '#efe6d2', roof: '#d6a066' },
  { id: 'zelador', px: 420, py: 232, w: 24, h: 26, rot: -26, hgt: 3.4, kind: 'solid', wall: '#f3ead8', roof: '#9c5a3c' },
  { id: 'ginasio', name: 'Ginásio Viking', px: 661, py: 230, w: 98, h: 126, rot: -24, hgt: 7.5, kind: 'hall', wall: '#ece8de', roof: '#e3e7ea', floor: '#c98f57', court: 'basket', doors: { n: [0], s: [0], e: [-0.4, 0.4], w: [-0.4, 0.4] } },
  { id: 'quadra', name: 'Quadra Coberta', px: 450, py: 382, w: 54, h: 98, rot: -30, hgt: 5.5, kind: 'hall', wall: '#dedbd2', roof: '#a7aeb3', floor: '#4f8a8b', court: 'futsal', doors: { n: [0], s: [0], e: [0], w: [0] } },
  { id: 'vestiario', px: 503, py: 362, w: 18, h: 66, rot: -30, hgt: 3.6, kind: 'solid', wall: '#e9e6de', roof: '#c9cdd0' },
  { id: 'salao', name: 'Salão Social', px: 561, py: 333, w: 90, h: 64, rot: -30, hgt: 5, kind: 'hall', wall: '#f1e6cf', roof: '#b9673f', floor: '#d9c7a7', court: 'party', doors: { s: [-0.4, 0.4], n: [0], w: [0], e: [0] } },
  { id: 'churras', name: 'Churrasqueira', px: 262, py: 476, w: 38, h: 30, rot: -20, hgt: 3.6, kind: 'hall', wall: '#efe0c4', roof: '#8d4a32', floor: '#b98c69', court: 'bbq', doors: { s: [0], e: [0], n: [0.3] } },
  { id: 'bocha', name: 'Cancha de Bocha', px: 397, py: 600, w: 62, h: 78, rot: -20, hgt: 4.6, kind: 'hall', wall: '#d9d8d2', roof: '#8f979b', floor: '#c7b58c', court: 'bocha', doors: { n: [0], s: [0], e: [0], w: [0.2] } },
  { id: 'deposito1', px: 318, py: 712, w: 40, h: 36, rot: -18, hgt: 3.8, kind: 'solid', wall: '#e3d6bf', roof: '#b0683a' },
  { id: 'deposito2', px: 372, py: 694, w: 36, h: 40, rot: -18, hgt: 3.8, kind: 'solid', wall: '#e8e2d6', roof: '#c9c4b8' },
  { id: 'deposito3', px: 420, py: 690, w: 26, h: 32, rot: -18, hgt: 3.4, kind: 'solid', wall: '#e8e2d6', roof: '#a9a296' },
  { id: 'fabrica', name: 'Fábrica da Volvo', px: 705, py: 690, w: 262, h: 82, rot: -14, hgt: 7.5, kind: 'hall', wall: '#e4e6e3', roof: '#eef0f0', floor: '#9fa3a3', court: 'factory', doors: { n: [-0.75, -0.25, 0.25, 0.75], w: [0], e: [0], s: [-0.4, 0.4] } },
  { id: 'fabricaSul', px: 640, py: 745, w: 260, h: 18, rot: -14, hgt: 7, kind: 'solid', wall: '#e4e6e3', roof: '#f4f5f5' },
  { id: 'galpaoLeste', name: 'Galpão Leste', px: 836, py: 352, w: 74, h: 96, rot: -20, hgt: 6.5, kind: 'hall', wall: '#e1e4e2', roof: '#d4d9dc', floor: '#a7aaa8', court: 'factory', doors: { w: [-0.3, 0.4], s: [0] } },
  { id: 'galpaoNE', px: 852, py: 168, w: 34, h: 96, rot: -20, hgt: 6, kind: 'solid', wall: '#e1e4e2', roof: '#dfe3e5' },
  { id: 'garagem', px: 706, py: 86, w: 22, h: 72, rot: -32, hgt: 3.6, kind: 'solid', wall: '#d6d0c4', roof: '#5f5a55' },
];
// Places with a name (landing callouts, map labels, loot).
const VK_POIS = [
  { id: 'galpoes', name: 'Galpões da Volvo', px: 150, py: 95, loot: 9, chests: 3 },
  { id: 'estac', name: 'Estacionamento Norte', px: 578, py: 120, loot: 5, chests: 1 },
  { id: 'ginasio', name: 'Ginásio Viking', px: 661, py: 230, loot: 8, chests: 3 },
  { id: 'drakkar', name: 'Drakkar da Entrada', px: 345, py: 248, loot: 5, chests: 2 },
  { id: 'lago', name: 'Lago', px: 198, py: 318, loot: 5, chests: 2 },
  { id: 'coreto', name: 'Coreto', px: 316, py: 345, loot: 4, chests: 1 },
  { id: 'quadra', name: 'Quadra Coberta', px: 450, py: 382, loot: 6, chests: 2 },
  { id: 'salao', name: 'Salão Social', px: 561, py: 333, loot: 6, chests: 2 },
  { id: 'estadio', name: 'Estádio Viking', px: 650, py: 462, loot: 7, chests: 3 },
  { id: 'churras', name: 'Churrasqueira', px: 262, py: 480, loot: 4, chests: 1 },
  { id: 'jardim', name: 'Jardim', px: 410, py: 480, loot: 4, chests: 1 },
  { id: 'volei', name: 'Vôlei de Areia', px: 210, py: 585, loot: 3, chests: 1 },
  { id: 'campinho', name: 'Campinho', px: 268, py: 640, loot: 4, chests: 1 },
  { id: 'bocha', name: 'Cancha de Bocha', px: 397, py: 600, loot: 5, chests: 2 },
  { id: 'saibro', name: 'Quadras de Saibro', px: 468, py: 573, loot: 4, chests: 1 },
  { id: 'onibus', name: 'Pátio dos Ônibus', px: 640, py: 612, loot: 7, chests: 2 },
  { id: 'fabrica', name: 'Fábrica da Volvo', px: 705, py: 690, loot: 10, chests: 4 },
  { id: 'leste', name: 'Galpão Leste', px: 830, py: 380, loot: 6, chests: 2 },
  { id: 'mata', name: 'Mata das Araucárias', px: 80, py: 520, loot: 6, chests: 2 },
  { id: 'bosqueNorte', name: 'Bosque Norte', px: 790, py: 150, loot: 4, chests: 1 },
  { id: 'estrada', name: 'R. Eduardo Sprada', px: 330, py: 140, loot: 4, chests: 1 },
];
const VK_ROAD = [[0, 262], [150, 205], [300, 150], [440, 95], [560, 45], [660, 0]];
const VK_LAKE = [[167.5, 281], [197.5, 275], [207.5, 285], [215, 310], [225, 335], [227.5, 367.5], [215, 355], [200, 342.5], [187.5, 322.5], [177.5, 300]];
const VK_FORESTS = [
  { pts: [[0, 300], [60, 285], [150, 276], [160, 296], [140, 300], [120, 330], [96, 400], [70, 450], [60, 500], [120, 540], [168, 560], [176, 620], [190, 700], [205, 750], [0, 750]], dens: 1 },
  { pts: [[0, 268], [160, 212], [300, 162], [312, 182], [262, 212], [200, 262], [150, 276], [60, 285], [0, 300]], dens: 0.75 },
  { pts: [[226, 268], [262, 248], [300, 262], [306, 300], [270, 330], [238, 330]], dens: 0.8 },
  { pts: [[232, 360], [290, 372], [336, 430], [316, 455], [276, 452], [236, 420]], dens: 0.85 },
  { pts: [[720, 70], [790, 40], [840, 96], [836, 230], [790, 250], [744, 200]], dens: 0.8 },
  { pts: [[740, 268], [800, 238], [836, 290], [790, 318]], dens: 0.6 },
  { pts: [[286, 590], [346, 560], [352, 650], [318, 690], [290, 660]], dens: 0.75 },
  { pts: [[860, 470], [869, 470], [869, 560], [846, 560]], dens: 0.5 },
];
// Open areas painted on the ground: [shape, color] (rotated rects use the same convention as buildings).
const VK_LOTS = [
  { px: 575, py: 122, w: 150, h: 84, rot: -25, cars: 'rows' },   // estacionamento norte
  { px: 372, py: 412, w: 36, h: 88, rot: -28, cars: 'rows' },    // estacionamento central
  { px: 258, py: 548, w: 62, h: 50, rot: -20, cars: 'rows' },    // estacionamento sul
];
const VK_FIELD = { px: 650, py: 462, w: 222, h: 146, rot: -16 };
const VK_CAMPINHO = { px: 268, py: 640, w: 138, h: 100, rot: -15 };
const VK_SAIBRO = { px: 468, py: 573, w: 90, h: 80, rot: -18 };
const VK_VOLEI = { px: 210, py: 585, w: 54, h: 56, rot: -18 };
const VK_PARQUINHO = { px: 333, py: 512, w: 32, h: 40, rot: -20 };
const VK_CORETO = { px: 316, py: 345, r: 11 };
const VK_DRAKKAR = { px: 352, py: 252, rot: -64 };
const VK_YARDS = [
  { pts: [[0, 0], [330, 0], [330, 120], [250, 150], [140, 190], [0, 240]], color: '#b7b3a8' },                     // pátio dos galpões
  { pts: [[430, 650], [560, 606], [700, 572], [869, 530], [869, 622], [700, 650], [520, 700], [440, 720]], color: '#6d7174' }, // pátio dos ônibus
  { pts: [[500, 700], [869, 610], [869, 750], [470, 750]], color: '#a7aba9' },                                    // em volta da fábrica
  { pts: [[790, 290], [869, 262], [869, 470], [800, 470]], color: '#adb0ad' },                                    // galpão leste
];
const VK_PATHS = [
  { pts: [[318, 170], [340, 232], [372, 300], [392, 336]], w: 11 },
  { pts: [[340, 232], [418, 252], [500, 228], [600, 190]], w: 8 },
  { pts: [[392, 336], [366, 360], [330, 352], [300, 330], [262, 334], [236, 350]], w: 7 },
  { pts: [[392, 336], [430, 330], [500, 300]], w: 8 },
  { pts: [[372, 455], [330, 470], [300, 500], [262, 520], [230, 560]], w: 7 },
  { pts: [[410, 520], [470, 520], [520, 500]], w: 8 },
  { pts: [[150, 360], [190, 380], [236, 350]], w: 5 },
  { pts: [[120, 300], [140, 340], [150, 360], [130, 420], [100, 470]], w: 5 },
  { pts: [[560, 380], [600, 400], [640, 380]], w: 7 },
];

// ---------- geometry helpers ----------
const vkGeo = { box: BOX(1, 1, 1), cyl6: CYL(1, 1, 1, 6), cyl8: CYL(1, 1, 1, 8), cone7: CONE(1, 1, 7), ico0: ICO(1, 0), ico1: ICO(1, 1), sph: SPH(1, 8, 6) };
for (const k in vkGeo) vkGeo[k].userData.shared = true;
const vk = { chunks: new Map(), statics: [], halls: [], cover: null, water: null, minimap: null, ground: null, roofs: [], chests: [], lootSpots: [], trees: [] };
const _vkM = new THREE.Matrix4(), _vkQ = new THREE.Quaternion(), _vkE = new THREE.Euler(), _vkP = new THREE.Vector3(), _vkSc = new THREE.Vector3(), _vkC = new THREE.Color();
let vkRand = Math.random;
// See-through: anything above head height near the line between the hero and the camera is dithered away,
// so trees and roofs never hide the local hero (InstancedMesh-safe; the shadow pass is untouched).
const vkSee = { uSeeP: { value: new THREE.Vector3(0, -99, 0) }, uSeeD: { value: new THREE.Vector3(0, 30, 21).normalize() }, uSeeR: { value: 2.6 } };
function seeThrough(mat, uniforms = vkSee) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSeeW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 seeW = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nseeW = instanceMatrix * seeW;\n#endif\nvSeeW = (modelMatrix * seeW).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSeeP; uniform vec3 uSeeD; uniform float uSeeR; varying vec3 vSeeW;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if (vSeeW.y > uSeeP.y + 1.7) {
        vec2 c = uSeeP.xz + uSeeD.xz * ((vSeeW.y - uSeeP.y) / uSeeD.y);
        float d = length(vSeeW.xz - c);
        if (d < uSeeR) {
          float g = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
          if (d < uSeeR * 0.62 || g > (d - uSeeR * 0.62) / (uSeeR * 0.38)) discard;
        }
      }`);
  };
  mat.customProgramCacheKey = () => 'seeThrough';
  return mat;
}
const vkMat = seeThrough(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 }));
// Queue a static piece: merged into its chunk's single mesh by vkFlush().
function vkAdd(geo, color, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0, tint = 0.05) {
  _vkM.compose(_vkP.set(x, y, z), _vkQ.setFromEuler(_vkE.set(rx, ry, rz, 'YXZ')), _vkSc.set(sx, sy, sz));
  const key = Math.floor((x + 140) / 56) + ',' + Math.floor((z + 140) / 56);
  let list = vk.chunks.get(key); if (!list) vk.chunks.set(key, list = []);
  list.push([geo, color, _vkM.clone(), 1 + (vkRand() - 0.5) * 2 * tint]);
}
// A box in a building's local frame (lx, lz along its axes), rotated with it.
function vkBoxLocal(b, color, lx, y, lz, sx, sy, sz, extraRot = 0) {
  const w = vkLocal(b, lx, lz); vkAdd(vkGeo.box, color, w.x, y, w.z, -b.a + extraRot, sx, sy, sz);
}
function vkLocal(b, lx, lz) { return { x: b.x + lx * b.c - lz * b.s, z: b.z + lx * b.s + lz * b.c }; }
function vkFlush(parent) {
  for (const list of vk.chunks.values()) {
    const geos = list.map(([geo, color, m, k]) => {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      g.deleteAttribute('uv'); g.applyMatrix4(m);
      const n = g.attributes.position.count, col = new Float32Array(n * 3);
      _vkC.set(color).multiplyScalar(k);
      for (let i = 0; i < n; i++) { col[i * 3] = _vkC.r; col[i * 3 + 1] = _vkC.g; col[i * 3 + 2] = _vkC.b; }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return g;
    });
    const merged = mergeGeometries(geos, false); for (const g of geos) g.dispose();
    if (!merged) continue;
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, vkMat); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh);
  }
  vk.chunks.clear();
}
function vkCol(c) { vk.statics.push(c); return c; }
function vkColCircle(x, z, r) { return vkCol({ t: 'c', x, z, r }); }
function vkColRot(x, z, hw, hd, a, low = false) { return addRotBox(x, z, hw, hd, a, low, vk.statics); }
// A rotated rectangle given in picture pixels: centre, half sizes and axes in world units.
function vkRect(o) {
  const c = brPx(o.px, o.py), a = (o.rot || 0) * VK_DEG;
  return { x: c.x, z: c.z, hw: o.w * VK_S / 2, hd: o.h * VK_S / 2, a, c: Math.cos(a), s: Math.sin(a) };
}
function vkInRect(r, x, z, m = 0) { const dx = x - r.x, dz = z - r.z; return Math.abs(dx * r.c + dz * r.s) < r.hw + m && Math.abs(-dx * r.s + dz * r.c) < r.hd + m; }
function vkPoly(pts) { return pts.map(([px, py]) => brPx(px, py)); }
function vkInPoly(poly, x, z) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}
function vkSegDist(x, z, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
  const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / l2, 0, 1);
  return Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
}
function vkLineDist(line, x, z) { let d = Infinity; for (let i = 1; i < line.length; i++) d = Math.min(d, vkSegDist(x, z, line[i - 1], line[i])); return d; }

// ---------- cover grid (1 unit cells): what hides a hero, and where water slows them ----------
const VK_COVER = { tree: 1, bush: 2, roof: 4, water: 8 };
function vkCoverInit() {
  const cols = Math.ceil(BR_MAP.W * 2) + 2, rows = Math.ceil(BR_MAP.D * 2) + 2;
  vk.cover = { cols, rows, a: new Uint8Array(cols * rows) };
}
function vkCoverIdx(x, z) { const g = vk.cover; const cx = Math.floor(x + BR_MAP.W + 1), cz = Math.floor(z + BR_MAP.D + 1); return cx < 0 || cz < 0 || cx >= g.cols || cz >= g.rows ? -1 : cz * g.cols + cx; }
function vkMark(x, z, r, flag) {
  for (let dz = -Math.ceil(r); dz <= Math.ceil(r); dz++) for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) {
    if (dx * dx + dz * dz > r * r + 0.5) continue;
    const i = vkCoverIdx(x + dx, z + dz); if (i >= 0) vk.cover.a[i] |= flag;
  }
}
function vkCoverAt(x, z) { if (!vk.cover) return 0; const i = vkCoverIdx(x, z); return i < 0 ? 0 : vk.cover.a[i]; }
// The hall (enterable building) a point is in, if any.
function vkHallAt(x, z) { for (const h of vk.halls) if (vkInRect(h.r, x, z, -0.3)) return h; return null; }

// ---------- ground painting (3D floor, minimap and full map share it) ----------
function vkPaintGround() {
  const CW = 2048, CH = Math.round(2048 * 750 / 869), k = CW / 869;
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
  const ctx = cv.getContext('2d'); ctx.setTransform(k, 0, 0, k, 0, 0);
  const rng = brRng(90210);
  ctx.fillStyle = '#6f9b4a'; ctx.fillRect(0, 0, 869, 750);
  for (let i = 0; i < 9000; i++) { ctx.fillStyle = ['#668f43', '#79a652', '#6a9446', '#82ad5a'][i % 4]; ctx.fillRect(rng() * 869, rng() * 750, 1.2 + rng() * 2.5, 1 + rng() * 2); }
  const poly = (pts, fill) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
  const line = (pts, w, stroke, dash = null) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.lineWidth = w; ctx.strokeStyle = stroke; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]); };
  const rect = (o, fill, fn) => { ctx.save(); ctx.translate(o.px, o.py); ctx.rotate((o.rot || 0) * VK_DEG); ctx.fillStyle = fill; ctx.fillRect(-o.w / 2, -o.h / 2, o.w, o.h); if (fn) fn(o.w / 2, o.h / 2); ctx.restore(); };
  const lines = (hw, hh, col = 'rgba(255,255,255,0.85)', lw = 1.2) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.strokeRect(-hw + 3, -hh + 3, hw * 2 - 6, hh * 2 - 6); };
  for (const f of VK_FORESTS) poly(f.pts, '#4d7537');
  for (let i = 0; i < 2600; i++) { const x = rng() * 869, y = rng() * 750; ctx.fillStyle = '#41662f'; ctx.globalAlpha = 0.5; ctx.fillRect(x, y, 2, 2); ctx.globalAlpha = 1; }
  for (const y of VK_YARDS) poly(y.pts, y.color);
  // road with sidewalks and a dashed centre line
  line(VK_ROAD, 44, '#c8c1b2'); line(VK_ROAD, 32, '#565b60'); line(VK_ROAD, 1.4, '#f2f2ee', [9, 9]);
  for (const p of VK_PATHS) line(p.pts, p.w, '#d7ccb6');
  // stadium: running track, striped pitch and its lines
  rect({ ...VK_FIELD, w: VK_FIELD.w + 34, h: VK_FIELD.h + 34 }, '#a4573a', (hw, hh) => { ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 0.8; for (let i = 1; i < 4; i++) ctx.strokeRect(-hw + i * 4, -hh + i * 4, (hw - i * 4) * 2, (hh - i * 4) * 2); });
  rect(VK_FIELD, '#5ea443', (hw, hh) => {
    for (let i = 0; i < 12; i++) { ctx.fillStyle = i % 2 ? '#64ab48' : '#589c3f'; ctx.fillRect(-hw + i * hw / 6, -hh, hw / 6, hh * 2); }
    lines(hw, hh); ctx.beginPath(); ctx.moveTo(0, -hh + 3); ctx.lineTo(0, hh - 3); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 20, 0, TAU); ctx.stroke();
    for (const s of [-1, 1]) { ctx.strokeRect(s > 0 ? hw - 3 - 36 : -hw + 3, -44, 36, 88); ctx.strokeRect(s > 0 ? hw - 3 - 14 : -hw + 3, -20, 14, 40); }
  });
  rect(VK_CAMPINHO, '#67a249', (hw, hh) => { for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#6aa64c' : '#609a43'; ctx.fillRect(-hw + i * hw / 4, -hh, hw / 4, hh * 2); } lines(hw, hh); ctx.beginPath(); ctx.moveTo(0, -hh + 3); ctx.lineTo(0, hh - 3); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.stroke(); });
  rect(VK_SAIBRO, '#c8653b', (hw, hh) => { for (const s of [-1, 1]) { ctx.save(); ctx.translate(s * hw / 2, 0); lines(hw / 2 - 2, hh - 2); ctx.beginPath(); ctx.moveTo(-hw / 2 + 5, 0); ctx.lineTo(hw / 2 - 5, 0); ctx.stroke(); ctx.restore(); } });
  rect(VK_VOLEI, '#e6d095', (hw, hh) => lines(hw - 4, hh - 4, 'rgba(60,40,20,0.5)'));
  rect(VK_PARQUINHO, '#c4473c');
  for (const lot of VK_LOTS) rect(lot, '#64686b', (hw, hh) => { ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 0.8; for (let x = -hw + 4; x < hw - 2; x += 7) { ctx.beginPath(); ctx.moveTo(x, -hh + 2); ctx.lineTo(x, -hh + 14); ctx.moveTo(x, hh - 14); ctx.lineTo(x, hh - 2); ctx.stroke(); } });
  // the lake: muddy shore, then water
  poly(VK_LAKE_PX(1.18), '#a8956b'); poly(VK_LAKE_PX(1.0), '#3a85a8');
  // floors of the halls (painted courts inside)
  for (const b of VK_BUILDINGS) {
    rect(b, b.kind === 'hall' ? b.floor : '#8d8a82', (hw, hh) => {
      if (b.court === 'basket' || b.court === 'futsal') { lines(hw - 4, hh - 4, 'rgba(255,255,255,0.8)', 1); ctx.beginPath(); ctx.moveTo(-hw + 7, 0); ctx.lineTo(hw - 7, 0); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, Math.min(hw, hh) * 0.25, 0, TAU); ctx.stroke(); }
      if (b.court === 'bocha') { ctx.fillStyle = '#b59e70'; for (const s of [-1, 1]) ctx.fillRect(s * hw / 2 - hw / 3, -hh + 6, hw / 1.5, hh * 2 - 12); }
      if (b.court === 'factory') { ctx.fillStyle = '#e9c46a'; for (let x = -hw + 10; x < hw - 10; x += 16) ctx.fillRect(x, -1, 9, 2); }
    });
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return { canvas: cv, tex };
}
function VK_LAKE_PX(scale) {
  const cx = VK_LAKE.reduce((s, p) => s + p[0], 0) / VK_LAKE.length, cy = VK_LAKE.reduce((s, p) => s + p[1], 0) / VK_LAKE.length;
  // the pond is drawn 1.35x bigger than on the photo so it plays as a real place to fight around
  return VK_LAKE.map(([x, y]) => [cx + (x - cx) * 1.35 * scale, cy + (y - cy) * 1.35 * scale]);
}

// ---------- props ----------
function vkTreeBroad(x, z, s = 1) {
  const h = 2.2 * s;
  vkAdd(vkGeo.cyl6, '#6b4a32', x, h / 2, z, 0, 0.22 * s, h, 0.22 * s);
  const col = ['#3f7d3a', '#4a8a3c', '#376f33', '#5a933f', '#2f6b39'][Math.floor(vkRand() * 5)];
  vkAdd(vkGeo.ico0, col, x, h + 1.1 * s, z, vkRand() * TAU, 1.9 * s, 1.5 * s, 1.9 * s);
  vkAdd(vkGeo.ico0, col, x + 0.6 * s, h + 1.7 * s, z - 0.4 * s, vkRand() * TAU, 1.2 * s, 1.1 * s, 1.2 * s);
  vkColCircle(x, z, 0.38 * s); vkMark(x, z, 2.1 * s, VK_COVER.tree); vk.trees.push({ x, z, r: 2 * s });
}
// Araucária, the Paraná pine: a tall bare trunk with flat tiers of branches on top.
function vkAraucaria(x, z, s = 1) {
  const h = 7.5 * s;
  vkAdd(vkGeo.cyl6, '#5b4030', x, h / 2, z, 0, 0.26 * s, h, 0.26 * s);
  const col = ['#2d5a32', '#26502d', '#335f36'][Math.floor(vkRand() * 3)];
  for (let i = 0; i < 3; i++) vkAdd(vkGeo.cyl8, col, x, h - 0.6 + i * 0.75 * s, z, vkRand() * TAU, (2.6 - i * 0.55) * s, 0.35 * s, (2.6 - i * 0.55) * s);
  vkAdd(vkGeo.cone7, col, x, h + 1.7 * s, z, 0, 1.2 * s, 0.6 * s, 1.2 * s);
  vkColCircle(x, z, 0.42 * s); vkMark(x, z, 2.4 * s, VK_COVER.tree); vk.trees.push({ x, z, r: 2.6 * s });
}
function vkBush(x, z, s = 1) {
  const col = ['#3e7a35', '#4c8b3c', '#356b2f'][Math.floor(vkRand() * 3)];
  vkAdd(vkGeo.ico0, col, x, 0.55 * s, z, vkRand() * TAU, 1.1 * s, 0.85 * s, 1.1 * s);
  vkAdd(vkGeo.ico0, col, x + 0.55 * s, 0.45 * s, z + 0.3 * s, vkRand() * TAU, 0.75 * s, 0.65 * s, 0.75 * s);
  vkMark(x, z, 1.1 * s, VK_COVER.bush);
}
function vkCar(x, z, a, col) {
  const b = { x, z, a, c: Math.cos(a), s: Math.sin(a) };
  vkBoxLocal(b, col, 0, 0.55, 0, 1.75, 0.7, 3.6); vkBoxLocal(b, shade(col, 0.9), 0, 1.15, 0.2, 1.55, 0.55, 1.9);
  vkBoxLocal(b, '#9fc3d6', 0, 1.15, 0.2, 1.6, 0.42, 1.7);
  for (const sx of [-0.8, 0.8]) for (const sz of [-1.15, 1.15]) { const w = vkLocal(b, sx, sz); vkAdd(vkGeo.cyl8, '#222', w.x, 0.32, w.z, -a, 0.32, 0.25, 0.32, 0, Math.PI / 2); }
  vkColRot(x, z, 0.9, 1.85, a);
}
// The red biarticulated bus of Curitiba (built by Volvo right here).
function vkBus(x, z, a, col = '#d62828') {
  const b = { x, z, a, c: Math.cos(a), s: Math.sin(a) };
  for (const seg of [-8, 0, 8]) {
    vkBoxLocal(b, col, seg, 1.55, 0, 7.4, 2.3, 2.5); vkBoxLocal(b, '#2b3a44', seg, 2.0, 0, 7.5, 0.7, 2.56);
    vkBoxLocal(b, '#f1f1ef', seg, 2.85, 0, 7.4, 0.12, 2.5);
    for (const wz of [-0.95, 0.95]) for (const wx of [-2.5, 2.5]) { const w = vkLocal(b, seg + wx, wz); vkAdd(vkGeo.cyl8, '#1d1d1d', w.x, 0.5, w.z, -a, 0.5, 0.35, 0.5, Math.PI / 2); }
  }
  for (const j of [-4, 4]) vkBoxLocal(b, '#3a3a3a', j, 1.5, 0, 0.7, 2.1, 2.3);
  vkColRot(x, z, 12, 1.3, a);
}
function vkTruck(x, z, a) {
  const b = { x, z, a, c: Math.cos(a), s: Math.sin(a) };
  vkBoxLocal(b, '#1f4e8c', -4, 1.6, 0, 2.4, 2.6, 2.5); vkBoxLocal(b, '#9fc3d6', -5.1, 2.1, 0, 0.12, 0.9, 2.2);
  vkBoxLocal(b, pick(['#e9ecef', '#adb5bd', '#ffbe0b', '#2a9d8f']), 1.8, 1.9, 0, 8.6, 2.9, 2.6);
  for (const wx of [-4.2, 0.5, 4.5]) for (const wz of [-1, 1]) { const w = vkLocal(b, wx, wz); vkAdd(vkGeo.cyl8, '#1d1d1d', w.x, 0.5, w.z, -a, 0.5, 0.4, 0.5, Math.PI / 2); }
  vkColRot(x, z, 6.4, 1.35, a);
}
function vkContainer(x, z, a, col, h = 2.6) {
  const b = { x, z, a, c: Math.cos(a), s: Math.sin(a) };
  vkBoxLocal(b, col, 0, h / 2, 0, 6, h, 2.4);
  for (let i = -2.5; i <= 2.5; i += 0.5) vkBoxLocal(b, shade(col, 0.82), i, h / 2, 0, 0.08, h - 0.1, 2.46);
  vkColRot(x, z, 3, 1.2, a);
}
function vkCrates(x, z, a) {
  const b = { x, z, a, c: Math.cos(a), s: Math.sin(a) };
  vkBoxLocal(b, '#a0703c', 0, 0.55, 0, 1.1, 1.1, 1.1); vkBoxLocal(b, '#8c6034', 1.15, 0.55, 0.1, 1.1, 1.1, 1.1); vkBoxLocal(b, '#b07d48', 0.5, 1.6, 0.05, 1.05, 1, 1.05);
  vkColRot(x + b.c * 0.55, z + b.s * 0.55, 1.15, 0.6, a);
}
function vkBench(x, z, a) {
  const b = { x, z, a, c: Math.cos(a), s: Math.sin(a) };
  vkBoxLocal(b, '#8b5a2b', 0, 0.45, 0, 1.8, 0.1, 0.5); vkBoxLocal(b, '#8b5a2b', 0, 0.75, -0.22, 1.8, 0.4, 0.08);
  vkColRot(x, z, 0.9, 0.3, a);
}
function vkLampPost(x, z) { vkAdd(vkGeo.cyl6, '#4a4e52', x, 2.6, z, 0, 0.08, 5.2, 0.08); vkAdd(vkGeo.box, '#f8f4e3', x, 5.25, z, 0, 0.5, 0.2, 0.3); vkColCircle(x, z, 0.15); }
function vkGoal(b, lx, lz, w = 3.6) {
  for (const s of [-1, 1]) { const p = vkLocal(b, lx, lz + s * w / 2); vkAdd(vkGeo.box, '#ffffff', p.x, 1.1, p.z, -b.a, 0.14, 2.2, 0.14); vkColCircle(p.x, p.z, 0.12); }
  const top = vkLocal(b, lx, lz); vkAdd(vkGeo.box, '#ffffff', top.x, 2.2, top.z, -b.a, 0.14, 0.14, w);
}
// Fence along a rotated rectangle with gaps (gaps: list of [side, from, to] in [-1, 1]).
function vkFence(r, h = 2.2, col = '#8a9a8f', gaps = []) {
  const sides = [['n', r.hw, -r.hd, 1, 0], ['s', r.hw, r.hd, 1, 0], ['w', r.hd, -r.hw, 0, 1], ['e', r.hd, r.hw, 0, 1]];
  const b = { x: r.x, z: r.z, a: r.a, c: r.c, s: r.s };
  for (const [side, half, off, ax] of sides) {
    const holes = gaps.filter((g) => g[0] === side).map((g) => [g[1] * half, g[2] * half]).sort((p, q) => p[0] - q[0]);
    let from = -half;
    const segs = [];
    for (const [a0, a1] of holes) { if (a0 > from) segs.push([from, a0]); from = Math.max(from, a1); }
    if (from < half) segs.push([from, half]);
    for (const [s0, s1] of segs) {
      const mid = (s0 + s1) / 2, len = s1 - s0; if (len < 0.2) continue;
      const lx = ax ? mid : off, lz = ax ? off : mid;
      vkBoxLocal(b, col, lx, h / 2, lz, ax ? len : 0.08, h, ax ? 0.08 : len);
      const w = vkLocal(b, lx, lz); vkColRot(w.x, w.z, ax ? len / 2 : 0.1, ax ? 0.1 : len / 2, r.a);
    }
  }
}
// Stepped bleachers along a rectangle's local x axis (the steps rise towards -z).
function vkBleachers(r, steps = 4, col = '#9aa1a6', roof = null) {
  const b = { x: r.x, z: r.z, a: r.a, c: r.c, s: r.s }, depth = r.hd * 2 / steps;
  for (let i = 0; i < steps; i++) vkBoxLocal(b, i % 2 ? col : shade(col, 1.08), 0, 0.3 + i * 0.32, r.hd - depth * (i + 0.5), r.hw * 2, 0.6 + i * 0.64, depth);
  if (roof) { vkBoxLocal(b, roof, 0, 3.6, -r.hd * 0.2, r.hw * 2 + 0.4, 0.18, r.hd * 2.2); for (const s of [-1, 1]) for (let x = -r.hw; x <= r.hw; x += r.hw / 2) { const w = vkLocal(b, x, -r.hd + 0.2); vkAdd(vkGeo.box, '#6c757d', w.x, 1.8, w.z, -b.a, 0.15, 3.6, 0.15); } }
  vkColRot(r.x, r.z, r.hw, r.hd, r.a);
}
// Viking longship on the entrance lawn: the club's landmark (and good cover).
function vkDrakkar() {
  const c = brPx(VK_DRAKKAR.px, VK_DRAKKAR.py), a = VK_DRAKKAR.rot * VK_DEG, b = { x: c.x, z: c.z, a, c: Math.cos(a), s: Math.sin(a) };
  for (let i = -4; i <= 4; i++) { const w = 1.5 - Math.abs(i) * 0.12, h = 0.9 + Math.abs(i) * 0.12; vkBoxLocal(b, '#7b4b2a', i * 0.9, h / 2 + 0.1, 0, 0.95, h, w * 2); }
  for (const s of [-1, 1]) vkBoxLocal(b, '#5e3a20', 0, 1.25, s * 1.42, 8.4, 0.2, 0.12);
  for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) { const w = vkLocal(b, i * 1.05, s * 1.5); vkAdd(vkGeo.cyl8, i % 2 ? '#d62828' : '#ffd166', w.x, 1.2, w.z, -a, 0.42, 0.08, 0.42, Math.PI / 2); }
  for (const e of [-1, 1]) { const w = vkLocal(b, e * 4.7, 0); vkAdd(vkGeo.cone7, '#5e3a20', w.x, 2.3, w.z, -a, 0.35, 2.4, 0.35, 0, -e * 0.5); }
  const head = vkLocal(b, 5.3, 0); vkAdd(vkGeo.ico0, '#2a9d8f', head.x, 3.3, head.z, 0, 0.45, 0.4, 0.45);
  vkBoxLocal(b, '#5e3a20', 0, 3.2, 0, 0.2, 5, 0.2);
  vkBoxLocal(b, '#f8f1e3', 0, 3.8, 0, 0.1, 2.6, 3.2); vkBoxLocal(b, '#d62828', 0, 3.8, 0, 0.12, 2.6, 0.7); vkBoxLocal(b, '#d62828', 0, 3.8, 1.1, 0.12, 2.6, 0.5); vkBoxLocal(b, '#d62828', 0, 3.8, -1.1, 0.12, 2.6, 0.5);
  vkColRot(c.x, c.z, 4.6, 1.45, a);
}
function vkCoreto() {
  const c = brPx(VK_CORETO.px, VK_CORETO.py), r = VK_CORETO.r * VK_S;
  vkAdd(vkGeo.cyl8, '#e9e4d8', c.x, 0.2, c.z, 0, r, 0.4, r);
  for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.2, x = c.x + Math.sin(a) * (r - 0.3), z = c.z + Math.cos(a) * (r - 0.3); vkAdd(vkGeo.cyl6, '#ffffff', x, 1.9, z, 0, 0.14, 3.3, 0.14); vkColCircle(x, z, 0.18); }
  vkAdd(vkGeo.cone7, '#7a3b2e', c.x, 4.2, c.z, 0, r + 0.6, 1.6, r + 0.6);
  vkAdd(vkGeo.sph, '#ffd166', c.x, 5.1, c.z, 0, 0.22, 0.22, 0.22);
}
function vkBusStop(px, py, rot) {
  const c = brPx(px, py), a = rot * VK_DEG, b = { x: c.x, z: c.z, a, c: Math.cos(a), s: Math.sin(a) };
  vkBoxLocal(b, '#9aa5ad', 0, 2.5, 0, 3.6, 0.12, 1.6); vkBoxLocal(b, '#bfe2f0', 0, 1.3, -0.7, 3.4, 2.2, 0.06);
  for (const s of [-1, 1]) { const w = vkLocal(b, s * 1.7, 0.6); vkAdd(vkGeo.box, '#6c757d', w.x, 1.25, w.z, -a, 0.1, 2.5, 0.1); }
  vkColRot(c.x, c.z, 1.8, 0.5, a);
}
function vkPlayground() {
  const r = vkRect(VK_PARQUINHO), b = { x: r.x, z: r.z, a: r.a, c: r.c, s: r.s };
  vkBoxLocal(b, '#ffbe0b', -1.6, 1.3, -1, 1.4, 2.6, 1.4); vkBoxLocal(b, '#4cc9f0', -1.6, 1.1, 1.0, 0.9, 0.12, 3.0);
  for (const s of [-1, 1]) { const w = vkLocal(b, 1.8 + s * 1.2, 0); vkAdd(vkGeo.box, '#e63946', w.x, 1.3, w.z, -b.a, 0.12, 2.6, 0.12); }
  const top = vkLocal(b, 1.8, 0); vkAdd(vkGeo.box, '#e63946', top.x, 2.6, top.z, -b.a + Math.PI / 2, 0.12, 0.12, 2.6);
  for (const s of [-0.5, 0.5]) { const w = vkLocal(b, 1.8 + s, 0); vkAdd(vkGeo.box, '#3a86ff', w.x, 0.7, w.z, -b.a, 0.5, 0.08, 0.3); }
  vkColRot(vkLocal(b, -1.6, -1).x, vkLocal(b, -1.6, -1).z, 0.7, 0.7, r.a);
}

// ---------- buildings ----------
function vkBuilding(def, parent) {
  const r = vkRect(def), b = { x: r.x, z: r.z, a: r.a, c: r.c, s: r.s }, h = def.hgt;
  if (def.kind === 'solid') {
    vkBoxLocal(b, def.wall, 0, h / 2, 0, r.hw * 2, h, r.hd * 2);
    vkBoxLocal(b, def.roof, 0, h + 0.15, 0, r.hw * 2 + 0.5, 0.3, r.hd * 2 + 0.5);
    vkBoxLocal(b, shade(def.wall, 0.75), 0, 0.4, 0, r.hw * 2 + 0.05, 0.8, r.hd * 2 + 0.05);
    vkColRot(r.x, r.z, r.hw, r.hd, r.a);
    return;
  }
  // hall: four walls with door gaps, a separate roof that fades out while the local hero is inside
  const T = 0.35, DW = 3.4, doors = def.doors || {};
  const wallSide = (side) => {
    const along = side === 'n' || side === 's', half = along ? r.hw : r.hd;
    const off = side === 'n' ? -r.hd : side === 's' ? r.hd : side === 'w' ? -r.hw : r.hw;
    const holes = (doors[side] || []).map((f) => [f * half - DW / 2, f * half + DW / 2]).sort((p, q) => p[0] - q[0]);
    let from = -half; const segs = [];
    for (const [a0, a1] of holes) { if (a0 > from) segs.push([from, a0]); from = Math.max(from, a1); }
    if (from < half) segs.push([from, half]);
    for (const [s0, s1] of segs) {
      const mid = (s0 + s1) / 2, len = s1 - s0; if (len < 0.1) continue;
      const lx = along ? mid : off, lz = along ? off : mid;
      vkBoxLocal(b, def.wall, lx, h / 2, lz, along ? len : T, h, along ? T : len);
      vkBoxLocal(b, shade(def.wall, 0.75), lx, 0.45, lz, along ? len + 0.02 : T + 0.06, 0.9, along ? T + 0.06 : len + 0.02);
      const w = vkLocal(b, lx, lz); vkColRot(w.x, w.z, along ? len / 2 : T / 2, along ? T / 2 : len / 2, r.a);
    }
    // lintels over the doors
    for (const [a0, a1] of holes) { const mid = (a0 + a1) / 2, lx = along ? mid : off, lz = along ? off : mid; vkBoxLocal(b, def.wall, lx, h - 0.6, lz, along ? DW : T, 1.2, along ? T : DW); }
  };
  for (const side of ['n', 's', 'e', 'w']) wallSide(side);
  const roofMat = new THREE.MeshStandardMaterial({ color: def.roof, flatShading: true, roughness: 0.85, transparent: true });
  const roof = new THREE.Group(); roof.position.set(r.x, h, r.z); roof.rotation.y = -r.a; parent.add(roof);
  const slab = new THREE.Mesh(vkGeo.box, roofMat); slab.scale.set(r.hw * 2 + 0.7, 0.35, r.hd * 2 + 0.7); slab.position.y = 0.17; slab.castShadow = true; slab.receiveShadow = true; roof.add(slab);
  const ridge = new THREE.Mesh(vkGeo.box, roofMat); ridge.scale.set(r.hw * 2 + 0.7, 0.5, 1.2); ridge.position.y = 0.5; ridge.castShadow = true; roof.add(ridge);
  roofMat.userData.ownMat = true;
  const hall = { def, r, roof, mat: roofMat, op: 1 };
  vk.halls.push(hall);
  for (let x = -r.hw + 1; x < r.hw; x += 1) for (let z = -r.hd + 1; z < r.hd; z += 1) { const w = vkLocal(b, x, z); const i = vkCoverIdx(w.x, w.z); if (i >= 0) vk.cover.a[i] |= VK_COVER.roof; }
  vkHallInterior(def, r, b);
}
function vkHallInterior(def, r, b) {
  if (def.court === 'basket') {
    vkBleachers({ ...r, x: vkLocal(b, -r.hw + 2, 0).x, z: vkLocal(b, -r.hw + 2, 0).z, hw: 1.6, hd: r.hd * 0.55, c: r.c, s: r.s, a: r.a }, 3, '#c0392b');
    for (const s of [-1, 1]) { const w = vkLocal(b, 0, s * (r.hd - 1.2)); vkAdd(vkGeo.box, '#495057', w.x, 1.8, w.z, -b.a, 0.18, 3.6, 0.18); vkAdd(vkGeo.box, '#ffffff', w.x, 3.5, w.z - s * 0.2 * b.c, -b.a, 1.6, 1.0, 0.1); vkColCircle(w.x, w.z, 0.25); }
  } else if (def.court === 'futsal') {
    const turned = { ...b, a: b.a - Math.PI / 2, c: Math.cos(b.a - Math.PI / 2), s: Math.sin(b.a - Math.PI / 2) };
    for (const s of [-1, 1]) { const w = vkLocal(b, 0, s * (r.hd - 1)); vkGoal({ ...turned, x: w.x, z: w.z }, 0, 0, 3); }
  } else if (def.court === 'party') {
    for (let i = 0; i < 6; i++) { const lx = -r.hw + 3 + (i % 3) * (r.hw * 0.66), lz = -r.hd * 0.35 + Math.floor(i / 3) * r.hd * 0.7; const w = vkLocal(b, lx, lz); vkAdd(vkGeo.cyl8, '#f8f9fa', w.x, 0.75, w.z, 0, 0.9, 0.1, 0.9); vkAdd(vkGeo.cyl6, '#6c757d', w.x, 0.37, w.z, 0, 0.1, 0.74, 0.1); vkColCircle(w.x, w.z, 0.85); }
    vkBoxLocal(b, '#7b4b2a', r.hw - 2, 0.4, 0, 3, 0.8, r.hd * 1.1); const st = vkLocal(b, r.hw - 2, 0); vkColRot(st.x, st.z, 1.5, r.hd * 0.55, r.a, true);
  } else if (def.court === 'bbq') {
    vkBoxLocal(b, '#8d6e63', 0, 0.6, -r.hd + 1.1, r.hw * 1.4, 1.2, 1.2); vkBoxLocal(b, '#3d3d3d', 0, 1.3, -r.hd + 1.1, r.hw * 1.2, 0.3, 0.9);
    const w = vkLocal(b, 0, -r.hd + 1.1); vkColRot(w.x, w.z, r.hw * 0.7, 0.6, r.a);
    vkBoxLocal(b, '#a0703c', 0, 0.75, 1, r.hw * 1.1, 0.1, 1.5); const t = vkLocal(b, 0, 1); vkColRot(t.x, t.z, r.hw * 0.55, 0.75, r.a);
  } else if (def.court === 'bocha') {
    for (const s of [-1, 1]) { const lx = s * r.hw / 2; for (const sz of [-1, 1]) vkBoxLocal(b, '#7b4b2a', lx + sz * r.hw / 3, 0.25, 0, 0.2, 0.5, r.hd * 1.7); const w = vkLocal(b, lx - r.hw / 3, 0); vkColRot(w.x, w.z, 0.12, r.hd * 0.85, r.a); const w2 = vkLocal(b, lx + r.hw / 3, 0); vkColRot(w2.x, w2.z, 0.12, r.hd * 0.85, r.a); }
  } else if (def.court === 'factory') {
    const n = Math.floor(r.hw / 7);
    for (let i = -n + 1; i < n; i += 2) {
      const lx = i * 6.5, w = vkLocal(b, lx, -r.hd * 0.25);
      vkBoxLocal(b, '#5c677d', lx, 0.6, -r.hd * 0.25, 4.6, 1.2, 1.8); vkBoxLocal(b, '#ffbe0b', lx, 1.5, -r.hd * 0.25, 1.2, 0.6, 1.2); vkColRot(w.x, w.z, 2.3, 0.9, r.a);
      if (vkRand() < 0.6) { const w2 = vkLocal(b, lx + 3, r.hd * 0.35); vkCrates(w2.x, w2.z, r.a); }
    }
  }
}

// ---------- the whole map ----------
function buildVikingMap() {
  // The map must come out identical on every machine: props and trees roll from a fixed seed.
  const realRandom = Math.random;
  Math.random = brRng(777); vkRand = brRng(20260101);
  try { buildVikingMapNow(); } finally { Math.random = realRandom; vkRand = Math.random; }
}
function buildVikingMapNow() {
  clearWorld();
  vk.halls = []; vk.statics = []; vk.trees = []; vk.chests = []; vk.lootSpots = [];
  vkCoverInit();
  setRoomSize(BR_MAP.W, BR_MAP.D);
  const g = world.group;
  scene.background.set('#c9d3d8'); scene.fog.color.set('#c9d3d8'); scene.fog._fit = 0;
  // ground: the painted satellite layout, plus a wide surround beyond the fences
  const ground = vk.ground || (vk.ground = vkPaintGround());
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(869 * VK_S, 750 * VK_S).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: ground.tex, roughness: 0.95 }));
  plane.receiveShadow = true; plane.material.userData.ownMat = true; g.add(plane);
  mk(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), '#59713f', 0, -0.05, 0, g, false);
  // outer fence
  for (const [x, z, w, d] of [[0, -BR_MAP.D - 0.3, BR_MAP.W * 2, 0.15], [0, BR_MAP.D + 0.3, BR_MAP.W * 2, 0.15], [-BR_MAP.W - 0.3, 0, 0.15, BR_MAP.D * 2], [BR_MAP.W + 0.3, 0, 0.15, BR_MAP.D * 2]]) vkAdd(vkGeo.box, '#7d8a80', x, 1.3, z, 0, w, 2.6, d);
  // lake: water surface, slow wading area, a dock and a few ducks of reeds
  const lake = VK_LAKE_PX(1).map(([px, py]) => brPx(px, py));
  const shape = new THREE.Shape(lake.map((p) => new THREE.Vector2(p.x, -p.z)));
  const water = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), waterMat); water.position.y = 0.04; water.receiveShadow = true; g.add(water);
  vk.water = lake;
  for (let x = -BR_MAP.W; x < BR_MAP.W; x += 1) for (let z = -BR_MAP.D; z < BR_MAP.D; z += 1) if (vkInPoly(lake, x + 0.5, z + 0.5)) { const i = vkCoverIdx(x + 0.5, z + 0.5); if (i >= 0) vk.cover.a[i] |= VK_COVER.water; }
  { const d = brPx(229, 330), a = -10 * VK_DEG, b = { x: d.x, z: d.z, a, c: Math.cos(a), s: Math.sin(a) }; vkBoxLocal(b, '#8b5e34', -2.5, 0.25, 0, 6, 0.18, 1.6); for (const s of [-1, 1]) for (const x of [-5, -2.5, 0]) { const w = vkLocal(b, x, s * 0.7); vkAdd(vkGeo.cyl6, '#5e3a20', w.x, 0.2, w.z, 0, 0.1, 0.6, 0.1); } }
  for (let i = 0; i < 26; i++) { const p = lake[i % lake.length], q = lake[(i + 1) % lake.length], t = vkRand(); vkAdd(vkGeo.cyl6, '#7a8f3c', lerp(p.x, q.x, t) + rand(-0.4, 0.4), 0.6, lerp(p.z, q.z, t) + rand(-0.4, 0.4), 0, 0.05, 1.2, 0.05); }
  // road: bus stops along R. Eduardo Sprada and a bus waiting at one of them
  vkBusStop(112, 222, -21); vkBusStop(70, 250, -21);
  { const p = brPx(205, 190); vkBus(p.x, p.z, -20 * VK_DEG); }
  { const p = brPx(470, 70); vkCar(p.x, p.z, (-22 + 90) * VK_DEG, '#3a86ff'); const q = brPx(30, 260); vkCar(q.x, q.z, (-21 + 90) * VK_DEG, '#e9ecef'); }
  // the club's fence along the road, open at the entrance
  { const roadPts = vkPoly(VK_ROAD); for (let i = 1; i < roadPts.length; i++) { const a = roadPts[i - 1], b = roadPts[i]; const len = Math.hypot(b.x - a.x, b.z - a.z), ang = Math.atan2(b.z - a.z, b.x - a.x), nx = -Math.sin(ang), nz = Math.cos(ang); for (let t = 0; t < len; t += 3) { const x = a.x + Math.cos(ang) * t + nx * 5.6, z = a.z + Math.sin(ang) * t + nz * 5.6; const gate = brPx(322, 168); if (Math.hypot(x - gate.x, z - gate.z) < 5) continue; if (Math.abs(x) > BR_MAP.W - 1 || Math.abs(z) > BR_MAP.D - 1) continue; vkAdd(vkGeo.box, '#7d8a80', x, 1.1, z, -ang, 3, 2.2, 0.08); vkColRot(x, z, 1.5, 0.08, ang); } } }
  for (const def of VK_BUILDINGS) vkBuilding(def, g);
  // parking lots full of cars
  for (const lot of VK_LOTS) {
    const r = vkRect(lot), b = { x: r.x, z: r.z, a: r.a, c: r.c, s: r.s };
    for (const row of [-1, 1]) for (let x = -r.hw + 1.6; x < r.hw - 1.2; x += 1.7) {
      if (vkRand() < 0.35) continue;
      const w = vkLocal(b, x, row * (r.hd - 2.2)); vkCar(w.x, w.z, r.a + Math.PI / 2 + rand(-0.06, 0.06), pick(['#e9ecef', '#adb5bd', '#212529', '#d62828', '#3a86ff', '#ffbe0b', '#6c757d', '#2a9d8f']));
    }
    for (let i = 0; i < 4; i++) { const w = vkLocal(b, -r.hw + 2 + i * (r.hw * 2 - 4) / 3, 0); vkLampPost(w.x, w.z); }
  }
  // stadium: goals, bleachers, floodlights and the fence around the track
  { const r = vkRect(VK_FIELD), b = { x: r.x, z: r.z, a: r.a, c: r.c, s: r.s };
    vkGoal(b, -r.hw + 0.4, 0, 5); vkGoal(b, r.hw - 0.4, 0, 5);
    const outer = { ...r, hw: r.hw + 4.6, hd: r.hd + 4.6 };
    vkFence(outer, 1.2, '#b7c0c7', [['n', -0.85, -0.6], ['n', 0.6, 0.85], ['s', -0.2, 0.2], ['w', -0.15, 0.15], ['e', -0.15, 0.15]]);
    const west = vkLocal(b, -r.hw - 8.2, 0); vkBleachers({ x: west.x, z: west.z, hw: 2.2, hd: r.hd * 0.9, a: r.a, c: r.c, s: r.s }, 4, '#a7b0b6', '#c8553d');
    const north = vkLocal(b, -r.hw * 0.25, -r.hd - 7.6); vkBleachers({ x: north.x, z: north.z, hw: r.hw * 0.42, hd: 1.8, a: r.a, c: r.c, s: r.s }, 3, '#adb5bd', '#e9ecef');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const w = vkLocal(b, sx * (r.hw + 6), sz * (r.hd + 6)); vkAdd(vkGeo.cyl6, '#6c757d', w.x, 5, w.z, 0, 0.18, 10, 0.18); vkAdd(vkGeo.box, '#f8f9fa', w.x, 10.2, w.z, -b.a, 1.8, 0.9, 0.3); vkColCircle(w.x, w.z, 0.25); } }
  { const r = vkRect(VK_CAMPINHO), b = { x: r.x, z: r.z, a: r.a, c: r.c, s: r.s }; vkGoal(b, -r.hw + 0.4, 0, 4); vkGoal(b, r.hw - 0.4, 0, 4); }
  { const r = vkRect(VK_SAIBRO), b = { x: r.x, z: r.z, a: r.a, c: r.c, s: r.s };
    vkFence(r, 3, '#4f6d5a', [['s', -0.6, -0.35], ['s', 0.35, 0.6], ['n', -0.15, 0.15], ['w', -0.2, 0.2]]);
    for (const s of [-1, 1]) { const w = vkLocal(b, s * r.hw / 2, 0); vkAdd(vkGeo.box, '#f8f9fa', w.x, 0.5, w.z, -b.a, r.hw * 0.8, 0.9, 0.06); } }
  { const r = vkRect(VK_VOLEI), b = { x: r.x, z: r.z, a: r.a, c: r.c, s: r.s }; vkBoxLocal(b, '#f8f9fa', 0, 2.1, 0, r.hw * 1.7, 0.8, 0.05); for (const s of [-1, 1]) { const w = vkLocal(b, s * r.hw * 0.9, 0); vkAdd(vkGeo.cyl6, '#495057', w.x, 1.3, w.z, 0, 0.08, 2.6, 0.08); vkColCircle(w.x, w.z, 0.12); } }
  vkPlayground(); vkCoreto(); vkDrakkar();
  // bus yard: rows of red biarticulated buses and trucks, containers on the edges
  for (const [px, py, rot] of [[520, 652, -18], [600, 628, -18], [690, 604, -16], [780, 582, -14], [560, 680, -16], [740, 630, -14]]) { const p = brPx(px, py); if (vkRand() < 0.85) vkBus(p.x, p.z, rot * VK_DEG, vkRand() < 0.75 ? '#d62828' : '#1d4e89'); }
  for (const [px, py, rot] of [[480, 670, -18], [650, 655, 72], [830, 590, -14], [850, 545, -14]]) { const p = brPx(px, py); vkTruck(p.x, p.z, rot * VK_DEG); }
  for (const [px, py, rot, col] of [[805, 440, -20, '#2a9d8f'], [826, 456, -20, '#d62828'], [848, 434, 70, '#ffbe0b'], [812, 470, 70, '#3a86ff'], [60, 190, -22, '#2a9d8f'], [120, 165, -22, '#e76f51'], [260, 120, 68, '#3a86ff'], [292, 96, -22, '#ffbe0b']]) { const p = brPx(px, py); vkContainer(p.x, p.z, rot * VK_DEG, col); }
  for (const [px, py, rot] of [[170, 175, -22], [30, 205, -22], [300, 60, -22], [840, 500, -20], [560, 590, -18], [450, 650, -18], [870 - 40, 300, -20]]) { const p = brPx(px, py); vkCrates(p.x, p.z, rot * VK_DEG); }
  // benches and lamp posts along the club's paths
  for (const p of VK_PATHS) for (let i = 1; i < p.pts.length; i++) {
    const a = brPx(...p.pts[i - 1]), b = brPx(...p.pts[i]), len = Math.hypot(b.x - a.x, b.z - a.z), ang = Math.atan2(b.z - a.z, b.x - a.x);
    for (let t = 6; t < len - 3; t += 14) { const side = vkRand() < 0.5 ? -1 : 1, x = a.x + Math.cos(ang) * t - Math.sin(ang) * side * (p.w * VK_S / 2 + 1.1), z = a.z + Math.sin(ang) * t + Math.cos(ang) * side * (p.w * VK_S / 2 + 1.1); if (vkBlocked(x, z, 1)) continue; if (vkRand() < 0.5) vkBench(x, z, ang); else vkLampPost(x, z); }
  }
  // forests (araucárias and broadleaf trees), tree lines and bushes
  for (const f of VK_FORESTS) vkFillForest(vkPoly(f.pts), f.dens);
  vkScatterTrees();
  vkFlush(g);
  buildColliderGrid(vk.statics, BR_MAP.W, BR_MAP.D);
  vkPlaceChestsAndLoot();
  vkBuildMinimap();
}
// Anything that must stay clear of trees and bushes.
function vkBlocked(x, z, m = 0.8) {
  if (Math.abs(x) > BR_MAP.W - 1.5 || Math.abs(z) > BR_MAP.D - 1.5) return true;
  for (const b of VK_BUILDINGS) if (vkInRect(vkRect(b), x, z, m + 0.8)) return true;
  for (const r of [VK_FIELD, VK_CAMPINHO, VK_SAIBRO, VK_VOLEI, VK_PARQUINHO, ...VK_LOTS]) if (vkInRect(vkRect(r), x, z, m + (r === VK_FIELD ? 10 : 1))) return true;
  if (vk.water && vkInPoly(vk.water, x, z)) return true;
  const roadPts = vk._road || (vk._road = vkPoly(VK_ROAD));
  if (vkLineDist(roadPts, x, z) < 5.5 + m) return true;
  for (const p of VK_PATHS) { const pts = p._w || (p._w = vkPoly(p.pts)); if (vkLineDist(pts, x, z) < p.w * VK_S / 2 + m) return true; }
  for (const y of VK_YARDS) { const pts = y._w || (y._w = vkPoly(y.pts)); if (vkInPoly(pts, x, z)) return true; }
  const c = brPx(VK_CORETO.px, VK_CORETO.py); if (Math.hypot(x - c.x, z - c.z) < VK_CORETO.r * VK_S + 2 + m) return true;
  const d = brPx(VK_DRAKKAR.px, VK_DRAKKAR.py); if (Math.hypot(x - d.x, z - d.z) < 6 + m) return true;
  return false;
}
function vkFillForest(poly, dens) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of poly) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  const step = 3.4 / Math.sqrt(dens);
  for (let z = z0; z < z1; z += step) for (let x = x0; x < x1; x += step) {
    const px = x + (vkRand() - 0.5) * step * 0.8, pz = z + (vkRand() - 0.5) * step * 0.8;
    if (!vkInPoly(poly, px, pz) || vkBlocked(px, pz, 0.5)) continue;
    const roll = vkRand();
    if (roll < 0.32) vkAraucaria(px, pz, rand(0.85, 1.15));
    else if (roll < 0.8) vkTreeBroad(px, pz, rand(0.8, 1.25));
    else vkBush(px, pz, rand(0.8, 1.2));
  }
}
function vkScatterTrees() {
  // lone trees and bush clusters across the club's lawns, avoiding everything built
  for (let i = 0; i < 520; i++) {
    const x = rand(-BR_MAP.W + 4, BR_MAP.W - 4), z = rand(-BR_MAP.D + 4, BR_MAP.D - 4);
    if (vkBlocked(x, z, 1.2) || VK_FORESTS.some((f) => vkInPoly(f._w || (f._w = vkPoly(f.pts)), x, z))) continue;
    if (vk.trees.some((t) => Math.hypot(t.x - x, t.z - z) < 5)) continue;
    const roll = vkRand();
    if (roll < 0.18) vkAraucaria(x, z, rand(0.9, 1.2));
    else if (roll < 0.55) vkTreeBroad(x, z, rand(0.9, 1.3));
    else { vkBush(x, z, rand(0.9, 1.3)); if (vkRand() < 0.6) vkBush(x + rand(-1.6, 1.6), z + rand(-1.6, 1.6), rand(0.7, 1)); }
  }
}
// Chests (Baús Viking: hit them to open) and floor loot spots, spread over the named places.
function vkPlaceChestsAndLoot() {
  const rng = brRng(4242);
  for (const poi of VK_POIS) {
    const c = brPx(poi.px, poi.py), hall = VK_BUILDINGS.find((b) => b.id === poi.id && b.kind === 'hall');
    const spot = (r) => {
      for (let i = 0; i < 60; i++) {
        let x, z;
        if (hall) { const rr = vkRect(hall), lx = (rng() * 2 - 1) * (rr.hw - 1.6), lz = (rng() * 2 - 1) * (rr.hd - 1.6); x = rr.x + lx * rr.c - lz * rr.s; z = rr.z + lx * rr.s + lz * rr.c; }
        else { const a = rng() * TAU, d = Math.sqrt(rng()) * r; x = c.x + Math.sin(a) * d; z = c.z + Math.cos(a) * d; }
        if (Math.abs(x) > BR_MAP.W - 2 || Math.abs(z) > BR_MAP.D - 2 || !spotFree(x, z, 1)) continue;
        if (vk.chests.some((q) => Math.hypot(q.x - x, q.z - z) < 3) || vk.lootSpots.some((q) => Math.hypot(q.x - x, q.z - z) < 2)) continue;
        return { x, z };
      }
      return null;
    };
    for (let i = 0; i < poi.chests; i++) { const s = spot(14); if (s) vk.chests.push({ ...s, poi: poi.id }); }
    for (let i = 0; i < poi.loot; i++) { const s = spot(16); if (s) vk.lootSpots.push({ ...s, poi: poi.id }); }
  }
  // the sunken chest in the middle of the lake
  const lake = brPx(198, 322); vk.chests.push({ x: lake.x, z: lake.z, poi: 'lago', lake: true });
}
// Name of the closest place (landing callouts and the kill feed).
function vkPlaceName(x, z) {
  let best = null, bd = Infinity;
  for (const p of VK_POIS) { const c = brPx(p.px, p.py), d = Math.hypot(c.x - x, c.z - z); if (d < bd) { bd = d; best = p; } }
  return best ? best.name : 'Associação Viking';
}

// ---------- minimap ----------
function vkBuildMinimap() {
  if (vk.minimap) return;
  const W2 = 869, H2 = 750, cv = document.createElement('canvas'); cv.width = W2; cv.height = H2;
  const ctx = cv.getContext('2d');
  ctx.drawImage(vk.ground.canvas, 0, 0, W2, H2);
  const k = W2 / 869;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.fillStyle = 'rgba(32,64,30,0.55)';
  for (const t of vk.trees) { const px = t.x / VK_S + BR_MAP.cx, py = t.z / VK_S + BR_MAP.cz; ctx.beginPath(); ctx.arc(px, py, t.r / VK_S * 0.8, 0, TAU); ctx.fill(); }
  for (const b of VK_BUILDINGS) { ctx.save(); ctx.translate(b.px, b.py); ctx.rotate(b.rot * VK_DEG); ctx.fillStyle = b.roof; ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5; ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h); ctx.restore(); }
  vk.minimap = cv;
}
