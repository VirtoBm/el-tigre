import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/00-combat-rules.js', import.meta.url), 'utf8');
const rules = vm.runInNewContext(`${source}\n({ ricochetVelocity, specialLocksMovement, nearestScreenExit, heroPowerCharges, segmentDistance, pizzaSpiralPoint, PIZZA_SPIRAL })`);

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

test('standing hero powers (VAR and embarrassment) lock movement only while active', () => {
  assert.equal(rules.specialLocksMovement('var', 4.2), true);
  assert.equal(rules.specialLocksMovement('embarrass', 0.1), true);
  assert.equal(rules.specialLocksMovement('var', 0), false);
  for (const kind of ['tiger', 'bees', 'japa-base', 'sedan', 'guitar', 'pizza', 'idol', 'honey', 'skate', 'buoy', '']) {
    assert.equal(rules.specialLocksMovement(kind, 5), false, kind);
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
