// ================= hero power activation: a short cinematic before every power =================
// Pressing the special with the power charged no longer fires it at once. For 1.25s the hero takes the
// stage: in single player the world freezes, the camera pushes in and swings round, a comic-book cut-in
// with the hero's portrait sweeps across the screen, an aura and a ground glyph charge up and each hero
// strikes their own pose with their own props. Then everything is released with a flash and the power fires.
// In co-op and in the battle royale the world keeps running; the hero is untouchable while posing.
const POWER_INTRO_DUR = 1.25;
const POWER_INFO = {
  tiger: { title: 'EL TIGRE!', sub: 'Jorgito transformado — mais força e velocidade por 5 segundos', c1: '#ff9f1c', c2: '#d62828', c3: '#ffd166' },
  idol: { title: 'ESTREIA K-POP!', sub: 'A coreografia contagia a praça — chefe não cai com insta-kill.', c1: '#c77dff', c2: '#ff4fd8', c3: '#9be7ff' },
  honey: { title: 'MEL PEGAJOSO!', sub: 'Os inimigos ficam presos e levam dano por 5 segundos.', c1: '#ffbe0b', c2: '#7f4f24', c3: '#fff3b0' },
  skate: { title: 'SKATE VOADOR!', sub: 'O skate marca e atinge todos os inimigos na tela.', c1: '#ff4d4d', c2: '#22252a', c3: '#ffbe0b' },
  buoy: { title: 'BOIA DE RESGATE!', sub: 'A boia puxa a turma para uma onda que atinge a área.', c1: '#4cc9f0', c2: '#e63946', c3: '#ffffff' },
  'japa-base': { title: 'PISCINA DO JAPA!', sub: 'Vire um tubarão e devore os inimigos por 5 segundos.', c1: '#4cc9f0', c2: '#1d3fbb', c3: '#e0fbff' },
  bees: { title: 'ENXAME!', sub: 'Cinco abelhas atacam os inimigos por 5 segundos.', c1: '#ffbe0b', c2: '#2b2b2b', c3: '#fff3b0' },
  sedan: { title: 'SOM NO TALO!', sub: 'Ondas sonoras puxam e fazem a turma dançar.', c1: '#70d6ff', c2: '#3a0ca3', c3: '#ffd166' },
  guitar: { title: 'RODA DE VIOLÃO!', sub: 'Vitão senta e toca: afasta e atordoa a praça inteira por 5 segundos.', c1: '#ffd166', c2: '#8b5e3c', c3: '#fff8e7' },
  var: { title: 'VAR!', sub: 'Jogo parado: o juiz rubro-negro vai revisar o lance.', c1: '#e63946', c2: '#151719', c3: '#ffdb2e' },
  pizza: { title: 'PIZZA GIRATÓRIA!', sub: 'A massa sai em espiral até deixar a tela: 50 de dano em cada inimigo.', c1: '#f4a261', c2: '#2f8f5b', c3: '#fffaf0' },
  embarrass: { title: '$&#*!', sub: 'Constrangimento geral: todos congelam com a mão na boca por 5s, inclusive chefes.', c1: '#ff4d4d', c2: '#5c2a1d', c3: '#ffd166' },
  shells: { title: 'CASCOS VERDES!', sub: 'Cinco cascos em cinco direções, ricocheteando 3 vezes nas paredes.', c1: '#2fb344', c2: '#151619', c3: '#fff4d6' },
  bsod: { title: 'TELA AZUL!', sub: 'O sistema travou: todos os inimigos entram em glitch e levam 80 de dano.', c1: '#ff2a3d', c2: '#0078d7', c3: '#f5c542' },
  sunray: { title: 'RAIO DE SOL!', sub: 'O sol bate na careca e Matheus gira o raio por toda a tela.', c1: '#ffd43b', c2: '#ff922b', c3: '#fff9db' },
};
const powerIntro = { active: false, t: 0, kind: '', info: null, freeze: false, objs: [], mats: [], face: 0, hop: 0, swingDir: 1, cutTimer: 0, flags: {}, props: {}, handoff: null };
const introCam = { zoom: 1, swing: 0, lift: 0 };

// ---------- shared textures ----------
const introGlowTex = canvasTexture(128, 128, (ctx) => {
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.75)'); g.addColorStop(0.6, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
});
// Vertical streaks fading to the top: scrolled upwards on the aura column.
const introAuraTex = canvasTexture(128, 256, (ctx) => {
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * 128, w = 2 + Math.random() * 7, a = 0.25 + Math.random() * 0.6;
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.35 + Math.random() * 0.3, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(x, 0, w, 256);
  }
});
introAuraTex.wrapS = introAuraTex.wrapT = THREE.RepeatWrapping;
const introFadeTex = canvasTexture(4, 128, (ctx) => {
  const g = ctx.createLinearGradient(0, 128, 0, 0);
  g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.5, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 4, 128);
});
// Ground glyph: rings, ticks and runes, drawn white and tinted per hero.
const introGlyphTex = canvasTexture(512, 512, (ctx) => {
  ctx.translate(256, 256); ctx.strokeStyle = '#fff'; ctx.fillStyle = '#fff'; ctx.lineCap = 'round';
  for (const [r, w] of [[246, 10], [226, 3], [168, 6], [150, 2], [92, 4]]) { ctx.lineWidth = w; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); }
  for (let i = 0; i < 72; i++) { const a = i * TAU / 72, l = i % 6 === 0 ? 22 : 10; ctx.lineWidth = i % 6 === 0 ? 5 : 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 226, Math.sin(a) * 226); ctx.lineTo(Math.cos(a) * (226 - l), Math.sin(a) * (226 - l)); ctx.stroke(); }
  ctx.lineWidth = 4;
  for (let i = 0; i < 2; i++) { ctx.beginPath(); for (let j = 0; j <= 3; j++) { const a = j * TAU / 3 + i * Math.PI + Math.PI / 2; ctx[j ? 'lineTo' : 'moveTo'](Math.cos(a) * 168, Math.sin(a) * 168); } ctx.stroke(); }
  ctx.font = 'bold 26px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const runes = '★◆▲●✦◇✚♦';
  for (let i = 0; i < 16; i++) { const a = i * TAU / 16; ctx.save(); ctx.rotate(a); ctx.fillText(runes[i % runes.length], 0, -196); ctx.restore(); }
  for (let i = 0; i < 8; i++) { const a = i * TAU / 8; ctx.beginPath(); ctx.arc(Math.cos(a) * 120, Math.sin(a) * 120, 9, 0, TAU); ctx.fill(); }
});
const introGlyphCache = new Map();
// Small text sprites (music notes, binary digits) for the poses.
function introCharTex(ch) {
  if (!introGlyphCache.has(ch)) introGlyphCache.set(ch, canvasTexture(64, 64, (ctx) => {
    ctx.font = '900 50px "Segoe UI Symbol", "Noto Sans Symbols", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.strokeText(ch, 32, 34); ctx.fillStyle = '#fff'; ctx.fillText(ch, 32, 34);
  }));
  return introGlyphCache.get(ch);
}
const introAuraGeo = new THREE.CylinderGeometry(0.85, 1.15, 3.6, 32, 1, true).translate(0, 1.8, 0); introAuraGeo.userData.shared = true;
const introRingGeo = new THREE.TorusGeometry(1, 0.04, 6, 48).rotateX(Math.PI / 2); introRingGeo.userData.shared = true;
const introPlaneGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); introPlaneGeo.userData.shared = true;
const introConeGeo = new THREE.ConeGeometry(1, 1, 28, 1, true).translate(0, -0.5, 0); introConeGeo.userData.shared = true;

function introMat(o) {
  const m = new THREE.MeshBasicMaterial(Object.assign({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }, o));
  powerIntro.mats.push(m); return m;
}
function introSprite(map, color, size, blending = THREE.AdditiveBlending) {
  const m = new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, depthTest: true, blending });
  powerIntro.mats.push(m);
  const s = new THREE.Sprite(m); s.scale.set(size, size, 1); return s;
}
function introAdd(obj, parent = scene) { parent.add(obj); powerIntro.objs.push(obj); return obj; }
// 0 → 1 while k crosses [a, b]
const win = (k, a, b) => clamp((k - a) / (b - a), 0, 1);
const easeOut = (x) => 1 - (1 - x) * (1 - x) * (1 - x);
const easeInOut = (x) => x * x * (3 - 2 * x);
const easeBack = (x) => { const c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };

