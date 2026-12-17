import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
// ================= models =================
const SG = { sph: SPH(1, 12, 10), box: BOX(1, 1, 1), cyl: CYL(1, 1, 1, 10), cone: CONE(1, 1, 8), ico: ICO(1, 0), glasses: new THREE.TorusGeometry(0.105, 0.018, 6, 14), arc: new THREE.TorusGeometry(1, 0.14, 6, 12, Math.PI) };
for (const k in SG) SG[k].userData.shared = true;
const racketHoop = new THREE.TorusGeometry(0.34, 0.045, 8, 24);
racketHoop.userData.shared = true;
const tennisBallGeometry = new THREE.SphereGeometry(1, 14, 12);
tennisBallGeometry.userData.shared = true;
const tennisSeamGeometry = new THREE.TorusGeometry(0.78, 0.035, 5, 24);
tennisSeamGeometry.userData.shared = true;
const checkeredShirtMaterial = (() => {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#d7efff'; ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 32) for (let x = 0; x < 128; x += 32) {
    ctx.fillStyle = (x + y) % 64 === 0 ? '#91c9ef' : '#f2faff';
    ctx.fillRect(x, y, 32, 32);
  }
  ctx.strokeStyle = '#5798c5'; ctx.lineWidth = 3;
  for (let p = 0; p <= 128; p += 32) {
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 128); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(128, p); ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.88 });
  material.userData.shared = true; return material;
})();
const varScreenMaterial = (() => {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 320;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#121820'; ctx.fillRect(0, 0, 512, 320);
  ctx.fillStyle = '#ffdb2e'; ctx.fillRect(0, 26, 512, 58);
  ctx.fillStyle = '#171a20'; ctx.font = '900 54px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('VAR', 256, 55);
  ctx.fillStyle = '#e9f4f3'; ctx.font = '900 170px Arial'; ctx.fillText('▶', 256, 204);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.userData.shared = true;
  const material = new THREE.MeshBasicMaterial({ map: texture }); material.userData.shared = true; return material;
})();
const varScreenGeometry = new THREE.PlaneGeometry(1.58, 0.92);
varScreenGeometry.userData.shared = true;
function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.userData.shared = true;
  return texture;
}
function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
}
function drawRedCard(ctx, x, y, w, h, angle = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  roundedRect(ctx, -w / 2, -h / 2, w, h, w * 0.12);
  ctx.fillStyle = '#e01e2b'; ctx.fill(); ctx.lineWidth = Math.max(3, w * 0.07); ctx.strokeStyle = '#fff8e7'; ctx.stroke();
  ctx.restore();
}
const varDecisionTexture = canvasTexture(512, 320, (ctx) => {
  ctx.fillStyle = '#121820'; ctx.fillRect(0, 0, 512, 320);
  ctx.fillStyle = '#ffdb2e'; ctx.fillRect(0, 26, 512, 58);
  ctx.fillStyle = '#171a20'; ctx.font = '900 46px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('DECISÃO: VAR', 256, 56);
  drawRedCard(ctx, 140, 205, 96, 140, -0.14);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 70px Arial'; ctx.fillText('FORA!', 340, 208);
});
const redCardSpriteMaterial = (() => {
  const material = new THREE.SpriteMaterial({ map: canvasTexture(80, 112, (ctx) => drawRedCard(ctx, 40, 56, 60, 88, 0.1)), transparent: true, depthTest: false });
  material.userData.shared = true; return material;
})();
// Embarrassed face covering the mouth (like 🤭), drawn with shapes so it does not depend on emoji fonts.
const embarrassedSpriteMaterial = (() => {
  const texture = canvasTexture(128, 128, (ctx) => {
    ctx.beginPath(); ctx.arc(64, 62, 52, 0, TAU); ctx.fillStyle = '#ffd93b'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#7a4b12'; ctx.stroke();
    ctx.fillStyle = 'rgba(255,92,140,0.8)';
    for (const x of [30, 98]) { ctx.beginPath(); ctx.ellipse(x, 66, 12, 8, 0, 0, TAU); ctx.fill(); }
    ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.strokeStyle = '#3b2a1a';
    for (const x of [44, 84]) { ctx.beginPath(); ctx.arc(x, 50, 10, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
    ctx.save(); ctx.translate(70, 94); ctx.rotate(-0.55);
    ctx.fillStyle = '#f2b277'; ctx.strokeStyle = '#7a4b12'; ctx.lineWidth = 4;
    for (const [y, len] of [[-21, 34], [-7, 40], [7, 38], [20, 30]]) { roundedRect(ctx, -46, y - 6, len + 6, 13, 6.5); ctx.fill(); ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(6, 0, 24, 27, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.restore();
  });
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
  material.userData.shared = true; return material;
})();
const curseBalloonTexture = canvasTexture(320, 210, (ctx) => {
  ctx.lineJoin = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = '#1b1b1b'; ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(92, 150); ctx.lineTo(48, 204); ctx.lineTo(140, 160); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(160, 88, 148, 78, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(96, 146); ctx.lineTo(134, 154); ctx.lineWidth = 12; ctx.strokeStyle = '#ffffff'; ctx.stroke();
  ctx.font = '900 92px Impact, "Arial Black", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 8; ctx.strokeStyle = '#1b1b1b'; ctx.strokeText('$&#*', 160, 92);
  ctx.fillStyle = '#e63946'; ctx.fillText('$&#*', 160, 92);
});
function part(geo, color, sx, sy, sz, x, y, z, parent) {
  const m = new THREE.Mesh(SG[geo], typeof color === 'string' ? M(color) : color);
  m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = true;
  parent.add(m); return m;
}
// Characters (buildKid) are built from rounder, smooth-shaded parts: more segments, soft normals and boxes with
// rounded edges, so heads, limbs and shoes stop looking faceted up close (hub, hero pick, Quest maquete) while
// scenery and props keep the flat low-poly look. Tiny parts (eyes, highlights) stay on the light geometries, and
// every geometry is shared, so a kid still costs the same draw calls after bakeRig merges each pivot.
const KG = { sph: SPH(1, 18, 14), box: new RoundedBoxGeometry(1, 1, 1, 2, 0.16), cyl: CYL(1, 1, 1, 18), cone: CONE(1, 1, 12), ico: ICO(1, 1), glasses: new THREE.TorusGeometry(0.105, 0.018, 8, 24), arc: new THREE.TorusGeometry(1, 0.14, 8, 18, Math.PI) };
for (const k in KG) KG[k].userData.shared = true;
const MK = (color, extra) => M(color, Object.assign({ flatShading: false }, extra || {}));
function kidPart(geo, color, sx, sy, sz, x, y, z, parent) {
  const m = new THREE.Mesh(Math.max(sx, sy, sz) < 0.1 ? SG[geo] : KG[geo], typeof color === 'string' ? MK(color) : color);
  m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = true;
  parent.add(m); return m;
}
function ownMaterials(root) {
  const mats = [];
  root.traverse((o) => { if (o.isMesh) { o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone(); o.userData.ownMat = true; mats.push(...(Array.isArray(o.material) ? o.material : [o.material])); } });
  return mats;
}
function disposeOwn(root) { root.traverse((o) => { if (o.userData.ownMat && o.material) for (const material of Array.isArray(o.material) ? o.material : [o.material]) material.dispose(); }); }
const fishingRodGeometry = new THREE.CylinderGeometry(0.011, 0.03, 1, 6);
fishingRodGeometry.userData.shared = true;
const kaiserCanGeometry = new THREE.CylinderGeometry(1, 1, 1, 32, 1);
kaiserCanGeometry.userData.shared = true;
const kaiserShoulderGeometry = new THREE.CylinderGeometry(0.14, 0.19, 0.05, 24, 1);
kaiserShoulderGeometry.userData.shared = true;

const jerseyNumberMap = (() => {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d'); ctx.font = '900 94px Trebuchet MS, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#111111'; ctx.fillText('10', 64, 67);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; return texture;
})();
// Band tee print: a white lightning bolt over spiky lettering, the kind of shirt a guitar player wears.
const bandLogoMap = (() => {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f4f4f4'; ctx.strokeStyle = '#c9262e'; ctx.lineWidth = 6; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(142, 14); ctx.lineTo(96, 104); ctx.lineTo(132, 104); ctx.lineTo(108, 170); ctx.lineTo(170, 80); ctx.lineTo(136, 80); ctx.lineTo(160, 14); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.font = '900 64px Impact, Trebuchet MS, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 8; ctx.strokeText('METAL', 128, 212); ctx.fillText('METAL', 128, 212);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; return texture;
})();
// Recycling tee print: "LIXO QUE NÃO É LIXO" in green around a three-arrow recycle mark (a generic campaign shirt, no city crest).
const recycleTeeMap = (() => {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.font = '900 62px Nunito, Trebuchet MS, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1f7a3a';
  ctx.fillText('LIXO QUE', 222, 78); ctx.fillText('NÃO É LIXO', 256, 178);
  // the recycle mark: three arcs around a point, each ending in an arrowhead
  ctx.save(); ctx.translate(432, 78); ctx.strokeStyle = '#1f7a3a'; ctx.lineWidth = 11; ctx.lineCap = 'butt';
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + i * (Math.PI * 2 / 3);
    ctx.beginPath(); ctx.arc(0, 0, 30, a - 0.95, a + 0.55); ctx.stroke();
    const tip = a + 0.75;
    ctx.save(); ctx.translate(Math.cos(tip) * 30, Math.sin(tip) * 30); ctx.rotate(tip + Math.PI / 2);
    ctx.fillStyle = '#1f7a3a'; ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(-11, -6); ctx.lineTo(11, -6); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  ctx.restore();
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; return texture;
})();
const kaiserCanTexture = (() => {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  const metal = ctx.createLinearGradient(0, 0, canvas.width, 0);
  metal.addColorStop(0, '#69747c'); metal.addColorStop(0.14, '#e3e8eb'); metal.addColorStop(0.34, '#aeb8bf');
  metal.addColorStop(0.5, '#f5f7f8'); metal.addColorStop(0.72, '#9ca7ae'); metal.addColorStop(0.9, '#e6eaed'); metal.addColorStop(1, '#68737b');
  ctx.fillStyle = metal; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(192, 0, 40, canvas.height); ctx.fillRect(772, 0, 20, canvas.height);
  for (const [baseX, baseY, baseR] of [[55,70,7],[135,390,5],[420,96,6],[460,330,8],[72,280,4],[340,435,5],[180,54,4],[302,102,3],[112,465,6],[446,210,4]]) {
    const x = baseX * 2, y = baseY * 2, r = baseR * 2;
    const drop = ctx.createRadialGradient(x-r*0.3,y-r*0.35,1,x,y,r);
    drop.addColorStop(0,'rgba(255,255,255,0.9)'); drop.addColorStop(0.35,'rgba(202,226,239,0.68)'); drop.addColorStop(1,'rgba(42,59,69,0.55)');
    ctx.fillStyle = drop; ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill();
  }
  ctx.beginPath(); ctx.ellipse(512, 512, 212, 448, 0, 0, Math.PI * 2);
  const red = ctx.createLinearGradient(300, 0, 724, 0);
  red.addColorStop(0, '#710d16'); red.addColorStop(0.18, '#b51724'); red.addColorStop(0.52, '#d62836'); red.addColorStop(0.82, '#a8111f'); red.addColorStop(1, '#650a13');
  ctx.fillStyle = red; ctx.fill();
  ctx.lineWidth = 14; ctx.strokeStyle = '#d5a63b'; ctx.stroke();
  ctx.beginPath(); ctx.arc(512, 190, 96, 0, Math.PI * 2); ctx.fillStyle = '#d6a53a'; ctx.fill();
  ctx.lineWidth = 10; ctx.strokeStyle = '#f6df91'; ctx.stroke();
  ctx.fillStyle = '#87121c'; ctx.font = '900 170px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('K', 512, 190);
  ctx.save(); ctx.translate(512, 544); ctx.scale(1.35, 3.2);
  ctx.font = '900 72px Trebuchet MS, sans-serif'; ctx.lineWidth = 4; ctx.strokeStyle = '#591018'; ctx.strokeText('KAISER', 0, 0);
  ctx.fillStyle = '#f6f1dc'; ctx.fillText('KAISER', 0, 0); ctx.restore();
  ctx.strokeStyle = '#d7aa4a'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(378, 820); ctx.lineTo(646, 820); ctx.stroke();
  ctx.fillStyle = '#f2d47c'; ctx.font = 'bold 34px Trebuchet MS, sans-serif'; ctx.fillText('CERVEJA LAGER', 512, 890);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.userData.shared = true; return texture;
})();
const kaiserCanMaterial = new THREE.MeshStandardMaterial({ map: kaiserCanTexture, metalness: 0.72, roughness: 0.28 });
kaiserCanMaterial.userData.shared = true;
const kaiserCanEndMaterial = new THREE.MeshStandardMaterial({ color: '#b5bcc1', metalness: 0.8, roughness: 0.25 });
kaiserCanEndMaterial.userData.shared = true;

// Leaf-costume green (CrazyLeleo's recycling-mascot skin).
const LEAF_GREEN = '#2f9e44';
// Vitão's "Banana Dorminhoca" skin: a human in a banana suit wearing striped pyjamas (purple on white).
// Japa's pool look: the rubber of his diving mask.
const MASK_BLUE = '#2b8fd6';
const MASK_STRAP_ARC = Math.PI * 1.45, MASK_STRAP_GEO = new THREE.TorusGeometry(0.425, 0.024, 8, 32, MASK_STRAP_ARC);
MASK_STRAP_GEO.userData.shared = true;
const BANANA_YELLOW = '#f7d21e', PJ_PURPLE = '#6b3fc9', PJ_WHITE = '#f7f4ff';
// Ogre green (Vitão's Xereque skin): darker than the leaf, with the vest/trouser leathers beside it.
const OGRE_GREEN = '#4b7a2e', OGRE_VEST = '#5a3a22', OGRE_LEATHER = '#6a4526';
function buildKid(o = {}) {
  const c = Object.assign({ skin: '#c68642', shirt: '#ffd23f', shorts: '#1d3fbb', socks: '#d62828', shoes: '#f8f9fa', sole: null, pants: null, hair: '#2b1b10', beard: null, mustache: null, smallGoatee: false, sparseChinBeard: false, polo: false, number10: false, jersey: false, wide: 1, slim: false, cap: null, capBack: false, strawHat: false, country: false, backpackIronBars: false, checkeredShirt: false, longFace: false, roundEyes: false, shortHair: false, headForward: 0, neckForward: 0, stripe: '#1d3fbb', verticalStripes: null, glasses: false, glassesRect: false, sidePart: false, shortWavy: false, longMessyHair: false, scar: false, narrowEyes: false, idol: false, beeCostume: false, swimGoggles: false, skateHelmet: false, tee: null, rolledSleeves: false, slickBack: false, fullBeard: false, collar: null, slickShort: false, thickMustache: false, thinMustache: false, bald: false, middlePart: false, baggy: false, shadowSuit: false, shirtless: false, sideQuiff: false, stubbleGoatee: false, bandLogo: false, headTall: 1, neckUp: 0, leafCostume: false, ogre: false, bananaCostume: false, armFloaties: null }, o);
  // shirtless: the torso, shoulders and arms show skin and the shirt options (stripe, polo collar, tee) are skipped
  if (c.shirtless) { c.shirt = c.skin; c.stripe = c.skin; c.polo = false; c.tee = null; c.jersey = false; c.checkeredShirt = false; c.verticalStripes = null; c.rolledSleeves = false; }
  const M = MK;
  // Smooth, rounded parts for every character (see kidPart). Hair and shoes get a little sheen (lower roughness)
  // and the eyes a wet gloss; everything else stays matte like the rest of the game.
  const hairMat = M(c.hair, { roughness: 0.62 }), shoeMat = M(c.shoes, { roughness: 0.58 }), eyeMat = M('#1b1b1b', { roughness: 0.3 });
  const part = (geo, color, sx, sy, sz, x, y, z, parent) => kidPart(geo, color === c.hair ? hairMat : color === c.shoes ? shoeMat : color, sx, sy, sz, x, y, z, parent);
  // A colour that stands out against hex (laces on shoes, seams on cloth).
  const contrast = (hex) => luminance(hex) > 0.45 ? shade(hex, 0.72) : shade(hex, 1.9);
  const plainShoes = !c.bananaCostume && !c.leafCostume && !c.ogre && !c.shadowSuit;
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const legs = [];
  // Pyjama stripes: thin bars standing around a cylinder/sphere of radii rx, rz at height y (banana costume).
  const stripesAround = (color, y, h, rx, rz, n, parent, a0 = 0, a1 = TAU, w = 0.03, oz = 0) => {
    for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * (i + 0.5) / n; const bar = part('box', color, w, h, 0.016, Math.sin(a) * rx, y, Math.cos(a) * rz + oz, parent); bar.rotation.y = a; bar.castShadow = false; }
  };
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(0.14 * s * c.wide, 0.52, 0); body.add(piv);
    if (c.baggy) {
      // Wide, loose trousers that pile up over the sneakers.
      part('cyl', c.pants, 0.145, 0.46, 0.145, 0, -0.2, 0, piv);
      part('cyl', shade(c.pants, 0.9), 0.155, 0.08, 0.155, 0, -0.38, 0.005, piv);
    } else part('cyl', c.pants || c.skin, c.pants ? 0.1 : 0.08, c.pants ? 0.44 : 0.3, c.pants ? 0.1 : 0.08, 0, c.pants ? -0.22 : -0.15, 0, piv);
    if (!c.baggy) part('cyl', c.socks, 0.095, 0.17, 0.095, 0, -0.36, 0, piv);
    if (c.shadowSuit) {
      // Hover-shoe look: red band, white cuff and the golden ring around the ankle.
      part('cyl', '#d62828', 0.112, 0.05, 0.112, 0, -0.27, 0, piv);
      part('cyl', '#f5c542', 0.118, 0.04, 0.118, 0, -0.36, 0, piv).material = M('#f5c542', { metalness: 0.6, roughness: 0.3, emissive: '#7a5600', emissiveIntensity: 0.25 });
      part('box', '#d62828', 0.205, 0.06, 0.2, 0, -0.43, 0.12, piv);
    }
    part('box', c.shoes, 0.2, 0.12, 0.32, 0, -0.47, 0.05, piv);
    if (plainShoes) {
      // Sneaker details: a rounded toe cap, two laces across the tongue and a thin welt where the sole meets the upper.
      part('sph', c.shoes, 0.1, 0.065, 0.1, 0, -0.44, 0.17, piv);
      const lace = contrast(c.shoes);
      for (const z of [0.07, 0.125]) part('box', lace, 0.12, 0.014, 0.022, 0, -0.408, z, piv).castShadow = false;
      part('box', c.sole ? c.sole : shade(c.shoes, 0.8), 0.21, 0.02, 0.33, 0, -0.52, 0.05, piv).castShadow = false;
    }
    if (c.bananaCostume) {
      // Pyjama trousers striped down the leg; soft slippers with a fluffy cuff and a puffy rounded toe.
      stripesAround(PJ_PURPLE, -0.22, 0.44, 0.102, 0.102, 6, piv);
      part('sph', shade(c.shoes, 1.45), 0.13, 0.065, 0.12, 0, -0.41, -0.02, piv);
      part('sph', c.shoes, 0.105, 0.085, 0.12, 0, -0.45, 0.17, piv);
    }
    if (c.leafCostume) {
      // Leaf boots: a pointed tip curling up at the toe and a small lobe standing at the ankle.
      const toe = part('cone', LEAF_GREEN, 0.1, 0.24, 0.06, 0, -0.4, 0.25, piv); toe.rotation.x = 1.05;
      const heel = part('cone', LEAF_GREEN, 0.09, 0.16, 0.05, 0, -0.33, -0.09, piv); heel.rotation.x = -0.35;
      part('box', shade(LEAF_GREEN, 1.3), 0.02, 0.012, 0.24, 0, -0.405, 0.05, piv).castShadow = false; // vein down the boot
    }
    if (c.ogre) {
      // Work boot: a shaft over the ankle with a lighter welt, and a ragged trouser hem (torn flaps) over it, a hole showing the knee.
      part('cyl', c.shoes, 0.115, 0.16, 0.115, 0, -0.4, 0, piv);
      part('cyl', shade(c.shoes, 1.25), 0.12, 0.03, 0.12, 0, -0.33, 0.01, piv);
      part('box', shade(c.shoes, 0.8), 0.06, 0.1, 0.02, 0, -0.38, 0.115, piv).castShadow = false; // tongue/laces
      for (const [a, h] of [[0.3, 0.1], [1.4, 0.08], [2.5, 0.11], [3.7, 0.07], [4.9, 0.1]]) {
        const flap = part('cone', c.pants, 0.045, h, 0.03, Math.sin(a) * 0.1, -0.44 - h * 0.35, Math.cos(a) * 0.1, piv); flap.rotation.set(Math.PI + Math.cos(a) * 0.25, 0, -Math.sin(a) * 0.25);
      }
      part('sph', shade(c.skin, 0.92), 0.05, 0.06, 0.035, s * 0.02, -0.14, 0.095, piv).castShadow = false; // knee showing through a tear
      part('box', shade(c.pants, 0.8), 0.03, 0.14, 0.012, -s * 0.045, -0.24, 0.1, piv).castShadow = false; // a stitched tear
    }
    if (c.sole) part('box', c.sole, 0.21, 0.045, 0.33, 0, -0.54, 0.05, piv);
    legs.push(piv);
  }
  part('cyl', c.pants || c.shorts, (c.baggy ? 0.31 : 0.29) * c.wide, 0.22, (c.baggy ? 0.27 : 0.25) * c.wide, 0, 0.56, 0, body);
  part('sph', c.pants || c.shorts, (c.baggy ? 0.31 : 0.29) * c.wide, 0.13, (c.baggy ? 0.27 : 0.25) * c.wide, 0, 0.47, 0, body); // rounded seat: the hips flow into the legs
  const torso = part('cyl', c.checkeredShirt ? checkeredShirtMaterial : c.shirt, 0.3 * c.wide * (c.slim ? 0.78 : 1), 0.42, 0.25 * c.wide * (c.slim ? 0.82 : 1), 0, 0.84, 0, body);
  // Sloped shoulders (a flattened dome on the flat top of the torso) and a crew neckline where the neck meets the shirt.
  part('sph', c.checkeredShirt ? checkeredShirtMaterial : c.shirt, 0.3 * c.wide * (c.slim ? 0.78 : 1), 0.085, 0.25 * c.wide * (c.slim ? 0.82 : 1), 0, 1.045, 0, body);
  if (!c.shirtless && !c.polo && !c.tee && !c.leafCostume && !c.bananaCostume && !c.ogre) part('cyl', c.jersey ? c.stripe : shade(c.shirt, 0.72), 0.115, 0.035, 0.115, 0, 1.08, 0, body);
  if (c.bananaCostume) {
    // Striped pyjama trousers and top: bars around the hips and the torso, a purple waistband and collar band.
    stripesAround(PJ_PURPLE, 0.56, 0.22, 0.292 * c.wide, 0.252 * c.wide, 14, body);
    stripesAround(PJ_PURPLE, 0.84, 0.42, 0.302 * c.wide, 0.252 * c.wide, 14, body);
    part('cyl', PJ_PURPLE, 0.3 * c.wide, 0.05, 0.258 * c.wide, 0, 0.67, 0, body);
    // The top pulls tight over a round belly (the costume makes him chubby); the stripes follow the bulge.
    part('sph', c.shirt, 0.3 * c.wide, 0.23, 0.2, 0, 0.73, 0.12 * c.wide, body);
    stripesAround(PJ_PURPLE, 0.73, 0.3, 0.29 * c.wide, 0.19, 7, body, -1.25, 1.25, 0.03, 0.12 * c.wide);
    // The yellow banana suit shows behind him: a long curved back shell from the hips to the shoulders and a
    // yellow yoke peeking over the pyjama collar.
    const shell = part('sph', BANANA_YELLOW, 0.31 * c.wide, 0.5, 0.2, 0, 0.86, -0.27, body); shell.rotation.x = 0.08;
    part('sph', BANANA_YELLOW, 0.27 * c.wide, 0.2, 0.16, 0, 0.56, -0.2, body);
    part('cyl', BANANA_YELLOW, 0.3 * c.wide, 0.07, 0.25 * c.wide, 0, 1.0, -0.05, body);
  } else if (c.pants) {
    part('cyl', '#493b32', 0.3 * c.wide, 0.065, 0.262 * c.wide, 0, 0.68, 0, body);
    part('box', '#d2a84e', 0.12, 0.1, 0.035, 0, 0.68, 0.27 * c.wide, body);
  }
  if (c.jersey) {
    for (const back of [false, true]) {
      const stripe = part('box', c.stripe, 0.11, 0.44, 0.025, back ? 0.02 : -0.02, 0.84, back ? -0.252 : 0.252, body);
      stripe.rotation.z = back ? -0.48 : 0.48;
    }
    if (c.number10) {
      const number = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.15), new THREE.MeshBasicMaterial({ map: jerseyNumberMap, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
      number.position.set(0, 0.86, -0.268); number.rotation.y = Math.PI; body.add(number);
    }
  } else if (c.tee) {
    // Open overshirt (torso colour) over a t-shirt: the tee shows between the front flaps.
    part('box', c.tee, 0.19, 0.41, 0.03, 0, 0.845, 0.243, body);
    part('cyl', c.tee, 0.14, 0.035, 0.12, 0, 1.045, 0.08, body);
    const placket = shade(c.shirt, 0.72);
    for (const s of [-1, 1]) {
      part('box', placket, 0.024, 0.41, 0.036, s * 0.106, 0.845, 0.247, body);
      const lapel = part('box', c.shirt, 0.1, 0.16, 0.04, s * 0.115, 1.0, 0.235, body);
      lapel.rotation.z = s * 0.5;
    }
  } else if (c.shirtless) {
    // Bare chest: two soft pecs and a line down the belly so the torso does not read as a plain tube.
    for (const s of [-1, 1]) part('sph', shade(c.skin, 0.95), 0.1, 0.055, 0.03, s * 0.12 * c.wide, 0.94, 0.235 * c.wide, body).castShadow = false;
    part('box', shade(c.skin, 0.88), 0.02, 0.24, 0.012, 0, 0.74, 0.248 * c.wide, body).castShadow = false;
  } else if (!c.checkeredShirt) {
    part('cyl', c.stripe, 0.305 * c.wide, 0.07, 0.255 * c.wide, 0, 0.9, 0, body);
    if (c.verticalStripes) for (const z of [-0.258, 0.258]) for (const s of [-1, 0, 1]) {
      part('box', c.verticalStripes, 0.035, 0.39, 0.018, s * 0.14, 0.84, z, body);
    }
  }
  if (c.bandLogo) {
    const print = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ map: bandLogoMap, transparent: true, depthWrite: false }));
    print.position.set(0, 0.86, 0.255 * c.wide); body.add(print);
  }
  const arms = [];
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(0.36 * s * c.wide, 1.0, 0); body.add(piv);
    const leaf = c.leafCostume, pj = c.bananaCostume, sleeve = leaf ? LEAF_GREEN : c.shadowSuit || pj ? c.shirt : c.skin, glove = leaf ? LEAF_GREEN : c.shadowSuit ? '#f8f9fa' : c.skin;
    part('sph', leaf ? LEAF_GREEN : c.shirt, 0.13, 0.13, 0.13, 0, 0, 0, piv);
    part('cyl', sleeve, c.shadowSuit || leaf || pj ? 0.075 : 0.065, 0.32, c.shadowSuit || leaf || pj ? 0.075 : 0.065, 0, -0.2, 0, piv);
    part('sph', glove, c.shadowSuit || leaf ? 0.095 : 0.085, c.shadowSuit || leaf ? 0.095 : 0.085, c.shadowSuit || leaf ? 0.095 : 0.085, 0, -0.38, 0, piv);
    part('sph', glove, 0.035, 0.055, 0.04, -s * 0.07, -0.35, 0.045, piv).rotation.z = s * 0.4; // thumb on the inner side
    if (!c.shirtless && !leaf && !pj && !c.shadowSuit && !c.rolledSleeves) {
      // Short sleeve hanging from the shoulder, with a slightly darker hem.
      part('cyl', c.checkeredShirt ? checkeredShirtMaterial : c.shirt, 0.085, 0.13, 0.085, 0, -0.07, 0, piv);
      part('cyl', c.checkeredShirt ? '#5798c5' : shade(c.shirt, 0.8), 0.088, 0.025, 0.088, 0, -0.135, 0, piv);
    }
    if (leaf) part('cyl', shade(LEAF_GREEN, 0.85), 0.1, 0.05, 0.1, 0, -0.31, 0, piv); // glove cuff
    if (pj) { stripesAround(PJ_PURPLE, -0.18, 0.28, 0.077, 0.077, 5, piv, 0, TAU, 0.022); part('cyl', PJ_PURPLE, 0.088, 0.06, 0.088, 0, -0.31, 0, piv); } // long striped sleeve, purple cuff
    if (c.shadowSuit) {
      // Red forearm stripe, white glove cuff and the golden inhibitor ring.
      part('cyl', '#d62828', 0.08, 0.05, 0.08, 0, -0.14, 0, piv);
      part('cyl', '#f8f9fa', 0.092, 0.06, 0.092, 0, -0.3, 0, piv);
      part('cyl', '#f5c542', 0.098, 0.035, 0.098, 0, -0.26, 0, piv).material = M('#f5c542', { metalness: 0.6, roughness: 0.3, emissive: '#7a5600', emissiveIntensity: 0.25 });
    }
    if (c.rolledSleeves) {
      // Sleeve rolled up to the elbow, with a lighter folded cuff.
      part('cyl', c.shirt, 0.088, 0.16, 0.088, 0, -0.09, 0, piv);
      part('cyl', shade(c.shirt, 1.18), 0.1, 0.06, 0.1, 0, -0.18, 0, piv);
    }
    if (c.armFloaties) {
      // Inflatable arm floaties (boias de braço): two puffed chambers hugging the upper arm, a lighter seam
      // between them and the little valve plug on the outside of the arm.
      const fl = c.armFloaties;
      part('sph', fl, 0.15, 0.09, 0.15, 0, -0.09, 0, piv);
      part('sph', fl, 0.15, 0.09, 0.15, 0, -0.215, 0, piv);
      part('cyl', shade(fl, 0.82), 0.12, 0.025, 0.12, 0, -0.152, 0, piv).castShadow = false;
      part('cyl', '#fff1d6', 0.024, 0.035, 0.024, s * 0.145, -0.06, 0.03, piv).rotation.z = -s * 1.2;
    }
    arms.push(piv);
  }
  if (c.polo) {
    const collar = part('box', c.collar || '#f2d5a0', 0.16, 0.09, 0.06, 0, 1.04, 0.19, body);
    collar.rotation.z = 0.2;
  }
  if (c.shadowSuit) {
    // White chest tuft and red streaks down the sides of the black suit.
    const tuft = new THREE.Group(); tuft.position.set(0, 0.98, 0.215 * c.wide); body.add(tuft);
    for (const [x, y, sx, rz] of [[0, 0.02, 0.1, 0], [-0.075, -0.02, 0.075, 0.5], [0.075, -0.02, 0.075, -0.5], [-0.04, -0.07, 0.06, 0.25], [0.04, -0.07, 0.06, -0.25]]) {
      const lock = part('cone', '#f8f9fa', sx, 0.15, 0.05, x, y, 0.02, tuft); lock.rotation.set(Math.PI, 0, rz);
    }
    for (const s of [-1, 1]) {
      const streak = part('box', '#d62828', 0.035, 0.3, 0.2, s * 0.285 * c.wide, 0.8, 0, body); streak.rotation.z = s * 0.12;
    }
  }
  const hand = new THREE.Group(); hand.position.set(0, -0.4, 0.02); arms[0].add(hand);
  // the other hand: boxing gloves come as a pair (see equipWeapon)
  const hand2 = new THREE.Group(); hand2.position.set(0, -0.4, 0.02); arms[1].add(hand2);
  const head = new THREE.Group(); head.position.set(0, 1.42, 0); body.add(head);
  // headTall stretches the skull (not the face parts) and lifts the hair on it by dy; neckUp lengthens the visible neck.
  const dy = (c.headTall - 1) * 0.4;
  part('sph', c.skin, c.longFace ? 0.36 : 0.42, (c.longFace ? 0.47 : 0.4) * c.headTall, c.longFace ? 0.38 : 0.4, 0, dy * 0.5, 0, head);
  if (c.bald) {
    // Shaved head: a soft shine on the crown (the sun ray bounces off it) and stubble on the sides.
    const shine = part('sph', M('#ffffff', { transparent: true, opacity: 0.35, roughness: 0.1 }), 0.13, 0.05, 0.1, -0.08, 0.385, 0.08, head);
    shine.rotation.z = 0.35; shine.castShadow = false;
    if (!c.ogre) for (const s of [-1, 1]) part('sph', shade(c.skin, 0.84), 0.06, 0.14, 0.2, s * 0.39, 0.02, -0.06, head);
  } else if (c.sideQuiff) part('sph', c.hair, 0.435, 0.25, 0.415, 0, 0.2 + dy, -0.03, head); // higher hairline: short cut
  else part('sph', c.hair, 0.44, 0.3, 0.42, 0, 0.12 + dy, -0.04, head);
  if (!c.slickBack && !c.bald && !c.sideQuiff && !c.bananaCostume) part('box', c.hair, 0.55, 0.1, 0.2, 0, 0.2, 0.27, head).rotation.x = 0.3;
  if (c.bald || c.bananaCostume) { /* nothing on top (the banana hood covers the hair) */ } else if (c.sideQuiff) {
    // Short, neat hair with a low fringe and a small quiff combed up and over to one side.
    part('sph', c.hair, 0.43, 0.19, 0.4, 0, 0.28 + dy, -0.03, head);
    for (const s of [-1, 1]) part('box', c.hair, 0.07, 0.16, 0.12, s * 0.36, 0.1 + dy, 0.14, head);
    part('box', c.hair, 0.48, 0.06, 0.12, 0, 0.31 + dy, 0.31, head).rotation.x = 0.4;
    const quiff = part('sph', c.hair, 0.16, 0.11, 0.14, 0.05, 0.43 + dy, 0.24, head); quiff.rotation.set(-0.35, 0, -0.5);
    const tip = part('sph', c.hair, 0.1, 0.08, 0.1, 0.19, 0.4 + dy, 0.25, head); tip.rotation.z = -0.8;
  } else if (c.slickBack && c.middlePart) {
    // Straight hair parted in the middle and combed back: two halves rising beside a scalp line
    // that runs from the forehead to the crown, strands fanning back and outward, trimmed at the nape.
    for (const s of [-1, 1]) {
      const half = part('sph', c.hair, 0.21, 0.13, 0.4, s * 0.18, 0.28, -0.02, head); half.rotation.set(-0.16, 0, -s * 0.1);
      const wing = part('sph', c.hair, 0.15, 0.08, 0.16, s * 0.15, 0.3, 0.2, head); wing.rotation.set(-0.45, 0, -s * 0.2);
      for (const [k, x] of [[0, 0.07], [1, 0.15], [2, 0.23]]) { const comb = part('box', shade(c.hair, 1.35), 0.014, 0.014, 0.22, s * x, 0.41 - k * 0.007, -0.04, head); comb.rotation.set(-0.14, -s * 0.06 * (k + 1), -s * 0.12 * k); }
    }
    // The parting: a scalp-coloured groove that follows the curve of the hair cap (sph 0.44 x 0.3 x 0.42 at y 0.12, z -0.04).
    for (const z of [0.12, 0, -0.12]) {
      const u = (z + 0.04) / 0.42, r = Math.sqrt(1 - u * u);
      const line = part('box', shade(c.skin, 0.82), 0.026, 0.02, 0.13, 0, 0.12 + 0.3 * r - 0.006, z, head);
      line.rotation.x = Math.atan2(0.3 * u / (0.42 * r), 1);
    }
    part('sph', c.hair, 0.4, 0.24, 0.2, 0, 0.02, -0.25, head);
    for (const s of [-1, 1]) part('sph', c.hair, 0.1, 0.2, 0.2, s * 0.37, 0.04, -0.1, head);
  } else if (c.slickBack && c.slickShort) {
    // Short-to-medium straight hair combed back: neat volume on top, trimmed at the nape.
    const top = part('sph', c.hair, 0.37, 0.15, 0.4, 0, 0.28, -0.02, head); top.rotation.x = -0.16;
    const front = part('sph', c.hair, 0.3, 0.09, 0.16, 0, 0.3, 0.2, head); front.rotation.x = -0.45;
    part('sph', c.hair, 0.4, 0.24, 0.2, 0, 0.02, -0.25, head);
    for (const s of [-1, 1]) part('sph', c.hair, 0.1, 0.2, 0.2, s * 0.37, 0.04, -0.1, head);
    for (const x of [-0.11, 0, 0.11]) { const comb = part('box', shade(c.hair, 1.35), 0.016, 0.016, 0.3, x, 0.425, -0.01, head); comb.rotation.x = -0.14; }
  } else if (c.slickBack) {
    // Medium-length straight hair combed back: volume on top, length down to the nape.
    const top = part('sph', c.hair, 0.36, 0.14, 0.39, 0, 0.29, -0.02, head); top.rotation.x = -0.18;
    part('sph', c.hair, 0.41, 0.31, 0.24, 0, -0.06, -0.25, head);
    for (const s of [-1, 1]) part('sph', c.hair, 0.12, 0.25, 0.23, s * 0.355, -0.03, -0.12, head);
    for (const x of [-0.12, 0, 0.12]) { const comb = part('box', shade(c.hair, 0.84), 0.018, 0.018, 0.3, x, 0.415, -0.02, head); comb.rotation.x = -0.12; }
  } else if (c.shortHair) {
    part('sph', c.hair, 0.43, c.longFace ? 0.21 : 0.17, 0.4, 0, c.longFace ? 0.31 : 0.24, -0.03, head);
    for (const s of [-1, 1]) part('box', c.hair, 0.08, 0.2, 0.12, s * 0.35, 0.05, 0.16, head);
  } else if (c.shortWavy) {
    for (const x of [-0.2, -0.1, 0, 0.1, 0.2]) {
      const curl = part('sph', c.hair, 0.11, 0.12, 0.12, x, 0.31 + Math.cos(x * 12) * 0.025, 0.02, head);
      curl.rotation.z = x * 0.5;
    }
  } else if (c.sidePart) {
    const swept = part('sph', c.hair, 0.34, 0.11, 0.2, 0.13, 0.24, 0.24, head);
    swept.rotation.z = -0.22;
  } else for (const s of [-1, 0, 1]) { const t = part('cone', c.hair, 0.09, 0.22, 0.09, s * 0.13, 0.42, -0.02, head); t.rotation.z = -s * 0.5; }
  if (c.longMessyHair) {
    for (const s of [-1, 1]) {
      for (const [y, z, scale, tilt] of [[-0.18, 0, 1, 0.08], [-0.38, -0.02, 0.92, -0.12], [-0.2, -0.22, 0.9, 0.1]]) {
        const lock = part('sph', c.hair, 0.17 * scale, 0.36 * scale, 0.19 * scale, s * (0.32 + (z < -0.1 ? -0.02 : 0)), y, z, head);
        lock.rotation.z = s * tilt;
      }
    }
    const fringe = part('sph', c.hair, 0.3, 0.1, 0.16, -0.07, 0.29, 0.24, head);
    fringe.rotation.z = -0.18;
    for (const [x, y, z, rotation] of [[-0.13, -0.48, -0.2, -0.2], [0.13, -0.5, -0.17, 0.18], [0, -0.42, -0.28, 0]]) {
      const lock = part('sph', c.hair, 0.14, 0.34, 0.16, x, y, z, head);
      lock.rotation.z = rotation;
    }
  }
  if (c.idol) {
    const fringe = part('sph', '#b55cff', 0.26, 0.07, 0.12, -0.08, 0.28, 0.3, head); fringe.rotation.z = 0.12;
    for (let i = 0; i < 3; i++) part('sph', i === 0 ? '#a855f7' : '#2b1b10', 0.44 - i * 0.09, 0.035, 0.42 - i * 0.08, 0, 0.38 + i * 0.025, -0.04, head);
  }
  for (const s of [-1, 1]) {
    // Eye: a white behind a glossy dark pupil (the pupil keeps the old outline so each hero's look stays).
    part('sph', '#f8f6f2', c.roundEyes ? 0.09 : 0.075, c.narrowEyes ? 0.042 : c.roundEyes ? 0.09 : 0.11, 0.028, s * 0.14, -0.02, 0.352, head).castShadow = false;
    part('sph', eyeMat, c.roundEyes ? 0.062 : 0.05, c.narrowEyes ? 0.034 : c.roundEyes ? 0.062 : 0.08, 0.04, s * 0.14, -0.02, 0.37, head);
    part('sph', '#ffffff', 0.022, 0.022, 0.02, s * 0.14 + 0.02, 0.02, 0.4, head);
    if (!c.ogre) part('sph', c.skin, 0.08, 0.1, 0.06, s * 0.41, 0, 0, head);
    part('sph', c.ogre ? shade(c.skin, 0.8) : '#e76f51', 0.06, 0.035, 0.02, s * 0.23, -0.13, 0.34, head);
  }
  if (!c.ogre) {
    // Eyebrows (hair colour, or the beard's on a shaved head), a small nose and a smile: the faces stop being two
    // dots on a ball. Narrow eyes get a frown (inner ends down); the others a relaxed, lifted brow.
    const browColor = c.bald && c.beard ? c.beard : c.hair === c.skin ? shade(c.skin, 0.6) : c.hair;
    const browY = c.swimGoggles ? 0.185 : 0.115;
    for (const s of [-1, 1]) {
      const brow = part('box', browColor, 0.125, 0.028, 0.03, s * 0.15, browY, 0.37, head);
      brow.rotation.set(-0.3, 0, s * (c.narrowEyes ? 0.38 : 0.1)); brow.castShadow = false;
    }
    if (!c.swimGoggles) part('sph', shade(c.skin, 1.05), 0.045, 0.04, 0.045, 0, -0.095, 0.405, head).castShadow = false;
    const mouthHidden = c.fullBeard || (c.beard && !c.sparseChinBeard && !c.stubbleGoatee && !c.smallGoatee && !c.fullBeard);
    if (!mouthHidden) {
      const smile = part('arc', shade(c.skin, 0.42), 0.065, 0.04, 0.02, 0, c.thickMustache ? -0.215 : -0.19, 0.375, head);
      smile.rotation.set(0.25, 0, Math.PI); smile.castShadow = false;
    }
  }
  if (c.glasses || c.glassesRect || c.swimGoggles) {
    const frames = M('#302b32');
    if (c.swimGoggles) {
      // Diving mask: one wide rounded rubber frame around both eyes (open in the middle so the eyes show), a clear
      // tinted glass pane, a nose pocket under it and the strap wrapping round the head at eye level.
      const rub = MASK_BLUE;
      part('box', rub, 0.6, 0.06, 0.08, 0, 0.115, 0.375, head);
      part('box', rub, 0.6, 0.06, 0.08, 0, -0.125, 0.375, head);
      for (const s of [-1, 1]) part('box', rub, 0.065, 0.3, 0.08, s * 0.27, -0.005, 0.37, head);
      part('box', M('#ccf2ff', { flatShading: false, transparent: true, opacity: 0.3, roughness: 0.1, depthWrite: false }), 0.5, 0.2, 0.012, 0, -0.005, 0.415, head).castShadow = false;
      part('sph', rub, 0.075, 0.07, 0.07, 0, -0.15, 0.4, head);
      // The strap is an open ring (gap at the front) so it never shows through the glass.
      const strap = new THREE.Mesh(MASK_STRAP_GEO, MK(shade(rub, 0.8))); strap.rotation.set(Math.PI / 2, 0, -Math.PI / 2 - MASK_STRAP_ARC / 2); // gap centred on the face (+z)
      strap.scale.set(1.02, 0.98, 1); strap.position.set(0, 0, -0.01); head.add(strap);
    } else if (c.glassesRect) {
      for (const s of [-1, 1]) {
        const x = s * 0.14;
        part('box', frames, 0.19, 0.025, 0.025, x, 0.06, 0.405, head);
        part('box', frames, 0.19, 0.025, 0.025, x, -0.055, 0.405, head);
        part('box', frames, 0.025, 0.13, 0.025, x - 0.08, 0, 0.405, head);
        part('box', frames, 0.025, 0.13, 0.025, x + 0.08, 0, 0.405, head);
      }
    } else for (const s of [-1, 1]) {
      const lens = new THREE.Mesh(KG.glasses, frames); lens.position.set(s * 0.14, 0.005, 0.405); head.add(lens);
    }
    if (!c.swimGoggles) {
      part('box', frames, 0.12, 0.025, 0.025, 0, 0.005, 0.405, head);
      for (const s of [-1, 1]) part('box', frames, 0.1, 0.018, 0.018, s * 0.28, 0.015, 0.385, head);
    }
  }
  if (c.beard) {
    if (c.sparseChinBeard) {
      part('sph', c.beard, 0.075, 0.045, 0.045, 0, -0.34, 0.34, head);
      part('cone', c.beard, 0.045, 0.1, 0.04, 0, -0.39, 0.33, head).rotation.x = Math.PI;
    } else if (c.fullBeard) {
      part('sph', c.beard, 0.4, 0.24, 0.33, 0, -0.2, 0.08, head);
      part('sph', c.beard, 0.2, 0.13, 0.13, 0, -0.33, 0.27, head);
      for (const s of [-1, 1]) part('box', c.beard, 0.07, 0.22, 0.13, s * 0.37, -0.06, 0.08, head);
    } else if (c.stubbleGoatee) {
      // Close-cropped goatee: a thin patch on the chin joined to the lip by two short strips.
      part('sph', c.beard, 0.12, 0.06, 0.04, 0, -0.315, 0.35, head);
      for (const s of [-1, 1]) part('box', c.beard, 0.025, 0.1, 0.018, s * 0.105, -0.235, 0.372, head);
    } else if (c.smallGoatee) {
      part('sph', c.beard, 0.085, 0.065, 0.06, 0, -0.32, 0.34, head);
    } else {
      part('sph', c.beard, 0.19, 0.13, 0.16, 0, -0.27, 0.28, head);
      const goatee = part('cone', c.beard, 0.09, 0.2, 0.08, 0, -0.38, 0.3, head); goatee.rotation.x = Math.PI;
    }
  }
  if (c.mustache) for (const s of [-1, 1]) {
    const big = c.thickMustache, thin = c.thinMustache;
    const tip = part('sph', c.mustache, big ? 0.19 : thin ? 0.12 : 0.16, big ? 0.085 : thin ? 0.035 : 0.055, big ? 0.09 : 0.06, s * (big ? 0.12 : 0.1), big ? -0.125 : -0.12, big ? 0.375 : 0.37, head);
    tip.rotation.z = -s * (big ? 0.28 : 0.2);
  }
  if (c.scar) {
    const mark = part('box', '#a74442', 0.19, 0.025, 0.02, 0.12, 0.25, 0.34, head);
    mark.rotation.z = -0.55;
  }
  if (c.cap) {
    part('cyl', c.cap, 0.44, 0.14, 0.44, 0, 0.24, 0, head);
    part('box', c.cap, 0.4, 0.04, 0.3, 0, 0.2, c.capBack ? -0.45 : 0.45, head);
  }
  if (c.strawHat) {
    const brim = part('cyl', '#d9b66f', 0.58, 0.055, 0.58, 0, 0.3, 0, head);
    brim.material = M('#d9b66f');
    const crown = part('cyl', '#caa45e', 0.3, 0.25, 0.3, 0, 0.43, 0, head);
    crown.material = M('#caa45e');
    part('cyl', '#8b5e3c', 0.31, 0.045, 0.31, 0, 0.4, 0, head);
  }
  if (c.skateHelmet) {
    part('sph', '#24272d', 0.47, 0.22, 0.43, 0, 0.25, 0, head);
    for (const s of [-1, 1]) part('box', '#3a3f46', 0.035, 0.15, 0.035, s * 0.33, 0.08, 0.1, head);
  }
  if (c.beeCostume) {
    for (const s of [-1, 1]) {
      const wing = part('sph', '#f8f9fa', 0.22, 0.11, 0.28, s * 0.34, 0.96, -0.2, body); wing.rotation.y = s * 0.4;
      const antenna = part('cyl', '#252525', 0.025, 0.27, 0.025, s * 0.14, 0.47, 0, head); antenna.rotation.z = s * 0.25;
      part('sph', '#252525', 0.06, 0.06, 0.06, s * 0.18, 0.6, 0, head);
    }
    part('box', '#252525', 0.53, 0.08, 0.04, 0, 0.82, 0.245, body);
  }
  if (c.ogre) {
    // Ogre: tube ears sticking out of the top of the head at 45°, a bulbous nose, a brow ridge,
    // a pot belly stretching the linen tee, and an open leather vest that cannot close over it.
    for (const s of [-1, 1]) {
      const ear = new THREE.Group(); ear.position.set(s * 0.3, 0.3, -0.02); ear.rotation.z = -s * Math.PI / 4; head.add(ear);
      part('cyl', c.skin, 0.075, 0.34, 0.075, 0, 0.17, 0, ear); // the tube
      part('cyl', shade(c.skin, 1.12), 0.085, 0.05, 0.085, 0, 0.33, 0, ear); // flared rim
      part('cyl', shade(c.skin, 0.55), 0.058, 0.02, 0.058, 0, 0.352, 0, ear).castShadow = false; // the hole at the tip
    }
    part('sph', shade(c.skin, 1.06), 0.1, 0.085, 0.09, 0, -0.1, 0.4, head); // bulbous nose
    for (const s of [-1, 1]) { const brow = part('sph', shade(c.skin, 0.9), 0.11, 0.045, 0.05, s * 0.14, 0.08, 0.37, head); brow.rotation.z = s * 0.22; } // inner ends down: a grumpy frown
    // belly: a round bulge low on the front of the tee, with a fold line under it
    part('sph', c.shirt, 0.27 * c.wide, 0.2, 0.17, 0, 0.74, 0.17 * c.wide, body);
    part('box', shade(c.shirt, 0.84), 0.26 * c.wide, 0.012, 0.012, 0, 0.635, 0.3 * c.wide, body).castShadow = false;
    // vest: back panel, two front panels hanging open beside the belly, shoulder yokes and a stitched edge
    const seam = shade(OGRE_VEST, 1.35);
    part('box', OGRE_VEST, 0.56 * c.wide, 0.42, 0.06, 0, 0.86, -0.235 * c.wide, body);
    for (const s of [-1, 1]) {
      const panel = part('box', OGRE_VEST, 0.2, 0.42, 0.05, s * 0.2 * c.wide, 0.86, 0.235 * c.wide, body); panel.rotation.y = s * 0.35;
      part('box', seam, 0.012, 0.4, 0.052, s * 0.135 * c.wide, 0.86, 0.252 * c.wide, body).castShadow = false; // front edge stitching
      part('box', OGRE_VEST, 0.12, 0.08, 0.5 * c.wide, s * 0.24 * c.wide, 1.05, 0, body); // shoulder yoke
      part('box', OGRE_VEST, 0.06, 0.42, 0.24 * c.wide, s * 0.3 * c.wide, 0.86, 0, body); // side panel
      part('box', shade(OGRE_VEST, 0.7), 0.1, 0.09, 0.02, s * 0.22 * c.wide, 0.76, 0.26 * c.wide, body); // pocket
    }
    part('cyl', OGRE_VEST, 0.32 * c.wide, 0.05, 0.27 * c.wide, 0, 1.06, 0, body); // collar band
  }
  if (c.leafCostume) {
    // Recycling mascot: a big pointed leaf behind the head framing the face, a leaf tunic over the tee, veins in a lighter green.
    const vein = shade(LEAF_GREEN, 1.35), dark = shade(LEAF_GREEN, 0.82);
    const blade = new THREE.Group(); blade.position.set(0, 0.2, -0.3); blade.rotation.x = -0.12; head.add(blade);
    // a tall pointed leaf: a slim oval, a long tip, serrations that lean towards the tip (higher ones bigger)
    part('sph', LEAF_GREEN, 0.56, 0.8, 0.09, 0, 0, 0, blade);
    const tip = part('cone', LEAF_GREEN, 0.26, 0.62, 0.08, 0, 1.0, 0, blade);
    for (const s of [-1, 1]) {
      for (const [x, y, w, h, rz] of [[0.5, 0.5, 0.2, 0.42, 0.75], [0.6, 0.12, 0.2, 0.4, 1.1], [0.54, -0.28, 0.17, 0.34, 1.4], [0.36, -0.62, 0.14, 0.26, 1.9]]) {
        const tooth = part('cone', LEAF_GREEN, w, h, 0.08, s * x, y, 0, blade); tooth.rotation.z = -s * rz;
      }
      // side veins fanning out from the midrib towards the serrations
      for (const [y, rz, len] of [[0.5, 0.8, 0.42], [0.18, 1.0, 0.46], [-0.18, 1.25, 0.4], [-0.5, 1.6, 0.28]]) {
        const v = part('box', vein, 0.022, len, 0.012, s * len * 0.38, y - len * 0.08, 0.095, blade); v.rotation.z = -s * rz; v.castShadow = false;
      }
    }
    part('box', vein, 0.028, 1.5, 0.012, 0, 0.12, 0.095, blade).castShadow = false; // midrib
    // the hood: green all around the face, hiding the hair
    part('sph', LEAF_GREEN, 0.53, 0.53, 0.43, 0, 0.03, -0.11, head);
    part('sph', dark, 0.46, 0.42, 0.14, 0, 0.0, 0.2, head).castShadow = false; // soft rim just behind the face
    // tunic: a leaf plate on the chest (and back) with two lobes hanging over the tee, a green yoke at the collar
    part('cyl', LEAF_GREEN, 0.31 * c.wide, 0.1, 0.26 * c.wide, 0, 1.0, 0, body);
    for (const z of [1, -1]) {
      const plate = part('sph', LEAF_GREEN, 0.33 * c.wide, 0.15, 0.08, 0, 0.98, z * 0.215 * c.wide, body);
      for (const s of [-1, 1]) { const lobe = part('cone', LEAF_GREEN, 0.14, 0.16, 0.06, s * 0.15 * c.wide, 0.87, z * 0.24 * c.wide, body); lobe.rotation.x = Math.PI; lobe.rotation.z = -s * 0.12; }
      const mid = part('box', vein, 0.02, 0.3, 0.012, 0, 0.93, z * 0.262 * c.wide, body); mid.castShadow = false;
      void plate;
    }
    // the tee print shows below the tunic
    const print = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.17), new THREE.MeshBasicMaterial({ map: recycleTeeMap, transparent: true, depthWrite: false }));
    print.position.set(0, 0.775, 0.256 * c.wide); body.add(print);
    // a couple of empty plastic bottles hang from the belt: the mascot collects them
    const plastic = M('#dfeef3', { transparent: true, opacity: 0.55, roughness: 0.15, flatShading: false });
    for (const [x, z, ry] of [[0.35, 0.14, 0.3], [0.37, -0.1, -0.2]]) {
      const bottle = new THREE.Group(); bottle.position.set(x * c.wide, 0.58, z); bottle.rotation.set(0.1, ry, 0.12); body.add(bottle);
      const body2 = new THREE.Mesh(KG.cyl, plastic); body2.scale.set(0.045, 0.2, 0.045); bottle.add(body2);
      part('cyl', '#4a9ad4', 0.025, 0.035, 0.025, 0, 0.12, 0, bottle);
      part('cyl', '#e8f3f7', 0.02, 0.05, 0.02, 0, 0.085, 0, bottle).material = plastic;
      part('cyl', '#1f7a3a', 0.047, 0.06, 0.047, 0, -0.02, 0, bottle); // label band
    }
  }
  if (c.backpackIronBars) {
    // Deep pack; the bars stand in its rear half so they clear the back of the head and hair (z ≈ -0.46).
    const pack = part('box', '#79513b', 0.48, 0.48, 0.38, 0, 0.9, -0.39, body);
    pack.material = M('#79513b');
    for (const x of [-0.16, 0, 0.16]) {
      const bar = part('cyl', '#737b83', 0.035, 0.94, 0.035, x, 1.28, -0.52, body);
      bar.material = M('#737b83', { metalness: 0.75, roughness: 0.32 });
      part('cyl', '#a8afb7', 0.05, 0.06, 0.05, x, 1.77, -0.52, body);
    }
    for (const s of [-1, 1]) {
      const strap = part('box', '#6b4226', 0.07, 0.57, 0.035, s * 0.22, 0.91, 0.19, body);
      strap.rotation.z = s * 0.15;
    }
  }
  if (c.country) {
    // Flat triangle hanging on the chest, half sunk into the shirt front; cuffs ride on the forearms.
    const kerchief = part('cone', '#b52d34', 0.17, 0.22, 0.04, 0, 0.96, 0.25 * c.wide, body);
    kerchief.rotation.x = Math.PI;
    for (const arm of arms) part('cyl', '#7b5636', 0.09, 0.1, 0.09, 0, -0.25, 0, arm);
  }
  if (c.swimGoggles) {
    // Snorkel clipped to the strap on the left side: a yellow tube rising past the head, an orange tip on top
    // and a short bend down to the mouthpiece in front of the mouth.
    part('cyl', '#ffd23f', 0.035, 0.6, 0.035, 0.43, 0.15, 0.12, head);
    part('cyl', '#ff7a1a', 0.045, 0.07, 0.045, 0.43, 0.47, 0.12, head);
    part('sph', '#ffd23f', 0.04, 0.04, 0.04, 0.43, -0.15, 0.12, head);
    const a = new THREE.Vector3(0.43, -0.15, 0.12), b = new THREE.Vector3(0.09, -0.235, 0.37), d = b.clone().sub(a);
    const bend = part('cyl', '#ffd23f', 0.032, d.length(), 0.032, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, head);
    bend.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    part('box', MASK_BLUE, 0.09, 0.05, 0.05, 0.07, -0.24, 0.38, head);
  }
  if (c.bananaCostume) {
    // The banana hood hugs the head (the face shows through the front), and the suit's long tip rises from the
    // crown and curls back over the head like the top of a ripe banana, ending in the brown stem.
    part('sph', BANANA_YELLOW, 0.47, 0.5, 0.43, 0, 0.05, -0.08, head);
    part('sph', shade(BANANA_YELLOW, 0.9), 0.44, 0.42, 0.14, 0, 0.0, 0.2, head).castShadow = false; // soft rim just behind the face
    // the tip: a smooth tapering tube (many overlapping beads) that curls back from the crown
    for (let i = 0; i < 9; i++) {
      const u = i / 8, a = 0.1 + u * 1.25, r = lerp(0.3, 0.08, u * u * 0.6 + u * 0.4);
      const seg = part('sph', BANANA_YELLOW, r, r * 1.25, r, 0, 0.42 + u * 0.62 + Math.sin(a) * 0.08, -0.06 - u * u * 0.62, head); seg.rotation.x = -a;
    }
    const stem = part('cyl', '#5c3a1e', 0.04, 0.14, 0.04, 0, 1.1, -0.74, head); stem.rotation.x = -1.3;
  }
  const tigerMask = new THREE.Group(); tigerMask.position.set(0, 0.02, 0.39); tigerMask.visible = false; head.add(tigerMask);
  part('sph', '#e88324', 0.35, 0.23, 0.12, 0, 0.05, 0, tigerMask);
  for (const s of [-1, 1]) {
    const stripe = part('box', '#3b2a1a', 0.045, 0.17, 0.025, s * 0.19, 0.07, 0.1, tigerMask); stripe.rotation.z = s * 0.42;
    part('sph', '#fff8e7', 0.075, 0.035, 0.025, s * 0.12, 0.02, 0.11, tigerMask);
  }
  // neckForward slides the whole neck (and the head pivot) forward on the shoulders; headForward only offsets the head on top of it.
  const neck = new THREE.Group(); neck.position.set(0, 1.18, c.neckForward); body.add(neck);
  const neckMesh = part('cyl', c.neckUp ? shade(c.skin, 0.9) : c.skin, c.neckUp ? 0.1 : 0.075, 0.44 + c.neckUp, c.neckUp ? 0.1 : 0.075, 0, 0.02 + c.neckUp / 2, 0, neck);
  // (the cylinder stands upright: with neckUp it shows between the collar and the chin, otherwise it is hidden inside both)
  head.position.set(0, 0.24 + c.neckUp, c.headForward); body.remove(head); neck.add(head);
  // One merged mesh per pivot and look instead of dozens of parts; the torso keeps its own mesh (powers recolour it).
  bakeRig(root, [torso]);
  return { root, body, legs, arms, head, hand, hand2, torso, tigerMask, neck, neckMesh };
}
function animKid(rig, amt, phase) {
  const s = Math.sin(phase) * amt;
  rig.legs[0].rotation.x = s * 0.9; rig.legs[1].rotation.x = -s * 0.9;
  rig.arms[1].rotation.x = s * 0.7;
  rig.body.position.y = Math.abs(Math.sin(phase)) * 0.07 * amt;
}
function animSamba(rig, amt, phase) {
  const step = Math.sin(phase), sway = Math.sin(phase * 2);
  rig.legs[0].rotation.x = step * 0.82 * amt; rig.legs[1].rotation.x = -step * 0.82 * amt;
  rig.legs[0].rotation.z = 0.18 * sway * amt; rig.legs[1].rotation.z = 0.18 * sway * amt;
  rig.arms[1].rotation.x = -0.35 + Math.sin(phase + 0.7) * 0.4 * amt;
  rig.body.rotation.z = 0.12 * sway * amt; rig.body.rotation.y = Math.sin(phase) * 0.14 * amt;
  rig.body.position.y = Math.abs(step) * 0.06 * amt;
}
function animThiagao(rig, amt, phase) {
  animKid(rig, amt, phase);
  rig.body.rotation.z = Math.sin(phase * 0.5) * 0.045 * amt;
  rig.head.rotation.z = Math.sin(phase * 0.5 + 0.4) * 0.025 * amt;
}
// Shadow Pedro glides with the body leaning forward and the free arm swept back.
function animShadow(rig, amt, phase) {
  const glide = Math.sin(phase * 0.85);
  rig.legs[0].rotation.x = glide * 0.75 * amt; rig.legs[1].rotation.x = -glide * 0.75 * amt;
  rig.arms[1].rotation.x = 0.75 * amt + Math.sin(phase * 0.85) * 0.1 * amt;
  if (Math.abs(rig.body.rotation.x) < 0.6) rig.body.rotation.x = 0.22 * amt; // not while flipping in a jump
  rig.body.position.y = Math.abs(glide) * 0.035 * amt;
}
// Matheus walks loose in his baggy trousers: a lazy side-to-side sway.
function animSwagger(rig, amt, phase) {
  animKid(rig, amt * 0.85, phase);
  rig.body.rotation.z = Math.sin(phase) * 0.07 * amt;
  rig.body.rotation.y = Math.sin(phase) * 0.1 * amt;
}
// Luigi bounces on his toes: a springier step than the other kids.
function animSpring(rig, amt, phase) {
  animKid(rig, amt, phase);
  rig.body.position.y = Math.abs(Math.sin(phase)) * 0.13 * amt;
}
function animHero(hero, rig, amt, phase) {
  if (hero === 'japa') animJapa(rig, amt, phase);
  else if (hero === 'bruno') animSamba(rig, amt, phase);
  else if (hero === 'thiagao') animThiagao(rig, amt, phase);
  else if (hero === 'shadowpedro') animShadow(rig, amt, phase);
  else if (hero === 'matheus') animSwagger(rig, amt, phase);
  else if (hero === 'luigi') animSpring(rig, amt, phase);
  else animKid(rig, amt, phase);
}
function animJapa(rig, amt, phase) {
  const glide = Math.sin(phase * 0.72);
  rig.legs[0].rotation.x = -0.1 + Math.max(0, glide) * 0.12;
  rig.legs[1].rotation.x = -0.1 + Math.max(0, -glide) * 0.12;
  rig.legs[0].rotation.z = Math.sin(phase * 0.72) * 0.035;
  rig.legs[1].rotation.z = -Math.sin(phase * 0.72) * 0.035;
  rig.arms[0].rotation.x = -0.12 + Math.sin(phase * 0.72 + 0.8) * 0.08 * amt;
  rig.arms[1].rotation.x = -0.12 + Math.sin(phase * 0.72 - 0.8) * 0.08 * amt;
  rig.body.position.y = Math.sin(phase * 1.44) * 0.025 * amt;
  rig.body.rotation.z = Math.sin(phase * 0.72) * 0.035 * amt;
}

