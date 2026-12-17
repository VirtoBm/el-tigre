// ================= hub: Pátio de Treino (training yard inspired by Hades) =================
// The player walks around a 3D yard: heroes stand on pedestals (west), weapons on stands (east),
// the Cofrinho da Vó upgrades sit on tables (south), the wardrobe sells/equips skins and a dummy
// lets you test the loadout. The carpet leads north to the Sala das Fases, where each story phase is
// started; the multiplayer totem (rooms with friends, battle royale against bots) stands east of the carpet.
const HUB_CAM_OFF = new THREE.Vector3(0, 35, 24.5);
const HUB_THEME = { name: 'Pátio de Treino', tiles: ['#d9ab7b', '#c69466'], accent: '#a8473a', walls: ['#f6e7c8', '#f2c14e', '#e9a07a', '#fff1d0', '#a7c957', '#f4978e'] };
const HUB_SPAWN = { x: 0, z: 2.4 };
const HUB_HERO_ORDER = ['jorgito', 'crazyleleo', 'japa', 'matheusinho', 'vitao', 'bruno', 'thiagao', 'ber', 'luigi', 'shadowpedro', 'matheus'];
const HUB_UPGRADE_X = [-8.6, -5.8, -3.0, 3.0, 5.8, 8.6];
const HUB_DUMMY = { x: 7.6, z: -7.2 };
const HUB_RADIO = { x: -4.7, z: 2.4 };
const HUB_BR_PAD = { x: 7.9, z: -1.4 };
const hub = { mode: 'patio', pads: [], stations: [], pickables: [], heroStatues: {}, weaponStands: {}, upgradeItems: {}, wardrobe: null, nearest: null, pendingStation: null, pendingT: 0, dummyRespawn: 1.4, hudKey: '', hudT: 0, touchId: null };
const _hubRay = new THREE.Raycaster(), _hubNdc = new THREE.Vector2(), _hubGround = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), _hubPoint = new THREE.Vector3();

// Decorative hub props skip the shadow pass to keep the yard as cheap to render as a combat room.
function noShadow(root) { root.traverse((o) => { if (o.isMesh) o.castShadow = false; }); return root; }
function disposeObject(root) {
  root.traverse((o) => {
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    if (o.userData.ownMat && o.material) for (const m of [].concat(o.material)) m.dispose();
  });
}

// ---------- stations ----------
function addStation(o) {
  const st = { r: 1.9, near: false, lx: o.x, lz: o.z, ...o };
  st.label = makeLabel('', st.lx, st.labelY, st.lz);
  st.label.el.classList.add('station', 'station-' + st.kind);
  st.label.el.addEventListener('click', (event) => { event.stopPropagation(); AudioSys.init(); goToStation(st); });
  if (st.pick) { st.pick.traverse((obj) => { obj.userData.station = st; }); hub.pickables.push(st.pick); }
  st.render = () => {
    st.label.el.innerHTML = st.html(st.near); st.label.el.classList.toggle('near', st.near);
    // Stations approached from the north show their details beside the item so the hero stays visible.
    const side = st.near && st.nearAnchor;
    st.label.anchor = side ? st.nearAnchor : 'top'; st.label.y = side ? st.nearY : st.labelY;
    st.label.clamp = st.near;
  };
  st.render();
  hub.stations.push(st);
  return st;
}
function refreshHubLabels() { for (const st of hub.stations) st.render(); hub.hudKey = ''; }
function goToStation(st) {
  if (game.state !== 'hub' || specialLocksMovement(player.specialKind, player.heroT)) return;
  player.autoMove = { x: st.ax, z: st.az };
  hub.pendingStation = st.kind === 'gate' ? null : st; hub.pendingT = 6;
}
function interactStation(st) {
  if (!st.action) return;
  AudioSys.init();
  st.action();
}
const keyHint = (verb) => `<span class="key">E</span><span class="key pad">A</span>${verb}`;

// ---------- world ----------
function brazier(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); world.group.add(g);
  mk(CYL(0.12, 0.2, 1.1, 8), '#3b2a1a', 0, 0.55, 0, g);
  mk(CYL(0.42, 0.25, 0.3, 10), '#6b4226', 0, 1.2, 0, g);
  const flame = mk(CONE(0.3, 0.75, 7), M('#ff9f1c', { emissive: '#ff6b00', emissiveIntensity: 1.2 }), 0, 1.72, 0, g, false);
  const core = mk(CONE(0.16, 0.45, 6), M('#ffe066', { emissive: '#ffd166', emissiveIntensity: 1.3 }), 0, 1.62, 0, g, false);
  flame.userData.live = core.userData.live = true; bakeStatic(g);
  world.animated.push((t, dt) => {
    const k = Math.sin(t * 13 + x * 3 + z) * 0.12;
    flame.scale.set(1 - k * 0.5, 1 + k, 1 - k * 0.5); core.scale.y = 1 - k;
    if (Math.random() < dt * 9) particle(x + rand(-0.15, 0.15), 1.95, z + rand(-0.15, 0.15), rand(-0.3, 0.3), rand(1.5, 2.6), rand(-0.3, 0.3), pick(['#ffb703', '#ff6b00', '#ffd166']), 0.07, 0.6, 0.5, 0.5);
  });
  addCircle(x, z, 0.42);
}
function buildHubPath() {
  const g = new THREE.Group(), len = 16, cz = -D + len / 2; world.group.add(g);
  mk(BOX(2.6, 0.05, len), '#8c2f39', 0, 0.03, cz, g, false);
  for (const s of [-1, 1]) mk(BOX(0.16, 0.06, len), '#e0a943', s * 1.38, 0.035, cz, g, false);
  const arrow = M('#ffd166', { emissive: '#ffb703', emissiveIntensity: 0.55 });
  for (const z of [-9.2, -5.6, -2, 1.4]) for (const s of [-1, 1]) {
    const bar = mk(BOX(0.95, 0.04, 0.18), arrow, s * 0.32, 0.07, z, g, false);
    bar.rotation.y = s * 0.7;
  }
  bakeStatic(g);
  for (const z of [-8.6, -3.6, 1.2]) for (const s of [-1, 1]) brazier(s * 2.4, z);
}
function buildPiggyBank() {
  const g = new THREE.Group(), pink = '#ff8fab', dark = '#c9184a';
  mk(CYL(1.25, 1.35, 0.35, 20), '#e9dcc3', 0, 0.175, 0, g);
  mk(CYL(1.27, 1.27, 0.06, 20), '#d4a017', 0, 0.37, 0, g);
  const body = new THREE.Group(); body.position.y = 1.45; g.add(body);
  part('sph', pink, 0.95, 0.82, 1.1, 0, 0, 0, body);
  const snout = part('cyl', '#ff9fb8', 0.34, 0.2, 0.34, 0, -0.05, 1.08, body); snout.rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) {
    part('sph', dark, 0.06, 0.09, 0.04, s * 0.12, -0.05, 1.19, body);
    part('sph', '#1b1b1b', 0.09, 0.11, 0.06, s * 0.36, 0.3, 0.86, body);
    const ear = part('cone', pink, 0.22, 0.32, 0.12, s * 0.48, 0.78, 0.45, body); ear.rotation.z = -s * 0.35;
    for (const z of [-0.5, 0.5]) part('cyl', pink, 0.18, 0.5, 0.18, s * 0.52, -0.78, z, body);
  }
  part('box', '#3b2a1a', 0.5, 0.06, 0.12, 0, 0.82, 0, body);
  const coin = part('cyl', M('#ffd166', { metalness: 0.6, roughness: 0.3 }), 0.2, 0.04, 0.2, 0, 0.98, 0, body); coin.rotation.x = Math.PI / 2;
  const tail = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.035, 6, 12, 4.8), M(pink)); tail.position.set(0, 0.15, -1.1); body.add(tail);
  return bakeStatic(g);
}
function upgradeItemMesh(id) {
  const g = new THREE.Group();
  if (id === 'vida') {
    part('cyl', '#3d3d3d', 0.36, 0.34, 0.36, 0, 0, 0, g); part('cyl', '#5b2f1a', 0.32, 0.04, 0.32, 0, 0.17, 0, g);
    for (let i = 0; i < 10; i++) part('sph', '#7b3f1d', 0.07, 0.05, 0.05, rand(-0.2, 0.2), 0.2, rand(-0.2, 0.2), g);
    for (const s of [-1, 1]) part('box', '#3d3d3d', 0.12, 0.05, 0.08, s * 0.42, 0.08, 0, g);
  } else if (id === 'forca') {
    part('cyl', M('#fff8e7', { transparent: true, opacity: 0.45 }), 0.2, 0.5, 0.2, 0, 0, 0, g);
    part('cyl', '#ffe066', 0.17, 0.4, 0.17, 0, -0.04, 0, g);
    part('cyl', '#e63946', 0.025, 0.42, 0.025, 0.08, 0.3, 0, g).rotation.z = -0.3;
    part('sph', '#ffd60a', 0.09, 0.09, 0.32, -0.28, 0.24, 0, g).rotation.x = 0.6;
  } else if (id === 'dash') {
    part('box', '#f8f9fa', 0.3, 0.2, 0.55, 0, 0, 0, g); part('box', '#e63946', 0.32, 0.07, 0.58, 0, -0.12, 0, g);
    part('box', '#1d3fbb', 0.31, 0.06, 0.2, 0, 0.08, 0.12, g); part('box', '#f8f9fa', 0.28, 0.22, 0.22, 0, 0.16, -0.16, g);
  } else if (id === 'reza') {
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; part('sph', '#c77dff', 0.055, 0.055, 0.055, Math.cos(a) * 0.3, Math.sin(a) * 0.3 + 0.08, 0, g); }
    part('box', '#d4a017', 0.05, 0.28, 0.04, 0, -0.36, 0, g); part('box', '#d4a017', 0.18, 0.05, 0.04, 0, -0.3, 0, g);
  } else if (id === 'sorte') {
    const coin = part('cyl', M('#ffd166', { metalness: 0.6, roughness: 0.3 }), 0.34, 0.07, 0.34, 0, 0, 0, g); coin.rotation.x = Math.PI / 2;
    for (const [x, y] of [[-0.07, 0.05], [0.07, 0.05], [0, -0.07]]) part('sph', '#2a9d50', 0.08, 0.08, 0.03, x, y, 0.05, g);
  } else if (id === 'trompo') {
    const top = trompoMesh(); top.scale.setScalar(1.2); g.add(top);
  }
  return bakeStatic(g);
}
function weaponDisplay(id) {
  const g = new THREE.Group();
  if (id === 'bola') { const ball = new THREE.Mesh(ballGeo, ballMat); ball.scale.setScalar(0.34); ball.castShadow = true; g.add(ball); return g; }
  const weapon = weaponShowMesh(id);
  if (id === 'lata') { weapon.scale.setScalar(0.95); weapon.position.set(0, -0.33, -0.33); }
  else if (id === 'vara') { weapon.rotation.set(-1.15, 0, 0); weapon.scale.setScalar(0.85); weapon.position.set(0, -0.55, -0.45); }
  else { weapon.rotation.x = -Math.PI / 2; weapon.scale.multiplyScalar(1.1); weapon.position.y = -0.42; }
  g.add(weapon);
  return bakeStatic(g);
}

