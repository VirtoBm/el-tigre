// Pure rules for the training-yard hub stations (kept DOM/three.js free so they can be unit tested).
function metaUpgradeStatus(level, max, cost, canicas) {
  if (level >= max) return 'maxed';
  return canicas >= cost ? 'available' : 'poor';
}
function buyMetaUpgrade(meta, upgrade) {
  const level = meta.up[upgrade.id] || 0, cost = upgrade.cost(level);
  const status = metaUpgradeStatus(level, upgrade.max, cost, meta.canicas);
  if (status !== 'available') return { status, level, cost };
  meta.canicas -= cost;
  meta.up[upgrade.id] = level + 1;
  return { status: 'bought', level: level + 1, cost };
}
// Skins are paid either in marbles (🔮 canicas, from the campaign) or in Tigritos (🐯, the battle royale coin:
// `skin.tigritos` is the price). The new looks cost Tigritos; the original four keep their marble price.
const CURRENCY = { canicas: { icon: '🔮', name: 'bolinhas de gude' }, tigritos: { icon: '🐯', name: 'Tigritos' } };
function skinPrice(skin) { return skin.tigritos ? { cur: 'tigritos', cost: skin.tigritos } : { cur: 'canicas', cost: skin.cost }; }
function skinPriceText(skin) { const { cur, cost } = skinPrice(skin); return `${CURRENCY[cur].icon} ${cost}`; }
function skinMissing(meta, skin) { const { cur, cost } = skinPrice(skin); return Math.max(0, cost - (meta[cur] || 0)); }
function skinMissingText(meta, skin) { return `${CURRENCY[skinPrice(skin).cur].icon} ${skinMissing(meta, skin)}`; }
function canAffordSkin(meta, skin) { return skinMissing(meta, skin) === 0; }
// Test mode (⚙️ "Todas as fantasias"): every look counts as unlocked without being bought or written to the save,
// so turning it off puts the wardrobe back the way it was.
function skinUnlocked(meta, skinId, all = false) { return !!(all || meta.unlockedSkins?.[skinId]); }
function paySkin(meta, skin) { const { cur, cost } = skinPrice(skin); meta[cur] = (meta[cur] || 0) - cost; meta.unlockedSkins ||= {}; meta.unlockedSkins[skin.id] = true; }
function skinStationAction(meta, hero, skin, all = false) {
  if (!skin) return 'none';
  if (skinUnlocked(meta, skin.id, all)) return meta.equippedSkins?.[hero] === skin.id ? 'unequip' : 'equip';
  return canAffordSkin(meta, skin) ? 'buy' : 'poor';
}
function applySkinStation(meta, hero, skin, all = false) {
  const action = skinStationAction(meta, hero, skin, all);
  if (action === 'buy') {
    paySkin(meta, skin);
    meta.equippedSkins[hero] = skin.id;
  } else if (action === 'equip') meta.equippedSkins[hero] = skin.id;
  else if (action === 'unequip') meta.equippedSkins[hero] = 'base';
  return action;
}
// Character select popup: what the confirm button does for a hero and the look picked in it.
// skin is null for the hero's normal look, otherwise { id, cost }.
function heroPickAction(meta, hero, skin, all = false) {
  const skinId = skin ? skin.id : 'base';
  if (skin && !skinUnlocked(meta, skin.id, all)) return canAffordSkin(meta, skin) ? 'buy' : 'poor';
  return meta.hero === hero && (meta.equippedSkins?.[hero] || 'base') === skinId ? 'same' : 'choose';
}
function applyHeroPick(meta, hero, skin, all = false) {
  const action = heroPickAction(meta, hero, skin, all);
  if (action === 'poor') return action;
  if (action === 'buy') paySkin(meta, skin);
  meta.hero = hero;
  meta.equippedSkins ||= {};
  meta.equippedSkins[hero] = skin ? skin.id : 'base';
  return action;
}
// Hub radio dial: the game's own tracks, in the order "Trocar de estação" steps through them. Only tracks that
// actually decoded count, so a build without pool.mp3 still cycles between the two that exist.
const RADIO_STATIONS = Object.freeze([
  { key: 'radio', name: 'El Solitario' },
  { key: 'combate', name: 'Mi Nombre Es Jorge' },
  { key: 'pool', name: 'Bum Bum na Água' },
]);
function radioStationName(key) { return (RADIO_STATIONS.find((s) => s.key === key) || RADIO_STATIONS[0]).name; }
function nextRadioStation(current, loaded) {
  const avail = RADIO_STATIONS.filter((s) => loaded.includes(s.key));
  if (!avail.length) return null;
  const i = avail.findIndex((s) => s.key === current);
  return avail[(i + 1) % avail.length];
}