function buildShark() {
  const root = new THREE.Group();
  part('sph', '#536c7d', 0.62, 0.42, 1.08, 0, 0.65, 0, root);
  part('sph', '#e5e9e9', 0.48, 0.22, 0.82, 0, 0.48, 0.12, root);
  const dorsal = part('cone', '#435968', 0.3, 0.55, 0.28, 0, 1.06, -0.18, root); dorsal.rotation.x = 0.15;
  const tail = new THREE.Group(); tail.position.set(0, 0.7, -0.95); root.add(tail);
  const tailFin = part('cone', '#435968', 0.3, 0.62, 0.22, 0, 0.3, -0.05, tail); tailFin.rotation.x = Math.PI;
  for (const s of [-1, 1]) {
    const fin = part('cone', '#435968', 0.2, 0.46, 0.25, s * 0.48, 0.43, -0.08, root); fin.rotation.z = s * 0.8;
    part('sph', '#13232d', 0.045, 0.05, 0.035, s * 0.31, 0.79, 0.72, root);
  }
  part('box', '#13232d', 0.58, 0.09, 0.1, 0, 0.49, 0.91, root);
  for (let i = 0; i < 5; i++) {
    const tooth = part('cone', '#fff8e7', 0.055, 0.11, 0.055, -0.22 + i * 0.11, 0.56, 0.93, root);
    tooth.rotation.x = Math.PI;
  }
  root.scale.setScalar(1.05);
  return { root, tail };
}
function animShark(rig, phase) {
  rig.tail.rotation.y = Math.sin(phase * 8) * 0.48;
}

