// ================= Fase 2 · Pool Party do Japa =================
// The pool has two layers: the water surface and the pool floor. The player, enemies, projectiles, particles
// and telegraphs each live on one of them and only meet things on the same layer. Instead of moving the camera
// when the player dives, the whole world slides (`layerOffset`), so every layer keeps its own local heights and
// all the existing weapon effects keep working on whichever layer the player is on.
const pool = { active: false, view: 0, diveCd: 0, drownTick: 0, breathT: 0, overlay: -1, waterMat: null, ripple: null, vents: [], airBubbles: [] };
let fxLayer = null;
const POOL_TYPES = ['pool', 'poolMid', 'poolRest', 'poolBoss'];
const DRY_SKY = '#f1c88f', POOL_SKY = '#bfe7f2';
function isPoolRoom(type) { return POOL_TYPES.includes(type); }
// On a screen the camera dives with the hero (the layers slide up); the Quest diorama is seen from the side,
// so there the layers stay where they physically are: surface at the water line, floor at the bottom.
function poolRenderView() { return XR.on ? 0 : pool.view; }
function layerOffset(layer) { return pool.active ? layerRenderOffset(poolRenderView(), layer) : 0; }
function onLayer(thing, layer = player.layer) { return !pool.active || layersMeet(thing.layer, layer); }
function currentFxLayer() { return fxLayer ?? player.layer ?? null; }
function withLayer(layer, fn) { const prev = fxLayer; fxLayer = layer ?? null; try { return fn(); } finally { fxLayer = prev; } }
function approach(v, target, step) { return v < target ? Math.min(target, v + step) : Math.max(target, v - step); }
// Root height of an enemy: its layer (blended while it changes layer) plus how deep it floats at the surface.
function enemyLayerY(e) {
  if (!pool.active || !e.layer) return 0;
  return (poolRenderView() - e.layerView) * POOL_DEPTH + (e.swimY ?? e.def.swimY ?? 0) * (1 - e.layerView);
}
function setPoolMode(on) {
  pool.active = on; pool.view = 0; pool.diveCd = 0; pool.overlay = -1; pool.waterMat = null; pool.ripple = null;
  pool.vents.length = 0; pool.airBubbles.length = 0; pool.camFocus = null;
  player.layer = on ? 'surface' : null; player.layerView = 0; player.air = 1;
  scene.background.set(on ? POOL_SKY : DRY_SKY); scene.fog.color.set(on ? POOL_SKY : DRY_SKY);
  $('underwater').style.opacity = 0; $('airWrap').classList.toggle('hidden', !on);
  AudioSys.setDepth(0);
}

// ---------- textures ----------
function tilingArcs(ctx, w, h, count, seed, width, alpha) {
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  ctx.strokeStyle = `rgba(255,255,255,${alpha})`; ctx.lineWidth = width; ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const x = rnd() * w, y = rnd() * h, r = 8 + rnd() * 20, a0 = rnd() * TAU, a1 = a0 + 1 + rnd() * 1.8;
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { ctx.beginPath(); ctx.arc(x + ox, y + oy, r, a0, a1); ctx.stroke(); }
  }
}
const poolFloorTexture = canvasTexture(512, 384, (ctx, w, h) => {
  ctx.fillStyle = '#93dcee'; ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) { ctx.fillStyle = `rgba(255,255,255,${0.03 + ((x * 7 + y * 13) % 5) * 0.015})`; ctx.fillRect(x + 1, y + 1, 14, 14); }
  ctx.strokeStyle = 'rgba(58,148,190,0.55)'; ctx.lineWidth = 1.2;
  for (let x = 0; x <= w; x += 16) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  for (let y = 0; y <= h; y += 16) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  ctx.fillStyle = '#1d5f8a';
  for (const lane of [-9.6, -3.2, 3.2, 9.6]) { const x = (lane + W) * 16; ctx.fillRect(x - 5, 48, 10, h - 96); ctx.fillRect(x - 20, 48, 40, 8); ctx.fillRect(x - 20, h - 56, 40, 8); }
  const cx = w / 2, cy = h / 2;
  ctx.fillStyle = '#2b4b5c'; ctx.beginPath(); ctx.arc(cx, cy, 24, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#9fb7c4'; ctx.lineWidth = 3;
  for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(cx + i * 8, cy - 20); ctx.lineTo(cx + i * 8, cy + 20); ctx.stroke(); }
});
const poolCausticTexture = canvasTexture(256, 256, (ctx, w, h) => tilingArcs(ctx, w, h, 70, 11, 2.4, 0.85));
const poolWaveTexture = canvasTexture(256, 256, (ctx, w, h) => tilingArcs(ctx, w, h, 34, 29, 1.6, 0.6));
for (const [tex, rx, rz] of [[poolCausticTexture, 5, 4], [poolWaveTexture, 7, 5]]) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(rx, rz); }
const partySignTexture = canvasTexture(1024, 220, (ctx, w, h) => {
  roundedRect(ctx, 6, 6, w - 12, h - 12, 40); ctx.fillStyle = '#00b4d8'; ctx.fill(); ctx.lineWidth = 12; ctx.strokeStyle = '#fff8e7'; ctx.stroke();
  ctx.font = '900 96px Trebuchet MS, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 14; ctx.strokeStyle = '#023e8a'; ctx.strokeText('POOL PARTY DO JAPA', w / 2, h / 2 + 4);
  const grad = ctx.createLinearGradient(0, 40, 0, 180); grad.addColorStop(0, '#ffe066'); grad.addColorStop(1, '#ff70a6');
  ctx.fillStyle = grad; ctx.fillText('POOL PARTY DO JAPA', w / 2, h / 2 + 4);
});
const poolTorusGeo = new THREE.TorusGeometry(1, 0.32, 8, 20); poolTorusGeo.userData.shared = true;
const bagHandleGeo = new THREE.TorusGeometry(0.17, 0.045, 6, 12, Math.PI); bagHandleGeo.userData.shared = true;
const headphoneGeo = new THREE.TorusGeometry(1.28, 0.09, 6, 20, Math.PI); headphoneGeo.userData.shared = true;

