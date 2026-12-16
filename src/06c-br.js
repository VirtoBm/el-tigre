// ================= battle royale: the match =================
// Solo against bots, or a room of up to 20 friends (heroes and weapons can repeat) topped up with bots.
// Who decides what:
// - the authority (the room's host, or this machine in a solo match) runs the clock, the bots, the items,
//   the eliminations and the winner;
// - every machine moves its own hero and judges its own hits on the others (shooter's view): a rival hero is
//   a local stand-in enemy (a "proxy") that follows their avatar; what lands on it is sent to its owner,
//   whose machine applies the coat, the crowd-control caps and the fall.
// Map: 02b-viking.js · pure rules (zone, loot, damage): 00-br-rules.js · bots: 06d-br-bots.js.

// Blessings that can come out of chests (the ones that make sense against other heroes).
const BR_BOONS = ['ruana', 'tinto', 'pique', 'dash_extra', 'dash_golpe', 'aji_ataque', 'aji_especial', 'aji_trompo', 'apito_dash', 'chute_forte', 'critico', 'especial_forte',
  'totes_ataque', 'totes_especial', 'totes_trompo', 'totes_dash', 'chiclete_ataque', 'chiclete_especial', 'chiclete_trompo'];
// Hero powers were made to sweep crowds: against heroes each hit and each activation are capped.
const BR_POWER_HIT = 30, BR_POWER_TOTAL = 50;
// A guest only receives what happens this close to their camera; items and tags are only drawn near it.
const BR_VIEW_R = 52, BR_FALL_H = 16, BR_GRAB_R = 1.3, BR_WEAPON_R = 2;
let brBotSpec = null, brHitBy = null;
const br = {
  active: false, seed: 1, t: 0, phase: 'off', circles: null, zone: null, zoneKey: '', land: null, landName: '',
  rarity: 0, armor: 0, kills: 0, placement: 0, alive: 0, total: 0, humans: 1, botCount: 0, botOption: 'fill',
  st: null, items: new Map(), nextItemId: 10000, pending: new Map(), nearItem: null, prompt: null, promptKey: '',
  proxies: new Map(), fighters: new Map(), bots: new Map(), out: new Map(), sendT: 0, lastHit: null, lastAtk: -9, hidden: false,
  mapOpen: false, endShown: false, deathShown: false, winner: null, nearChest: null, win: null, zoneTick: 0, prevHeroT: 0, powerDealt: new Map(),
  feed: [], spectate: null, deathLine: '', diedAt: 0, meshes: null, umbrellas: new Map(), hudT: 0, mapT: 0, frostK: 0, supplies: [], supplyDone: 0,
  subjectHall: null, itemT: 0, startedAt: 0,
  // vision: how many spyglasses this hero holds; the camera starts close and pulls back with each one (BR_VISION).
  // camK is the smoothed zoom factor (1 = the normal camera distance, reached with every spyglass)
  vision: 0, camK: 1,
  // backpack (BR_INV.slots entries, null or { k, h?, n }), the single blessing in the upgrade slot ({ b, r, lvl } or null),
  // upgrade XP in hand and which HUD cell the gamepad highlights (0-2 backpack, 3 blessing, 4 weapon).
  inv: [], boon: null, xp: 0, invSel: 0,
  // solo or duos (BR_MODES): `teams` is the same on every machine (brMakeTeams from the seed); `wantMode` is the
  // choice made on the hub pad for a match against bots (a room takes the host's net.brMode).
  mode: 'solo', teams: [], wantMode: 'solo',
};
function brResetStatus() { br.st = { burn: 0, burnDps: 0, burnTick: 0, poison: 0, poisonDps: 0, poisonTick: 0, shock: 0, shockDps: 0, shockTick: 0, slow: 0, slowAmt: 0, stun: 0, immune: 0 }; }
brResetStatus();
function brAuthority() { return !net.inRun || net.host; }
function brMyId() { return net.inRun ? net.id : 'me'; }
function brMyKey() { return 'p:' + brMyId(); }
function brMyName() { return net.inRun ? netName() : 'Você'; }
function brPhaseAt(t) { return t < BR_DROP_PICK ? 'pick' : t < BR_ZONE_T0 ? 'fall' : 'live'; }
function brFallY(t) { const k = clamp((t - BR_DROP_PICK) / BR_DROP_FALL, 0, 1); return BR_FALL_H * Math.pow(1 - k, 1.15); }
function brInputBlocked() { return br.active && (br.phase !== 'live' || br.st.stun > 0); }
// On the winner screen the champion (and nobody else) may keep playing their hero's emote.
function brWinnerCanEmote() { return br.active && br.phase === 'over' && br.endShown && !!br.winner && (br.winner.w === brMyKey() || (brIWon() && LOCAL_PLAYER.alive)); }
// ---------- teams (solo = teams of one, duos = pairs) ----------
function brDuo() { return br.mode === 'duo'; }
function brTeamOf(key) { return brTeamIndex(br.teams, key); }
function brSameTeam(a, b) { if (!a || !b || a === b || !brDuo()) return false; const t = brTeamOf(a); return t >= 0 && t === brTeamOf(b); }
function brMateKey() { return brDuo() ? brMateOf(br.teams, brMyKey()) : null; }
function brMate() { return brFighterObject(brMateKey()); }
// The fighter key of anything that can be hit or seen: the local hero, a rival's avatar, a stand-in or a bot.
function brKeyOf(o) { return !o ? null : o === LOCAL_PLAYER ? brMyKey() : o.proxy ? 'p:' + o.av.id : o.remote ? 'p:' + o.id : o.brKey || null; }
function brKeyName(key) { const f = br.fighters.get(key); return f ? f.name : key === brMyKey() ? brMyName() : brFighterObject(key)?.name || brFighterObject(key)?.brName || 'sua dupla'; }
function brKeyAlive(key) { return !!br.fighters.get(key)?.alive; }
function brMateName() { return brKeyName(brMateKey()); }
function brIWon() { const w = br.winner; return !!w && (w.w === brMyKey() || (Array.isArray(w.team) && w.team.includes(brMyKey()))); }
function brSpeedMult() {
  let k = br.st.slow > 0 ? 1 - br.st.slowAmt : 1;
  if (vkCoverAt(LOCAL_PLAYER.pos.x, LOCAL_PLAYER.pos.z) & VK_COVER.water) k *= 0.6;
  return k;
}
// Limited vision: the camera sits close to the hero and pulls back with every spyglass (brVisionRadius / max).
// Spectators get the full view; falling with the umbrella pulls the camera back further.
function brCamZoom() { return !br.active ? 1 : br.phase === 'over' && br.endShown ? 0.62 : br.phase === 'fall' ? 1.3 : LOCAL_PLAYER.alive ? br.camK : 1.12; }
function brNear(e, r) { const s = netCameraSubject(); return Math.hypot(e.pos.x - s.pos.x, e.pos.z - s.pos.z) < r; }

// ---------- start / stop ----------
function brStart() {
  const p = LOCAL_PLAYER, room = net.inRun;
  Object.assign(br, {
    active: true, seed: room ? net.brSeed >>> 0 : Math.floor(Math.random() * 2 ** 31), t: 0, phase: 'pick', zoneKey: '', rarity: 0, armor: 0, kills: 0, placement: 0,
    nextItemId: 10000, nearItem: null, nearChest: null, win: null, promptKey: '', sendT: 0, lastHit: null, lastAtk: -9, hidden: false, mapOpen: false, endShown: false, deathShown: false,
    winner: null, zoneTick: 0.5, prevHeroT: 0, feed: [], spectate: null, deathLine: '', hudT: 0, mapT: 0, frostK: 0, supplies: [], supplyDone: 0,
    subjectHall: null, itemT: 0, startedAt: game.time, botOption: room ? net.brBots ?? 'fill' : 'fill', topN: {}, cheerT: 0, vision: 0, camK: brVisionRadius(0) / BR_VISION.max,
    mode: brModeOf(room ? net.brMode : br.wantMode), teams: [], mateT: 0,
    inv: new Array(BR_INV.slots).fill(null), boon: null, xp: 0, invSel: 0, invHint: false, xpHint: false,
  });
  brResetStatus();
  br.items.clear(); br.pending.clear(); br.proxies.clear(); br.fighters.clear(); br.bots.clear(); br.out.clear(); br.powerDealt.clear(); br.umbrellas.clear();
  game.type = 'br'; game.begun = true; game.cleared = false; game.exits = []; game.room = 0; game.wave = 0; game.waves = [];
  document.body.classList.add('br'); $('brHud').classList.remove('hidden');
  buildVikingMap();
  // Everyone gets the same health, lands empty-handed (weapons come from the map) and without dashes (running shoes).
  p.maxHp = BR_HP; p.hp = BR_HP; p.revives = 0; p.kills = 0;
  brEquip('nada', 0); p.dashCharges = 0; p.dashRegen = 0;
  // Chests and floor loot come out the same on every machine (fixed spots, rolled from the match seed).
  for (const c of vk.chests) spawnBreakable('bau', c.x, c.z);
  const rng = brRng(br.seed ^ 0x10075);
  vk.lootSpots.forEach((s, i) => brAddItem(i + 1, s.x, s.z, brRollLoot('floor', rng, BR_BOONS)[0]));
  br.circles = brZoneCircles(br.seed); br.zone = brZoneAt(br.circles, 0);
  brBuildZoneMeshes();
  // Who is in the match: the people in the room (or just you) plus bots.
  br.humans = room ? net.roster.length : 1;
  br.botCount = brDuo() ? brDuoBotCount(br.humans, br.botOption) : Math.max(brBotCount(br.humans, br.botOption), 2 - br.humans);
  br.total = br.humans + br.botCount; br.alive = br.total;
  // The roster (names, keys, bots' looks) is rolled from the seed, so every machine knows who is who and who is
  // paired with whom; the authority alone acts on it (eliminations, the winner).
  if (room) for (const r of net.roster) br.fighters.set('p:' + r.id, { key: 'p:' + r.id, name: r.name, alive: true });
  else br.fighters.set('p:me', { key: 'p:me', name: 'Você', alive: true });
  brPlanBots();
  br.teams = brMakeTeams(br.seed, [...br.fighters.keys()], br.mode);
  // Landing: every team is dealt a random spot spread over the map (seeded, same on every machine), partners land
  // together; the map opens for a moment to show it.
  br.spawnSpots = brSpawnSpots(br.seed, br.teams.length);
  const mine = br.spawnSpots[Math.max(0, brTeamOf(brMyKey()))] || br.spawnSpots[0];
  br.land = { x: mine.x, z: mine.z };
  p.pos.set(br.land.x, 0, br.land.z); p.vel.set(0, 0, 0); p.root.visible = false;
  brOpenMap(true);
  AudioSys.sfx('warp');
  if (brDuo()) showBanner('🤝 Battle Royale em Duplas', `${br.teams.length} duplas na Associação Viking · sua dupla: ${netEsc(brMateName())}`, 3.2);
  else showBanner('🪂 Battle Royale Viking', `${br.total} na Associação Viking · o último de pé vence`, 3);
}
function brStop() {
  if (!br.active && !br.meshes) return;
  br.active = false; br.phase = 'off';
  brHideWin();
  for (const it of br.items.values()) brDisposeItem(it);
  br.items.clear(); br.pending.clear(); br.proxies.clear(); br.bots.clear(); br.fighters.clear(); br.out.clear(); br.teams = [];
  for (const [root, m] of br.umbrellas) root.remove(m); br.umbrellas.clear();
  for (const s of br.supplies) if (s.mesh) { scene.remove(s.mesh); disposeOwn(s.mesh); }
  br.supplies = [];
  if (br.meshes) { for (const m of br.meshes.list) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); } br.meshes = null; }
  br.prompt = null;
  document.body.classList.remove('br'); $('brHud').classList.add('hidden'); $('brMap').classList.add('hidden'); $('brFrost').style.opacity = 0;
  const sp = $('slotSp'); sp.style.borderColor = ''; sp._borderColor = undefined;
  const inv = $('brInv'); if (inv) { inv.innerHTML = ''; inv._html = ''; }
  br.inv = []; br.boon = null; br.xp = 0; br.invHint = false; br.xpHint = false;
  if (scene.fog) scene.fog._fit = 0;
  vkSee.uSeeP.value.set(0, -99, 0);
}

// ---------- per frame (gameplay: inside updateGame) ----------
// Before the heroes act: the rivals' stand-ins move to their avatars and a new hero power starts a new cap.
function brBeforeUpdate() {
  const p = LOCAL_PLAYER;
  if (p.heroT > 0 && !(br.prevHeroT > 0)) { br.powerDealt.clear(); br.powerId = (br.powerId || 0) + 1; }
  br.prevHeroT = p.heroT;
  if (p.swingT > 0 || p.whipT > 0 || p.aimLock > 0.2) br.lastAtk = game.time;
  if (!net.inRun) return;
  for (const [id, e] of br.proxies) if (!net.avatars.has(id)) { const i = enemies.indexOf(e); if (i >= 0) enemies.splice(i, 1); br.proxies.delete(id); }
  for (const av of net.avatars.values()) {
    let e = br.proxies.get(av.id);
    if (!e) { e = brMakeProxy(av); br.proxies.set(av.id, e); enemies.push(e); }
    const fresh = av.s && game.time - av.sT < 0.8;
    e.pos.set(av.pos.x, 0, av.pos.z); e.vel.copy(av.vel); e.face = av.face;
    e.spawning = !(av.alive && av.connected && fresh && br.phase === 'live' && (av.s.y || 0) < 1);
    e.data.invuln = av.invuln > 0; e.dead = false;
    if (game.time - (e.hitT || -9) > 0.6) e.hp = av.hp;
    e.kb.set(0, 0, 0); for (const k in e.st) e.st[k] = 0;
  }
}
function brMakeProxy(av) {
  const root = new THREE.Group();
  return {
    type: 'brRival', def: ENEMY_DEFS.brRival, rig: { root, body: root, arms: [], legs: [] }, root, mats: [], pos: new THREE.Vector3(av.pos.x, 0, av.pos.z), vel: new THREE.Vector3(), kb: new THREE.Vector3(), r: 0.5,
    hp: BR_HP, maxHp: BR_HP, state: 'chase', t: 0, cd: 0, face: 0, st: { burn: 0, burnDps: 0, burnTick: 0, poison: 0, poisonDps: 0, poisonTick: 0, food: 0, embarrass: 0, slow: 0, slowAmt: 0, stun: 0, shock: 0, shockDps: 0, shockTick: 0, glitch: 0 },
    flash: 0, dead: false, spawning: true, anim: 0, seed: 0, hitDone: false, data: { barY: 2.4 }, sm: 1, yOff: 0, pop: 0, windup: false, baseScale: 1, layer: null, layerView: 0,
    proxy: true, av, name: av.name,
  };
}
// The stand-in enemy for a rival hero (never updated as an enemy; see brBeforeUpdate).
ENEMY_DEFS.brRival = { name: 'Rival', hp: BR_HP, r: 0.5, speed: 0, br: true, rival: true, build: () => ({ root: new THREE.Group() }), ai: () => {} };