function buildPigeon(scale = 1, tint = '#9aa5b1') {
  const root = new THREE.Group(); const body = new THREE.Group(); body.scale.setScalar(scale); root.add(body);
  part('sph', tint, 0.32, 0.28, 0.45, 0, 0.45, 0, body);
  part('sph', shade(tint, 0.75), 0.18, 0.2, 0.18, 0, 0.7, 0.28, body);
  part('sph', '#4f9d8a', 0.18, 0.09, 0.15, 0, 0.66, 0.3, body);
  part('sph', shade(tint, 0.85), 0.16, 0.16, 0.17, 0, 0.86, 0.36, body);
  part('cone', '#e09f3e', 0.05, 0.14, 0.05, 0, 0.83, 0.56, body).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) {
    part('sph', '#ff7b00', 0.035, 0.035, 0.035, s * 0.1, 0.89, 0.46, body);
    part('cyl', '#e07a5f', 0.025, 0.2, 0.025, s * 0.1, 0.12, 0.02, body);
  }
  const wings = [];
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(0.28 * s, 0.58, 0); body.add(piv);
    part('box', shade(tint, 0.8), 0.06, 0.22, 0.55, 0.04 * s, -0.05, -0.05, piv);
    part('box', '#3d4651', 0.065, 0.06, 0.3, 0.04 * s, -0.12, -0.2, piv);
    wings.push(piv);
  }
  part('box', '#5c6670', 0.22, 0.05, 0.32, 0, 0.42, -0.5, body);
  return { root, body, wings };
}
function buildBee() {
  const root = new THREE.Group();
  part('sph', '#f7c948', 0.18, 0.15, 0.25, 0, 0.18, 0, root);
  for (const z of [-0.06, 0.1]) part('box', '#252525', 0.2, 0.16, 0.055, 0, 0.18, z, root);
  part('cone', '#252525', 0.08, 0.2, 0.08, 0, 0.18, 0.27, root).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) {
    const wing = part('sph', M('#effaff', { transparent: true, opacity: 0.7, roughness: 0.2, depthWrite: false }), 0.13, 0.035, 0.18, s * 0.12, 0.3, -0.02, root);
    wing.rotation.z = s * 0.35;
  }
  return root;
}
function buildDog(col = '#c8894a', spot = '#8a5a2b', scale = 1, collar = '#d62828') {
  const root = new THREE.Group(); const body = new THREE.Group(); body.scale.setScalar(scale); root.add(body);
  part('box', col, 0.55, 0.45, 1.0, 0, 0.75, 0, body);
  part('box', spot, 0.57, 0.22, 0.38, 0, 0.88, -0.18, body);
  const head = new THREE.Group(); head.position.set(0, 1.05, 0.55); body.add(head);
  part('box', col, 0.44, 0.4, 0.42, 0, 0, 0, head);
  part('box', '#e8c39e', 0.26, 0.2, 0.3, 0, -0.08, 0.3, head);
  part('box', '#222', 0.12, 0.09, 0.06, 0, -0.01, 0.46, head);
  for (const s of [-1, 1]) {
    const ear = part('box', spot, 0.13, 0.24, 0.08, s * 0.18, 0.24, -0.05, head); ear.rotation.z = s * 0.35;
    part('sph', '#111', 0.045, 0.055, 0.03, s * 0.11, 0.07, 0.21, head);
  }
  part('box', collar, 0.47, 0.08, 0.2, 0, 0.88, 0.45, body);
  const legs = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const piv = new THREE.Group(); piv.position.set(sx * 0.18, 0.58, sz * 0.36); body.add(piv);
    part('cyl', col, 0.08, 0.5, 0.08, 0, -0.25, 0, piv);
    part('box', '#f1dcc0', 0.13, 0.08, 0.17, 0, -0.52, 0.03, piv);
    legs.push(piv);
  }
  const tail = new THREE.Group(); tail.position.set(0, 0.92, -0.5); tail.rotation.x = -0.9; body.add(tail);
  part('cyl', col, 0.05, 0.45, 0.05, 0, 0.22, 0, tail);
  return { root, body, legs, tail, head };
}
function buildIguana(col = '#6a994e', scale = 1, crown = false) {
  const root = new THREE.Group(); const body = new THREE.Group(); body.scale.setScalar(scale); root.add(body);
  part('sph', col, 0.38, 0.28, 0.75, 0, 0.38, 0, body);
  const head = new THREE.Group(); head.position.set(0, 0.48, 0.8); body.add(head);
  part('box', col, 0.32, 0.26, 0.46, 0, 0, 0, head);
  part('sph', '#f4a261', 0.08, 0.17, 0.16, 0, -0.17, 0.02, head);
  for (const s of [-1, 1]) part('sph', '#ffd60a', 0.05, 0.05, 0.05, s * 0.16, 0.06, 0.08, head);
  if (crown) for (let i = 0; i < 5; i++) part('cone', '#ffd166', 0.05, 0.18, 0.05, (i - 2) * 0.07, 0.22, -0.05, head);
  for (let i = 0; i < 7; i++) part('cone', '#386641', 0.05, 0.2, 0.05, 0, 0.7 - Math.abs(i - 3) * 0.02, 0.6 - i * 0.2, body);
  const tail = []; let p = body;
  for (let i = 0; i < 5; i++) {
    const piv = new THREE.Group(); piv.position.set(0, i ? 0 : 0.36, i ? -0.45 : -0.7); p.add(piv);
    part('box', i % 2 ? '#4f772d' : col, 0.22 - i * 0.035, 0.15 - i * 0.02, 0.5, 0, 0, -0.22, piv);
    tail.push(piv); p = piv;
  }
  const legs = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const piv = new THREE.Group(); piv.position.set(sx * 0.32, 0.3, sz * 0.35); body.add(piv);
    const l = part('box', col, 0.32, 0.1, 0.12, sx * 0.14, -0.08, 0, piv); l.rotation.z = sx * 0.6;
    legs.push(piv);
  }
  return { root, body, tail, legs, head };
}