// ---------- environment ----------
function poolBasin() {
  const g = world.group, deck = '#efe3cb', coping = '#fbfaf3', top = 0.3, ext = 30;
  for (const s of [-1, 1]) {
    mk(BOX(2 * W + 2 * ext, 0.6, ext), deck, 0, 0, s * (D + 0.4 + ext / 2), g, false);
    mk(BOX(ext, 0.6, 2 * D + 0.8), deck, s * (W + 0.4 + ext / 2), 0, 0, g, false);
    mk(BOX(2 * W + 1.4, 0.16, 0.7), coping, 0, top + 0.02, s * (D + 0.35), g);
    mk(BOX(0.7, 0.16, 2 * D), coping, s * (W + 0.35), top + 0.02, 0, g);
  }
  const wall = '#5cbedd', band = '#1f6f99', h = POOL_DEPTH + top;
  for (const s of [-1, 1]) {
    mk(BOX(2 * W, h, 0.2), wall, 0, top - h / 2, s * (D + 0.1), g, false);
    mk(BOX(0.2, h, 2 * D), wall, s * (W + 0.1), top - h / 2, 0, g, false);
    mk(BOX(2 * W, 0.24, 0.24), band, 0, -0.16, s * (D + 0.08), g, false);
    mk(BOX(0.24, 0.24, 2 * D), band, s * (W + 0.08), -0.16, 0, g, false);
  }
  const flat = () => new THREE.PlaneGeometry(2 * W, 2 * D).rotateX(-Math.PI / 2);
  const floor = mk(flat(), new THREE.MeshStandardMaterial({ map: poolFloorTexture, roughness: 0.85 }), 0, -POOL_DEPTH, 0, g, false); floor.userData.ownMat = true;
  const caustic = new THREE.Mesh(flat(), new THREE.MeshBasicMaterial({ map: poolCausticTexture, transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false }));
  caustic.position.y = -POOL_DEPTH + 0.03; caustic.userData.ownMat = true; g.add(caustic);
  const waterMat = new THREE.MeshStandardMaterial({ color: '#1597cc', transparent: true, opacity: 0.62, roughness: 0.15, metalness: 0.05, depthWrite: false });
  const water = new THREE.Mesh(flat(), waterMat); water.userData.ownMat = true; g.add(water);
  const shine = new THREE.Mesh(flat(), new THREE.MeshBasicMaterial({ map: poolWaveTexture, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false }));
  shine.position.y = 0.012; shine.userData.ownMat = true; g.add(shine);
  pool.waterMat = waterMat;
  const ripple = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false }));
  ripple.userData.ownMat = true; ripple.position.y = 0.03; g.add(ripple); pool.ripple = ripple;
  world.animated.push((t) => { poolCausticTexture.offset.set(t * 0.012, t * 0.008); poolWaveTexture.offset.set(-t * 0.01, t * 0.016); });
}
function lounger(x, z, side) {
  const g = new THREE.Group(); g.position.set(x, 0.3, z); g.rotation.y = side < 0 ? 0.08 : -0.08; world.group.add(g);
  mk(BOX(0.95, 0.12, 2.3), '#f8f9fa', 0, 0.35, 0, g);
  for (const sx of [-0.4, 0.4]) for (const sz of [-0.95, 0.95]) mk(BOX(0.08, 0.35, 0.08), '#dee2e6', sx, 0.17, sz, g);
  mk(BOX(0.85, 0.1, 1.5), pick(['#ff70a6', '#4cc9f0', '#ffd166', '#06d6a0']), 0, 0.46, 0.35, g);
  const back = mk(BOX(0.85, 0.1, 0.9), '#f8f9fa', 0, 0.68, -0.85, g); back.rotation.x = -0.75;
  mk(BOX(0.7, 0.03, 1.2), pick(['#e63946', '#3a86ff', '#ffbe0b']), 0.05, 0.52, 0.4, g, false);
}
function umbrella(x, z, color) {
  const g = new THREE.Group(); g.position.set(x, 0.3, z); world.group.add(g);
  mk(CYL(0.06, 0.06, 3.1, 6), '#f8f9fa', 0, 1.55, 0, g);
  const canopy = mk(CONE(1.7, 0.75, 8), color, 0, 3.2, 0, g); canopy.castShadow = true;
  mk(CONE(1.72, 0.2, 8), '#ffffff', 0, 2.86, 0, g).rotation.x = Math.PI;
}
function balloonCluster(x, z, y = 3.6) {
  const g = new THREE.Group(); g.position.set(x, 0.3, z); world.group.add(g);
  const cols = ['#ff70a6', '#ffd166', '#4cc9f0', '#06d6a0', '#c77dff'];
  const balloons = [];
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26, bx = Math.cos(a) * 0.45, bz = Math.sin(a) * 0.3, by = y + (i % 2) * 0.45;
    balloons.push(mk(SPH(0.36, 10, 8), M(cols[i], { roughness: 0.3 }), bx, by, bz, g));
    const s = mk(CYL(0.008, 0.008, by, 3), '#fff8e7', bx * 0.5, by / 2, bz * 0.5, g, false); s.rotation.z = -bx * 0.12;
  }
  world.animated.push((t) => balloons.forEach((b, i) => { b.position.y = y + (i % 2) * 0.45 + Math.sin(t * 1.7 + i) * 0.08; }));
}
function partyGuest(x, z, look, phase) {
  const rig = buildKid(look); rig.root.position.set(x, 0.3, z); rig.root.rotation.y = 0.15 * Math.sign(-x || 1); world.group.add(rig.root); noShadow(rig.root);
  world.animated.push((t) => {
    const k = t * 6 + phase; rig.body.position.y = Math.abs(Math.sin(k)) * 0.18; rig.body.rotation.y = Math.sin(k * 0.5) * 0.4;
    rig.arms[0].rotation.set(-2.6 + Math.sin(k) * 0.4, 0, -0.3); rig.arms[1].rotation.set(-2.6 - Math.sin(k) * 0.4, 0, 0.3);
  });
}
function poolDeckDecor() {
  const g = world.group;
  for (const s of [-1, 1]) {
    [-8.5, -2.5, 3.5].forEach((z, i) => lounger(s * (W + 3.2), z, s));
    umbrella(s * (W + 5), -5.5, s < 0 ? '#ff70a6' : '#4cc9f0'); umbrella(s * (W + 5), 0.6, '#ffd166');
    balloonCluster(s * 8.6, -D - 2.6); balloonCluster(s * (W + 2.2), D - 1.4, 3.2);
  }
  palm(-W - 7, -D - 3, 5.6); palm(W + 7, -D - 3, 6); palm(-W - 6.5, D + 2, 5.2); palm(W + 6.5, D + 2, 5.4);
  // the party sign and the sound system on the north deck
  for (const s of [-1, 1]) mk(BOX(0.25, 3.6, 0.25), '#f8f9fa', s * 5.4, 2.1, -D - 4.4, g);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(11, 2.36), new THREE.MeshBasicMaterial({ map: partySignTexture, transparent: true }));
  sign.position.set(0, 4.3, -D - 4.3); sign.userData.ownMat = true; g.add(sign);
  for (const s of [-1, 1]) {
    mk(BOX(1.3, 2.4, 1.1), '#16161c', s * 7.2, 1.5, -D - 2.6, g);
    for (const y of [1.0, 2.0]) mk(CYL(0.4, 0.4, 0.08, 14), '#3a3a46', s * 7.2, y, -D - 2.02, g).rotation.x = Math.PI / 2;
  }
  // grill with smoke on the north-east corner
  mk(BOX(1.6, 1, 0.9), '#2b2d31', W + 2.4, 0.8, -D - 2.2, g); mk(BOX(1.5, 0.08, 0.8), '#ff7b00', W + 2.4, 1.33, -D - 2.2, g, false);
  world.animated.push((t, dt) => { if (Math.random() < dt * 10) withLayer('surface', () => particle(W + 2.4 + rand(-0.6, 0.6), 1.5, -D - 2.2 + rand(-0.3, 0.3), rand(-0.2, 0.2), rand(1, 1.8), 0, pick(['#d6d6d6', '#bdbdbd']), 0.22, 1.2, 0.6, 0.6)); });
  partyGuest(-10.5, -D - 2.3, { skin: '#e0ac69', shirt: '#ff70a6', stripe: '#ffd166', shorts: '#3a86ff', hair: '#2b1b10' }, 0);
  partyGuest(3.2, -D - 2.5, { skin: '#8d5524', shirt: '#06d6a0', stripe: '#ffffff', shorts: '#252525', hair: '#1b1b1b', cap: '#ffbe0b' }, 1.3);
  partyGuest(11.2, -D - 2.2, { skin: '#f2d5bf', shirt: '#ffd166', stripe: '#e63946', shorts: '#2a9d8f', hair: '#c6a167' }, 2.4);
  bunting(-4, 6.2); bunting(5.5, 5.8);
}
function poolFloorDecor() {
  const g = world.group, y = -POOL_DEPTH;
  const spots = [[-12, -7], [-6, 8], [5, 7.5], [12.5, 5], [-13, 4], [7.5, -8], [-4, -8.5], [13, -9]];
  spots.forEach(([x, z], i) => {
    const kind = i % 4;
    if (kind === 0) { const ring = new THREE.Mesh(poolTorusGeo, M(pick(['#ff70a6', '#ffd166', '#4cc9f0']))); ring.scale.set(0.55, 0.55, 0.6); ring.rotation.x = Math.PI / 2; ring.position.set(x, y + 0.18, z); g.add(ring); }
    else if (kind === 1) { for (let k = 0; k < 3; k++) mk(CYL(0.07, 0.07, 0.55, 6), ['#e63946', '#ffd166', '#06d6a0'][k], x + k * 0.35, y + 0.28, z + (k % 2) * 0.3, g); }
    else if (kind === 2) { const flip = mk(BOX(0.38, 0.06, 0.85), '#3a86ff', x, y + 0.04, z, g); flip.rotation.y = rand(0, TAU); mk(BOX(0.06, 0.12, 0.3), '#ffd166', x, y + 0.12, z, g); }
    else for (let k = 0; k < 4; k++) mk(CYL(0.14, 0.14, 0.04, 10), M('#ffd166', { metalness: 0.7, roughness: 0.3 }), x + rand(-0.6, 0.6), y + 0.03, z + rand(-0.6, 0.6), g);
  });
  // two vents on the floor keep releasing big air bubbles
  for (const [x, z] of [[-9, 3.5], [9, -3.5]]) {
    mk(CYL(0.8, 0.8, 0.08, 16), '#3d5a6c', x, y + 0.04, z, g, false);
    for (let i = -2; i <= 2; i++) mk(BOX(0.08, 0.1, 1.3), '#adc6d4', x + i * 0.26, y + 0.08, z, g, false);
    pool.vents.push({ x, z, t: rand(0.8, 2) });
  }
}
// Pool exits: a chrome ladder out of the water and a little white gate under a balloon arch.
function buildPoolExit(ex) {
  const grp = new THREE.Group(); grp.position.set(ex.x, 0, -D - 1.15); world.group.add(grp);
  const chrome = M('#e3e9ee', { metalness: 0.8, roughness: 0.25 });
  for (const s of [-1, 1]) {
    mk(CYL(0.06, 0.06, POOL_DEPTH + 1.3, 8), chrome, s * 0.55, -POOL_DEPTH / 2 + 0.6, 1.3, grp);
    mk(BOX(0.35, 2.3, 0.3), '#fbfaf3', s * 1.6, 1.45, 0.25, grp);
  }
  for (const y of [-0.4, -1.3, -2.2, -3.1]) mk(BOX(1.1, 0.06, 0.25), chrome, 0, y, 1.3, grp);
  const cols = ['#ff70a6', '#ffd166', '#4cc9f0', '#06d6a0', '#c77dff'];
  for (let i = 0; i <= 10; i++) { const a = Math.PI * i / 10; mk(SPH(0.3, 8, 6), M(cols[i % 5], { roughness: 0.3 }), Math.cos(a) * 1.75, 2.6 + Math.sin(a) * 1.3, 0.25, grp); }
  const glowMat = new THREE.MeshBasicMaterial({ color: ex.color || '#ffd27a', transparent: true, opacity: 0 });
  const glow = mk(new THREE.PlaneGeometry(2.9, 2.3), glowMat, 0, 1.45, 0.05, grp, false); glow.userData.ownMat = true;
  const floorMat = new THREE.MeshBasicMaterial({ color: ex.color || '#ffd27a', transparent: true, opacity: 0, depthWrite: false });
  const floor = mk(new THREE.CircleGeometry(1.6, 24).rotateX(-Math.PI / 2), floorMat, 0, 0.05, 1.6, grp, false); floor.userData.ownMat = true;
  const leaves = [];
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(s * 1.42, 0.3, 0.25); grp.add(piv);
    mk(BOX(1.4, 0.08, 0.08), '#fbfaf3', -s * 0.7, 1.4, 0, piv); mk(BOX(1.4, 0.08, 0.08), '#fbfaf3', -s * 0.7, 0.2, 0, piv);
    for (let k = 0; k < 5; k++) mk(BOX(0.06, 1.25, 0.06), '#fbfaf3', -s * (0.12 + k * 0.28), 0.8, 0, piv);
    leaves.push(piv);
  }
  ex.obj = { grp, glowMat, floorMat, leaves, open: 0 };
}
function buildPoolRoom(type, exits) {
  clearWorld();
  poolBasin(); poolDeckDecor(); poolFloorDecor();
  pool.leleoDeck = pool.leleoProp = pool.camFocus = null;
  if (type === 'poolBoss') buildLeleoDeck();
  for (const ex of exits) buildPoolExit(ex);
  world.reserved.push({ x: 0, z: D - 2, r: 3.4 });
  for (const ex of exits) world.reserved.push({ x: ex.x, z: -D + 1.2, r: 3 });
}

// ---------- player in the water ----------
function updatePoolPlayer(dt, locked) {
  const p = player;
  pool.diveCd -= dt;
  if ((pressed.KeyF || gamepad.pressed[6] || gamepad.pressed[7]) && !locked && pool.diveCd <= 0 && game.state === 'play') toggleDive();
  p.layerView = approach(p.layerView, p.layer === 'deep' ? 1 : 0, dt / 0.34);
  pool.view = p.layerView; AudioSys.setDepth(p.layerView);
  p.air = stepAir(p.air, p.layer === 'deep', dt);
  if (p.layer === 'deep' && p.air <= 0 && game.state === 'play') {
    pool.drownTick -= dt;
    if (pool.drownTick <= 0) { pool.drownTick = 0.6; hurtPlayer(5, undefined, undefined, undefined, { drown: true }); }
  } else pool.drownTick = 0.35;
  if (p.layer === 'deep' && (pool.breathT -= dt) <= 0) {
    pool.breathT = rand(0.45, 0.85);
    withLayer('deep', () => particle(p.pos.x + Math.sin(p.face) * 0.3, 1.9, p.pos.z + Math.cos(p.face) * 0.3, rand(-0.2, 0.2), 1.6, rand(-0.2, 0.2), '#e0fbff', 0.09, 1.1, 1.2, 0.4));
  }
  if (pool.ripple) {
    pool.ripple.visible = p.layerView < 0.5;
    pool.ripple.position.set(p.pos.x, 0.03, p.pos.z);
    pool.ripple.scale.setScalar(0.85 + Math.sin(game.time * 5) * 0.06 + Math.min(0.5, Math.hypot(p.vel.x, p.vel.z) * 0.06));
  }
  if (pool.waterMat) pool.waterMat.opacity = lerp(0.62, 0.2, pool.view);
  const overlay = Math.round(pool.view * 100) / 100;
  if (overlay !== pool.overlay) { pool.overlay = overlay; $('underwater').style.opacity = overlay; }
}
function toggleDive() {
  const p = player, down = p.layer !== 'deep';
  p.layer = down ? 'deep' : 'surface'; pool.diveCd = 0.45; p.invuln = Math.max(p.invuln, 0.32);
  withLayer('surface', () => burst(p.pos.x, 0.2, p.pos.z, ['#ffffff', '#caf0f8', '#90e0ef'], 16, 4, 0.2, 0.5, -10, 5));
  withLayer('deep', () => burst(p.pos.x, 1.2, p.pos.z, '#e0fbff', 10, 2, 0.12, 0.8, 2, 1));
  AudioSys.sfx(down ? 'dive' : 'surface');
}
// Body sinks to the chest while swimming at the surface and walks (floating a little) on the floor.
function poolSwimY(p) {
  if (!pool.active) return 0;
  const k = p.layerView;
  return -0.82 * (1 - k) + (k < 0.5 ? Math.sin(game.time * 2.6) * 0.06 : 0.05 + Math.sin(game.time * 1.8) * 0.07);
}
function poseSwimmer(p) {
  if (!pool.active) return;
  const t = game.time;
  if (p.layerView < 0.5) {
    p.rig.legs[0].rotation.x = Math.sin(t * 11) * 0.45; p.rig.legs[1].rotation.x = -Math.sin(t * 11) * 0.45;
    p.rig.arms[1].rotation.set(-1.2 - Math.sin(t * 5) * 0.6, 0, 0.2);
    if (p.aimLock <= 0 && p.whipT <= 0 && p.swingT <= 0 && p.spinT <= 0) p.rig.arms[0].rotation.set(-1.2 + Math.sin(t * 5) * 0.6, 0, -0.2);
  } else p.rig.arms[1].rotation.z = 0.35 + Math.sin(t * 2.4) * 0.15;
}