function brUpdate(dt) {
  if (br.phase === 'over') return;
  br.t += dt;
  const ph = brPhaseAt(br.t);
  if (ph !== br.phase) brEnterPhase(ph);
  br.zone = brZoneAt(br.circles, br.t);
  const p = LOCAL_PLAYER;
  if (br.phase === 'pick') brUpdatePick(dt);
  else if (br.phase === 'fall') p.root.position.y = brFallY(br.t);
  else if (p.alive) { brUpdateStatus(dt); brUpdateZoneDamage(dt); }
  brUpdateItems(dt);
  brCollectProxyFx();
  if (brAuthority()) brAuthorityUpdate(dt);
  brFlushHits(dt);
  brZoneAnnounce();
}
function brEnterPhase(ph) {
  const prev = br.phase; br.phase = ph;
  const p = LOCAL_PLAYER;
  if (ph === 'fall' || (ph === 'live' && prev === 'pick')) {
    brCloseMap();
    const spot = brFreeSpot(br.land.x, br.land.z, 4);
    p.pos.set(spot.x, 0, spot.z); p.vel.set(0, 0, 0); p.root.visible = true; camTarget.x = spot.x; camTarget.z = spot.z;
    br.landName = vkPlaceName(spot.x, spot.z);
    showBanner('🪂 Pulando!', `Pousando em ${br.landName}`, 2.2);
    AudioSys.sfx('warpZip');
    if (brAuthority()) brSpawnBots();
  }
  if (ph === 'live') {
    p.root.position.y = 0;
    burst(p.pos.x, 0.2, p.pos.z, '#efe3c8', 16, 4, 0.25, 0.5, -6, 2); AudioSys.sfx('dash', p.pos.x);
    showBanner('Pegue armas e baús!', `${glyph('use')} abre os baús · a frente fria vem aí — fique dentro do círculo`, 2.8);
    if (touch.on && navigator.vibrate) navigator.vibrate(30);
  }
}
function brFreeSpot(x, z, spread) {
  for (let i = 0; i < 60; i++) {
    const a = rand(0, TAU), d = i === 0 ? 0 : rand(0, spread + i * 0.15);
    const px = clamp(x + Math.sin(a) * d, -BR_MAP.W + 2, BR_MAP.W - 2), pz = clamp(z + Math.cos(a) * d, -BR_MAP.D + 2, BR_MAP.D - 2);
    if (spotFree(px, pz, 0.7) && !(vkCoverAt(px, pz) & VK_COVER.water)) return { x: px, z: pz };
  }
  return { x: clamp(x, -BR_MAP.W + 2, BR_MAP.W - 2), z: clamp(z, -BR_MAP.D + 2, BR_MAP.D - 2) };
}
// Before the jump: the map shows the spot the match dealt this hero (it is not picked by the player any more).
function brUpdatePick(dt) {
  const p = LOCAL_PLAYER;
  p.pos.set(br.land.x, 0, br.land.z); p.root.visible = false;
  if (!br.mapOpen) brOpenMap(true);
}
// Statuses other heroes put on this one (capped on arrival in brApplyStatus).
function brUpdateStatus(dt) {
  const s = br.st, p = LOCAL_PLAYER;
  if (s.stun > 0) { s.stun -= dt; p.vel.set(0, 0, 0); if (Math.random() < 0.3) particle(p.pos.x + Math.sin(game.time * 8) * 0.5, 2, p.pos.z + Math.cos(game.time * 8) * 0.5, 0, 0, 0, '#ffd166', 0.14, 0.25, 0); }
  if (s.slow > 0) { s.slow -= dt; if (s.slow <= 0) s.slowAmt = 0; else if (Math.random() < 0.15) particle(p.pos.x, 0.3, p.pos.z, 0, 0.5, 0, '#ff8fab', 0.15, 0.5, -1); }
  for (const [k, kd, kt, col] of [['burn', 'burnDps', 'burnTick', '#ff6b35'], ['poison', 'poisonDps', 'poisonTick', '#85d34a'], ['shock', 'shockDps', 'shockTick', '#4cc9f0']]) {
    if (s[k] <= 0) continue;
    s[k] -= dt; s[kt] -= dt;
    if (Math.random() < 0.3) particle(p.pos.x + rand(-0.3, 0.3), 1, p.pos.z + rand(-0.3, 0.3), 0, 1.5, 0, col, 0.12, 0.4, 1);
    if (s[kt] <= 0) { s[kt] = 0.5; brTakeHit({ d: Math.max(1, Math.round(s[kd] * 0.5)), dot: true }); }
    if (s[k] <= 0) s[kd] = 0;
  }
}
function brUpdateZoneDamage(dt) {
  const p = LOCAL_PLAYER, z = br.zone;
  if (!brOutside(z, p.pos.x, p.pos.z) || z.state === 'drop') { br.zoneTick = 0.5; return; }
  if ((br.zoneTick -= dt) > 0) return;
  br.zoneTick = 0.5;
  brTakeHit({ d: Math.max(1, Math.round(z.dps * 0.5)), zone: true });
}
// Announces the cold front: when the next circle is drawn and when it starts closing.
function brZoneAnnounce() {
  const z = br.zone; if (!z || z.state === 'drop') return;
  const key = z.phase + z.state; if (key === br.zoneKey) return;
  const first = !br.zoneKey; br.zoneKey = key;
  if (first) return;
  if (z.state === 'wait') { toast(`❄️ Novo círculo marcado no mapa — a frente fria fecha em ${brTimeText(z.left)}`, 3.2); AudioSys.sfx('whistle'); }
  else if (z.state === 'shrink') { showBanner('❄️ FRENTE FRIA!', 'O círculo está fechando — corra para dentro', 2.2); AudioSys.sfx('wave'); }
  else if (z.state === 'done') toast('❄️ Círculo final! Só um fica de pé.', 2.6);
}

// ---------- hits on rival heroes (shooter's side) ----------
// Damage to an enemy flagged `br` passes here first (from damageEnemy). Returns what is left to apply.
function brOnDamage(e, dmg, cls) {
  // partners never hurt each other (whoever threw the blow: this hero, a guest's hero relayed here, or a bot)
  const by = brHitBy || (net.applying && net.origin ? 'p:' + net.origin : brMyKey());
  if (brSameTeam(by, brKeyOf(e))) return 0;
  if (heroPowerHit && !net.applying) {
    const done = br.powerDealt.get(e) || 0;
    dmg = Math.min(dmg, BR_POWER_HIT, BR_POWER_TOTAL - done);
    if (dmg <= 0) return 0;
    br.powerDealt.set(e, done + dmg);
  }
  if (e.proxy) { brHitRival(e, dmg, cls); return 0; }
  if (!brAuthority()) { br.lastAtk = game.time; return dmg; }
  // the authority's bots: who hit last (for the kill feed) and the coat soaking the hit
  if (cls !== 'burn' && cls !== 'poison' && cls !== 'shock') e.lastBy = brHitBy || (net.applying && net.origin ? 'p:' + net.origin : brMyKey());
  if (!brHitBy && !net.applying) br.lastAtk = game.time;
  if (cls !== 'zone' && e.brArmor > 0) {
    const a = brAbsorb(e.brArmor, dmg); e.brArmor = a.armor;
    if (a.soaked && !net.applying) netQuietly(() => floatText(e.pos.x + rand(-0.3, 0.3), 1.9, e.pos.z, '🧥' + a.soaked, 'info'));
    dmg = a.hp;
  }
  return dmg;
}
// The hero's hit on a rival (hero or bot): no hub upgrades, softer bonuses, then the PvP table for the weapon.
function brPlayerDamage(base, source) {
  const p = LOCAL_PLAYER; let d = base;
  if (source === 'attack' && HERO_WEAPON_AFFINITY[p.hero] === p.weapon) d *= 1 + WEAPON_AFFINITY_BONUS * 0.6;
  if (source === 'attack') d *= 1 + P('chute_forte');
  if (source === 'special') d *= 1 + P('especial_forte');
  if (p.hero === 'jorgito' && p.heroT > 0) d *= 1.25;
  const crit = Math.random() < stat.crit();
  if (crit) d *= 1.5;
  return { dmg: brPvpDamage(d, p.weapon, heroPowerHit ? 'power' : source, br.rarity), crit };
}
function brHitRival(e, dmg, cls) {
  const av = e.av; if (!av || e.spawning || dmg <= 0) return;
  e.hp = Math.max(0, e.hp - dmg); e.hitT = game.time; br.lastAtk = game.time;
  const o = brOut(av.id); o.d += dmg; o.x = +LOCAL_PLAYER.pos.x.toFixed(2); o.z = +LOCAL_PLAYER.pos.z.toFixed(2);
  if (cls === 'crit') o.crit = 1;
  netQuietly(() => {
    floatText(e.pos.x + rand(-0.3, 0.3), 2, e.pos.z, String(dmg), cls === 'crit' ? 'crit' : '');
    if (cls !== 'burn' && cls !== 'poison' && cls !== 'shock') { burst(e.pos.x, 0.9, e.pos.z, cls === 'crit' ? ['#ffffff', '#ffd166', '#ff9f1c'] : ['#ffffff', '#ffd166'], 5, 3, 0.14, 0.3); AudioSys.sfx(cls === 'crit' ? 'crit' : 'hit', e.pos.x); }
  });
}
// What this machine did to each rival this tick, sent together (damage, pushes and statuses).
function brOut(victimId, k = brMyKey(), n = brMyName(), ic = WEAPONS[LOCAL_PLAYER.weapon]?.icon || '💥') {
  const key = victimId + '|' + k;
  let o = br.out.get(key);
  if (!o) { o = { to: victimId, h: { k, n, ic, d: 0, x: 0, z: 0, st: null, kb: [0, 0], dp: [0, 0] } }; br.out.set(key, o); }
  return o.h;
}
const BR_ST_KEYS = ['stun', 'embarrass', 'food', 'slow', 'burn', 'poison', 'shock', 'glitch'];
function brCollectProxyFx() {
  for (const [id, e] of br.proxies) {
    const av = net.avatars.get(id); if (!av) continue;
    const st = e.st; let h = null;
    if (!e.spawning && !brSameTeam(brMyKey(), 'p:' + id)) {
      for (const k of BR_ST_KEYS) if (st[k] > 0) { h ||= brOut(id); h.st ||= {}; h.st[k] = Math.max(h.st[k] || 0, st[k]); }
      if (h && h.st) { if (st.slowAmt) h.st.slowAmt = Math.max(h.st.slowAmt || 0, st.slowAmt); if (st.burnDps) h.st.burnDps = Math.max(h.st.burnDps || 0, st.burnDps); if (st.poisonDps) h.st.poisonDps = Math.max(h.st.poisonDps || 0, st.poisonDps); if (st.shockDps) h.st.shockDps = Math.max(h.st.shockDps || 0, st.shockDps); }
      if (Math.abs(e.kb.x) + Math.abs(e.kb.z) > 1e-3) { h ||= brOut(id); h.kb[0] += e.kb.x; h.kb[1] += e.kb.z; }
      const dx = e.pos.x - av.pos.x, dz = e.pos.z - av.pos.z;
      if (Math.abs(dx) + Math.abs(dz) > 1e-3) { h ||= brOut(id); h.dp[0] += dx; h.dp[1] += dz; }
    }
    e.kb.set(0, 0, 0); for (const k in st) st[k] = 0; e.pos.set(av.pos.x, 0, av.pos.z);
    if (e.data.mealMesh) { e.root.remove(e.data.mealMesh); e.data.mealMesh = null; }
  }
}
function brFlushHits(dt) {
  if ((br.sendT -= dt) > 0 || !br.out.size) return;
  br.sendT = 1 / 20;
  for (const { to, h } of br.out.values()) {
    if (!h.d && !h.st && !h.kb[0] && !h.kb[1] && !h.dp[0] && !h.dp[1]) continue;
    for (const k of ['kb', 'dp']) h[k] = [+h[k][0].toFixed(2), +h[k][1].toFixed(2)];
    const msg = { t: 'bh', to, h };
    if (to === net.id) brTakeHit(h);
    else if (net.host) netSendTo(net.conns.get(to), msg);
    else netToHost(msg);
  }
  br.out.clear();
}