// ---------- heroes ----------
function buildHeroStatue(id) {
  const statue = hub.heroStatues[id];
  if (statue.rig) { statue.holder.remove(statue.rig.root); disposeObject(statue.rig.root); }
  const rig = buildKid(heroLook(id, meta.equippedSkins?.[id] || 'base'));
  ownMaterials(rig.root); noShadow(rig.root); rig.root.scale.setScalar(heroScale(id));
  statue.holder.add(rig.root); statue.rig = rig;
}
function animateStatue(statue, t) {
  const { rig, id } = statue; if (!rig || !statue.holder.visible) return;
  const ph = t * 1.6 + statue.phase;
  if (id === 'japa') animJapa(rig, 0.6, ph * 1.6);
  else if (id === 'bruno') animSamba(rig, 0.35, ph * 1.4);
  else if (id === 'thiagao') animThiagao(rig, 0.2, ph);
  else animHero(id, rig, id === 'vitao' ? 0.1 : 0.15, ph * (id === 'vitao' ? 0.6 : 1.2));
  rig.head.rotation.y = Math.sin(t * 0.9 + statue.phase) * 0.25;
}
function heroStationHtml(id, near) {
  const hero = HEROES[id], selected = meta.hero === id, w = WEAPONS[HERO_WEAPON_AFFINITY[id]];
  const badge = selected ? '<span class="pill">EM CAMPO</span>' : '';
  if (!near) return `${badge}${hero.name}`;
  return `<span class="ic">${HERO_POWER_ICON[id]}</span><b>${hero.name}</b><div class="st-desc">${hero.desc}</div><div class="st-aff">Afinidade: ${w.icon} ${w.name} · +${Math.round(WEAPON_AFFINITY_BONUS * 100)}% dano básico</div>${selected ? `${badge} ${keyHint('ver visual')}` : keyHint('ver e escolher')}`;
}
function buildHeroGallery() {
  HUB_HERO_ORDER.forEach((id, i) => {
    // Eleven pedestals in one column along the west wall; the last ends just north-west of the first Cofrinho table.
    const x = -12.7, z = -9.0 + i * 1.64;
    const g = new THREE.Group(); g.position.set(x, 0, z); world.group.add(g);
    mk(CYL(0.7, 0.77, 0.45, 18), '#e9dcc3', 0, 0.225, 0, g);
    mk(CYL(0.72, 0.72, 0.06, 18), '#d4a017', 0, 0.47, 0, g);
    const glow = new THREE.Mesh(ringGeo, basicMat('#ffd166', 0.3)); glow.userData.ownMat = true; glow.scale.setScalar(0.66); glow.position.y = 0.52; g.add(glow);
    const holder = new THREE.Group(); holder.position.y = 0.5; holder.rotation.y = 1.05; holder.userData.live = true; g.add(holder);
    bakeStatic(g);
    addCircle(x, z, 0.76);
    hub.heroStatues[id] = { id, group: g, holder, glow, rig: null, phase: i * 0.9 };
    buildHeroStatue(id);
    addStation({ kind: 'hero', id, x, z, ax: x + 1.6, az: z, r: 1.7, labelY: 3.3, pick: g, html: (near) => heroStationHtml(id, near), action: () => openHeroPick(id) });
  });
  world.animated.push((t) => {
    for (const id in hub.heroStatues) {
      const statue = hub.heroStatues[id];
      animateStatue(statue, t);
      statue.glow.material.opacity = meta.hero === id ? 0.65 + Math.sin(t * 4) * 0.25 : 0.25;
    }
  });
}

// ---------- weapons ----------
function weaponStationHtml(id, near) {
  const w = WEAPONS[id], equipped = meta.weapon === id, affinity = HERO_WEAPON_AFFINITY[meta.hero] === id;
  const badge = equipped ? '<span class="pill">EQUIPADA</span>' : '';
  if (!near) return `${badge}${w.icon} ${w.name}${affinity ? ' <span class="star">★</span>' : ''}`;
  return `<span class="ic">${w.icon}</span><b>${w.name}</b><div class="st-desc">${w.desc}</div>${affinity ? `<div class="st-aff on">★ Afinidade com ${heroDisplayName(meta.hero)}: +${Math.round(WEAPON_AFFINITY_BONUS * 100)}% dano básico</div>` : ''}${equipped ? badge : keyHint('equipar')}`;
}
function buildArsenal() {
  Object.keys(WEAPONS).filter((id) => !WEAPONS[id].hidden).forEach((id, i) => {
    // Eleven stands in one column along the east wall.
    const x = 12.7, z = -9.0 + i * 1.7;
    const g = new THREE.Group(); g.position.set(x, 0, z); world.group.add(g);
    mk(BOX(0.95, 0.9, 0.95), '#7a4a2a', 0, 0.45, 0, g);
    mk(BOX(1.05, 0.08, 1.05), '#d4a017', 0, 0.93, 0, g);
    for (const s of [-1, 1]) mk(BOX(0.08, 1.9, 0.08), '#5a3620', s * 0.4, 1.4, -0.4, g);
    mk(BOX(0.88, 0.08, 0.08), '#5a3620', 0, 2.35, -0.4, g);
    const glow = new THREE.Mesh(ringGeo, basicMat('#ffd166', 0.3)); glow.userData.ownMat = true; glow.scale.setScalar(0.5); glow.position.y = 0.98; g.add(glow);
    const holder = new THREE.Group(); holder.position.y = 1.6; holder.userData.live = true; g.add(holder);
    bakeStatic(g);
    holder.add(noShadow(weaponDisplay(id)));
    addCircle(x, z, 0.62);
    hub.weaponStands[id] = { holder, glow, phase: i };
    addStation({ kind: 'weapon', id, x, z, ax: x - 1.55, az: z, r: 1.75, labelY: 2.8, pick: g, html: (near) => weaponStationHtml(id, near), action: () => chooseHubWeapon(id) });
  });
  world.animated.push((t) => {
    for (const id in hub.weaponStands) {
      const stand = hub.weaponStands[id];
      stand.holder.rotation.y = t * 1.1 + stand.phase;
      stand.holder.position.y = 1.6 + Math.sin(t * 2 + stand.phase) * 0.08;
      stand.glow.material.opacity = meta.weapon === id ? 0.65 + Math.sin(t * 4) * 0.25 : 0.25;
    }
  });
}
function chooseHubWeapon(id) {
  const w = WEAPONS[id];
  if (meta.weapon === id) { toast(`${w.icon} ${w.name} já está equipada.`, 1.6); return; }
  meta.weapon = id; saveMeta();
  const affinity = HERO_WEAPON_AFFINITY[meta.hero] === id ? ` ★ Afinidade +${Math.round(WEAPON_AFFINITY_BONUS * 100)}%!` : '';
  swapHubLoadout(`${w.icon} ${w.name} equipada!${affinity}`);
}

