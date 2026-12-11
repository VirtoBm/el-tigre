import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/00-arsenal-rules.js', import.meta.url), 'utf8');
const rules = vm.runInNewContext(`${source}\n({ WEAPON_RARITY, WEAPON_RARITY_MAX, rarityInfo, rarityMult, rarityUp, rarityRewardAvailable, RARITY_REWARD_WEIGHT, RARITY_SHOP_PRICE })`);
const combatSource = readFileSync(new URL('../src/00-combat-rules.js', import.meta.url), 'utf8');
const combat = vm.runInNewContext(`${combatSource}\n({ HERO_POWER_CHARGE })`);

test('the rarity ladder has five steps that climb in damage, each with its own colour', () => {
  assert.equal(rules.WEAPON_RARITY.length, 5);
  assert.equal(rules.WEAPON_RARITY_MAX, 4);
  const colours = new Set();
  rules.WEAPON_RARITY.forEach((r, i) => {
    assert.equal(r.id, i);
    assert.match(r.color, /^#[0-9a-f]{6}$/i);
    colours.add(r.color);
    if (i) assert.ok(r.mult > rules.WEAPON_RARITY[i - 1].mult, `${r.name} must hit harder than ${rules.WEAPON_RARITY[i - 1].name}`);
  });
  assert.equal(colours.size, 5);
  assert.equal(rules.rarityMult(0), 1, 'a common weapon keeps its tuned damage');
});

test('rarity lookups clamp to the ladder and step up one at a time', () => {
  assert.equal(rules.rarityInfo(-3).name, 'Comum');
  assert.equal(rules.rarityInfo(99).name, 'Lendário');
  assert.equal(rules.rarityInfo(undefined).id, 0);
  assert.equal(rules.rarityUp(0), 1);
  assert.equal(rules.rarityUp(3), 4);
  assert.equal(rules.rarityUp(4), 4, 'legendary is the top');
  assert.equal(rules.rarityRewardAvailable(3), true);
  assert.equal(rules.rarityRewardAvailable(4), false);
  assert.ok(rules.RARITY_REWARD_WEIGHT > 0 && rules.RARITY_SHOP_PRICE > 0);
});

test('the hero power takes about forty seconds without damage to charge', () => {
  assert.equal(combat.HERO_POWER_CHARGE, 40);
});