// soccer ball geometry: dark faces around the 12 icosahedron vertices
const ballGeo = (() => {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const base = new THREE.IcosahedronGeometry(1, 0).attributes.position; const dirs = [];
  for (let i = 0; i < base.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(base, i).normalize(); if (!dirs.some((d) => d.distanceTo(v) < 1e-3)) dirs.push(v); }
  const pos = g.attributes.position; const cols = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
    const cen = a.add(b).add(c).normalize(); let m = -1; for (const d of dirs) m = Math.max(m, cen.dot(d));
    const k = m > 0.9 ? 0.06 : 0.95; for (let j = 0; j < 3; j++) cols.push(k, k, k);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.userData.shared = true; return g;
})();
const ballMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.55 });

function weaponMesh(kind) {
  const g = new THREE.Group();
  if (kind === 'pet') {
    const b = part('cyl', M('#7dd87d', { transparent: true, opacity: 0.75, roughness: 0.2 }), 0.13, 0.55, 0.13, 0, 0, 0.3, g); b.rotation.x = Math.PI / 2;
    const liq = part('cyl', '#7a4419', 0.11, 0.35, 0.11, 0, 0, 0.22, g); liq.rotation.x = Math.PI / 2;
    const nk = part('cone', M('#7dd87d', { transparent: true, opacity: 0.75 }), 0.13, 0.18, 0.13, 0, 0, 0.66, g); nk.rotation.x = Math.PI / 2;
    const cap = part('cyl', '#d62828', 0.06, 0.07, 0.06, 0, 0, 0.77, g); cap.rotation.x = Math.PI / 2;
    part('cyl', '#e63946', 0.135, 0.14, 0.135, 0, 0, 0.35, g).rotation.x = Math.PI / 2;
  } else if (kind === 'controle') {
    const shell = '#303743';
    part('box', shell, 0.66, 0.14, 0.4, 0, 0, 0.12, g);
    for (const s of [-1, 1]) {
      const grip = part('sph', shell, 0.2, 0.17, 0.3, s * 0.27, -0.07, -0.06, g);
      grip.rotation.x = -0.25;
      part('cyl', '#11161c', 0.065, 0.035, 0.065, s * 0.18, 0.085, 0.12, g);
      part('sph', '#11161c', 0.055, 0.035, 0.055, s * 0.3, 0.095, 0.24, g);
    }
    part('box', '#11161c', 0.22, 0.045, 0.055, -0.2, 0.1, 0.24, g);
    part('box', '#11161c', 0.055, 0.045, 0.22, -0.2, 0.1, 0.24, g);
    for (const [x, z, color] of [[0.2, 0.29, '#3ba3ff'], [0.31, 0.19, '#ef476f'], [0.09, 0.19, '#06d6a0'], [0.2, 0.09, '#ffd166']]) {
      part('sph', color, 0.045, 0.035, 0.045, x, 0.1, z, g);
    }
    part('box', '#b9c1cb', 0.12, 0.035, 0.08, 0, 0.1, -0.01, g);
    g.scale.setScalar(0.62);
  } else if (kind === 'luvas') {
    // One glove worn over the fist: knuckles point along -y (where the arm points), the cuff wraps the wrist
    // and the thumb sits on the inside (+x). equipWeapon mirrors a twin onto the other hand.
    const glove = part('sph', '#d62828', 0.21, 0.24, 0.22, 0, -0.05, 0.03, g);
    glove.rotation.x = 0.15;
    part('sph', '#d62828', 0.09, 0.1, 0.09, 0.15, 0.0, 0.07, g);
    part('box', '#f8f9fa', 0.17, 0.13, 0.17, 0, 0.14, 0.01, g);
    for (const y of [0.1, 0.17]) part('box', '#e63946', 0.18, 0.014, 0.18, 0, y, 0.01, g);
    part('box', '#f8f9fa', 0.06, 0.09, 0.02, 0, -0.03, -0.09, g);
    g.userData.pair = true;
  } else if (kind === 'lata') {
    const body = new THREE.Mesh(kaiserCanGeometry, [kaiserCanMaterial, kaiserCanEndMaterial, kaiserCanEndMaterial]);
    body.scale.set(0.19, 0.63, 0.19); body.position.set(0, 0.35, 0.35); body.rotation.y = Math.PI; body.castShadow = true; g.add(body);
    const shoulder = new THREE.Mesh(kaiserShoulderGeometry, kaiserCanEndMaterial);
    shoulder.position.set(0, 0.685, 0.35); shoulder.castShadow = true; g.add(shoulder);
    part('cyl', '#a8afb7', 0.14, 0.03, 0.14, 0, 0.7, 0.35, g);
    part('cyl', '#a8afb7', 0.18, 0.03, 0.18, 0, 0.035, 0.35, g);
    g.scale.setScalar(0.45);
    g.userData.kaiserCan = true;
  } else if (kind === 'vara') {
    // Fishing rod: cork grip, reel and a long tapered blank angled slightly upwards; `tip` marks where the line leaves.
    const rod = new THREE.Group(); rod.rotation.x = -0.1; g.add(rod);
    const grip = part('cyl', '#c9a06a', 0.05, 0.34, 0.05, 0, 0, 0.08, rod); grip.rotation.x = Math.PI / 2;
    const butt = part('sph', '#2b2d31', 0.06, 0.06, 0.06, 0, 0, -0.1, rod); butt.material = M('#2b2d31');
    const reel = part('cyl', '#8d99ae', 0.085, 0.07, 0.085, 0, -0.1, 0.2, rod); reel.rotation.z = Math.PI / 2; reel.material = M('#8d99ae', { metalness: 0.5, roughness: 0.35 });
    part('box', '#5c677d', 0.03, 0.08, 0.03, 0, -0.05, 0.2, rod);
    const blank = new THREE.Mesh(fishingRodGeometry, M('#1f6f5c', { roughness: 0.4 })); blank.castShadow = true;
    blank.scale.set(1, 1.3, 1); blank.rotation.x = Math.PI / 2; blank.position.z = 0.25 + 1.3 / 2; rod.add(blank);
    for (const z of [0.5, 0.85, 1.2, 1.48]) part('cyl', '#d9dde3', 0.018, 0.01, 0.018, 0, 0.03, z, rod);
    const tip = new THREE.Object3D(); tip.position.set(0, 0, 1.55); rod.add(tip); g.userData.tip = tip;
    const line = part('box', '#eef2f5', 0.008, 0.22, 0.008, 0, -0.11, 1.55, rod); line.castShadow = false;
    const bobber = new THREE.Group(); bobber.position.set(0, -0.25, 1.55); rod.add(bobber); g.userData.bobber = bobber;
    part('sph', '#e63946', 0.055, 0.045, 0.055, 0, 0.02, 0, bobber);
    part('sph', '#f8f9fa', 0.055, 0.045, 0.055, 0, -0.02, 0, bobber);
  } else if (kind === 'raquete') {
    // Tennis racket: the oval head lies in the same plane as the handle (strings face sideways), not across it.
    const hoop = new THREE.Mesh(racketHoop, M('#e9eef2', { metalness: 0.35, roughness: 0.45 }));
    hoop.position.set(0, 0, 0.86); hoop.rotation.x = Math.PI / 2; hoop.scale.set(1, 1.2, 1); hoop.castShadow = true; g.add(hoop);
    const shaft = part('cyl', '#516c80', 0.045, 0.52, 0.045, 0, 0, 0.47, g); shaft.rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) { const throat = part('cyl', '#516c80', 0.035, 0.22, 0.035, s * 0.09, 0, 0.6, g); throat.rotation.x = Math.PI / 2; throat.rotation.z = s * 0.5; }
    const grip = part('cyl', '#c94b55', 0.052, 0.3, 0.052, 0, 0, 0.17, g); grip.rotation.x = Math.PI / 2;
    part('cyl', '#2b2d31', 0.058, 0.03, 0.058, 0, 0, 0.03, g).rotation.x = Math.PI / 2;
    for (let i = -2; i <= 2; i++) {
      part('box', '#c9d2d9', 0.012, 0.012, 0.76, i * 0.1, 0, 0.86, g).castShadow = false;
      part('box', '#c9d2d9', 0.58, 0.012, 0.012, 0, 0, 0.86 + i * 0.13, g).castShadow = false;
    }
    shaft.material = M('#516c80'); grip.material = M('#c94b55');
  } else if (kind === 'frango') {
    // Drumstick: the bone (with its two knobs at the end) is what the hand grips; the meat sticks out past it.
    const bone = part('cyl', '#fff1df', 0.05, 0.46, 0.05, 0, 0, 0.17, g); bone.rotation.x = Math.PI / 2;
    for (const x of [-0.07, 0.07]) part('sph', '#fff1df', 0.08, 0.08, 0.08, x, 0, -0.07, g);
    const meat = part('sph', '#ee9eaa', 0.16, 0.17, 0.3, 0, 0.01, 0.58, g); meat.rotation.x = -0.25;
    part('sph', '#e8899a', 0.12, 0.13, 0.15, 0, 0.035, 0.72, g);
    part('cyl', '#f7c6cf', 0.085, 0.05, 0.085, 0, 0, 0.3, g).rotation.x = Math.PI / 2;
    meat.material = M('#ee9eaa'); bone.material = M('#fff1df');
  } else if (kind === 'flor') {
    // Fire flower: green stem with two leaves and a blazing bloom at the tip; `bloom` is where fireballs leave.
    const stem = part('cyl', '#2f9e44', 0.035, 0.62, 0.035, 0, 0, 0.3, g); stem.rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) { const leaf = part('sph', '#40c057', 0.13, 0.03, 0.07, s * 0.1, 0, 0.26, g); leaf.rotation.y = s * 0.6; }
    const bloom = new THREE.Group(); bloom.position.set(0, 0.04, 0.66); bloom.rotation.x = -0.35; g.add(bloom); g.userData.tip = bloom;
    for (let i = 0; i < 7; i++) {
      const a = i * TAU / 7, petal = part('sph', i % 2 ? '#ff6b1a' : '#ff3b1f', 0.085, 0.12, 0.04, Math.sin(a) * 0.12, Math.cos(a) * 0.12, 0, bloom);
      petal.rotation.z = -a; petal.material = M(i % 2 ? '#ff6b1a' : '#ff3b1f', { emissive: '#ff4500', emissiveIntensity: 0.45 });
    }
    part('cyl', '#ffd43b', 0.1, 0.045, 0.1, 0, 0, 0.012, bloom).rotation.x = Math.PI / 2;
    const core = part('sph', '#fff3bf', 0.065, 0.065, 0.04, 0, 0, 0.035, bloom); core.material = M('#fff3bf', { emissive: '#ffd43b', emissiveIntensity: 0.9 });
  } else if (kind === 'placa') {
    // Circuit board: green PCB with copper traces, chips, capacitors and the gold edge connector.
    const board = part('box', '#1f7a3a', 0.46, 0.028, 0.34, 0, 0, 0.3, g); board.material = M('#1f7a3a', { roughness: 0.55, emissive: '#0b3d1c', emissiveIntensity: 0.35 });
    const gold = M('#e0b84a', { metalness: 0.7, roughness: 0.3, emissive: '#5c4400', emissiveIntensity: 0.25 });
    for (const [x, z, w, d] of [[-0.12, 0.3, 0.012, 0.28], [0.02, 0.3, 0.012, 0.28], [0.1, 0.22, 0.2, 0.012], [-0.04, 0.4, 0.18, 0.012], [0.16, 0.36, 0.012, 0.14]]) part('box', gold, w, 0.006, d, x, 0.017, z, g);
    for (let i = 0; i < 8; i++) part('box', gold, 0.03, 0.006, 0.035, -0.19 + i * 0.054, 0.017, 0.145, g);
    part('box', '#1b1d21', 0.14, 0.03, 0.12, -0.06, 0.03, 0.33, g);
    part('box', '#1b1d21', 0.08, 0.025, 0.08, 0.12, 0.028, 0.4, g);
    for (const [x, z] of [[0.15, 0.25], [-0.17, 0.42]]) part('cyl', '#4dabf7', 0.025, 0.06, 0.025, x, 0.045, z, g);
    const led = part('sph', '#ff3b30', 0.02, 0.02, 0.02, 0.18, 0.025, 0.44, g); led.material = M('#ff3b30', { emissive: '#ff3b30', emissiveIntensity: 1 });
    g.userData.spinFlat = true;
  } else if (kind === 'whisky') {
    // Square whiskey bottle turned molotov: dark glass, black label, a rag stuffed in the neck and a small flame.
    const bottle = new THREE.Group(); bottle.position.set(0, 0.14, 0.14); g.add(bottle);
    part('box', M('#7a3d12', { transparent: true, opacity: 0.9, roughness: 0.15, metalness: 0.1 }), 0.2, 0.3, 0.2, 0, 0, 0, bottle);
    part('box', '#4a2208', 0.17, 0.2, 0.17, 0, -0.03, 0, bottle);
    part('cyl', M('#7a3d12', { transparent: true, opacity: 0.9, roughness: 0.15 }), 0.06, 0.09, 0.14, 0, 0.19, 0, bottle);
    part('cyl', M('#7a3d12', { transparent: true, opacity: 0.9, roughness: 0.15 }), 0.045, 0.14, 0.045, 0, 0.3, 0, bottle);
    for (const z of [0.102, -0.102]) {
      const label = new THREE.Mesh(whiskyLabelGeometry, whiskyLabelMaterial); label.position.set(0, -0.01, z); if (z < 0) label.rotation.y = Math.PI; bottle.add(label);
    }
    part('box', '#f1f3f5', 0.205, 0.035, 0.205, 0, 0.13, 0, bottle);
    const rag = part('cone', '#efe3c8', 0.05, 0.16, 0.05, 0.01, 0.43, 0, bottle); rag.rotation.z = 0.25;
    const flame = new THREE.Group(); flame.position.set(0.03, 0.53, 0); bottle.add(flame); g.userData.flame = flame;
    part('cone', M('#ff8c1a', { emissive: '#ff6a00', emissiveIntensity: 1, transparent: true, opacity: 0.9 }), 0.045, 0.13, 0.045, 0, 0.02, 0, flame).castShadow = false;
    part('cone', M('#ffe066', { emissive: '#ffd43b', emissiveIntensity: 1 }), 0.022, 0.07, 0.022, 0, 0, 0, flame).castShadow = false;
    g.userData.whisky = true;
  }
  g.userData.wk = kind;
  return g;
}
// How each weapon sits in the fist. The hand frame: the origin is the fist, -y runs along the forearm (where the
// arm points), +z is the character's front when the arm hangs and +x is towards the body (for the right hand).
// `rot` turns the mesh (built along +z or standing on +y) and `anchor` is the point of the mesh that the fist grips.
// `tilt` leans a handle away from the forearm, so a racket hangs forward at rest and points ahead when the arm is raised.
const grip = (tilt, anchor, extra = {}) => ({ rot: [Math.PI / 2 - tilt, 0, 0], anchor, ...extra });
const WEAPON_GRIP = {
  pet: grip(0.45, [0, 0, 0.2]),
  controle: { rot: [Math.PI / 2, 0, 0], anchor: [-0.17, -0.03, -0.01] },
  lata: { rot: [0.7, 0, 0], anchor: [0, 0.16, 0.16] },
  vara: grip(0.6, [0, 0, 0.1]),
  raquete: grip(0.7, [0, 0, 0.2]),
  frango: grip(0.6, [0, 0, 0.12]),
  flor: grip(0.5, [0, 0, 0.14]),
  placa: { rot: [Math.PI / 2, 0, 0], anchor: [0, 0, 0.14] },
  whisky: { rot: [0.7, 0, 0], anchor: [0, 0.1, 0.14] },
};
// How the arm rests with each weapon: long handles are carried a bit raised so they don't drag on the ground.
const WEAPON_CARRY = { vara: { lift: 0.9, swing: 0.4 }, raquete: { lift: 0.55, swing: 0.5 }, flor: { lift: 0.45, swing: 0.5 }, frango: { lift: 0.35, swing: 0.6 }, placa: { lift: 0.3, swing: 0.6 }, pet: { lift: 0.3, swing: 0.6 } };
function carryArmX(weapon, phase, amt) { const c = WEAPON_CARRY[weapon] || { lift: 0.2, swing: 0.7 }; return -Math.sin(phase) * c.swing * amt - c.lift; }
// Seats a weapon mesh in the fist (position and rotation from WEAPON_GRIP; the mirrored twin keeps its flip).
function holdWeapon(m) {
  const g = WEAPON_GRIP[m.userData.wk], flip = m.scale.x < 0 ? -1 : 1;
  if (!g) { m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); return m; }
  m.rotation.set(g.rot[0], g.rot[1] * flip, g.rot[2] * flip);
  m.position.set(g.anchor[0] * flip, g.anchor[1], g.anchor[2]).negate().applyEuler(m.rotation);
  return m;
}
// Puts a weapon in a rig's right hand. A paired weapon (boxing gloves) gets its mirrored twin on the left hand.
function equipWeapon(rig, kind) {
  const m = holdWeapon(weaponMesh(kind)); rig.hand.add(m);
  if (m.userData.pair && rig.hand2) { const twin = weaponMesh(kind); twin.scale.x = -1; holdWeapon(twin); rig.hand2.add(twin); m.userData.twin = twin; }
  return m;
}
function unequipWeapon(m) { if (!m) return; m.parent?.remove(m); const twin = m.userData.twin; if (twin) twin.parent?.remove(twin); }
function weaponVisible(m, on) { if (!m) return; m.visible = on; if (m.userData.twin) m.userData.twin.visible = on; }
// The pair side by side, for stands and loot on the ground.
function weaponShowMesh(kind) {
  const m = weaponMesh(kind); if (!m.userData.pair) return m;
  const g = new THREE.Group(); m.position.x = -0.17; g.add(m);
  const twin = weaponMesh(kind); twin.scale.x = -1; twin.position.x = 0.17; g.add(twin);
  return g;
}
// Which arm throws the blow: boxing gloves alternate hands, every other weapon stays in the right hand.
function swingArm(rig, weapon, side) { return (weapon === 'luvas' || weapon === 'nada') && side < 0 && rig.arms[1] ? rig.arms[1] : rig.arms[0]; }
// Eases the left arm's yaw back after a left-handed punch (the walk animations only drive the arms' pitch).
function settleOffArm(rig, dt) { const a = rig.arms[1]; if (a && a.rotation.y) a.rotation.y = Math.abs(a.rotation.y) < 0.02 ? 0 : damp(a.rotation.y, 0, 20, dt); }
// Black whiskey label (generic: no real brand) shared by every bottle.
const whiskyLabelGeometry = new THREE.PlaneGeometry(0.17, 0.17); whiskyLabelGeometry.userData.shared = true;
const whiskyLabelMaterial = new THREE.MeshStandardMaterial({ roughness: 0.6, map: canvasTexture(128, 128, (ctx) => {
  ctx.fillStyle = '#111'; ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#f1f3f5'; ctx.lineWidth = 4; roundedRect(ctx, 8, 8, 112, 112, 10); ctx.stroke();
  ctx.lineWidth = 1.5; roundedRect(ctx, 15, 15, 98, 98, 7); ctx.stroke();
  ctx.fillStyle = '#f1f3f5'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 13px Georgia, serif'; ctx.fillText('OLD', 64, 34);
  ctx.font = '900 21px Georgia, serif'; ctx.fillText('Nº 10', 64, 56);
  ctx.font = 'italic 700 15px Georgia, serif'; ctx.fillText('Whisky', 64, 80);
  ctx.font = '700 8px Arial, sans-serif'; ctx.fillText('DA PRAÇA · 40%', 64, 100);
}) });
whiskyLabelMaterial.userData.shared = true;
// Luigi's green turtle shell: domed green top split in plates, a cream rim and a pale belly.
function buildShell() {
  const g = new THREE.Group();
  const dome = part('sph', '#2fb344', 1, 0.62, 1, 0, 0.12, 0, g); dome.material = M('#2fb344', { roughness: 0.35, emissive: '#0b5d1e', emissiveIntensity: 0.25 });
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6, plate = part('sph', '#5fd36f', 0.3, 0.12, 0.3, Math.sin(a) * 0.58, 0.48, Math.cos(a) * 0.58, g); plate.rotation.set(Math.cos(a) * 0.7, 0, -Math.sin(a) * 0.7);
  }
  part('sph', '#5fd36f', 0.32, 0.14, 0.32, 0, 0.72, 0, g);
  const rim = new THREE.Mesh(shellRimGeometry, M('#fff4d6', { roughness: 0.5 })); rim.rotation.x = Math.PI / 2; rim.position.y = 0.1; rim.castShadow = true; g.add(rim);
  part('cyl', '#f3e3b5', 0.95, 0.14, 0.95, 0, -0.02, 0, g);
  return g;
}
const shellRimGeometry = new THREE.TorusGeometry(1, 0.16, 6, 24); shellRimGeometry.userData.shared = true;
function buildSedan() {
  const root = new THREE.Group();
  part('box', '#f8f9fa', 2.3, 0.65, 4.1, 0, 0.72, 0, root);
  part('box', '#f8f9fa', 1.8, 0.58, 2.15, 0, 1.2, -0.05, root);
  part('box', '#83b9cc', 1.68, 0.42, 0.88, 0, 1.27, 0.61, root);
  part('box', '#83b9cc', 1.68, 0.42, 0.92, 0, 1.27, -0.67, root);
  for (const x of [-1, 1]) for (const z of [-1.25, 1.25]) {
    const wheel = part('cyl', '#22252a', 0.32, 0.18, 0.32, x * 0.92, 0.42, z, root);
    wheel.rotation.z = Math.PI / 2;
    part('cyl', '#adb5bd', 0.16, 0.19, 0.16, x * 0.92, 0.42, z, root).rotation.z = Math.PI / 2;
  }
  for (const x of [-0.76, 0.76]) {
    part('box', '#ffd166', 0.38, 0.16, 0.04, x, 0.81, 2.08, root);
    part('box', '#e63946', 0.38, 0.16, 0.04, x, 0.81, -2.08, root);
  }
  return root;
}
// Pitch-side VAR monitor on a pole; the screen swaps to the decision texture after the review.
function buildVarTV() {
  const root = new THREE.Group();
  part('cyl', '#2b2f35', 0.42, 0.08, 0.42, 0, 0.04, 0, root);
  part('cyl', '#3a3f46', 0.06, 1.4, 0.06, 0, 0.74, 0, root);
  part('box', '#252a30', 1.85, 1.25, 0.28, 0, 2.05, 0, root);
  part('box', '#ffdb2e', 1.85, 0.16, 0.3, 0, 1.36, 0, root);
  const screen = new THREE.Mesh(varScreenGeometry, varScreenMaterial);
  screen.position.set(0, 2.06, 0.146); root.add(screen);
  root.userData.screen = screen;
  return root;
}
// Referee in Flamengo's red-and-black hooped shirt, with whistle and a hidden red card in the hand.
function buildReferee() {
  const rig = buildKid({ skin: '#a86b3c', shirt: '#d62828', stripe: '#d62828', shorts: '#f8f9fa', socks: '#151719', shoes: '#151719', hair: '#1b1b1b', shortHair: true });
  for (const y of [0.69, 0.79, 0.89, 0.99]) part('cyl', '#151719', 0.308, 0.05, 0.258, 0, y, 0, rig.body);
  for (const s of [-1, 1]) part('cyl', '#151719', 0.135, 0.04, 0.135, s * 0.36, 0.96, 0, rig.body);
  const whistle = part('cyl', '#c9d2d9', 0.035, 0.11, 0.035, 0.03, -0.13, 0.43, rig.head);
  whistle.rotation.x = Math.PI / 2;
  const card = part('box', '#e01e2b', 0.28, 0.38, 0.03, 0, -0.3, 0.05, rig.hand);
  card.visible = false;
  return { ...rig, card, whistle };
}
function buildChairGuitar() {
  const root = new THREE.Group();
  for (const x of [-0.34, 0.34]) {
    part('box', '#744c32', 0.07, 0.72, 0.07, x, 0.38, -0.18, root);
    part('box', '#744c32', 0.07, 0.45, 0.07, x, 0.23, 0.18, root);
  }
  part('box', '#986b45', 0.82, 0.09, 0.7, 0, 0.78, 0, root);
  part('box', '#986b45', 0.82, 0.72, 0.09, 0, 1.18, -0.28, root);
  const guitar = new THREE.Group(); guitar.position.set(0.38, 1.25, 0.35); guitar.rotation.x = -0.3; root.add(guitar);
  part('sph', '#bd7d3c', 0.34, 0.48, 0.15, 0, 0, 0, guitar);
  part('sph', '#e0aa66', 0.21, 0.3, 0.16, 0, 0.14, 0.02, guitar);
  const neck = part('box', '#754c29', 0.12, 0.78, 0.1, 0, 0.62, 0, guitar); neck.rotation.z = -0.25;
  part('cyl', '#5a3a22', 0.13, 0.08, 0.13, -0.1, 1.02, 0, guitar);
  return { root, guitar };
}
function buildSkateboard() {
  const root = new THREE.Group();
  part('box', '#d62828', 0.62, 0.12, 1.55, 0, 0, 0, root);
  for (const z of [-0.48, 0.48]) {
    part('box', '#adb5bd', 0.46, 0.08, 0.12, 0, -0.1, z, root);
    for (const x of [-0.24, 0.24]) part('cyl', '#292d32', 0.13, 0.1, 0.13, x, -0.2, z, root).rotation.z = Math.PI / 2;
  }
  return root;
}
function buildLifebuoy() {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.2, 8, 18), M('#f8f9fa'));
  for (let i = 0; i < 4; i++) {
    const patch = part('box', '#e63946', 0.25, 0.36, 0.18, Math.cos(i * Math.PI / 2) * 0.7, 0, Math.sin(i * Math.PI / 2) * 0.7, ring);
    patch.rotation.y = -i * Math.PI / 2;
  }
  return ring;
}
// Ber's raw pizza dough: a thin disc with a puffy rim and a dusting of flour.
const pizzaDoughGeometry = new THREE.CylinderGeometry(1, 0.94, 0.07, 26);
const pizzaRimGeometry = new THREE.TorusGeometry(0.96, 0.13, 6, 26);
pizzaDoughGeometry.userData.shared = true; pizzaRimGeometry.userData.shared = true;
function buildPizzaDough() {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(pizzaDoughGeometry, M('#f4e2bd', { roughness: 0.95 })); disc.castShadow = true; g.add(disc);
  const rim = new THREE.Mesh(pizzaRimGeometry, M('#d49a50', { roughness: 0.9 })); rim.rotation.x = Math.PI / 2; rim.position.y = 0.02; rim.castShadow = true; g.add(rim);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = 0.18 + (i % 4) * 0.18;
    part('sph', '#fffaf0', 0.09, 0.012, 0.07, Math.cos(a) * r, 0.04, Math.sin(a) * r, g).castShadow = false;
  }
  return g;
}
function trompoMesh() {
  const g = new THREE.Group();
  const body = part('cone', '#e9c46a', 0.3, 0.5, 0.3, 0, 0, 0, g); body.rotation.x = Math.PI;
  part('cyl', '#d62828', 0.31, 0.07, 0.31, 0, 0.17, 0, g);
  part('cyl', '#1d3fbb', 0.27, 0.05, 0.27, 0, 0.08, 0, g);
  part('cyl', '#aaa', 0.03, 0.15, 0.03, 0, -0.3, 0, g);
  part('sph', '#6b4226', 0.09, 0.08, 0.09, 0, 0.28, 0, g);
  g.userData.tk = true;
  return g;
}