// ---------- Cofrinho da Vó (upgrades) ----------
function upgradeHtml(u, near) {
  const lv = meta.up[u.id], maxed = lv >= u.max, cost = u.cost(lv), afford = meta.canicas >= cost;
  if (!near) return `${u.icon} <b>${lv}/${u.max}</b>`;
  return `<span class="ic">${u.icon}</span><b>${u.name}</b> <span class="lvl">${lv}/${u.max}</span><div class="st-desc">${u.desc}</div>${maxed ? '<span class="pill">MÁXIMO</span>' : `${keyHint('comprar')} <span class="price ${afford ? '' : 'poor'}">🔮 ${cost}</span>`}`;
}
function refreshUpgradePips() {
  const lit = M('#ffd166', { emissive: '#ffb703', emissiveIntensity: 0.9 }), off = M('#4a3628');
  for (const u of META_UPS) { const item = hub.upgradeItems[u.id]; if (item) item.pips.forEach((pip, k) => { pip.material = k < meta.up[u.id] ? lit : off; }); }
}
function buyHubUpgrade(u) {
  const result = buyMetaUpgrade(meta, u);
  if (result.status === 'maxed') { toast(`${u.icon} ${u.name} já está no máximo.`, 1.6); AudioSys.sfx('deny'); return; }
  if (result.status === 'poor') { toast(`😅 Faltam 🔮 ${result.cost - meta.canicas} para ${u.name}.`, 1.8); AudioSys.sfx('deny'); return; }
  saveMeta(); AudioSys.sfx('boon');
  const item = hub.upgradeItems[u.id], x = item.item.parent.position.x, z = item.item.parent.position.z;
  burst(x, 1.4, z, ['#ffd166', '#4cc9f0', '#ffffff'], 22, 4, 0.18, 0.7);
  toast(`${u.icon} ${u.name} Nv ${result.level}/${u.max}! (${u.desc})`, 2.2);
  refreshUpgradePips(); refreshHubLabels();
}
function buildCofrinho() {
  const pig = buildPiggyBank(); pig.position.set(0, 0, 7.7); world.group.add(pig); addCircle(0, 7.7, 1.35);
  const vo = buildKid({ shirt: '#c77dff', shorts: '#5e548e', hair: '#e8e8e8', skin: '#c79068', socks: '#f2e8cf', shoes: '#6b4226', glasses: true, wide: 1.2 });
  noShadow(vo.root); vo.root.position.set(2.2, 0, 9.0); vo.root.rotation.y = -0.45; world.group.add(vo.root); addCircle(2.2, 9.0, 0.6);
  world.animated.push((t) => { vo.arms[1].rotation.x = -0.7 + Math.sin(t * 2) * 0.35; vo.head.rotation.z = Math.sin(t * 1.3) * 0.08; pig.rotation.y = Math.sin(t * 0.7) * 0.15; });
  addStation({
    kind: 'piggy', id: 'cofrinho', x: 0, z: 7.7, ax: 0, az: 5.8, r: 2.4, labelY: 3.4, nearAnchor: 'right', nearY: 1.6, pick: pig,
    html: (near) => (near ? `<span class="ic">🐷</span><b>Cofrinho da Vó</b><div class="st-desc">🔮 ${meta.canicas} bolinhas de gude. Compre melhorias permanentes nas mesinhas ao redor.</div>` : `🐷 Cofrinho da Vó · 🔮 ${meta.canicas}`),
    action: () => toast(`👵 "Junta as bolinhas, mijo!" — 🔮 ${meta.canicas} no cofrinho.`, 2.2),
  });
  META_UPS.forEach((u, i) => {
    const x = HUB_UPGRADE_X[i], z = 7.2;
    const g = new THREE.Group(); g.position.set(x, 0, z); world.group.add(g);
    mk(CYL(0.62, 0.7, 0.85, 14), '#8c5a3c', 0, 0.425, 0, g);
    mk(CYL(0.72, 0.66, 0.1, 14), '#f6e7c8', 0, 0.9, 0, g);
    const item = noShadow(upgradeItemMesh(u.id)); item.position.y = 1.35; item.userData.live = true; g.add(item);
    const pips = [];
    for (let k = 0; k < u.max; k++) { const a = (k - (u.max - 1) / 2) * 0.32; const pip = mk(SPH(0.075, 8, 6), '#4a3628', Math.sin(a) * 0.7, 0.62, Math.cos(a) * 0.7, g); pip.userData.live = true; pips.push(pip); }
    bakeStatic(g);
    addCircle(x, z, 0.72);
    hub.upgradeItems[u.id] = { item, pips, phase: i };
    addStation({ kind: 'upgrade', id: u.id, x, z, ax: x, az: z - 1.5, r: 1.95, labelY: 2.35, nearAnchor: x < 0 ? 'left' : 'right', nearY: 1.3, pick: g, html: (near) => upgradeHtml(u, near), action: () => buyHubUpgrade(u) });
  });
  refreshUpgradePips();
  world.animated.push((t) => {
    for (const id in hub.upgradeItems) { const it = hub.upgradeItems[id]; it.item.rotation.y = t * 0.9 + it.phase; it.item.position.y = 1.35 + Math.sin(t * 2.2 + it.phase) * 0.07; }
  });
}

// ---------- wardrobe (skins) ----------
// The wardrobe shows the look being worn, else the first look still locked, else the hero's first look.
function currentSkin() { const list = HERO_SKINS[meta.hero] || []; return list.find((k) => meta.equippedSkins[meta.hero] === k.id) || list.find((k) => !meta.unlockedSkins[k.id]) || list[0]; }
function buildMannequin() {
  const w = hub.wardrobe; if (!w) return;
  if (w.rig) { w.holder.remove(w.rig.root); disposeObject(w.rig.root); }
  const skin = currentSkin();
  const rig = buildKid(heroLook(meta.hero, skin ? skin.id : 'base'));
  const mats = ownMaterials(rig.root); noShadow(rig.root); rig.root.scale.setScalar(heroScale(meta.hero) * 0.92);
  if (!skin || !meta.unlockedSkins[skin.id]) for (const m of mats) { m.transparent = true; m.opacity = 0.5; }
  w.holder.add(rig.root); w.rig = rig;
}
function wardrobeHtml(near) {
  const skin = currentSkin(), name = heroDisplayName(meta.hero);
  if (!near) return `👕 Arara de Fantasias${skin && meta.equippedSkins[meta.hero] === skin.id ? ' <span class="pill">VESTIDA</span>' : ''}`;
  if (!skin) return `<span class="ic">👕</span><b>Arara de Fantasias</b><div class="st-desc">${name} ainda não tem fantasias.</div>`;
  const unlocked = meta.unlockedSkins[skin.id], equipped = meta.equippedSkins[meta.hero] === skin.id;
  const action = unlocked ? keyHint(equipped ? 'tirar fantasia' : 'vestir') : `${keyHint('desbloquear')} <span class="price ${canAffordSkin(meta, skin) ? '' : 'poor'}">${skinPriceText(skin)}</span>`;
  return `<span class="ic">${skin.icon}</span><b>${skin.name}</b> <small>(${name})</small><div class="st-desc">Especial: ${skin.power}.</div>${action}${equipped ? ' <span class="pill">VESTIDA</span>' : ''}`;
}
function useWardrobe() {
  const skin = currentSkin(), action = applySkinStation(meta, meta.hero, skin);
  if (action === 'none') { toast(`👕 ${heroDisplayName(meta.hero)} ainda não tem fantasias.`, 1.8); return; }
  if (action === 'poor') { toast(`😅 Faltam ${skinMissingText(meta, skin)} para ${skin.name}.${skinPrice(skin).cur === 'tigritos' ? ' Tigritos vêm da vitória no Battle Royale (🐯 ' + BR_WIN_TIGRITOS + ' por vitória).' : ''}`, 2.6); AudioSys.sfx('deny'); return; }
  saveMeta();
  buildHeroStatue(meta.hero);
  const msg = action === 'buy' ? `${skin.icon} ${skin.name} desbloqueada e vestida!` : action === 'equip' ? `${skin.icon} ${skin.name} vestida!` : `👕 ${heroDisplayName(meta.hero)} voltou à roupa normal.`;
  swapHubLoadout(msg, action === 'buy' ? 'boon' : 'pickup');
}
function buildWardrobe() {
  const x = -7.4, z = -8.6;
  const g = new THREE.Group(); g.position.set(x, 0, z); world.group.add(g);
  for (const s of [-1, 1]) mk(CYL(0.06, 0.06, 2.4, 8), '#3b2a1a', s * 1.3, 1.2, -0.5, g);
  mk(CYL(0.05, 0.05, 2.7, 8), '#3b2a1a', 0, 2.35, -0.5, g).rotation.z = Math.PI / 2;
  ['#e63946', '#f7c948', '#34a0d4', '#a855f7', '#06d6a0'].forEach((color, i) => {
    const hx = -1.0 + i * 0.5;
    mk(BOX(0.04, 0.16, 0.04), '#adb5bd', hx, 2.22, -0.5, g);
    mk(BOX(0.42, 0.62, 0.1), color, hx, 1.8, -0.5, g).rotation.z = (i - 2) * 0.04;
  });
  mk(CYL(0.75, 0.8, 0.25, 16), '#e9dcc3', 0, 0.125, 0.45, g);
  mk(CYL(0.77, 0.77, 0.05, 16), '#d4a017', 0, 0.26, 0.45, g);
  const holder = new THREE.Group(); holder.position.set(0, 0.27, 0.45); holder.userData.live = true; g.add(holder);
  bakeStatic(g);
  addBox(x, z - 0.5, 1.45, 0.25); addCircle(x, z + 0.45, 0.8);
  hub.wardrobe = { holder, rig: null };
  buildMannequin();
  addStation({ kind: 'wardrobe', id: 'arara', x, z: z + 0.45, ax: x, az: z + 2.2, r: 2.2, labelY: 3.4, pick: g, html: wardrobeHtml, action: useWardrobe });
  world.animated.push((t) => { const rig = hub.wardrobe?.rig; if (rig) { animKid(rig, 0.12, t * 1.5); holder.rotation.y = Math.sin(t * 0.6) * 0.5; } });
}

