// Pure battle royale rules (no DOM / three.js / network) so the zone, loot and damage math can be unit tested.
// The battle royale is played on a map of the Associação Viking and the Volvo plant next to it, in Curitiba.

const BR_MAX_PLAYERS = 20;
// Half extents of the map in world units (the satellite picture is 869 x 750 px at 0.24 units per pixel).
const BR_MAP = { W: 104, D: 90, px: 0.24, cx: 434.5, cz: 375 };
function brPx(px, py) { return { x: (px - BR_MAP.cx) * BR_MAP.px, z: (py - BR_MAP.cz) * BR_MAP.px }; }

// Seeded generator (mulberry32): every machine rolls the same zone circles and floor loot from the match seed.
function brRng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- Tigritos (the game's coin) ----------
// The winner of a battle royale earns Tigritos; they buy new looks for the heroes (see HERO_SKINS / skinPrice).
const BR_WIN_TIGRITOS = 30;
// In duos the pair splits the prize: each partner gets BR_DUO_TIGRITOS.
const BR_DUO_TIGRITOS = 15;
function brTigritosFor(won, mode = 'solo') { return won ? (mode === 'duo' ? BR_DUO_TIGRITOS : BR_WIN_TIGRITOS) : 0; }

// ---------- solo / duos ----------
// "Duplas": the fighters are paired at random (a friend or a bot), partners land on the same spot, cannot hurt
// each other and the last pair standing wins. Solo is modelled the same way, with teams of one.
const BR_MODES = {
  solo: { id: 'solo', name: 'Solo', icon: '🧍', desc: 'cada um por si' },
  duo: { id: 'duo', name: 'Duplas', icon: '🤝', desc: 'parceiro sorteado, pousam juntos · 🐯 15 pra cada' },
};
function brModeOf(v) { return v === 'duo' ? 'duo' : 'solo'; }
// Bots in a duo match: at least a partner and one rival pair, and an even head count so nobody is left alone
// (one bot more, or one less when the room is full).
function brDuoBotCount(humans, option) {
  let bots = Math.max(brBotCount(humans, option), 4 - humans);
  if ((humans + bots) % 2) bots += humans + bots < BR_MAX_PLAYERS ? 1 : -1;
  return Math.max(0, bots);
}
// Teams, the same on every machine: in duos the keys are shuffled from the match seed and taken two by two
// (humans in roster order first, then the bots, so a human can get a friend or a bot); solo gives teams of one.
function brMakeTeams(seed, keys, mode = 'solo') {
  if (mode !== 'duo') return keys.map((k) => [k]);
  const rng = brRng(seed ^ 0x7ea3), arr = keys.slice();
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  const teams = [];
  for (let i = 0; i < arr.length; i += 2) teams.push(arr.slice(i, i + 2));
  return teams;
}
function brTeamIndex(teams, key) { return teams.findIndex((t) => t.includes(key)); }
function brMateOf(teams, key) { const t = teams[brTeamIndex(teams, key)]; return t ? t.find((k) => k !== key) || null : null; }
// Teams with someone still standing (fighters: iterable of { key, alive }).
function brTeamsAlive(teams, fighters) {
  const s = new Set();
  for (const f of fighters) if (f.alive) { const i = brTeamIndex(teams, f.key); if (i >= 0) s.add(i); }
  return s;
}

// ---------- match timeline ----------
// Everyone is dealt a random landing spot spread over the map (shown on the map for a moment), then falls with
// an umbrella (it always rains in Curitiba).
const BR_DROP_PICK = 3, BR_DROP_FALL = 3.2;
// Landing spots for `n` fighters, rolled from the match seed so every machine agrees: best-candidate sampling keeps
// them spread out (each new spot is the farthest of several random tries from everyone already placed) and away
// from the map's edge. Fighter i (humans in roster order, then bots) lands at spots[i], nudged to free ground locally.
const BR_SPAWN_MARGIN = 10, BR_SPAWN_TRIES = 24;
function brSpawnSpots(seed, n) {
  const rng = brRng(seed ^ 0x5a3d), spots = [];
  const W = BR_MAP.W - BR_SPAWN_MARGIN, D = BR_MAP.D - BR_SPAWN_MARGIN;
  for (let i = 0; i < n; i++) {
    let best = null, bestD = -1;
    for (let t = 0; t < BR_SPAWN_TRIES; t++) {
      const x = (rng() * 2 - 1) * W, z = (rng() * 2 - 1) * D;
      let d = Infinity;
      for (const s of spots) d = Math.min(d, Math.hypot(s.x - x, s.z - z));
      if (d > bestD) { bestD = d; best = { x, z }; }
    }
    spots.push(best);
  }
  return spots;
}
const BR_ZONE_T0 = BR_DROP_PICK + BR_DROP_FALL;
// The "frente fria" (a Curitiba cold front) closes in: wait, then shrink to the next circle. Outside it hurts.
const BR_ZONE_START_R = 142;
const BR_ZONE_PHASES = [
  { wait: 55, shrink: 40, r: 64, dps: 2 },
  { wait: 40, shrink: 35, r: 42, dps: 3 },
  { wait: 35, shrink: 30, r: 26, dps: 5 },
  { wait: 30, shrink: 25, r: 14, dps: 7 },
  { wait: 25, shrink: 20, r: 6, dps: 10 },
  { wait: 20, shrink: 30, r: 0, dps: 14 },
];
// Every circle lies inside the one before and keeps most of itself on the map.
function brZoneCircles(seed) {
  const rng = brRng(seed ^ 0x5eed2017);
  const circles = [{ x: 0, z: 0, r: BR_ZONE_START_R }];
  for (const ph of BR_ZONE_PHASES) {
    const prev = circles[circles.length - 1], room = Math.max(0, prev.r - ph.r);
    const limX = Math.max(0, BR_MAP.W - 8 - ph.r * 0.7), limZ = Math.max(0, BR_MAP.D - 8 - ph.r * 0.7);
    let best = null;
    for (let i = 0; i < 60; i++) {
      const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * room;
      const x = prev.x + Math.sin(a) * d, z = prev.z + Math.cos(a) * d;
      if (Math.abs(x) <= limX && Math.abs(z) <= limZ) { best = { x, z }; break; }
    }
    if (!best) best = { x: Math.max(-limX, Math.min(limX, prev.x)), z: Math.max(-limZ, Math.min(limZ, prev.z)) };
    // clamping can push the centre outside the allowed offset: pull it back towards the previous centre
    const dx = best.x - prev.x, dz = best.z - prev.z, d = Math.hypot(dx, dz);
    if (d > room && d > 0) { best.x = prev.x + dx / d * room; best.z = prev.z + dz / d * room; }
    circles.push({ x: best.x, z: best.z, r: ph.r });
  }
  return circles;
}
// Zone state at match time t (seconds since the drop screen opened).
function brZoneAt(circles, t) {
  let clock = t - BR_ZONE_T0;
  const first = circles[0];
  if (clock < 0) return { x: first.x, z: first.z, r: first.r, next: circles[1], phase: 0, state: 'drop', left: -clock, dps: 0 };
  for (let i = 0; i < BR_ZONE_PHASES.length; i++) {
    const ph = BR_ZONE_PHASES[i], a = circles[i], b = circles[i + 1];
    const dps = i === 0 ? 1 : BR_ZONE_PHASES[i - 1].dps;
    if (clock < ph.wait) return { x: a.x, z: a.z, r: a.r, next: b, phase: i + 1, state: 'wait', left: ph.wait - clock, dps };
    clock -= ph.wait;
    if (clock < ph.shrink) {
      const k = clock / ph.shrink;
      return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, r: a.r + (b.r - a.r) * k, next: b, phase: i + 1, state: 'shrink', left: ph.shrink - clock, dps: ph.dps };
    }
    clock -= ph.shrink;
  }
  const last = circles[circles.length - 1];
  return { x: last.x, z: last.z, r: last.r, next: null, phase: BR_ZONE_PHASES.length + 1, state: 'done', left: 0, dps: BR_ZONE_PHASES[BR_ZONE_PHASES.length - 1].dps };
}
function brOutside(zone, x, z) { return Math.hypot(x - zone.x, z - zone.z) > zone.r; }