// ---------- this hero getting hit ----------
// h: { k: attacker key, n: name, ic: weapon icon, d: damage, x, z, st, kb, dp } · zone / dot hits skip the coat.
function brTakeHit(h) {
  const p = LOCAL_PLAYER;
  if (!br.active || br.phase !== 'live' || !p.alive || game.state !== 'play' || !h) return false;
  const zone = !!h.zone, dot = !!h.dot;
  if (!zone && !dot && brSameTeam(h.k, brMyKey())) return false;
  // Matheusinho inside the sedan: no blow, zone or poison reaches him while the power lasts.
  if (heroPowerImmune(p.specialKind, p.heroT)) {
    if (h.d > 0 && !dot && !zone) netQuietly(() => floatText(p.pos.x, 2.5, p.pos.z, `${HERO_POWER_ICON[p.hero]} imune!`, 'info'));
    return false;
  }
  if (!zone && !dot && (p.dashT > 0 || p.jumpT > 0 || p.invuln > 0)) {
    if (h.d > 0) netQuietly(() => floatText(p.pos.x, 2.5, p.pos.z, 'esquivou!', 'info'));
    return false;
  }
  let dmg = Math.max(0, +h.d || 0), soaked = 0;
  if (!zone && !dot) dmg = Math.round(dmg * stat.dmgTaken());
  if (dmg > 0 && !zone && !dot && br.armor > 0) { const a = brAbsorb(br.armor, dmg); br.armor = a.armor; soaked = a.soaked; dmg = a.hp; }
  if (Array.isArray(h.kb) && !zone) {
    let [kx, kz] = h.kb; const l = Math.hypot(kx, kz);
    if (l > BR_KNOCK_MAX) { kx *= BR_KNOCK_MAX / l; kz *= BR_KNOCK_MAX / l; }
    p.vel.x += kx * 1.5; p.vel.z += kz * 1.5;
  }
  if (Array.isArray(h.dp)) {
    let [dx, dz] = h.dp; const l = Math.hypot(dx, dz);
    if (l > BR_PULL_MAX) { dx *= BR_PULL_MAX / l; dz *= BR_PULL_MAX / l; }
    if (l > 1e-3) { p.pos.x += dx; p.pos.z += dz; resolveCollision(p.pos, p.r); }
  }
  if (h.st) brApplyStatus(h.st);
  if (h.k && !zone && !dot) br.lastHit = { k: h.k, n: h.n, ic: h.ic, t: game.time };
  // where the blow came from: a red chevron around the hero points at the attacker for a moment
  if (!zone && !dot && Number.isFinite(h.x) && Number.isFinite(h.z) && (dmg > 0 || soaked > 0)) br.hitDir = { deg: Math.atan2(h.x - p.pos.x, -(h.z - p.pos.z)) * 180 / Math.PI, t: game.time };
  if (dmg <= 0 && soaked <= 0) return true;
  if (!dot) p.safeT = 0;
  p.hp -= dmg; p.hurtBlink = Math.max(p.hurtBlink, 0.2);
  netQuietly(() => {
    if (dmg > 0) floatText(p.pos.x, 2.3, p.pos.z, (zone ? '❄️ -' : '-') + dmg, 'hurt');
    if (soaked > 0) floatText(p.pos.x + 0.5, 2.7, p.pos.z, '🧥 -' + soaked, 'info');
    if (!dot) burst(p.pos.x, 1, p.pos.z, zone ? ['#dff3ff', '#ffffff'] : ['#ff4d4d', '#ffffff'], 6, 3, 0.16, 0.35);
  });
  if (dmg > 0 && (dmg >= 4 || zone)) { $('hurtFlash').style.opacity = zone ? 0.55 : 1; setTimeout(() => ($('hurtFlash').style.opacity = 0), 120); hudPulse('hp'); }
  if (!dot) { addShake(Math.min(0.4, 0.08 + dmg * 0.012)); AudioSys.sfx('hurt', p.pos.x); }
  if (touch.on && navigator.vibrate && dmg >= 5) navigator.vibrate(25);
  if (p.hp <= 0) {
    p.hp = 0;
    const lh = br.lastHit && game.time - br.lastHit.t < (zone || dot ? 6 : 12) ? br.lastHit : null;
    if (lh) brLocalDown(lh.k, lh.ic); else brLocalDown(zone ? 'zone' : 'self', zone ? '❄️' : '💀');
  }
  return true;
}
function brApplyStatus(st) {
  const s = br.st, now = game.time, p = LOCAL_PLAYER;
  const stun = Math.max(+st.stun || 0, +st.embarrass || 0, +st.food || 0, +st.glitch || 0);
  if (stun > 0) {
    const t = brStunFor(stun, now, s.immune);
    if (t > 0) { s.stun = Math.max(s.stun, t); s.immune = now + BR_STUN_IMMUNE; netQuietly(() => floatText(p.pos.x, 2.9, p.pos.z, st.embarrass ? '😳 travou!' : st.glitch ? '💻 travou!' : '💫 tonto!', 'info')); }
  }
  if (st.slow > 0) { s.slow = Math.max(s.slow, Math.min(2.5, +st.slow)); s.slowAmt = Math.max(s.slowAmt, Math.min(BR_SLOW_MAX, +st.slowAmt || 0.3)); }
  if (st.burn > 0) { s.burn = Math.max(s.burn, Math.min(3, +st.burn)); s.burnDps = Math.max(s.burnDps, Math.min(BR_DOT_MAX, +st.burnDps || 4)); }
  if (st.poison > 0) { s.poison = Math.max(s.poison, Math.min(3, +st.poison)); s.poisonDps = Math.max(s.poisonDps, Math.min(BR_DOT_MAX, +st.poisonDps || 4)); }
  if (st.shock > 0) { s.shock = Math.max(s.shock, Math.min(2.5, +st.shock)); s.shockDps = Math.max(s.shockDps, Math.min(BR_DOT_MAX, +st.shockDps || 4)); }
}
// This hero falls: tell the authority (who announces it), drop the loot where it fell.
function brLocalDown(killerKey, icon) {
  const p = LOCAL_PLAYER; if (!p.alive || !br.active) return;
  endHeroPower(); // the power dies with the hero: nothing of it stays for the others to see
  if (p.pad) WEAPONS[p.weapon].reset();
  p.alive = false; p.hp = 0; aimReticle.visible = false; br.diedAt = br.t;
  AudioSys.sfx('lose'); AudioSys.sfx('kill', p.pos.x);
  burst(p.pos.x, 1, p.pos.z, ['#ffffff', '#ffd23f', '#1d3fbb'], 30, 4, 0.25, 0.8);
  if (p.rig) p.rig.body.rotation.x = -1.45;
  zoomPunch(0.6); addShake(0.5); $('lowHp').classList.remove('on');
  const drop = { w: p.weapon, r: br.rarity, a: br.armor, v: br.vision, d: p.dashCharges, inv: br.inv, x: br.xp, b: br.boon ? { b: br.boon.b, r: br.boon.r } : null };
  br.armor = 0; br.vision = 0; p.dashCharges = 0; brResetStatus();
  br.inv = new Array(BR_INV.slots).fill(null); br.xp = 0; if (br.boon) brDropBoon();
  const x = +p.pos.x.toFixed(2), z = +p.pos.z.toFixed(2);
  if (brAuthority()) brOnFighterDown(brMyKey(), killerKey, icon, drop, x, z);
  else netToHost({ t: 'bd', k: killerKey, ic: icon, d: drop, x, z });
}

// ---------- eliminations and the winner (authority) ----------
function brOnFighterDown(vKey, kKey, icon, drop, x, z) {
  const f = br.fighters.get(vKey); if (!f || !f.alive || br.winner) return;
  const aliveBefore = [...br.fighters.values()].filter((q) => q.alive).length, teamsBefore = brTeamsAlive(br.teams, br.fighters.values()).size;
  f.alive = false;
  const killer = kKey && kKey !== vKey && kKey !== 'zone' && kKey !== 'left' ? br.fighters.get(kKey) : null;
  const line = brFeedLine(netEsc(f.name), kKey === 'zone' || kKey === 'left' ? kKey : killer ? netEsc(killer.name) : null, icon);
  const msg = { t: 'bf', v: vKey, vn: f.name, k: killer ? kKey : kKey === 'zone' ? 'zone' : '', line, pl: brPlacement(teamsBefore), n: aliveBefore - 1 };
  if (net.inRun) netBroadcast(msg);
  brApplyDown(msg);
  if (drop) {
    const loot = [];
    if (drop.w && WEAPONS[drop.w] && !WEAPONS[drop.w].hidden) loot.push({ k: 'w', w: drop.w, r: clamp(drop.r | 0, 0, 4) });
    for (let a = drop.a || 0; a >= BR_ARMOR_PIECE; a -= BR_ARMOR_PIECE) loot.push({ k: 'a' });
    for (let v = clamp(drop.v | 0, 0, BR_VISION_STEPS); v > 0; v--) loot.push({ k: 'v' });
    for (let d = clamp(drop.d | 0, 0, BR_DASH.max); d > 0; d--) loot.push({ k: 'd' });
    // the backpack, the XP in hand and the blessing in the slot fall too
    if (Array.isArray(drop.inv)) loot.push(...brInvLoot(drop.inv.slice(0, BR_INV.slots).filter((s) => s && typeof s === 'object' && (s.k === 'a' || (s.k === 'h' && BR_HEALS[s.h])))));
    if ((drop.x | 0) > 0) loot.push({ k: 'x', n: clamp(drop.x | 0, 1, BR_XP.max) });
    if (drop.b && BOON_BY_ID[drop.b.b]) loot.push({ k: 'b', b: drop.b.b, r: clamp(drop.b.r | 0, 0, 2) });
    loot.push({ k: 'h', h: Math.random() < 0.3 ? 'pastel' : 'pinhao' });
    brSpawnItems(loot, x, z);
  }
  // the last one (or last pair) standing wins right away (nothing can take it from them after that)
  if (brTeamsAlive(br.teams, br.fighters.values()).size <= 1) brDeclareWinner();
}
// On every machine: the kill feed, the count, and this player's own fall or kill.
function brApplyDown(m) {
  br.alive = m.n;
  const fv = br.fighters.get(m.v); if (fv) fv.alive = false;
  brFeed(m.line);
  if (m.k === brMyKey() && m.v !== brMyKey()) {
    br.kills++;
    AudioSys.sfx('crit'); netQuietly(() => floatText(LOCAL_PLAYER.pos.x, 3.2, LOCAL_PLAYER.pos.z, '💀 ELIMINOU!', 'crit'));
    toast(`💀 Você eliminou ${netEsc(m.vn || 'um rival')}! Restam ${m.n}.`, 2.2);
  }
  const mateKey = brMateKey();
  if (m.v === brMyKey()) {
    br.placement = m.pl; br.deathLine = m.line;
    if (LOCAL_PLAYER.alive) { endHeroPower(); LOCAL_PLAYER.alive = false; LOCAL_PLAYER.hp = 0; }
    // in duos a fallen hero watches their partner while the pair is still in the match
    const mateUp = mateKey && brKeyAlive(mateKey);
    br.spectate = mateUp ? brMate() : m.k && m.k !== 'zone' ? brFighterObject(m.k) : null;
    if (mateUp) setTimeout(() => { if (br.active && !br.winner && !LOCAL_PLAYER.alive) toast(`🤝 ${netEsc(brMateName())} ainda está de pé: torça pela dupla! ${glyph('use')} troca de jogador`, 3.2); }, 1500);
    else setTimeout(() => { if (br.active && !br.winner) brShowDeath(); }, 1700);
  } else if (mateKey && m.v === mateKey) {
    brFeed(`🤝 Sua dupla ${netEsc(m.vn || brMateName())} caiu`);
    if (!LOCAL_PLAYER.alive) { br.placement = m.pl; setTimeout(() => { if (br.active && !br.winner) brShowDeath(); }, 1700); }
    else toast(`🤝 ${netEsc(m.vn || brMateName())} caiu: agora é com você!`, 2.6);
  }
  // a fallen bot or hero stops being a target and loses its tag
  const b = br.bots.get(m.v); if (b && b.tag) { removeLabel(b.tag); b.tag = null; }
}
function brDeclareWinner() {
  if (br.winner) return;
  const alive = [...br.fighters.values()].filter((f) => f.alive);
  const ti = alive.length ? brTeamOf(alive[0].key) : -1;
  const w = alive.length && alive.every((f) => brTeamOf(f.key) === ti) ? alive[0] : null;
  const team = w && brDuo() ? br.teams[ti] : null;
  const msg = { t: 'bw', w: w ? w.key : '', name: w ? w.name : '', team, names: team ? team.map((k) => br.fighters.get(k)?.name || '') : null };
  if (net.inRun) netBroadcast(msg);
  brApplyWin(msg);
}
// The winner's Tigritos (the game's coin, spent on new looks in the hub). Saved right away: closing the tab after
// the crown still keeps them.
function brAwardWin() {
  const earned = brTigritosFor(true, br.mode); if (!earned) return;
  meta.tigritos = (meta.tigritos || 0) + earned; saveMeta();
  setTimeout(() => { if (br.active) toast(`🐯 +${earned} Tigritos${brDuo() ? ' (a dupla dividiu o prêmio)' : ''}! Troque por fantasias novas no pátio.`, 3); }, 1200);
}
function brApplyWin(m) {
  if (br.winner) return;
  br.winner = m; br.phase = 'over';
  const won = brIWon(), duo = Array.isArray(m.team) && m.team.length > 1, names = duo ? m.names.map(netEsc).join(' e ') : netEsc(m.name || 'Ninguém');
  if (won) { br.placement = 1; brFeed(duo ? `👑 ${names} venceram!` : `👑 ${netEsc(m.name)} venceu!`); brAwardWin(); }
  showBanner(won ? (duo ? '👑 SUA DUPLA VENCEU!' : '👑 VOCÊ VENCEU!') : `👑 ${names} ${duo ? 'venceram' : 'venceu'}`,
    won ? (duo ? `Você e ${netEsc(brMateName())}: a última dupla de pé!` : 'Último de pé na Associação Viking!') : 'Fim de partida', 2.6);
  AudioSys.sfx(won ? 'win' : 'clear');
  // confetti over whoever is left standing (the camera is on them)
  const w = brFighterObject(m.w);
  if (w) for (let i = 0; i < 9; i++) setTimeout(() => {
    if (!br.active || !w.pos) return;
    netQuietly(() => { burst(w.pos.x + rand(-2.5, 2.5), 2.8 + rand(0, 1.5), w.pos.z + rand(-2.5, 2.5), ['#ffd166', '#ff70a6', '#4cc9f0', '#06d6a0', '#ffffff'], 16, 3.5, 0.16, 1.1, -6, 3); if (i % 3 === 0) AudioSys.sfx('coin', w.pos.x); });
  }, 150 + i * 220);
  if (won) zoomPunch(0.5);
  setTimeout(() => brShowEnd(), 2200);
}
function brAuthorityUpdate(dt) {
  // bots falling with their umbrellas, then landing with everyone else
  for (const e of br.bots.values()) {
    if (!e.data.brFall || e.dead) continue;
    if (br.phase === 'live') { e.data.brFall = false; e.yOff = 0; e.spawning = false; burst(e.pos.x, 0.2, e.pos.z, '#efe3c8', 10, 3, 0.22, 0.45, -6, 2); }
    else { e.yOff = brFallY(br.t); e.spawning = true; e.vel.set(0, 0, 0); }
  }
  if (br.phase === 'live') {
    // the cold front hurts bots outside it too
    br.botZoneT = (br.botZoneT || 0) - dt;
    if (br.botZoneT <= 0) {
      br.botZoneT = 0.5;
      for (const e of br.bots.values()) if (!e.dead && !e.spawning && brOutside(br.zone, e.pos.x, e.pos.z)) { brHitBy = 'zone'; try { damageEnemy(e, Math.max(1, Math.round(br.zone.dps * 0.5)), 'zone'); } finally { brHitBy = null; } }
    }
    // supply drops from the Volvo plant when the second and fourth circles are drawn
    const z = br.zone;
    if (z.state === 'wait' && (z.phase === 2 || z.phase === 4) && br.supplyDone < z.phase) { br.supplyDone = z.phase; brSupplyDrop(); }
  }
}
// A guest who leaves mid-match counts as fallen.
function brGuestGone(id, name) {
  const f = br.fighters.get('p:' + id); if (!f || !f.alive) return;
  const av = net.avatars.get(id);
  brOnFighterDown('p:' + id, 'left', '🔌', null, av ? av.pos.x : 0, av ? av.pos.z : 0);
}
// Who is who on this machine: the local hero, an avatar or a bot.
function brFighterObject(key) {
  if (!key) return null;
  if (key === brMyKey()) return LOCAL_PLAYER;
  if (key.startsWith('p:')) return net.avatars.get(key.slice(2)) || null;
  return br.bots.get(key) || null;
}
function brSubjectAlive(o) { return !!o && (o === LOCAL_PLAYER ? o.alive : o.remote ? o.alive && o.connected : !o.dead); }
function brCameraSubject() {
  const p = LOCAL_PLAYER;
  if (p.alive || br.phase === 'pick') return p;
  if (!brSubjectAlive(br.spectate)) br.spectate = brNextAlive(null);
  return br.spectate || p;
}
function brAliveList() {
  const list = [];
  for (const av of net.avatars.values()) if (av.alive && av.connected) list.push(av);
  for (const e of br.bots.values()) if (!e.dead) list.push(e);
  return list;
}
function brNextAlive(cur) {
  const list = brAliveList(); if (!list.length) return null;
  const i = list.indexOf(cur);
  return list[(i + 1) % list.length];
}