// ================= FX =================
const PMAX = 700;
const pMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), PMAX);
pMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); pMesh.frustumCulled = false; scene.add(pMesh);
const parts = [];
{ const c = new THREE.Color(1, 1, 1); const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < PMAX; i++) { parts.push({ life: 0 }); pMesh.setColorAt(i, c); pMesh.setMatrixAt(i, z); } }
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _col = new THREE.Color();
let pIdx = 0;
function particle(x, y, z, vx, vy, vz, color, size, life, grav = -14, drag = 2) {
  pIdx = (pIdx + 1) % PMAX; const p = parts[pIdx];
  p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.size = size; p.life = life; p.max = life; p.grav = grav; p.drag = drag;
  p.rx = Math.random() * 6; p.spin = rand(-8, 8); p.layer = currentFxLayer();
  _col.set(color); pMesh.setColorAt(pIdx, _col); pMesh.instanceColor.needsUpdate = true;
}
function burst(x, y, z, color, n = 10, spd = 5, size = 0.18, life = 0.5, grav = -14, up = 3) {
  if (netFx('burst', arguments)) return;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, s = spd * rand(0.3, 1);
    particle(x, y, z, Math.sin(a) * s, rand(0.3, 1) * up, Math.cos(a) * s, Array.isArray(color) ? pick(color) : color, size * rand(0.6, 1.25), life * rand(0.6, 1.2), grav);
  }
}
function updateParticles(dt) {
  for (let i = 0; i < PMAX; i++) {
    const p = parts[i];
    if (p.life <= 0) { if (p.max) { p.max = 0; _m4.makeScale(0, 0, 0); pMesh.setMatrixAt(i, _m4); } continue; }
    p.life -= dt; p.vy += p.grav * dt; const k = Math.exp(-p.drag * dt); p.vx *= k; p.vz *= k;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.y < 0.05) { p.y = 0.05; p.vy *= -0.3; p.vx *= 0.7; p.vz *= 0.7; }
    p.rx += p.spin * dt;
    const s = p.size * Math.min(1, Math.max(0, p.life / p.max) * 1.5);
    _e.set(p.rx, p.rx * 0.7, 0); _q.setFromEuler(_e); _s.set(s, s, s); _p.set(p.x, p.y + layerOffset(p.layer), p.z);
    _m4.compose(_p, _q, _s); pMesh.setMatrixAt(i, _m4);
  }
  pMesh.instanceMatrix.needsUpdate = true;
}

