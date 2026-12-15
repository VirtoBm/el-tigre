import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/00-br-rules.js', import.meta.url), 'utf8');
const br = vm.runInNewContext(`${source}\n({ BR_MAX_PLAYERS, BR_MAP, brPx, brRng, BR_ZONE_T0, BR_ZONE_PHASES, BR_ZONE_START_R, brZoneCircles, brZoneAt, brOutside,
  BR_RARITY, brRollLoot, brRollRarity, BR_VISION, BR_VISION_STEPS, brVisionRadius, BR_DASH, brSpawnSpots, BR_SPAWN_MARGIN, brPvpDamage, brAbsorb, brStunFor, BR_STUN_MAX, brBotCount, brBotName, brPlacement, brFeedLine, brTimeText, BR_WIN_TIGRITOS, brTigritosFor, BR_PUNCH })`);
const netSource = readFileSync(new URL('../src/00-net-rules.js', import.meta.url), 'utf8');
const net = vm.runInNewContext(`${netSource}\n({ joinRoster, applyPick, rosterValid })`);

test('the satellite picture maps onto the world with the map centred on the origin', () => {
  const c = br.brPx(br.BR_MAP.cx, br.BR_MAP.cz);
  assert.equal(c.x, 0); assert.equal(c.z, 0);
  const corner = br.brPx(869, 750);
  assert.ok(Math.abs(corner.x - br.BR_MAP.W) < 0.5 && Math.abs(corner.z - br.BR_MAP.D) < 0.5);
});

test('every zone circle sits inside the previous one and the same seed gives the same zone', () => {
  for (let seed = 1; seed < 400; seed += 7) {
    const cs = br.brZoneCircles(seed);
    assert.equal(cs.length, br.BR_ZONE_PHASES.length + 1);
    for (let i = 1; i < cs.length; i++) {
      const a = cs[i - 1], b = cs[i];
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) + b.r <= a.r + 1e-6, `seed ${seed} circle ${i} escapes its parent`);
      assert.ok(Math.abs(b.x) <= br.BR_MAP.W && Math.abs(b.z) <= br.BR_MAP.D);
    }
    assert.deepEqual(br.brZoneCircles(seed), cs);
  }
});

test('the zone waits, shrinks smoothly and ends closed', () => {
  const cs = br.brZoneCircles(42), T0 = br.BR_ZONE_T0, ph = br.BR_ZONE_PHASES[0];
  assert.equal(br.brZoneAt(cs, 1).state, 'drop');
  const wait = br.brZoneAt(cs, T0 + 1);
  assert.equal(wait.state, 'wait'); assert.equal(wait.r, br.BR_ZONE_START_R);
  const mid = br.brZoneAt(cs, T0 + ph.wait + ph.shrink / 2);
  assert.equal(mid.state, 'shrink'); assert.ok(mid.r < cs[0].r && mid.r > cs[1].r);
  const end = br.brZoneAt(cs, 9999);
  assert.equal(end.state, 'done'); assert.equal(end.r, 0);
  // continuous across the shrink → wait boundary
  const a = br.brZoneAt(cs, T0 + ph.wait + ph.shrink - 0.001), b = br.brZoneAt(cs, T0 + ph.wait + ph.shrink + 0.001);
  assert.ok(Math.abs(a.r - b.r) < 0.1);
  assert.equal(br.brOutside(end, cs.at(-1).x + 1, cs.at(-1).z), true);
});

test('loot rolls give valid items and chests always hold a weapon', () => {
  const rng = br.brRng(7);
  for (let i = 0; i < 200; i++) {
    const floor = br.brRollLoot('floor', rng, ['tinto']);
    assert.equal(floor.length, 1);
    assert.ok(['w', 'h', 'a', 'v', 'd'].includes(floor[0].k));
    const chest = br.brRollLoot('chest', rng, ['tinto', 'pique']);
    assert.equal(chest[0].k, 'w');
    assert.ok(chest[0].r >= 0 && chest[0].r < br.BR_RARITY.length);
    const supply = br.brRollLoot('supply', rng, ['tinto']);
    assert.ok(supply[0].r >= 3, 'supply drops are epic or legendary');
  }
});

test('the fog limits vision and every spyglass widens it up to the ceiling', () => {
  assert.equal(br.brVisionRadius(0), br.BR_VISION.base);
  assert.equal(br.brVisionRadius(1), br.BR_VISION.base + br.BR_VISION.step);
  assert.equal(br.brVisionRadius(br.BR_VISION_STEPS), br.BR_VISION.max);
  assert.equal(br.brVisionRadius(br.BR_VISION_STEPS + 5), br.BR_VISION.max);
  assert.equal(br.brVisionRadius(-2), br.BR_VISION.base);
  assert.ok(br.BR_VISION_STEPS >= 2, 'at least two spyglasses are worth picking up');
  // spyglasses do show up on the floor, in chests and in every supply crate
  const rng = br.brRng(11);
  let floor = 0, chest = 0;
  for (let i = 0; i < 400; i++) {
    if (br.brRollLoot('floor', rng)[0].k === 'v') floor++;
    if (br.brRollLoot('chest', rng, ['tinto']).some((it) => it.k === 'v')) chest++;
  }
  assert.ok(floor > 10 && floor < 80, `floor spyglasses: ${floor}`);
  assert.ok(chest > 40, `chest spyglasses: ${chest}`);
  assert.ok(br.brRollLoot('supply', rng, ['tinto']).some((it) => it.k === 'v'));
});