// ---------- items ----------
const brItemMatCache = new Map();
function brGlowMat(color, opacity = 0.35) {
  const key = color + opacity;
  let m = brItemMatCache.get(key);
  if (!m) { m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }); brItemMatCache.set(key, m); }
  return m;
}
function brItemColor(it) {
  if (it.k === 'w') return BR_RARITY[it.r]?.color || '#ffffff';
  if (it.k === 'a') return '#4cc9f0';
  if (it.k === 'b') return PATRONS[BOON_BY_ID[it.b]?.p]?.color || '#ffd166';
  if (it.k === 'v') return '#f8961e';
  if (it.k === 'd') return '#f72585';
  if (it.k === 'x') return '#ffd166';
  return '#57cc99';
}
function brItemMesh(it) {
  const g = new THREE.Group(), body = new THREE.Group(); body.position.y = 0.75; g.add(body);
  const col = brItemColor(it);
  if (it.k === 'w') { const m = weaponShowMesh(it.w); m.scale.setScalar(1.4); m.rotation.z = 0.45; body.add(m); }
  else if (it.k === 'h' && it.h === 'pinhao') {
    // pinhão cozido in a paper cone
    const cone = part('cone', '#f1e3c6', 0.22, 0.34, 0.22, 0, -0.12, 0, body); cone.rotation.x = Math.PI;
    for (let i = 0; i < 5; i++) { const s = part('sph', '#7b4a2a', 0.07, 0.15, 0.07, Math.sin(i * 1.3) * 0.1, 0.1 + (i % 2) * 0.05, Math.cos(i * 1.3) * 0.1, body); s.rotation.z = (i - 2) * 0.3; }
  } else if (it.k === 'h') {
    const m = new THREE.Mesh(foodGeo, M('#f2c14e')); m.scale.set(1.9, 1.25, 1.15); m.castShadow = true; body.add(m);
    part('box', '#e0a93a', 0.8, 0.04, 0.05, 0, 0.02, 0.24, body);
  } else if (it.k === 'a') {
    // a winter coat (Curitiba cold) is the armour
    part('box', '#2b4c7e', 0.52, 0.56, 0.26, 0, 0, 0, body);
    for (const s of [-1, 1]) { const sl = part('cyl', '#2b4c7e', 0.1, 0.46, 0.1, s * 0.33, -0.02, 0, body); sl.rotation.z = s * 0.25; }
    part('box', '#e9ecef', 0.38, 0.1, 0.3, 0, 0.3, 0, body);
    part('box', '#ffd166', 0.04, 0.44, 0.02, 0, -0.02, 0.135, body);
  } else if (it.k === 'b') {
    const orb = new THREE.Mesh(SG.sph, M(col, { emissive: col, emissiveIntensity: 0.9 })); orb.scale.setScalar(0.26); body.add(orb);
    const ic = new THREE.Mesh(SG.ico, brGlowMat('#ffffff', 0.5)); ic.scale.setScalar(0.42); body.add(ic);
  } else if (it.k === 'v') {
    // a brass spyglass (luneta), tilted up as if looking into the fog
    const tube = new THREE.Group(); tube.rotation.z = -0.95; tube.position.y = 0.05; tube.scale.setScalar(1.5); body.add(tube);
    part('cyl', '#c9a227', 0.1, 0.5, 0.1, 0, 0, 0, tube);
    part('cyl', '#8a5a2b', 0.13, 0.2, 0.13, 0, -0.3, 0, tube);
    part('cyl', '#e9c46a', 0.15, 0.14, 0.15, 0, 0.3, 0, tube);
    const lens = part('cyl', '#9be7ff', 0.11, 0.03, 0.11, 0, 0.38, 0, tube); lens.material = M('#9be7ff', { emissive: '#4cc9f0', emissiveIntensity: 0.8 });
    const glint = new THREE.Mesh(SG.sph, brGlowMat('#ffffff', 0.45)); glint.scale.setScalar(0.09); glint.position.set(0.26, 0.34, 0); body.add(glint);
  } else if (it.k === 'd') {
    // a pair of pink running shoes with white soles and laces, toes pointing the same way
    for (const s of [-1, 1]) {
      const shoe = new THREE.Group(); shoe.position.set(s * 0.17, -0.1, 0); shoe.rotation.y = 0.35; shoe.scale.setScalar(1.25); body.add(shoe);
      part('box', '#ffffff', 0.2, 0.07, 0.42, 0, 0, 0, shoe);
      part('box', '#f72585', 0.18, 0.12, 0.34, 0, 0.09, 0.02, shoe);
      part('box', '#f72585', 0.17, 0.1, 0.12, 0, 0.17, -0.1, shoe);
      part('box', '#ffffff', 0.05, 0.02, 0.16, 0, 0.16, 0.08, shoe);
      part('box', '#ffffff', 0.19, 0.03, 0.08, 0, 0.1, 0.1, shoe);
    }
  }
  else if (it.k === 'x') {
    // upgrade XP: a golden star that spins, with a soft glow around it
    const star = new THREE.Group(); star.scale.setScalar(1.1); body.add(star);
    for (let i = 0; i < 5; i++) { const arm = part('cone', '#ffd166', 0.09, 0.3, 0.09, Math.sin(i / 5 * TAU) * 0.12, Math.cos(i / 5 * TAU) * 0.12, 0, star); arm.rotation.z = -i / 5 * TAU; arm.material = M('#ffd166', { emissive: '#ffb703', emissiveIntensity: 0.7 }); }
    const core = new THREE.Mesh(SG.sph, M('#fff3b0', { emissive: '#ffd166', emissiveIntensity: 1 })); core.scale.setScalar(0.14); star.add(core);
    const halo = new THREE.Mesh(SG.sph, brGlowMat('#ffd166', 0.22)); halo.scale.setScalar(0.42); body.add(halo);
  }
  const ring = new THREE.Mesh(ringGeo, brGlowMat(col, 0.55)); ring.scale.setScalar(0.72); ring.position.y = 0.05; g.add(ring);
  if ((it.k === 'w' && it.r >= 1) || it.k === 'b') { const beam = new THREE.Mesh(SG.cyl, brGlowMat(col, it.k === 'w' && it.r >= 3 ? 0.32 : 0.2)); beam.scale.set(0.16, 4, 0.16); beam.position.y = 2; g.add(beam); }
  return { g, body };
}
function brAddItem(id, x, z, it) {
  if (!it || br.items.has(id)) return;
  const { g, body } = brItemMesh(it);
  g.position.set(x, 0, z); scene.add(g);
  br.items.set(id, { id, x, z, it, g, body, born: game.time, phase: rand(0, TAU) });
}
function brDisposeItem(item) { scene.remove(item.g); }
function brRemoveItem(id) { const item = br.items.get(id); if (!item) return null; brDisposeItem(item); br.items.delete(id); if (br.nearItem === item) br.nearItem = null; return item; }
// Authority: new items (a fallen hero's loot, an opened chest) appear for everyone.
function brSpawnItems(list, x, z) {
  const out = [];
  list.forEach((it, i) => {
    const a = i / Math.max(1, list.length) * TAU + rand(-0.3, 0.3), d = list.length > 1 ? rand(0.9, 1.5) : 0;
    let px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d;
    if (!spotFree(px, pz, 0.25)) { px = x; pz = z; }
    const id = br.nextItemId++;
    brAddItem(id, px, pz, it);
    out.push([id, +px.toFixed(2), +pz.toFixed(2), it]);
  });
  if (net.inRun && out.length) netBroadcast({ t: 'bi', l: out });
}
function brItemName(it) {
  if (it.k === 'w') return `${WEAPONS[it.w].icon} ${WEAPONS[it.w].name}`;
  if (it.k === 'h') return `${BR_HEALS[it.h].icon} ${BR_HEALS[it.h].name}`;
  if (it.k === 'a') return '🧥 Casaco de frio';
  if (it.k === 'v') return `${BR_VISION.icon} ${BR_VISION.name}`;
  if (it.k === 'd') return `${BR_DASH.icon} ${BR_DASH.name}`;
  if (it.k === 'x') return `${BR_XP.icon} ${BR_XP.name} +${it.n | 0}`;
  const b = BOON_BY_ID[it.b]; return `${PATRONS[b.p].icon} ${b.name}`;
}
// Picked up by walking over it? Heals and coats only while the backpack has room; a blessing only into an empty
// upgrade slot (or the same blessing, which levels it up). Otherwise the item waits for E, like a weapon.
function brUseful(it) {
  const p = LOCAL_PLAYER;
  if (it.k === 'h' || it.k === 'a') return brInvCanTake(br.inv, it);
  if (it.k === 'v') return br.vision < BR_VISION_STEPS;
  if (it.k === 'd') return p.dashCharges < stat.dashMax();
  if (it.k === 'x') return br.xp < BR_XP.max;
  return it.k === 'b' && (!br.boon || (br.boon.b === it.b && brXpBoonCost(br.boon.lvl, BOON_BY_ID[it.b]?.max) !== null));
}
// Items that ask for a press (E / A / ✋) when nearby: weapons, and a different blessing while the slot is taken.
function brNeedsPress(it) { return it.k === 'w' || (it.k === 'b' && !!br.boon && !brUseful(it)); }
function brUpdateItems(dt) {
  const p = LOCAL_PLAYER, live = br.phase === 'live' && p.alive;
  brUpdateChests(dt);
  let near = null, nd = BR_WEAPON_R, chest = null, cd = Infinity;
  for (const item of br.items.values()) {
    if (!live || br.pending.has(item.id)) continue;
    const d = Math.hypot(item.x - p.pos.x, item.z - p.pos.z);
    if (d > BR_WEAPON_R + 0.5) continue;
    if (brNeedsPress(item.it)) { if (d < nd) { nd = d; near = item; } }
    else if (d < BR_GRAB_R && brUseful(item.it)) brTryPickup(item);
  }
  // the nearest closed chest within arm's reach; it wins over a weapon on the floor when it is closer
  if (live) for (const b of world.breakables) {
    if ((b.kind !== 'bau' && b.kind !== 'carga') || b.openT) continue;
    const d = Math.hypot(b.x - p.pos.x, b.z - p.pos.z);
    if (brChestInReach(d, b.r) && d < cd) { cd = d; chest = b; }
  }
  if (chest && near && nd < cd) chest = null; else if (chest) near = null;
  br.nearItem = near; br.nearChest = chest;
  if (chest) {
    const key = 'c:' + chest.x.toFixed(1) + ':' + chest.z.toFixed(1) + ':' + inputDevice;
    if (key !== br.promptKey) {
      br.promptKey = key;
      const html = `<span class="ic">${BR_CHEST.icon[chest.kind]}</span><b>${BR_CHEST.name[chest.kind]}</b><br>${glyph('use')} abrir`;
      if (!br.prompt || !worldLabels.includes(br.prompt)) { br.prompt = makeLabel(html, chest.x, 2.2, chest.z); br.prompt.el.classList.add('br-item'); }
      br.prompt.el.innerHTML = html; br.prompt.x = chest.x; br.prompt.z = chest.z;
    }
    if (pressed.KeyE || pressed.Enter || gamepad.pressed[0]) { p.face = Math.atan2(chest.x - p.pos.x, chest.z - p.pos.z); brOpenChest(chest); }
    return;
  }
  // pending pickups the authority never answered come back
  for (const [id, t] of br.pending) if (game.time - t > 1.2) { br.pending.delete(id); const item = br.items.get(id); if (item && item.mine) brRemoveItem(id); else if (item) item.g.visible = true; }
  // weapon (or blessing swap) prompt
  const key = near ? near.id + ':' + p.weapon + ':' + br.rarity + ':' + (br.boon?.b || '') + ':' + inputDevice : '';
  if (key !== br.promptKey) {
    br.promptKey = key;
    if (!near) { if (br.prompt) { removeLabel(br.prompt); br.prompt = null; } }
    else {
      const it = near.it;
      let html;
      if (it.k === 'b') {
        const b = BOON_BY_ID[it.b], pt = PATRONS[b.p], cur = BOON_BY_ID[br.boon.b];
        html = `<span class="ic">${pt.icon}</span><b style="color:${pt.color}">${b.name}</b><br><small>${b.desc(b.base * RARITY[clamp(it.r | 0, 0, 2)].mult)}</small><br>${glyph('use')} ${cur === b ? 'já no máximo · pegar (vira cura)' : `trocar por ${PATRONS[cur.p].icon} ${cur.name}`}`;
      } else {
        const rar = BR_RARITY[it.r], W = WEAPONS[it.w];
        html = `<span class="ic">${W.icon}</span><b style="color:${rar.color}">${W.name}</b><br><small>${rar.name} · dano ×${rar.mult.toFixed(2).replace('.', ',')}</small><br>${glyph('use')} ${p.weapon === it.w && it.r <= br.rarity ? 'trocar (mesma arma)' : 'pegar'}`;
      }
      if (!br.prompt || !worldLabels.includes(br.prompt)) { br.prompt = makeLabel(html, near.x, 2.2, near.z); br.prompt.el.classList.add('br-item'); }
      br.prompt.el.innerHTML = html; br.prompt.x = near.x; br.prompt.z = near.z;
    }
  }
  if (near && (pressed.KeyE || pressed.Enter || gamepad.pressed[0])) brTryPickup(near);
}
function brTryPickup(item) {
  if (br.pending.has(item.id)) return;
  // what comes off the hero and falls where the item was: the weapon in hand, or the blessing leaving the slot
  const dw = item.it.k === 'w' ? [LOCAL_PLAYER.weapon, br.rarity] : item.it.k === 'b' && br.boon && br.boon.b !== item.it.b ? { k: 'b', b: br.boon.b, r: br.boon.r } : null;
  if (brAuthority()) { brGrant(item.id, brMyId(), dw); return; }
  br.pending.set(item.id, game.time); item.g.visible = false;
  netToHost({ t: 'bp', id: item.id, dw });
  // weapons, heals and coats feel instant: applied now, the authority only confirms who got it
  if (item.it.k !== 'b') { item.mine = true; item.prev = dw; brUseItem(item.it); }
}
function brGrant(id, who, dw) {
  const item = br.items.get(id);
  if (!item) { if (who !== brMyId() && net.inRun) netSendTo(net.conns.get(who), { t: 'bx', id, to: who, no: 1 }); return; }
  brRemoveItem(id);
  const m = { t: 'bx', id, to: who, it: item.it };
  if (net.inRun) netBroadcast(m);
  if (who === brMyId()) brUseItem(item.it);
  if (Array.isArray(dw) && WEAPONS[dw[0]] && !WEAPONS[dw[0]].hidden) brSpawnItems([{ k: 'w', w: dw[0], r: clamp(dw[1] | 0, 0, 4) }], item.x, item.z);
  else if (dw && dw.k === 'b' && BOON_BY_ID[dw.b]) brSpawnItems([{ k: 'b', b: dw.b, r: clamp(dw.r | 0, 0, 2) }], item.x, item.z);
}
function brApplyGrant(m) {
  const item = br.items.get(m.id), early = item && item.mine;
  if (item) brRemoveItem(m.id);
  br.pending.delete(m.id);
  if (m.to !== brMyId()) return;
  if (m.no) { if (early) { toast('🙅 Alguém pegou antes!', 1.6); if (item.prev) brEquip(item.prev[0], item.prev[1]); brInvRemoveOne(br.inv, item.it); } return; }
  if (!early && m.it) brUseItem(m.it);
}
function brUseItem(it) {
  const p = LOCAL_PLAYER;
  if (it.k === 'w') {
    brEquip(it.w, it.r);
    const rar = BR_RARITY[it.r];
    netQuietly(() => floatText(p.pos.x, 2.7, p.pos.z, `${WEAPONS[it.w].icon} ${rar.name}!`, it.r >= 3 ? 'crit' : 'info'));
    AudioSys.sfx(it.r >= 3 ? 'boon' : 'pickup');
  } else if (it.k === 'h' || it.k === 'a') {
    // into the backpack; the first one explains how to use it
    const i = brInvAdd(br.inv, it);
    if (i < 0) { brConsume(it); return; }
    const first = !br.invHint; br.invHint = true;
    netQuietly(() => floatText(p.pos.x, 2.6, p.pos.z, `${BR_INV.icon} ${brItemName(it)}`, 'info')); AudioSys.sfx('pickup');
    if (first) toast(`${BR_INV.icon} <b>${BR_INV.name}</b> — ${brItemName(it)} guardado. ${brInvHowTo()}`, 3);
  } else if (it.k === 'x') {
    const n = clamp(it.n | 0, 1, BR_XP.max), had = br.xp;
    br.xp = Math.min(BR_XP.max, br.xp + n);
    netQuietly(() => floatText(p.pos.x, 2.6, p.pos.z, `${BR_XP.icon} +${br.xp - had} XP`, 'crit')); AudioSys.sfx('boon');
    if (!br.xpHint) { br.xpHint = true; toast(`${BR_XP.icon} <b>${BR_XP.name}</b> — gaste na arma (${brInvKeyHint(4)}) ou na melhoria (${brInvKeyHint(3)}) pelo painel da mochila.`, 3.4); }
  } else if (it.k === 'v') {
    const before = brVisionRadius(br.vision);
    br.vision = Math.min(BR_VISION_STEPS, br.vision + 1);
    const now = brVisionRadius(br.vision);
    netQuietly(() => floatText(p.pos.x, 2.6, p.pos.z, `${BR_VISION.icon} visão ${now}m`, 'info')); AudioSys.sfx('boon');
    toast(now > before ? `${BR_VISION.icon} <b>${BR_VISION.name}</b> — a câmera se afasta: você enxerga ${now}m${br.vision >= BR_VISION_STEPS ? ' (máximo)' : ''}` : `${BR_VISION.icon} ${BR_VISION.name} — visão já no máximo`, 2.4);
  } else if (it.k === 'd') {
    const max = stat.dashMax(), had = p.dashCharges;
    p.dashCharges = Math.min(max, p.dashCharges + 1);
    netQuietly(() => floatText(p.pos.x, 2.6, p.pos.z, `${BR_DASH.icon} esquiva ${p.dashCharges}/${max}`, 'info')); AudioSys.sfx('pickup');
    if (had === 0) toast(`${BR_DASH.icon} <b>${BR_DASH.name}</b> — agora você pode esquivar (${glyph('dash')}). Cada par vale uma esquiva, até ${max}.`, 2.6);
  } else if (it.k === 'b') {
    const b = BOON_BY_ID[it.b]; if (!b) return;
    // one blessing at a time: the same one levels up, a different one takes the slot (the old one fell on the floor)
    if (br.boon && br.boon.b === it.b) {
      if (brXpBoonCost(br.boon.lvl, b.max) === null) { brConsume({ k: 'h', h: 'pinhao' }); toast(`${PATRONS[b.p].icon} ${b.name} já está no máximo — virou cura.`, 2); return; }
      brBoonLevelUp(); return;
    }
    if (br.boon) brDropBoon();
    const rar = RARITY[clamp(it.r | 0, 0, 2)];
    takeBoon({ b, rar, value: b.base * rar.mult });
    br.boon = { b: b.id, r: clamp(it.r | 0, 0, 2), lvl: 1 };
    toast(`${PATRONS[b.p].icon} <b>${b.name}</b> (${rar.name}) — ${b.desc(player.boons[b.id].power)}`, 3);
    if (it.b === 'dash_extra') p.dashCharges = Math.min(stat.dashMax(), p.dashCharges + 1);
  }
}
// A guest stored a heal or coat before the authority said no: it comes back out of the backpack.
function brInvRemoveOne(inv, it) {
  const key = brInvKey(it); if (!key) return;
  const i = inv.findIndex((s) => s && brInvKey(s) === key);
  if (i >= 0) brInvTake(inv, i);
}
// Eats a heal / puts on a coat right away (from the backpack, or when it is full and the item has nowhere to go).
function brConsume(it) {
  const p = LOCAL_PLAYER;
  if (it.k === 'h') {
    healPlayer(BR_HEALS[it.h].heal); AudioSys.sfx('heal');
    burst(p.pos.x, 1, p.pos.z, ['#57cc99', '#ffffff'], 8, 3, 0.16, 0.4);
  } else if (it.k === 'a') {
    br.armor = Math.min(BR_ARMOR_MAX, br.armor + BR_ARMOR_PIECE);
    netQuietly(() => floatText(p.pos.x, 2.6, p.pos.z, `🧥 +${BR_ARMOR_PIECE}`, 'info')); AudioSys.sfx('pickup');
  }
}
// ---------- backpack, upgrade slot and XP ----------
// How the current device activates a HUD cell (0-2 backpack, 3 blessing, 4 weapon).
function brInvKeyHint(i) {
  if (inputDevice === 'touch') return 'toque';
  if (inputDevice === 'pad') return '<span class="kb pad">⬅ ➡</span> escolher · <span class="kb pad">⬆</span> usar';
  return `<kbd>${i + 1}</kbd>`;
}
function brInvHowTo() { return inputDevice === 'touch' ? 'Toque no item para usar.' : inputDevice === 'pad' ? '<span class="kb pad">⬅ ➡</span> escolhe o slot, <span class="kb pad">⬆</span> usa.' : 'Teclas <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> usam.'; }
// Uses the item in backpack slot i: a heal only when hurt, a coat only below the cap (nothing is wasted).
function brInvUse(i) {
  const p = LOCAL_PLAYER, s = br.inv[i];
  if (!s || !p.alive || br.phase !== 'live') return false;
  if (s.k === 'h' && p.hp >= p.maxHp) { toast('❤️ Vida cheia — guarde pra depois.', 1.4); return false; }
  if (s.k === 'a' && br.armor >= BR_ARMOR_MAX) { toast('🧥 Casaco já no máximo.', 1.4); return false; }
  brConsume(brInvTake(br.inv, i));
  brInvFlash(i);
  return true;
}
// Spends XP: the weapon in hand goes up one rarity.
function brUpgradeWeapon() {
  const p = LOCAL_PLAYER, W = WEAPONS[p.weapon], cost = brXpWeaponCost(br.rarity);
  if (!p.alive || br.phase !== 'live') return false;
  if (W.hidden) { toast('✋ Sem arma pra melhorar — ache uma no chão.', 1.6); return false; }
  if (cost === null) { toast(`${W.icon} ${W.name} já é ${BR_RARITY[br.rarity].name}.`, 1.6); return false; }
  if (br.xp < cost) { toast(`${BR_XP.icon} Faltam ${cost - br.xp} XP pra melhorar a arma.`, 1.6); return false; }
  br.xp -= cost; br.rarity = clamp(br.rarity + 1, 0, BR_RARITY.length - 1);
  const rar = BR_RARITY[br.rarity];
  netQuietly(() => floatText(p.pos.x, 2.8, p.pos.z, `${W.icon} ${rar.name}!`, 'crit')); AudioSys.sfx('boon');
  burst(p.pos.x, 1.2, p.pos.z, [rar.color, '#ffffff'], 14, 4, 0.18, 0.5);
  toast(`${BR_XP.icon} <b>${W.name}</b> melhorou: <b style="color:${rar.color}">${rar.name}</b> · dano ×${rar.mult.toFixed(2).replace('.', ',')}`, 2.4);
  brInvFlash(4);
  return true;
}
// Spends XP: the blessing in the upgrade slot goes up a level.
function brUpgradeBoon() {
  const p = LOCAL_PLAYER;
  if (!p.alive || br.phase !== 'live') return false;
  if (!br.boon) { toast('🔮 Nenhuma melhoria no slot — ache uma nos baús.', 1.6); return false; }
  const b = BOON_BY_ID[br.boon.b], cost = brXpBoonCost(br.boon.lvl, b.max);
  if (cost === null) { toast(`${PATRONS[b.p].icon} ${b.name} já está no máximo.`, 1.6); return false; }
  if (br.xp < cost) { toast(`${BR_XP.icon} Faltam ${cost - br.xp} XP pra melhorar ${b.name}.`, 1.6); return false; }
  br.xp -= cost;
  brBoonLevelUp();
  brInvFlash(3);
  return true;
}
function brBoonLevelUp() {
  const p = LOCAL_PLAYER, b = BOON_BY_ID[br.boon.b], rar = RARITY[br.boon.r];
  takeBoon({ b, rar, value: b.base * rar.mult * (b.flat ? 1 : 0.7) });
  br.boon.lvl++;
  if (b.id === 'dash_extra') p.dashCharges = Math.min(stat.dashMax(), p.dashCharges + 1);
  netQuietly(() => floatText(p.pos.x, 2.8, p.pos.z, `${PATRONS[b.p].icon} Nv ${br.boon.lvl}!`, 'crit'));
  toast(`${PATRONS[b.p].icon} <b>${b.name}</b> Nv ${br.boon.lvl} — ${b.desc(player.boons[b.id].power)}`, 2.6);
}
// The blessing leaves the slot: its effect goes with it.
function brDropBoon() {
  const p = LOCAL_PLAYER, id = br.boon?.b; if (!id) return;
  delete player.boons[id];
  br.boon = null;
  p.dashCharges = Math.min(p.dashCharges, stat.dashMax());
  refreshBoonList();
}
// A tap or click on a HUD cell (touch and mouse); the panel is the only part of the HUD that takes pointer events.
$('brInv')?.addEventListener('pointerdown', (e) => { const c = e.target.closest('.bi-cell'); if (!c) return; e.preventDefault(); AudioSys.init(); brInvActivate(+c.dataset.i); });
function brInvFlash(i) { const el = $('brInv')?.children[i]; if (el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); } }
// Activates HUD cell i (keys 1-5, D-pad ⬆ on the highlighted cell, or a tap).
function brInvActivate(i) {
  if (!br.active || Menu.active) return;
  br.invSel = clamp(i, 0, 4);
  if (i <= 2) brInvUse(i); else if (i === 3) brUpgradeBoon(); else brUpgradeWeapon();
}
// Per frame: keyboard digits and the D-pad (⬅ ➡ move the highlight, ⬆ activates).
function brInvInput() {
  if (!br.active || br.phase !== 'live' || !LOCAL_PLAYER.alive || Menu.active || br.mapOpen) return;
  for (let i = 0; i < 5; i++) if (pressed['Digit' + (i + 1)] || pressed['Numpad' + (i + 1)]) brInvActivate(i);
  if (gamepad.pressed[14]) br.invSel = (br.invSel + 4) % 5;
  if (gamepad.pressed[15]) br.invSel = (br.invSel + 1) % 5;
  if (gamepad.pressed[12]) brInvActivate(br.invSel);
}
// The backpack panel under the health bar: three item slots, the blessing slot and the weapon with their XP costs.
function brInvHud() {
  const p = LOCAL_PLAYER, root = $('brInv'); if (!root) return;
  const pad = inputDevice === 'pad', cells = [];
  const hint = (i) => inputDevice === 'touch' ? '' : `<small class="k">${i + 1}</small>`;
  for (let i = 0; i < BR_INV.slots; i++) {
    const s = br.inv[i];
    const icon = !s ? '' : s.k === 'h' ? BR_HEALS[s.h].icon : '🧥';
    const title = !s ? 'vazio' : s.k === 'h' ? `${BR_HEALS[s.h].name} · cura ${BR_HEALS[s.h].heal}` : `Casaco de frio · +${BR_ARMOR_PIECE}`;
    cells.push(`<div class="bi-cell${s ? '' : ' empty'}${pad && br.invSel === i ? ' sel' : ''}" data-i="${i}" title="${title}"><span class="ic">${icon}</span>${s ? `<b class="n">${s.n}</b>` : ''}${hint(i)}</div>`);
  }
  const b = br.boon ? BOON_BY_ID[br.boon.b] : null, bc = b ? brXpBoonCost(br.boon.lvl, b.max) : null;
  const bCost = !b ? '' : bc === null ? '<small class="c max">MÁX</small>' : `<small class="c${br.xp >= bc ? ' ok' : ''}">${BR_XP.icon}${bc}</small>`;
  cells.push(`<div class="bi-cell up${b ? '' : ' empty'}${pad && br.invSel === 3 ? ' sel' : ''}" data-i="3" style="${b ? `border-color:${PATRONS[b.p].color}` : ''}" title="${b ? `${b.name} Nv ${br.boon.lvl}` : 'Melhoria (slot único) — vem dos baús'}"><span class="ic">${b ? PATRONS[b.p].icon : '🔮'}</span>${b ? `<b class="n">Nv${br.boon.lvl}</b>` : ''}${bCost}${hint(3)}</div>`);
  const W = WEAPONS[p.weapon], rar = BR_RARITY[br.rarity], wc = W.hidden ? null : brXpWeaponCost(br.rarity);
  const wCost = W.hidden ? '' : wc === null ? '<small class="c max">MÁX</small>' : `<small class="c${br.xp >= wc ? ' ok' : ''}">${BR_XP.icon}${wc}</small>`;
  cells.push(`<div class="bi-cell up${W.hidden ? ' empty' : ''}${pad && br.invSel === 4 ? ' sel' : ''}" data-i="4" style="${W.hidden ? '' : `border-color:${rar.color}`}" title="${W.hidden ? 'Sem arma' : `${W.name} · ${rar.name}`}"><span class="ic">${W.hidden ? '✋' : W.icon}</span>${wCost}${hint(4)}</div>`);
  const html = cells.join('');
  if (root._html !== html) { root._html = html; root.innerHTML = html; }
}
// Swapping weapons mid-match (setupPlayer would rebuild the whole hero).
function brEquip(w, r) {
  const p = LOCAL_PLAYER;
  if (!WEAPONS[w]) return;
  if (p.pad) { WEAPONS.controle.reset(); }
  if (p.pad?.mesh) p.pad.mesh.parent?.remove(p.pad.mesh);
  p.pad = null;
  if (p.ball) { scene.remove(p.ball.mesh); p.ball = null; }
  unequipWeapon(p.wMesh);
  p.weapon = w; br.rarity = clamp(r | 0, 0, 4);
  p.wMesh = equipWeapon(p.rig, w);
  if (WEAPONS[w].init) WEAPONS[w].init();
  p.atkCd = 0.2; p.spCd = Math.max(p.spCd, 0.4); p.combo = 0; p.whipT = 0; p.swingT = 0;
}
// Opening a chest by hand (E / A / ✋, or a bot): the lid lifts for BR_CHEST.open seconds, then the chest breaks
// open (breakBreakable -> brChestOpened) and the authority rolls the loot for everyone.
function brOpenChest(b) {
  if (!b || b.openT || !world.breakables.includes(b)) return;
  b.openT = BR_CHEST.open; b.openK = 0;
  AudioSys.sfx('wood', b.x);
  burst(b.x, 0.7, b.z, ['#ffd166', '#fff3d6'], 6, 2.5, 0.12, 0.35, -3, 1);
}
function brUpdateChests(dt) {
  for (let i = world.breakables.length - 1; i >= 0; i--) {
    const b = world.breakables[i];
    if (!b.openT) continue;
    b.openK = Math.min(1, b.openK + dt / BR_CHEST.open);
    const lid = b.g.userData.lid;
    if (lid) { lid.position.y = 0.58 + b.openK * 0.35; lid.rotation.x = -b.openK * 1.1; }
    b.g.position.y = Math.sin(b.openK * Math.PI) * 0.12; b.g.rotation.z = Math.sin(b.openK * 24) * 0.08 * (1 - b.openK);
    if (b.openK >= 1) breakBreakable(b);
  }
}
// Chests (Baú Viking) and the Volvo supply crates break open once opened by hand (from breakBreakable).
function brChestOpened(b) {
  burst(b.x, 0.8, b.z, ['#ffd166', '#ffffff', '#ffb703'], 16, 4, 0.18, 0.6);
  AudioSys.sfx('boon', b.x);
  if (!brAuthority()) return;
  brSpawnItems(brRollLoot(b.kind === 'carga' ? 'supply' : 'chest', Math.random, BR_BOONS), b.x, b.z);
}
function brChestMesh(kind) {
  const g = new THREE.Group();
  if (kind === 'carga') {
    part('box', '#1d4e89', 1.35, 1.1, 1.35, 0, 0.55, 0, g);
    for (const y of [0.25, 0.85]) part('box', '#ffd166', 1.38, 0.08, 1.38, 0, y, 0, g);
    part('box', '#e9ecef', 0.08, 1.12, 1.38, 0, 0.55, 0, g);
    const glow = new THREE.Mesh(ringGeo, brGlowMat('#ffb703', 0.6)); glow.scale.setScalar(1.3); glow.position.y = 0.05; g.add(glow);
    const beam = new THREE.Mesh(SG.cyl, brGlowMat('#ffb703', 0.25)); beam.scale.set(0.25, 9, 0.25); beam.position.y = 4.5; g.add(beam);
  } else {
    part('box', '#8b5a2b', 1.0, 0.55, 0.68, 0, 0.3, 0, g);
    const lid = part('cyl', '#a0522d', 0.34, 1.0, 0.34, 0, 0.58, 0, g); lid.rotation.z = Math.PI / 2; lid.scale.set(0.34, 1.0, 0.34); g.userData.lid = lid;
    for (const x of [-0.38, 0, 0.38]) part('box', '#ffd166', 0.07, 0.6, 0.72, x, 0.32, 0, g);
    part('box', '#ffd166', 0.16, 0.18, 0.06, 0, 0.5, 0.36, g);
    const shield = part('cyl', '#d62828', 0.2, 0.04, 0.2, 0, 0.3, 0.36, g); shield.rotation.x = Math.PI / 2;
    const glow = new THREE.Mesh(ringGeo, brGlowMat('#ffd166', 0.45)); glow.scale.setScalar(0.95); glow.position.y = 0.04; g.add(glow);
  }
  return g;
}
// Volvo supply crate: falls with a parachute inside the next circle, then is a breakable with the best loot.
function brSupplyDrop() {
  const n = br.zone.next || br.zone;
  for (let i = 0; i < 40; i++) {
    const a = rand(0, TAU), d = Math.sqrt(Math.random()) * Math.max(2, n.r * 0.6);
    const x = clamp(n.x + Math.sin(a) * d, -BR_MAP.W + 3, BR_MAP.W - 3), z = clamp(n.z + Math.cos(a) * d, -BR_MAP.D + 3, BR_MAP.D - 3);
    if (!spotFree(x, z, 1.2) || (vkCoverAt(x, z) & VK_COVER.water)) continue;
    const m = { t: 'bs', x: +x.toFixed(2), z: +z.toFixed(2) };
    if (net.inRun) netBroadcast(m);
    brApplySupply(m);
    return;
  }
}
function brApplySupply(m) {
  const g = brChestMesh('carga'); ownMaterials(g);
  const chute = new THREE.Group(); chute.position.y = 3.2; g.add(chute);
  const canopy = part('sph', '#f8f9fa', 2, 1, 2, 0, 0.6, 0, chute); canopy.material = canopy.material.clone(); canopy.material.userData.ownMat = true;
  for (const s of [-1, 1]) for (const q of [-1, 1]) { const l = part('cyl', '#adb5bd', 0.02, 2.4, 0.02, s * 0.9, -1, q * 0.9, chute); l.rotation.set(q * 0.35, 0, -s * 0.35); }
  g.position.set(m.x, 30, m.z); scene.add(g);
  br.supplies.push({ x: m.x, z: m.z, t: 0, mesh: g, landed: false });
  showBanner('📦 Carga da Volvo!', 'Suprimentos lendários caindo — veja o 📦 no mapa', 2.6);
  AudioSys.sfx('engine');
}
function brUpdateSupplies(dt) {
  for (const s of br.supplies) {
    if (s.landed) continue;
    s.t += dt;
    const k = Math.min(1, s.t / 6);
    s.mesh.position.y = 30 * (1 - k); s.mesh.rotation.y += dt * 0.6;
    if (k >= 1) {
      s.landed = true; scene.remove(s.mesh); disposeOwn(s.mesh); s.mesh = null;
      spawnBreakable('carga', s.x, s.z);
      burst(s.x, 0.4, s.z, ['#efe3c8', '#ffd166'], 22, 5, 0.3, 0.6, -8, 3); addShake(0.2); AudioSys.sfx('boom', s.x);
    }
  }
}

