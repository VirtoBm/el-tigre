// ================= battle royale: bots =================
// Bots are kids from the neighbourhood ("Piá"/"Guria") with a hero's look and a weapon. They are enemies
// owned by the authority (guests see them as puppets, like any enemy). Every few tenths of a second a bot
// decides: run from the cold front, fight whoever it can see, grab better loot, open a chest, or roam.

ENEMY_DEFS.brBot = { name: 'Rival', hp: BR_HP, r: 0.5, speed: 6.3, br: true, build: brBuildBot, ai: aiBrBot, anim: animBrBot };
// Preferred distance to a target and time between attacks, per weapon.
const BR_BOT_RANGE = { nada: BR_PUNCH.range - 0.2, luvas: 1.9, vara: 4.6, bola: 7, pet: 3.6, controle: 6.2, lata: 7.5, raquete: 7.5, frango: 8, flor: 7.5, placa: 6.5, whisky: 7.5 };
const BR_BOT_CD = { nada: 0.5, luvas: 0.55, vara: 0.85, bola: 0.8, pet: 0.55, controle: 0.75, lata: 1.15, raquete: 0.7, frango: 0.85, flor: 0.6, placa: 0.8, whisky: 1.2 };

// Authority, at the start: who the bots are (seeded so names and looks repeat for the same match).
function brPlanBots() {
  const rng = brRng(br.seed ^ 0xb075), off = Math.floor(rng() * BR_BOT_NAMES.length);
  br.botPlan = [];
  for (let i = 0; i < br.botCount; i++) {
    const key = 'b:' + (i + 1);
    const spec = { key, name: brBotName(off + i), hero: brPickOne(NET_HERO_ORDER, rng), w: 'nada', r: 0, skill: +(0.5 + rng() * 0.5).toFixed(2) };
    br.botPlan.push(spec);
    br.fighters.set(key, { key, name: spec.name, alive: true });
  }
}
// Authority, when the jump starts: every bot falls with an umbrella onto its dealt spot (after the humans' spots).
function brSpawnBots() {
  (br.botPlan || []).forEach((spec, i) => {
    if (br.bots.has(spec.key)) return;
    const spot = br.spawnSpots?.[brTeamOf(spec.key)] || brPx(VK_POIS[Math.floor(Math.random() * VK_POIS.length)].px, VK_POIS[0].py), s = brFreeSpot(spot.x, spot.z, 5);
    brBotSpec = spec;
    let e;
    try { e = spawnEnemy('brBot', s.x, s.z); } finally { brBotSpec = null; }
    brBotAttach(e, spec);
    e.yOff = brFallY(br.t); e.spawning = true; e.data.brFall = true;
  });
}
function brBuildBot() {
  const s = brBotSpec || { hero: 'jorgito', w: 'nada' };
  const rig = buildKid(heroLook(s.hero, 'base'));
  rig.root.scale.setScalar(heroScale(s.hero));
  rig.brWMesh = equipWeapon(rig, s.w);
  return rig;
}
// On every machine, once the bot exists: its name, look and (on the authority) its brain.
function brBotAttach(e, spec) {
  e.brKey = spec.key; e.brName = spec.name; e.name = spec.name; e.brHero = spec.hero; e.brW = spec.w; e.brR = spec.r | 0;
  e.hp = e.maxHp = BR_HP; e.brArmor = 0; e.brVision = 0; e.pop = 0;
  br.bots.set(spec.key, e);
  if (brAuthority()) {
    const skill = clamp(+spec.skill || 0.7, 0.3, 1);
    // bots see as far as a hero in the fog does (a sharper bot a little farther); spyglasses widen it too
    e.bot = { w: spec.w, r: spec.r | 0, skill, sightK: 0.9 + skill * 0.25, sight: brVisionRadius(0) * (0.9 + skill * 0.25), think: rand(0, 0.3), atkCd: rand(0.5, 1.2), spCd: rand(3, 6), windT: 0, atk: 'attack', tgt: null, gx: e.pos.x, gz: e.pos.z,
      mode: 'roam', strafe: 1, strafeT: 0, stuckT: 0, lastX: e.pos.x, lastZ: e.pos.z, detourT: 0, detourA: 0, steerT: 0, steerA: 0, loot: null, chest: null };
  }
}
function brBotSetWeapon(e, w, r) {
  if (!WEAPONS[w] || e.dead) return;
  const old = e.rig.brWMesh;
  if (old) { unequipWeapon(old); disposeOwn(old); if (old.userData.twin) disposeOwn(old.userData.twin); }
  e.rig.brWMesh = equipWeapon(e.rig, w);
  e.brW = w; e.brR = clamp(r | 0, 0, 4);
  if (e.bot) { e.bot.w = w; e.bot.r = e.brR; }
}
function animBrBot(e, dt) {
  // A bot that wins the match plays its hero's emote on the winner screen (started in brShowEnd on every machine).
  if (e.emote) { netQuietly(() => emoteFrame(e, dt)); return; }
  const v = Math.hypot(e.vel.x, e.vel.z), mv = Math.min(1, v / 6), rig = e.rig, h = e.brHero;
  e.data.ph = (e.data.ph || 0) + v * dt * 1.7;
  animHero(h, rig, mv, e.data.ph);
  // boxing gloves punch with alternate hands (ss flips in brBotFire); the other glove stays up on guard
  const side = e.data.ss || 1, arm = swingArm(rig, e.bot?.w, side), off = arm === rig.arms[0] ? null : rig.arms[0];
  e.data.swingT = (e.data.swingT || 0) - dt;
  if (e.windup) { arm.rotation.set(-2.5 + Math.sin(e.anim * 30) * 0.15, 0, 0); if (off) off.rotation.set(-1.5, 0.35, 0); }
  else if (e.data.swingT > 0) { arm.rotation.set(-1.4, side * Math.cos(e.data.swingT * 30) * 1.2, 0); if (off) off.rotation.set(-1.5, 0.35, 0); }
  else { rig.arms[0].rotation.set(carryArmX(e.bot?.w, e.data.ph, mv), 0, 0); settleOffArm(rig, dt); }
}

