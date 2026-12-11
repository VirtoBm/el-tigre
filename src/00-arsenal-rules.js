// Pure weapon rules shared by every mode (no DOM / three.js) so they can be unit tested.
// Loaded before the other rule files: the battle royale aliases BR_RARITY to this table.

// Weapons come in five rarities. The colour shows on the weapon in the hero's hand (aura), on the HUD slot,
// on the ground beam of battle royale loot and on the campaign reward orb. `mult` scales attacks and specials.
// Tweak the numbers here; the campaign odds below decide how often a run climbs the ladder.
const WEAPON_RARITY = [
  { id: 0, name: 'Comum', color: '#c9cdd2', mult: 1 },
  { id: 1, name: 'Incomum', color: '#57cc99', mult: 1.12 },
  { id: 2, name: 'Raro', color: '#4cc9f0', mult: 1.25 },
  { id: 3, name: 'Épico', color: '#c77dff', mult: 1.4 },
  { id: 4, name: 'Lendário', color: '#ffb703', mult: 1.6 },
];
const WEAPON_RARITY_MAX = WEAPON_RARITY.length - 1;
const WEAPON_RARITY_ICON = '💎';
function rarityInfo(r) { return WEAPON_RARITY[Math.max(0, Math.min(WEAPON_RARITY_MAX, r | 0))]; }
function rarityMult(r) { return rarityInfo(r).mult; }
// One step up the ladder (a "Polimento" reward or shop item); the top stays put.
function rarityUp(r) { return Math.min(WEAPON_RARITY_MAX, Math.max(0, r | 0) + 1); }

// Campaign: every run starts with a common weapon. Exits can offer a "Polimento" that raises the rarity one
// step (weight next to boons = 50, pesos = 14, tape = 8) and the shop sells it; both vanish once legendary.
const RARITY_REWARD_WEIGHT = 9;
const RARITY_SHOP_PRICE = 150;
function rarityRewardAvailable(r) { return (r | 0) < WEAPON_RARITY_MAX; }