// ---------- per frame (visuals: every frame while the match is on) ----------
function brFrame(dt) {
  const p = LOCAL_PLAYER, subj = netCameraSubject();
  if (br.win) brWinUpdate(dt);
  const hd = $('brHitDir'), age = br.hitDir ? game.time - br.hitDir.t : 9;
  if (age < 1 && p.alive) { hd.style.opacity = (1 - age).toFixed(2); hd.style.transform = `translate(-50%,-50%) rotate(${br.hitDir.deg.toFixed(0)}deg) translateY(-${touch.on ? 70 : 96}px)`; }
  else if (hd.style.opacity !== '0') hd.style.opacity = '0';
  // see-through and roofs around the hero the camera follows
  vkSee.uSeeP.value.set(subj.pos.x, (subj === p ? p.root.position.y : 0) || 0, subj.pos.z);
  vkSee.uSeeD.value.copy(camera.position).sub(camTarget).normalize();
  br.subjectHall = vkHallAt(subj.pos.x, subj.pos.z);
  for (const h of vk.halls) {
    const target = h === br.subjectHall ? 0.1 : 1;
    if (h.op !== target) {
      h.op = Math.abs(h.op - target) < 0.02 ? target : damp(h.op, target, 9, dt);
      h.mat.opacity = h.op; h.mat.depthWrite = h.op > 0.95; h.roof.visible = h.op > 0.03;
      for (const c of h.roof.children) c.castShadow = h.op > 0.5;
    }
  }
  br.hidden = p.alive && br.phase === 'live' && !!(vkCoverAt(p.pos.x, p.pos.z) & VK_COVER.bush) && game.time - br.lastAtk > 1.2;
  // rival heroes: weapon in hand, hidden in bushes / far away / stale, umbrella while falling
  for (const av of net.avatars.values()) {
    const s = av.s;
    if (s && s.w && s.w !== av.weapon && WEAPONS[s.w]) {
      unequipWeapon(av.wMesh); av.weapon = s.w; av.wMesh = equipWeapon(av.rig, s.w);
    }
    if (s && s.fl & 15) av.brAtkT = game.time;
    const stale = !s || game.time - av.sT > 0.8;
    if (!av.alive) av.brDeadT ??= game.time; else av.brDeadT = undefined;
    const gone = stale || (!av.alive && game.time - av.brDeadT > 3) || (br.phase === 'pick');
    if (gone || (av.alive && !brSameTeam(brMyKey(), 'p:' + av.id) && brHiddenFrom(av.pos.x, av.pos.z, av.brAtkT || -9))) av.root.visible = false;
    if (av.label) av.label.visible = av.root.visible && !brHallHides(av.pos.x, av.pos.z);
    brUmbrella(av.root, br.phase === 'fall' && av.root.visible && (s?.y || 0) > 0.4);
  }
  // bots: same rules (their state comes from the authority's snapshots on guests)
  for (const e of br.bots.values()) {
    if (e.dead) { if (e.tag) { removeLabel(e.tag); e.tag = null; } brUmbrella(e.root, false); continue; }
    if (e.windup) e.brAtkT = game.time;
    const mate = brSameTeam(brMyKey(), e.brKey);
    const show = !e.netFar && br.phase !== 'pick' && (mate || !brHiddenFrom(e.pos.x, e.pos.z, e.brAtkT || -9));
    e.root.visible = show;
    brUmbrella(e.root, show && e.yOff > 0.4);
    if (!e.tag || !worldLabels.includes(e.tag)) { e.tag = makeLabel('', e.pos.x, 2.6, e.pos.z); e.tag.el.classList.add('mp-tag', 'br-bot'); if (mate) e.tag.el.classList.add('br-mate'); e.tagKey = ''; }
    e.tag.x = e.pos.x; e.tag.z = e.pos.z; e.tag.y = 2.5 + e.yOff;
    e.tag.visible = show && !brHallHides(e.pos.x, e.pos.z) && brNear(e, 30);
    const k = clamp(e.hp / (e.maxHp || BR_HP), 0, 1), key = Math.round(k * 20) + (e.brR | 0) * 100;
    if (key !== e.tagKey) { e.tagKey = key; e.tag.el.innerHTML = `<b>${mate ? '🤝 ' : ''}${netEsc(e.brName || 'Bot')}</b><i><u style="width:${Math.round(k * 100)}%"></u></i>`; }
  }
  brUmbrella(p.root, br.phase === 'fall' && p.root.visible);
  // items: bob, spin, pop in; only drawn near the camera
  br.itemT -= dt;
  const cull = br.itemT <= 0; if (cull) br.itemT = 0.25;
  for (const item of br.items.values()) {
    if (cull) item.g.visible = !br.pending.has(item.id) && Math.abs(item.x - camTarget.x) < 42 && Math.abs(item.z - camTarget.z) < 34;
    if (!item.g.visible) continue;
    const age = game.time - item.born, pop = age < 0.35 ? 0.3 + age / 0.35 * 0.7 : 1;
    item.body.scale.setScalar(pop);
    item.body.position.y = 0.75 + Math.sin(game.time * 2.4 + item.phase) * 0.12;
    item.body.rotation.y += dt * 1.4;
  }
  brUpdateSupplies(dt);
  brUpdateZoneMeshes(dt);
  // spectating: E / A / ✋ switches to the next hero still standing
  if (!p.alive && br.phase !== 'over' && !Menu.active && (pressed.KeyE || pressed.Enter || gamepad.pressed[0])) { br.spectate = brNextAlive(br.spectate); if (br.spectate) toast(`👀 Assistindo ${netEsc(br.spectate.name || br.spectate.brName || 'rival')}`, 1.4); }
  // the fog opens up with the camera (falling with the umbrella pulls it back)
  if (scene.fog) { const fit = viewFit(), z = brCamZoom(); scene.fog.near = 50 * fit * z; scene.fog.far = 104 * fit * z; scene.fog._fit = fit; }
  // the camera eases out as spyglasses are picked up
  br.camK = damp(br.camK, brVisionRadius(br.vision) / BR_VISION.max, 2.2, dt);
  brInvInput();
  brHud(dt);
}
function brHiddenFrom(x, z, atkT) {
  if (br.phase === 'over' || !(vkCoverAt(x, z) & VK_COVER.bush)) return false;
  const s = netCameraSubject();
  return Math.hypot(s.pos.x - x, s.pos.z - z) > 3.2 && game.time - atkT > 1.2;
}
function brHallHides(x, z) { const h = vkHallAt(x, z); return !!h && h !== br.subjectHall; }
function brUmbrellaMesh() {
  const g = new THREE.Group(); g.position.y = 2.25;
  const canopy = part('cone', '#d62828', 1.15, 0.45, 1.15, 0, 0.95, 0, g);
  part('cone', '#f8f9fa', 0.6, 0.25, 0.6, 0, 1.12, 0, g);
  part('cyl', '#343a40', 0.03, 1.3, 0.03, 0, 0.3, 0, g);
  part('sph', '#343a40', 0.06, 0.06, 0.06, 0, 1.3, 0, g);
  canopy.castShadow = true;
  return g;
}
function brUmbrella(root, want) {
  const has = br.umbrellas.get(root);
  if (want && !has) { const m = brUmbrellaMesh(); root.add(m); br.umbrellas.set(root, m); }
  else if (!want && has) { root.remove(has); br.umbrellas.delete(root); }
  else if (has) has.rotation.y += 0.04;
}