// ---------- targets ----------
const brAtkTime = (f) => (f === LOCAL_PLAYER ? br.lastAtk : f.brAtkT ?? -9);
function brFighterTargets(self) {
  const out = [], p = LOCAL_PLAYER;
  if (br.phase !== 'live') return out;
  if (p.alive) out.push(p);
  for (const av of net.avatars.values()) if (av.alive && av.connected && av.s && game.time - av.sT < 1 && (av.s.y || 0) < 1) out.push(av);
  for (const o of br.bots.values()) if (o !== self && !o.dead && !o.spawning) out.push(o);
  // duos: a bot never aims at its partner
  const sk = self ? brKeyOf(self) : null;
  return sk && brDuo() ? out.filter((f) => !brSameTeam(sk, brKeyOf(f))) : out;
}
function brBotTargetValid(t) { return t === LOCAL_PLAYER ? t.alive : t.remote ? t.alive && t.connected : !t.dead && !t.spawning; }

// ---------- the brain ----------
function aiBrBot(e, dt) {
  const b = e.bot;
  if (!b || br.phase !== 'live' || e.spawning) { e.vel.set(0, 0, 0); return; }
  b.think -= dt; b.atkCd -= dt; b.spCd -= dt; b.strafeT -= dt; b.detourT -= dt; b.steerT -= dt;
  if (b.windT > 0) {
    b.windT -= dt; e.windup = true; e.vel.set(0, 0, 0);
    if (b.tgt && brBotTargetValid(b.tgt)) e.face = Math.atan2(b.tgt.pos.x - e.pos.x, b.tgt.pos.z - e.pos.z);
    if (b.windT <= 0) { e.windup = false; brBotFire(e); }
    return;
  }
  if (b.think <= 0) brBotThink(e);
  const ax = b.gx - e.pos.x, az = b.gz - e.pos.z, d = Math.hypot(ax, az);
  let want = d > 0.6 ? Math.atan2(ax, az) : null, speedK = 1;
  const t = b.tgt && brBotTargetValid(b.tgt) ? b.tgt : null;
  if (t && (b.mode === 'fight' || b.mode === 'zone')) {
    const dx = t.pos.x - e.pos.x, dz = t.pos.z - e.pos.z, td = Math.hypot(dx, dz), ta = Math.atan2(dx, dz), R = BR_BOT_RANGE[b.w] || 3;
    if (b.mode === 'fight') {
      if (b.strafeT <= 0) { b.strafe = Math.random() < 0.5 ? -1 : 1; b.strafeT = rand(0.8, 1.8); }
      if (td > R + 0.8) want = ta;
      else if (td < R - 1.6 && R > 3) want = ta + Math.PI;
      else { want = ta + b.strafe * Math.PI / 2; speedK = 0.6; }
    }
    if (b.atkCd <= 0 && td < R + 1.6) {
      e.face = ta;
      b.atk = b.spCd <= 0 && td < R + 1 ? 'special' : 'attack';
      b.windT = b.atk === 'special' ? 0.45 : 0.24 + (1 - b.skill) * 0.16;
      e.vel.set(0, 0, 0);
      return;
    }
  } else if (b.mode === 'chest' && b.chest) {
    if (!world.breakables.includes(b.chest)) { b.chest = null; b.think = 0; }
    else if (d < 1.9) {
      want = null; e.face = Math.atan2(ax, az);
      if (b.atkCd <= 0 && !b.chest.openT) { b.atkCd = 0.6; e.data.swingT = 0.15; brOpenChest(b.chest); }
    }
  } else if (b.mode === 'loot') {
    const item = br.items.get(b.loot);
    if (!item) b.think = 0;
    else if (Math.hypot(item.x - e.pos.x, item.z - e.pos.z) < 1.3) { brBotPickup(e, item); b.think = 0; }
  }
  if (want === null) { e.vel.set(0, 0, 0); return; }
  if (b.detourT > 0) want = b.detourA;
  else {
    if (b.steerT <= 0) { b.steerT = 0.12; b.steerA = brBotSteer(e, want) - want; }
    want += b.steerA;
  }
  const water = vkCoverAt(e.pos.x, e.pos.z) & VK_COVER.water ? 0.6 : 1;
  const sp = e.def.speed * e.sm * speedK * water * (0.85 + b.skill * 0.15);
  e.vel.set(Math.sin(want) * sp, 0, Math.cos(want) * sp);
  if (!(t && b.mode === 'fight')) e.face = want; else e.face = Math.atan2(t.pos.x - e.pos.x, t.pos.z - e.pos.z);
  // stuck against something: walk around it for a moment
  b.stuckT += dt;
  if (b.stuckT > 0.8) {
    if (Math.hypot(e.pos.x - b.lastX, e.pos.z - b.lastZ) < 0.9 && speedK === 1) { b.detourA = want + (Math.random() < 0.5 ? 1 : -1) * rand(1.2, 2.3); b.detourT = rand(0.5, 1.1); }
    b.stuckT = 0; b.lastX = e.pos.x; b.lastZ = e.pos.z;
  }
}
// First free direction around the wanted one (probes a step ahead).
function brBotSteer(e, a) {
  for (const o of [0, 0.45, -0.45, 0.95, -0.95, 1.5, -1.5, 2.2, -2.2]) {
    const x = e.pos.x + Math.sin(a + o) * 1.4, z = e.pos.z + Math.cos(a + o) * 1.4;
    if (spotFree(x, z, 0.5)) return a + o;
  }
  return a;
}
function brBotThink(e) {
  const b = e.bot; b.think = rand(0.22, 0.42);
  const x = e.pos.x, z = e.pos.z, zone = br.zone;
  // the circle that matters: the next one once it is drawn and about to close
  const safe = zone.next && (zone.state === 'shrink' || zone.left < 22) ? zone.next : zone;
  const sd = Math.hypot(x - safe.x, z - safe.z), outside = brOutside(zone, x, z);
  // the closest fighter it can see (not hidden in a bush, not behind a hall's walls)
  let tgt = null, td = b.sight;
  const myHall = vkHallAt(x, z);
  for (const f of brFighterTargets(e)) {
    const d = Math.hypot(f.pos.x - x, f.pos.z - z) - (f === b.tgt ? 3 : 0);
    if (d >= td) continue;
    const raw = Math.hypot(f.pos.x - x, f.pos.z - z);
    if (raw > 4.5 && (vkCoverAt(f.pos.x, f.pos.z) & VK_COVER.bush) && game.time - brAtkTime(f) > 1.2) continue;
    if (raw > 6 && vkHallAt(f.pos.x, f.pos.z) !== myHall) continue;
    td = d; tgt = f;
  }
  b.tgt = tgt;
  const dist = tgt ? Math.hypot(tgt.pos.x - x, tgt.pos.z - z) : Infinity;
  if (outside || (safe.r > 2 && sd > safe.r * 0.82 && dist > 6)) {
    b.mode = 'zone';
    const a = Math.atan2(safe.x - x, safe.z - z) + rand(-0.35, 0.35), go = Math.min(18, Math.max(4, sd - safe.r * 0.5));
    b.gx = x + Math.sin(a) * go; b.gz = z + Math.cos(a) * go;
    return;
  }
  const hurt = e.hp < 35 && e.brArmor <= 0, unarmed = !!WEAPONS[b.w]?.hidden;
  // empty-handed bots only punch a rival who is already close; otherwise they go looting for a weapon
  if (tgt && !(hurt && dist > 4 && Math.random() < 0.6) && (!unarmed || dist < 4)) { b.mode = 'fight'; return; }
  const item = brBotWantedItem(e);
  // duos: a bot with nothing better to do sticks with its partner (a hero gets an escort, two bots roam together)
  const mateKey = brDuo() ? brMateOf(br.teams, e.brKey) : null, mate = mateKey && brKeyAlive(mateKey) ? brFighterObject(mateKey) : null;
  if (mate && mate.pos && !item && Math.hypot(mate.pos.x - x, mate.pos.z - z) > 9 && (mate === LOCAL_PLAYER || mate.remote || mateKey > e.brKey)) {
    b.mode = 'roam'; const a = rand(0, TAU), r = rand(2.5, 5);
    b.gx = mate.pos.x + Math.sin(a) * r; b.gz = mate.pos.z + Math.cos(a) * r; return;
  }
  if (item) { b.mode = 'loot'; b.loot = item.id; b.gx = item.x; b.gz = item.z; return; }
  const chest = brBotChest(e);
  if (chest) { b.mode = 'chest'; b.chest = chest; b.gx = chest.x; b.gz = chest.z; return; }
  if (b.mode !== 'roam' || Math.hypot(b.gx - x, b.gz - z) < 2.5 || Math.random() < 0.04) {
    b.mode = 'roam';
    for (let i = 0; i < 12; i++) {
      const poi = VK_POIS[Math.floor(Math.random() * VK_POIS.length)], c = brPx(poi.px, poi.py);
      const gx = c.x + rand(-6, 6), gz = c.z + rand(-6, 6);
      if (Math.hypot(gx - safe.x, gz - safe.z) < safe.r * 0.85 || i === 11) { b.gx = gx; b.gz = gz; break; }
    }
  }
}
function brBotWantedItem(e) {
  // an unarmed bot looks farther for something to hold
  const b = e.bot; let best = null, bd = WEAPONS[b.w]?.hidden ? 40 : 20;
  for (const item of br.items.values()) {
    if (br.pending.has(item.id)) continue;
    const it = item.it, d = Math.hypot(item.x - e.pos.x, item.z - e.pos.z);
    if (d >= bd) continue;
    const want = it.k === 'w' ? (WEAPONS[b.w]?.hidden || it.r > b.r) : it.k === 'h' ? e.hp < 75 : it.k === 'a' ? e.brArmor < BR_ARMOR_MAX : it.k === 'v' ? e.brVision < BR_VISION_STEPS : false;
    if (want) { bd = d; best = item; }
  }
  return best;
}
function brBotChest(e) {
  let best = null, bd = 18;
  for (const c of world.breakables) {
    if (c.kind !== 'bau' && c.kind !== 'carga') continue;
    const d = Math.hypot(c.x - e.pos.x, c.z - e.pos.z);
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}
// Authority: a bot takes an item (everyone removes it; weapons swap and the old one drops).
function brBotPickup(e, item) {
  const it = item.it, b = e.bot;
  brRemoveItem(item.id);
  if (net.inRun) netBroadcast({ t: 'bx', id: item.id, to: e.brKey });
  if (it.k === 'w') {
    if (!WEAPONS[b.w]?.hidden) brSpawnItems([{ k: 'w', w: b.w, r: b.r }], item.x, item.z);
    brBotSetWeapon(e, it.w, it.r);
    if (net.inRun) netBroadcast({ t: 'bq', k: e.brKey, w: it.w, r: it.r });
  } else if (it.k === 'h') e.hp = Math.min(e.maxHp, e.hp + BR_HEALS[it.h].heal);
  else if (it.k === 'a') e.brArmor = Math.min(BR_ARMOR_MAX, e.brArmor + BR_ARMOR_PIECE);
  else if (it.k === 'v') { e.brVision = Math.min(BR_VISION_STEPS, e.brVision + 1); b.sight = brVisionRadius(e.brVision) * b.sightK; }
}

// ---------- attacks ----------
function brBotFire(e) {
  const b = e.bot, t = b.tgt;
  if (!t || !brBotTargetValid(t)) { b.atkCd = 0.3; return; }
  const unarmed = !!WEAPONS[b.w]?.hidden, sp = b.atk === 'special' && !unarmed, w = b.w, src = sp ? 'special' : 'attack';
  const lead = 0.3 * b.skill, err = (1 - b.skill) * 0.32;
  const tx = t.pos.x + (t.vel?.x || 0) * lead, tz = t.pos.z + (t.vel?.z || 0) * lead;
  const a = Math.atan2(tx - e.pos.x, tz - e.pos.z) + rand(-err, err);
  e.face = a; e.data.swingT = 0.16; e.brAtkT = game.time;
  const dmg = (base) => brPvpDamage(base, w, src, b.r);
  const ox = e.pos.x + Math.sin(a) * 0.6, oz = e.pos.z + Math.cos(a) * 0.6;
  const shot = (o) => spawnProj(Object.assign({ owner: 'b', bot: e, x: ox, z: oz, y: 1, life: 1, knock: 2, pierce: 0, bounce: 0 }, o));
  if (unarmed) {
    // a bare-handed punch: same reach and damage as the hero's (BR_PUNCH), alternating hands
    const P = BR_PUNCH; e.data.ss = -(e.data.ss || 1);
    swingArc(e.pos.x, e.pos.z, a, P.range, P.arc, '#f1f3f5', 0.22); AudioSys.sfx('punch', e.pos.x);
    brBotArea(e, (f) => { const dx = f.pos.x - e.pos.x, dz = f.pos.z - e.pos.z, d = Math.hypot(dx, dz); return d < P.range + 0.5 && Math.abs(angDiff(a, Math.atan2(dx, dz))) < P.arc / 2 + 0.25; }, dmg(P.dmg), P.knock);
  } else if (w === 'luvas') {
    const range = sp ? 3.2 : 2.5, arc = sp ? TAU : 2.0;
    e.data.ss = sp ? 1 : -(e.data.ss || 1);
    swingArc(e.pos.x, e.pos.z, a, range, arc, sp ? '#e63946' : '#ff3b30', 0.25); AudioSys.sfx('punch', e.pos.x);
    if (sp) shockRing(e.pos.x, e.pos.z, 3.2, 0.3, '#e63946');
    brBotArea(e, (f) => { const dx = f.pos.x - e.pos.x, dz = f.pos.z - e.pos.z, d = Math.hypot(dx, dz); return d < range + 0.5 && (arc >= TAU - 0.01 || Math.abs(angDiff(a, Math.atan2(dx, dz))) < arc / 2 + 0.25); }, dmg(sp ? 38 : 15), sp ? 9 : 3.5);
  } else if (w === 'vara') brBotWhip(e, a, sp ? 8.6 : 5.6, dmg(sp ? 28 : 20), sp);
  else if (w === 'lata' || (w === 'pet' && sp)) {
    const pet = w === 'pet', r = pet ? 3 : sp ? 3.8 : 2.8, d = Math.min(pet || sp ? 11 : 9, Math.hypot(tx - e.pos.x, tz - e.pos.z)), dd = dmg(pet ? 40 : sp ? 42 : 24);
    const lx = clamp(e.pos.x + Math.sin(a) * d, -BR_MAP.W + 0.5, BR_MAP.W - 0.5), lz = clamp(e.pos.z + Math.cos(a) * d, -BR_MAP.D + 0.5, BR_MAP.D - 0.5), dur = pet ? 0.6 : 0.72;
    const mesh = weaponMesh(w); mesh.scale.setScalar(pet ? 1.4 : 0.45); mesh.userData.wk = w;
    teleCircle(lx, lz, r, dur, pet ? '#ffd166' : '#f4a261'); AudioSys.sfx(pet ? 'shoot' : 'can', e.pos.x);
    lob({ fromX: e.pos.x, fromZ: e.pos.z, toX: lx, toZ: lz, dur, h: pet ? 4 : 4.5, y0: 1.1, mesh, trail: pet ? '#f6ead2' : '#f4a261', onLand: (x, z) => {
      burst(x, 0.4, z, ['#ff9f1c', '#ffd166', '#ffffff', '#6c757d'], 16 + r * 4, r * 3, 0.3, 0.55, -10, 5);
      shockRing(x, z, r, 0.25, '#ff9f1c'); AudioSys.sfx('boom', x);
      if (Math.hypot(LOCAL_PLAYER.pos.x - x, LOCAL_PLAYER.pos.z - z) < 14) addShake(0.15);
      brBotArea(e, (f) => Math.hypot(f.pos.x - x, f.pos.z - z) < r + 0.4, dd, 5, x, z);
    } });
  } else if (w === 'whisky') {
    // Molotov: the bottle bursts into a fire pool that keeps setting fighters inside it on fire.
    const r = sp ? 2.5 : 2.2, d = Math.min(sp ? 9.5 : 8.5, Math.hypot(tx - e.pos.x, tz - e.pos.z)), dd = dmg(sp ? 16 : 12);
    const lx = clamp(e.pos.x + Math.sin(a) * d, -BR_MAP.W + 0.5, BR_MAP.W - 0.5), lz = clamp(e.pos.z + Math.cos(a) * d, -BR_MAP.D + 0.5, BR_MAP.D - 0.5);
    const mesh = weaponMesh('whisky'); mesh.scale.setScalar(1.15);
    teleCircle(lx, lz, r, 0.62, '#ff8c1a'); AudioSys.sfx('swing', e.pos.x);
    lob({ fromX: e.pos.x, fromZ: e.pos.z, toX: lx, toZ: lz, dur: 0.62, h: 3.8, y0: 1.2, mesh, trail: '#ff8c1a', onLand: (x, z) => {
      AudioSys.sfx('glass', x); AudioSys.sfx('fire', x);
      burst(x, 0.4, z, ['#ff6b1a', '#ffd43b', '#e63946'], 16, 5, 0.22, 0.5, -4, 5);
      firePool(x, z, r, sp ? 3 : 2.6, 0, 0, 'attack'); // the picture only: the bot's own ticks below deal the damage
      const fire = { burn: 3, burnDps: sp ? 9 : 7 };
      brBotArea(e, (f) => Math.hypot(f.pos.x - x, f.pos.z - z) < r + 0.4, dd, 1.5, x, z);
      for (let k = 1; k <= 4; k++) later(k * 0.55, () => { if (!e.dead) for (const f of brFighterTargets(e)) if (Math.hypot(f.pos.x - x, f.pos.z - z) < r + 0.4) brDealFromBot(e, f, 1, { knock: 0, st: fire }); });
    } });
  } else if (w === 'pet') {
    for (let i = 0; i < 3; i++) { const aa = a + rand(-0.3, 0.3), s = rand(15, 19); shot({ kind: 'fizz', vx: Math.sin(aa) * s, vz: Math.cos(aa) * s, r: rand(0.14, 0.24), dmg: dmg(4), life: 0.34, knock: 0.8, y: 0.9 }); }
    AudioSys.sfx('spray', e.pos.x);
  } else {
    const [kind, r, speed, base, bounce, life] = { bola: ['ball', 0.28, 22, 17, 2, 0.9], controle: ['pad', 0.3, 21, 16, 0, 0.45], raquete: ['tennisball', 0.2, 20, 15, 3, 1], frango: ['chicken', 0.28, 19, 9, 0, 1], flor: ['fireball', 0.26, 17, 11, 1, 1.15], placa: ['board', 0.3, 18, 15, 0, 0.6] }[w] || ['pebble', 0.2, 18, 10, 0, 1];
    const n = sp ? (w === 'placa' ? 2 : 3) : 1, st = w === 'flor' ? { burn: 3, burnDps: sp ? 9 : 6 } : w === 'placa' ? { shock: 2.5, shockDps: sp ? 10 : 6 } : null;
    for (let i = 0; i < n; i++) { const aa = a + (i - (n - 1) / 2) * (w === 'placa' ? 0.3 : 0.16); shot({ kind, r, vx: Math.sin(aa) * speed, vz: Math.cos(aa) * speed, dmg: dmg(sp ? Math.round(base * 1.3) : base), bounce, life, knock: 2.5, poison: w === 'frango', st }); }
    AudioSys.sfx(w === 'bola' ? 'kick' : w === 'flor' ? 'fireball' : w === 'placa' ? 'zap' : 'shoot', e.pos.x);
  }
  b.atkCd = (BR_BOT_CD[w] || 0.8) * rand(1, 1.45) / (0.7 + b.skill * 0.3);
  if (sp) b.spCd = rand(5, 8);
}
// The fishing line: a straight crack that hits everyone on it; the special one reels the first in.
function brBotWhip(e, a, len, dmg, sp) {
  const x0 = e.pos.x, z0 = e.pos.z, x1 = x0 + Math.sin(a) * len, z1 = z0 + Math.cos(a) * len;
  AudioSys.sfx('whip', x0);
  for (let s = 0.6; s < len; s += 0.35) particle(x0 + Math.sin(a) * s, 1.05, z0 + Math.cos(a) * s, 0, 0.2, 0, s > len - 0.6 ? '#ffd166' : '#e9ecef', 0.07, 0.18, 0, 0);
  let pulled = false;
  const hits = brFighterTargets(e).filter((f) => segmentDistance(f.pos.x, f.pos.z, x0, z0, x1, z1) < 0.7).sort((p, q) => Math.hypot(p.pos.x - x0, p.pos.z - z0) - Math.hypot(q.pos.x - x0, q.pos.z - z0));
  for (const f of hits) {
    const o = { knock: sp ? 0 : 2.6 };
    if (sp && !pulled) { pulled = true; const d = Math.hypot(f.pos.x - x0, f.pos.z - z0), k = Math.min(BR_PULL_MAX, Math.max(0, d - 1.3)) / (d || 1); o.dp = [(x0 - f.pos.x) * k, (z0 - f.pos.z) * k]; AudioSys.sfx('reel', x0); }
    brDealFromBot(e, f, dmg, o);
  }
}
function brBotArea(e, test, dmg, knock, cx = e.pos.x, cz = e.pos.z) {
  for (const f of brFighterTargets(e)) if (test(f)) brDealFromBot(e, f, dmg, { knock, fromX: cx, fromZ: cz });
}
// A bot's hit lands: on this machine's hero, on a rival hero (sent to their machine) or on another bot.
function brDealFromBot(e, f, dmg, o = {}) {
  if (brSameTeam(e.brKey, brKeyOf(f))) return false;
  const fx = o.fromX ?? e.pos.x, fz = o.fromZ ?? e.pos.z, kn = o.knock ?? 2;
  let kx = f.pos.x - fx, kz = f.pos.z - fz; const l = Math.hypot(kx, kz) || 1; kx = kx / l * kn; kz = kz / l * kn;
  const ic = WEAPONS[e.bot?.w || e.brW]?.icon || '💥';
  if (f === LOCAL_PLAYER) return brTakeHit({ k: e.brKey, n: e.brName, ic, d: dmg, x: e.pos.x, z: e.pos.z, kb: [kx, kz], st: o.st || null, dp: o.dp || null });
  if (f.remote) {
    if (f.invuln > 0) return false;
    const h = brOut(f.id, e.brKey, e.brName, ic);
    h.d += dmg; h.x = +e.pos.x.toFixed(2); h.z = +e.pos.z.toFixed(2); h.kb[0] += kx; h.kb[1] += kz;
    if (o.st) { h.st ||= {}; for (const k in o.st) h.st[k] = Math.max(h.st[k] || 0, o.st[k]); }
    if (o.dp) { h.dp[0] += o.dp[0]; h.dp[1] += o.dp[1]; }
    return true;
  }
  if (f.dead || f.spawning) return false;
  brHitBy = e.brKey;
  try { damageEnemy(f, dmg); } finally { brHitBy = null; }
  if (!f.dead) {
    f.kb.x += kx; f.kb.z += kz;
    if (o.st) for (const k in o.st) f.st[k] = Math.max(f.st[k] || 0, o.st[k]);
    if (o.dp) { f.pos.x += o.dp[0]; f.pos.z += o.dp[1]; }
  }
  return true;
}
// Bot projectiles (owner 'b'), checked on the authority only (from updateProjs).
function brBotProjHits(pr) {
  const e = pr.bot; if (!e) return;
  for (const f of brFighterTargets(e)) {
    if (pr.hit.has(f)) continue;
    const dx = f.pos.x - pr.x, dz = f.pos.z - pr.z, rr = (f.r || 0.5) * 0.85 + pr.r;
    if (dx * dx + dz * dz >= rr * rr) continue;
    pr.hit.add(f);
    const st = pr.st || (pr.poison ? { poison: 3, poisonDps: 5, stun: 0.6 } : null);
    if (brDealFromBot(e, f, pr.dmg, { knock: pr.knock, fromX: pr.x - pr.vx * 0.05, fromZ: pr.z - pr.vz * 0.05, st })) {
      burst(pr.x, pr.y, pr.z, pr.kind === 'fizz' ? ['#7a4419', '#f6ead2'] : '#ffffff', 3, 2.5, 0.12, 0.25);
      if (pr.pierce-- <= 0) { pr.dead = true; break; }
    }
  }
}
// Crowd control on bots follows the same caps as on heroes (from updateEnemy, before the bot acts).
function brCapStatus(e, dt) {
  const st = e.st, now = game.time;
  const req = Math.max(st.stun, st.embarrass, st.food, st.glitch || 0);
  if (req > 0 && now >= (e.brStunEnd || 0) && now >= (e.brImmune || 0)) { e.brStunEnd = now + Math.min(BR_STUN_MAX, req); e.brImmune = now + BR_STUN_IMMUNE; }
  st.stun = Math.max(0, (e.brStunEnd || 0) - now); st.embarrass = 0; st.food = Math.min(st.food, st.stun);
  st.slowAmt = Math.min(st.slowAmt, BR_SLOW_MAX); st.slow = Math.min(st.slow, 2.5);
  st.burnDps = Math.min(st.burnDps, BR_DOT_MAX); st.poisonDps = Math.min(st.poisonDps, BR_DOT_MAX); st.shockDps = Math.min(st.shockDps || 0, BR_DOT_MAX);
  st.glitch = Math.min(st.glitch || 0, st.stun);
  const l = Math.hypot(e.kb.x, e.kb.z); if (l > BR_KNOCK_MAX) { e.kb.x *= BR_KNOCK_MAX / l; e.kb.z *= BR_KNOCK_MAX / l; }
}
// A bot fell (killEnemyFx on every machine; the authority announces it and drops its loot).
function brBotKilled(e) {
  if (e.tag) { removeLabel(e.tag); e.tag = null; }
  if (!brAuthority() || !e.brKey) return;
  const k = e.lastBy || 'self';
  const kb = k.startsWith('b:') ? br.bots.get(k) : null;
  const ic = k === 'zone' ? '❄️' : kb ? WEAPONS[kb.bot?.w || kb.brW]?.icon : k === brMyKey() ? WEAPONS[LOCAL_PLAYER.weapon]?.icon : WEAPONS[net.avatars.get(k.slice(2))?.weapon]?.icon;
  brOnFighterDown(e.brKey, k, ic || '💥', { w: e.bot?.w || e.brW, r: e.bot?.r ?? e.brR, a: e.brArmor || 0, v: e.brVision || 0 }, e.pos.x, e.pos.z);
}
// Expelled by Bruno's VAR: rivals are not sent off the map, they take a capped hit and a shove instead.
function brExpel(e) {
  if (!brNear(e, 16) || e.brExpelPower === br.powerId) return;
  e.brExpelPower = br.powerId;
  const p = LOCAL_PLAYER, dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, l = Math.hypot(dx, dz) || 1;
  heroPowerHit = true;
  try { damageEnemy(e, BR_POWER_HIT, 'crit'); } finally { heroPowerHit = false; }
  e.kb.x += dx / l * 10; e.kb.z += dz / l * 10;
  netQuietly(() => floatText(e.pos.x, 2.6, e.pos.z, '🟥 CARTÃO!', 'hurt'));
}
