import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/00-combat-rules.js', import.meta.url), 'utf8');
const rules = vm.runInNewContext(`${source}\n({ ricochetVelocity, specialLocksMovement, nearestScreenExit, heroPowerCharges, HERO_POWER_CHARGE, heroPowerChargeTime, segmentDistance, pizzaSpiralPoint, PIZZA_SPIRAL, layersMeet, layerRenderOffset, stepAir, POOL_DEPTH, circuitBoardPoint, CIRCUIT_PATH, shellDirections, beamHits, heroPowerImmune, TIA_BOT, tiaPickTarget, tiaAction, tiaSwingHits })`);

test('tennis ball consumes exactly three incoming wall contacts', () => {
  let vx = 10, vz = 0, remaining = 3;
  for (let contact = 0; contact < 3; contact++) {
    const hit = rules.ricochetVelocity(vx, vz, -Math.sign(vx), 0, remaining);
    assert.equal(hit.type, 'bounce');
    vx = hit.vx;
    vz = hit.vz;
    remaining = hit.remaining;
  }
  assert.equal(remaining, 0);
  assert.equal(rules.ricochetVelocity(vx, vz, -Math.sign(vx), 0, remaining).type, 'exhausted');
});

test('repeated overlap after a rebound does not spend another ricochet', () => {
  const hit = rules.ricochetVelocity(-10, 0, -1, 0, 2);
  assert.equal(hit.type, 'ignore');
  assert.equal(hit.remaining, 2);
});

test('standing hero powers (VAR, embarrassment, sun ray, guitar) lock movement only while active', () => {
  assert.equal(rules.specialLocksMovement('var', 4.2), true);
  assert.equal(rules.specialLocksMovement('embarrass', 0.1), true);
  assert.equal(rules.specialLocksMovement('var', 0), false);
  assert.equal(rules.specialLocksMovement('sunray', 3), true);
  assert.equal(rules.specialLocksMovement('guitar', 2.5), true);
  assert.equal(rules.specialLocksMovement('guitar', 0), false);
  for (const kind of ['tiger', 'bees', 'japa-base', 'sedan', 'pizza', 'idol', 'honey', 'skate', 'buoy', 'shells', 'bsod', '']) {
    assert.equal(rules.specialLocksMovement(kind, 5), false, kind);
  }
});

test("Matheusinho's sedan makes him immune only while the power lasts", () => {
  assert.equal(rules.heroPowerImmune('sedan', 5), true);
  assert.equal(rules.heroPowerImmune('sedan', 0.01), true);
  assert.equal(rules.heroPowerImmune('sedan', 0), false);
  for (const kind of ['tiger', 'bees', 'japa-base', 'var', 'guitar', 'pizza', 'skate', 'shells', 'bsod', 'sunray', '']) {
    assert.equal(rules.heroPowerImmune(kind, 5), false, kind);
  }
});

test('expelled enemies leave through the closest screen edge', () => {
  assert.deepEqual({ ...rules.nearestScreenExit(40, 500, 1600, 900) }, { x: -1, z: 0 });
  assert.deepEqual({ ...rules.nearestScreenExit(1500, 420, 1600, 900) }, { x: 1, z: 0 });
  assert.deepEqual({ ...rules.nearestScreenExit(800, 30, 1600, 900) }, { x: 0, z: -1 });
  assert.deepEqual({ ...rules.nearestScreenExit(760, 880, 1600, 900) }, { x: 0, z: 1 });
});
test('hero power charges only during an active fight', () => {
  const fight = { state: 'play', begun: true, cleared: false, hostiles: 3, pending: 0 };
  assert.equal(rules.heroPowerCharges(fight), true);
  assert.equal(rules.heroPowerCharges({ ...fight, hostiles: 0, pending: 2 }), true, 'next wave spawning');
  assert.equal(rules.heroPowerCharges({ ...fight, state: 'hub' }), false, 'training yard');
  assert.equal(rules.heroPowerCharges({ ...fight, state: 'modal' }), false, 'boon menu');
  assert.equal(rules.heroPowerCharges({ ...fight, begun: false }), false, 'room intro');
  assert.equal(rules.heroPowerCharges({ ...fight, cleared: true }), false, 'cleared room / shop / fountain');
  assert.equal(rules.heroPowerCharges({ ...fight, hostiles: 0, pending: 0 }), false, 'nobody left');
});