const fxObjs = [];
const circGeo = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2); circGeo.userData.shared = true;
const ringGeo = new THREE.RingGeometry(0.88, 1, 48).rotateX(-Math.PI / 2); ringGeo.userData.shared = true;
function addFx(mesh, dur, update, onEnd) { fxRoot.add(mesh); const o = { mesh, t: 0, dur, update, onEnd, layer: currentFxLayer(), baseY: mesh.position.y }; fxObjs.push(o); return o; }
function basicMat(color, opacity) { return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }); }
function teleCircle(x, z, r, dur, color = '#ff3b30') {
  if (netFx('teleCircle', arguments)) return null;
  const g = new THREE.Group(); g.position.set(x, 0.05, z);
  const m1 = basicMat(color, 0.16), m2 = basicMat(color, 0.45);
  const outer = new THREE.Mesh(circGeo, m1); outer.scale.setScalar(r);
  const inner = new THREE.Mesh(circGeo, m2); inner.scale.setScalar(0.01); inner.position.y = 0.01;
  const edge = new THREE.Mesh(ringGeo, m2); edge.scale.setScalar(r);
  g.add(outer, inner, edge);
  return addFx(g, dur, (o) => { inner.scale.setScalar(Math.max(0.01, r * Math.min(1, o.t / o.dur))); });
}
function teleRect(x, z, ang, len, wid, dur, color = '#ff3b30') {
  if (netFx('teleRect', arguments)) return null;
  const g = new THREE.Group(); g.position.set(x, 0.05, z); g.rotation.y = ang;
  const geo = new THREE.PlaneGeometry(wid, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
  const m1 = basicMat(color, 0.16), m2 = basicMat(color, 0.4);
  const outer = new THREE.Mesh(geo, m1); outer.scale.z = len;
  const inner = new THREE.Mesh(geo, m2); inner.scale.z = 0.01; inner.position.y = 0.01;
  g.add(outer, inner);
  return addFx(g, dur, (o) => { inner.scale.z = Math.max(0.01, len * Math.min(1, o.t / o.dur)); }, () => geo.dispose());
}
function shockRing(x, z, maxR, dur, color = '#ffffff') {
  if (netFx('shockRing', arguments)) return null;
  const m = basicMat(color, 0.8); const mesh = new THREE.Mesh(ringGeo, m); mesh.position.set(x, 0.08, z);
  return addFx(mesh, dur, (o) => { const k = o.t / o.dur; mesh.scale.setScalar(0.2 + maxR * k); m.opacity = 0.8 * (1 - k); });
}
function swingArc(x, z, face, range, arc, color = '#ffffff', dur = 0.18) {
  if (netFx('swingArc', arguments)) return null;
  const geo = new THREE.RingGeometry(range * 0.35, range, 28, 1, -Math.PI / 2 - arc / 2, arc).rotateX(-Math.PI / 2);
  const m = basicMat(color, 0.7); m.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, 0.45, z); mesh.rotation.y = face;
  return addFx(mesh, dur, (o) => { const k = o.t / o.dur; m.opacity = 0.7 * (1 - k); mesh.scale.setScalar(0.9 + k * 0.15); }, () => geo.dispose());
}
function updateFx(dt) {
  for (let i = fxObjs.length - 1; i >= 0; i--) {
    const o = fxObjs[i]; o.t += dt;
    if (o.update) o.update(o, dt);
    if (pool.active) o.mesh.position.y = o.baseY + layerOffset(o.layer);
    if (o.t >= o.dur) {
      fxRoot.remove(o.mesh);
      o.mesh.traverse((m) => { if (m.material) m.material.dispose(); });
      if (o.onEnd) o.onEnd();
      fxObjs.splice(i, 1);
    }
  }
}
function clearFx() { for (const o of fxObjs) { fxRoot.remove(o.mesh); o.mesh.traverse((m) => { if (m.material) m.material.dispose(); }); } fxObjs.length = 0; for (const p of parts) p.life = 0; }