// ---------- the cold front (zone) ----------
function brBuildZoneMeshes() {
  const wallMat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uT; varying vec2 vUv;
      void main(){
        float s = step(0.5, fract(vUv.x * 140.0 + vUv.y * 2.5 - uT * 0.5));
        float a = pow(1.0 - vUv.y, 1.6) * (0.28 + 0.22 * s);
        gl_FragColor = vec4(mix(vec3(0.55, 0.8, 1.0), vec3(1.0), s * 0.7), a);
      }`,
  });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 128, 1, true), wallMat); wall.renderOrder = 5;
  const frostMat = new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Vector2() }, uR: { value: 100 }, uT: { value: 0 } }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec2 uC; uniform float uR; uniform float uT; varying vec2 vW;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        float d = length(vW - uC);
        float k = smoothstep(uR - 0.4, uR + 2.5, d);
        float speck = step(0.93, h(floor(vW * 3.0))) * 0.35;
        gl_FragColor = vec4(vec3(0.86, 0.94, 1.0), k * (0.42 + speck));
      }`,
  });
  const frost = new THREE.Mesh(new THREE.PlaneGeometry(320, 300).rotateX(-Math.PI / 2), frostMat); frost.position.y = 0.06; frost.renderOrder = 2;
  const next = new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 160).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false }));
  next.position.y = 0.09; next.renderOrder = 3;
  for (const m of [wall, frost, next]) { m.frustumCulled = false; scene.add(m); }
  br.meshes = { wall, frost, next, list: [wall, frost, next] };
}
function brUpdateZoneMeshes(dt) {
  const z = br.zone, m = br.meshes; if (!z || !m) return;
  m.wall.position.set(z.x, 5, z.z); m.wall.scale.set(Math.max(0.1, z.r), 10, Math.max(0.1, z.r));
  m.wall.material.uniforms.uT.value += dt;
  m.frost.material.uniforms.uC.value.set(z.x, z.z); m.frost.material.uniforms.uR.value = z.r;
  const n = z.next;
  m.next.visible = !!n && z.state !== 'drop' && n.r > 0.5;
  if (n) { m.next.position.set(n.x, 0.09, n.z); m.next.scale.setScalar(n.r); }
  // snow and a frosty edge on the screen while the followed hero is out in the cold
  const s = netCameraSubject(), out = br.phase === 'live' && brOutside(z, s.pos.x, s.pos.z);
  br.frostK = damp(br.frostK, out ? 1 : 0, 3, dt);
  $('brFrost').style.opacity = br.frostK.toFixed(2);
  if (out && Math.random() < 0.9) for (let i = 0; i < 2; i++) particle(camTarget.x + rand(-16, 16), rand(6, 12), camTarget.z + rand(-12, 12), rand(-0.6, 0.6), -2.4, rand(-0.3, 0.3), '#ffffff', rand(0.06, 0.12), 3.2, 0, 0.2);
}