// ---------- loot ----------
// Weapons come in five rarities; the colour shows on the ground beam and in the HUD.
const BR_RARITY = [
  { id: 0, name: 'Comum', color: '#c9cdd2', mult: 1 },
  { id: 1, name: 'Incomum', color: '#57cc99', mult: 1.12 },
  { id: 2, name: 'Raro', color: '#4cc9f0', mult: 1.25 },
  { id: 3, name: 'Épico', color: '#c77dff', mult: 1.4 },
  { id: 4, name: 'Lendário', color: '#ffb703', mult: 1.6 },
];
const BR_WEAPONS = ['bola', 'pet', 'controle', 'luvas', 'lata', 'vara', 'raquete', 'frango', 'flor', 'placa', 'whisky'];
// Curitiba snacks and the cold: pinhão and pastel heal, a coat is armour that soaks hits from other players.
const BR_HEALS = { pinhao: { name: 'Pinhão cozido', icon: '🌰', heal: 15 }, pastel: { name: 'Pastel de feira', icon: '🥟', heal: 35 } };
const BR_ARMOR_PIECE = 25, BR_ARMOR_MAX = 75, BR_HP = 100;
// Limited vision: the camera starts close to the hero (base / max of its normal distance) and pulls back with
// each spyglass ("luneta") picked up during the match, until it reaches the normal view at the maximum.
// Tweak here: base radius, metres per spyglass and the ceiling (the camera zoom is radius / max).
const BR_VISION = { base: 12, step: 4, max: 24, icon: '🔭', name: 'Luneta' };
const BR_VISION_STEPS = Math.round((BR_VISION.max - BR_VISION.base) / BR_VISION.step);
function brVisionRadius(lunetas = 0) { return Math.min(BR_VISION.max, BR_VISION.base + BR_VISION.step * Math.max(0, lunetas | 0)); }
// Nobody can dash at the start: each pair of running shoes ("tênis de corrida") on the map is one dash,
// held up to `max` at a time (no regeneration in the match). They drop again when the hero falls.
const BR_DASH = { max: 3, icon: '👟', name: 'Tênis de corrida' };
// ---------- backpack (mochila) ----------
// Heals (pinhão, pastel) and coats are no longer eaten on the spot: they go into the backpack, 3 slots of up to 2
// of the same item each, and are used when the player wants (keys 1-3, D-pad, or a tap on the slot).
const BR_INV = { slots: 3, stack: 2, icon: '🎒', name: 'Mochila' };
// Kinds that go into the backpack; the stack key tells two items apart (pinhão and pastel are different stacks).
function brInvKey(it) { return !it ? null : it.k === 'h' ? 'h:' + it.h : it.k === 'a' ? 'a' : null; }
// Adds an item to a backpack (array of BR_INV.slots entries: null or { k, h?, n }); returns the slot index or -1 when full.
function brInvAdd(inv, it) {
  const key = brInvKey(it); if (!key) return -1;
  let i = inv.findIndex((s) => s && brInvKey(s) === key && s.n < BR_INV.stack);
  if (i < 0) i = inv.findIndex((s) => !s);
  if (i < 0) return -1;
  if (inv[i]) inv[i].n++; else inv[i] = Object.assign({}, it.k === 'h' ? { k: 'h', h: it.h } : { k: 'a' }, { n: 1 });
  return i;
}
function brInvCanTake(inv, it) { const key = brInvKey(it); return !!key && inv.some((s) => !s || (brInvKey(s) === key && s.n < BR_INV.stack)); }
// Takes one item out of slot i (the slot empties at 0); returns the item or null.
function brInvTake(inv, i) {
  const s = inv[i]; if (!s || s.n <= 0) return null;
  const it = s.k === 'h' ? { k: 'h', h: s.h } : { k: 'a' };
  if (--s.n <= 0) inv[i] = null;
  return it;
}
// Everything in a backpack as floor items (what drops when the hero falls).
function brInvLoot(inv) {
  const out = [];
  for (const s of inv || []) if (s) for (let n = Math.min(BR_INV.stack, s.n | 0); n > 0; n--) out.push(s.k === 'h' && BR_HEALS[s.h] ? { k: 'h', h: s.h } : { k: 'a' });
  return out;
}
// ---------- upgrade XP ----------
// "XP de melhoria" comes out of chests (more from a Volvo crate). It pays for two upgrades: the weapon in hand goes
// up one rarity (cost by the rarity it leaves), or the blessing in the upgrade slot goes up a level.
const BR_XP = { icon: '✨', name: 'XP de melhoria', chest: 15, supply: 30, weapon: [20, 30, 40, 50], boon: 25, boonMaxLvl: 3, max: 200 };
function brXpWeaponCost(rarity) { return rarity >= BR_RARITY.length - 1 ? null : BR_XP.weapon[Math.max(0, rarity | 0)]; }
// Cost of the next level of the blessing in the slot (null when it is at its ceiling: the blessing's own max or BR_XP.boonMaxLvl).
function brXpBoonCost(lvl, max) { return lvl >= Math.min(BR_XP.boonMaxLvl, max || BR_XP.boonMaxLvl) ? null : BR_XP.boon; }
// Empty-handed punch (heroes and bots): short reach and very little damage, so a rival with any weapon still wins the duel.
// `dmg` is the base before the PvP table (BR_PVP_MULT.nada), so a punch lands for about 3 on another hero.
const BR_PUNCH = { range: 1.8, arc: 1.9, dmg: 10, knock: 2, cd: 0.32 };
// Chests (Baú Viking) and the Volvo supply crates are opened by hand (E / A / ✋) instead of being hit:
// stand within `reach` of the lid, press, and the lid pops after `open` seconds with the loot around it.
const BR_CHEST = { reach: 1.7, open: 0.55, icon: { bau: '🧰', carga: '📦' }, name: { bau: 'Baú Viking', carga: 'Carga da Volvo' } };
function brChestInReach(dist, radius, reach = BR_CHEST.reach) { return dist - radius <= reach; }
const BR_LOOT_TABLES = {
  floor: { rarity: [50, 32, 14, 4, 0], items: [{ w: 48, v: 'w' }, { w: 24, v: 'pinhao' }, { w: 6, v: 'pastel' }, { w: 14, v: 'a' }, { w: 8, v: 'v' }, { w: 10, v: 'd' }] },
  chest: { rarity: [8, 34, 36, 18, 4] },
  supply: { rarity: [0, 0, 0, 55, 45] },
  drop: { rarity: [100, 0, 0, 0, 0] },
};
function brRollRarity(weights, rng) {
  let s = 0; for (const w of weights) s += w;
  let r = rng() * s;
  for (let i = 0; i < weights.length; i++) { r -= weights[i]; if (r < 0) return i; }
  return weights.length - 1;
}
function brPickWeighted(list, rng) {
  let s = 0; for (const it of list) s += it.w;
  let r = rng() * s;
  for (const it of list) { r -= it.w; if (r < 0) return it.v; }
  return list[list.length - 1].v;
}
const brPickOne = (arr, rng) => arr[Math.floor(rng() * arr.length) % arr.length];
// Items: { k: 'w', w: weapon, r: rarity } · { k: 'h', h: 'pinhao'|'pastel' } · { k: 'a' } armour · { k: 'b', b: boonId, r: rarity } · { k: 'v' } spyglass (+vision) · { k: 'd' } running shoes (+1 dash) · { k: 'x', n } upgrade XP
function brRollLoot(kind, rng, boonIds = []) {
  const t = BR_LOOT_TABLES[kind] || BR_LOOT_TABLES.floor;
  const weapon = () => ({ k: 'w', w: brPickOne(BR_WEAPONS, rng), r: brRollRarity(t.rarity, rng) });
  if (kind === 'floor') {
    const v = brPickWeighted(t.items, rng);
    return [v === 'w' ? weapon() : v === 'a' ? { k: 'a' } : v === 'v' ? { k: 'v' } : v === 'd' ? { k: 'd' } : { k: 'h', h: v }];
  }
  if (kind === 'chest') {
    const out = [weapon(), rng() < 0.55 ? { k: 'a' } : { k: 'h', h: rng() < 0.4 ? 'pastel' : 'pinhao' }, { k: 'x', n: BR_XP.chest }];
    if (boonIds.length && rng() < 0.45) out.push({ k: 'b', b: brPickOne(boonIds, rng), r: brRollRarity([60, 30, 10], rng) });
    else out.push(rng() < 0.5 ? { k: 'v' } : { k: 'h', h: 'pinhao' });
    if (rng() < 0.5) out.push({ k: 'd' });
    return out;
  }
  if (kind === 'supply') {
    const out = [weapon(), { k: 'a' }, { k: 'a' }, { k: 'h', h: 'pastel' }, { k: 'v' }, { k: 'd' }, { k: 'x', n: BR_XP.supply }];
    if (boonIds.length) out.push({ k: 'b', b: brPickOne(boonIds, rng), r: 2 });
    return out;
  }
  return [weapon()];
}