function resetRigPose(rig) {
  if (!rig) return;
  for (const l of rig.legs) l.rotation.set(0, 0, 0);
  for (const a of rig.arms) a.rotation.set(0, 0, 0);
  rig.body.rotation.set(0, 0, 0); rig.body.position.set(0, 0, 0); rig.body.scale.set(1, 1, 1);
  rig.head.rotation.set(0, 0, 0); if (rig.neck) rig.neck.rotation.set(0, 0, 0);
}

// ---------- start / update / finish ----------
function startPowerIntro() {
  const p = LOCAL_PLAYER, I = powerIntro;
  if (player !== p || I.active || !p.alive) return;
  if (p.heroT > 0) cleanupHeroPower();
  const kind = heroPowerKind(p.hero, p.skin), info = POWER_INFO[kind] || POWER_INFO.tiger;
  disposeIntroObjects();
  Object.assign(I, { active: true, t: 0, kind, info, freeze: !net.inRun && !br.active, face: p.face, hop: 0, swingDir: Math.random() < 0.5 ? -1 : 1, flags: {}, props: {}, handoff: null, ghostT: 0, sparkT: 0 });
  p.introT = POWER_INTRO_DUR; p.invuln = Math.max(p.invuln, POWER_INTRO_DUR + 0.35);
  p.vel.set(0, 0, 0); p.dashT = 0; p.autoMove = null; p.swingT = p.spinT = p.whipT = p.aimLock = 0;
  aimReticle.visible = false;
  buildIntroFx(p, info);
  (INTRO_SCRIPTS[kind]?.start || (() => {}))(I, p);
  showPowerCut(p, kind, info);
  AudioSys.sfx('introCharge'); AudioSys.sfx('cutin'); AudioSys.duck(0.3, POWER_INTRO_DUR + 0.2);
  if (XR.on) showBanner(info.title, info.sub, 2.4);
  if (touch.on && navigator.vibrate) navigator.vibrate([20, 60, 30]);
}
function updatePowerIntro(dt) {
  const p = player, I = powerIntro;
  if (!I.active || p !== LOCAL_PLAYER) { p.introT = 0; return; }
  I.t += dt; p.introT = Math.max(0.0001, POWER_INTRO_DUR - I.t);
  const k = Math.min(1, I.t / POWER_INTRO_DUR), info = I.info, script = INTRO_SCRIPTS[I.kind] || INTRO_SCRIPTS.tiger;
  p.vel.set(0, 0, 0); p.invuln = Math.max(p.invuln, 0.35); aimReticle.visible = false;
  p.face = I.face;
  const cur = p.root.rotation.y; p.root.rotation.y = cur + angDiff(cur, I.face) * Math.min(1, dt * 14);
  resetRigPose(p.rig);
  I.hop = 0;
  script.pose(p.rig, k, I.t, I, p);
  // Anticipation and release: squash while charging, stretch right before the power goes off.
  const base = heroScale(p.hero), squash = win(k, 0, 0.12) * (1 - win(k, 0.8, 0.9)), stretch = win(k, 0.82, 0.92) * (1 - win(k, 0.95, 1));
  const breathe = Math.sin(I.t * 16) * 0.012 * squash;
  p.root.scale.set(base * (1 + 0.07 * squash - 0.06 * stretch + breathe), base * (1 - 0.1 * squash + 0.13 * stretch - breathe), base * (1 + 0.07 * squash - 0.06 * stretch + breathe));
  p.root.position.set(p.pos.x + (I.jitter || 0), poolSwimY(p) + I.hop, p.pos.z);
  if (p.wMesh && I.hideWeapon) p.wMesh.visible = false;
  updateIntroFx(p, k, dt, info);
  script.tick?.(I, p, k, dt);
  // The speed lines and the spotlight follow the hero as the camera pushes in.
  if (!XR.on) { const s = toScreen(p.pos.x, 1.2, p.pos.z), el = $('powerCut'); el.style.setProperty('--cx', Math.round(s.x) + 'px'); el.style.setProperty('--cy', Math.round(s.y) + 'px'); }
  if (I.t >= POWER_INTRO_DUR) finishPowerIntro();
}
function finishPowerIntro() {
  const p = LOCAL_PLAYER, I = powerIntro, info = I.info;
  I.active = false; p.introT = 0; I.jitter = 0;
  const kind = I.kind;
  INTRO_SCRIPTS[kind]?.end?.(I, p);
  disposeIntroObjects();
  resetRigPose(p.rig); p.root.scale.setScalar(heroScale(p.hero)); p.root.position.y = poolSwimY(p);
  if (p.wMesh) p.wMesh.visible = true;
  powerCutRelease();
  releaseBurst(p, info);
  activateHeroPower();
  if (I.handoff) { scene.remove(I.handoff); disposeOwn(I.handoff); I.handoff = null; }
}
// Pulled out of the cinematic early (fell, left the room, went back to the yard): nothing fires.
function cancelPowerIntro() {
  const I = powerIntro;
  if (!I.active) return;
  const p = LOCAL_PLAYER;
  I.active = false; p.introT = 0; I.jitter = 0;
  if (I.handoff) { scene.remove(I.handoff); disposeOwn(I.handoff); I.handoff = null; }
  disposeIntroObjects();
  if (p.rig) { resetRigPose(p.rig); p.root.scale.setScalar(heroScale(p.hero)); p.rig.tigerMask.visible = p.hero === 'jorgito' && p.heroT > 0; }
  if (p.wMesh) p.wMesh.visible = true;
  powerCutHide();
}
function disposeIntroObjects() {
  const I = powerIntro;
  for (const o of I.objs) o.parent?.remove(o);
  for (const m of I.mats) m.dispose();
  I.objs = []; I.mats = [];
}
// Called every frame: keeps the cut-in in step with pauses and bails out if the hero can no longer pose.
function powerIntroFrame() {
  const I = powerIntro, el = $('powerCut');
  const paused = game.state === 'pause' || game.state === 'modal' || (Menu.active && !net.inRun);
  if (el._paused !== paused) { el._paused = paused; el.classList.toggle('paused', paused); }
  if (I.active && (!LOCAL_PLAYER.alive || !['play', 'pause', 'modal', 'hub'].includes(game.state))) cancelPowerIntro();
  introAuraTex.offset.y = -game.time * 1.4;
}
// The world holds still for the cinematic in single player.
function powerIntroFreezes() { return powerIntro.active && powerIntro.freeze; }