// ---------- air bubbles from the floor vents ----------
const airBubbleMat = M('#e0fbff', { transparent: true, opacity: 0.55, roughness: 0.05, emissive: '#90e0ef', emissiveIntensity: 0.35 });
function updateAirBubbles(dt) {
  for (const v of pool.vents) {
    if (Math.random() < dt * 7) withLayer('deep', () => particle(v.x + rand(-0.4, 0.4), 0.2, v.z + rand(-0.4, 0.4), 0, rand(1.4, 2.4), 0, '#e0fbff', 0.08, 1.3, 1.5, 0.5));
    v.t -= dt;
    if (v.t <= 0) {
      v.t = rand(4.5, 6.5);
      if (pool.airBubbles.filter((b) => b.vent === v).length < 2) {
        const mesh = new THREE.Mesh(SG.sph, airBubbleMat); mesh.scale.setScalar(0.42); world.group.add(mesh);
        pool.airBubbles.push({ vent: v, x: v.x + rand(-0.5, 0.5), z: v.z + rand(-0.5, 0.5), t: 0, mesh });
      }
    }
  }
  for (let i = pool.airBubbles.length - 1; i >= 0; i--) {
    const b = pool.airBubbles[i]; b.t += dt;
    b.x += Math.sin(b.t * 1.3 + b.vent.x) * dt * 0.5; b.z += Math.cos(b.t * 1.1) * dt * 0.3;
    b.mesh.position.set(b.x, -POOL_DEPTH + 1 + Math.sin(b.t * 2) * 0.18, b.z);
    b.mesh.scale.setScalar(0.42 + Math.sin(b.t * 5) * 0.03);
    const grab = player.layer === 'deep' && Math.hypot(player.pos.x - b.x, player.pos.z - b.z) < 1.3;
    if (grab) {
      player.air = Math.min(1, player.air + 0.45); AudioSys.sfx('bubble');
      withLayer('deep', () => { burst(b.x, 1, b.z, '#e0fbff', 12, 3, 0.12, 0.6, 2, 2); floatText(b.x, 1.8, b.z, '+AR', 'heal'); });
    }
    if (grab || b.t > 9) { world.group.remove(b.mesh); pool.airBubbles.splice(i, 1); }
  }
}
function updatePoolRoom(dt) { updateAirBubbles(dt); }

// ================= pool enemies =================
// A white ring around floating enemies marks the waterline.
function waterRing(root, r, y) {
  const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false }));
  ring.scale.setScalar(r); ring.position.y = y; root.add(ring); return ring;
}
function segment(parent, a, b, radius, mat) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz);
  const m = new THREE.Mesh(SG.cyl, mat); m.scale.set(radius, len + radius * 0.6, radius);
  m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len));
  m.castShadow = true; parent.add(m); return m;
}
function buildDuck(scale = 1) {
  const root = new THREE.Group(), body = new THREE.Group(); body.scale.setScalar(scale); root.add(body);
  const yellow = '#ffd23f';
  part('sph', yellow, 0.45, 0.34, 0.55, 0, 0.2, 0, body);
  part('cone', yellow, 0.16, 0.3, 0.14, 0, 0.42, -0.48, body).rotation.x = -0.9;
  const head = new THREE.Group(); head.position.set(0, 0.66, 0.24); body.add(head);
  part('sph', yellow, 0.27, 0.27, 0.27, 0, 0, 0, head);
  part('sph', '#ff8c1a', 0.17, 0.06, 0.17, 0, -0.05, 0.27, head);
  for (const s of [-1, 1]) { part('sph', '#1b1b1b', 0.05, 0.065, 0.04, s * 0.12, 0.07, 0.22, head); part('sph', '#ffffff', 0.018, 0.018, 0.015, s * 0.12 + 0.02, 0.09, 0.25, head); }
  const wings = [];
  for (const s of [-1, 1]) { const piv = new THREE.Group(); piv.position.set(s * 0.4, 0.28, 0); body.add(piv); part('sph', '#f5b700', 0.08, 0.17, 0.3, 0, 0, -0.04, piv); wings.push(piv); }
  waterRing(root, 0.62 * scale, 0.08);
  return { root, body, head, wings };
}
function buildFlamingoFloat() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const pink = M('#ff6fae', { roughness: 0.45 });
  const ring = new THREE.Mesh(poolTorusGeo, pink); ring.scale.set(0.72, 0.9, 0.72); ring.rotation.x = Math.PI / 2; ring.position.y = 0.14; ring.castShadow = true; body.add(ring);
  const pts = [[0, 0.32, 0.62], [0, 0.75, 0.76], [0, 1.15, 0.68], [0, 1.45, 0.5]];
  for (let i = 0; i < pts.length - 1; i++) segment(body, pts[i], pts[i + 1], 0.13, pink);
  const head = new THREE.Group(); head.position.set(0, 1.52, 0.5); body.add(head);
  part('sph', pink, 0.23, 0.2, 0.27, 0, 0, 0, head);
  part('cone', '#fff1f5', 0.09, 0.3, 0.09, 0, -0.08, 0.3, head).rotation.x = 2.1;
  part('cone', '#1b1b1b', 0.06, 0.13, 0.06, 0, -0.21, 0.43, head).rotation.x = 2.1;
  for (const s of [-1, 1]) part('sph', '#1b1b1b', 0.045, 0.05, 0.03, s * 0.18, 0.05, 0.12, head);
  part('cone', '#e04f8f', 0.22, 0.42, 0.12, 0, 0.42, -0.74, body).rotation.x = -1.1;
  waterRing(root, 1.1, 0.1);
  return { root, body, head };
}
function buildDonutKid() {
  const rig = buildKid({ skin: pick(['#c68642', '#e0ac69', '#8d5524']), shirt: pick(['#00b4d8', '#ef476f', '#06d6a0']), stripe: '#ffffff', shorts: '#023e8a', socks: '#f2d5bf', hair: pick(['#2b1b10', '#1b1b1b', '#6b4226']), swimGoggles: Math.random() < 0.5 });
  const donut = new THREE.Mesh(poolTorusGeo, M('#ff8fab', { roughness: 0.45 })); donut.scale.set(0.6, 0.6, 0.75); donut.rotation.x = Math.PI / 2; donut.position.y = 0.62; donut.castShadow = true; rig.body.add(donut);
  for (let i = 0; i < 10; i++) { const a = i * 0.63; const sprinkle = part('box', pick(['#ffd166', '#4cc9f0', '#ffffff', '#06d6a0']), 0.08, 0.03, 0.03, Math.cos(a) * 0.6, 0.86, Math.sin(a) * 0.6, rig.body); sprinkle.rotation.y = a * 2; }
  const gun = new THREE.Group(); rig.hand.add(gun);
  part('box', '#06d6a0', 0.14, 0.18, 0.42, 0, 0, 0.18, gun); part('sph', '#ffbe0b', 0.13, 0.13, 0.13, 0, 0.15, 0.05, gun);
  part('cyl', '#ef476f', 0.04, 0.22, 0.04, 0, 0.02, 0.46, gun).rotation.x = Math.PI / 2;
  waterRing(rig.root, 1.0, 0.62);
  return rig;
}
function buildTiozao() {
  const skin = '#d29a6a';
  const rig = buildKid({ skin, shirt: skin, stripe: skin, shorts: '#ff7b00', socks: skin, shoes: '#2a9d8f', hair: '#3b2a1a', mustache: '#3b2a1a', wide: 1.4, roundEyes: true, shortHair: true });
  part('sph', skin, 0.38, 0.34, 0.32, 0, 0.74, 0.12, rig.body);
  part('sph', '#3b2a1a', 0.12, 0.08, 0.03, 0, 0.98, 0.3, rig.body);
  for (const s of [-1, 1]) part('box', '#1b1b1b', 0.17, 0.08, 0.02, s * 0.14, 0.22, 0.38, rig.head);
  rig.root.scale.setScalar(1.12);
  rig.ring = waterRing(rig.root, 1.15, 0.72);
  return rig;
}
function buildPoolRobot() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  part('box', '#e9ecef', 1.25, 0.5, 1.45, 0, 0.42, 0, body);
  part('sph', '#3a86ff', 0.6, 0.32, 0.68, 0, 0.7, -0.05, body);
  for (const s of [-1, 1]) part('box', '#22252a', 0.26, 0.34, 1.6, s * 0.72, 0.2, 0, body);
  const brush = new THREE.Group(); brush.position.set(0, 0.22, 0.86); body.add(brush);
  part('cyl', '#ffbe0b', 0.18, 1.2, 0.18, 0, 0, 0, brush).rotation.z = Math.PI / 2;
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; part('box', '#e85d04', 1.22, 0.06, 0.06, 0, Math.sin(a) * 0.2, Math.cos(a) * 0.2, brush); }
  for (const s of [-1, 1]) part('sph', '#ff3b30', 0.09, 0.09, 0.05, s * 0.3, 0.55, 0.73, body);
  const hose = [[0, 0.85, -0.55], [0, 1.4, -0.8], [0, 2.1, -0.6], [0, 2.8, -0.85]];
  for (let i = 0; i < hose.length - 1; i++) segment(body, hose[i], hose[i + 1], 0.09, M('#adb5bd'));
  return { root, body, brush };
}
function buildBagJelly() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const bag = M('#f4f7fb', { transparent: true, opacity: 0.72, roughness: 0.3 });
  part('sph', bag, 0.62, 0.55, 0.55, 0, 1.15, 0, body);
  part('box', '#e63946', 0.32, 0.18, 0.02, 0, 1.12, 0.55, body);
  for (const s of [-1, 1]) { const handle = new THREE.Mesh(bagHandleGeo, bag); handle.position.set(s * 0.25, 1.6, 0); handle.castShadow = true; body.add(handle); }
  part('sph', '#90e0ef', 0.2, 0.2, 0.2, 0, 1.12, 0, body);
  const strips = [];
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU, piv = new THREE.Group(); piv.position.set(Math.sin(a) * 0.38, 0.72, Math.cos(a) * 0.32); body.add(piv);
    part('box', bag, 0.1, 0.62, 0.02, 0, -0.31, 0, piv).rotation.y = a; strips.push(piv);
  }
  return { root, body, strips };
}
function buildSnorkelDiver() {
  const rig = buildKid({ skin: pick(['#c68642', '#e0ac69', '#f2d5bf']), shirt: '#0096c7', stripe: '#ffd166', shorts: '#023e8a', pants: '#023e8a', socks: '#023e8a', shoes: '#ffd166', hair: '#2b1b10', swimGoggles: true });
  for (const leg of rig.legs) part('box', '#ffd166', 0.26, 0.04, 0.6, 0, -0.52, 0.32, leg);
  part('cyl', '#adb5bd', 0.12, 0.5, 0.12, 0, 0.88, -0.32, rig.body);
  return rig;
}