// ---------- radio de pilha (plays El Solitario) ----------
function buildRadioProp() {
  const { x, z } = HUB_RADIO;
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = 0.55; world.group.add(g);
  mk(CYL(0.5, 0.58, 0.62, 12), '#8c5a3c', 0, 0.31, 0, g); mk(CYL(0.55, 0.55, 0.07, 12), '#f6e7c8', 0, 0.64, 0, g);
  const radio = new THREE.Group(); radio.position.y = 0.68; g.add(radio);
  mk(BOX(0.98, 0.62, 0.36), '#9a5a2e', 0, 0.31, 0, radio);
  mk(BOX(1.02, 0.07, 0.4), '#e8d3a3', 0, 0.63, 0, radio); mk(BOX(1.02, 0.05, 0.4), '#e8d3a3', 0, 0.02, 0, radio);
  const grille = mk(BOX(0.46, 0.4, 0.04), '#2a1c12', -0.2, 0.31, 0.19, radio, false);
  for (let i = 0; i < 6; i++) mk(BOX(0.4, 0.016, 0.05), '#cdb98a', -0.2, 0.15 + i * 0.065, 0.2, radio, false);
  mk(BOX(0.34, 0.16, 0.04), '#f3e6bf', 0.27, 0.42, 0.19, radio, false);
  const needle = mk(BOX(0.012, 0.13, 0.05), '#d62828', 0.17, 0.42, 0.21, radio, false);
  for (const kx of [0.18, 0.36]) { const knob = mk(CYL(0.055, 0.055, 0.05, 10), '#2a1c12', kx, 0.2, 0.2, radio, false); knob.rotation.x = Math.PI / 2; mk(BOX(0.012, 0.05, 0.02), '#f6e7c8', kx, 0.22, 0.235, radio, false); }
  const handle = mk(BOX(0.56, 0.05, 0.05), '#2a1c12', 0, 0.74, 0, radio, false); mk(BOX(0.05, 0.1, 0.05), '#2a1c12', -0.28, 0.69, 0, radio, false); mk(BOX(0.05, 0.1, 0.05), '#2a1c12', 0.28, 0.69, 0, radio, false);
  const ant = new THREE.Group(); ant.position.set(0.42, 0.66, -0.1); ant.rotation.z = -0.5; radio.add(ant);
  mk(CYL(0.012, 0.012, 1.1, 6), '#c9c9c9', 0, 0.55, 0, ant, false); mk(SPH(0.03, 6, 5), '#c9c9c9', 0, 1.12, 0, ant, false);
  const led = mk(SPH(0.03, 6, 5), M('#ff3b30', { emissive: '#ff3b30', emissiveIntensity: 0.9 }), 0.44, 0.52, 0.19, radio, false);
  needle.userData.live = led.userData.live = ant.userData.live = radio.userData.live = true;
  bakeStatic(radio); bakeStatic(g);
  addCircle(x, z, 0.62);
  world.animated.push((t, dt) => {
    const on = AudioSys.radioOn && AudioSys.radio, lvl = on ? AudioSys.radioLevel : 0;
    radio.scale.set(1 + lvl * 0.025, 1 + lvl * 0.06, 1); radio.rotation.z = Math.sin(t * 18) * lvl * 0.012;
    ant.rotation.z = -0.5 + Math.sin(t * 1.4) * 0.04; needle.position.x = 0.17 + (on ? Math.sin(t * 0.25) * 0.05 : 0);
    led.material.emissiveIntensity = AudioSys.radioOn ? 0.9 : 0.05;
    if (on && lvl > 0.06 && game.state === 'hub' && Math.random() < dt * (2 + lvl * 8)) particle(x + rand(-0.4, 0.4), 1.9, z + rand(-0.3, 0.3), rand(-0.4, 0.4), rand(1.2, 2), rand(-0.4, 0.4), pick(['#ffd166', '#ff8fab', '#4cc9f0', '#ffffff']), 0.11, 1.1, 0.5, 0.5);
  });
  addStation({
    kind: 'radio', id: 'radio', x, z, ax: x + 1.5, az: z + 0.9, r: 2.4, labelY: 2.7, pick: g,
    html: (near) => (near
      ? `<span class="ic">📻</span><b>Radinho de pilha</b><div class="st-desc">${AudioSys.radioOn ? `Tocando "${radioStationName(AudioSys.radioStation)}" — chegue perto para ouvir melhor.` : 'Desligado.'}</div>${keyHint('mexer no rádio')}`
      : `📻 ${AudioSys.radioOn ? radioStationName(AudioSys.radioStation) : 'Rádio (off)'}`),
    action: openRadioMenu,
  });
}
// The radio's little menu: "Trocar de estação" steps through the game's own tracks; the hero stands still while
// it is open (same pause-in-the-hub trick as the character popup), so the radio keeps playing in the background.
function radioMenuHtml() {
  const on = AudioSys.radioOn, name = radioStationName(AudioSys.radioStation);
  const stations = RADIO_STATIONS.filter((s) => AudioSys.tracks[s.key]);
  const dial = stations.length ? `<div class="radio-dial">${stations.map((s) => `<span class="radio-st${s.key === AudioSys.radioStation ? ' on' : ''}">${s.name}</span>`).join('')}</div>` : '';
  return `<div class="radio-panel"><h1>📻 Radinho de pilha</h1><h3>${on ? `Tocando "${name}"` : 'Desligado'}</h3>${dial}
    <div class="btns"><button class="btn" data-nav="tune" data-hotkey="1">🔁 Trocar de estação</button><button class="btn alt" data-nav="power" data-hotkey="2">${on ? '🔌 Desligar' : '🔌 Ligar'}</button><button class="btn alt sm" data-nav="back">Voltar</button></div>${navHelp()}</div>`;
}
function openRadioMenu() {
  if (game.state !== 'hub') return;
  game.pausedFrom = 'hub'; game.state = 'pause'; player.autoMove = null;
  const close = () => { Menu.close(); if (game.state === 'pause') game.state = 'hub'; game.pausedFrom = null; refreshHubLabels(); };
  const opts = {
    actions: {
      tune: () => {
        const prev = AudioSys.radioStation, st = AudioSys.radioTune();
        if (!st || st.key === prev) { AudioSys.sfx('deny'); toast('📻 Só tem uma estação no ar.', 1.6); return; }
        if (!AudioSys.radioOn) AudioSys.radioToggle();
        toast(`📻 Trocou de estação — "${st.name}"`, 1.6); refreshHubLabels();
        Menu.refresh(radioMenuHtml(), opts) || Menu.open(radioMenuHtml(), { ...opts, focus: 0 });
      },
      power: () => {
        const on = AudioSys.radioToggle();
        toast(on ? `📻 Rádio ligado — "${radioStationName(AudioSys.radioStation)}"` : '📻 Rádio desligado', 1.6); refreshHubLabels();
        Menu.refresh(radioMenuHtml(), opts) || Menu.open(radioMenuHtml(), { ...opts, focus: 1 });
      },
      back: close,
    },
    onBack: close,
  };
  Menu.open(radioMenuHtml(), { ...opts, focus: 0, lock: 0.2 });
}

// ---------- training dummy & gate ----------
function buildTrainingCorner() {
  const mat = mk(new THREE.CircleGeometry(2.3, 32).rotateX(-Math.PI / 2), '#6b8f5e', HUB_DUMMY.x, 0.03, HUB_DUMMY.z, world.group, false);
  mat.receiveShadow = true;
  const ring = mk(new THREE.RingGeometry(2.15, 2.3, 40).rotateX(-Math.PI / 2), '#f6e7c8', HUB_DUMMY.x, 0.045, HUB_DUMMY.z, world.group, false);
  ring.receiveShadow = true;
  spawnEnemy('boneco', HUB_DUMMY.x, HUB_DUMMY.z);
  addStation({
    kind: 'dummy', id: 'boneco', x: HUB_DUMMY.x, z: HUB_DUMMY.z, ax: HUB_DUMMY.x - 0.2, az: HUB_DUMMY.z + 2.6, r: 2.9, labelY: 3.1,
    html: (near) => (near ? `<span class="ic">🎯</span><b>Boneco de treino</b><div class="st-desc">Ataque para testar a arma e o especial da arma. O poder do personagem só carrega em combate (${HERO_POWER_CHARGE.story}s sem sofrer dano).</div>` : '🎯 Boneco de treino'),
    action: () => toast('🎯 Clique/J ou X ataca · botão direito/K ou B usa o especial.', 2.4),
  });
}
function updateHubDummy(dt) {
  const present = enemies.some((e) => e.type === 'boneco' && !e.dead) || pendingSpawns.some((s) => s.type === 'boneco');
  if (present) { hub.dummyRespawn = 1.4; return; }
  hub.dummyRespawn -= dt;
  if (hub.dummyRespawn <= 0) { queueSpawn('boneco', HUB_DUMMY.x, HUB_DUMMY.z, 0.7); hub.dummyRespawn = 1.4; }
}
function addGateStation() {
  const gate = { x: 0, next: null, reward: { kind: 'army' }, color: '#ffd166' };
  buildExit(gate); game.exits = [gate]; game.cleared = true;
  addStation({
    kind: 'gate', id: 'gate', x: 0, z: -D + 0.5, lx: 0, lz: -D + 0.3, ax: 0, az: -D + 0.4, r: 0, labelY: 3.7, pick: gate.obj.grp,
    html: () => '<span class="ic">🌀</span><b>SALA DAS FASES ▶</b><br><small>Siga o tapete até o portão</small>',
  });
}