// ---------- damage between players ----------
// Weapons were tuned against crowds of weak enemies; against another hero they are scaled so a duel lasts a few seconds.
const BR_PVP_MULT = { nada: 0.3, bola: 0.62, pet: 0.3, controle: 0.6, luvas: 0.3, lata: 0.55, vara: 0.4, raquete: 0.6, frango: 0.95, flor: 0.6, placa: 0.55, whisky: 0.5, cast: 0.55, power: 0.6, dash: 0.6 };
function brPvpDamage(base, weapon, source, rarity = 0) {
  const k = source === 'cast' ? BR_PVP_MULT.cast : source === 'dash' ? BR_PVP_MULT.dash : source === 'power' ? BR_PVP_MULT.power : BR_PVP_MULT[weapon] ?? 0.6;
  const r = source === 'attack' || source === 'special' ? (BR_RARITY[rarity] || BR_RARITY[0]).mult : 1;
  return Math.max(1, Math.round(base * k * r));
}
// The coat soaks the hit first; whatever is left comes off the health.
function brAbsorb(armor, dmg) {
  const soaked = Math.min(armor, dmg);
  return { armor: armor - soaked, hp: dmg - soaked, soaked };
}
// Crowd control from other players is short and cannot be chained: after a stun the hero shrugs off the next ones.
const BR_STUN_MAX = 1.1, BR_STUN_IMMUNE = 2.2, BR_SLOW_MAX = 0.5, BR_DOT_MAX = 8, BR_PULL_MAX = 6, BR_KNOCK_MAX = 14;
function brStunFor(requested, now, immuneUntil) {
  if (now < immuneUntil || requested <= 0) return 0;
  return Math.min(BR_STUN_MAX, requested);
}