function animDuck(e) {
  const b = e.rig.body, flap = e.state === 'peck' ? 1 : 0.2;
  b.rotation.z = Math.sin(e.anim * 3 + e.seed) * 0.12;
  b.position.y = Math.sin(e.anim * 4 + e.seed) * 0.05 + (e.state === 'peck' ? 0.18 : 0);
  b.rotation.x = e.state === 'wind' ? -0.35 : e.state === 'peck' ? 0.4 : 0;
  e.rig.wings[0].rotation.z = -Math.abs(Math.sin(e.anim * 18)) * flap; e.rig.wings[1].rotation.z = Math.abs(Math.sin(e.anim * 18)) * flap;
}
function animFloat(e) {
  const b = e.rig.body;
  b.rotation.z = Math.sin(e.anim * 2.2 + e.seed) * 0.08;
  b.rotation.x = (e.state === 'aim' ? -0.25 : e.state === 'charge' ? 0.15 : 0) + Math.sin(e.anim * 1.7) * 0.05;
  b.position.y = Math.sin(e.anim * 2.6) * 0.05;
  if (e.rig.head) e.rig.head.rotation.x = e.windup ? Math.sin(e.anim * 30) * 0.2 : 0;
}
function animSwimKid(e) {
  const r = e.rig;
  r.legs[0].rotation.x = Math.sin(e.anim * 9) * 0.4; r.legs[1].rotation.x = -Math.sin(e.anim * 9) * 0.4;
  r.arms[0].rotation.set(e.windup || e.state === 'spray' ? -1.55 : -0.7, 0, 0);
  r.arms[1].rotation.set(-0.5 + Math.sin(e.anim * 4) * 0.45, 0, 0.3);
  r.body.position.y = Math.sin(e.anim * 2.4 + e.seed) * 0.05;
}
function animTiozao(e) {
  if (e.state === 'bomba' || e.state === 'bombaWind') {
    const r = e.rig; r.legs[0].rotation.x = r.legs[1].rotation.x = -1.7;
    r.arms[0].rotation.set(-1.9, 0, 0.5); r.arms[1].rotation.set(-1.9, 0, -0.5);
    r.body.rotation.x = e.state === 'bomba' ? -0.5 : 0;
  } else { e.rig.body.rotation.x = 0; if (e.layer === 'surface') animSwimKid(e); else animKidEnemy(e); }
}
function animRobo(e) {
  e.rig.brush.rotation.x += e.state === 'suck' ? 0.6 : 0.2;
  e.rig.body.position.y = e.state === 'suck' ? Math.sin(e.anim * 60) * 0.03 : 0;
}
function animJelly(e) {
  e.rig.strips.forEach((s, i) => { s.rotation.x = Math.sin(e.anim * 4 + i) * 0.35; });
  e.rig.body.scale.set(1 - Math.sin(e.anim * 4) * 0.05, 1 + Math.sin(e.anim * 4) * 0.07, 1 - Math.sin(e.anim * 4) * 0.05);
}
function animDiver(e) {
  animKidEnemy(e);
  e.rig.body.rotation.x = 0.25;
  e.rig.legs[0].rotation.x = Math.sin(e.anim * 8) * 0.5; e.rig.legs[1].rotation.x = -Math.sin(e.anim * 8) * 0.5;
}

function aiWaterGun(e) {
  const tp = toP(e), d = e.data;
  switch (e.state) {
    case 'chase':
      e.face = tp.a; d.side ??= Math.random() < 0.5 ? -1 : 1;
      if (tp.d < 6) chase(e, tp.a + Math.PI, 0.8); else if (tp.d > 10) chase(e, tp.a, 0.8); else chase(e, tp.a + d.side * Math.PI / 2, 0.55);
      if (e.cd <= 0 && onLayer(e) && tp.d < 14) { e.state = 'aim'; e.t = 0.5; d.dir = tp.a; teleRect(e.pos.x, e.pos.z, tp.a, 12, 0.9, 0.5, '#4cc9f0'); }
      break;
    case 'aim': e.vel.set(0, 0, 0); e.windup = true; e.face = d.dir; if (e.t <= 0) { e.state = 'spray'; d.n = 5; e.t = 0; } break;
    case 'spray':
      e.vel.set(0, 0, 0); e.face = d.dir;
      if (e.t <= 0) {
        const a = d.dir + rand(-0.05, 0.05);
        spawnProj({ owner: 'e', x: e.pos.x + Math.sin(a) * 0.7, z: e.pos.z + Math.cos(a) * 0.7, y: 0.45, vx: Math.sin(a) * 15, vz: Math.cos(a) * 15, r: 0.2, dmg: 6, life: 0.9, kind: 'water' });
        AudioSys.sfx('spray'); e.t = 0.08;
        if (--d.n <= 0) { e.state = 'rest'; e.t = 0.6; e.cd = rand(1.6, 2.4); }
      }
      break;
    default: e.vel.multiplyScalar(0.8); if (e.t <= 0) e.state = 'chase';
  }
}
function startBomba(e) {
  const d = e.data;
  d.tx = clamp(player.pos.x + player.vel.x * 0.35, -W + 1.5, W - 1.5); d.tz = clamp(player.pos.z + player.vel.z * 0.35, -D + 1.5, D - 1.5);
  e.state = 'bombaWind'; e.t = 0.75;
  withLayer('surface', () => teleCircle(d.tx, d.tz, 2.8, 1.37, '#90e0ef'));
  floatText(e.pos.x, 2.4, e.pos.z, 'Olha a bomba!', 'info');
}
// Tiozão da Bomba: cannonballs onto the surface, sinks and stomps on the floor, then comes back up for another.
function aiTiozao(e, dt) {
  const tp = toP(e), d = e.data;
  switch (e.state) {
    case 'chase':
      e.face = tp.a;
      if (e.layer === 'surface') { chase(e, tp.a, 0.8); if (e.t <= 0 && e.cd <= 0) startBomba(e); }
      else {
        chase(e, tp.a, 1); d.deepT = (d.deepT || 0) + dt;
        if (onLayer(e) && tp.d < 2.9 && e.cd <= 0) { e.state = 'slamWind'; e.t = 0.6; teleCircle(e.pos.x, e.pos.z, 2.6, 0.6, '#ff8c42'); }
        else if (d.deepT > 5.5) { d.deepT = 0; e.layer = 'surface'; d.layerSpeed = 2; e.state = 'rise'; e.t = 0.7; }
      }
      break;
    case 'bombaWind': e.vel.set(0, 0, 0); e.windup = true; if (e.t <= 0) { e.state = 'bomba'; d.airT = e.t = 0.62; d.sx = e.pos.x; d.sz = e.pos.z; AudioSys.sfx('dash'); } break;
    case 'bomba': {
      const k = 1 - Math.max(0, e.t) / d.airT;
      e.pos.x = lerp(d.sx, d.tx, k); e.pos.z = lerp(d.sz, d.tz, k); e.vel.set(0, 0, 0); e.yOff = Math.sin(k * Math.PI) * 4.2;
      if (e.t <= 0) {
        e.yOff = 0; AudioSys.sfx('splash'); AudioSys.sfx('boom'); addShake(0.5);
        burst(e.pos.x, 0.3, e.pos.z, ['#ffffff', '#90e0ef', '#4cc9f0'], 30, 7, 0.28, 0.7, -9, 7);
        hurtNear(e.pos.x, e.pos.z, 2.8, 17, e.pos.x, e.pos.z, 'surface');
        hazardRing(e.pos.x, e.pos.z, 6.5, 9, 9, '#caf0f8', 'surface');
        floatText(e.pos.x, 2.2, e.pos.z, 'BOMBA!', 'info');
        e.layer = 'deep'; d.layerSpeed = 1.6; d.deepT = 0; e.state = 'sink'; e.t = 0.8;
      }
      break;
    }
    case 'sink': e.vel.multiplyScalar(0.8); if (e.t <= 0) { e.state = 'chase'; e.cd = rand(0.6, 1.2); } break;
    case 'slamWind': e.vel.set(0, 0, 0); e.windup = true;
      if (e.t <= 0) {
        shockRing(e.pos.x, e.pos.z, 2.6, 0.3, '#ff8c42'); AudioSys.sfx('boom'); addShake(0.25);
        hurtNear(e.pos.x, e.pos.z, 2.6, 15, e.pos.x, e.pos.z, e.layer);
        e.state = 'rest'; e.t = 0.8; e.cd = 2.2;
      }
      break;
    case 'rise': e.vel.multiplyScalar(0.85); if (e.t <= 0) { e.state = 'chase'; e.t = rand(1.2, 2); e.cd = 0; } break;
    default: e.vel.multiplyScalar(0.8); if (e.t <= 0) e.state = 'chase';
  }
  if (e.rig.ring) e.rig.ring.visible = e.layer === 'surface' && e.state !== 'bomba';
}
// Pool cleaner robot: crawls on the floor and vacuums the player towards its brush.
function aiRobo(e, dt) {
  const tp = toP(e), d = e.data;
  switch (e.state) {
    case 'chase': chase(e, tp.a); e.face = tp.a;
      if (onLayer(e) && tp.d < 8 && e.cd <= 0) { e.state = 'suckWind'; e.t = 0.8; d.dir = tp.a; teleRect(e.pos.x, e.pos.z, d.dir, 8.5, 3.4, 0.8, '#90e0ef'); AudioSys.sfx('engine'); }
      break;
    case 'suckWind': e.vel.set(0, 0, 0); e.windup = true; e.face = d.dir; if (e.t <= 0) { e.state = 'suck'; e.t = 1.5; e.hitDone = false; } break;
    case 'suck': {
      e.vel.set(0, 0, 0); e.face = d.dir;
      const dx = player.pos.x - e.pos.x, dz = player.pos.z - e.pos.z;
      const fwd = dx * Math.sin(d.dir) + dz * Math.cos(d.dir), side = Math.abs(dx * Math.cos(d.dir) - dz * Math.sin(d.dir));
      if (onLayer(e) && fwd > -0.5 && fwd < 9 && side < 1.9 && player.dashT <= 0) {
        const l = Math.hypot(dx, dz) || 1; player.pos.x -= dx / l * 6.5 * dt; player.pos.z -= dz / l * 6.5 * dt;
      }
      touchHurt(e, 13);
      if (Math.random() < 0.8) { const a = d.dir + rand(-0.25, 0.25), r = rand(2, 8); particle(e.pos.x + Math.sin(a) * r, rand(0.3, 1.2), e.pos.z + Math.cos(a) * r, -Math.sin(a) * 9, 0, -Math.cos(a) * 9, '#e0fbff', 0.09, 0.4, 0, 0); }
      if (e.t <= 0) { e.state = 'rest'; e.t = 0.9; e.cd = rand(2.4, 3.2); }
      break;
    }
    default: e.vel.multiplyScalar(0.8); if (e.t <= 0) e.state = 'chase';
  }
}
// Plastic-bag jellyfish: drifts after the player, stings on touch and pulses an electric ring.
function aiJelly(e, dt) {
  const tp = toP(e), d = e.data;
  e.yOff = 0.35 + Math.sin(e.anim * 2.2 + e.seed) * 0.25;
  d.touchCd = (d.touchCd || 0) - dt;
  if (onLayer(e) && d.touchCd <= 0 && tp.d < e.r + player.r + 0.1 && hurtPlayer(8, e.pos.x, e.pos.z, e.layer)) d.touchCd = 1;
  switch (e.state) {
    case 'chase': chase(e, tp.a + Math.sin(e.anim * 0.8 + e.seed) * 0.6); e.face = tp.a;
      if (onLayer(e) && tp.d < 4.2 && e.cd <= 0) { e.state = 'pulseWind'; e.t = 0.65; teleCircle(e.pos.x, e.pos.z, 3.4, 0.65, '#90e0ef'); }
      break;
    case 'pulseWind': e.vel.multiplyScalar(0.8); e.windup = true;
      if (e.t <= 0) {
        AudioSys.sfx('zap'); shockRing(e.pos.x, e.pos.z, 3.4, 0.25, '#caf0f8');
        hurtNear(e.pos.x, e.pos.z, 3.4, 11, e.pos.x, e.pos.z, e.layer);
        e.state = 'rest'; e.t = 0.7; e.cd = rand(2.4, 3.2);
      }
      break;
    default: e.vel.multiplyScalar(0.85); if (e.t <= 0) e.state = 'chase';
  }
}
// Snorkel diver: circles the player on the floor and throws dive rings.
function aiDiver(e) {
  const tp = toP(e), d = e.data;
  e.yOff = 0.3 + Math.sin(e.anim * 2.4 + e.seed) * 0.15;
  switch (e.state) {
    case 'chase':
      e.face = tp.a; d.side ??= Math.random() < 0.5 ? -1 : 1; if (Math.random() < 0.004) d.side *= -1;
      if (tp.d > 8) chase(e, tp.a, 0.95); else if (tp.d < 5) chase(e, tp.a + Math.PI, 0.8); else chase(e, tp.a + d.side * Math.PI / 2, 0.9);
      if (onLayer(e) && e.cd <= 0 && tp.d < 12) { e.state = 'throwWind'; e.t = 0.45; }
      break;
    case 'throwWind': e.vel.multiplyScalar(0.7); e.windup = true; e.face = tp.a;
      if (e.t <= 0) {
        for (let k = -1; k <= 1; k++) { const a = tp.a + k * 0.22; spawnProj({ owner: 'e', x: e.pos.x + Math.sin(a) * 0.6, z: e.pos.z + Math.cos(a) * 0.6, y: 0.9, vx: Math.sin(a) * 10.5, vz: Math.cos(a) * 10.5, r: 0.22, dmg: 8, life: 1.8, kind: 'divering' }); }
        AudioSys.sfx('shoot'); e.state = 'rest'; e.t = 0.5; e.cd = rand(1.8, 2.6);
      }
      break;
    default: e.vel.multiplyScalar(0.85); if (e.t <= 0) e.state = 'chase';
  }
}