// ---------- Sala das Fases (Crash-style warp room with phase holograms) ----------
// The pátio's north gate leads here. Each pad projects a hologram of its phase (the boss you will meet);
// locked phases glow red with a padlock and the "Em breve" ones show a grey question mark.
const WARP_THEME = { tiles: ['#3b3558', '#332e4d'], accent: '#4a4373' };
const WARP_R = 9.6, WARP_CZ = 2.2;
function holoMat(color, opacity) {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  m.userData.baseOpacity = opacity; return m;
}
function hologramize(root, mat) { root.traverse((o) => { if (o.isMesh) { o.material = mat; o.castShadow = false; o.userData.ownMat = true; } }); return root; }
function phaseHologramModel(phase) {
  if (phase.id === 'tigre') { const d = buildDog('#a97643', '#6e3c28', 1.95, '#ffd166'); d.root.scale.setScalar(0.72); return d.root; }
  if (phase.id === 'japa') { const b = buildLeleoBee(); b.root.scale.setScalar(0.62); return b.root; }
  if (phase.br) {
    // a hero floating down under the umbrella, like the jump of the battle royale
    const g = new THREE.Group(), kid = buildKid(heroLook('jorgito', 'base'));
    kid.arms[0].rotation.set(-2.9, 0, 0); g.add(kid.root, brUmbrellaMesh());
    g.scale.setScalar(0.5); g.position.y = 0.2;
    return g;
  }
  const g = new THREE.Group();
  const arc = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.13, 8, 18, Math.PI * 1.25)); arc.rotation.z = -Math.PI / 2; arc.position.y = 1.55; g.add(arc);
  const stem = new THREE.Mesh(SG.cyl); stem.scale.set(0.13, 0.36, 0.13); stem.position.y = 0.96; g.add(stem);
  const dot = new THREE.Mesh(SG.sph); dot.scale.setScalar(0.16); dot.position.y = 0.5; g.add(dot);
  return g;
}
function phasePadHtml(phase, status, near) {
  if (status === 'soon') return near ? '<span class="ic">❔</span><b>Em breve</b><div class="st-desc">Uma nova fase está chegando…</div>' : '❔ Em breve';
  if (status === 'locked') {
    const need = PHASE_BY_ID[phase.requires];
    return near ? `<span class="ic">🔒</span><b>${phase.name}</b><div class="st-desc">Zere <b>${need.icon} ${need.name}</b> para liberar esta fase.</div>` : `🔒 ${phase.name}`;
  }
  // The totem in the pátio is the way into multiplayer: rooms with friends, or the battle royale against bots.
  if (phase.br) {
    if (net.active) return near ? `<span class="ic">👥</span><b>Sala ${net.code || '…'}</b><div class="st-desc">${net.roster.length} na sala · ${net.host ? 'escolha a fase e comece a partida' : 'o anfitrião começa a partida'}</div>${keyHint('abrir a sala')}` : `👥 Sala ${net.code || '…'} (${net.roster.length})`;
    return near ? `<span class="ic">👥</span><b>Multiplayer</b><div class="st-desc">Sala com amigos (co-op da história ou 🪂 battle royale) · ou ${phase.icon} ${phase.name} contra bots, solo ou em duplas 🤝</div>${keyHint('abrir')}` : '👥 Multiplayer';
  }
  const done = meta.cleared[phase.id] ? ' <span class="pill">ZERADA ✓</span>' : '';
  if (!near) return `${phase.icon} ${phase.name}${done}`;
  const desc = `${phase.where} · ${phase.end - phase.start + 1} salas · chefe: ${phase.boss}`;
  return `<span class="ic">${phase.icon}</span><b>${phase.name}</b>${done}<div class="st-desc">${desc}</div>${keyHint('jogar')}`;
}
function usePhasePad(phase, status, pad) {
  if (phase.br) { openMultiplayer(); return; }
  if (status === 'open') { startWarp(pad); return; }
  AudioSys.sfx('deny');
  if (status === 'locked') toast(`🔒 Zere ${PHASE_BY_ID[phase.requires].name} para liberar ${phase.name}.`, 2.2);
  else toast('❔ Essa fase ainda está sendo construída. Em breve!', 2);
}
// Battle royale against bots from the multiplayer menu: solo, or in duos with a partner drawn at random
// (inside a room the host's choice in the lobby wins). Only from the pátio, where the totem stands.
function brBotPad() { return game.state === 'hub' && hub.mode === 'patio' && !net.active ? hub.pads.find((pad) => pad.phase?.br) : null; }
function brBotsHtml() {
  if (!brBotPad()) return '';
  return `<div class="mp-or">ou jogue o 🪂 Battle Royale Viking contra bots</div><div class="btns h brmode">${Object.values(BR_MODES).map((m) => `<button class="btn alt" data-nav="br-${m.id}">${m.icon} ${m.name}<small>${m.desc}</small></button>`).join('')}</div>`;
}
function startBrBots(mode) {
  const pad = brBotPad(); if (!pad) return;
  br.wantMode = brModeOf(mode); net.lobbyOpen = false; Menu.close(); startWarp(pad);
}
// A hologram pad for a phase at (x, z), facing the direction (dx, dz); the station's anchor sits in front of it.
function buildPad(phase, x, z, dx, dz, i) {
  const status = phaseStatus(phase, meta.cleared);
  const col = status === 'soon' ? '#8d99ae' : status === 'locked' ? '#ff5d5d' : phase.color;
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.atan2(dx, dz); world.group.add(g);
  mk(CYL(1.25, 1.4, 0.45, 20), '#25263a', 0, 0.225, 0, g);
  mk(CYL(1.28, 1.28, 0.06, 20), '#6c7293', 0, 0.48, 0, g);
  const ring = new THREE.Mesh(ringGeo, holoMat(col, 0.85)); ring.userData.ownMat = true; ring.scale.setScalar(1.05); ring.position.y = 0.53; g.add(ring);
  const disc = new THREE.Mesh(circGeo, holoMat(col, 0.2)); disc.userData.ownMat = true; disc.position.y = 0.52; g.add(disc);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.12, 3.6, 20, 1, true), holoMat(col, status === 'soon' ? 0.05 : 0.1)); beam.userData.ownMat = true; beam.position.y = 2.3; g.add(beam);
  const holder = new THREE.Group(); holder.position.y = 0.95; holder.userData.live = true; g.add(holder);
  const mat = holoMat(col, status === 'soon' ? 0.32 : 0.6);
  holder.add(hologramize(phaseHologramModel(phase), mat));
  if (status === 'locked') {
    const lock = new THREE.Group(); lock.position.set(0, 1.5, 1.15); g.add(lock);
    part('box', M('#ffd166', { metalness: 0.6, roughness: 0.35 }), 0.5, 0.42, 0.18, 0, 0, 0, lock);
    const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.05, 6, 14, Math.PI), M('#d9d9d9', { metalness: 0.8, roughness: 0.3 })); shackle.position.y = 0.2; lock.add(shackle);
    part('box', '#3b2a1a', 0.07, 0.14, 0.02, 0, -0.04, 0.1, lock);
    lock.userData.live = true; bakeStatic(lock);
    hub.pads.push({ lock });
  }
  bakeStatic(g);
  addCircle(x, z, 1.35);
  const pad = { phase, status, x, z, col, holder, ring, beam, mat, i };
  hub.pads.push(pad);
  const st = addStation({ kind: 'phase', id: phase.id, x, z, ax: x + dx * 2.3, az: z + dz * 2.3, r: 2.6, labelY: 4.4, pick: g, html: (near) => phasePadHtml(phase, status, near), action: () => usePhasePad(phase, status, pad) });
  st.label.el.classList.add('phase-' + status); st.phase = phase; st.status = status;
}
// Story phases stand in an arc around the Sala das Fases, each pad facing the middle of the room.
function buildPhasePad(phase, i, n) {
  const a = -1.36 + i / (n - 1) * 2.72, x = Math.sin(a) * WARP_R, z = WARP_CZ - Math.cos(a) * WARP_R;
  buildPad(phase, x, z, -Math.sin(a), Math.cos(a), i);
}
// The battle royale is not a story phase: its totem stands in the pátio, east of the carpet, facing it, and is
// the entrance to multiplayer (rooms with friends, or the royale against bots).
function buildBrPad() {
  const { x, z } = HUB_BR_PAD;
  buildPad(BR_PHASE, x, z, -1, 0, 0);
  animatePads();
}
// Holograms spin and float over their pads, flickering and sparkling more when the hero stands at one.
function animatePads() {
  world.animated.push((t, dt) => {
    for (const pad of hub.pads) {
      if (pad.lock) { pad.lock.rotation.y = Math.sin(t * 1.5) * 0.4; continue; }
      const near = hub.nearest?.phase === pad.phase;
      pad.holder.rotation.y = t * (pad.status === 'open' ? 0.9 : 0.4) + pad.i;
      pad.holder.position.y = 0.95 + Math.sin(t * 1.6 + pad.i) * 0.12;
      // holographic flicker, brighter when the hero stands at the pad
      const flick = (0.85 + Math.sin(t * 23 + pad.i * 3) * 0.15) * (Math.random() < 0.015 ? 0.35 : 1);
      pad.mat.opacity = pad.mat.userData.baseOpacity * flick * (near ? 1.35 : 1);
      pad.ring.scale.setScalar(1.05 + (near ? Math.sin(t * 6) * 0.06 : 0));
      pad.beam.material.opacity = pad.beam.material.userData.baseOpacity * (near ? 2.2 : 1);
      if (pad.status === 'open' && Math.random() < dt * (near ? 14 : 5)) particle(pad.x + rand(-0.8, 0.8), 0.6, pad.z + rand(-0.8, 0.8), 0, rand(1.2, 2.2), 0, pad.col, 0.07, 1.4, 0.4, 0.5);
    }
  });
}
function warpWalls() {
  const g = new THREE.Group(), wall = '#3d3561', trim = '#272140', glow = M('#4cc9f0', { emissive: '#4cc9f0', emissiveIntensity: 0.9 }); world.group.add(g);
  const northZ = -D - 1.9, sideX = W + 1.9, h = 5.2;
  mk(BOX(2 * W + 4.4, h, 1.2), wall, 0, h / 2, northZ, g);
  for (const s of [-1, 1]) mk(BOX(1.2, h, 2 * D + 4.4), wall, s * sideX, h / 2, 0.4, g);
  mk(BOX(2 * W + 4.6, 0.14, 0.2), glow, 0, h - 0.4, northZ + 0.62, g, false);
  for (const s of [-1, 1]) mk(BOX(0.2, 0.14, 2 * D + 4.4), glow, s * (sideX - 0.62), h - 0.4, 0.4, g, false);
  for (let x = -W; x <= W; x += 4) mk(BOX(0.7, h, 0.35), trim, x, h / 2, northZ + 0.7, g);
  for (const s of [-1, 1]) for (let z = -D + 2; z <= D; z += 4.4) mk(BOX(0.35, h, 0.7), trim, s * (sideX - 0.7), h / 2, z, g);
  bakeStatic(g);
}
function buildWarpCenter() {
  const g = world.group;
  mk(CYL(3.3, 3.5, 0.16, 36), '#25263a', 0, 0.08, WARP_CZ, g, false);
  const rings = [];
  for (const [r, op] of [[3.1, 0.7], [2.2, 0.35], [1.2, 0.5]]) { const ring = new THREE.Mesh(ringGeo, holoMat('#4cc9f0', op)); ring.userData.ownMat = true; ring.scale.setScalar(r); ring.position.set(0, 0.18, WARP_CZ); g.add(ring); rings.push(ring); }
  // a big spinning hologram ring floats over the middle of the room
  const halo = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.06, 8, 48), holoMat('#c77dff', 0.6)); halo.userData.ownMat = true; halo.position.set(0, 3.6, WARP_CZ); g.add(halo);
  world.animated.push((t) => { rings.forEach((r, k) => { r.rotation.y = t * (k % 2 ? -0.4 : 0.6); }); halo.rotation.x = t * 0.7; halo.rotation.y = t * 0.45; });
}
function buildWarpDoor() {
  const g = new THREE.Group(); g.position.set(0, 0, D + 0.9); world.group.add(g);
  for (const s of [-1, 1]) mk(BOX(0.6, 3.6, 0.6), '#272140', s * 1.9, 1.8, 0, g);
  mk(BOX(4.4, 0.5, 0.7), '#272140', 0, 3.75, 0, g);
  mk(BOX(3.2, 3.4, 0.1), '#d9ab7b', 0, 1.7, 0.2, g, false);
  const arrow = M('#ffd166', { emissive: '#ffb703', emissiveIntensity: 0.55 });
  for (const s of [-1, 1]) mk(BOX(0.8, 0.04, 0.16), arrow, s * 0.27, 0.07, -1.6, g, false).rotation.y = -s * 0.7;
  bakeStatic(g);
  addStation({ kind: 'door', id: 'patio', x: 0, z: D - 0.6, lx: 0, lz: D + 0.6, ax: 0, az: D - 0.3, r: 0, labelY: 4.4, pick: g, html: () => '🏠 Voltar ao pátio' });
}
function buildWarpRoom() {
  buildGround(WARP_THEME);
  warpWalls(); buildWarpCenter(); buildWarpDoor();
  PHASES.forEach((phase, i) => buildPhasePad(phase, i, PHASES.length));
  animatePads();
}
// ---------- teleport into a phase (Astro's Playroom style) ----------
// The hero hops onto the pad, spins up inside the beam while rings of light rise, stretches into a streak
// and zips up into the sky; a warp tunnel with the phase name covers the load, then they rematerialize.
const WARP_T = { hop: 0.45, charge: 1.6, zip: 1.9, load: 2.25 };
function startWarp(pad) {
  if (game.state !== 'hub' || !pad) return;
  // Inside a multiplayer room the phase pads start the co-op run (host) instead of a solo one.
  if (net.active) {
    if (net.host && netMe()) { net.phase = pad.phase.id; netStartRun(); }
    else { AudioSys.sfx('deny'); toast('👥 Você está numa sala: quem começa a partida é o anfitrião.', 2.6); openLobby(true); }
    return;
  }
  game.state = 'warp'; player.autoMove = null; hub.pendingStation = null;
  hub.warp = { pad, t: 0, ring: 0, from: { x: player.pos.x, z: player.pos.z }, zipped: false, loaded: false };
  AudioSys.init(); AudioSys.sfx('warp');
  const fx = $('warpFx'); fx.style.setProperty('--wc', pad.col);
  fx.querySelector('.warp-name').innerHTML = `<span>${pad.phase.icon}</span>${pad.phase.name}`;
}
function updateWarp(dt) {
  const w = hub.warp; if (!w) return;
  const p = player, pad = w.pad, t = (w.t += dt), rig = p.rig;
  const base = heroScale(p.hero), top = 0.5;
  if (t < WARP_T.hop) {
    // hop from where the hero stood onto the middle of the pad
    const k = t / WARP_T.hop;
    p.pos.x = lerp(w.from.x, pad.x, k); p.pos.z = lerp(w.from.z, pad.z, k);
    p.root.position.set(p.pos.x, top * k + Math.sin(k * Math.PI) * 1.3, p.pos.z);
    p.root.rotation.y = lerp(p.root.rotation.y, 0, Math.min(1, dt * 10));
    rig.arms[0].rotation.set(-2.6, 0, -0.3); rig.arms[1].rotation.set(-2.6, 0, 0.3);
    if (k > 0.9 && !w.landed) { w.landed = true; burst(pad.x, top + 0.1, pad.z, [pad.col, '#ffffff'], 16, 3, 0.14, 0.5, -4, 2); AudioSys.sfx('pickup'); }
  } else if (t < WARP_T.charge) {
    // spin up inside the beam, stretching while rings of light rise around the hero
    const k = (t - WARP_T.hop) / (WARP_T.charge - WARP_T.hop), e = k * k;
    p.root.position.set(pad.x, top + e * 1.4 + Math.sin(t * 9) * 0.04, pad.z);
    p.root.rotation.y += dt * (5 + e * 34);
    p.root.scale.set(base * (1 - e * 0.45), base * (1 + e * 0.6), base * (1 - e * 0.45));
    rig.arms[0].rotation.set(-3, 0, -0.15); rig.arms[1].rotation.set(-3, 0, 0.15);
    pad.beam.scale.set(1 + e * 0.4, 1 + e * 1.5, 1 + e * 0.4); pad.beam.position.y = 2.3 + e * 2.6;
    pad.beam.material.opacity = 0.18 + e * 0.5;
    w.ring -= dt;
    if (w.ring <= 0) {
      w.ring = 0.16 - k * 0.09;
      const m = basicMat(k > 0.6 ? '#ffffff' : pad.col, 0.9), ring = new THREE.Mesh(ringGeo, m);
      ring.position.set(pad.x, top + 0.1, pad.z);
      addFx(ring, 0.65, (o) => { const q = o.t / o.dur; ring.position.y = top + 0.1 + q * 4.2; ring.scale.setScalar(1.35 - q * 0.75); m.opacity = 0.9 * (1 - q); });
    }
    for (let i = 0; i < 2; i++) { const a = rand(0, TAU), r = rand(0.6, 1.3); particle(pad.x + Math.cos(a) * r, top + rand(0, 2.5), pad.z + Math.sin(a) * r, -Math.cos(a) * 2.5, rand(1.5, 3.5), -Math.sin(a) * 2.5, pick([pad.col, '#ffffff', '#ffd166']), 0.09, 0.5, 0, 1); }
  } else if (t < WARP_T.zip) {
    // the streak shoots up into the sky
    if (!w.zipped) {
      w.zipped = true; AudioSys.sfx('warpZip'); addShake(0.3); zoomPunch(0.5);
      burst(pad.x, top + 1.5, pad.z, [pad.col, '#ffffff', '#ffd166'], 34, 7, 0.16, 0.7, -2, 6);
      shockRing(pad.x, pad.z, 5, 0.45, pad.col);
      $('warpFx').classList.add('flash');
    }
    const k = (t - WARP_T.charge) / (WARP_T.zip - WARP_T.charge);
    p.root.scale.set(base * 0.55 * (1 - k * 0.92), base * (1.6 + k * 3), base * 0.55 * (1 - k * 0.92));
    p.root.position.y = top + 1.4 + k * k * 16;
    pad.beam.material.opacity = 0.7 * (1 - k) + 0.1;
  } else {
    p.root.visible = false;
    if (!w.tunnel) { w.tunnel = true; $('warpFx').classList.add('on'); }
    if (t > WARP_T.load && !w.loaded) {
      w.loaded = true; hub.warp = null;
      p.root.visible = true; p.root.scale.setScalar(base);
      const color = pad.col;
      fade(false); startRun(pad.phase.id);
      setTimeout(() => { $('warpFx').classList.remove('on', 'flash'); warpArrive(color); }, 420);
    }
  }
}
// Arrival: a beam drops from the sky onto the hero, who pops back from a thin streak of light.
function warpArrive(color) {
  const p = player; if (game.state !== 'play') return;
  p.warpIn = 0.65; AudioSys.sfx('materialize');
  const m = holoMat(color, 0.8), beam = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1, 14, 20, 1, true), m);
  beam.position.set(p.pos.x, 7, p.pos.z);
  addFx(beam, 0.9, (o) => { const q = o.t / o.dur; beam.scale.set(1 - q * 0.85, 1, 1 - q * 0.85); m.opacity = 0.8 * (1 - q); }, () => beam.geometry.dispose());
  later(0.3, () => { burst(p.pos.x, 1, p.pos.z, [color, '#ffffff', '#ffd166'], 28, 5, 0.13, 0.6, -6, 3); shockRing(p.pos.x, p.pos.z, 3.5, 0.4, color); });
}
// Moves between the pátio and the Sala das Fases (both are hub rooms; the run only starts from a pad).
function switchHubRoom(mode) {
  if (game.state !== 'hub') return;
  game.state = 'transition'; player.autoMove = null; hub.pendingStation = null;
  fade(true); AudioSys.init(); AudioSys.sfx('door');
  setTimeout(() => {
    clearRoomObjects(); hub.mode = mode; buildHub();
    const warp = mode === 'warp';
    player.pos.set(0, 0, warp ? D - 2.4 : -D + 2.6); player.vel.set(0, 0, 0); player.face = warp ? Math.PI : 0;
    player.root.position.copy(player.pos); player.root.rotation.y = player.face;
    camTarget.set(0, 0, warp ? -0.6 : -4.5);
    game.state = 'hub'; fade(false); hub.hudKey = '';
    if (warp) showBanner('Sala das Fases', 'Escolha uma fase pelos hologramas', 2.2);
  }, 380);
}

