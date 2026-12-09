import * as THREE from 'three';

// ================= utils =================
const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const $ = (id) => document.getElementById(id);
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function angDiff(a, b) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
function weighted(list) { let s = 0; for (const it of list) s += it.w; let r = Math.random() * s; for (const it of list) { r -= it.w; if (r <= 0) return it.v; } return list[list.length - 1].v; }

// ================= renderer / scene =================
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
$('game').appendChild(renderer.domElement);
// Meta Quest mixed reality (src/08-xr.js fills this in). Declared here so every module can check XR.on safely.
const XR = { on: false, supported: false, poll: null, floatText: null };
renderer.xr.enabled = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f1c88f');
scene.fog = new THREE.Fog('#f1c88f', 48, 100);

const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.5, 220);
const CAM_OFF = new THREE.Vector3(0, 30, 21);
const camTarget = new THREE.Vector3(0, 0, 4);

const hemi = new THREE.HemisphereLight('#cfe9ff', '#d9a066', 1.15);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffe0ad', 2.7);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
{ const c = sun.shadow.camera; c.left = -32; c.right = 32; c.top = 32; c.bottom = -32; c.near = 1; c.far = 110; }
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
const rim = new THREE.DirectionalLight('#ffb3c6', 0.55);
rim.position.set(18, 12, -14);
scene.add(rim);