// ---------- common in-world effects ----------
function buildIntroFx(p, info) {
  const I = powerIntro, P = I.props;
  P.aura = introAdd(new THREE.Mesh(introAuraGeo, introMat({ map: introAuraTex, color: info.c1, opacity: 0 })));
  P.auraIn = introAdd(new THREE.Mesh(introAuraGeo, introMat({ map: introFadeTex, color: info.c3, opacity: 0 })));
  P.glyph = introAdd(new THREE.Mesh(introPlaneGeo, introMat({ map: introGlyphTex, color: info.c1, opacity: 0 })));
  P.glyph2 = introAdd(new THREE.Mesh(introPlaneGeo, introMat({ map: introGlyphTex, color: info.c3, opacity: 0 })));
  P.core = introAdd(introSprite(introGlowTex, info.c3, 0.1));
  P.rings = [0, 1, 2].map((i) => introAdd(new THREE.Mesh(introRingGeo, introMat({ color: i % 2 ? info.c3 : info.c1, opacity: 0 }))));
}
function updateIntroFx(p, k, dt, info) {
  const I = powerIntro, P = I.props, x = p.pos.x, z = p.pos.z, y0 = poolSwimY(p), sc = heroScale(p.hero);
  const grow = easeOut(win(k, 0, 0.3)), charge = win(k, 0.1, 0.9), out = 1 - win(k, 0.94, 1);
  P.aura.position.set(x, y0, z); P.aura.scale.set(sc * (0.75 + 0.25 * grow + Math.sin(I.t * 30) * 0.03), sc * grow * (1 + 0.35 * charge), sc * (0.75 + 0.25 * grow));
  P.aura.material.opacity = 0.55 * grow * out; P.aura.rotation.y += dt * 2.5;
  P.auraIn.position.set(x, y0, z); P.auraIn.scale.set(sc * 0.55, sc * grow * 0.9, sc * 0.55); P.auraIn.material.opacity = 0.35 * grow * out * (0.8 + Math.sin(I.t * 40) * 0.2);
  const gs = 4.6 * easeBack(win(k, 0, 0.32));
  P.glyph.position.set(x, y0 + 0.07, z); P.glyph.scale.set(gs, 1, gs); P.glyph.rotation.y += dt * (1.2 + charge * 3); P.glyph.material.opacity = 0.9 * win(k, 0, 0.15) * out;
  P.glyph2.position.set(x, y0 + 0.09, z); P.glyph2.scale.set(gs * 0.55, 1, gs * 0.55); P.glyph2.rotation.y -= dt * (2 + charge * 5); P.glyph2.material.opacity = 0.75 * win(k, 0.1, 0.25) * out;
  // The glow at the chest stays small while posing (the pose must read) and blooms right before the release.
  const cs = sc * (0.5 + charge * 0.7 + win(k, 0.84, 1) * 2.8) * (1 + Math.sin(I.t * 45) * 0.08);
  P.core.position.set(x, y0 + 1.15 * sc + I.hop, z); P.core.scale.set(cs, cs, 1); P.core.material.opacity = (0.45 + 0.45 * win(k, 0.84, 0.95)) * win(k, 0.05, 0.3) * out;
  P.rings.forEach((ring, i) => {
    const u = (I.t * 1.6 + i / 3) % 1;
    ring.position.set(x, y0 + u * 3 * sc, z); ring.scale.setScalar(sc * (1.7 - u * 1.1) * grow);
    ring.material.opacity = Math.sin(u * Math.PI) * 0.45 * grow * out;
  });
  // Sparks rushing in towards the hero's chest.
  I.sparkT -= dt;
  while (I.sparkT <= 0 && k < 0.92) {
    I.sparkT += 0.012;
    const a = Math.random() * TAU, r = rand(2.2, 3.6), h = rand(0.1, 2.6), ty = 1.15 * sc;
    const px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r, life = rand(0.22, 0.34);
    particle(px, h, pz, (x - px) / life, (ty - h) / life, (z - pz) / life, pick([info.c1, info.c3, '#ffffff']), rand(0.06, 0.13), life, 0, 0);
  }
}
function releaseBurst(p, info) {
  const x = p.pos.x, z = p.pos.z;
  shockRing(x, z, 7, 0.5, info.c1); shockRing(x, z, 4, 0.35, info.c3);
  burst(x, 1, z, [info.c1, info.c2, info.c3, '#ffffff'], 44, 9, 0.22, 0.8, -8, 7);
  // Pillar of light shooting up and fading.
  const mat = new THREE.MeshBasicMaterial({ map: introFadeTex, color: info.c3, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const pillar = new THREE.Mesh(introAuraGeo, mat); pillar.position.set(x, 0, z);
  addFx(pillar, 0.45, (o) => { const k = o.t / o.dur; pillar.scale.set(1 + k * 2.4, 1 + k * 3, 1 + k * 2.4); mat.opacity = 0.9 * (1 - k); });
  AudioSys.sfx('release'); addShake(0.45); hitstop = Math.max(hitstop, 0.05);
}

// ---------- the comic-book cut-in (DOM) ----------
function showPowerCut(p, kind, info) {
  if (XR.on) return;
  const el = $('powerCut'); clearTimeout(powerIntro.cutTimer);
  for (const [k, v] of [['--pc1', info.c1], ['--pc2', info.c2], ['--pc3', info.c3]]) el.style.setProperty(k, v);
  const s = toScreen(p.pos.x, 1.2, p.pos.z);
  el.style.setProperty('--cx', Math.round(s.x) + 'px'); el.style.setProperty('--cy', Math.round(s.y) + 'px');
  const skin = p.skin && p.skin !== 'base' ? HERO_SKIN_BY_ID[p.skin] : null;
  el.querySelector('.pc-name').textContent = HEROES[p.hero].name + (skin ? ` · ${skin.name}` : '');
  el.querySelector('.pc-title').textContent = info.title;
  el.querySelector('.pc-sub').textContent = info.sub;
  el.querySelector('.pc-icon').textContent = HERO_POWER_ICON[p.hero] || '⭐';
  const url = heroPortrait(p.hero, p.skin || 'base', p.weapon), img = el.querySelector('.pc-portrait');
  if (url) img.src = url;
  // Reset every class so the animations replay from the start (powerIntroFrame re-adds 'paused').
  el.className = url ? '' : 'noimg'; el._paused = false; void el.offsetWidth;
  el.classList.add('on');
}
function powerCutRelease() {
  const el = $('powerCut');
  el.classList.add('rel');
  clearTimeout(powerIntro.cutTimer);
  powerIntro.cutTimer = setTimeout(() => el.classList.remove('on', 'rel'), 650);
}
function powerCutHide() { clearTimeout(powerIntro.cutTimer); $('powerCut').classList.remove('on', 'rel'); }

// ---------- hero portraits for the cut-in, rendered once per look ----------
const heroPortraits = new Map();
const PORTRAIT_SIZE = 640;
let portraitKit = null;
function queueHeroPortrait(hero, skin, weapon) {
  if (XR.on || heroPortraits.has(`${hero}|${skin}|${weapon}`)) return;
  setTimeout(() => { if (!XR.on) heroPortrait(hero, skin, weapon); }, 350);
}
function heroPortrait(hero, skin = 'base', weapon = HERO_WEAPON_AFFINITY[hero]) {
  const key = `${hero}|${skin}|${weapon}`;
  if (heroPortraits.has(key)) return heroPortraits.get(key);
  let url = '';
  if (!XR.on) { try { url = renderHeroPortrait(hero, skin, weapon); } catch (err) { console.warn('portrait', err); } }
  heroPortraits.set(key, url);
  return url;
}
function portraitSetup() {
  if (portraitKit) return portraitKit;
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
  const key = new THREE.DirectionalLight('#ffffff', 2.4); key.position.set(3, 4, 5);
  const rimL = new THREE.DirectionalLight('#ffd166', 3); rimL.position.set(-4, 2.5, -3);
  s.add(new THREE.HemisphereLight('#fff4e0', '#5a3d2b', 1.4), key, rimL);
  const float = renderer.capabilities.isWebGL2 && renderer.extensions.has('EXT_color_buffer_float');
  const rt = new THREE.WebGLRenderTarget(PORTRAIT_SIZE, PORTRAIT_SIZE, { type: float ? THREE.FloatType : THREE.UnsignedByteType });
  portraitKit = { scene: s, cam, rim: rimL, rt, float };
  return portraitKit;
}
// A heroic pose for the portrait (the rig faces the camera, three-quarters towards the title).
function portraitPose(rig, hero, kind) {
  const [wa, fa] = rig.arms;
  wa.rotation.set(-1.75, 0, -0.25); fa.rotation.set(-0.35, 0, 0.45);
  rig.head.rotation.set(-0.05, 0.12, 0.06);
  if (kind === 'tiger') { rig.tigerMask.visible = true; wa.rotation.set(-2.2, 0, -0.7); fa.rotation.set(-2.2, 0, 0.7); rig.head.rotation.x = -0.2; }
  else if (kind === 'bsod') { wa.rotation.set(-1.45, 0, 0.78); fa.rotation.set(-1.45, 0, -0.78); rig.head.rotation.set(0.12, 0.25, 0); }
  else if (kind === 'sunray') { fa.rotation.set(-2.9, 0, 0.2); rig.head.rotation.x = -0.3; }
  else if (kind === 'shells') { fa.rotation.set(-3.0, 0, 0.12); wa.rotation.set(-0.6, 0, -0.3); }
  else if (kind === 'guitar') { fa.rotation.set(-1.1, 0, 0.9); wa.rotation.set(-0.8, 0, -0.35); }
  else if (kind === 'embarrass') { fa.rotation.set(-2.6, 0, 0.35); rig.head.rotation.x = -0.25; }
  else if (kind === 'pizza') { wa.rotation.set(-2.95, 0, -0.15); fa.rotation.set(0.2, 0, 0.9); }
  else if (kind === 'idol') { wa.rotation.set(-2.6, 0, -0.2); fa.rotation.set(0.3, 0, 0.95); }
  else if (kind === 'var') { wa.rotation.set(-1.9, 0, -0.3); fa.rotation.set(-1.9, 0, 0.3); }
}
const _acesLut = (() => {
  const lut = new Uint8ClampedArray(4096);
  for (let i = 0; i < 4096; i++) { const v = i / 4095; lut[i] = Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); }
  return lut;
})();
function renderHeroPortrait(hero, skin, weapon) {
  const kit = portraitSetup(), S = PORTRAIT_SIZE, kind = heroPowerKind(hero, skin);
  const rig = buildKid(heroLook(hero, skin));
  if (weapon && weapon !== 'bola' && !['bsod'].includes(kind)) rig.hand.add(weaponMesh(weapon));
  portraitPose(rig, hero, kind);
  rig.root.rotation.y = 0.5;
  kit.scene.add(rig.root);
  kit.rim.color.set((POWER_INFO[kind] || POWER_INFO.tiger).c1);
  kit.cam.position.set(0.25, 1.6, 4.1); kit.cam.lookAt(0.08, 1.22, 0);
  const prevTarget = renderer.getRenderTarget(), prevColor = renderer.getClearColor(new THREE.Color()), prevAlpha = renderer.getClearAlpha(), prevXr = renderer.xr.enabled;
  const buf = kit.float ? new Float32Array(S * S * 4) : new Uint8Array(S * S * 4);
  try {
    renderer.xr.enabled = false;
    renderer.setRenderTarget(kit.rt); renderer.setClearColor(0x000000, 0); renderer.clear(true, true, true);
    renderer.render(kit.scene, kit.cam);
    renderer.readRenderTargetPixels(kit.rt, 0, 0, S, S, buf);
  } finally {
    renderer.setRenderTarget(prevTarget); renderer.setClearColor(prevColor, prevAlpha); renderer.xr.enabled = prevXr;
    kit.scene.remove(rig.root);
    rig.root.traverse((o) => { if (o.isMesh && o.geometry && !o.geometry.userData.shared && !Object.values(SG).includes(o.geometry)) o.geometry.dispose(); });
  }
  // Linear light → ACES filmic (like the main view) → sRGB, flipped upright.
  const img = new ImageData(S, S), d = img.data, exp = renderer.toneMappingExposure / 0.6, scale = kit.float ? 1 : 1 / 255;
  let any = false;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const si = ((S - 1 - y) * S + x) * 4, di = (y * S + x) * 4, a = buf[si + 3] * scale;
    if (a <= 0.002) continue;
    any = true;
    const r0 = buf[si] * scale * exp, g0 = buf[si + 1] * scale * exp, b0 = buf[si + 2] * scale * exp;
    let r = 0.59719 * r0 + 0.35458 * g0 + 0.04823 * b0, g = 0.076 * r0 + 0.90834 * g0 + 0.01566 * b0, b = 0.0284 * r0 + 0.13383 * g0 + 0.83777 * b0;
    const fit = (v) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081);
    r = fit(r); g = fit(g); b = fit(b);
    const R = 1.60475 * r - 0.53108 * g - 0.07367 * b, G = -0.10208 * r + 1.10813 * g - 0.00605 * b, B = -0.00327 * r - 0.07276 * g + 1.07602 * b;
    d[di] = _acesLut[Math.round(clamp(R, 0, 1) * 4095)]; d[di + 1] = _acesLut[Math.round(clamp(G, 0, 1) * 4095)]; d[di + 2] = _acesLut[Math.round(clamp(B, 0, 1) * 4095)];
    d[di + 3] = Math.round(clamp(a, 0, 1) * 255);
  }
  if (!any) return '';
  const full = document.createElement('canvas'); full.width = full.height = S; full.getContext('2d').putImageData(img, 0, 0);
  // Downscale (anti-aliasing) and add a comic sticker outline: dark outside, white inside.
  const H = S / 2, pad = 14, out = document.createElement('canvas'); out.width = out.height = H + pad * 2;
  const small = document.createElement('canvas'); small.width = small.height = H;
  const sctx = small.getContext('2d'); sctx.imageSmoothingQuality = 'high'; sctx.drawImage(full, 0, 0, H, H);
  const octx = out.getContext('2d');
  const silhouette = (color, radius) => {
    const c = document.createElement('canvas'); c.width = c.height = H + pad * 2; const cx = c.getContext('2d');
    for (let i = 0; i < 24; i++) { const a = i * TAU / 24; cx.drawImage(small, pad + Math.cos(a) * radius, pad + Math.sin(a) * radius); }
    cx.globalCompositeOperation = 'source-in'; cx.fillStyle = color; cx.fillRect(0, 0, c.width, c.height);
    return c;
  };
  octx.drawImage(silhouette('#1b1320', 9), 0, 0);
  octx.drawImage(silhouette('#ffffff', 5), 0, 0);
  octx.drawImage(small, pad, pad);
  return out.toDataURL('image/png');
}