// Lightweight colonial courtyard walls (the hub camera sees the whole yard, so full facades would be costly).
function hubWalls() {
  const g = new THREE.Group(), wall = '#f1d8a6', trim = '#a8473a', roof = '#b5523b'; world.group.add(g);
  const northZ = -D - 1.9, sideX = W + 1.9, h = 5.2;
  mk(BOX(2 * W + 4.4, h, 1.2), wall, 0, h / 2, northZ, g);
  for (const s of [-1, 1]) mk(BOX(1.2, h, 2 * D + 4.4), wall, s * sideX, h / 2, 0.4, g);
  mk(BOX(2 * W + 5, 0.5, 1.8), roof, 0, h + 0.2, northZ - 0.1, g);
  for (const s of [-1, 1]) mk(BOX(1.8, 0.5, 2 * D + 5), roof, s * (sideX + 0.1), h + 0.2, 0.4, g);
  mk(BOX(2 * W + 4.4, 0.9, 1.25), shade(wall, 0.75), 0, 0.45, northZ + 0.02, g);
  for (const s of [-1, 1]) mk(BOX(1.25, 0.9, 2 * D + 4.4), shade(wall, 0.75), s * (sideX - 0.02), 0.45, 0.4, g);
  for (let x = -W; x <= W; x += 4) if (Math.abs(x) > 3) mk(BOX(0.7, h, 0.35), trim, x, h / 2, northZ + 0.7, g);
  for (const s of [-1, 1]) for (let z = -D + 2; z <= D; z += 4.4) mk(BOX(0.35, h, 0.7), trim, s * (sideX - 0.7), h / 2, z, g);
  for (const [x, color] of [[-8, '#e63946'], [-6, '#ffd166'], [6, '#ffd166'], [8, '#e63946']]) {
    const banner = mk(BOX(1.3, 2.6, 0.08), color, x, 3.1, northZ + 0.66, g, false);
    mk(CONE(0.65, 0.6, 3), color, x, 1.55, northZ + 0.66, g, false).rotation.set(Math.PI, 0, 0);
    banner.receiveShadow = false;
  }
  for (const x of [-12, 12]) {
    mk(BOX(1.2, 1.6, 0.12), '#4a3326', x, 3.2, northZ + 0.62, g, false);
    mk(BOX(1.45, 0.16, 0.25), '#fff4d6', x, 4.08, northZ + 0.68, g, false);
  }
  bakeStatic(g);
}