// ---------- HUD, minimap and the full map ----------
function brFeed(html) {
  br.feed.unshift({ html, t: game.time });
  if (br.feed.length > 6) br.feed.length = 6;
}
function brHud(dt) {
  if ((br.hudT -= dt) > 0) return;
  br.hudT = 0.12;
  const p = LOCAL_PLAYER, z = br.zone;
  let zt = '';
  if (!z || z.state === 'drop') zt = br.phase === 'pick' ? `🪂 Pulo em ${Math.ceil(BR_DROP_PICK - br.t)}s` : '🪂 Pousando…';
  else if (z.state === 'wait') zt = `❄️ Fecha em ${brTimeText(z.left)}`;
  else if (z.state === 'shrink') zt = `❄️ Fechando · ${brTimeText(z.left)}`;
  else zt = '❄️ Círculo final';
  const out = br.phase === 'live' && p.alive && z && brOutside(z, p.pos.x, p.pos.z);
  // outside the circle: an arrow towards the safe zone (screen up is north) and how far it is
  let outHtml = '';
  if (out) { const dx = z.x - p.pos.x, dz = z.z - p.pos.z, deg = Math.round(Math.atan2(dx, -dz) * 180 / Math.PI / 5) * 5; outHtml = `⚠️ FORA DO CÍRCULO <i class="arr" style="transform:rotate(${deg}deg)">⬆</i> ${Math.max(1, Math.round(Math.hypot(dx, dz) - z.r))}m · `; }
  let mateHtml = '';
  if (brDuo()) {
    const mk = brMateKey(), mo = brMate(), up = brKeyAlive(mk);
    const hp = !up ? '💀' : mo && typeof mo.hp === 'number' ? `❤️ ${Math.max(0, Math.round(mo.hp))}` : '…';
    mateHtml = `<span class="mate${up ? '' : ' down'}">🤝 ${netEsc(brKeyName(mk))} ${hp}</span>`;
  }
  const html = `${mateHtml}<span>${brDuo() ? '🤝' : '👥'} ${br.alive}</span><span>💀 ${br.kills}</span><span class="${out ? 'out' : ''}">${outHtml}${zt}</span>${br.hidden ? '<span class="hid">🌿 escondido</span>' : ''}${!p.alive && br.phase !== 'over' ? `<span>👀 ${netEsc(brSubjectName())}</span>` : ''}`;
  if (p.alive && br.phase === 'live') for (const n of [10, 5, 3]) if (br.alive <= n && br.total > n && !br.topN[n]) {
    br.topN[n] = true;
    netQuietly(() => showBanner(`🔝 TOP ${n}!`, br.alive > 2 ? `Faltam ${br.alive - 1} rivais` : 'Só mais um rival!', 1.8)); AudioSys.sfx('whistle');
  }
  const top = $('brTop'); if (top._html !== html) { top._html = html; top.innerHTML = html; }
  // coat and weapon under the health bar
  setStyle($('brArmorFill'), 'width', (br.armor / BR_ARMOR_MAX * 100).toFixed(0) + '%');
  setText($('brArmorText'), br.armor > 0 ? `🧥 ${br.armor}` : '🧥 sem casaco');
  const rar = BR_RARITY[br.rarity] || BR_RARITY[0], W = WEAPONS[p.weapon];
  const wHtml = `${W.hidden ? `${W.icon} <b>Sem arma</b> · ache uma no chão` : `${W.icon} ${W.name} · <b style="color:${rar.color}">${rar.name}</b>`} · <b style="color:var(--gold)">${BR_XP.icon} ${br.xp}</b> XP · ${BR_VISION.icon} ${brVisionRadius(br.vision)}m · ${BR_DASH.icon} ${p.dashCharges}`;
  const wEl = $('brWeapon'); if (wEl._html !== wHtml) { wEl._html = wHtml; wEl.innerHTML = wHtml; }
  setStyle($('slotSp'), 'borderColor', rar.color);
  brInvHud();
  // kill feed
  const feed = br.feed.filter((f) => game.time - f.t < 7).slice(0, 5).map((f) => `<div>${f.html}</div>`).join('');
  const fe = $('brFeed'); if (fe._html !== feed) { fe._html = feed; fe.innerHTML = feed; }
  // minimap (a few times a second)
  if ((br.mapT -= 0.12) <= 0) { br.mapT = 0.24; brDrawMap($('brMini'), false); }
  if (br.mapOpen) brDrawMap($('brMapCv'), true);
}
function brSubjectName() { const s = brCameraSubject(); return s === LOCAL_PLAYER ? '—' : s.name || s.brName || 'rival'; }
const brMapPx = (x, z, cv) => [(x / BR_MAP.px + BR_MAP.cx) * cv.width / 869, (z / BR_MAP.px + BR_MAP.cz) * cv.height / 750];
function brDrawMap(cv, big) {
  if (!cv || !vk.minimap) return;
  const ctx = cv.getContext('2d'), W2 = cv.width, H2 = cv.height, k = W2 / 869;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(vk.minimap, 0, 0, W2, H2);
  const z = br.zone;
  if (z && br.phase !== 'pick') {
    // the cold outside the circle, the next circle in white
    const [cx, cy] = brMapPx(z.x, z.z, cv);
    ctx.fillStyle = 'rgba(205,232,255,0.55)';
    ctx.beginPath(); ctx.rect(0, 0, W2, H2); ctx.arc(cx, cy, Math.max(0, z.r / BR_MAP.px * k), 0, TAU, true); ctx.fill('evenodd');
    ctx.strokeStyle = '#4cc9f0'; ctx.lineWidth = big ? 3 : 1.5; ctx.beginPath(); ctx.arc(cx, cy, Math.max(0, z.r / BR_MAP.px * k), 0, TAU); ctx.stroke();
    if (z.next && z.state !== 'drop') {
      const [nx, ny] = brMapPx(z.next.x, z.next.z, cv);
      ctx.setLineDash(big ? [10, 7] : [5, 4]); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = big ? 3 : 1.5;
      ctx.beginPath(); ctx.arc(nx, ny, Math.max(0.5, z.next.r / BR_MAP.px * k), 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  if (big) {
    ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.fillStyle = '#fff8e7';
    for (const poi of VK_POIS) { const x = poi.px * k, y = poi.py * k; ctx.strokeText(poi.name, x, y); ctx.fillText(poi.name, x, y); }
  }
  for (const s of br.supplies) {
    if (s.landed && !world.breakables.some((b) => b.kind === 'carga' && Math.abs(b.x - s.x) < 0.1 && Math.abs(b.z - s.z) < 0.1)) continue;
    const [x, y] = brMapPx(s.x, s.z, cv); ctx.font = `${big ? 22 : 12}px system-ui`; ctx.textAlign = 'center'; ctx.fillText('📦', x, y + (big ? 8 : 4));
  }
  const p = LOCAL_PLAYER;
  if (br.phase === 'pick') {
    const [x, y] = brMapPx(br.land.x, br.land.z, cv), pulse = 1 + Math.sin(game.time * 6) * 0.15;
    ctx.fillStyle = 'rgba(255,209,102,0.35)'; ctx.beginPath(); ctx.arc(x, y, (big ? 26 : 10) * pulse, 0, TAU); ctx.fill();
    ctx.font = `${big ? 30 : 14}px system-ui`; ctx.textAlign = 'center'; ctx.fillText('🪂', x, y + (big ? 10 : 5));
    if (big) { ctx.font = 'bold 16px system-ui, sans-serif'; ctx.lineWidth = 4; ctx.strokeStyle = '#000'; ctx.fillStyle = '#ffd166'; const t = (brDuo() ? `Você e ${brMateName()} pousam em ` : 'Você pousa em ') + vkPlaceName(br.land.x, br.land.z); ctx.strokeText(t, x, y - 30); ctx.fillText(t, x, y - 30); }
    return;
  }
  // the partner (duos) as a green dot with their name
  const mate = brDuo() ? brMate() : null;
  if (mate && mate.pos && brKeyAlive(brMateKey()) && mate !== netCameraSubject()) {
    const [mx, my] = brMapPx(mate.pos.x, mate.pos.z, cv), mr = big ? 9 : 4.5;
    ctx.fillStyle = '#7bf1a8'; ctx.strokeStyle = '#1b4332'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill(); ctx.stroke();
    if (big) { ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.fillStyle = '#7bf1a8'; const t = '🤝 ' + brMateName(); ctx.strokeText(t, mx, my - 14); ctx.fillText(t, mx, my - 14); }
  }
  // this hero (or the one being watched) as an arrow
  const s = netCameraSubject(), [x, y] = brMapPx(s.pos.x, s.pos.z, cv), a = s.face ?? 0, r = big ? 13 : 6;
  ctx.save(); ctx.translate(x, y); ctx.rotate(-a + Math.PI);
  ctx.fillStyle = p.alive ? '#ffd166' : '#ff6b6b'; ctx.strokeStyle = '#2b1d14'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.75, r * 0.8); ctx.lineTo(0, r * 0.35); ctx.lineTo(-r * 0.75, r * 0.8); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}
function brOpenMap(pick = false) {
  br.mapOpen = true;
  const el = $('brMap'); el.classList.remove('hidden'); el.classList.toggle('pick', pick);
  $('brMapHd').innerHTML = pick ? (brDuo() ? `🤝 <b>Dupla sorteada: ${netEsc(brMateName())}</b> — vocês caem juntos em <b>${vkPlaceName(br.land.x, br.land.z)}</b>` : `🪂 <b>Pouso sorteado</b> — você cai em <b>${vkPlaceName(br.land.x, br.land.z)}</b>, espalhados pelo mapa`) : '🗺️ Associação Viking · <b>Tab</b> / <b>Select</b> / toque para fechar';
  brDrawMap($('brMapCv'), true);
}
function brCloseMap() { br.mapOpen = false; $('brMap').classList.add('hidden'); }
function brToggleMap() { if (br.phase === 'pick') return; if (br.mapOpen) brCloseMap(); else brOpenMap(false); AudioSys.sfx('ui'); }
function brMapPointer(ev) {
  if (!br.active) return;
  ev.preventDefault();
  // the landing spot is dealt by the match: before the jump the map only shows it
  if (br.phase !== 'pick') brCloseMap();
}
$('brMap').addEventListener('pointerdown', brMapPointer);
$('brMini').addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); if (br.active) brToggleMap(); });