// floating text & world labels
const labelsEl = $('labels'); const floaters = []; const worldLabels = [];
function floatText(x, y, z, text, cls = '') {
  if (netFx('floatText', arguments)) return;
  const numeric = /^\d+$/.test(text);
  if (numeric && !settings.damageNumbers && cls !== 'heal') return;
  if (XR.on && XR.floatText) { XR.floatText(x, y, z, text, cls, numeric); return; }
  if (floaters.length > 45) { const f = floaters.shift(); f.el.remove(); }
  const el = document.createElement('div'); el.className = 'ft ' + cls; el.textContent = text; labelsEl.appendChild(el);
  if (numeric && !cls) el.style.fontSize = Math.round(clamp(15 + Math.sqrt(+text) * 1.6, 15, 30)) + 'px';
  floaters.push({ el, x, y, z, t: 0, vx: rand(-0.9, 0.9), vy: numeric ? 3.2 : 1.8, layer: currentFxLayer() });
}
function updateFloaters(dt) {
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i]; f.t += dt; f.vy = Math.max(0.6, f.vy - dt * 6); f.y += dt * f.vy; f.x += f.vx * dt;
    const s = toScreen(f.x, f.y + layerOffset(f.layer), f.z); const sc = f.t < 0.1 ? 0.6 + f.t * 9 : f.t < 0.2 ? 1.5 - (f.t - 0.1) * 5 : 1;
    f.el.style.transform = `translate(${s.x}px,${s.y}px) translate(-50%,-50%) scale(${sc})`;
    f.el.style.opacity = f.t > 0.6 ? Math.max(0, 1 - (f.t - 0.6) / 0.3) : 1;
    if (f.t > 0.9) { f.el.remove(); floaters.splice(i, 1); }
  }
}
// lod (optional): { compact: html shown from afar, near: distance for the full text, hide: distance to hide it }.
function makeLabel(html, x, y, z, lod = null) {
  const el = document.createElement('div'); el.className = 'wl'; el.innerHTML = lod ? lod.compact : html; labelsEl.appendChild(el);
  const l = { el, x, y, z, visible: true, lod, full: html, mode: lod ? 'compact' : 'full' }; worldLabels.push(l); return l;
}
// Picks the label detail level from the hero's distance so far-away signs stay out of the way.
function labelMode(l) {
  if (!l.lod) return 'full';
  const d = Math.hypot(player.pos.x - l.x, player.pos.z - (l.lod.z ?? l.z));
  if (d < l.lod.near) return 'full';
  return l.lod.hide && d > l.lod.hide ? 'hidden' : 'compact';
}
function removeLabel(l) { if (!l) return; l.el.remove(); const i = worldLabels.indexOf(l); if (i >= 0) worldLabels.splice(i, 1); }
const LABEL_ANCHORS = { top: 'translate(-50%,-100%)', left: 'translate(calc(-100% - 46px),-50%)', right: 'translate(46px,-50%)' };
// Expanded (focused) labels are kept fully on screen so their text never runs off a phone's edge.
function clampLabel(l, sx, sy) {
  const r = l.el.getBoundingClientRect(), m = 8, w = r.width, h = r.height, off = 46;
  const left = l.anchor === 'left' ? sx - w - off : l.anchor === 'right' ? sx + off : sx - w / 2;
  const top = l.anchor === 'left' || l.anchor === 'right' ? sy - h / 2 : sy - h;
  return { x: sx + Math.min(0, innerWidth - m - (left + w)) + Math.max(0, m - left), y: sy + Math.min(0, innerHeight - m - (top + h)) + Math.max(0, m - top) };
}
function updateLabels() {
  for (const l of worldLabels) {
    const mode = l.visible ? labelMode(l) : 'hidden';
    if (mode !== l.mode) { l.mode = mode; if (l.lod && mode !== 'hidden') l.el.innerHTML = mode === 'full' ? l.full : l.lod.compact; }
    if (mode === 'hidden') { if (l.el.style.display !== 'none') l.el.style.display = 'none'; continue; }
    if (l.el.style.display) l.el.style.display = '';
    let s = toScreen(l.x, l.y + layerOffset(l.layer ?? 'surface'), l.z);
    if (l.clamp) s = clampLabel(l, s.x, s.y);
    const transform = `translate(${Math.round(s.x)}px,${Math.round(s.y)}px) ${LABEL_ANCHORS[l.anchor] || LABEL_ANCHORS.top}`;
    if (l.transform !== transform) { l.el.style.transform = transform; l.transform = transform; }
  }
}
function clearLabels() { for (const l of worldLabels) l.el.remove(); worldLabels.length = 0; for (const f of floaters) f.el.remove(); floaters.length = 0; }