// ---------- assembly ----------
function buildHub() {
  setRoomSize(16, 12);
  clearWorld();
  Object.assign(hub, { pads: [], stations: [], pickables: [], heroStatues: {}, weaponStands: {}, upgradeItems: {}, wardrobe: null, nearest: null, pendingStation: null, dummyRespawn: 1.4, hudKey: '' });
  if (hub.mode === 'warp') { buildWarpRoom(); return; }
  buildGround(HUB_THEME);
  hubWalls();

  southEdge();
  bunting(-5.2, 7);
  buildHubPath();
  for (const [x, z] of [[-14.6, -10.4], [14.6, -10.4], [-14.6, 10.6], [14.6, 10.6]]) palm(x, z, 5.2);
  addGateStation(); buildHeroGallery(); buildArsenal(); buildCofrinho(); buildWardrobe(); buildTrainingCorner(); buildRadioProp(); buildBrPad();
  refreshHubVisibility();
}
function refreshHubVisibility() {
  for (const id in hub.heroStatues) hub.heroStatues[id].holder.visible = id !== meta.hero;
  for (const id in hub.weaponStands) hub.weaponStands[id].holder.visible = id !== meta.weapon;
}
function swapHubLoadout(message, sfx = 'pickup') {
  const pos = player.pos.clone(), face = player.face;
  setupPlayer(meta.weapon);
  player.pos.copy(pos); player.face = face; player.root.position.copy(pos); player.root.rotation.y = face;
  AudioSys.sfx(sfx);
  burst(pos.x, 1, pos.z, ['#ffd166', '#fff8e7', '#4cc9f0'], 22, 4, 0.2, 0.6);
  refreshHubVisibility(); buildMannequin(); refreshHubLabels();
  toast(message, 2);
}
function openHub(fromRun = false) {
  game.state = 'hub';
  if (!HEROES[meta.hero]) meta.hero = 'jorgito';
  if (!WEAPONS[meta.weapon]) meta.weapon = 'luvas';
  clearTia();
  Menu.close(); AudioSys.setMood('hub');
  $('hud').classList.add('hidden'); $('bossBar').classList.add('hidden'); $('lowHp').classList.remove('on');
  if (fromRun) { fade(true); setTimeout(() => fade(false), 60); }
  clearRoomObjects();
  setupPlayer(meta.weapon);
  game.room = 0; game.type = 'hub'; game.exits = []; game.cleared = true;
  hub.mode = 'patio'; buildHub();
  player.pos.set(HUB_SPAWN.x, 0, HUB_SPAWN.z); player.vel.set(0, 0, 0); player.face = Math.PI;
  player.root.position.copy(player.pos); player.root.rotation.y = Math.PI;
  camTarget.set(0, 0, -1.5);
  $('hubHud').classList.remove('hidden');
  if (fromRun) showBanner('Pátio de Treino', 'Melhore o cofrinho e tente de novo!', 2.4);
}
function leaveHubToRun(phaseId) {
  if (game.state !== 'hub') return;
  game.state = 'transition'; player.autoMove = null; hub.pendingStation = null;
  fade(true); AudioSys.init(); AudioSys.sfx('door');
  setTimeout(() => { startRun(phaseId); fade(false); }, 450);
}
// Start on a gamepad in the Sala das Fases: the pad in front of the hero, else the first open phase not yet cleared.
function quickStartPhase() {
  const near = hub.nearest?.phase && !hub.nearest.phase.br && hub.nearest.status === 'open' ? hub.nearest.phase : null;
  const open = PHASES.filter((p) => phaseStatus(p, meta.cleared) === 'open');
  const phase = near || open.find((p) => !meta.cleared[p.id]) || open.at(-1);
  const pad = hub.pads.find((pad) => pad.phase === phase);
  if (!pad) { AudioSys.sfx('deny'); toast('🌀 Siga o tapete até a Sala das Fases para começar uma fase.', 2.2); return; }
  usePhasePad(phase, 'open', pad);
}

// ---------- input & per-frame update ----------
function stationFromRay(ray) {
  // Baked scenery meshes are added after the station is tagged, so look up the tag on their parents too.
  const stationOf = (o) => { for (; o; o = o.parent) if (o.userData.station) return o.userData.station; return null; };
  for (const h of ray.intersectObjects(hub.pickables, true)) { const st = stationOf(h.object); if (st) return st; }
  return null;
}
// Touch: tap a station to walk to it and use it, or tap/drag on the floor to walk there.
function hubTouchAt(x, y, first) {
  _hubNdc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1);
  _hubRay.setFromCamera(_hubNdc, camera);
  const st = first ? stationFromRay(_hubRay) : null;
  if (st) { goToStation(st); return; }
  if (!_hubRay.ray.intersectPlane(_hubGround, _hubPoint) || specialLocksMovement(player.specialKind, player.heroT)) return;
  player.autoMove = { x: clamp(_hubPoint.x, -W + 0.6, W - 0.6), z: clamp(_hubPoint.z, -D + 0.4, D - 0.6) };
  hub.pendingStation = null;
}
renderer.domElement.addEventListener('pointerdown', (event) => {
  if (event.pointerType !== 'touch' || game.state !== 'hub') return;
  event.preventDefault(); AudioSys.init();
  hub.touchId = event.pointerId; hubTouchAt(event.clientX, event.clientY, true);
});
addEventListener('pointermove', (event) => { if (event.pointerId === hub.touchId && game.state === 'hub') hubTouchAt(event.clientX, event.clientY, false); });
addEventListener('pointerup', (event) => { if (event.pointerId === hub.touchId) hub.touchId = null; });
addEventListener('pointercancel', (event) => { if (event.pointerId === hub.touchId) hub.touchId = null; });