test('fishing-rod whip measures distance to the line, clamped at both ends', () => {
  assert.equal(rules.segmentDistance(2, 1, 0, 0, 5, 0), 1);
  assert.equal(rules.segmentDistance(-3, 4, 0, 0, 5, 0), 5);
  assert.equal(rules.segmentDistance(8, 0, 0, 0, 5, 0), 3);
  assert.equal(rules.segmentDistance(1, 1, 2, 2, 2, 2), Math.SQRT2);
});

test('pizza dough spirals outward and keeps growing until it leaves the screen', () => {
  let last = rules.pizzaSpiralPoint(0);
  assert.ok(last.r > 1 && last.r < 2);
  for (let u = 0.1; u <= 4; u += 0.1) {
    const point = rules.pizzaSpiralPoint(u);
    assert.ok(point.r > last.r, 'radius always grows');
    assert.ok(point.size >= last.size, 'dough never shrinks');
    last = point;
  }
  assert.ok(rules.pizzaSpiralPoint(3.5).r > 30, 'clears any screen corner within the power window');
  assert.ok(rules.pizzaSpiralPoint(3.5).angle / (2 * Math.PI) > 4, 'several turns around Ber');
  assert.equal(rules.PIZZA_SPIRAL.damage, 50);
});

test('pool layers only meet each other (or the DJ Polvo, who reaches both)', () => {
  assert.equal(rules.layersMeet('surface', 'surface'), true);
  assert.equal(rules.layersMeet('deep', 'deep'), true);
  assert.equal(rules.layersMeet('surface', 'deep'), false);
  assert.equal(rules.layersMeet('both', 'deep'), true);
  assert.equal(rules.layersMeet('surface', 'both'), true);
  assert.equal(rules.layersMeet(null, null), true, 'dry rooms have no layers');
});

test('the world slides so the player layer is always drawn at height zero', () => {
  const d = rules.POOL_DEPTH;
  assert.equal(rules.layerRenderOffset(0, 'surface'), 0);
  assert.equal(rules.layerRenderOffset(0, 'deep'), -d, 'floor is below while swimming at the surface');
  assert.equal(rules.layerRenderOffset(1, 'deep'), 0);
  assert.equal(rules.layerRenderOffset(1, 'surface'), d, 'surface is above while on the floor');
  assert.equal(rules.layerRenderOffset(0.5, 'deep'), -d / 2, 'mid-dive');
  assert.equal(rules.layerRenderOffset(0.7, null), 0, 'dry rooms never shift');
});

test('air drains on the floor, refills at the surface and stays within 0..1', () => {
  let air = 1;
  for (let t = 0; t < 4.5; t += 0.1) air = rules.stepAir(air, true, 0.1);
  assert.ok(air > 0.45 && air < 0.55, 'half the air after 4.5s');
  for (let t = 0; t < 6; t += 0.1) air = rules.stepAir(air, true, 0.1);
  assert.equal(air, 0);
  for (let t = 0; t < 1.5; t += 0.1) air = rules.stepAir(air, false, 0.1);
  assert.equal(air, 1);
});

test('circuit board flies out on one side, back on the other and ends where it started', () => {
  const start = rules.circuitBoardPoint(0), end = rules.circuitBoardPoint(1), apex = rules.circuitBoardPoint(0.5);
  assert.ok(Math.abs(start.f) < 1e-9 && Math.abs(start.s) < 1e-9);
  assert.ok(Math.abs(end.f) < 1e-9 && Math.abs(end.s) < 1e-9);
  assert.ok(Math.abs(apex.f - rules.CIRCUIT_PATH.len) < 1e-9);
  assert.ok(Math.abs(apex.s) < 1e-9);
  // outbound on the right, inbound on the left; the mirrored throw swaps them
  assert.ok(rules.circuitBoardPoint(0.25).s > 2 && rules.circuitBoardPoint(0.75).s < -2);
  assert.ok(rules.circuitBoardPoint(0.25, -1).s < -2 && rules.circuitBoardPoint(0.75, -1).s > 2);
  // clamped outside the flight
  assert.deepEqual({ ...rules.circuitBoardPoint(1.4) }, { ...rules.circuitBoardPoint(1) });
});