test('player-vs-player damage scales by weapon and rarity, and coats soak hits first', () => {
  assert.ok(br.brPvpDamage(15, 'luvas', 'attack', 0) < 15);
  assert.ok(br.brPvpDamage(15, 'luvas', 'attack', 4) > br.brPvpDamage(15, 'luvas', 'attack', 0));
  assert.equal(br.brPvpDamage(0.2, 'pet', 'attack', 0), 1);
  // the bare-handed punch hurts, but less than the weakest glove jab and far less than a legendary one
  const punch = br.brPvpDamage(br.BR_PUNCH.dmg, 'nada', 'attack', 0);
  assert.ok(punch >= 2 && punch <= 4, `punch: ${punch}`);
  assert.ok(punch < br.brPvpDamage(15, 'luvas', 'attack', 0));
  assert.ok(br.BR_PUNCH.range < 2.5);
  assert.deepEqual({ ...br.brAbsorb(25, 10) }, { armor: 15, hp: 0, soaked: 10 });
  assert.deepEqual({ ...br.brAbsorb(5, 12) }, { armor: 0, hp: 7, soaked: 5 });
});

test('stuns from other players are capped and cannot be chained', () => {
  assert.equal(br.brStunFor(5, 10, 0), br.BR_STUN_MAX);
  assert.equal(br.brStunFor(0.5, 10, 0), 0.5);
  assert.equal(br.brStunFor(1, 10, 11), 0);
});

test('bots fill the room up to 20 and placements count the players still standing', () => {
  assert.equal(br.brBotCount(3, 'fill'), 17);
  assert.equal(br.brBotCount(3, 6), 6);
  assert.equal(br.brBotCount(18, 6), 2);
  assert.equal(br.brBotCount(20, 'fill'), 0);
  assert.equal(br.brBotCount(4, 0), 0);
  assert.equal(br.brPlacement(14), 14);
  assert.ok(br.brBotName(3) && br.brBotName(3) === br.brBotName(23));
  assert.match(br.brFeedLine('Beto', 'zone'), /frente fria/);
  assert.equal(br.brFeedLine('Beto', 'Ana', '🥊'), 'Ana 🥊 Beto');
  assert.match(br.brFeedLine('Beto', 'left'), /saiu da partida/);
  assert.match(br.brFeedLine('Beto', null), /caiu sozinho/);
  assert.equal(br.brTimeText(65.2), '1:06');
});

test('battle royale rooms allow repeated picks up to 20 players', () => {
  const roster = [];
  for (let i = 0; i < 20; i++) assert.equal(net.joinRoster(roster, { id: 'p' + i, name: 'P' + i, hero: 'japa', weapon: 'lata' }, br.BR_MAX_PLAYERS, false).ok, true);
  assert.ok(roster.every((p) => p.hero === 'japa' && p.weapon === 'lata'));
  assert.equal(net.joinRoster(roster, { id: 'x', name: 'X' }, br.BR_MAX_PLAYERS, false).reason, 'full');
  assert.equal(net.applyPick(roster, 'p1', { hero: 'japa' }, false).ok, true);
  assert.equal(net.rosterValid(roster), false, 'the co-op campaign still needs unique picks');
});

test('running shoes (dashes) show up on the floor, in chests and in every supply crate', () => {
  assert.ok(br.BR_DASH.max >= 2);
  const rng = br.brRng(23);
  let floor = 0, chest = 0;
  for (let i = 0; i < 400; i++) {
    if (br.brRollLoot('floor', rng)[0].k === 'd') floor++;
    if (br.brRollLoot('chest', rng, ['tinto']).some((it) => it.k === 'd')) chest++;
  }
  assert.ok(floor > 15 && floor < 90, `floor shoes: ${floor}`);
  assert.ok(chest > 140 && chest < 260, `chest shoes: ${chest}`);
  assert.ok(br.brRollLoot('supply', rng, ['tinto']).some((it) => it.k === 'd'));
});

test('landing spots are seeded, inside the map and spread out from each other', () => {
  const spots = br.brSpawnSpots(99, br.BR_MAX_PLAYERS);
  assert.equal(spots.length, br.BR_MAX_PLAYERS);
  assert.deepEqual(br.brSpawnSpots(99, br.BR_MAX_PLAYERS), spots, 'same seed, same spots on every machine');
  assert.notDeepEqual(br.brSpawnSpots(100, br.BR_MAX_PLAYERS), spots);
  let minD = Infinity;
  spots.forEach((a, i) => {
    assert.ok(Math.abs(a.x) <= br.BR_MAP.W - br.BR_SPAWN_MARGIN && Math.abs(a.z) <= br.BR_MAP.D - br.BR_SPAWN_MARGIN);
    spots.forEach((b, j) => { if (j > i) minD = Math.min(minD, Math.hypot(a.x - b.x, a.z - b.z)); });
  });
  assert.ok(minD > 18, `closest pair of 20 fighters: ${minD.toFixed(1)} units`);
  // the four quarters of the map all get someone
  const quads = new Set(spots.map((s) => `${s.x < 0}${s.z < 0}`));
  assert.equal(quads.size, 4);
});

test('chests open by hand within arm\'s reach of the lid', () => {
  const { BR_CHEST, brChestInReach } = vm.runInNewContext(`${source}\n({ BR_CHEST, brChestInReach })`);
  assert.ok(BR_CHEST.open > 0 && BR_CHEST.reach > 0);
  assert.ok(brChestInReach(0.65 + BR_CHEST.reach - 0.01, 0.65));
  assert.ok(!brChestInReach(0.65 + BR_CHEST.reach + 0.5, 0.65));
  assert.ok(BR_CHEST.name.bau && BR_CHEST.icon.carga);
});

test('only the winner of a battle royale earns Tigritos, 30 per win', () => {
  assert.equal(br.BR_WIN_TIGRITOS, 30);
  assert.equal(br.brTigritosFor(true), 30);
  assert.equal(br.brTigritosFor(false), 0);
});