// ---------- per-hero poses and props ----------
function introNote(I, ch, x, y, z, color, size = 0.55) {
  const s = introAdd(introSprite(introCharTex(ch), color, size, THREE.NormalBlending));
  s.position.set(x, y, z); s.userData.v = { x: rand(-0.6, 0.6), y: rand(1.4, 2.2), z: rand(-0.3, 0.3), life: 0.9, t: 0 };
  (I.notes ||= []).push(s);
}
function tickNotes(I, dt) {
  for (const s of I.notes || []) {
    const v = s.userData.v; if (v.t >= v.life) continue;
    v.t += dt; s.position.x += v.x * dt; s.position.y += v.y * dt; s.position.z += v.z * dt;
    s.material.opacity = 1 - v.t / v.life; s.material.rotation = Math.sin(v.t * 9) * 0.3;
  }
}
function handWorld(p, out = new THREE.Vector3()) { p.rig.hand.getWorldPosition(out); return out; }
function once(I, key, k, at, fn) { if (k >= at && !I.flags[key]) { I.flags[key] = true; fn(); } }
function introFwd(I) { return { x: Math.sin(I.face), z: Math.cos(I.face), sx: Math.cos(I.face), sz: -Math.sin(I.face) }; }

const INTRO_SCRIPTS = {
  // Jorgito: crouches, then roars as the tiger mask pops on; claw slashes rip across the air.
  tiger: {
    pose(rig, k) {
      const a = easeOut(win(k, 0, 0.25)), r = easeBack(win(k, 0.55, 0.72));
      rig.body.rotation.x = 0.35 * a * (1 - r) - 0.12 * r;
      rig.arms[0].rotation.set(lerp(-0.9 * a, -2.35, r), 0, lerp(-0.55 * a, -1.0, r));
      rig.arms[1].rotation.set(lerp(-0.9 * a, -2.35, r), 0, lerp(0.55 * a, 1.0, r));
      rig.head.rotation.x = -0.45 * r + Math.sin(k * 90) * 0.04 * r;
      rig.legs[0].rotation.x = 0.35 * a * (1 - r); rig.legs[1].rotation.x = -0.25 * a * (1 - r);
    },
    tick(I, p, k) {
      once(I, 'mask', k, 0.55, () => { p.rig.tigerMask.visible = true; AudioSys.sfx('growl'); addShake(0.25); burst(p.pos.x, 1.7, p.pos.z, ['#e88324', '#3b2a1a', '#fff8e7'], 16, 4, 0.14, 0.4); });
      if (p.rig.tigerMask.visible) p.rig.tigerMask.scale.setScalar(1 + Math.max(0, 0.65 - k) * 2 + Math.sin(k * 60) * 0.03);
      for (const [i, at] of [[0, 0.6], [1, 0.67], [2, 0.74]].map(([i, at]) => [i, at])) once(I, 'claw' + i, k, at, () => introClaw(p, i));
    },
    end(I, p) { p.rig.tigerMask.scale.setScalar(1); },
  },
  // K-pop idol: two spins with the mic up, under a pink spotlight, then points at the crowd.
  idol: {
    start(I, p) { I.props.spot = introAdd(new THREE.Mesh(introConeGeo, introMat({ map: introFadeTex, color: '#ff77c8', opacity: 0 }))); },
    pose(rig, k) {
      rig.body.rotation.y = easeInOut(win(k, 0.08, 0.7)) * TAU * 2;
      rig.arms[0].rotation.set(-2.7, 0, -0.2);
      const point = win(k, 0.72, 0.82);
      rig.arms[1].rotation.set(lerp(0.3, -2.4, point), 0, lerp(0.95, 0.4, point));
      rig.legs[0].rotation.x = Math.sin(k * 40) * 0.3 * (1 - point);
    },
    tick(I, p, k, dt) {
      const s = I.props.spot; s.position.set(p.pos.x, 7, p.pos.z); s.scale.set(1.8, 7, 1.8); s.material.opacity = 0.55 * win(k, 0, 0.15) * (0.85 + Math.sin(k * 70) * 0.15);
      once(I, 'kpop', k, 0.1, () => AudioSys.sfx('kpop'));
      if (Math.random() < 0.5) particle(p.pos.x + rand(-1.6, 1.6), rand(0.5, 3), p.pos.z + rand(-1.6, 1.6), 0, 0.8, 0, pick(['#ff77c8', '#c77dff', '#ffd166', '#ffffff']), 0.1, 0.4, 0);
      if (Math.random() < dt * 7) introNote(I, pick(['♪', '♫', '★']), p.pos.x + rand(-0.8, 0.8), 1.8, p.pos.z, pick(['#ff77c8', '#c77dff', '#9be7ff']));
      tickNotes(I, dt);
    },
  },
  // Bee costume: wings flapping like mad while honey drips from the air.
  honey: {
    pose(rig, k, t) {
      const f = Math.sin(t * 34) * 0.45;
      rig.arms[0].rotation.set(-0.3, 0, -(1.1 + f)); rig.arms[1].rotation.set(-0.3, 0, 1.1 + f);
      rig.body.position.y = Math.abs(Math.sin(t * 17)) * 0.06; rig.head.rotation.z = Math.sin(t * 9) * 0.12;
    },
    tick(I, p, k) {
      once(I, 'buzz', k, 0.05, () => AudioSys.sfx('honey'));
      once(I, 'buzz2', k, 0.5, () => AudioSys.sfx('honey'));
      if (Math.random() < 0.6) particle(p.pos.x + rand(-2.2, 2.2), rand(2.5, 3.5), p.pos.z + rand(-2.2, 2.2), 0, -1, 0, pick(['#ffbe0b', '#f7c948', '#e09f3e']), rand(0.12, 0.2), 0.6, -9);
    },
  },
  // Skater: the board slides in, an ollie with a kickflip, then a clean landing.
  skate: {
    start(I, p) { I.props.board = introAdd(buildSkateboard()); I.props.board.scale.setScalar(0.75); },
    pose(rig, k, t, I) {
      const j = win(k, 0.35, 0.8); I.hop = Math.sin(j * Math.PI) * 1.1;
      rig.legs[0].rotation.x = -0.7 * Math.sin(j * Math.PI); rig.legs[1].rotation.x = -0.35 * Math.sin(j * Math.PI);
      rig.arms[0].rotation.set(-0.4, 0, -1.1); rig.arms[1].rotation.set(-0.4, 0, 1.1);
      rig.body.rotation.x = 0.15 * (1 - j);
    },
    tick(I, p, k) {
      const b = I.props.board, f = introFwd(I), slide = easeOut(win(k, 0, 0.3)), j = win(k, 0.35, 0.8);
      b.position.set(p.pos.x - f.x * 3 * (1 - slide), 0.12 + I.hop, p.pos.z - f.z * 3 * (1 - slide));
      b.rotation.set(0, I.face, j * TAU * 2);
      once(I, 'roll', k, 0.02, () => AudioSys.sfx('skate')); once(I, 'pop', k, 0.35, () => AudioSys.sfx('kick')); once(I, 'land', k, 0.8, () => { AudioSys.sfx('skate'); burst(p.pos.x, 0.2, p.pos.z, '#efe3c8', 10, 3, 0.16, 0.35); });
    },
  },
  // Pool outfit: the lifebuoy spins over the head while water splashes around.
  buoy: {
    start(I, p) { I.props.buoy = introAdd(buildLifebuoy()); },
    pose(rig, k) { rig.arms[0].rotation.set(-2.95, 0, -0.28); rig.arms[1].rotation.set(-2.95, 0, 0.28); rig.head.rotation.x = -0.15; },
    tick(I, p, k, dt) {
      const b = I.props.buoy, up = easeOut(win(k, 0, 0.3));
      b.position.set(p.pos.x, 0.4 + 2.35 * up + Math.sin(k * 30) * 0.05, p.pos.z); b.rotation.set(Math.PI / 2, 0, b.rotation.z + dt * 9);
      once(I, 's1', k, 0.2, () => AudioSys.sfx('splash')); once(I, 's2', k, 0.6, () => AudioSys.sfx('bubble'));
      if (Math.random() < 0.7) { const a = Math.random() * TAU; particle(p.pos.x + Math.sin(a) * 1.8, 0.1, p.pos.z + Math.cos(a) * 1.8, 0, rand(3, 5), 0, pick(['#4cc9f0', '#e0fbff', '#ffffff']), 0.12, 0.5); }
    },
  },
  // Japa: hands together for the dive while a shark fin circles in the water around him.
  'japa-base': {
    start(I, p) {
      I.props.water = introAdd(new THREE.Mesh(circGeo, introMat({ color: '#2699bd', opacity: 0, blending: THREE.NormalBlending })));
      const fin = new THREE.Mesh(SG.cone, M('#536c7d')); fin.scale.set(0.28, 0.6, 0.12); I.props.fin = introAdd(fin);
    },
    pose(rig, k) {
      const d = win(k, 0.75, 0.95);
      rig.arms[0].rotation.set(-3.05, 0, -0.1); rig.arms[1].rotation.set(-3.05, 0, 0.1);
      rig.body.rotation.x = 0.35 * d; rig.legs[0].rotation.x = 0.3 * (1 - d); rig.legs[1].rotation.x = 0.3 * (1 - d);
    },
    tick(I, p, k) {
      const w = I.props.water, f = I.props.fin, r = 2.3 * easeOut(win(k, 0, 0.3)), a = k * TAU * 2.2;
      w.position.set(p.pos.x, 0.05, p.pos.z); w.scale.setScalar(Math.max(0.01, r)); w.material.opacity = 0.6 * win(k, 0, 0.2);
      f.position.set(p.pos.x + Math.sin(a) * 1.6, 0.35, p.pos.z + Math.cos(a) * 1.6); f.rotation.set(0, a + Math.PI / 2, 0);
      if (Math.random() < 0.8) particle(f.position.x, 0.15, f.position.z, rand(-1, 1), rand(1.5, 3), rand(-1, 1), pick(['#e0fbff', '#4cc9f0', '#ffffff']), 0.1, 0.4);
      once(I, 'sp', k, 0.1, () => AudioSys.sfx('splash')); once(I, 'ch', k, 0.7, () => AudioSys.sfx('chomp'));
    },
  },
  // CrazyLeleo: arms up, five bees spiral out of his hands.
  bees: {
    start(I) { I.props.bees = Array.from({ length: 5 }, () => introAdd(buildBee())); },
    pose(rig, k, t) { const w = Math.sin(t * 20) * 0.15; rig.arms[0].rotation.set(-2.6 + w, 0, -0.75); rig.arms[1].rotation.set(-2.6 - w, 0, 0.75); rig.head.rotation.x = -0.25; },
    tick(I, p, k) {
      I.props.bees.forEach((b, i) => {
        const a = i * TAU / 5 + I.t * 7, r = 0.3 + easeOut(k) * 2, y = 1.9 + k * 1.2 + Math.sin(I.t * 14 + i) * 0.12;
        b.position.set(p.pos.x + Math.sin(a) * r, y, p.pos.z + Math.cos(a) * r); b.rotation.y = a + Math.PI / 2;
      });
      once(I, 'b1', k, 0.05, () => AudioSys.sfx('honey')); once(I, 'b2', k, 0.45, () => AudioSys.sfx('honey'));
    },
  },
  // Matheusinho: points the car key, the sedan answers with two headlight blinks and a bass drop.
  sedan: {
    start(I, p) {
      const key = new THREE.Group(); part('box', '#1b1b1b', 0.13, 0.05, 0.2, 0, 0, 0.12, key); part('box', '#c9d2d9', 0.035, 0.02, 0.18, 0, 0, 0.3, key);
      const led = part('sph', '#ff3b30', 0.025, 0.025, 0.025, 0, 0.03, 0.1, key); led.material = M('#ff3b30', { emissive: '#ff3b30', emissiveIntensity: 1 });
      I.props.key = introAdd(key, p.rig.hand); I.hideWeapon = true;
      I.props.lights = [-1, 1].map(() => introAdd(introSprite(introGlowTex, '#fff3b0', 0.1)));
    },
    pose(rig, k, t) {
      const press = (k > 0.33 && k < 0.38) || (k > 0.5 && k < 0.55) ? 0.12 : 0;
      rig.arms[0].rotation.set(-1.65 + press, 0, -0.1); rig.arms[1].rotation.set(-0.2, 0, 0.25);
      rig.head.rotation.x = Math.sin(t * 15) * 0.08 * win(k, 0.6, 0.7);
    },
    tick(I, p, k) {
      const f = introFwd(I), cx = p.pos.x - f.x * 2.6, cz = p.pos.z - f.z * 2.6;
      const blink = (k > 0.36 && k < 0.44) || (k > 0.53 && k < 0.61) ? 1 : 0;
      I.props.lights.forEach((l, i) => { const s = i ? 1 : -1; l.position.set(cx + f.sx * s * 0.8, 0.8, cz + f.sz * s * 0.8); l.scale.setScalar(blink ? 2.4 : 0.01); l.material.opacity = blink; });
      once(I, 'b1', k, 0.36, () => AudioSys.sfx('keyfob')); once(I, 'b2', k, 0.53, () => AudioSys.sfx('keyfob'));
      once(I, 'bass1', k, 0.65, () => { AudioSys.sfx('bass'); shockRing(p.pos.x, p.pos.z, 3, 0.3, '#70d6ff'); });
      once(I, 'bass2', k, 0.82, () => { AudioSys.sfx('bass'); shockRing(p.pos.x, p.pos.z, 4, 0.3, '#3a0ca3'); });
    },
    end(I) { I.hideWeapon = false; },
  },
  // Vitão: air guitar with a few chords, notes floating up.
  guitar: {
    pose(rig, k, t) {
      rig.arms[1].rotation.set(-1.05, 0, 0.95); rig.arms[0].rotation.set(-0.7 + Math.sin(t * 30) * 0.35, 0, -0.35);
      rig.body.rotation.z = Math.sin(t * 7) * 0.07; rig.head.rotation.x = 0.15 + Math.sin(t * 14) * 0.1;
    },
    tick(I, p, k, dt) {
      once(I, 'c1', k, 0.15, () => AudioSys.sfx('guitar')); once(I, 'c2', k, 0.55, () => AudioSys.sfx('guitar'));
      if (Math.random() < dt * 9) introNote(I, pick(['♪', '♫', '♬']), p.pos.x + rand(-0.6, 0.6), 1.6, p.pos.z + rand(-0.3, 0.3), pick(['#ffd166', '#fff8e7', '#f4a261']), 0.6);
      tickNotes(I, dt);
    },
  },
  // Bruno: blows the whistle, then draws the VAR screen in the air.
  var: {
    start(I, p) {
      const g = new THREE.Group(), mat = introMat({ color: '#ffdb2e', opacity: 0.95 });
      I.props.bars = [[0, 0.5, 1.6, 0.06], [0.8, 0, 0.06, 1.0], [0, -0.5, 1.6, 0.06], [-0.8, 0, 0.06, 1.0]].map(([x, y, w, h]) => { const b = new THREE.Mesh(SG.box, mat); b.userData.d = [x, y, w, h]; g.add(b); return b; });
      I.props.rect = introAdd(g);
    },
    pose(rig, k, t) {
      if (k < 0.45) { rig.arms[1].rotation.set(-2.35, 0, 0.5); rig.head.rotation.x = -0.12; rig.arms[0].rotation.set(-0.3, 0, -0.5); }
      else { const g = (k - 0.45) * 22; rig.arms[0].rotation.set(-1.75 + Math.sin(g) * 0.25, 0, -0.35 + Math.cos(g) * 0.3); rig.arms[1].rotation.set(-1.75 + Math.sin(g) * 0.25, 0, 0.35 - Math.cos(g) * 0.3); }
    },
    tick(I, p, k) {
      const f = introFwd(I), g = I.props.rect; g.position.set(p.pos.x + f.x * 1.3, 1.9, p.pos.z + f.z * 1.3); g.rotation.y = I.face;
      I.props.bars.forEach((b, i) => { const [x, y, w, h] = b.userData.d, u = win(k, 0.45 + i * 0.1, 0.55 + i * 0.1); b.position.set(x, y, 0); b.scale.set(w > h ? Math.max(0.001, w * u) : w, w > h ? h : Math.max(0.001, h * u), 0.06); });
      once(I, 'w', k, 0.06, () => AudioSys.sfx('whistle'));
      for (let i = 0; i < 4; i++) once(I, 'ui' + i, k, 0.47 + i * 0.1, () => AudioSys.sfx('ui'));
    },
  },
  // Thiagão: a huge breath in, face going red, steam from the ears, shaking before the outburst.
  embarrass: {
    start(I, p) {
      const red = new THREE.Mesh(SG.sph, introMat({ color: '#ff1f1f', opacity: 0, blending: THREE.NormalBlending, side: THREE.FrontSide }));
      red.scale.set(0.44, 0.42, 0.42); I.props.red = introAdd(red, p.rig.head);
    },
    pose(rig, k, t, I) {
      const inh = easeOut(win(k, 0.02, 0.6)), shake = win(k, 0.6, 0.95);
      rig.body.scale.set(1 + 0.12 * inh, 1 + 0.04 * inh, 1 + 0.16 * inh);
      rig.head.rotation.x = -0.32 * inh; rig.arms[0].rotation.set(0.15, 0, -0.4 * inh); rig.arms[1].rotation.set(0.15, 0, 0.4 * inh);
      I.jitter = Math.sin(t * 95) * 0.045 * shake;
    },
    tick(I, p, k) {
      I.props.red.material.opacity = 0.55 * win(k, 0.25, 0.75);
      once(I, 'gasp', k, 0.03, () => AudioSys.sfx('gasp'));
      if (k > 0.45 && Math.random() < 0.7) for (const s of [-1, 1]) { const f = introFwd(I); particle(p.pos.x + f.sx * s * 0.45, 2.05, p.pos.z + f.sz * s * 0.45, f.sx * s * 1.4, rand(1.5, 2.5), f.sz * s * 1.4, pick(['#ffffff', '#e9ecef', '#dee2e6']), rand(0.12, 0.22), 0.45, 1); }
    },
  },
  // Ber: twirls a little dough on one finger in a cloud of flour, the hand on the hip.
  pizza: {
    start(I) { I.props.dough = introAdd(buildPizzaDough()); I.hideWeapon = true; },
    pose(rig, k, t) { rig.arms[0].rotation.set(-2.95, 0, -0.18); rig.arms[1].rotation.set(0.25, 0, 0.95); rig.head.rotation.set(-0.2, 0, 0.08); rig.body.rotation.y = Math.sin(t * 5) * 0.1; },
    tick(I, p, k, dt) {
      const d = I.props.dough, h = handWorld(p), grow = 0.28 + easeOut(win(k, 0.5, 0.95)) * 0.3;
      d.position.set(h.x, h.y + 0.22 + grow * 0.3, h.z); d.scale.setScalar(grow); d.rotation.y += dt * 24; d.rotation.z = Math.sin(I.t * 8) * 0.15;
      once(I, 'p', k, 0.1, () => AudioSys.sfx('pizza'));
      if (Math.random() < 0.6) particle(p.pos.x + rand(-1.4, 1.4), rand(0.3, 2.4), p.pos.z + rand(-1.4, 1.4), rand(-0.5, 0.5), rand(0.2, 1), rand(-0.5, 0.5), pick(['#fffaf0', '#ffffff', '#f4e2bd']), rand(0.1, 0.22), 0.7, -0.5, 1.5);
    },
    end(I) { I.hideWeapon = false; },
  },
  // Luigi: crouch, then a fist-pumping jump while five green shells orbit him faster and faster.
  shells: {
    start(I) { I.props.shells = Array.from({ length: 5 }, () => { const s = introAdd(buildShell()); s.scale.setScalar(0.34); return s; }); },
    pose(rig, k, t, I) {
      const c = easeOut(win(k, 0, 0.2)) * (1 - win(k, 0.5, 0.55)), j = win(k, 0.52, 0.86), land = win(k, 0.86, 0.95);
      I.hop = Math.sin(j * Math.PI) * 1.35;
      rig.body.rotation.x = 0.28 * c;
      rig.arms[1].rotation.set(j > 0 ? -3.05 : 0.6 * c, 0, j > 0 ? 0.15 : 0.3 * c);
      rig.arms[0].rotation.set(j > 0 ? 0.55 : 0.6 * c, 0, j > 0 ? -0.35 : -0.3 * c);
      rig.legs[0].rotation.x = j > 0 && j < 1 ? -0.8 : 0.3 * c; rig.legs[1].rotation.x = j > 0 && j < 1 ? -0.25 : 0.2 * c;
      if (land > 0) { rig.arms[0].rotation.set(-0.6, 0, -1.1); rig.arms[1].rotation.set(-0.6, 0, 1.1); }
    },
    tick(I, p, k) {
      const spin = I.t * (4 + k * 10);
      I.props.shells.forEach((s, i) => {
        const a = spin + i * TAU / 5, r = 0.6 + easeOut(win(k, 0, 0.35)) * 1.1;
        s.position.set(p.pos.x + Math.sin(a) * r, 0.25 + k * 0.6 + Math.sin(I.t * 9 + i) * 0.1, p.pos.z + Math.cos(a) * r); s.rotation.y = -spin * 2;
      });
      if (Math.random() < 0.6) particle(p.pos.x + rand(-1.6, 1.6), rand(0.2, 1.2), p.pos.z + rand(-1.6, 1.6), 0, 1, 0, pick(['#8ce99a', '#2fb344', '#ffffff']), 0.08, 0.35, 0);
      once(I, 'hop', k, 0.52, () => AudioSys.sfx('hop'));
      once(I, 'sh', k, 0.2, () => AudioSys.sfx('shell'));
    },
  },
  // Shadow Pedro: arms crossed in a red chaos aura while his image glitches, then he throws the arms open.
  bsod: {
    pose(rig, k, t, I) {
      const open = easeBack(win(k, 0.82, 0.92));
      rig.arms[0].rotation.set(lerp(-1.45, -0.5, open), 0, lerp(0.8, -1.25, open)); rig.arms[1].rotation.set(lerp(-1.45, -0.5, open), 0, lerp(-0.8, 1.25, open));
      rig.head.rotation.set(lerp(0.28, -0.12, win(k, 0.6, 0.8)), 0, 0);
      I.jitter = Math.random() < 0.12 * win(k, 0.2, 0.9) ? rand(-0.12, 0.12) : 0;
      I.hideWeapon = open < 0.5;
    },
    tick(I, p, k, dt) {
      I.ghostT -= dt;
      if (I.ghostT <= 0 && k > 0.15) {
        I.ghostT = rand(0.05, 0.11);
        for (const [c, dx] of [['#ff2a6d', -0.12], ['#05d9e8', 0.12]]) { const g = ghostTrail(p.root, c, 0.12); g.mesh.position.x += dx + rand(-0.04, 0.04); }
      }
      if (Math.random() < dt * 14) introNote(I, Math.random() < 0.5 ? '0' : '1', p.pos.x + rand(-1.5, 1.5), rand(0.4, 1.6), p.pos.z + rand(-1, 1), pick(['#05d9e8', '#ffffff', '#ff2a6d']), 0.42);
      tickNotes(I, dt);
      once(I, 'g1', k, 0.25, () => AudioSys.sfx('glitch')); once(I, 'z', k, 0.55, () => AudioSys.sfx('zap')); once(I, 'g2', k, 0.82, () => AudioSys.sfx('glitch'));
    },
    end(I) { I.hideWeapon = false; },
  },
  // Matheus: looks up and opens his arms; the sun appears and its ray comes down onto his bald head.
  sunray: {
    cam: { zoom: 0.9, lift: 1.5 },
    start(I, p) { const rig = buildSunRig(); scene.add(rig); I.handoff = rig; I.sun = { t: -POWER_INTRO_DUR, angle: I.face, rig, intro: true }; },
    pose(rig, k) {
      const a = easeOut(win(k, 0.05, 0.6));
      rig.head.rotation.x = -0.6 * a; rig.arms[0].rotation.set(-2.5 * a, 0, -0.65 * a); rig.arms[1].rotation.set(-2.5 * a, 0, 0.65 * a);
    },
    tick(I, p, k, dt) {
      I.sun.t += dt; I.sun.k = k;
      updateSunRig(I.sun, p, 0, dt);
      once(I, 's', k, 0.1, () => AudioSys.sfx('sunray')); once(I, 'hit', k, 0.85, () => { AudioSys.sfx('zap'); burst(p.pos.x, 2.2, p.pos.z, ['#fff9db', '#ffd43b'], 14, 4, 0.12, 0.4); });
    },
  },
};
// Three orange claw marks slashing through the air in front of Jorgito.
function introClaw(p, i) {
  const f = introFwd(powerIntro), mat = new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending });
  const g = new THREE.Group();
  for (let j = -1; j <= 1; j++) { const b = new THREE.Mesh(SG.box, mat); b.scale.set(0.07, 1.5, 0.07); b.position.x = j * 0.24; g.add(b); }
  g.position.set(p.pos.x + f.x * 1.1, 1.4, p.pos.z + f.z * 1.1); g.rotation.set(0, powerIntro.face, (i % 2 ? -1 : 1) * 0.55);
  AudioSys.sfx('swing');
  addFx(g, 0.3, (o) => { const k = o.t / o.dur; g.scale.set(1, 0.3 + k * 1.2, 1); mat.opacity = 1 - k; });
}

