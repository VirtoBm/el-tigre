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
const vkGeo = { box: BOX(1, 1, 1), cyl6: CYL(1, 1, 1, 6), cyl8: CYL(1, 1, 1, 8), cone7: CONE(1, 1, 7), ico0: ICO(1, 0), ico1: ICO(1, 1), sph: SPH(1, 8, 6), quad: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), blade: new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0) };
for (const k in vkGeo) vkGeo[k].userData.shared = true;
const vk = { chunks: new Map(), statics: [], halls: [], cover: null, water: null, minimap: null, ground: null, roofs: [], chests: [], lootSpots: [], trees: [], lamps: [] };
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
  // Alta paints the layout at 3k so court lines and path edges stay crisp with the camera this close; the
  // finer grain of the grass itself comes from the ground shader (vkGroundDetail), not from the painting.
  const CW = settings.quality >= 2 ? 3072 : 2048, CH = Math.round(CW * 750 / 869), k = CW / 869;
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
  const ctx = cv.getContext('2d'); ctx.setTransform(k, 0, 0, k, 0, 0);
  const rng = brRng(90210);
  ctx.fillStyle = '#6f9b4a'; ctx.fillRect(0, 0, 869, 750);
  // soft mottling: big faint patches (worn and lush lawn) and many small dabs
  for (let i = 0; i < 260; i++) { ctx.fillStyle = i % 2 ? 'rgba(130,173,90,0.35)' : 'rgba(96,140,64,0.35)'; ctx.beginPath(); ctx.ellipse(rng() * 869, rng() * 750, 10 + rng() * 26, 6 + rng() * 16, rng() * TAU, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = 0.55; for (let i = 0; i < 16000; i++) { ctx.fillStyle = ['#668f43', '#79a652', '#6a9446', '#82ad5a'][i % 4]; ctx.beginPath(); ctx.ellipse(rng() * 869, rng() * 750, 0.5 + rng() * 1.1, 0.4 + rng() * 0.8, rng() * TAU, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1;
  const poly = (pts, fill) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
  const outline = (pts, w, stroke) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.lineWidth = w; ctx.strokeStyle = stroke; ctx.lineJoin = 'round'; ctx.stroke(); };
  const line = (pts, w, stroke, dash = null) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.lineWidth = w; ctx.strokeStyle = stroke; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]); };
  const rect = (o, fill, fn) => { ctx.save(); ctx.translate(o.px, o.py); ctx.rotate((o.rot || 0) * VK_DEG); ctx.fillStyle = fill; ctx.fillRect(-o.w / 2, -o.h / 2, o.w, o.h); if (fn) fn(o.w / 2, o.h / 2); ctx.restore(); };
  const lines = (hw, hh, col = 'rgba(255,255,255,0.85)', lw = 1.2) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.strokeRect(-hw + 3, -hh + 3, hw * 2 - 6, hh * 2 - 6); };
  for (const f of VK_FORESTS) { poly(f.pts, '#4d7537'); outline(f.pts, 3, 'rgba(70,110,50,0.6)'); }
  for (let i = 0; i < 5000; i++) { const x = rng() * 869, y = rng() * 750; ctx.fillStyle = i % 3 ? '#41662f' : '#6b5a3a'; ctx.globalAlpha = 0.45; ctx.fillRect(x, y, 0.8 + rng() * 1.2, 0.8 + rng() * 1.2); ctx.globalAlpha = 1; }
  for (const y of VK_YARDS) { poly(y.pts, y.color); outline(y.pts, 1.2, 'rgba(0,0,0,0.18)'); }
  // concrete yards: expansion joints and a few oil stains
  for (const y of VK_YARDS) { ctx.save(); ctx.beginPath(); y.pts.forEach(([x, yy], i) => (i ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy))); ctx.closePath(); ctx.clip(); ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 0.5; for (let x = 0; x < 869; x += 14) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x - 240, 750); ctx.stroke(); } for (let yy = -300; yy < 750; yy += 14) { ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(869, yy + 300); ctx.stroke(); } for (let i = 0; i < 14; i++) { ctx.fillStyle = 'rgba(30,30,30,0.25)'; ctx.beginPath(); ctx.ellipse(rng() * 869, rng() * 750, 3 + rng() * 5, 2 + rng() * 3, rng() * TAU, 0, TAU); ctx.fill(); } ctx.restore(); }
  // road with kerbs, sidewalks, a dashed centre line and a zebra crossing at the club's gate
  line(VK_ROAD, 46, '#9a9486'); line(VK_ROAD, 43, '#c8c1b2'); line(VK_ROAD, 33, '#4b5055'); line(VK_ROAD, 32, '#565b60'); line(VK_ROAD, 1.4, '#f2f2ee', [9, 9]);
  { ctx.save(); ctx.translate(322, 168); ctx.rotate(-22 * VK_DEG); ctx.fillStyle = 'rgba(245,245,240,0.85)'; for (let i = -3; i <= 3; i++) ctx.fillRect(i * 4 - 1.2, -15, 2.4, 30); ctx.restore(); }
  for (const p of VK_PATHS) { line(p.pts, p.w + 1.6, '#b4a88e'); line(p.pts, p.w, '#d7ccb6'); }
  // pavers on the paths
  ctx.globalAlpha = 0.18; ctx.fillStyle = '#8a7d63';
  for (const p of VK_PATHS) for (let i = 1; i < p.pts.length; i++) { const [x0, y0] = p.pts[i - 1], [x1, y1] = p.pts[i], len = Math.hypot(x1 - x0, y1 - y0); for (let t = 0; t < len; t += 2.2) { const u = t / len; ctx.fillRect(x0 + (x1 - x0) * u - 0.5 + (rng() - 0.5) * p.w * 0.8, y0 + (y1 - y0) * u - 0.5, 1, 1); } }
  ctx.globalAlpha = 1;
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
  // the lake: muddy shore with a sandy rim, then water shading darker towards the middle
  poly(VK_LAKE_PX(1.18), '#a8956b'); poly(VK_LAKE_PX(1.08), '#c9b98a'); poly(VK_LAKE_PX(1.0), '#3a85a8'); poly(VK_LAKE_PX(0.7), '#2f6f93'); poly(VK_LAKE_PX(0.4), '#285f80');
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
// Broadleaf tree in the story-mode style: a tapered trunk with root flares and a crown of three or four
// flattened, differently shaded clumps. Some are ipês, the flowering trees of Curitiba (yellow, pink or purple).
function vkTreeBroad(x, z, s = 1, kind = null) {
  const h = (2.2 + vkRand() * 0.8) * s, bark = ['#6b4a32', '#7a5a3c', '#5e4530'][Math.floor(vkRand() * 3)];
  vkAdd(vkGeo.cyl6, bark, x, h / 2, z, vkRand() * TAU, 0.24 * s, h, 0.24 * s);
  for (let i = 0; i < 3; i++) { const a = vkRand() * TAU; vkAdd(vkGeo.box, shade(bark, 0.9), x + Math.sin(a) * 0.3 * s, 0.14 * s, z + Math.cos(a) * 0.3 * s, a, 0.14 * s, 0.28 * s, 0.6 * s); }
  const ipe = kind === 'ipe' || (kind !== 'plain' && vkRand() < 0.14);
  const greens = ['#4f8a3a', '#5b9a45', '#3e7a2e', '#6aa84f', '#47843b', '#5f9c3d'];
  const base = greens[Math.floor(vkRand() * greens.length)], n = s > 1.15 ? 4 : 3;
  const flower = ipe ? ['#ffd166', '#ffb703', '#ff70a6', '#b56ce6'][Math.floor(vkRand() * 4)] : null;
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + (vkRand() - 0.5), rr = i ? (0.5 + vkRand() * 0.6) * s : 0, r = (1.35 + vkRand() * 0.55) * s;
    const col = flower ? shade(flower, [0.9, 1, 1.08][i % 3]) : (i ? shade(base, [0.86, 0.93, 1.07, 1.14][Math.floor(vkRand() * 4)]) : base);
    vkAdd(vkGeo.ico0, col, x + Math.sin(a) * rr, h + (0.4 + vkRand() * 0.8) * s, z + Math.cos(a) * rr, vkRand() * TAU, r, r * (0.58 + vkRand() * 0.16), r, vkRand() * TAU, 0, 0.03);
  }
  if (flower) for (let i = 0; i < 5; i++) vkAdd(vkGeo.ico0, flower, x + (vkRand() - 0.5) * 3 * s, h + (1.1 + vkRand()) * s, z + (vkRand() - 0.5) * 3 * s, vkRand() * TAU, 0.24 * s, 0.24 * s, 0.24 * s);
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
  vkAdd(vkGeo.ico0, shade(col, 1.1), x + 0.55 * s, 0.45 * s, z + 0.3 * s, vkRand() * TAU, 0.75 * s, 0.65 * s, 0.75 * s);
  vkAdd(vkGeo.ico0, shade(col, 0.9), x - 0.5 * s, 0.4 * s, z - 0.35 * s, vkRand() * TAU, 0.6 * s, 0.5 * s, 0.6 * s);
  // a few bushes bloom (hibiscus and azalea, common in the club's hedges)
  if (vkRand() < 0.45) { const fc = ['#ff4fa3', '#e0218a', '#ffd166', '#ffffff'][Math.floor(vkRand() * 4)]; for (let i = 0; i < 4; i++) vkAdd(vkGeo.ico0, fc, x + (vkRand() - 0.5) * 1.8 * s, (0.7 + vkRand() * 0.5) * s, z + (vkRand() - 0.5) * 1.4 * s, 0, 0.14 * s, 0.14 * s, 0.14 * s); }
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
// Street lamp like the plaza's: dark post, a cap and a glowing lantern (the lanterns are one instanced, emissive mesh).
function vkLampPost(x, z) {
  vkAdd(vkGeo.cyl6, '#1f2a30', x, 1.9, z, 0, 0.1, 3.8, 0.1); vkAdd(vkGeo.cyl6, '#1f2a30', x, 3.85, z, 0, 0.25, 0.15, 0.25);
  vkAdd(vkGeo.cone7, '#1f2a30', x, 4.55, z, Math.PI / 7, 0.32, 0.3, 0.32);
  vk.lamps.push({ x, y: 4.15, z }); vkColCircle(x, z, 0.15);
}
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
// Windows along one wall: glass panes sitting just proud of the wall, with a sill, skipping the doors.
function vkWindows(b, r, h, side, wall, holes) {
  if (h < 3.2) return;
  const along = side === 'n' || side === 's', half = along ? r.hw : r.hd;
  if (half < 2.5) return;
  const off = (side === 'n' ? -r.hd : side === 's' ? r.hd : side === 'w' ? -r.hw : r.hw) + (side === 'n' || side === 'w' ? -0.22 : 0.22);
  const y = Math.min(h * 0.6, h - 1.2), wh = Math.min(1.1, h * 0.28), step = 3.2;
  for (let t = -half + 1.8; t < half - 1.2; t += step) {
    if (holes.some(([a0, a1]) => t > a0 - 0.9 && t < a1 + 0.9)) continue;
    const lx = along ? t : off, lz = along ? off : t;
    vkBoxLocal(b, '#9fc3d6', lx, y, lz, along ? 1.3 : 0.1, wh, along ? 0.1 : 1.3, 0, 0);
    vkBoxLocal(b, shade(wall, 0.7), lx, y - wh / 2 - 0.05, lz, along ? 1.5 : 0.2, 0.1, along ? 0.2 : 1.5);
  }
}
function vkBuilding(def, parent) {
  const r = vkRect(def), b = { x: r.x, z: r.z, a: r.a, c: r.c, s: r.s }, h = def.hgt;
  if (def.kind === 'solid') {
    vkBoxLocal(b, def.wall, 0, h / 2, 0, r.hw * 2, h, r.hd * 2);
    vkBoxLocal(b, def.roof, 0, h + 0.15, 0, r.hw * 2 + 0.5, 0.3, r.hd * 2 + 0.5);
    vkBoxLocal(b, shade(def.roof, 0.8), 0, h + 0.3, 0, r.hw * 2 + 0.6, 0.12, 0.4); // ridge trim
    vkBoxLocal(b, shade(def.wall, 0.75), 0, 0.4, 0, r.hw * 2 + 0.05, 0.8, r.hd * 2 + 0.05);
    for (const side of ['n', 's', 'e', 'w']) vkWindows(b, r, h, side, def.wall, []);
    if (r.hw > 4 && r.hd > 4) for (let i = 0; i < 2 + Math.floor(r.hw * r.hd / 90); i++) { const lx = (vkRand() * 2 - 1) * (r.hw - 1.5), lz = (vkRand() * 2 - 1) * (r.hd - 1.5); vkBoxLocal(b, shade(def.roof, 0.72), lx, h + 0.5, lz, 0.9, 0.5, 0.9); } // rooftop vents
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
    // lintels and door frames over the doors
    for (const [a0, a1] of holes) {
      const mid = (a0 + a1) / 2, lx = along ? mid : off, lz = along ? off : mid;
      vkBoxLocal(b, def.wall, lx, h - 0.6, lz, along ? DW : T, 1.2, along ? T : DW);
      vkBoxLocal(b, shade(def.roof, 0.85), lx, h - 1.25, lz, along ? DW + 0.5 : T + 0.16, 0.14, along ? T + 0.16 : DW + 0.5);
    }
    vkWindows(b, r, h, side, def.wall, holes);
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

// ---------- ground cover and small life (instanced: one draw call per kind) ----------
const VK_SKY = '#e4d3b4';
// Fine grass grain in world space over the painted ground, so the lawn reads as grass instead of a blurred
// picture when the camera is this close. Grass (green-dominant texels) gets blades and clumps; paving only a
// faint grain. Cheap: two hashes per fragment, no extra textures.
function vkGroundDetail(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGrW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vGrW;
      float vkHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vkNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(vkHash(i), vkHash(i + vec2(1, 0)), f.x), mix(vkHash(i + vec2(0, 1)), vkHash(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      {
        float grass = clamp((diffuseColor.g - max(diffuseColor.r, diffuseColor.b)) * 6.0, 0.0, 1.0);
        vec2 w = vGrW.xz;
        float blades = vkHash(floor(w * 9.0 + vec2(vkNoise(w * 1.7) * 3.0, 0.0)));
        float clumps = vkNoise(w * 0.9) * 0.6 + vkNoise(w * 3.1) * 0.4;
        float grain = vkHash(floor(w * 14.0));
        float soft = vkNoise(w * 5.0);
        float k = mix(1.0 + (grain - 0.5) * 0.07, (0.91 + blades * 0.1 + soft * 0.08) * (0.9 + clumps * 0.2), grass);
        diffuseColor.rgb *= k;
        diffuseColor.g += grass * (clumps - 0.5) * 0.05;
      }`);
  };
  mat.customProgramCacheKey = () => 'vkGround';
  return mat;
}
// Three blades of grass leaning out from one root.
function vkTuftGeometry() {
  const pos = [];
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3, c = Math.cos(a), s = Math.sin(a), lean = 0.16;
    pos.push(c * 0.07 - s * 0.07, 0, s * 0.07 + c * 0.07, c * 0.07 + s * 0.07, 0, s * 0.07 - c * 0.07, c * lean, 0.42, s * lean);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals(); return geo;
}
function vkGroundCover(parent) {
  const rng = brRng(31337);
  const W = BR_MAP.W, D = BR_MAP.D, q = settings.quality;
  const lawn = (x, z) => !vkBlocked(x, z, 0.25) && !(vk.water && vkInPoly(vk.water, x, z)) && !vkHallAt(x, z);
  const inForest = (x, z) => VK_FORESTS.some((f) => vkInPoly(f._w || (f._w = vkPoly(f.pts)), x, z));
  const place = (count, test) => { const out = []; for (let i = 0; i < count * 3 && out.length < count; i++) { const x = (rng() * 2 - 1) * (W - 1.5), z = (rng() * 2 - 1) * (D - 1.5); if (test(x, z)) out.push({ x, z }); } return out; };
  const inst = (geo, count, cast, mat) => { const m = new THREE.InstancedMesh(geo, mat, count); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; m.userData.ownMat = true; m.instanceMatrix.setUsage(THREE.StaticDrawUsage); parent.add(m); return m; };
  const setAt = (m, i, x, y, z, ry, s, sy, col) => { _vkM.compose(_vkP.set(x, y, z), _vkQ.setFromEuler(_vkE.set(0, ry, 0)), _vkSc.set(s, sy, s)); m.setMatrixAt(i, _vkM); m.setColorAt(i, _vkC.set(col)); };
  // grass tufts over every lawn, thicker in the forests
  const tufts = place(q >= 2 ? 9000 : q === 1 ? 5500 : 2800, (x, z) => lawn(x, z) && (inForest(x, z) ? rng() < 0.9 : rng() < 0.75));
  if (tufts.length) {
    const m = inst(vkTuftGeometry(), tufts.length, false, new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true, side: THREE.DoubleSide }));
    const greens = ['#5c9a3d', '#6aab48', '#4f8a35', '#7cb45a', '#88b85c'];
    tufts.forEach((t, i) => setAt(m, i, t.x, 0, t.z, rng() * TAU, 0.8 + rng() * 0.9, 0.8 + rng() * 0.9, greens[Math.floor(rng() * greens.length)]));
  }
  // flowers (heads tinted per instance, stems shared) on the open lawns
  const flowers = place(q >= 2 ? 1100 : 600, (x, z) => lawn(x, z) && !inForest(x, z));
  if (flowers.length) {
    const stem = inst(vkGeo.blade, flowers.length, false, new THREE.MeshStandardMaterial({ color: '#4f8a35', roughness: 0.95, flatShading: true, side: THREE.DoubleSide }));
    const head = inst(vkGeo.ico0, flowers.length, false, new THREE.MeshStandardMaterial({ roughness: 0.8, flatShading: true }));
    const cols = ['#ffd166', '#ff70a6', '#ffffff', '#f4a261', '#e0218a', '#b56ce6', '#ffffff', '#ffd166'];
    flowers.forEach((f, i) => { const s = 0.8 + rng() * 0.5; setAt(stem, i, f.x, 0, f.z, rng() * TAU, 0.05, 0.36 * s, '#ffffff'); setAt(head, i, f.x, 0.38 * s, f.z, rng() * TAU, 0.11 * s, 0.09 * s, cols[Math.floor(rng() * cols.length)]); });
  }
  // stones and fallen leaves under the trees (araucária needles and dry leaves are what the forest floor is made of)
  const stones = place(q >= 2 ? 420 : 240, (x, z) => lawn(x, z) && rng() < 0.6);
  if (stones.length) {
    const m = inst(vkGeo.ico0, stones.length, true, new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }));
    const greys = ['#8d8a82', '#a39f95', '#75736c', '#9a948a'];
    stones.forEach((s, i) => { const r = 0.14 + rng() * 0.26; setAt(m, i, s.x, r * 0.35, s.z, rng() * TAU, r, r * 0.55, greys[Math.floor(rng() * greys.length)]); });
  }
  const leaves = place(q >= 2 ? 2600 : 1200, (x, z) => lawn(x, z) && (inForest(x, z) || vk.trees.some((t) => Math.hypot(t.x - x, t.z - z) < t.r * 1.3)));
  if (leaves.length) {
    const m = inst(vkGeo.quad, leaves.length, false, new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }));
    const browns = ['#9c6b3c', '#b8803f', '#7a5230', '#c99a4b', '#6f7a2e'];
    leaves.forEach((l, i) => setAt(m, i, l.x, 0.03, l.z, rng() * TAU, 0.1 + rng() * 0.12, 1, browns[Math.floor(rng() * browns.length)]));
  }
  // lanterns on the lamp posts: one glowing mesh for all of them
  if (vk.lamps.length) {
    const m = inst(vkGeo.box, vk.lamps.length, false, new THREE.MeshStandardMaterial({ color: '#ffe08a', emissive: '#ffb703', emissiveIntensity: 0.6, roughness: 0.6, flatShading: true }));
    vk.lamps.forEach((l, i) => setAt(m, i, l.x, l.y, l.z, 0, 0.36, 0.5, '#ffe08a'));
  }
}
// Lily pads, a few blooms and reeds in the lake, and two ducks going round the middle.
function vkLakeLife(parent, lake) {
  const rng = brRng(5150);
  let cx = 0, cz = 0; for (const p of lake) { cx += p.x; cz += p.z; } cx /= lake.length; cz /= lake.length;
  for (let i = 0; i < 40; i++) {
    const p = lake[Math.floor(rng() * lake.length)], t = 0.15 + rng() * 0.55, x = lerp(p.x, cx, t), z = lerp(p.z, cz, t);
    if (!vkInPoly(lake, x, z)) continue;
    const r = 0.28 + rng() * 0.3;
    vkAdd(vkGeo.cyl8, ['#4f9d4a', '#5aa850', '#468f40'][i % 3], x, 0.08, z, rng() * TAU, r, 0.03, r, 0, 0, 0.02);
    if (rng() < 0.4) vkAdd(vkGeo.ico0, ['#ff8fab', '#ffffff', '#ffd166'][i % 3], x + 0.1, 0.16, z, 0, 0.1, 0.1, 0.1);
  }
  // pebbles along the shore
  for (let i = 0; i < 90; i++) {
    const a = lake[i % lake.length], b = lake[(i + 1) % lake.length], t = rng(), x = lerp(a.x, b.x, t) + (rng() - 0.5) * 1.2, z = lerp(a.z, b.z, t) + (rng() - 0.5) * 1.2;
    const r = 0.1 + rng() * 0.2; vkAdd(vkGeo.ico1, ['#9a948a', '#b3ad9f', '#7d786f'][i % 3], x, r * 0.3, z, rng() * TAU, r, r * 0.5, r);
  }
  for (let i = 0; i < 2; i++) {
    const duck = new THREE.Group(); parent.add(duck);
    mk(SPH(0.22, 8, 6), '#f7f3e3', 0, 0.18, 0, duck).scale.set(1, 0.7, 1.35);
    mk(SPH(0.12, 8, 6), '#f7f3e3', 0, 0.36, 0.2, duck);
    mk(CONE(0.05, 0.14, 6), '#f4a261', 0, 0.35, 0.34, duck).rotation.x = Math.PI / 2;
    bakeStatic(duck);
    const a0 = i * Math.PI, sp = 0.3 * (i ? -1 : 1), rx = 2.6, rz = 3.4;
    world.animated.push((tm) => { const a = a0 + tm * sp; duck.position.set(cx + Math.cos(a) * rx, 0.05 + Math.sin(tm * 3 + i) * 0.03, cz + Math.sin(a) * rz); duck.rotation.y = -a + (sp > 0 ? 0 : Math.PI); });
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
  vk.halls = []; vk.statics = []; vk.trees = []; vk.chests = []; vk.lootSpots = []; vk.lamps = [];
  vkCoverInit();
  setRoomSize(BR_MAP.W, BR_MAP.D);
  const g = world.group;
  // a Curitiba afternoon: warm hazy sky like the plaza's, a touch cooler
  scene.background.set(VK_SKY); scene.fog.color.set(VK_SKY); scene.fog._fit = 0;
  // ground: the painted satellite layout, plus a wide surround beyond the fences
  const ground = vk.ground || (vk.ground = vkPaintGround());
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(869 * VK_S, 750 * VK_S).rotateX(-Math.PI / 2), vkGroundDetail(new THREE.MeshStandardMaterial({ map: ground.tex, roughness: 0.95 })));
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
  vkLakeLife(g, lake);
  vkFlush(g);
  vkGroundCover(g);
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