// Camera feedback: smooth "trauma" shake (squared for a nicer falloff), directional kick and zoom punch.
let shakeAmt = 0, hitstop = 0, camZoom = 0;
const camKickV = new THREE.Vector3();
function addShake(a) { shakeAmt = Math.min(1.2, shakeAmt + a * settings.shake); }
function camKick(dx, dz, amt) { const l = Math.hypot(dx, dz) || 1; camKickV.x += dx / l * amt * settings.shake; camKickV.z += dz / l * amt * settings.shake; }
function zoomPunch(a) { camZoom = Math.max(camZoom, a); }
function applyCameraFeedback(dt, t) {
  const tr = shakeAmt * shakeAmt;
  if (tr > 0) {
    camera.position.x += (Math.sin(t * 47.3) + Math.sin(t * 91.7) * 0.5) * tr * 0.45;
    camera.position.y += (Math.sin(t * 53.1 + 1.3) + Math.sin(t * 83.9) * 0.5) * tr * 0.3;
    camera.position.z += Math.sin(t * 61.7 + 2.1) * tr * 0.25;
  }
  shakeAmt = Math.max(0, shakeAmt - dt * 2.2);
  camera.position.x += camKickV.x; camera.position.z += camKickV.z;
  camKickV.multiplyScalar(Math.exp(-dt * 14));
  if (camZoom > 0) { camera.position.lerp(camTarget, camZoom * 0.12); camZoom = Math.max(0, camZoom - dt * 2.5); }
}
// Translucent copies of a rig left behind while dashing.
function ghostTrail(root, color = '#9ad8ff', life = 0.28) {
  const ghost = root.clone(true), mat = basicMat(color, 0.5);
  ghost.traverse((o) => { if (o.isMesh) { o.material = mat; o.castShadow = false; } if (o.isSprite) o.visible = false; });
  ghost.position.copy(root.position); ghost.quaternion.copy(root.quaternion); ghost.scale.copy(root.scale);
  return addFx(ghost, life, (o) => { mat.opacity = 0.5 * (1 - o.t / o.dur); });
}