// ================= mid-boss: DJ Polvo =================
// The party DJ plays on a floating booth at the surface while his tentacles reach the pool floor, so he can be
// hit from both layers. His bass drops sweep the surface (dive to dodge) and his tentacles slam the floor.
function buildDjPolvo() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const purple = M('#8e44ad', { roughness: 0.6 }), light = '#b07cc6';
  const booth = new THREE.Group(); booth.position.set(0, 0, 1.9); root.add(booth);
  part('box', '#1d1b2f', 4.6, 0.7, 1.8, 0, 0.15, 0, booth);
  part('box', '#ff4fd8', 4.62, 0.08, 0.05, 0, 0.42, 0.91, booth); part('box', '#4cc9f0', 4.62, 0.08, 0.05, 0, 0.3, 0.91, booth);
  const discs = [];
  for (const s of [-1, 1]) {
    part('cyl', '#111111', 0.55, 0.06, 0.55, s * 1.15, 0.53, 0, booth);
    const disc = new THREE.Group(); disc.position.set(s * 1.15, 0.57, 0); booth.add(disc); discs.push(disc);
    part('cyl', s < 0 ? '#ffd166' : '#ef476f', 0.18, 0.03, 0.18, 0, 0, 0, disc); part('box', '#f8f9fa', 0.05, 0.03, 0.4, 0.2, 0.01, 0, disc);
    const tower = new THREE.Group(); tower.position.set(s * 3.05, 0, 1.6); root.add(tower);
    part('box', '#141414', 0.95, 1.6, 0.85, 0, 0.8, 0, tower);
    for (const y of [0.5, 1.15]) part('cyl', '#444444', 0.3, 0.06, 0.3, 0, y, 0.44, tower).rotation.x = Math.PI / 2;
    const fl = new THREE.Mesh(poolTorusGeo, M('#ffd166')); fl.scale.set(0.75, 0.75, 0.5); fl.rotation.x = Math.PI / 2; fl.position.y = 0.05; tower.add(fl);
  }
  part('box', '#3a3a52', 0.8, 0.1, 0.7, 0, 0.53, 0, booth);
  const head = new THREE.Group(); head.position.set(0, 1.4, 0); body.add(head);
  part('sph', purple, 1.25, 1.45, 1.15, 0, 0.9, -0.1, head);
  for (const [x, y, z] of [[-0.6, 1.7, 0.6], [0.5, 1.9, 0.55], [0.85, 1.2, 0.75], [-0.9, 1.1, 0.55], [0.1, 2.15, 0.3]]) part('sph', light, 0.17, 0.17, 0.08, x, y, z, head);
  for (const s of [-1, 1]) {
    part('sph', '#ffffff', 0.32, 0.36, 0.2, s * 0.45, 0.65, 0.98, head);
    part('sph', '#1b1b1b', 0.15, 0.18, 0.1, s * 0.45, 0.6, 1.15, head);
    const cup = part('cyl', '#ff4fd8', 0.32, 0.26, 0.32, s * 1.24, 0.85, 0, head); cup.rotation.z = Math.PI / 2;
  }
  const band = new THREE.Mesh(headphoneGeo, M('#2b2d42')); band.position.set(0, 0.85, 0); band.castShadow = true; head.add(band);
  part('box', '#4a1a5c', 0.5, 0.08, 0.05, 0, 0.2, 1.08, head);
  const tentacles = [];
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * 0.15 + i / 5 * Math.PI * 1.7 + Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a);
    const tg = new THREE.Group(); body.add(tg); tentacles.push(tg);
    const pts = [[ca * 0.8, 1.2, sa * 0.7], [ca * 1.7, 0.3, sa * 1.4], [ca * 2.2, -1.5, sa * 1.8], [ca * 2.5, -POOL_DEPTH + 0.15, sa * 2.1]];
    for (let k = 0; k < 3; k++) segment(tg, pts[k], pts[k + 1], 0.34 - k * 0.08, purple);
  }
  for (const s of [-1, 1]) { const arm = new THREE.Group(); body.add(arm); tentacles.push(arm); segment(arm, [s * 0.9, 1.3, 0.6], [s * 1.15, 0.75, 1.9], 0.2, purple); }
  return { root, body, head, discs, tentacles };
}
function animPolvo(e) {
  const r = e.rig, beat = Math.sin(e.anim * 7.5);
  r.head.position.y = 1.4 + Math.abs(beat) * 0.12; r.head.rotation.z = beat * 0.05;
  r.discs.forEach((d, i) => { d.rotation.y += i ? 0.12 : -0.12; });
  r.tentacles.forEach((t, i) => { t.rotation.y = Math.sin(e.anim * 1.6 + i) * 0.06; });
}
function discoBallMesh() { const m = new THREE.Mesh(SG.ico, M('#dfe6ec', { metalness: 0.9, roughness: 0.15 })); m.scale.setScalar(0.42); m.castShadow = true; m.userData.dk = true; return m; }
function tentacleSlam(e, i) {
  const spread = i ? 2.4 : 0;
  const tx = clamp(player.pos.x + rand(-spread, spread), -W + 1, W - 1), tz = clamp(player.pos.z + rand(-spread, spread), -D + 1, D - 1);
  const sx = e.pos.x + (i % 2 ? 1.8 : -1.8), sz = e.pos.z + 0.8;
  const dir = Math.atan2(tx - sx, tz - sz), len = Math.min(26, Math.hypot(tx - sx, tz - sz) + 3);
  withLayer('deep', () => teleRect(sx, sz, dir, len, 1.9, 0.85, '#c77dff'));
  later(0.85, () => {
    if (e.dead) return;
    withLayer('deep', () => {
      const g = new THREE.Group(); g.position.set(sx, 0, sz); g.rotation.y = dir;
      const arm = new THREE.Mesh(SG.cyl, new THREE.MeshStandardMaterial({ color: '#8e44ad', flatShading: true, roughness: 0.6 }));
      arm.scale.set(0.42, len, 0.42); arm.rotation.x = Math.PI / 2; arm.position.z = len / 2; g.add(arm);
      addFx(g, 0.6, (o) => { const k = o.t / o.dur; arm.position.y = 0.4 + (k < 0.18 ? (1 - k / 0.18) * 2.2 : 0); arm.scale.x = arm.scale.z = 0.42 * (k > 0.75 ? (1 - k) * 4 : 1); });
      for (let s = 1; s < len; s += 1.6) burst(sx + Math.sin(dir) * s, 0.25, sz + Math.cos(dir) * s, ['#e0fbff', '#c77dff'], 3, 3, 0.15, 0.4);
    });
    AudioSys.sfx('boom'); addShake(0.3);
    forPlayers(() => {
      const dx = player.pos.x - sx, dz = player.pos.z - sz, fwd = dx * Math.sin(dir) + dz * Math.cos(dir), side = Math.abs(dx * Math.cos(dir) - dz * Math.sin(dir));
      if (fwd > -0.5 && fwd < len && side < 1.1 + player.r) hurtPlayer(16, sx + Math.sin(dir) * fwd, sz + Math.cos(dir) * fwd, 'deep');
    });
  });
}
function polvoAttack(e, kind) {
  const d = e.data; d.windupT = 0.7;
  if (kind === 'drop') {
    // Bass drop: rings that sweep the whole surface. Diving under them is the easy dodge.
    floatText(e.pos.x, 4.6, e.pos.z, 'DROP DO GRAVE!', 'info');
    withLayer('surface', () => teleCircle(e.pos.x, e.pos.z + 1.5, 3.2, 0.7, '#ff4fd8'));
    for (let i = 0; i < (d.remix ? 3 : 2); i++) {
      later(0.7 + i * 0.45, () => {
        if (e.dead) return;
        withLayer('surface', () => hazardRing(e.pos.x, e.pos.z + 1.5, 26, 8.5, 13, i % 2 ? '#4cc9f0' : '#ff4fd8', 'surface'));
        AudioSys.sfx('bass'); addShake(0.25);
      });
    }
  } else if (kind === 'tentacles') {
    for (let i = 0; i < (d.remix ? 4 : 3); i++) later(i * 0.3, () => { if (!e.dead) tentacleSlam(e, i); });
  } else if (kind === 'disco') {
    // Disco balls land on the surface and burst into a ring of lights.
    for (let k = 0; k < (d.remix ? 4 : 3); k++) {
      const tx = clamp(player.pos.x + rand(-4, 4), -W + 1.5, W - 1.5), tz = clamp(player.pos.z + rand(-3, 3), -D + 1.5, D - 1.5);
      withLayer('surface', () => {
        teleCircle(tx, tz, 1.8, 1.0, '#ffd166');
        lob({ fromX: e.pos.x, fromZ: e.pos.z + 1.5, toX: tx, toZ: tz, dur: 1.0, h: 5, y0: 2.6, mesh: discoBallMesh(), onLand: (x, z) => {
          burst(x, 0.4, z, ['#ff4fd8', '#4cc9f0', '#ffd166', '#ffffff'], 14, 4, 0.16, 0.5); AudioSys.sfx('can');
          hurtNear(x, z, 1.8, 12, x, z, 'surface');
          for (let j = 0; j < 8; j++) { const a = j / 8 * TAU + k; spawnProj({ owner: 'e', x, z, y: 0.5, vx: Math.sin(a) * 7, vz: Math.cos(a) * 7, r: 0.2, dmg: 7, life: 1.6, kind: 'light', layer: 'surface' }); }
        } });
      });
    }
  } else if (kind === 'ink') {
    // Ink fan along the floor.
    withLayer('deep', () => {
      const aim = Math.atan2(player.pos.x - e.pos.x, player.pos.z - e.pos.z);
      for (let k = -4; k <= 4; k++) { const a = aim + k * 0.15; spawnProj({ owner: 'e', x: e.pos.x, z: e.pos.z + 1, y: 0.8, vx: Math.sin(a) * 9, vz: Math.cos(a) * 9, r: 0.3, dmg: 9, life: 2.6, kind: 'ink', layer: 'deep' }); }
      burst(e.pos.x, 0.8, e.pos.z + 1, ['#3c1361', '#5a189a'], 18, 4, 0.3, 0.8);
    });
    AudioSys.sfx('splash');
  } else {
    floatText(e.pos.x, 4.6, e.pos.z, 'HYPE!', 'info'); AudioSys.sfx('kpop');
    if (enemies.filter((o) => !o.dead).length < 8) for (const t of ['patinho', 'patinho', 'aguaViva', 'mergulhador']) { const s = randomSpawnSpot(5); queueSpawn(t, s.x, s.z); }
  }
}
const POLVO_SET = ['drop', 'tentacles', 'disco', 'ink', 'tentacles', 'drop', 'hype'];
function aiPolvo(e, dt) {
  const d = e.data, remix = e.hp < e.maxHp * 0.5;
  d.homeX ??= e.pos.x; d.homeZ ??= e.pos.z;
  if (remix && !d.remix) { d.remix = true; showBanner('REMIX!', 'O DJ Polvo acelerou: ataca a superfície e o fundo ao mesmo tempo.', 2.4); addShake(0.5); AudioSys.sfx('bass'); }
  const gx = d.homeX + Math.sin(e.anim * 0.32) * 7;
  e.vel.set((gx - e.pos.x) * 1.4, 0, (d.homeZ - e.pos.z) * 1.4);
  e.face = clamp(Math.atan2(player.pos.x - e.pos.x, player.pos.z - e.pos.z), -0.5, 0.5);
  d.windupT = (d.windupT || 0) - dt; e.windup = d.windupT > 0;
  if (e.t <= 0) {
    const next = POLVO_SET[(d.i = (d.i ?? -1) + 1) % POLVO_SET.length];
    polvoAttack(e, next);
    // Remix: surface attacks come with a floor attack and vice versa.
    if (remix && next !== 'hype') later(0.55, () => { if (!e.dead) polvoAttack(e, next === 'drop' || next === 'disco' ? pick(['ink', 'tentacles']) : pick(['drop', 'disco'])); });
    e.t = remix ? rand(1.9, 2.4) : rand(2.3, 2.9);
  }
}