// ---------- room & bots ----------
const BR_BOT_OPTIONS = ['fill', 12, 6, 0];
function brBotCount(humans, option) {
  const free = Math.max(0, BR_MAX_PLAYERS - humans);
  return option === 'fill' ? free : Math.min(free, Math.max(0, +option || 0));
}
// "Piá" and "guria" are how Curitiba says kid.
const BR_BOT_NAMES = ['Piá Toninho', 'Guria Bia', 'Piá Kaique', 'Guria Duda', 'Piá Juninho', 'Guria Malu', 'Piá Nando', 'Guria Nina', 'Piá Biel', 'Guria Tetê',
  'Piá Caio', 'Guria Lulu', 'Piá Leco', 'Guria Paulinha', 'Piá Dudu', 'Guria Rafa', 'Piá Zé', 'Guria Pipoca', 'Piá Gui', 'Guria Mel'];
function brBotName(n) { return BR_BOT_NAMES[((n % BR_BOT_NAMES.length) + BR_BOT_NAMES.length) % BR_BOT_NAMES.length]; }
// Placement when a hero falls: with 14 standing, the one who falls finishes 14th.
function brPlacement(aliveBefore) { return Math.max(1, aliveBefore); }
function brFeedLine(victim, killer, icon) {
  if (killer === 'zone') return `🥶 ${victim} congelou na frente fria`;
  if (killer === 'left') return `🔌 ${victim} saiu da partida`;
  if (!killer || killer === victim) return `💀 ${victim} caiu sozinho`;
  return `${killer} ${icon || '💥'} ${victim}`;
}
function brTimeText(s) { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
