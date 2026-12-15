import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/00-hub-rules.js', import.meta.url), 'utf8');
const rules = vm.runInNewContext(`${source}\n({ buyMetaUpgrade, applySkinStation, skinStationAction, heroPickAction, applyHeroPick, skinPrice, skinPriceText, skinMissingText, canAffordSkin })`);
const vitamina = { id: 'forca', max: 2, cost: (level) => 15 + level * 12 };
const idol = { id: 'idol', cost: 120 };

test('upgrade station spends marbles and stops at the max level', () => {
  const meta = { canicas: 50, up: { forca: 0 } };
  assert.equal(rules.buyMetaUpgrade(meta, vitamina).status, 'bought');
  assert.equal(meta.canicas, 35);
  assert.equal(rules.buyMetaUpgrade(meta, vitamina).status, 'bought');
  assert.deepEqual({ canicas: meta.canicas, level: meta.up.forca }, { canicas: 8, level: 2 });
  assert.equal(rules.buyMetaUpgrade(meta, vitamina).status, 'maxed');
  assert.equal(meta.canicas, 8);
});

test('upgrade station refuses purchases the player cannot afford', () => {
  const meta = { canicas: 14, up: { forca: 0 } };
  assert.equal(rules.buyMetaUpgrade(meta, vitamina).status, 'poor');
  assert.deepEqual({ canicas: meta.canicas, level: meta.up.forca }, { canicas: 14, level: 0 });
});

test('wardrobe buys and equips a locked skin, then toggles it', () => {
  const meta = { canicas: 130, unlockedSkins: {}, equippedSkins: {} };
  assert.equal(rules.applySkinStation(meta, 'jorgito', idol), 'buy');
  assert.deepEqual({ canicas: meta.canicas, unlocked: meta.unlockedSkins.idol, equipped: meta.equippedSkins.jorgito }, { canicas: 10, unlocked: true, equipped: 'idol' });
  assert.equal(rules.applySkinStation(meta, 'jorgito', idol), 'unequip');
  assert.equal(meta.equippedSkins.jorgito, 'base');
  assert.equal(rules.applySkinStation(meta, 'jorgito', idol), 'equip');
  assert.equal(meta.canicas, 10);
});

test('wardrobe keeps locked skins locked without enough marbles', () => {
  const meta = { canicas: 119, unlockedSkins: {}, equippedSkins: {} };
  assert.equal(rules.applySkinStation(meta, 'jorgito', idol), 'poor');
  assert.equal(meta.unlockedSkins.idol, undefined);
  assert.equal(rules.skinStationAction(meta, 'vitao', undefined), 'none');
});
test('character select popup picks the hero with the chosen look, buying it when needed', () => {
  const meta = { canicas: 130, hero: 'jorgito', unlockedSkins: {}, equippedSkins: {} };
  assert.equal(rules.heroPickAction(meta, 'jorgito', null), 'same');
  assert.equal(rules.heroPickAction(meta, 'japa', null), 'choose');
  assert.equal(rules.applyHeroPick(meta, 'jorgito', idol), 'buy');
  assert.deepEqual({ canicas: meta.canicas, hero: meta.hero, skin: meta.equippedSkins.jorgito, owned: meta.unlockedSkins.idol }, { canicas: 10, hero: 'jorgito', skin: 'idol', owned: true });
  assert.equal(rules.heroPickAction(meta, 'jorgito', idol), 'same');
  // back to the normal look: no cost
  assert.equal(rules.applyHeroPick(meta, 'jorgito', null), 'choose');
  assert.equal(meta.equippedSkins.jorgito, 'base');
  // another hero keeps its own look; a locked look without marbles changes nothing
  assert.equal(rules.applyHeroPick(meta, 'japa', { id: 'piscina', cost: 100 }), 'poor');
  assert.deepEqual({ canicas: meta.canicas, hero: meta.hero }, { canicas: 10, hero: 'jorgito' });
  assert.equal(rules.applyHeroPick(meta, 'japa', null), 'choose');
  assert.deepEqual({ hero: meta.hero, japa: meta.equippedSkins.japa, jorgito: meta.equippedSkins.jorgito }, { hero: 'japa', japa: 'base', jorgito: 'base' });
});

test('new looks are paid in Tigritos while the original ones keep their marble price', () => {
  const surfista = { id: 'surfista', tigritos: 30 };
  assert.equal(`${rules.skinPrice(surfista).cur}:${rules.skinPrice(surfista).cost}`, 'tigritos:30');
  assert.equal(`${rules.skinPrice(idol).cur}:${rules.skinPrice(idol).cost}`, 'canicas:120');
  assert.equal(rules.skinPriceText(surfista), '🐯 30');
  const meta = { canicas: 500, tigritos: 20, hero: 'vitao', unlockedSkins: {}, equippedSkins: {} };
  // plenty of marbles does not buy a Tigritos look
  assert.equal(rules.canAffordSkin(meta, surfista), false);
  assert.equal(rules.skinMissingText(meta, surfista), '🐯 10');
  assert.equal(rules.applySkinStation(meta, 'vitao', surfista), 'poor');
  assert.equal(rules.applyHeroPick(meta, 'vitao', surfista), 'poor');
  meta.tigritos = 30; // one battle royale win
  assert.equal(rules.applyHeroPick(meta, 'vitao', surfista), 'buy');
  assert.deepEqual({ tigritos: meta.tigritos, canicas: meta.canicas, worn: meta.equippedSkins.vitao, owned: meta.unlockedSkins.surfista }, { tigritos: 0, canicas: 500, worn: 'surfista', owned: true });
  assert.equal(rules.applySkinStation(meta, 'vitao', surfista), 'unequip');
  // a save from before Tigritos existed has no counter at all
  const old = { canicas: 50, unlockedSkins: {}, equippedSkins: {} };
  assert.equal(rules.skinStationAction(old, 'vitao', surfista), 'poor');
  assert.equal(rules.skinMissingText(old, surfista), '🐯 30');
});