// ================= final boss: CrazyLeleo Bêbado =================
// He starts drunk, staggering on a wooden deck over the north end of the pool. The deck breaks under him, he
// sinks, the water boils… and he comes back up as a giant flying bee: stings, pollen rain and a swarm of bees.
function leleoDeckZ() { return -D + 1.6; }
function buildLeleoDeck() {
  const g = new THREE.Group(); g.position.set(0, 0, -D); world.group.add(g);
  const woods = ['#b07a45', '#9c6a3a', '#a8723f'];
  for (let i = 0; i < 8; i++) part('box', woods[i % 3], 3, 0.14, 0.52, rand(-0.04, 0.04), 0.6, -0.6 + i * 0.56, g);
  for (const s of [-1, 1]) {
    part('box', '#7a5230', 0.14, 0.18, 4.6, s * 1.44, 0.48, 1.4, g);
    for (const z of [0.4, 2.2, 3.6]) part('cyl', '#6b4a2b', 0.12, POOL_DEPTH + 0.6, 0.12, s * 1.3, 0.5 - (POOL_DEPTH + 0.6) / 2, z, g);
  }
  // a cooler full of cans and a few empties lying around
  part('box', '#e63946', 0.8, 0.5, 0.55, 1.0, 0.92, 0.1, g); part('box', '#f8f9fa', 0.84, 0.1, 0.59, 1.0, 1.2, 0.1, g);
  for (const [x, z, r] of [[-0.9, 0.6, 0.3], [-0.5, 2.6, 1.2], [0.7, 3.2, 2.1]]) { const c = part('cyl', '#c1121f', 0.09, 0.24, 0.09, x, 0.79, z, g); c.rotation.set(Math.PI / 2, r, 0); }
  // until the fight starts he is just part of the scenery, swaying on the deck
  const prop = buildLeleoDrunk(); prop.root.position.set(0, 0.66, 1.6); prop.root.rotation.y = 0; g.add(prop.root);
  world.animated.push((t) => { if (!prop.root.parent) return; prop.body.rotation.z = Math.sin(t * 2.1) * 0.22; prop.head.rotation.z = Math.sin(t * 1.4 + 1) * 0.3; prop.root.position.x = Math.sin(t * 1.1) * 0.3; prop.arms[0].rotation.x = Math.sin(t * 0.9) > 0.7 ? -2.5 : -0.5; });
  pool.leleoDeck = g; pool.leleoProp = prop.root; pool.camFocus = { x: 0, z: -D + 0.6 };
  return g;
}
function breakLeleoDeck(x, z) {
  const g = pool.leleoDeck; if (!g) return;
  netWorldEvent({ t: 'deck' });
  pool.leleoDeck = null; world.group.remove(g); disposeOwn(g);
  AudioSys.sfx('wood'); AudioSys.sfx('crash'); addShake(0.6);
  withLayer('surface', () => {
    burst(x, 0.7, z, ['#b07a45', '#9c6a3a', '#7a5230', '#ffffff'], 34, 7, 0.24, 0.8, -12, 6);
    for (let i = 0; i < 6; i++) {
      const plank = new THREE.Group(); part('box', pick(['#b07a45', '#9c6a3a']), 1.4, 0.12, 0.4, 0, 0, 0, plank);
      const tx = x + rand(-4, 4), tz = clamp(z + rand(-0.5, 4), -D + 0.8, D - 1);
      lob({ fromX: x + rand(-1, 1), fromZ: z + rand(-0.5, 1.5), toX: tx, toZ: tz, dur: rand(0.6, 0.95), h: rand(1.5, 3), y0: 0.7, mesh: plank,
        onLand: (lx, lz) => burst(lx, 0.2, lz, ['#ffffff', '#90e0ef'], 8, 3, 0.18, 0.4) });
    }
  });
}
function leleoCan(parent) {
  const can = new THREE.Group(); parent.add(can);
  part('cyl', '#c1121f', 0.09, 0.24, 0.09, 0, -0.06, 0.06, can); part('cyl', '#d9d9d9', 0.085, 0.03, 0.085, 0, 0.07, 0.06, can);
  return can;
}
function drunkFace(head) {
  for (const s of [-1, 1]) part('sph', '#ff6b6b', 0.09, 0.06, 0.03, s * 0.22, -0.1, 0.36, head);
  part('sph', '#e05252', 0.075, 0.065, 0.06, 0, -0.03, 0.42, head);
}
function buildLeleoDrunk() {
  const k = buildKid(heroLook('crazyleleo'));
  drunkFace(k.head); k.can = leleoCan(k.hand);
  k.root.scale.setScalar(1.15); k.form = 'drunk';
  return k;
}
function buildLeleoBee() {
  const k = buildKid(heroLook('crazyleleo', 'abelha'));
  drunkFace(k.head); k.can = leleoCan(k.hand);
  const sting = new THREE.Group(); sting.position.set(0, 0.62, -0.24); k.body.add(sting);
  part('sph', '#f7c948', 0.24, 0.22, 0.26, 0, 0, -0.1, sting);
  part('box', '#252525', 0.4, 0.07, 0.3, 0, 0.02, -0.12, sting);
  part('cone', '#252525', 0.08, 0.42, 0.08, 0, 0, -0.5, sting).rotation.x = -Math.PI / 2;
  const glass = M('#effaff', { transparent: true, opacity: 0.6, roughness: 0.15, depthWrite: false });
  k.wings = [];
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(s * 0.15, 1.05, -0.24); k.body.add(piv);
    const w = part('sph', glass, 0.55, 0.05, 0.3, s * 0.55, 0.12, -0.12, piv); w.rotation.y = s * 0.35;
    k.wings.push(piv);
  }
  k.sting = sting; k.root.scale.setScalar(2.4); k.form = 'bee';
  return k;
}
function animLeleo(e, dt) {
  const r = e.rig, d = e.data, t = e.anim;
  if (r.form === 'bee') {
    r.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * (0.25 + Math.sin(t * 48) * 0.45); });
    r.legs[0].rotation.x = 0.35 + Math.sin(t * 3) * 0.25; r.legs[1].rotation.x = 0.35 - Math.sin(t * 3) * 0.25;
    r.body.rotation.z = Math.sin(t * 1.7) * 0.14;
    r.body.rotation.x = e.state === 'sting' || e.state === 'stab' ? -0.55 : e.windup ? 0.25 : 0.12;
    r.arms[0].rotation.set(e.state === 'swig' ? -2.6 : -0.9 + Math.sin(t * 2.2) * 0.3, 0, -0.2);
    r.arms[1].rotation.set(e.windup ? -2.7 + Math.sin(t * 20) * 0.2 : -0.4 + Math.sin(t * 2.6) * 0.4, 0, 0.35);
    r.head.rotation.z = Math.sin(t * 1.3 + 0.6) * 0.2;
    return;
  }
  // drunk on the deck: wobbly steps, swigs from the can, head lolling
  const step = d.step || 0;
  animKid(r, Math.min(1, step), t * 5);
  r.body.rotation.z = Math.sin(t * 2.1) * 0.22; r.head.rotation.z = Math.sin(t * 1.4 + 1) * 0.3;
  r.arms[0].rotation.set(d.swig > 0 ? -2.5 : -0.5 + Math.sin(t * 2) * 0.3, 0, -0.2);
  if (d.fall) { r.arms[0].rotation.set(-3, 0, -0.6); r.arms[1].rotation.set(-3, 0, 0.6); r.legs[0].rotation.x = -0.8; r.legs[1].rotation.x = 0.6; r.body.rotation.x = -0.4; }
}
function swapEnemyModel(e, rig) {
  scene.remove(e.root); disposeOwn(e.root);
  e.rig = rig; e.root = rig.root; scene.add(e.root);
  e.mats = ownMaterials(e.root).filter((m) => m.emissive); e.baseScale = e.root.scale.x;
  e.er = e.eg = e.eb = -1; e.fadeOp = undefined;
}
function hic(e) { floatText(e.pos.x + rand(-0.4, 0.4), 2.4 + e.yOff + (e.rig.form === 'bee' ? 3 : 0), e.pos.z, 'hic!', 'info'); AudioSys.sfx('squeak'); }
// The intro is scripted on the enemy itself; he can't be hurt until he comes back up as a bee.
function leleoIntro(e, d, dt) {
  d.it = (d.it || 0) + dt; const t = d.it, deckY = 0.66;
  e.vel.set(0, 0, 0); e.face = Math.atan2(player.pos.x - e.pos.x, player.pos.z - e.pos.z);
  if (t < 2.4) {
    // staggering on the deck
    e.pos.x = Math.sin(t * 1.9) * 0.8; e.pos.z = leleoDeckZ() + Math.sin(t * 1.3) * 0.4; e.yOff = deckY;
    d.step = 0.7; d.swig = Math.max(0, (d.swig || 0) - dt);
    if (!d.h1 && t > 0.5) { d.h1 = true; hic(e); }
    if (!d.s1 && t > 1.0) { d.s1 = true; d.swig = 0.6; AudioSys.sfx('can'); }
    if (!d.h2 && t > 1.7) { d.h2 = true; hic(e); }
    return;
  }
  if (t < 2.75) { d.step = 0; e.yOff = deckY + Math.sin((t - 2.4) / 0.35 * Math.PI) * 0.9; return; } // jumps…
  if (!d.broke) { d.broke = true; d.fall = true; breakLeleoDeck(e.pos.x, e.pos.z); showBanner('CRAAAACK!', 'O deque não aguentou…', 1.3); }
  if (t < 3.15) { e.yOff = lerp(deckY, -2.4, (t - 2.75) / 0.4); return; } // …and falls through the boards
  if (!d.sank) {
    d.sank = true; e.root.visible = false; e.yOff = 0;
    e.pos.set(0, 0, leleoDeckZ() + 2.6);
    AudioSys.sfx('splash'); AudioSys.sfx('dive');
    burst(0, 0.3, leleoDeckZ() + 1.2, ['#ffffff', '#90e0ef'], 34, 7, 0.3, 0.7, -9, 7);
    teleCircle(e.pos.x, e.pos.z, 3.6, 1.8, '#ffd166');
  }
  if (t < 5.0) {
    // the water boils where he sank
    const k = (t - 3.15) / 1.85; d.bub = (d.bub || 0) - dt;
    for (let i = 0; i < 3; i++) { const a = rand(0, TAU), rr = rand(0, 1 + k * 2.6); particle(e.pos.x + Math.sin(a) * rr, 0.1, e.pos.z + Math.cos(a) * rr, 0, rand(2, 4 + k * 4), 0, pick(['#ffffff', '#e0fbff', '#ffd166']), rand(0.14, 0.3), 0.5, -6); }
    if (d.bub <= 0) { d.bub = 0.22 - k * 0.12; AudioSys.sfx('bubble'); addShake(0.05 + k * 0.15); }
    return;
  }
  if (!d.risen) {
    d.risen = true; swapEnemyModel(e, buildLeleoBee());
    e.name = 'CrazyLeleo Abelhudo'; e.r = 1.6; e.yOff = -3;
    netWorldEvent({ t: 'bee', id: e.nid });
    AudioSys.sfx('splash'); AudioSys.sfx('bossIntro'); addShake(0.9); zoomPunch(0.8);
    burst(e.pos.x, 0.4, e.pos.z, ['#ffffff', '#90e0ef', '#ffd166', '#252525'], 50, 9, 0.32, 0.9, -9, 9);
    hazardRing(e.pos.x, e.pos.z, 7, 8, 10, '#caf0f8', 'surface');
  }
  e.yOff = lerp(-3, LELEO_HOVER, Math.min(1, (t - 5.0) / 0.8));
  if (t >= 5.8) {
    d.invuln = false; d.intro = false; e.state = 'rest'; e.t = 0.8; d.i = -1; pool.camFocus = null;
    showBanner('CRAZYLELEO ABELHUDO!', 'Ferroadas, chuva de pólen e um enxame de abelhas!', 3);
  }
}
const LELEO_HOVER = 1.1;
const LELEO_SET = ['sting', 'pollen', 'volley', 'sting', 'swarm', 'pollen', 'volley'];
function leleoSwarm(e, n) {
  const alive = enemies.filter((o) => !o.dead).length + pendingSpawns.length;
  for (let i = 0; i < Math.min(n, 9 - alive); i++) {
    const a = rand(0, TAU), x = clamp(e.pos.x + Math.sin(a) * 2.5, -W + 1.5, W - 1.5), z = clamp(e.pos.z + Math.cos(a) * 2.5, -D + 1.5, D - 1.5);
    queueSpawn('abelhinha', x, z, 0.35 + i * 0.12);
  }
}
function leleoPollen(e, enraged) {
  // golden pollen clumps rain on the surface: some on the player, the rest scattered around
  const n = enraged ? 8 : 5;
  for (let i = 0; i < n; i++) {
    const lead = i < 2, x = clamp(lead ? player.pos.x + player.vel.x * 0.5 * i : rand(-W + 2, W - 2), -W + 1, W - 1), z = clamp(lead ? player.pos.z + player.vel.z * 0.5 * i : rand(-D + 2, D - 2), -D + 1, D - 1);
    const delay = 1.0 + i * 0.12, r = 1.9;
    teleCircle(x, z, r, delay, '#ffd166');
    for (let k = 0; k < 5; k++) later(delay * (0.25 + k * 0.15), () => particle(x + rand(-r, r) * 0.6, 7, z + rand(-r, r) * 0.6, 0, -6, 0, pick(['#ffd166', '#ffbe0b', '#fff3b0']), 0.22, 1.1, -10, 0));
    later(delay, () => {
      burst(x, 0.4, z, ['#ffd166', '#ffbe0b', '#fff3b0'], 16, 4, 0.22, 0.6, -6, 3);
      AudioSys.sfx('honey');
      hurtNear(x, z, r, 12, x, z, 'surface', 0.5);
    });
  }
}
function aiLeleo(e, dt) {
  const d = e.data, tp = toP(e);
  if (d.intro !== false) { d.invuln = true; d.intro = true; leleoIntro(e, d, dt); return; }
  const enraged = e.hp < e.maxHp * 0.45;
  if (enraged && !d.enraged) { d.enraged = true; showBanner('Leleo de ressaca!', 'Mais ferroadas, mais pólen e o enxame inteiro!', 2.4); addShake(0.6); hic(e); }
  // hovering, drunk: the bob never stops
  if (e.state !== 'stab') e.yOff = damp(e.yOff, LELEO_HOVER + Math.sin(e.anim * 2.4) * 0.25, 6, dt);
  d.deepT = player.layer === 'deep' ? (d.deepT || 0) + dt : 0;
  switch (e.state) {
    case 'chase': {
      // weaves around the player at mid range instead of walking straight
      const wobble = Math.sin(e.anim * 1.3 + e.seed) * 0.9;
      e.face = tp.a;
      if (tp.d < 5) chase(e, tp.a + Math.PI + wobble, 0.8); else if (tp.d > 9) chase(e, tp.a + wobble * 0.5, 0.9); else chase(e, tp.a + Math.PI / 2 + wobble, 0.6);
      if (Math.random() < dt * 0.25) hic(e);
      if (d.deepT > (enraged ? 1 : 1.6)) { d.deepT = 0; e.state = 'stabAim'; e.t = 1.0; d.locked = false; AudioSys.sfx('honey'); break; }
      if (e.t <= 0) {
        const next = LELEO_SET[(d.i = (d.i ?? -1) + 1) % LELEO_SET.length];
        if (next === 'sting') { e.state = 'stingAim'; e.t = enraged ? 0.55 : 0.75; d.dir = tp.a; d.n = enraged ? 2 : 1; teleRect(e.pos.x, e.pos.z, d.dir, 11, 2.4, e.t, '#ff3b30'); AudioSys.sfx('honey'); }
        else if (next === 'pollen') { e.state = 'swig'; e.t = 0.7; AudioSys.sfx('can'); }
        else if (next === 'volley') { e.state = 'volley'; e.t = 0.6; d.n = enraged ? 3 : 2; }
        else { e.state = 'swarmWind'; e.t = 0.8; AudioSys.sfx('spawn'); }
      }
      break;
    }
    case 'stingAim': e.vel.set(0, 0, 0); e.windup = true; e.face = d.dir + Math.PI; if (e.t <= 0) { e.state = 'sting'; e.t = 0.5; e.hitDone = false; AudioSys.sfx('dash'); } break;
    case 'sting':
      // he turns around and charges stinger first
      e.vel.set(Math.sin(d.dir) * 24, 0, Math.cos(d.dir) * 24); e.face = d.dir + Math.PI; touchHurt(e, 20);
      if (Math.random() < 0.7) particle(e.pos.x, 0.2, e.pos.z, 0, 1.4, 0, '#ffffff', 0.25, 0.35, -3);
      if ((e.hitWall && e.t < 0.4) || e.t <= 0) {
        if (--d.n > 0) { d.dir = toP(e).a; e.state = 'stingAim'; e.t = 0.45; teleRect(e.pos.x, e.pos.z, d.dir, 11, 2.4, 0.45, '#ff3b30'); }
        else { e.state = 'rest'; e.t = enraged ? 0.6 : 0.9; }
      }
      break;
    case 'swig': e.vel.set(0, 0, 0); e.windup = true; if (e.t <= 0) { hic(e); leleoPollen(e, enraged); e.state = 'rest'; e.t = 0.9; } break;
    case 'volley': e.vel.set(0, 0, 0); e.windup = true; e.face = tp.a;
      if (e.t <= 0) {
        const n = enraged ? 7 : 5;
        for (let k = 0; k < n; k++) { const a = tp.a + (k - (n - 1) / 2) * 0.2; spawnProj({ owner: 'e', x: e.pos.x + Math.sin(a) * 1.4, z: e.pos.z + Math.cos(a) * 1.4, y: 1.4, vx: Math.sin(a) * 12, vz: Math.cos(a) * 12, r: 0.3, dmg: 10, life: 2.2, kind: 'stinger' }); }
        AudioSys.sfx('eshoot');
        if (--d.n > 0) e.t = 0.4; else { e.state = 'rest'; e.t = 0.7; }
      }
      break;
    case 'swarmWind': e.vel.set(0, 0, 0); e.windup = true;
      if (Math.random() < 0.6) particle(e.pos.x + rand(-1.5, 1.5), 2.5 + rand(0, 2), e.pos.z + rand(-1.5, 1.5), 0, 1, 0, '#f7c948', 0.14, 0.4, 0);
      if (e.t <= 0) { leleoSwarm(e, enraged ? 5 : 3); e.state = 'rest'; e.t = 0.6; }
      break;
    case 'stabAim': {
      // the player is hiding at the bottom: he hovers over them and stabs the stinger through the water
      e.windup = true;
      if (!d.locked && e.t > 0.45) { d.tx = player.pos.x; d.tz = player.pos.z; }
      else if (!d.locked) { d.locked = true; withLayer('deep', () => teleCircle(d.tx, d.tz, 2.6, 0.45, '#ff3b30')); }
      e.vel.set((d.tx - e.pos.x) * 6, 0, (d.tz - e.pos.z) * 6); e.face = tp.a;
      if (e.t <= 0) { e.pos.x = d.tx; e.pos.z = d.tz; e.vel.set(0, 0, 0); e.state = 'stab'; e.t = 0.7; d.hit = false; AudioSys.sfx('splash'); burst(e.pos.x, 0.3, e.pos.z, ['#ffffff', '#90e0ef'], 24, 6, 0.26, 0.6, -9, 6); }
      break;
    }
    case 'stab': {
      const k = 1 - Math.max(0, e.t) / 0.7;
      e.vel.set(0, 0, 0); e.yOff = LELEO_HOVER - Math.sin(Math.min(1, k * 1.6) * Math.PI) * 3.2;
      if (!d.hit && k > 0.25) {
        d.hit = true; addShake(0.5); AudioSys.sfx('chomp');
        withLayer('deep', () => { burst(d.tx, 1, d.tz, '#e0fbff', 20, 5, 0.2, 0.7, 2, 2); shockRing(d.tx, d.tz, 3, 0.4, '#ffd166'); });
        hurtNear(d.tx, d.tz, 2.6, 20, d.tx, d.tz, 'deep');
      }
      if (e.t <= 0) { e.state = 'rest'; e.t = 0.8; }
      break;
    }
    default: e.vel.multiplyScalar(0.85); if (e.t <= 0) { e.state = 'chase'; e.t = enraged ? rand(0.9, 1.4) : rand(1.3, 1.9); }
  }
}
// The fight starts: the scenery Leleo on the deck becomes the real boss in the same spot.
function spawnLeleoBoss() {
  if (pool.leleoProp) { pool.leleoProp.parent?.remove(pool.leleoProp); disposeOwn(pool.leleoProp); pool.leleoProp = null; }
  const e = withLayer('surface', () => spawnEnemy('leleoBebado', 0, leleoDeckZ()));
  e.pop = 0; e.yOff = 0.66; e.data.intro = true; e.data.invuln = true;
  return e;
}
// The swarm: small bees that hover over the water and dive at the player like the ducks.
function buildMinionBee() { const root = buildBee(); root.scale.setScalar(2.2); return { root }; }
function animMinionBee(e, dt) {
  e.yOff = damp(e.yOff, 0.7 + Math.sin(e.anim * 6 + e.seed) * 0.18, 8, dt);
  e.root.rotation.z = Math.sin(e.anim * 30) * 0.08;
}