// ---------- Matheus' sun: shared by the cinematic, the power and the teammates' view ----------
function buildSunRig() {
  const g = new THREE.Group(), own = (m) => { m.userData.ownMat = true; return m; };
  const sun = new THREE.Group(); g.add(sun);
  const disc = own(new THREE.Mesh(SG.sph, new THREE.MeshBasicMaterial({ color: '#ffd84d' }))); sun.add(disc);
  const core = own(new THREE.Mesh(SG.sph, new THREE.MeshBasicMaterial({ color: '#fffbe6' }))); core.scale.setScalar(0.72); core.position.z = 0.4; sun.add(core);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: introGlowTex, color: '#ffc21a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.set(7, 7, 1); sun.add(halo);
  const rays = new THREE.Group(); sun.add(rays);
  const rayMat = new THREE.MeshBasicMaterial({ color: '#ffd43b', transparent: true, opacity: 0.9, depthWrite: false });
  for (let i = 0; i < 12; i++) { const a = i * TAU / 12, r = own(new THREE.Mesh(SG.cone, rayMat)); r.scale.set(0.16, i % 2 ? 0.6 : 0.95, 0.16); r.position.set(Math.sin(a) * 1.7, Math.cos(a) * 1.7, 0); r.rotation.z = -a; rays.add(r); }
  const beamMat = new THREE.MeshBasicMaterial({ color: '#fff9db', transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
  const glowMat = new THREE.MeshBasicMaterial({ color: '#ffd43b', transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending });
  const beam = new THREE.Group(); g.add(beam);
  const bCore = own(new THREE.Mesh(SG.cyl, beamMat)), bGlow = own(new THREE.Mesh(SG.cyl, glowMat)); beam.add(bCore, bGlow);
  const ray = new THREE.Group(); g.add(ray);
  const tilt = new THREE.Group(); ray.add(tilt);
  const rCore = own(new THREE.Mesh(SG.box, beamMat)), rGlow = own(new THREE.Mesh(SG.box, glowMat)); tilt.add(rCore, rGlow);
  const shine = new THREE.Sprite(new THREE.SpriteMaterial({ map: introGlowTex, color: '#fff9db', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); g.add(shine);
  halo.userData.ownMat = shine.userData.ownMat = true;
  g.userData = { sun, rays, halo, beam, bCore, bGlow, ray, tilt, rCore, rGlow, shine };
  return g;
}
const _sunDir = new THREE.Vector3(), _sunUp = new THREE.Vector3(0, 1, 0);
// s: { t, angle, k? }; t < 0 while the cinematic is still running (the beam is still coming down).
function updateSunRig(s, who, reach, dt) {
  const u = s.rig.userData, x = who.pos.x, z = who.pos.z, headY = SUNRAY.headY * heroScale(who.hero || 'matheus');
  const appear = s.intro ? easeOut(win(s.k || 0, 0.05, 0.5)) : Math.min(1, (s.t + 0.6) / 0.3);
  const sx = x + 1.5, sy = lerp(12, 7, appear), sz = z;
  u.sun.position.set(sx, sy, sz); u.sun.scale.setScalar(Math.max(0.01, appear) * (1 + Math.sin(game.time * 6) * 0.04));
  u.rays.rotation.z += dt * 0.9; u.sun.lookAt(camera.position);
  // The beam comes down from the sun onto the bald head.
  const down = s.intro ? easeInOut(win(s.k || 0, 0.45, 0.85)) : 1;
  _sunDir.set(x - sx, headY - sy, z - sz); const L = _sunDir.length() * down; _sunDir.normalize();
  u.beam.visible = down > 0.01;
  u.beam.position.set(sx + _sunDir.x * L / 2, sy + _sunDir.y * L / 2, sz + _sunDir.z * L / 2);
  u.beam.quaternion.setFromUnitVectors(_sunUp, _sunDir);
  const flick = 1 + Math.sin(game.time * 47) * 0.08;
  u.bCore.scale.set(0.09 * flick, Math.max(0.01, L), 0.09 * flick); u.bGlow.scale.set(0.3 * flick, Math.max(0.01, L), 0.3 * flick);
  // The shine on the head, then the reflected ray swept around by the spin.
  const shineK = s.intro ? win(s.k || 0, 0.8, 1) : 1;
  u.shine.position.set(x, headY + 0.1, z); u.shine.scale.setScalar((0.6 + shineK * 1.6) * flick); u.shine.material.opacity = shineK;
  const spinning = !s.intro && s.t >= SUNRAY.windup && reach > 0;
  u.ray.visible = spinning;
  if (spinning) {
    const len = reach, drop = headY - 0.9;
    u.ray.position.set(x, headY, z); u.ray.rotation.set(0, s.angle, 0); u.tilt.rotation.x = Math.atan2(drop, len);
    u.rCore.position.z = len / 2; u.rCore.scale.set(0.15 * flick, 0.15 * flick, len);
    u.rGlow.position.z = len / 2; u.rGlow.scale.set(0.65 * flick, 0.5 * flick, len);
    for (let i = 0; i < 3; i++) { const d = rand(1, len); particle(x + Math.sin(s.angle) * d, headY - drop * d / len, z + Math.cos(s.angle) * d, rand(-0.5, 0.5), rand(0.5, 1.5), rand(-0.5, 0.5), pick(['#fff9db', '#ffd43b', '#ff922b']), rand(0.08, 0.16), 0.3, 0); }
  }
}

// ---------- the Windows-style blue screen (DOM) ----------
let bsodQr = '';
function bsodOverlay(on) {
  const el = $('bsod');
  if (!on) { el.classList.remove('on', 'tear'); return; }
  if (XR.on) { showBanner(':( TELA AZUL', 'Código de parada: CHAOS_CONTROL_FAILURE', 2); return; }
  if (!bsodQr) {
    const c = document.createElement('canvas'); c.width = c.height = 29; const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 29, 29); ctx.fillStyle = '#0078d7';
    for (let y = 0; y < 29; y++) for (let x = 0; x < 29; x++) if (Math.random() < 0.45) ctx.fillRect(x, y, 1, 1);
    for (const [x, y] of [[0, 0], [22, 0], [0, 22]]) { ctx.fillRect(x, y, 7, 7); ctx.fillStyle = '#fff'; ctx.fillRect(x + 1, y + 1, 5, 5); ctx.fillStyle = '#0078d7'; ctx.fillRect(x + 2, y + 2, 3, 3); }
    bsodQr = c.toDataURL();
    el.querySelector('.bs-qr').style.backgroundImage = `url(${bsodQr})`;
  }
  $('bsodPct').textContent = '0';
  el.classList.remove('tear'); void el.offsetWidth; el.classList.add('on');
}
function bsodOverlayUpdate(s) {
  if (XR.on) return;
  const k = Math.min(1, s.t / BSOD.screen), pct = k >= 1 ? 100 : [0, 0, 7, 13, 21, 21, 38, 54, 62, 77, 85, 100][Math.floor(k * 11)];
  if (pct !== s.pct) { s.pct = pct; $('bsodPct').textContent = String(pct); }
  if (!s.tear && s.t >= BSOD.screen) { s.tear = true; $('bsod').classList.add('tear'); }
  if (s.t >= BSOD.screen + 0.5) $('bsod').classList.remove('on');
}

// ---------- a teammate's activation, as seen on the other machines ----------
function remoteIntroUpdate(av, kind, dt) {
  const info = POWER_INFO[kind] || POWER_INFO.tiger;
  if (!av.intro) {
    const aura = new THREE.Mesh(introAuraGeo, new THREE.MeshBasicMaterial({ map: introAuraTex, color: info.c1, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    const glyph = new THREE.Mesh(introPlaneGeo, new THREE.MeshBasicMaterial({ map: introGlyphTex, color: info.c1, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    scene.add(aura, glyph); av.intro = { aura, glyph, t: 0, info };
  }
  const R = av.intro, k = Math.min(1, (R.t += dt) / POWER_INTRO_DUR), y = av.root.position.y;
  R.aura.position.set(av.pos.x, y, av.pos.z); R.aura.scale.set(0.9, easeOut(win(k, 0, 0.3)) * 1.2, 0.9); R.aura.material.opacity = 0.5 * win(k, 0, 0.2); R.aura.rotation.y += dt * 2.5;
  const gs = 4 * easeBack(win(k, 0, 0.3)); R.glyph.position.set(av.pos.x, 0.07, av.pos.z); R.glyph.scale.set(gs, 1, gs); R.glyph.rotation.y += dt * 3; R.glyph.material.opacity = 0.8 * win(k, 0, 0.15);
  av.rig.arms[0].rotation.set(-2.6, 0, -0.6); av.rig.arms[1].rotation.set(-2.6, 0, 0.6);
  if (Math.random() < 0.8) { const a = Math.random() * TAU, r = 2.6; particle(av.pos.x + Math.sin(a) * r, rand(0.3, 2.2), av.pos.z + Math.cos(a) * r, -Math.sin(a) * r / 0.3, 0, -Math.cos(a) * r / 0.3, pick([info.c1, info.c3, '#ffffff']), 0.1, 0.3, 0, 0); }
}
function remoteIntroEnd(av) {
  const R = av.intro; if (!R) return;
  for (const o of [R.aura, R.glyph]) { scene.remove(o); o.material.dispose(); }
  if (av.alive) { shockRing(av.pos.x, av.pos.z, 5, 0.4, R.info.c1); burst(av.pos.x, 1, av.pos.z, [R.info.c1, R.info.c3, '#ffffff'], 24, 7, 0.2, 0.6); }
  av.intro = null;
}

// ---------- camera: push in on the hero and swing round while the power charges ----------
const _introUp = new THREE.Vector3(0, 1, 0), _introLook = new THREE.Vector3();
function updateIntroCam(dt) {
  const I = powerIntro, on = I.active && !XR.on, k = on ? Math.min(1, I.t / POWER_INTRO_DUR) : 0;
  // Some poses need more of the sky in the frame (Matheus' sun): their script widens the shot.
  const sc = on ? INTRO_SCRIPTS[I.kind]?.cam || {} : {};
  // A slightly low look target keeps the hero above the cut-in band, in the upper middle of the screen.
  const zoom = on ? Math.max(sc.zoom || 0, I.freeze ? lerp(0.6, 0.5, k) : 0.74) : 1, swing = on ? I.swingDir * (0.06 + 0.34 * easeInOut(k)) : 0, lift = on ? sc.lift ?? -0.2 : 0;
  const rate = on ? 7 : 5;
  introCam.zoom = damp(introCam.zoom, zoom, rate, dt); introCam.swing = damp(introCam.swing, swing, rate, dt); introCam.lift = damp(introCam.lift, lift, rate, dt);
}
// Applied to the camera's offset from its target (a scratch vector).
function introCamOffset(off) {
  if (Math.abs(introCam.zoom - 1) < 0.001 && Math.abs(introCam.swing) < 0.001) return off;
  return off.multiplyScalar(introCam.zoom).applyAxisAngle(_introUp, introCam.swing);
}
// Where the camera looks: a little above the ground during the cinematic, so the hero is in the middle.
function introCamLook(target) { return Math.abs(introCam.lift) > 0.001 ? _introLook.copy(target).setY(target.y + introCam.lift) : target; }