// ---------- screens ----------
function brShowDeath() {
  if (br.endShown || br.deathShown || !br.active || game.state !== 'play') return;
  br.deathShown = true;
  const room = net.inRun, alive = brTimeText(Math.max(0, br.diedAt - BR_ZONE_T0));
  const buttons = `<button class="btn" data-nav="watch">👀 Assistir</button>${room ? '<button class="btn danger" data-nav="leave">Sair da sala</button>' : '<button class="btn alt" data-nav="again">Jogar de novo</button><button class="btn alt" data-nav="hub">Voltar ao pátio</button>'}`;
  const place = brDuo() ? `${br.placement}ª dupla de ${br.teams.length}` : `${br.placement}º de ${br.total}`;
  Menu.open(`<h1>💀 ${place}</h1><h3>${br.deathLine}</h3>
    <div class="stats"><span>Eliminações</span><b>${br.kills}</b><span>Tempo de pé</span><b>${alive}</b><span>Ainda de pé</span><b>${br.alive}</b></div>
    <div class="btns h">${buttons}</div>${navHelp(true, false)}`,
  { actions: { watch: () => { Menu.close(); br.spectate = brCameraSubject(); toast('👀 Assistindo — E / A / ✋ troca de jogador', 2.6); }, leave: () => netLeave(), again: () => startRun('viking'), hub: () => openHub(true) }, lock: 0.6, horizontal: true });
}
function brShowEnd() {
  if (br.endShown || !br.active) return;
  br.endShown = true;
  const won = brIWon(), pl = won ? 1 : br.placement || 2, duo = brDuo();
  const earned = br.kills * 2 + Math.max(0, br.total + 1 - pl) + (won ? 40 : 0);
  meta.canicas += earned; game.canicasRun = earned;
  const first = won && !meta.cleared.viking;
  if (won) { meta.wins++; meta.cleared.viking = true; }
  saveMeta();
  // The match is over but the scene keeps playing (game.state stays 'play'): the camera closes in on the champion,
  // who can keep doing their hero's emote while everyone watches. Movement stays blocked (brInputBlocked).
  game.cleared = true;
  aimReticle.visible = false; $('lowHp').classList.remove('on');
  const w = brFighterObject(br.winner && br.winner.w);
  if (!won && w && brSubjectAlive(w)) br.spectate = w;
  brCloseMap();
  const heroName = heroDisplayName(LOCAL_PLAYER.hero), winner = br.winner && br.winner.name ? netEsc(br.winner.name) : 'ninguém';
  const wHero = w === LOCAL_PLAYER ? LOCAL_PLAYER.hero : w ? w.hero || w.brHero : null;
  const mateName = duo ? netEsc(brMateName()) : '', winners = duo && br.winner && Array.isArray(br.winner.names) ? br.winner.names.map(netEsc).join(' e ') : winner;
  const place = duo ? `${pl}ª de ${br.teams.length} duplas` : `${pl}º de ${br.total}`;
  const title = won ? (duo ? 'SUA DUPLA VENCEU!' : 'VOCÊ VENCEU!') : `${winners} ${duo && br.winner?.team ? 'venceram' : 'venceu'}`;
  const sub = won ? (duo ? `${heroName} e ${mateName} são a última dupla de pé na Associação Viking!` : `${heroName} é o último de pé na Associação Viking!`)
    : `${wHero ? `${HERO_POWER_ICON[wHero] || ''} ${heroDisplayName(wHero)} · ` : ''}${duo ? `você e ${mateName} ficaram em ${place}` : `${heroName} ficou em ${place}`}`;
  const stats = [['Colocação', place], ['Eliminações', br.kills], ['Tempo de partida', brTimeText(Math.max(0, br.t - BR_ZONE_T0))], ['Arma final', `${WEAPONS[LOCAL_PLAYER.weapon].icon} ${BR_RARITY[br.rarity].name}`], ['Bolinhas de gude', `🔮 +${earned}`]];
  if (duo) stats.splice(1, 0, ['Dupla', `🤝 ${mateName}`]);
  // Tigritos (the game's coin) are awarded in brApplyWin (brAwardWin); in duos each partner gets half the prize.
  if (won) stats.push(['Tigritos', `🐯 +${brTigritosFor(true, br.mode)}${duo ? ' cada' : ''}`]);
  const emoteUi = EMOTE_UI[LOCAL_PLAYER.hero];
  const buttons = (won && LOCAL_PLAYER.alive && emoteUi && EMOTES[LOCAL_PLAYER.hero] ? `<button class="btn em" data-act="emote">${emoteUi[0]} ${emoteUi[1]} ${glyph('emote')}</button>` : '')
    + (net.inRun ? '<button class="btn" data-act="lobby">👥 Voltar à sala</button><button class="btn alt" data-act="leave">Sair da sala</button>'
      : '<button class="btn" data-act="again">Jogar de novo ▶</button><button class="btn alt" data-act="hub">Voltar ao pátio</button>');
  const el = $('brWin');
  el.innerHTML = `<div class="bw-top"><div class="bw-crown">👑</div><h1>${title}</h1><h3>${sub}</h3>${first ? '<div class="unlock">🏆 Primeira vitória no Battle Royale Viking!</div>' : ''}</div>
    <div class="bw-bottom"><div class="bw-stats">${stats.map(([k, v]) => `<span><small>${k}</small><b>${v}</b></span>`).join('')}</div>
    <div class="bw-btns">${buttons}</div>${inputDevice === 'touch' ? '' : `<div class="bw-help">${won ? `${glyph('emote')} emote · ` : ''}${inputDevice === 'pad' ? '<span class="kb pad">✚</span> escolher · <span class="kb pad">A</span> confirmar' : '<kbd>←</kbd><kbd>→</kbd> escolher · <kbd>Enter</kbd> confirmar'}</div>`}</div>`;
  el.classList.remove('hidden'); document.body.classList.add('brwin');
  const actions = net.inRun ? Object.assign({}, netRunEnded()) : { again: () => startRun('viking'), hub: () => openHub(true) };
  actions.emote = () => { if (canEmote()) startEmote(); };
  const items = [...el.querySelectorAll('[data-act]')];
  br.win = { items, idx: 0, actions, lockT: 0.6, repeatT: 0 };
  items.forEach((it, i) => {
    it.addEventListener('mouseenter', () => brWinFocus(i, true));
    it.addEventListener('click', (ev) => { ev.stopPropagation(); brWinFocus(i); brWinActivate(); });
  });
  brWinFocus(won && items.length > 1 ? 1 : 0);
  AudioSys.setMuffle(false);
  // The champion strikes a pose: the local winner's emote plays by itself once, and a winning bot does its hero's
  // emote on every machine (its brain is frozen, so the pose is not fought over).
  setTimeout(() => {
    if (!br.active || !br.endShown) return;
    if (won && LOCAL_PLAYER.alive) { if (canEmote()) startEmote(); }
    else if (w && w.brHero && !w.remote && EMOTES[w.brHero]) { w.wMesh = w.rig.brWMesh; w.face = w.face || 0; netQuietly(() => emoteBegin(w, w.brHero)); }
  }, 1200);
}
function brWinFocus(i, sound = false) {
  const W = br.win; if (!W || !W.items.length) return;
  i = (i + W.items.length) % W.items.length;
  if (i === W.idx && W.items[i].classList.contains('focus')) return;
  W.items.forEach((x) => x.classList.remove('focus'));
  W.idx = i; W.items[i].classList.add('focus');
  if (sound) AudioSys.sfx('hover', null, { pitch: 1 });
}
function brWinActivate() {
  const W = br.win; if (!W || W.lockT > 0) return;
  const it = W.items[W.idx]; if (!it) return;
  const fn = W.actions[it.dataset.act]; if (!fn) return;
  AudioSys.sfx('select', null, { pitch: 1 }); fn(it);
}
// Keyboard / gamepad on the winner screen (it is not a modal, so the winner's emote key keeps working).
function brWinUpdate(dt) {
  const W = br.win; if (!W || Menu.active) return;
  W.lockT -= dt; W.repeatT -= dt;
  let dx = 0;
  if (pressed.ArrowLeft || pressed.KeyA || gamepad.pressed[14]) dx = -1;
  if (pressed.ArrowRight || pressed.KeyD || gamepad.pressed[15]) dx = 1;
  const sx = gamepad.moveX;
  if (!dx && W.repeatT <= 0 && Math.abs(sx) > 0.6) { dx = Math.sign(sx); W.repeatT = 0.2; } else if (Math.abs(sx) < 0.3) W.repeatT = 0;
  if (dx) brWinFocus(W.idx + dx, true);
  if (pressed.Enter || pressed.NumpadEnter || pressed.KeyE || gamepad.pressed[0]) { brWinActivate(); clearPressed(); gamepad.pressed = []; }
}
function brHideWin() {
  br.win = null;
  const el = $('brWin'); if (el) { el.classList.add('hidden'); el.innerHTML = ''; }
  document.body.classList.remove('brwin');
}

// ---------- network (messages and the host's per-guest snapshots) ----------
function brHandleAtHost(from, m) {
  switch (m.t) {
    case 'bh': if (m.to === net.id) brTakeHit(m.h); else netSendTo(net.conns.get(m.to), m); return;
    case 'bd': brOnFighterDown('p:' + from, typeof m.k === 'string' ? m.k : 'self', String(m.ic || '💥').slice(0, 4), m.d || null, +m.x || 0, +m.z || 0); return;
    case 'bp': brGrant(m.id, from, Array.isArray(m.dw) || (m.dw && typeof m.dw === 'object' && m.dw.k === 'b') ? m.dw : null); return;
  }
}
function brHandleAtGuest(m) {
  switch (m.t) {
    case 'bh': brTakeHit(m.h); return;
    case 'bf': brApplyDown(m); return;
    case 'bw': brApplyWin(m); return;
    case 'bi': for (const [id, x, z, it] of m.l || []) brAddItem(id, x, z, it); return;
    case 'bx': brApplyGrant(m); return;
    case 'bq': { const e = br.bots.get(m.k); if (e) brBotSetWeapon(e, m.w, m.r); return; }
    case 'bs': brApplySupply(m); return;
  }
}
// Guests: the host's clock and head count.
function brSyncClock(t, alive) {
  if (Math.abs(t - br.t) > 0.5) br.t = t; else br.t += (t - br.t) * 0.1;
  if (typeof alive === 'number') br.alive = alive;
}
// Is an effect (as recorded by netFx) close enough to a viewer to be worth sending?
function netFxNear(f, vx, vz, R = BR_VIEW_R) {
  const n = f[0];
  let x, z;
  if (n === 'burst' || n === 'floatText') { x = f[2]; z = f[4]; }
  else if (n === 'proj') { x = f[2]?.x; z = f[2]?.z; }
  else if (n === 'lob') { x = f[2]?.fromX; z = f[2]?.fromZ; }
  else if (n === 'sfx') return typeof f[3] !== 'number' || Math.abs(f[3] - vx) < R * 0.7;
  else if (n === 'banner') return true;
  else { x = f[2]; z = f[3]; }
  return typeof x !== 'number' || typeof z !== 'number' || (Math.abs(x - vx) < R && Math.abs(z - vz) < R * 0.8);
}
function brViewOf(id) {
  const av = net.avatars.get(id), s = av?.s;
  return s && typeof s.cx === 'number' ? { x: s.cx, z: s.cz } : av ? { x: av.pos.x, z: av.pos.z } : { x: 0, z: 0 };
}
// Effects from one guest, passed on only to the players who can see them.
function brRelayFx(list, from) {
  for (const [id, conn] of net.conns) {
    if (id === from) continue;
    const v = brViewOf(id), l = list.filter((f) => netFxNear(f, v.x, v.z));
    if (l.length) netSendTo(conn, { t: 'fx', l });
  }
}
// The host's snapshot, cut down per guest to what is around their camera.
function brSendSnapshots() {
  const rows = netEnemySnapshot();
  const states = [['H', netPlayerState()], ...[...net.avatars.values()].filter((a) => a.s).map((a) => [a.id, a.s])];
  const fx = net.fxOut; net.fxOut = [];
  const brt = +br.t.toFixed(2);
  for (const [id, conn] of net.conns) {
    const v = brViewOf(id), near = (x, z) => Math.abs(x - v.x) < BR_VIEW_R && Math.abs(z - v.z) < BR_VIEW_R * 0.8;
    const snap = { t: 's', e: rows.filter((r) => near(r[1], r[2])), p: states.filter(([pid, s]) => pid !== id && near(s.x, s.z)), brt, bra: br.alive };
    const f = fx.filter((q) => netFxNear(q, v.x, v.z));
    if (f.length) snap.fx = f;
    netSendTo(conn, snap);
  }
}
// Extra fields this hero sends in the battle royale: weapon, rarity, coat and where its camera is.
function brStateExtras(s) {
  const c = netCameraSubject(), r = (v) => Math.round(v * 100) / 100;
  s.w = LOCAL_PLAYER.weapon; s.wr = br.rarity; s.ar = br.armor; s.cx = r(c.pos.x); s.cz = r(c.pos.z);
}