test('green shells leave in five evenly spread directions, the first where Luigi faces', () => {
  const dirs = rules.shellDirections(0.3);
  assert.equal(dirs.length, 5);
  assert.ok(Math.abs(dirs[0].angle - 0.3) < 1e-12);
  for (let i = 0; i < 5; i++) {
    const a = dirs[i], b = dirs[(i + 1) % 5];
    assert.ok(Math.abs(Math.hypot(a.x, a.z) - 1) < 1e-12);
    assert.ok(Math.abs(Math.acos(a.x * b.x + a.z * b.z) - 2 * Math.PI / 5) < 1e-9);
  }
});

test('sun ray beam reaches along its direction only, with the target radius as slack', () => {
  // beam pointing +x (angle pi/2), 10 long, 0.5 wide
  assert.equal(rules.beamHits(0, 0, Math.PI / 2, 10, 0.5, 6, 0.9, 0.5), true);
  assert.equal(rules.beamHits(0, 0, Math.PI / 2, 10, 0.5, 6, 1.2, 0.5), false);
  assert.equal(rules.beamHits(0, 0, Math.PI / 2, 10, 0.5, -3, 0, 0.5), false);
  assert.equal(rules.beamHits(0, 0, Math.PI / 2, 10, 0.5, 10.8, 0, 0.4), true);
  assert.equal(rules.beamHits(0, 0, Math.PI / 2, 10, 0.5, 11.5, 0, 0.4), false);
});

test('the hero power charges in 20 s in the story mode and 40 s in the battle royale', () => {
  assert.equal(rules.HERO_POWER_CHARGE.story, 20);
  assert.equal(rules.HERO_POWER_CHARGE.br, 40);
  assert.equal(rules.heroPowerChargeTime(false), 20);
  assert.equal(rules.heroPowerChargeTime(true), 40);
});

test('the Tia fights the closest enemy that is still near the player', () => {
  const R = rules.TIA_BOT;
  const list = [
    { x: 3, z: 0, r: 0.6 },   // close to the Tia and to the player
    { x: 1, z: 0, r: 0.6 },   // closest to the Tia
    { x: 30, z: 0, r: 0.6 },  // too far from everyone
  ];
  assert.equal(rules.tiaPickTarget(0, 0, 0, 0, list), 1);
  // an enemy next to the Tia but far from the player is left alone: she never leaves the hero behind
  assert.equal(rules.tiaPickTarget(20, 0, 0, 0, [{ x: 21, z: 0, r: 0.6 }]), -1);
  assert.equal(rules.tiaPickTarget(0, 0, 0, 0, [{ x: R.leash + 2, z: 0, r: 0.6 }]), -1);
  assert.equal(rules.tiaPickTarget(0, 0, 0, 0, []), -1);
});

test('the Tia walks up, swings once her cooldown is over, then waits', () => {
  const R = rules.TIA_BOT;
  assert.equal(rules.tiaAction(6, 0.6, 0), 'chase');
  assert.equal(rules.tiaAction(R.reach + 0.6 - 0.1, 0.6, 0), 'swing');
  assert.equal(rules.tiaAction(1, 0.6, 0.3), 'wait');
  assert.ok(R.dmg > 0 && R.bossDmg > 0 && R.cd > R.swing);
});

test('the chancla hits enemies in front of her and misses the ones behind', () => {
  assert.equal(rules.tiaSwingHits(0, 0, 1.2, 0.6), true);       // straight ahead (facing +z)
  assert.equal(rules.tiaSwingHits(0, 0, -1.5, 0.6), false);     // behind her
  assert.equal(rules.tiaSwingHits(0, 0, 6, 0.6), false);        // ahead but out of reach
  assert.equal(rules.tiaSwingHits(Math.PI / 2, 1.2, 0, 0.6), true); // facing +x, enemy on +x
  assert.equal(rules.tiaSwingHits(0, 0.2, 0.1, 0.6), true);     // overlapping her body: always hit
});