addEventListener('resize', () => { if (renderer.xr.isPresenting) return; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

const _v3 = new THREE.Vector3();
function toScreen(x, y, z) { _v3.set(x, y, z).project(camera); return { x: (_v3.x + 1) / 2 * innerWidth, y: (1 - _v3.y) / 2 * innerHeight, vis: _v3.z < 1 }; }

// ================= draw-call batching =================
// Phones choke on draw calls long before triangles. Scenery and character rigs are built from many
// tiny meshes, so meshes that never move relative to each other are merged into one vertex-coloured
// mesh per material look: a whole facade row or a kid's head then costs a single draw call.
// Mark an object with userData.live = true to keep it (and everything under it) out of a bake.
const bakedLooks = new Map();
const _bakeM = new THREE.Matrix4(), _bakeN = new THREE.Matrix3(), _bakeV = new THREE.Vector3();
function bakeLookKey(m) {
  if (!m || Array.isArray(m) || m.type !== 'MeshStandardMaterial' || m.vertexColors || m.transparent || m.opacity < 1 || m.alphaTest > 0 || m.wireframe) return null;
  if (m.map || m.alphaMap || m.emissiveMap || m.normalMap || m.bumpMap || m.roughnessMap || m.metalnessMap || m.aoMap || m.lightMap || m.envMap || m.displacementMap) return null;
  if (m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) return null;
  return [m.roughness, m.metalness, m.emissive.getHex(), m.emissiveIntensity, +m.flatShading, m.side, +m.fog, +m.toneMapped, +m.depthWrite, +m.depthTest, m.polygonOffset ? m.polygonOffsetFactor + ',' + m.polygonOffsetUnits : 0, m.envMapIntensity].join('|');
}
function bakedLook(key, src) {
  let m = bakedLooks.get(key);
  if (!m) { m = src.clone(); m.color.set('#ffffff'); m.vertexColors = true; m.userData = { baked: true }; bakedLooks.set(key, m); }
  return m;
}
function bakeable(o) {
  if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.visible || o.userData.live || o.renderOrder) return false;
  if (o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) return false;
  const g = o.geometry;
  return !!(g && g.attributes.position && g.attributes.normal && !g.morphAttributes.position && g.drawRange.count === Infinity);
}
// items: [{ mesh, m: Matrix4 (mesh -> target space) }] that share one look; returns the merged geometry.
function mergeBaked(items) {
  let nv = 0, ni = 0;
  for (const it of items) { const g = it.mesh.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3);
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let vo = 0, io = 0;
  for (const it of items) {
    const g = it.mesh.geometry, P = g.attributes.position, N = g.attributes.normal, I = g.index, c = it.mesh.material.color;
    _bakeN.getNormalMatrix(it.m);
    for (let i = 0; i < P.count; i++) {
      const k = (vo + i) * 3;
      _bakeV.fromBufferAttribute(P, i).applyMatrix4(it.m); pos[k] = _bakeV.x; pos[k + 1] = _bakeV.y; pos[k + 2] = _bakeV.z;
      _bakeV.fromBufferAttribute(N, i).applyMatrix3(_bakeN).normalize(); nor[k] = _bakeV.x; nor[k + 1] = _bakeV.y; nor[k + 2] = _bakeV.z;
      col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b;
    }
    // A mirrored transform flips the triangle winding; swap two corners so faces keep pointing out.
    const flip = it.m.determinant() < 0, n = I ? I.count : P.count;
    for (let t = 0; t + 2 < n; t += 3) {
      const a = I ? I.getX(t) : t, b = I ? I.getX(t + 1) : t + 1, d = I ? I.getX(t + 2) : t + 2;
      idx[io++] = vo + a; idx[io++] = vo + (flip ? d : b); idx[io++] = vo + (flip ? b : d);
    }
    vo += P.count;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeBoundingSphere(); geo.computeBoundingBox();
  return geo;
}
// Merge the collected meshes into `target` (in its local space), bucketed by look and shadow flags.
function bakeInto(target, items) {
  const buckets = new Map();
  for (const it of items) {
    const key = bakeLookKey(it.mesh.material); if (key === null) continue;
    const k = key + '|' + +it.mesh.castShadow + +it.mesh.receiveShadow;
    let b = buckets.get(k); if (!b) buckets.set(k, b = { key, list: [] }); b.list.push(it);
  }
  let merged = 0;
  for (const b of buckets.values()) {
    if (b.list.length < 2) continue;
    const first = b.list[0].mesh;
    const mesh = new THREE.Mesh(mergeBaked(b.list), bakedLook(b.key, first.material));
    mesh.castShadow = first.castShadow; mesh.receiveShadow = first.receiveShadow; mesh.userData.baked = true;
    for (const it of b.list) {
      const o = it.mesh; o.parent.remove(o);
      if (!o.geometry.userData.shared) o.geometry.dispose();
      if (o.userData.ownMat) o.material.dispose();
    }
    target.add(mesh); merged += b.list.length;
  }
  return merged;
}
// Every eligible mesh under `root` (none of its ancestors up to root may be live) becomes part of root.
function bakeStatic(root) {
  root.updateMatrix();
  const items = [];
  (function walk(o, m) {
    for (const ch of o.children.slice()) {
      if (ch.userData.live || !ch.visible) continue;
      ch.updateMatrix();
      const cm = new THREE.Matrix4().multiplyMatrices(m, ch.matrix);
      if (bakeable(ch)) items.push({ mesh: ch, m: cm });
      if (ch.children.length) walk(ch, cm);
    }
  })(root, new THREE.Matrix4());
  bakeInto(root, items);
  return root;
}
// Rigs: each group keeps its own transform (pivots animate), so only its direct mesh children merge.
function bakeRig(root, keep = []) {
  const groups = []; root.traverse((o) => { if (!o.isMesh && o.children.length && !o.userData.live) groups.push(o); });
  for (const g of groups) {
    const items = [];
    for (const ch of g.children) if (bakeable(ch) && !keep.includes(ch)) { ch.updateMatrix(); items.push({ mesh: ch, m: ch.matrix.clone() }); }
    if (items.length > 1) bakeInto(g, items);
  }
  return root;
}

// ================= input =================
const keys = {}, pressed = {};
const mouse = { x: innerWidth / 2, y: innerHeight / 2, left: false, right: false, world: new THREE.Vector3() };
const gamepad = { connected: false, id: '', index: -1, moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: [], pressed: [] };
function gamepadAxis(v, deadzone = 0.18) {
  if (!Number.isFinite(v) || Math.abs(v) <= deadzone) return 0;
  return Math.sign(v) * (Math.abs(v) - deadzone) / (1 - deadzone);
}
function pollGamepad() {
  if (XR.on && XR.poll) { XR.poll(); return; } // Quest Touch controllers feed the same virtual gamepad
  const pads = navigator.getGamepads?.() || [];
  let pad = gamepad.index >= 0 ? pads[gamepad.index] : null;
  if (!pad?.connected) pad = [...pads].find((item) => item?.connected) || null;
  if (!pad) {
    if (gamepad.connected) {
      gamepad.connected = false; gamepad.id = ''; gamepad.index = -1;
      window.dispatchEvent(new CustomEvent('gamepadstatus', { detail: { connected: false } }));
    }
    gamepad.moveX = gamepad.moveY = gamepad.aimX = gamepad.aimY = 0;
    gamepad.buttons = []; gamepad.pressed = [];
    return;
  }
  if (!gamepad.connected || gamepad.index !== pad.index) {
    gamepad.connected = true; gamepad.id = pad.id; gamepad.index = pad.index;
    window.dispatchEvent(new CustomEvent('gamepadstatus', { detail: { connected: true, id: pad.id } }));
  }
  gamepad.moveX = gamepadAxis(pad.axes[0]); gamepad.moveY = gamepadAxis(pad.axes[1]);
  gamepad.aimX = gamepadAxis(pad.axes[2]); gamepad.aimY = gamepadAxis(pad.axes[3]);
  const previous = gamepad.buttons;
  gamepad.buttons = pad.buttons.map((button) => button.pressed || button.value > 0.55);
  gamepad.pressed = gamepad.buttons.map((down, i) => down && !previous[i]);
}
addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  if (!keys[e.code]) pressed[e.code] = true;
  keys[e.code] = true;
  AudioSys.init();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
renderer.domElement.addEventListener('mousedown', (e) => {
  AudioSys.init();
  if (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return; // synthetic mouse event from a tap
  if (e.button === 0) { mouse.left = true; pressed.M0 = true; }
  if (e.button === 2) { mouse.right = true; pressed.M2 = true; }
});
addEventListener('mouseup', (e) => { if (e.button === 0) mouse.left = false; if (e.button === 2) mouse.right = false; });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.left = mouse.right = false; });
function clearPressed() { for (const k in pressed) delete pressed[k]; }
const _ray = new THREE.Raycaster(), _ndc = new THREE.Vector2(), _aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.6);
function updateMouseWorld() {
  _ndc.set(mouse.x / innerWidth * 2 - 1, -(mouse.y / innerHeight) * 2 + 1);
  _ray.setFromCamera(_ndc, camera);
  _ray.ray.intersectPlane(_aimPlane, mouse.world);
}