Object.assign(ENEMY_DEFS, {
  patinho: { name: 'Patinho de Borracha', hp: 14, r: 0.45, speed: 4.7, cost: 1, layer: 'surface', swimY: -0.08, cry: 'quack', build: () => buildDuck(rand(0.9, 1.08)), ai: aiPigeon, anim: animDuck },
  flamingo: { name: 'Flamingo Inflável', hp: 40, r: 0.85, speed: 3.4, cost: 2, layer: 'surface', swimY: -0.1, cry: 'squeak', build: buildFlamingoFloat, ai: aiDog, anim: animFloat },
  pistoleiro: { name: 'Moleque da Pistola d’Água', hp: 30, r: 0.62, speed: 3.6, cost: 2, layer: 'surface', swimY: -0.62, build: buildDonutKid, ai: aiWaterGun, anim: animSwimKid },
  tiozao: { name: 'Tiozão da Bomba', hp: 58, r: 0.8, speed: 2.9, cost: 3, layer: 'surface', swimY: -0.8, build: buildTiozao, ai: aiTiozao, anim: animTiozao },
  robo: { name: 'Robô Limpa-Piscina', hp: 78, r: 0.95, speed: 2.1, cost: 3, heavy: true, layer: 'deep', build: buildPoolRobot, ai: aiRobo, anim: animRobo },
  aguaViva: { name: 'Água-viva de Sacolinha', hp: 24, r: 0.6, speed: 2.3, cost: 2, layer: 'deep', build: buildBagJelly, ai: aiJelly, anim: animJelly },
  mergulhador: { name: 'Mergulhador de Snorkel', hp: 30, r: 0.55, speed: 4.4, cost: 2, layer: 'deep', build: buildSnorkelDiver, ai: aiDiver, anim: animDiver },
  djPolvo: { name: 'DJ Polvo', hp: 720, r: 2.3, speed: 0, heavy: true, elite: true, layer: 'both', swimY: -0.15, build: buildDjPolvo, ai: aiPolvo, anim: animPolvo },
  abelhinha: { name: 'Abelha do Leleo', hp: 12, r: 0.45, speed: 5.4, cost: 1, layer: 'surface', swimY: 0, flying: true, cry: 'honey', build: buildMinionBee, ai: aiPigeon, anim: animMinionBee },
  leleoBebado: { name: 'CrazyLeleo Bêbado', hp: 2600, r: 1.0, speed: 3.2, heavy: true, boss: true, flying: true, layer: 'surface', swimY: 0, build: buildLeleoDrunk, ai: aiLeleo, anim: animLeleo },
});