function updateHub(dt) {
  runTimers(dt);
  // Mouse click on a station walks there instead of attacking; clicks elsewhere attack (e.g. the dummy).
  if (pressed.M0) { const st = stationFromRay(_ray); if (st) { mouse.left = false; goToStation(st); } }
  updatePlayer(dt); updateEnemies(dt); updateProjs(dt); updateLobs(dt); updateTrompos(dt);
  if (game.state !== 'hub') return;
  if (hub.mode === 'patio') updateHubDummy(dt);
  let best = null, bestD = Infinity;
  for (const st of hub.stations) {
    const d = Math.hypot(player.pos.x - st.x, player.pos.z - st.z);
    if (d < st.r && d < bestD) { best = st; bestD = d; }
  }
  // Only stations around the hero keep their label: the yard stays readable (the gate is always marked).
  for (const st of hub.stations) st.label.visible = !lobby.on && (st.kind === 'gate' || st.kind === 'phase' || st.kind === 'door' || st === best || Math.hypot(player.pos.x - st.x, player.pos.z - st.z) < 6.5);
  if (best !== hub.nearest) {
    const prev = hub.nearest; hub.nearest = best;
    if (prev) { prev.near = false; prev.render(); }
    if (best) { best.near = true; best.render(); }
  }
  if (hub.pendingStation) {
    hub.pendingT -= dt;
    const st = hub.pendingStation;
    if (!player.autoMove || hub.pendingT <= 0) {
      hub.pendingStation = null;
      if (hub.pendingT > 0 && Math.hypot(player.pos.x - st.ax, player.pos.z - st.az) < 0.6) { player.face = Math.atan2(st.x - player.pos.x, st.z - player.pos.z); interactStation(st); }
      else player.autoMove = null;
    }
  }
  if (hub.nearest && (pressed.KeyE || pressed.Enter || pressed.NumpadEnter || gamepad.pressed[0])) interactStation(hub.nearest);
  if (hub.mode === 'warp') {
    if (player.pos.z > D - 0.95 && Math.abs(player.pos.x) < 2) switchHubRoom('patio');
    else if (gamepad.connected && gamepad.pressed[9]) quickStartPhase();
  } else if ((player.pos.z < -D + 1.05 && Math.abs(player.pos.x) < 1.8) || (gamepad.connected && gamepad.pressed[9])) switchHubRoom('warp');
}
function updateHubHud(dt) {
  if (game.state !== 'hub') return;
  const mpLabel = net.active ? `👥 Sala ${net.code || '…'} (${net.roster.length})` : '👥 Multiplayer';
  if ($('mpBtn')._v !== mpLabel) { $('mpBtn')._v = mpLabel; $('mpBtn').textContent = mpLabel; $('mpBtn').classList.toggle('on', net.active); }
  hub.hudT -= dt; if (hub.hudT > 0) return;
  hub.hudT = 0.2;
  const p = player, w = WEAPONS[meta.weapon], affinity = weaponAffinity(meta.hero, meta.weapon), heroName = heroDisplayName(meta.hero);
  const skin = currentSkin(), skinOn = skin && meta.equippedSkins[meta.hero] === skin.id;
  const special = p.heroT > 0 ? 'Poder em ação!' : p.safeT >= HERO_POWER_CHARGE.story ? `⭐ Poder PRONTO — ${inputDevice === 'pad' ? 'B' : 'botão direito / K'}` : `⭐ O poder do personagem só carrega em combate (${HERO_POWER_CHARGE.story}s sem dano)`;
  const key = [hub.mode, meta.canicas, meta.tigritos, meta.hero, meta.weapon, skinOn, special, meta.runs, meta.wins, meta.best, controllerStatus, inputDevice].join('|');
  if (key === hub.hudKey) return;
  hub.hudKey = key;
  setText($('hubBrand').querySelector('.hub-title'), hub.mode === 'warp' ? 'Sala das Fases' : 'Pátio de Treino');
  const combo = affinity.active
    ? `<div class="combo-affinity active">Combo ativo: +${Math.round(affinity.bonus * 100)}% de dano nos ataques básicos</div>`
    : `<div class="combo-affinity">Afinidade de ${heroName}: ${WEAPONS[affinity.weapon].icon} ${WEAPONS[affinity.weapon].name} (+${Math.round(affinity.bonus * 100)}%)</div>`;
  $('hubInfo').innerHTML = `<div class="hub-chip">🔮 <b>${meta.canicas}</b> bolinhas de gude</div><div class="hub-chip tig">🐯 <b>${meta.tigritos || 0}</b> Tigritos</div>
    <div class="hub-loadout"><div>${HERO_POWER_ICON[meta.hero]} <b>${heroName}</b>${skinOn ? ` · ${skin.icon} ${skin.name}` : ''}</div><div>${w.icon} ${w.name}</div>${combo}<div class="hub-special">${special}</div></div>`;
  $('hubStats').innerHTML = `<span id="controller-status">${controllerStatus}</span><br>Partidas: <b>${meta.runs}</b> · Vitórias: <b>${meta.wins}</b> · Fases zeradas: <b>${PHASES.filter((p) => meta.cleared[p.id]).length}/${PHASES.filter((p) => !p.soon).length}</b>`;
  const goal = hub.mode === 'warp' ? 'Escolha uma fase pelos <b>hologramas</b> · a porta ao sul volta ao pátio' : 'Siga o <b>tapete vermelho</b> até a <b>Sala das Fases</b> ao norte';
  $('hubHint').innerHTML = inputDevice === 'touch'
    ? `Stick esquerdo ou toque no chão para andar · toque numa estação para usá-la · stick direito ataca o boneco<br>${goal}`
    : inputDevice === 'pad'
    ? `${glyph('move')} andar · ${glyph('use')} usar estação · ${glyph('attack')} ataca o boneco · ${glyph('dash')} esquiva · ${glyph('emote')} emote · <span class="kb pad">Select</span> menu · <span class="kb pad">Start</span> ${hub.mode === 'warp' ? 'jogar' : 'Sala das Fases'}`
    : `${glyph('move')} andar · ${glyph('use')} usar estação · clique numa estação para ir até ela · ${glyph('attack')} ataca o boneco · ${glyph('dash')} esquiva · ${glyph('emote')} emote · ${glyph('pause')} menu<br>${goal}`;
}

// ---------- boot ----------
// Each logo copy gets its own ids: gradients referenced by url(#id) break when the first copy is hidden.
function logoCopy(prefix) {
  return $('logo-template').innerHTML.replace(/id="([^"]+)"/g, `id="${prefix}-$1"`).replace(/url\(#([^)]+)\)/g, `url(#${prefix}-$1)`)
    .replace(/(href|aria-labelledby)="#?([^"]+)"/g, (m, attr, ids) => `${attr}="${attr === 'href' ? '#' : ''}${ids.split(' ').map((id) => `${prefix}-${id}`).join(' ')}"`);
}
$('hubBrand').querySelector('.hub-logo').innerHTML = logoCopy('hublogo');
$('titleScreen').querySelector('.logo').innerHTML = logoCopy('titlelogo');
$('logo-template').remove();
$('mpBtn').addEventListener('click', (event) => { event.stopPropagation(); AudioSys.init(); if (game.state === 'hub' && !Menu.active) openMultiplayer(); });
$('mpBtn').addEventListener('pointerdown', (event) => event.stopPropagation());
openHub();
if (!location.search.includes('skiptitle')) openTitle(); else { game.state = 'hub'; }
renderer.setAnimationLoop(frame);
if (location.search.includes('debug')) window.__elTigreAdventures = { game, player, enemies, net, LOCAL_PLAYER, meta, hub, openHub, startRun, startWave, enterRoom, spawnEnemy, queueSpawn, openBoonModal, RUN_PLAN, toScreen, projs, killEnemy, playerHit, WEAPONS, HERO_WEAPON_AFFINITY, camera, CAM_OFF, saveMeta, renderer, scene, hurtPlayer, Menu, settings, AudioSys, world, ROOM_LAYOUTS, COMBAT_LAYOUTS, hitBreakablesCircle, pool, PHASES, POOL_START, ENEMY_DEFS, setPoolMode, pendingSpawns, br, vk, brAddItem, brTakeHit, damageEnemy, brSupplyDrop, setupPlayer, powerIntro, startPowerIntro, heroPortrait, HEROES, netMakeAvatar, netAvatarExtras, netRemoveAvatar, netPlayerState, lobby, lobbyEmote, brApplyWin, brDeclareWinner, EMOTES, EMOTE_UI, startEmote, emoteEnd, canEmote, brOpenChest, brShowEnd, brFighterObject, pressed, brInvUse, brInvActivate, brUpgradeWeapon, brUpgradeBoon, brUseItem, brRollLoot, BR_BOONS, BOON_BY_ID, brMateKey, brMateName, brMate, brTeamOf, brMyKey, brSameTeam, openMultiplayer, startBrBots, BR_MODES, openLobby, spawnTia, tiaState: () => tia, TIA_BOT };