// ================= phase flow =================
function makePoolWaves(rp) {
  const n = rp < 2 ? 3 : 4, waves = [];
  const roster = [
    { t: 'patinho', c: 1, min: 0 }, { t: 'flamingo', c: 2.2, min: 0 }, { t: 'aguaViva', c: 1.8, min: 0 },
    { t: 'pistoleiro', c: 2.5, min: 1 }, { t: 'mergulhador', c: 2.4, min: 1 },
    { t: 'robo', c: 3.4, min: rp >= 1 ? 2 : 9 }, { t: 'tiozao', c: 3.2, min: rp >= 2 ? 1 : 9 },
  ];
  for (let w = 0; w < n; w++) {
    let budget = 15 + rp * 2.4 + w * 4.5; const list = [];
    const avail = roster.filter((r) => w >= r.min);
    while (budget >= 0.9 && list.length < 16) { const opts = avail.filter((r) => r.c <= budget); if (!opts.length) break; const r = pick(opts); list.push(r.t); budget -= r.c; }
    // every wave needs someone on each layer
    if (!list.some((t) => ENEMY_DEFS[t].layer === 'deep')) list.push('aguaViva');
    if (!list.some((t) => ENEMY_DEFS[t].layer === 'surface')) list.push('patinho');
    waves.push(list);
  }
  return waves;
}
function setupPoolRest() {
  setupShop();
  for (const it of game.interact) if (it.g) { const ring = new THREE.Mesh(poolTorusGeo, M(pick(['#ff70a6', '#7bdff2', '#ffd166']))); ring.rotation.x = Math.PI / 2; ring.scale.set(1.05, 1.05, 0.8); ring.position.y = 0.05; it.g.add(ring); }
  const x = 0, z = 4.2, g = new THREE.Group(); g.position.set(x, 0, z); world.group.add(g);
  const raft = new THREE.Mesh(poolTorusGeo, M('#c77dff')); raft.rotation.x = Math.PI / 2; raft.scale.set(1.6, 1.6, 0.9); raft.position.y = 0.05; g.add(raft);
  mk(CYL(1.5, 1.5, 0.2, 18), '#f8f9fa', 0, 0.12, 0, g);
  mk(BOX(1.4, 0.9, 0.9), '#5a189a', 0, 0.68, 0, g); mk(BOX(1.5, 0.12, 1.0), '#ffd166', 0, 1.15, 0, g);
  for (const s of [-1, 1]) mk(CYL(0.22, 0.16, 0.3, 10), '#7b2cbf', s * 0.4, 1.36, 0, g);
  mk(CYL(0.05, 0.05, 2.2, 6), '#f8f9fa', 0.75, 1.2, -0.3, g); mk(CONE(1.1, 0.5, 8), '#06d6a0', 0.75, 2.4, -0.3, g);
  world.animated.push((t) => { g.position.y = Math.sin(t * 1.8) * 0.06; g.rotation.y = Math.sin(t * 0.6) * 0.15; });
  const label = makeLabel('', x, 3.3, z);
  const it = { x, z, r: 2.8, label, done: false };
  it.render = (near) => { label.el.innerHTML = `<span class="ic">🍧</span>Açaí do Japa<br><small>Cura 50% da vida</small>${near ? '<br><span class="key">E</span>tomar' : ''}`; };
  it.render(false);
  it.action = () => { it.done = true; removeLabel(label); healPlayer(player.maxHp * 0.5); AudioSys.sfx('heal'); burst(player.pos.x, 1, player.pos.z, ['#c77dff', '#ffffff', '#ffd166'], 24, 4, 0.2, 0.8); toast('🍧 Açaí com leite ninho! Energia de volta.'); };
  game.interact.push(it);
}
// The Pool Party is its own phase, started from the Sala das Fases (startRun('japa') lands here).
function startPoolRun() {
  enterRoom({ type: 'pool', reward: { kind: 'boon', patron: pick(Object.keys(PATRONS)) } });
  poolRunIntro();
}
function poolRunIntro() {
  showBanner('FASE 2 · POOL PARTY DO JAPA', 'Depois da aula, todo mundo pra piscina!', 3.4);
  const dive = XR.on ? 'O <b>gatilho esquerdo</b>' : inputDevice === 'touch' ? 'O botão <b>🤿 MERGULHAR</b>' : inputDevice === 'pad' ? '<b>LT</b>/<b>RT</b>' : '<b>F</b>';
  showHint(`${dive} mergulha e sobe · você só acerta (e só é acertado por) quem está na mesma camada · no fundo o <b>ar</b> acaba: suba ou pegue as bolhas dos ralos`, 13);
}
// Ending: a redhead in a bikini surfaces next to the hero; they hold hands and walk out of the pool together.
function buildRedhead() {
  const skin = '#f6d5c2', bikini = '#2ec4b6';
  const k = buildKid({ skin, shirt: skin, stripe: bikini, shorts: bikini, socks: skin, shoes: '#ff70a6', hair: '#c8461c', longMessyHair: true, roundEyes: true, slim: true });
  for (const s of [-1, 1]) {
    part('sph', bikini, 0.1, 0.09, 0.07, s * 0.1, 0.93, 0.22, k.body);
    for (const [dx, dy] of [[0.17, -0.1], [0.23, -0.06], [0.2, -0.14]]) part('sph', '#d9825b', 0.018, 0.018, 0.01, s * dx, dy, 0.37, k.head);
  }
  part('sph', '#ff70a6', 0.07, 0.07, 0.05, 0.3, 0.2, 0.12, k.head); // flower in her hair
  k.root.scale.setScalar(1.08);
  return k;
}
function beginPoolEnding() {
  netRevive();
  cleanupHeroPower();
  if (player.pad) WEAPONS[player.weapon].reset();
  player.layer = 'surface';
  game.state = 'ending'; game.endingT = 0; game.endingKind = 'pool';
  $('bossBar').classList.add('hidden');
  const girl = buildRedhead(); girl.root.visible = false; world.group.add(girl.root);
  const side = player.pos.x > W - 3 ? -1 : 1;
  pool.ending = { girl, side, x: player.pos.x, z: player.pos.z, risen: false, phase: 0 };
  showBanner('A festa é sua!', `${heroDisplayName(player.hero)} derrubou o CrazyLeleo Abelhudo e salvou a Pool Party do Japa 🎉`, 3.4);
}
function updatePoolEnding(dt) {
  game.endingT += dt;
  const p = player, en = pool.ending, t = game.endingT, girl = en.girl, gap = 0.98;
  p.layerView = approach(p.layerView, 0, dt / 0.34); pool.view = p.layerView; AudioSys.setDepth(p.layerView);
  const confetti = () => withLayer('surface', () => particle(p.pos.x + rand(-8, 8), 7, p.pos.z + rand(-5, 5), rand(-1, 1), 0, rand(-1, 1), pick(['#ff70a6', '#ffd166', '#4cc9f0', '#06d6a0', '#c77dff']), 0.16, 2.2, -3, 1));
  if (Math.random() < 0.7) confetti();
  if (t < 1.4) {
    // victory twirl in the water
    p.root.rotation.y += dt * 5;
    p.root.position.set(p.pos.x, poolSwimY(p) + Math.abs(Math.sin(t * 5)) * 0.9, p.pos.z);
    p.rig.arms[0].rotation.set(-2.8, 0, -0.3); p.rig.arms[1].rotation.set(-2.8, 0, 0.3);
    if (t > 0.9 && !en.risen) {
      en.risen = true; girl.root.visible = true; AudioSys.sfx('splash'); AudioSys.sfx('kiss');
      withLayer('surface', () => burst(p.pos.x + en.side * 2.2, 0.3, p.pos.z + 0.6, ['#ffffff', '#90e0ef', '#ff70a6'], 24, 5, 0.22, 0.6, -9, 6));
    }
    if (en.risen) { const k = Math.min(1, (t - 0.9) / 0.5); girl.root.position.set(p.pos.x + en.side * 2.2, lerp(-1.8, -0.82, k), p.pos.z + 0.6); girl.root.rotation.y = -en.side * 0.9; }
    return;
  }
  if (t < 2.4) {
    // she swims over and takes the hero's hand
    const k = Math.min(1, (t - 1.4) / 0.8), e = k * k * (3 - 2 * k);
    p.root.rotation.y = damp(p.root.rotation.y % TAU, 0, 8, dt);
    p.root.position.set(p.pos.x, poolSwimY(p), p.pos.z);
    girl.root.position.set(p.pos.x + en.side * lerp(2.2, gap, e), -0.82 + Math.sin(t * 2.6) * 0.06, p.pos.z + lerp(0.6, 0, e));
    girl.root.rotation.y = lerp(-en.side * 0.9, 0, e);
    if (k > 0.6 && !en.held) {
      en.held = true; AudioSys.sfx('heart');
      for (let i = 0; i < 8; i++) withLayer('surface', () => particle(p.pos.x + en.side * gap / 2 + rand(-0.3, 0.3), 1.4, p.pos.z + 0.2, rand(-0.6, 0.6), rand(1.5, 2.5), 0, pick(['#ff4f91', '#ff70a6', '#ffb3c6']), 0.16, 1.2, -0.5, 1));
    }
    holdHands(p, girl, en.side, 0, 0);
    return;
  }
  // walking out of the pool together, towards the camera and up onto the deck
  const speed = 2.1;
  p.pos.z += speed * dt; en.phase += speed * dt * 1.7 / heroScale(p.hero);
  const edge = D + 0.1, out = clamp((p.pos.z - (edge - 0.9)) / 1.3, 0, 1), deckY = 0.3;
  const waterY = -0.82 + Math.sin(t * 2.6) * 0.06, y = lerp(waterY, deckY, out * out * (3 - 2 * out)) + Math.abs(Math.sin(en.phase)) * 0.06 * out;
  p.root.rotation.y = 0; p.root.position.set(p.pos.x, y, p.pos.z);
  girl.root.rotation.y = 0; girl.root.position.set(p.pos.x + en.side * gap, y, p.pos.z);
  holdHands(p, girl, en.side, 0.9, en.phase);
  if (!en.splashOut && out > 0.4) { en.splashOut = true; AudioSys.sfx('surface'); withLayer('surface', () => burst(p.pos.x + en.side * gap / 2, 0.3, edge - 0.4, ['#ffffff', '#90e0ef'], 22, 4, 0.2, 0.5, -9, 5)); }
  if (Math.random() < dt * 7) withLayer('surface', () => particle(p.pos.x + en.side * gap / 2 + rand(-0.4, 0.4), y + 2, p.pos.z, rand(-0.3, 0.3), rand(1, 1.8), 0, pick(['#ff4f91', '#ff70a6']), 0.15, 1.4, -0.3, 1));
  if (t > 8.2) endRun(true);
}
// The hero's hand on her side reaches for hers; both walk in step.
function holdHands(p, girl, side, walk, phase) {
  animKid(p.rig, walk, phase); animKid(girl, walk, phase);
  const pArm = side > 0 ? p.rig.arms[1] : p.rig.arms[0], gArm = side > 0 ? girl.arms[0] : girl.arms[1];
  pArm.rotation.set(-0.12, 0, side * 0.42); gArm.rotation.set(-0.12, 0, -side * 0.42);
  const free = side > 0 ? p.rig.arms[0] : p.rig.arms[1];
  free.rotation.set(walk ? -2.6 + Math.sin(phase * 2) * 0.35 : -0.3, 0, -side * 0.3);
  girl.head.rotation.z = side * 0.12; p.rig.head.rotation.z = -side * 0.08;
}
