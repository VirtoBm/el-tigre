// ================= meta progression =================
const META_KEY = 'pelaito_meta_v1';
const META_UPS = [
  { id: 'vida', icon: '🫘', name: 'Feijão da Vó', desc: '+10 de vida máxima', max: 5, cost: (l) => 10 + l * 10 },
  { id: 'forca', icon: '🍌', name: 'Vitamina de Banana', desc: '+6% de dano', max: 5, cost: (l) => 15 + l * 12 },
  { id: 'dash', icon: '👟', name: 'Tênis Novo', desc: '+1 carga de esquiva', max: 1, cost: () => 60 },
  { id: 'reza', icon: '📿', name: 'Terço da Vó', desc: '+1 chance de levantar ao cair', max: 2, cost: (l) => 40 + l * 40 },
  { id: 'sorte', icon: '🍀', name: 'Moedinha da Sorte', desc: '+20% de pesos', max: 3, cost: (l) => 12 + l * 12 },
  { id: 'trompo', icon: '🌀', name: 'Trompo Afinado', desc: '+25% de dano do trompo', max: 3, cost: (l) => 12 + l * 10 },
];
function loadMeta() {
  try { const m = JSON.parse(localStorage.getItem(META_KEY)); if (m && m.up) { for (const u of META_UPS) m.up[u.id] ??= 0; m.hero ??= 'jorgito'; if (m.weapon === 'galho' || m.weapon === 'cauchera') m.weapon = 'luvas'; m.unlockedSkins ??= {}; m.equippedSkins ??= {}; m.tigritos ??= 0; return migrateProgress(m); } } catch (e) { /* ignore */ }
  const up = {}; for (const u of META_UPS) up[u.id] = 0;
  return { canicas: 0, tigritos: 0, up, runs: 0, wins: 0, best: 0, weapon: 'luvas', hero: 'jorgito', unlockedSkins: {}, equippedSkins: {}, cleared: {}, progressV: PROGRESS_V };
}
const meta = loadMeta();
function saveMeta() { try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (e) { /* ignore */ } }

// ================= boons =================
const PATRONS = {
  vo: { name: 'Vó Carmen', icon: '👵', color: '#c77dff', line: '"Come direitinho, mijo!"' },
  tio: { name: 'Tio do Tinto', icon: '☕', color: '#b07d48', line: '"Um tintico pra acordar!"' },
  aji: { name: 'Doña Ají', icon: '🌶️', color: '#e63946', line: '"Cuidado que arde!"' },
  profe: { name: 'Profe de Ed. Física', icon: '📣', color: '#2a9d8f', line: '"Mais garra, menino!"' },
  totes: { name: 'Don Pólvora', icon: '🧨', color: '#f4a261', line: '"Dezembro chegou mais cedo!"' },
  chicle: { name: 'Menina do Chiclete', icon: '🍬', color: '#ff8fab', line: '"Grudou, perdeu!"' },
};
const RARITY = [
  { name: 'Comum', mult: 1, color: '#adb5bd', w: 70 },
  { name: 'Raro', mult: 1.5, color: '#4cc9f0', w: 24 },
  { name: 'Épico', mult: 2.2, color: '#c77dff', w: 6 },
];
const pct = (v) => Math.round(v * 100) + '%';
const rn = (v) => Math.round(v);
const hasAny = (...ids) => () => ids.some((id) => P(id) > 0);
const BOONS = [
  { id: 'ruana', p: 'vo', name: 'Ruana da Vó', slot: 'Passivo', base: 0.08, max: 4, desc: (v) => `Recebe <b>-${pct(v)}</b> de dano.` },
  { id: 'sancocho', p: 'vo', name: 'Sancocho de Domingo', slot: 'Passivo', base: 8, desc: (v) => `Cura <b>${rn(v)}</b> de vida ao limpar cada sala.` },
  { id: 'reza', p: 'vo', name: 'Reza da Vó', slot: 'Passivo', base: 1, max: 1, flat: true, desc: () => `Ao cair, levanta <b>uma vez</b> com 50% da vida.`, onTake: () => { player.revives++; } },
  { id: 'bencao', p: 'vo', name: 'Bendição', slot: 'Passivo', base: 20, desc: (v) => `<b>+${rn(v)}</b> de vida máxima (e cura o mesmo).`, onTake: (v) => { player.maxHp += rn(v); player.hp += rn(v); } },
  { id: 'tinto', p: 'tio', name: 'Tinto Duplo', slot: 'Ataque', base: 0.15, max: 4, desc: (v) => `Ataque <b>+${pct(v)}</b> mais rápido.` },
  { id: 'pique', p: 'tio', name: 'Pique de Recreio', slot: 'Passivo', base: 0.1, max: 4, desc: (v) => `<b>+${pct(v)}</b> de velocidade de corrida.` },
  { id: 'dash_extra', p: 'tio', name: 'Pernas de Café', slot: 'Esquiva', base: 1, max: 2, flat: true, desc: () => `<b>+1</b> carga de esquiva.` },
  { id: 'dash_golpe', p: 'tio', name: 'Esbarrão', slot: 'Esquiva', base: 18, desc: (v) => `A esquiva causa <b>${rn(v)}</b> de dano em quem você atravessa.` },
  { id: 'aji_ataque', p: 'aji', name: 'Ataque Apimentado', slot: 'Ataque', base: 6, desc: (v) => `Ataque aplica <b>Ají</b>: <b>${rn(v)}</b> de dano/s por 3s.` },
  { id: 'aji_especial', p: 'aji', name: 'Especial Ardido', slot: 'Especial', base: 9, desc: (v) => `Especial aplica <b>Ají</b>: <b>${rn(v)}</b> de dano/s por 3s.` },
  { id: 'aji_trompo', p: 'aji', name: 'Trompo de Pimenta', slot: 'Trompo', base: 7, desc: (v) => `Trompo aplica <b>Ají</b>: <b>${rn(v)}</b> de dano/s por 3s.` },
  { id: 'aji_estouro', p: 'aji', name: 'Ají Explosivo', slot: 'Efeito', base: 22, req: hasAny('aji_ataque', 'aji_especial', 'aji_trompo'), desc: (v) => `Inimigos com Ají <b>explodem</b> ao cair, causando <b>${rn(v)}</b> de dano.` },
  { id: 'apito_dash', p: 'profe', name: 'Apito Final', slot: 'Esquiva', base: 0.9, desc: (v) => `Ao fim da esquiva, <b>atordoa</b> inimigos próximos por <b>${v.toFixed(1)}s</b>.` },
  { id: 'chute_forte', p: 'profe', name: 'Chute de Bico', slot: 'Ataque', base: 0.2, desc: (v) => `Ataque causa <b>+${pct(v)}</b> de dano e empurra mais.` },
  { id: 'critico', p: 'profe', name: 'Golaço', slot: 'Passivo', base: 0.08, max: 4, desc: (v) => `<b>${pct(v)}</b> de chance de acerto crítico (dano x2).` },
  { id: 'especial_forte', p: 'profe', name: 'Jogada Ensaiada', slot: 'Especial', base: 0.3, desc: (v) => `Especial causa <b>+${pct(v)}</b> de dano.` },
  { id: 'totes_ataque', p: 'totes', name: 'Estalinho', slot: 'Ataque', base: 12, desc: (v) => `Golpes do ataque têm 20% de chance de <b>explodir</b> (${rn(v)} de dano).` },
  { id: 'totes_especial', p: 'totes', name: 'Bombinha', slot: 'Especial', base: 20, desc: (v) => `Especial tem 35% de chance de <b>explodir</b> (${rn(v)} de dano).` },
  { id: 'totes_trompo', p: 'totes', name: 'Trompo-Rojão', slot: 'Trompo', base: 40, desc: (v) => `Trompo <b>explode</b> ao parar de girar (${rn(v)} de dano).` },
  { id: 'totes_dash', p: 'totes', name: 'Rastro de Traque', slot: 'Esquiva', base: 15, desc: (v) => `Esquiva deixa traques que explodem (${rn(v)} de dano).` },
  { id: 'chiclete_ataque', p: 'chicle', name: 'Ataque Grudento', slot: 'Ataque', base: 0.35, max: 3, desc: (v) => `Ataque aplica <b>Chiclete</b>: inimigos ficam <b>${pct(Math.min(0.7, v))}</b> mais lentos.` },
  { id: 'chiclete_especial', p: 'chicle', name: 'Bola de Chiclete', slot: 'Especial', base: 0.45, max: 3, desc: (v) => `Especial aplica <b>Chiclete</b>: inimigos ficam <b>${pct(Math.min(0.7, v))}</b> mais lentos.` },
  { id: 'chiclete_trompo', p: 'chicle', name: 'Trompo Chiclete', slot: 'Trompo', base: 0.4, max: 3, desc: (v) => `Trompo <b>puxa</b> inimigos e aplica Chiclete (${pct(Math.min(0.7, v))} lentidão).` },
  { id: 'grudento', p: 'chicle', name: 'Grudou, Perdeu', slot: 'Efeito', base: 0.2, req: hasAny('chiclete_ataque', 'chiclete_especial', 'chiclete_trompo'), desc: (v) => `Inimigos com Chiclete recebem <b>+${pct(v)}</b> de dano.` },
];
const BOON_BY_ID = Object.fromEntries(BOONS.map((b) => [b.id, b]));
function P(id) { const b = player.boons[id]; return b ? b.power : 0; }
function boonLvl(id) { const b = player.boons[id]; return b ? b.lvl : 0; }
function boonChoices(patron, n = 3) {
  const pool = BOONS.filter((b) => b.p === patron && (!b.max || boonLvl(b.id) < b.max) && (!b.req || b.req()));
  shuffle(pool);
  return pool.slice(0, n).map((b) => {
    const rar = b.flat ? RARITY[0] : weighted(RARITY.map((r) => ({ w: r.w, v: r })));
    const value = b.base * rar.mult * (boonLvl(b.id) && !b.flat ? 0.7 : 1);
    return { b, rar, value };
  });
}
function takeBoon(ch) {
  const cur = player.boons[ch.b.id] || { power: 0, lvl: 0 };
  cur.power += ch.value; cur.lvl++; player.boons[ch.b.id] = cur;
  if (ch.b.onTake) ch.b.onTake(ch.value);
  AudioSys.sfx('boon');
  refreshBoonList();
}

// ================= player =================
const HERO_WEAPON_AFFINITY = { jorgito: 'bola', crazyleleo: 'pet', japa: 'controle', matheusinho: 'luvas', vitao: 'lata', bruno: 'raquete', thiagao: 'frango', ber: 'vara', luigi: 'flor', shadowpedro: 'placa', matheus: 'whisky' };
const WEAPON_AFFINITY_BONUS = 0.25;
const HEROES = {
  jorgito: { name: 'Jorgito', weapon: 'bola', desc: `Em combate, ${HERO_POWER_CHARGE.story}s sem sofrer dano: transforma-se em El Tigre e ganha força e velocidade por 5s.` },
  crazyleleo: { name: 'CrazyLeleo', weapon: 'pet', desc: `Em combate, ${HERO_POWER_CHARGE.story}s sem sofrer dano: invoca cinco abelhas que atacam por 5s.` },
  japa: { name: 'Japa', weapon: 'controle', desc: `Em combate, ${HERO_POWER_CHARGE.story}s sem sofrer dano: cria uma piscina, vira tubarão e devora inimigos por 5s.` },
  matheusinho: { name: 'Matheusinho do Jetta', weapon: 'luvas', desc: `Em combate, ${HERO_POWER_CHARGE.story}s sem sofrer dano: entra no sedã (imune a tudo enquanto durar), atrai os inimigos com ondas sonoras e os faz dançar.` },
  vitao: { name: 'Vitão', weapon: 'lata', desc: `Em combate, ${HERO_POWER_CHARGE.story}s sem sofrer dano: toca violão, afasta e atordoa os inimigos.` },
  bruno: { name: 'Bruno Marvelous Stone', weapon: 'raquete', desc: `Em combate, ${HERO_POWER_CHARGE.story}s sem sofrer dano: para o jogo, o juiz rubro-negro revisa o VAR e expulsa todos os inimigos da tela, inclusive chefes.` },
  thiagao: { name: 'Thiagão da massa', weapon: 'frango', desc: `Em combate, ${HERO_POWER_CHARGE.story}s sem sofrer dano: para e solta um "$&#*"; todos os inimigos, inclusive chefes, congelam de constrangimento com a mão na boca por 5s.` },
  ber: { name: 'Ber', weapon: 'vara', desc: `Em combate, ${HERO_POWER_CHARGE.story}s sem sofrer dano: gira uma massa de pizza que sai em espiral ao seu redor até deixar a tela, causando 50 de dano em cada inimigo que acertar.` },
  luigi: { name: 'Luigi', weapon: 'flor', desc: `Em combate, ${HERO_POWER_CHARGE.story}s sem sofrer dano: arremessa cascos verdes em 5 direções; cada um ricocheteia 3 vezes nas paredes e atropela quem estiver no caminho.` },
  shadowpedro: { name: 'Shadow Pedro', weapon: 'placa', desc: `Em combate, ${HERO_POWER_CHARGE.story}s sem sofrer dano: a tela azul do Windows aparece, todos os inimigos entram em glitch e levam 80 de dano.` },
  matheus: { name: 'Matheus', weapon: 'whisky', desc: `Em combate, ${HERO_POWER_CHARGE.story}s sem sofrer dano: um raio de sol bate na careca e ele gira, refletindo o raio para atingir todos os inimigos na tela.` },
};
// Every look costs Tigritos (🐯, `tigritos`), the coin won in the battle royale (Vitor's rule: 100 each).
const SKIN_TIGRITOS = 100;
const HERO_SKINS = {
  jorgito: [{ id: 'idol', name: 'Idol K-pop', icon: '🎤', tigritos: SKIN_TIGRITOS, power: 'dança e elimina inimigos comuns após a música; chefes não são eliminados instantaneamente' }],
  crazyleleo: [
    { id: 'abelha', name: 'Fantasia de abelha', icon: '🐝', tigritos: SKIN_TIGRITOS, power: 'mel prende os inimigos e causa dano por 5s' },
    // Mascote da reciclagem (Vitor's photo): only the look changes, the power is still the swarm of bees.
    { id: 'folha', name: 'Folha da reciclagem', icon: '🍃', tigritos: SKIN_TIGRITOS, power: 'o mesmo enxame de cinco abelhas da roupa normal' },
  ],
  matheusinho: [{ id: 'skatista', name: 'Skatista', icon: '🛹', tigritos: SKIN_TIGRITOS, power: 'skate bumerangue atinge os inimigos visíveis' }],
  japa: [{ id: 'piscina', name: 'Roupa de piscina', icon: '🛟', tigritos: SKIN_TIGRITOS, power: 'boia puxa os inimigos e causa dano em área' }],
  // Xereque (Vitor's spec): a bald dark-green ogre look with tube ears, linen tee, leather vest and trousers. Only the look changes.
  vitao: [
    { id: 'xereque', name: 'Xereque', icon: '🧌', tigritos: SKIN_TIGRITOS, power: 'o mesmo violão da roupa normal' },
    // Banana Dorminhoca (Vitor's idea, 2026-12-17): a human in a banana suit wearing striped pyjamas. Look only; the emote changes (Garçom amigo).
    { id: 'banana', name: 'Banana Dorminhoca', icon: '🍌', tigritos: SKIN_TIGRITOS, power: 'o mesmo show de violão da roupa normal' },
  ],
  bruno: [],
  thiagao: [],
  ber: [],
  luigi: [],
  shadowpedro: [],
  matheus: [],
};
const HERO_SKIN_BY_ID = Object.fromEntries(Object.entries(HERO_SKINS).flatMap(([hero, skins]) => skins.map((skin) => [skin.id, { ...skin, hero }])));
const HERO_POWER_ICON = { jorgito: '🐯', crazyleleo: '🐝', japa: '🦈', matheusinho: '🚘', vitao: '🎸', bruno: '📺', thiagao: '🤬', ber: '🍕', luigi: '🐢', shadowpedro: '💻', matheus: '☀️' };
function weaponAffinity(hero, weapon) {
  const affinityWeapon = HERO_WEAPON_AFFINITY[hero];
  return affinityWeapon ? { weapon: affinityWeapon, active: affinityWeapon === weapon, bonus: WEAPON_AFFINITY_BONUS } : null;
}
// `player` is the hero simulated on this machine; netcode briefly points it at a remote hero (see forPlayers).
let player = {
  rig: null, root: null, pos: new THREE.Vector3(), vel: new THREE.Vector3(), face: Math.PI, r: 0.5, yOff: 0,
  hp: 100, maxHp: 100, alive: true, invuln: 0, hurtBlink: 0, dashT: 0, dashDir: new THREE.Vector3(), dashCharges: 1, dashRegen: 0, dashHit: null,
  atkCd: 0, spCd: 0, spMax: 1, castCd: 0, castMax: 4.5, combo: 0, comboT: 0, aimLock: 0, swingT: 0, swingSide: 1, spinT: 0, jumpT: 0, jumpDur: 0.4, atkSlow: 0,
  walkPhase: 0, weapon: 'luvas', weaponLvl: 0, boons: {}, pesos: 0, revives: 0, kills: 0, ball: null, pad: null, wMesh: null,
  hero: 'jorgito', layer: null, layerView: 0, air: 1, safeT: 0, charging: false, heroT: 0, pizza: null, whipT: 0, whipDur: 0.3, whipWindup: 0.25, bees: [], japaPool: null, sharkRig: null, poolVictims: [], jerseyOverlay: null, originalTorsoMaterial: null, varScene: null, autoMove: null, introT: 0, boards: [], shells: [], sun: null,
};
const LOCAL_PLAYER = player;
const stat = {
  speed: () => 7.2 * (1 + P('pique')) * (player.hero === 'jorgito' && player.heroT > 0 ? 1.35 : 1) * (pool.active ? (player.layer === 'deep' ? 0.8 : 0.9) : 1) * (br.active ? brSpeedMult() : 1),
  atkRate: () => 1 + P('tinto'),
  // Battle royale: dashes are running shoes picked up on the map (BR_DASH), no base charges.
  dashMax: () => (br.active ? BR_DASH.max : 1 + meta.up.dash) + boonLvl('dash_extra'),
  dmgTaken: () => Math.max(0.35, 1 - P('ruana')),
  // the battle royale ignores the hub upgrades: everyone starts equal and the loot makes the difference
  weaponMult: () => (br.active ? 1 : (1 + player.weaponLvl * 0.2) * (1 + meta.up.forca * 0.06)),
  crit: () => P('critico'),
  castMult: () => (br.active ? 1 : 1 + meta.up.trompo * 0.25),
  pesosMult: () => 1 + meta.up.sorte * 0.2,
};

function heroLook(hero, skin = 'base') {
  if (hero === 'jorgito' && skin === 'idol') return { shirt: '#f8f9fa', shorts: '#1d3fbb', socks: '#d62828', shoes: '#f8f9fa', hair: '#682fc4', stripe: '#a855f7', jersey: true, number10: true, sweptHair: true, idol: true };
  // Recycling mascot: leaf hood and tunic, green gloves and leaf boots over a white "LIXO QUE NÃO É LIXO" tee and red trousers.
  if (hero === 'crazyleleo' && skin === 'folha') return { skin: '#d9a06f', shirt: '#f8f9fa', stripe: LEAF_GREEN, shorts: '#d62828', pants: '#d62828', socks: '#d62828', shoes: LEAF_GREEN, hair: LEAF_GREEN, beard: '#e6bf58', leafCostume: true };
  if (hero === 'crazyleleo' && skin === 'abelha') return { skin: '#d9a06f', shirt: '#f7c948', shorts: '#252525', pants: '#252525', socks: '#252525', shoes: '#f8f9fa', hair: '#e6bf58', polo: true, beeCostume: true };
  if (hero === 'matheusinho' && skin === 'skatista') return { skin: '#d6a77a', shirt: '#e63946', shorts: '#252525', pants: '#252525', socks: '#f8f9fa', shoes: '#252525', hair: '#1e1b1b', beard: '#33261f', mustache: '#33261f', smallGoatee: true, shortWavy: true, glassesRect: true, slim: true, skateHelmet: true, neckForward: 0.06, headForward: 0.08 };
  if (hero === 'japa' && skin === 'piscina') return { skin: '#f2d5bf', shorts: '#f4a261', socks: '#ffffff', shoes: '#ffffff', hair: '#242126', shirtless: true, swimGoggles: true, sidePart: true, wide: 0.92, armFloaties: '#7cc8ff' };
  if (hero === 'matheusinho') return { skin: '#d6a77a', shirt: '#17191d', shorts: '#3155a4', pants: '#3155a4', socks: '#222', shoes: '#151515', hair: '#1e1b1b', beard: '#33261f', mustache: '#33261f', smallGoatee: true, shortWavy: true, glassesRect: true, slim: true, polo: true, neckForward: 0.06, headForward: 0.08 };
  // Xereque: bald dark-green ogre with 45° tube ears, a light linen tee under a brown leather vest, torn brown leather trousers, brown work boots and a pot belly.
  if (hero === 'vitao' && skin === 'xereque') return { skin: OGRE_GREEN, shirt: '#e6d8bb', stripe: '#e6d8bb', shorts: '#6a4526', pants: '#6a4526', socks: '#4a3222', shoes: '#4a3222', sole: '#2b1d14', hair: OGRE_GREEN, bald: true, narrowEyes: true, scar: true, wide: 1.12, ogre: true };
  // Banana suit: yellow hood and tip, a purple-on-white striped pyjama tight over a belly, bare hands, purple slippers.
  if (hero === 'vitao' && skin === 'banana') return { skin: '#f2d5bf', shirt: PJ_WHITE, stripe: PJ_PURPLE, shorts: PJ_WHITE, pants: PJ_WHITE, socks: PJ_WHITE, shoes: PJ_PURPLE, hair: BANANA_YELLOW, beard: '#33261f', mustache: '#33261f', smallGoatee: true, narrowEyes: true, scar: true, wide: 1.12, bananaCostume: true };
  if (hero === 'vitao') return { skin: '#f2d5bf', shirt: '#17191d', shorts: '#3155a4', pants: '#3155a4', socks: '#282828', shoes: '#332b26', hair: '#211c1a', beard: '#33261f', mustache: '#33261f', smallGoatee: true, longMessyHair: true, verticalStripes: '#fff8e7', narrowEyes: true, scar: true };
  if (hero === 'bruno') return { skin: '#f2d5bf', shirt: '#d7efff', shorts: '#27507a', pants: '#315f91', socks: '#292b30', shoes: '#f8f9fa', hair: '#161719', beard: '#51443c', sparseChinBeard: true, checkeredShirt: true, longFace: true, roundEyes: true, shortHair: true, backpackIronBars: true, wide: 0.96 };
  // Thiagão: short black hair with a side quiff, round glasses, close-cropped goatee, a slightly taller head on a visible neck, dark band tee, jeans and white sneakers.
  if (hero === 'thiagao') return { skin: '#c68642', shirt: '#17191d', stripe: '#17191d', shorts: '#3a5f9a', pants: '#3a5f9a', socks: '#f8f9fa', shoes: '#f8f9fa', sole: '#d4d8dd', hair: '#111113', beard: '#3b2e27', mustache: '#3b2e27', thinMustache: true, stubbleGoatee: true, roundEyes: true, sideQuiff: true, glasses: true, bandLogo: true, headTall: 1.1, neckUp: 0.18, wide: 1.05 };
  if (hero === 'ber') return { skin: '#efc6a0', shirt: '#2f8f5b', tee: '#f8f9fa', shorts: '#1c1c1f', pants: '#1c1c1f', socks: '#1c1c1f', shoes: '#f8f9fa', sole: '#cfd4da', hair: '#c6a167', beard: '#ad8752', mustache: '#ad8752', slickBack: true, fullBeard: true, rolledSleeves: true };
  if (hero === 'luigi') return { skin: '#f0c9a4', shirt: '#17181b', stripe: '#17181b', collar: '#17181b', polo: true, shorts: '#151619', pants: '#151619', socks: '#f8f9fa', shoes: '#f8f9fa', sole: '#ced4da', hair: '#2b1d15', mustache: '#2b1d15', thickMustache: true, slickBack: true, middlePart: true };
  if (hero === 'shadowpedro') return { skin: '#e8b98f', shirt: '#141418', stripe: '#d62828', shorts: '#141418', pants: '#141418', socks: '#141418', shoes: '#f8f9fa', sole: '#d62828', hair: '#111113', beard: '#1d1714', mustache: '#1d1714', thinMustache: true, slickBack: true, slickShort: true, shadowSuit: true };
  if (hero === 'matheus') return { skin: '#d9a47c', shirt: '#d8c3a0', stripe: '#cbb48e', shorts: '#4f6a8a', pants: '#4f6a8a', socks: '#f8f9fa', shoes: '#f8f9fa', sole: '#dee2e6', hair: '#3a2a20', beard: '#3a2a20', mustache: '#3a2a20', fullBeard: true, bald: true, baggy: true };
  if (hero === 'crazyleleo') return { skin: '#d9a06f', shirt: '#b77945', shorts: '#3155a4', pants: '#3155a4', socks: '#202020', shoes: '#111111', sole: '#bd3341', hair: '#e6bf58', beard: '#e6bf58', polo: true };
  if (hero === 'japa') return { skin: '#f2d5bf', shirt: '#712f45', shorts: '#3155a4', pants: '#3155a4', socks: '#f8f9fa', shoes: '#ffffff', hair: '#242126', polo: true, glasses: true, sidePart: true, wide: 0.92 };
  return { shirt: '#fff8e7', shorts: '#1d3fbb', socks: '#d62828', shoes: '#f8f9fa', hair: '#2b1b10', stripe: '#d62828', jersey: true, number10: true };
}
function heroScale(hero) { return hero === 'japa' ? 0.78 : hero === 'matheusinho' ? 0.94 : 1; }
const heartEyesMaterial = (() => {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  for (const x of [40, 88]) {
    ctx.beginPath(); ctx.moveTo(x, 98); ctx.bezierCurveTo(x - 43, 69, x - 32, 34, x, 55); ctx.bezierCurveTo(x + 32, 34, x + 43, 69, x, 98); ctx.fillStyle = '#ff4f91'; ctx.fill();
    ctx.strokeStyle = '#8b214c'; ctx.lineWidth = 5; ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
  material.userData.shared = true;
  return material;
})();
function cleanupJapaPower() {
  const p = player;
  if (p.japaPool) {
    scene.remove(p.japaPool);
    p.japaPool.traverse((o) => {
      if (!o.isMesh) return;
      if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
      if (o.material && !o.material.userData.shared) o.material.dispose();
    });
    p.japaPool = null;
  }
  for (const victim of p.poolVictims) scene.remove(victim.heart);
  p.poolVictims = [];
  if (p.sharkRig) { scene.remove(p.sharkRig.root); disposeOwn(p.sharkRig.root); p.sharkRig = null; }
  if (p.rig) p.rig.root.visible = true;
}
function createJapaPool() {
  const pool = new THREE.Group();
  const water = new THREE.Mesh(new THREE.CircleGeometry(3.35, 48), new THREE.MeshStandardMaterial({ color: '#2699bd', emissive: '#086b91', emissiveIntensity: 0.34, transparent: true, opacity: 0.8, roughness: 0.22, side: THREE.DoubleSide }));
  water.rotation.x = -Math.PI / 2; water.position.y = 0.07; pool.add(water);
  for (const [radius, color] of [[3.5, '#a7f3ff'], [2.65, '#46c8e8']]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.09, 8, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8 }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.12; pool.add(ring);
  }
  scene.add(pool);
  return pool;
}
function createSoundWave(color = '#70d6ff', radius = 1) {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.075, 8, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.82 }));
  mesh.rotation.x = Math.PI / 2; scene.add(mesh); return mesh;
}
function cleanupHeroPower() {
  const p = player;
  cleanupJapaPower();
  for (const bee of p.bees) scene.remove(bee.mesh);
  p.bees = [];
  for (const victim of p.specialVictims || []) if (victim.mesh) {
    scene.remove(victim.mesh);
    if (!victim.mesh.geometry?.userData.shared) victim.mesh.geometry?.dispose();
    victim.mesh.material?.dispose();
  }
  if (p.specialRig) { scene.remove(p.specialRig); disposeOwn(p.specialRig); p.specialRig = null; }
  if (p.varScene) { scene.remove(p.varScene.referee.root); disposeOwn(p.varScene.referee.root); p.varScene = null; }
  if (p.specialRing) { scene.remove(p.specialRing); p.specialRing.geometry.dispose(); p.specialRing.material.dispose(); p.specialRing = null; }
  if (p.jerseyOverlay) { p.jerseyOverlay.parent?.remove(p.jerseyOverlay); disposeOwn(p.jerseyOverlay); p.jerseyOverlay = null; }
  if (p.originalTorsoMaterial && p.rig?.torso) {
    const current = p.rig.torso.material;
    p.rig.torso.material = p.originalTorsoMaterial;
    current.dispose();
    p.originalTorsoMaterial = null;
  }
  for (const sh of p.shells || []) if (!sh.dead) { sh.dead = true; burst(sh.x, 0.5, sh.z, ['#2fb344', '#fff4d6'], 8, 3, 0.16, 0.4); }
  p.shells = [];
  if (p.sun) { scene.remove(p.sun.rig); disposeOwn(p.sun.rig); p.sun = null; }
  if (p.bsod) { bsodOverlay(false); p.bsod = null; }
  if (p.rig?.root) p.rig.root.position.y = 0;
  p.specialVictims = []; p.specialKind = ''; p.specialTick = 0; p.pizza = null;
  weaponVisible(p.wMesh, true);
  if (p.rig) { p.rig.root.visible = true; p.rig.arms[1].rotation.set(0, 0, 0); p.rig.head.rotation.x = 0; p.rig.arms[0].rotation.z = 0; p.rig.body.rotation.y = 0; }
  if (p === LOCAL_PLAYER) cancelPowerIntro();
}
// The power ends right away (the hero fell, the run ended): the effect, its timer and the activation
// cinematic all go, so the others stop seeing the power and nothing of it stays in the scene.
function endHeroPower() {
  const p = player;
  if (p.heroT > 0 || p.introT > 0 || p.specialKind) cleanupHeroPower();
  p.heroT = 0; p.introT = 0; p.specialKind = '';
  if (p.rig && p.root) { p.root.scale.setScalar(heroScale(p.hero)); if (p.rig.tigerMask) p.rig.tigerMask.visible = false; }
}

// ---------- weapon rarity ----------
// Weapon rarity only exists in the battle royale (loot); outside it every weapon is common.
function weaponRarity() { return br.active ? clamp(br.rarity | 0, 0, 4) : 0; }
// Rarer weapons glow in their colour: an additive halo around the mesh and sparks that drift up from it.
// The halo is a child of the weapon mesh (rebuilt whenever the mesh or the rarity changes) so it follows the grip.
const _auraPos = new THREE.Vector3();
function updateWeaponAura(p, dt) {
  const m = p.wMesh, r = weaponRarity();
  if (!m) return;
  if (m.userData.auraR !== r) {
    if (m.userData.aura) { m.remove(m.userData.aura); m.userData.aura.material.dispose(); m.userData.aura = null; }
    m.userData.auraR = r;
    if (r > 0) {
      const info = BR_RARITY[r];
      const halo = new THREE.Mesh(SG.sph, new THREE.MeshBasicMaterial({ color: info.color, transparent: true, opacity: 0.16 + r * 0.06, depthWrite: false, blending: THREE.AdditiveBlending }));
      // Centred on the weapon's body (not on the fist) and sized in world units, since meshes come in all scales.
      const box = new THREE.Box3().setFromObject(m), size = box.getSize(_auraPos).length();
      m.updateWorldMatrix(true, false); halo.position.copy(m.worldToLocal(box.getCenter(_auraPos)));
      const k = m.getWorldScale(_auraPos).x || 1;
      halo.userData.baseScale = Math.max(0.42, size * 0.55) / k;
      halo.userData.ownMat = true; m.add(halo); m.userData.aura = halo;
    }
  }
  const halo = m.userData.aura;
  if (!halo) return;
  halo.visible = m.visible && p.alive;
  // Breathes a little faster the rarer the weapon.
  halo.scale.setScalar(halo.userData.baseScale * (1 + Math.sin(game.time * (3 + r)) * 0.12));
  if (halo.visible && Math.random() < dt * (3 + r * 2.5)) {
    halo.getWorldPosition(_auraPos);
    particle(_auraPos.x + rand(-0.2, 0.2), _auraPos.y + rand(-0.1, 0.2), _auraPos.z + rand(-0.2, 0.2), rand(-0.3, 0.3), rand(0.8, 1.6), rand(-0.3, 0.3), BR_RARITY[r].color, 0.05 + r * 0.012, 0.6, 0, 1);
  }
}
// A look the hero may wear: bought with Tigritos, or any look while the ⚙️ test toggle "Todas as fantasias" is on.
function skinOwned(skinId) { return skinUnlocked(meta, skinId, settings.allSkins); }
function setupPlayer(weapon, heroOverride = null) {
  cleanupHeroPower();
  if (player.emote) emoteEnd(player);
  if (player.root) { scene.remove(player.root); disposeOwn(player.root); }
  if (player.pad?.mesh) { player.pad.mesh.parent?.remove(player.pad.mesh); player.pad = null; }
  if (player.ball) { scene.remove(player.ball.mesh); player.ball = null; }
  for (const bee of player.bees) scene.remove(bee.mesh);
  player.bees = [];
  for (const b of player.boards || []) { scene.remove(b.mesh); disposeOwn(b.mesh); }
  player.boards = [];
  player.hero = HEROES[heroOverride] ? heroOverride : HEROES[meta.hero] ? meta.hero : 'jorgito';
  const worn = meta.equippedSkins?.[player.hero] || 'base';
  player.skin = worn === 'base' || skinOwned(worn) ? worn : 'base'; // a look worn in test mode goes back to normal once the toggle is off
  player.rig = buildKid(heroLook(player.hero, player.skin));
  player.root = player.rig.root; player.root.scale.setScalar(heroScale(player.hero)); scene.add(player.root);
  Object.assign(player, {
    alive: true, invuln: 0, hurtBlink: 0, dashT: 0, dashRegen: 0, atkCd: 0, spCd: 0, castCd: 0, combo: 0, comboT: 0, aimLock: 0, swingT: 0, spinT: 0, jumpT: 0, atkSlow: 0,
    safeT: 0, charging: false, heroT: 0, pizza: null, whipT: 0, bees: [], japaPool: null, sharkRig: null, poolVictims: [], specialRig: null, specialRing: null, specialVictims: [], specialKind: '', specialTick: 0, jerseyOverlay: null, originalTorsoMaterial: null, varScene: null, autoMove: null, introT: 0, boards: [], shells: [], sun: null,
    weapon, weaponLvl: 0, boons: {}, pesos: 0, kills: 0, yOff: 0,
  });
  player.maxHp = 100 + meta.up.vida * 10; player.hp = player.maxHp;
  player.revives = meta.up.reza;
  player.dashCharges = stat.dashMax();
  player.wMesh = equipWeapon(player.rig, weapon);
  if (WEAPONS[weapon].init) WEAPONS[weapon].init();
  queueHeroPortrait(player.hero, player.skin, weapon);
}
// Gamepad aim gets a gentle magnet towards the closest enemy inside a narrow cone.
function assistAim(a) {
  if (!settings.aimAssist) return a;
  let best = null, bestScore = Infinity;
  for (const e of enemies) {
    if (e.dead || e.spawning) continue;
    const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, d = Math.hypot(dx, dz);
    if (d > 13) continue;
    const off = Math.abs(angDiff(a, Math.atan2(dx, dz)));
    if (off > 0.38) continue;
    const score = off * 6 + d * 0.15;
    if (score < bestScore) { bestScore = score; best = Math.atan2(dx, dz); }
  }
  return best === null ? a : a + angDiff(a, best) * 0.75;
}
let lastAimSource = 'mouse';
addEventListener('mousemove', () => { lastAimSource = 'mouse'; });
function aimAngle() {
  if (touch.aim.active) { lastAimSource = 'touch'; return assistAim(Math.atan2(touch.aim.x, touch.aim.y)); }
  if (Math.hypot(gamepad.aimX, gamepad.aimY) > 0.2) { lastAimSource = 'pad'; return assistAim(Math.atan2(gamepad.aimX, gamepad.aimY)); }
  if (gamepad.connected && Math.hypot(gamepad.moveX, gamepad.moveY) > 0.2) { lastAimSource = 'pad'; return assistAim(Math.atan2(gamepad.moveX, gamepad.moveY)); }
  if ((lastAimSource === 'pad' && gamepad.connected) || (lastAimSource === 'touch' && touch.on)) return assistAim(player.face);
  return Math.atan2(mouse.world.x - player.pos.x, mouse.world.z - player.pos.z);
}
// Short input buffer: a dash or trompo pressed a hair too early still comes out.
const inputBuffer = { dash: 0, cast: 0 };
function moveInput() {
  let x = gamepad.moveX + touch.moveX, z = gamepad.moveY + touch.moveY;
  if (keys.KeyW || keys.ArrowUp) z -= 1; if (keys.KeyS || keys.ArrowDown) z += 1;
  if (keys.KeyA || keys.ArrowLeft) x -= 1; if (keys.KeyD || keys.ArrowRight) x += 1;
  const l = Math.hypot(x, z);
  if (l) { player.autoMove = null; return { x: x / l, z: z / l }; }
  // Click/tap-to-walk target (used by the hub); manual input above always cancels it.
  const target = player.autoMove;
  if (target) {
    const dx = target.x - player.pos.x, dz = target.z - player.pos.z, d = Math.hypot(dx, dz);
    if (d > 0.3) return { x: dx / d, z: dz / d };
    player.autoMove = null;
  }
  return { x: 0, z: 0 };
}
// Ground reticle showing where attacks will go.
const aimReticle = (() => {
  const g = new THREE.Group(), mat = basicMat('#fff8e7', 0.5);
  g.add(new THREE.Mesh(new THREE.RingGeometry(1.0, 1.16, 24, 1, -Math.PI / 2 - 0.42, 0.84).rotateX(-Math.PI / 2), mat));
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.34, 3).rotateX(Math.PI / 2), mat); tip.scale.y = 0.2; tip.position.set(0, 0, 1.36); g.add(tip);
  g.renderOrder = 2; g.userData.mat = mat; g.visible = false; scene.add(g); return g;
})();
function updateAimReticle(dt) {
  const p = player, show = p.alive && (game.state === 'play' || game.state === 'hub') && p.dashT <= 0 && !specialLocksMovement(p.specialKind, p.heroT);
  aimReticle.visible = show; if (!show) return;
  const a = p.aimLock > 0 ? p.face : aimAngle();
  aimReticle.position.set(p.pos.x, 0.07, p.pos.z);
  aimReticle.rotation.y += angDiff(aimReticle.rotation.y, a) * Math.min(1, dt * 25);
  aimReticle.userData.mat.opacity = damp(aimReticle.userData.mat.opacity, p.aimLock > 0 ? 0.85 : 0.4, 12, dt);
}
function lunge(v) { player.vel.x += Math.sin(player.face) * v; player.vel.z += Math.cos(player.face) * v; }

function updatePlayer(dt) {
  const p = player; if (!p.alive) return;
  p.invuln -= dt; p.hurtBlink -= dt; p.atkCd -= dt; p.spCd -= dt; p.castCd -= dt; p.aimLock -= dt; p.comboT -= dt; p.swingT -= dt; p.spinT -= dt; p.atkSlow -= dt; p.whipT -= dt;
  // The hero power only charges while fighting (not in the yard, shops, fountains or cleared rooms).
  const chargeT = heroPowerChargeTime(br.active), wasReady = p.safeT >= chargeT;
  p.charging = br.active ? br.phase === 'live' : heroPowerCharges({ state: game.state, begun: game.begun, cleared: game.cleared, hostiles: enemies.some((e) => !e.dead && !e.def.dummy) ? 1 : 0, pending: pendingSpawns.length });
  if (p.charging) p.safeT = Math.min(chargeT, p.safeT + dt);
  if (!wasReady && p.safeT >= chargeT && p.heroT <= 0 && game.state === 'play') {
    AudioSys.sfx('ready'); floatText(p.pos.x, 2.6, p.pos.z, `${HERO_POWER_ICON[p.hero]} PODER PRONTO!`, 'info');
    shockRing(p.pos.x, p.pos.z, 2.2, 0.4, '#ffd166');
  }
  // The activation cinematic owns the hero until the power goes off.
  if (p.introT > 0) { updatePowerIntro(dt); return; }
  // Emotes (B / D-pad down / 😄): the hero stands and plays the scene until it ends or any input cuts it.
  if (p.emote) { if (updateLocalEmote(dt)) { if (WEAPONS[p.weapon].update) WEAPONS[p.weapon].update(dt); return; } }
  else if (emotePressed() && canEmote()) { startEmote(); return; }
  if (p.heroT > 0) { p.heroT = Math.max(0, p.heroT - dt); updateHeroPower(dt); }
  updateWeaponAura(p, dt);
  if (p.hero === 'jorgito') { p.root.scale.setScalar(p.heroT > 0 ? 1.16 : 1); p.rig.tigerMask.visible = p.heroT > 0; }
  if (p.comboT <= 0) p.combo = 0;
  // Dashes come back on their own in the story mode; in the battle royale each one is a pair of shoes found on the map.
  if (!br.active && p.dashCharges < stat.dashMax()) { p.dashRegen -= dt; if (p.dashRegen <= 0) { p.dashCharges++; p.dashRegen = 0.45; } }
  const locked = specialLocksMovement(p.specialKind, p.heroT), blocked = netInputBlocked() || brInputBlocked();
  const inp = locked || blocked ? { x: 0, z: 0 } : moveInput();
  if (pool.active) updatePoolPlayer(dt, locked);
  inputBuffer.dash -= dt; inputBuffer.cast -= dt;
  // In the pool LT/RT dive instead of dashing (LB/RB still dash).
  if (pressed.Space || pressed.ShiftLeft || pressed.ShiftRight || gamepad.pressed[4] || gamepad.pressed[5] || (!pool.active && (gamepad.pressed[6] || gamepad.pressed[7]))) inputBuffer.dash = 0.16;
  if (pressed.KeyQ || pressed.KeyL || gamepad.pressed[3]) inputBuffer.cast = 0.2;
  if (blocked) inputBuffer.dash = inputBuffer.cast = 0;
  if (!locked && inputBuffer.dash > 0 && p.dashCharges > 0 && p.dashT <= 0) { inputBuffer.dash = 0; startDash(inp); }
  if (p.dashT > 0) {
    p.dashT -= dt; p.vel.set(p.dashDir.x * 27, 0, p.dashDir.z * 27);
    p.ghostT = (p.ghostT || 0) - dt;
    if (p.ghostT <= 0 && p.root.visible) { p.ghostT = 0.045; ghostTrail(p.root); }
    if (Math.random() < 0.7) particle(p.pos.x + rand(-0.2, 0.2), 0.15, p.pos.z + rand(-0.2, 0.2), 0, rand(0.5, 1.5), 0, '#efe3c8', rand(0.15, 0.3), 0.35, -2);
    if (P('dash_golpe')) for (const e of enemies) {
      if (e.dead || e.spawning || p.dashHit.has(e) || !onLayer(e)) continue;
      if (Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < e.r + p.r + 0.3) { p.dashHit.add(e); playerHit(e, P('dash_golpe'), 'dash', { knock: 4 }); }
    }
    if (p.dashT <= 0) onDashEnd();
  } else {
    const sp = stat.speed() * (p.atkSlow > 0 ? 0.45 : 1);
    p.vel.x = damp(p.vel.x, inp.x * sp, 16, dt); p.vel.z = damp(p.vel.z, inp.z * sp, 16, dt);
  }
  const Wp = WEAPONS[p.weapon];
  const busy = p.specialKind === 'sunray' && p.heroT > 0;
  if (!blocked && !busy && (mouse.left || keys.KeyJ || gamepad.buttons[2] || touch.aim.active) && p.atkCd <= 0 && p.dashT <= 0) {
    p.face = aimAngle(); p.aimLock = 0.3; p.atkCd = Wp.attack() / stat.atkRate();
  }
  if (!blocked && !busy && (mouse.right || keys.KeyK || gamepad.buttons[1] || touch.special) && p.dashT <= 0) {
    p.face = aimAngle(); p.aimLock = 0.4;
    if (p.safeT >= heroPowerChargeTime(br.active)) { startPowerIntro(); return; }
    else if (p.spCd <= 0) p.spCd = p.spMax = Wp.special();
  }
  if (inputBuffer.cast > 0 && p.castCd <= 0 && p.dashT <= 0) { inputBuffer.cast = 0; p.face = aimAngle(); p.aimLock = 0.25; castTrompo(); p.castCd = p.castMax; }

  // Standing specials pin the hero in place: knockback, lunges and dashes cannot move them either.
  if (specialLocksMovement(p.specialKind, p.heroT)) { p.vel.set(0, 0, 0); p.dashT = 0; p.autoMove = null; }
  p.pos.x += p.vel.x * dt; p.pos.z += p.vel.z * dt;
  resolveCollision(p.pos, p.r);
  if (p.aimLock <= 0 && Math.hypot(p.vel.x, p.vel.z) > 0.6) p.face = Math.atan2(p.vel.x, p.vel.z);
  const cur = p.root.rotation.y; p.root.rotation.y = cur + angDiff(cur, p.face) * Math.min(1, dt * 22);

  if (p.jumpT > 0) { p.jumpT -= dt; const k = 1 - Math.max(0, p.jumpT) / p.jumpDur; p.yOff = Math.sin(k * Math.PI) * 1.7; p.root.rotation.x = 0; p.rig.body.rotation.x = -k * TAU; } else { p.yOff = 0; p.rig.body.rotation.x = 0; }
  const floatOffset = p.hero === 'vitao' ? Math.sin(game.time * 2.2) * (Math.hypot(p.vel.x, p.vel.z) > 0.4 ? 0.12 : 0.045) : 0;
  p.root.position.set(p.pos.x, p.yOff + floatOffset + poolSwimY(p), p.pos.z);
  // Arriving from the Sala das Fases: the hero pops back from a thin streak of light.
  if (p.warpIn > 0) {
    p.warpIn -= dt;
    const k = 1 - Math.max(0, p.warpIn) / 0.65, base = heroScale(p.hero) * (p.hero === 'jorgito' && p.heroT > 0 ? 1.16 : 1);
    const pop = k < 0.7 ? k / 0.7 : 1 + Math.sin((k - 0.7) / 0.3 * Math.PI) * 0.12;
    p.root.scale.set(base * Math.max(0.05, pop), base * lerp(3, 1, Math.min(1, k / 0.7)) * (k < 0.7 ? 1 : pop), base * Math.max(0.05, pop));
    if (p.warpIn <= 0) p.root.scale.setScalar(base);
  }

  const spd = Math.hypot(p.vel.x, p.vel.z);
  p.walkPhase += spd * dt * 1.7;
  animHero(p.hero, p.rig, Math.min(1, spd / 6), p.walkPhase);
  const arm = p.rig.arms[0];
  if (p.whipT > 0) {
    // Castlevania-style crack: rod pulled up behind the head, then snapped forward and held level.
    const k = 1 - p.whipT / p.whipDur, w = p.whipWindup;
    const lift = k < w ? k / w : 0, snap = k < w ? 0 : Math.min(1, (k - w) / 0.18);
    arm.rotation.set(k < w ? lerp(-1.2, -2.95, lift) : lerp(-2.95, -1.3, snap * snap * (3 - 2 * snap)), 0, 0);
    p.rig.body.rotation.y = k < w ? -0.25 * lift : damp(p.rig.body.rotation.y, 0, 20, dt);
  } else if (p.swingT > 0) {
    // boxing gloves punch with alternate hands; the other glove stays up on guard
    const k = 1 - p.swingT / 0.16, sw = swingArm(p.rig, p.weapon, p.swingSide);
    sw.rotation.set(-1.4, p.swingSide * (1 - 2 * k) * 1.3, 0); if (sw !== arm) arm.rotation.set(-1.5, 0.35, 0);
    p.rig.body.rotation.y = p.swingSide * (1 - 2 * k) * 0.5;
  } else if (p.spinT > 0) { p.rig.body.rotation.y = (1 - p.spinT / 0.3) * TAU; arm.rotation.set(-1.5, 0, 0); }
  else {
    p.rig.body.rotation.y = damp(p.rig.body.rotation.y, 0, 20, dt);
    const guard = p.weapon === 'luvas' && p.comboT > 0;
    arm.rotation.set(guard ? -1.5 : p.aimLock > 0 ? -1.3 : carryArmX(p.weapon, p.walkPhase, Math.min(1, spd / 6)), guard ? 0.35 : 0, 0);
    if (guard) p.rig.arms[1].rotation.set(-1.5, -0.35, 0); else settleOffArm(p.rig, dt);
  }
  poseSwimmer(p);
  if (p.specialKind === 'embarrass' && p.heroT > 0) poseCurse(p, 5 - p.heroT);
  if (p.specialKind === 'pizza' && p.pizza) posePizza(p);
  if (p.specialKind === 'sunray' && p.sun) poseSunray(p);
  const guitarSeated = p.specialKind === 'guitar' && p.heroT > 0;
  p.root.visible = !(p.heroT > 0 && ['sedan', 'japa-base'].includes(p.specialKind)) && !(p.hero === 'japa' && p.heroT > 0 && !p.skin.startsWith('piscina')) && !guitarSeated && !(p.hurtBlink > 0 && Math.floor(p.hurtBlink * 18) % 2 === 0);
  if (Wp.update) Wp.update(dt);
  updateAimReticle(dt);
}

// Which power the hero (and skin) unleashes: the activation cinematic and the power itself both use it.
function heroPowerKind(hero, skin = 'base') {
  if (skin === 'idol') return 'idol';
  if (skin === 'abelha') return 'honey';
  if (skin === 'skatista') return 'skate';
  if (skin === 'piscina') return 'buoy';
  return { japa: 'japa-base', crazyleleo: 'bees', matheusinho: 'sedan', vitao: 'guitar', bruno: 'var', ber: 'pizza', thiagao: 'embarrass', luigi: 'shells', shadowpedro: 'bsod', matheus: 'sunray' }[hero] || 'tiger';
}
// The power itself, once the activation cinematic (startPowerIntro) is over: titles were shown there.
function activateHeroPower() {
  const p = player;
  if (p.heroT > 0) cleanupHeroPower();
  p.safeT = 0;
  p.heroT = 5;
  p.spCd = 0;
  p.specialTick = 0;
  if (p.skin === 'idol') {
    p.specialKind = 'idol'; p.specialVictims = visibleEnemies().map((enemy) => ({ enemy, elapsed: 0 }));
    AudioSys.sfx('kpop');
  } else if (p.skin === 'abelha') {
    p.specialKind = 'honey'; p.specialRing = createSoundWave('#ffbe0b', 1);
    p.specialVictims = enemies.filter((e) => !e.dead && !e.spawning && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 9).map((enemy) => {
      const mesh = new THREE.Mesh(circGeo, new THREE.MeshBasicMaterial({ color: '#ffbe0b', transparent: true, opacity: 0.68, depthWrite: false }));
      mesh.scale.setScalar(enemy.r * 2.4); mesh.position.set(enemy.pos.x, 0.045, enemy.pos.z); scene.add(mesh);
      return { enemy, mesh };
    }); AudioSys.sfx('honey');
  } else if (p.skin === 'skatista') {
    p.specialKind = 'skate'; p.specialRig = buildSkateboard(); ownMaterials(p.specialRig); scene.add(p.specialRig);
    p.specialVictims = visibleEnemies().map((enemy) => ({ enemy, hitCd: 0 }));
    for (const { enemy } of p.specialVictims) shockRing(enemy.pos.x, enemy.pos.z, 1.4, 0.3, '#ffbe0b'); AudioSys.sfx('skate');
  } else if (p.skin === 'piscina') {
    p.specialKind = 'buoy'; p.specialRig = buildLifebuoy(); ownMaterials(p.specialRig); scene.add(p.specialRig);
    p.japaPool = createJapaPool();
    p.specialVictims = visibleEnemies().map((enemy) => ({ enemy, originalScaleY: enemy.root.scale.y })); AudioSys.sfx('splash');
  } else if (p.hero === 'japa') {
    p.specialKind = 'japa-base';
    p.japaPool = createJapaPool();
    p.sharkRig = buildShark(); ownMaterials(p.sharkRig.root); scene.add(p.sharkRig.root);
    p.rig.root.visible = false;
  } else if (p.hero === 'crazyleleo') {
    p.specialKind = 'bees';
    p.bees = Array.from({ length: 5 }, (_, i) => {
      const mesh = buildBee(); scene.add(mesh);
      return { mesh, angle: i * TAU / 5, hitCd: 0 };
    });
  } else if (p.hero === 'matheusinho') {
    p.specialKind = 'sedan'; p.specialRig = buildSedan(); ownMaterials(p.specialRig); scene.add(p.specialRig);
    p.specialRing = createSoundWave('#70d6ff', 1);
    p.rig.root.visible = false; AudioSys.sfx('engine');
  } else if (p.hero === 'vitao') {
    p.specialKind = 'guitar';
    const chair = buildChairGuitar(), sitter = buildKid(heroLook('vitao', p.skin));
    sitter.root.scale.setScalar(0.82); sitter.root.position.set(0, 0.43, 0.08);
    sitter.legs[0].rotation.x = -1.15; sitter.legs[1].rotation.x = -1.15;
    sitter.arms[0].rotation.x = -1.1; sitter.arms[1].rotation.x = -1.1;
    chair.root.add(sitter.root); chair.root.userData.guitarRig = sitter;
    p.specialRig = chair.root; ownMaterials(p.specialRig); scene.add(p.specialRig);
    p.specialRing = createSoundWave('#ffd166', 1); AudioSys.sfx('guitar');
  } else if (p.hero === 'bruno') {
    p.specialKind = 'var';
    p.originalTorsoMaterial = p.rig.torso.material;
    p.rig.torso.material = p.rig.torso.material.clone();
    p.rig.torso.material.userData.ownMat = true;
    p.rig.torso.material.map = null;
    p.rig.torso.material.color.set('#d62828');
    const overlay = new THREE.Group();
    for (const y of [0.72, 0.84, 0.96]) part('cyl', '#151719', 0.308, 0.045, 0.26, 0, y, 0, overlay);
    ownMaterials(overlay); p.rig.body.add(overlay); p.jerseyOverlay = overlay;
    startVarReview();
  } else if (p.hero === 'ber') {
    p.specialKind = 'pizza';
    p.specialRig = buildPizzaDough(); scene.add(p.specialRig);
    p.pizza = { t: 0, u: 0, x: p.pos.x, z: p.pos.z, angle: p.face, hit: new Set(), whoosh: 0 };
    p.heroT = 7; // safety cap: the power ends as soon as the dough has spiralled off the screen
    AudioSys.sfx('pizza');
  } else if (p.hero === 'thiagao') {
    p.specialKind = 'embarrass';
    const balloon = new THREE.Sprite(new THREE.SpriteMaterial({ map: curseBalloonTexture, transparent: true, depthTest: false }));
    balloon.userData.ownMat = true; balloon.scale.set(0.01, 0.01, 1); scene.add(balloon);
    p.specialRig = balloon;
    for (const pr of projs) if (pr.owner === 'e') pr.dead = true;
    for (const e of enemies) if (!e.dead && !e.spawning && (!br.active || brNear(e, 14))) e.st.embarrass = Math.max(e.st.embarrass, 5);
    AudioSys.sfx('bleep');
    later(0.4, () => AudioSys.sfx('gasp'));
  } else if (p.hero === 'luigi') {
    p.specialKind = 'shells'; startShells();
  } else if (p.hero === 'shadowpedro') {
    p.specialKind = 'bsod'; startBsod();
  } else if (p.hero === 'matheus') {
    p.specialKind = 'sunray'; startSunray();
  } else {
    p.specialKind = 'tiger'; AudioSys.sfx('growl');
  }
  AudioSys.sfx('power'); AudioSys.duck(0.35, 0.8); zoomPunch(0.7); addShake(0.35);
  shockRing(p.pos.x, p.pos.z, 5, 0.45, '#ffd166');
  burst(p.pos.x, 0.8, p.pos.z, ['#ffd166', '#fff8e7', '#70d6ff'], 32, 6, 0.2, 0.8);
}
function visibleEnemies() {
  return enemies.filter((e) => {
    if (e.dead || e.spawning) return false;
    const point = toScreen(e.pos.x, 1, e.pos.z);
    return point.vis && point.x >= 0 && point.x <= innerWidth && point.y >= 0 && point.y <= innerHeight;
  });
}
// Hero powers are the one thing that reaches every pool layer.
let heroPowerHit = false;
function updateHeroPower(dt) {
  heroPowerHit = true;
  try { updateHeroPowerEffects(dt); } finally { heroPowerHit = false; }
}
function updateHeroPowerEffects(dt) {
  const p = player;
  if (p.specialKind === 'japa-base') { updateJapaPower(dt); return; }
  if (p.specialKind === 'var') { updateVarPower(dt); return; }
  if (p.specialKind === 'embarrass') { updateEmbarrassPower(dt); return; }
  if (p.specialKind === 'pizza') { updatePizzaPower(dt); return; }
  if (p.specialKind === 'shells') { updateShellsPower(dt); return; }
  if (p.specialKind === 'bsod') { updateBsodPower(dt); return; }
  if (p.specialKind === 'sunray') { updateSunrayPower(dt); return; }
  if (['idol', 'honey', 'skate', 'buoy'].includes(p.specialKind)) { updateSkinPower(dt); return; }
  if (p.specialKind === 'sedan') { updateSedanPower(dt); return; }
  if (p.specialKind === 'guitar') { updateGuitarPower(dt); return; }
  if (p.specialKind !== 'bees') return;
  const targets = enemies.filter((e) => !e.dead && !e.spawning && (!br.active || brNear(e, 18))).sort((a, b) => Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) - Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z));
  for (const [i, bee] of p.bees.entries()) {
    bee.angle += dt * (3 + i * 0.12); bee.hitCd -= dt;
    const target = targets[i % Math.max(1, targets.length)];
    const bx = target ? target.pos.x : p.pos.x, bz = target ? target.pos.z : p.pos.z;
    const radius = target ? target.r + 0.65 : 0.9;
    const tx = bx + Math.cos(bee.angle) * radius, tz = bz + Math.sin(bee.angle) * radius;
    bee.mesh.position.x += (tx - bee.mesh.position.x) * Math.min(1, dt * 8);
    bee.mesh.position.z += (tz - bee.mesh.position.z) * Math.min(1, dt * 8);
    bee.mesh.position.y = 1.15 + Math.sin(game.time * 12 + i) * 0.15;
    bee.mesh.rotation.y = bee.angle;
    if (target && bee.hitCd <= 0 && Math.hypot(target.pos.x - bee.mesh.position.x, target.pos.z - bee.mesh.position.z) < target.r + 0.75) {
      playerHit(target, 3, 'special', { knock: 0.2 }); bee.hitCd = 0.55;
    }
  }
  if (p.heroT <= dt) { for (const bee of p.bees) scene.remove(bee.mesh); p.bees = []; }
}
// VAR timeline (seconds since activation): referee runs in, reviews the monitor, then sends everyone off.
const VAR_REVIEW = { arrive: 1.15, decide: 2.15, leave: 3.95 };
function startVarReview() {
  const p = player;
  const side = p.pos.x - 3.4 < -W + 0.8 ? 1 : -1;
  // Near the south edge the entrance arch would hide the scene, so it is staged a little further north.
  const baseZ = clamp(p.pos.z, -D + 2.2, D - 4.6);
  const monitor = buildVarTV(); ownMaterials(monitor); monitor.scale.setScalar(1.3);
  monitor.position.set(p.pos.x + side * 2.1, 0, baseZ - 0.35);
  monitor.rotation.y = -side * 0.32; scene.add(monitor);
  p.specialRig = monitor;
  const referee = buildReferee(); ownMaterials(referee.root); referee.root.scale.setScalar(1.18); scene.add(referee.root);
  const spot = { x: monitor.position.x + side * 0.6, z: monitor.position.z + 1.15 };
  const from = { x: camTarget.x + side * 19, z: spot.z + 1.2 }, to = { x: camTarget.x - side * 19, z: spot.z + 2.2 };
  referee.root.position.set(from.x, 0, from.z);
  p.varScene = { referee, monitor, side, spot, from, to, phase: 0, reviewed: false, decided: false };
  p.face = Math.atan2(monitor.position.x - p.pos.x, monitor.position.z - p.pos.z);
  p.vel.set(0, 0, 0);
  // Play stops for the review: nobody attacks while the referee checks the monitor.
  for (const e of enemies) if (!e.dead && !e.spawning) e.st.stun = Math.max(e.st.stun, VAR_REVIEW.decide + 0.1);
  for (const pr of projs) if (pr.owner === 'e') pr.dead = true;
  AudioSys.sfx('whistle');
}
function decideVar(s) {
  s.decided = true;
  const screen = s.monitor.userData.screen;
  screen.material.map = varDecisionTexture; screen.material.needsUpdate = true;
  s.referee.card.visible = true;
  AudioSys.sfx('redcard'); addShake(0.35);
  floatText(s.spot.x, 3.3, s.spot.z, 'PRIIIII! 🟥 FORA!', 'crit');
  showBanner('EXPULSÃO GERAL!', 'O juiz rubro-negro manda todos os inimigos para fora da tela.', 2.4);
  const heavy = (e) => (e.def.boss || e.def.elite ? 1 : 0);
  const distance = (e) => Math.hypot(e.pos.x - s.spot.x, e.pos.z - s.spot.z);
  enemies.filter((e) => !e.dead).sort((a, b) => heavy(a) - heavy(b) || distance(a) - distance(b))
    .forEach((e, i) => startExpel(e, Math.min(1, i * 0.045) + heavy(e) * 0.3));
}
function updateVarPower(dt) {
  const p = player, s = p.varScene; if (!s) return;
  const t = 5 - p.heroT, ref = s.referee;
  let x = s.spot.x, z = s.spot.z, face, moving = false;
  if (t < VAR_REVIEW.arrive) {
    const k = t / VAR_REVIEW.arrive, eased = k * k * (3 - 2 * k);
    x = lerp(s.from.x, s.spot.x, eased); z = lerp(s.from.z, s.spot.z, eased); moving = true;
    face = Math.atan2(s.spot.x - s.from.x, s.spot.z - s.from.z);
  } else if (t >= VAR_REVIEW.leave) {
    const k = Math.min(1, (t - VAR_REVIEW.leave) / (5 - VAR_REVIEW.leave));
    x = lerp(s.spot.x, s.to.x, k * k); z = lerp(s.spot.z, s.to.z, k); moving = true;
    face = Math.atan2(s.to.x - s.spot.x, s.to.z - s.spot.z);
  } else face = s.decided ? 0 : Math.atan2(s.monitor.position.x - x, s.monitor.position.z - z);
  ref.root.position.set(x, 0, z);
  ref.root.rotation.y += angDiff(ref.root.rotation.y, face) * Math.min(1, dt * 12);
  s.phase += dt * (moving ? 13 : 2);
  animKid(ref, moving ? 1 : 0, s.phase);
  const [cardArm, freeArm] = ref.arms;
  if (moving && !s.decided) { cardArm.rotation.set(-Math.sin(s.phase) * 0.8, 0, 0); freeArm.rotation.z = 0; }
  else if (!s.decided) {
    // VAR signal: both hands draw the screen rectangle in the air.
    const g = (t - VAR_REVIEW.arrive) * 5;
    cardArm.rotation.set(-1.75 + Math.sin(g) * 0.25, 0, -0.35 + Math.cos(g) * 0.3);
    freeArm.rotation.set(-1.75 + Math.sin(g) * 0.25, 0, 0.35 - Math.cos(g) * 0.3);
  } else {
    cardArm.rotation.set(-2.85 + Math.sin(t * 9) * 0.06, 0, -0.5);
    freeArm.rotation.set(0, 0, 1.45);
  }
  if (!s.reviewed && t >= VAR_REVIEW.arrive) { s.reviewed = true; AudioSys.sfx('whistle'); floatText(x, 3.1, z, 'REVISÃO NO VAR', 'info'); }
  if (!s.decided && t >= VAR_REVIEW.decide) decideVar(s);
  if (s.decided) for (const e of enemies) if (!e.dead && !e.data.expel) startExpel(e, 0);
  if (p.heroT <= dt) {
    for (const e of enemies) if (!e.dead && e.data.expel) killEnemy(e);
    cleanupHeroPower();
  }
}
function updateEmbarrassPower(dt) {
  const p = player, balloon = p.specialRig, t = 5 - p.heroT;
  if (balloon) {
    const pop = Math.min(1, t / 0.2) * (1 + Math.max(0, 0.25 - Math.abs(t - 0.2)) * 0.6);
    balloon.scale.set(2.7 * pop, 1.77 * pop, 1);
    balloon.position.set(p.pos.x + 1.2, 3.6 + Math.sin(game.time * 3) * 0.06, p.pos.z);
    balloon.material.opacity = Math.min(1, p.heroT / 0.35);
  }
  // Everyone in the room, including late arrivals and bosses, stays frozen until the 5s end.
  for (const e of enemies) if (!e.dead && !e.spawning && (!br.active || brNear(e, 14))) e.st.embarrass = Math.max(e.st.embarrass, p.heroT);
  if (p.heroT <= dt) cleanupHeroPower();
}
// ---- Ber: pizza dough spun around him, flying out in a spiral until it leaves the screen ----
const PIZZA_WINDUP = 0.55;
const _pizzaRay = new THREE.Raycaster(), _pizzaNdc = new THREE.Vector2(), _pizzaGround = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1), _pizzaHit = new THREE.Vector3();
// Farthest visible ground point from (x, z): once the spiral is wider than this, it can never come back on screen.
function screenReach(x, z) {
  let reach = 0;
  for (const [nx, ny] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    _pizzaNdc.set(nx, ny); _pizzaRay.setFromCamera(_pizzaNdc, camera);
    if (_pizzaRay.ray.intersectPlane(_pizzaGround, _pizzaHit)) reach = Math.max(reach, Math.hypot(_pizzaHit.x - x, _pizzaHit.z - z));
  }
  return reach || 40;
}
function pizzaHits(s, x, z, size) {
  for (const e of enemies) {
    if (e.dead || e.spawning || s.hit.has(e) || Math.hypot(e.pos.x - x, e.pos.z - z) > size + e.r) continue;
    s.hit.add(e);
    damageEnemy(e, PIZZA_SPIRAL.damage, 'pizza');
    burst(e.pos.x, 1, e.pos.z, ['#f4e2bd', '#fffaf0', '#e8c88e'], 10, 4, 0.16, 0.45);
    if (!e.dead && !e.def.heavy) { const l = Math.hypot(e.pos.x - s.x, e.pos.z - s.z) || 1; e.kb.x += (e.pos.x - s.x) / l * 8; e.kb.z += (e.pos.z - s.z) / l * 8; }
  }
}
function updatePizzaPower(dt) {
  const p = player, s = p.pizza, dough = p.specialRig;
  if (!s || !dough) return;
  s.t += dt;
  dough.rotation.y += dt * 19; dough.rotation.z = Math.sin(s.t * 9) * 0.12;
  if (s.t < PIZZA_WINDUP) {
    // Pizzaiolo toss: Ber spins with the dough over his head while it stretches.
    const k = s.t / PIZZA_WINDUP, a = s.angle + PIZZA_SPIRAL.omega * (s.t - PIZZA_WINDUP), r = 0.12 + (PIZZA_SPIRAL.r0 - 0.12) * k * k * k;
    s.x = p.pos.x; s.z = p.pos.z;
    dough.position.set(s.x + Math.sin(a) * r, 2.45 + Math.sin(k * Math.PI) * 0.2, s.z + Math.cos(a) * r);
    dough.scale.setScalar(lerp(0.32, PIZZA_SPIRAL.size0, k));
    if (Math.random() < 0.5) particle(dough.position.x, dough.position.y, dough.position.z, rand(-1, 1), rand(0, 1), rand(-1, 1), '#fffaf0', 0.1, 0.4, -3);
  } else {
    const from = s.u, to = s.t - PIZZA_WINDUP; s.u = to;
    const a = pizzaSpiralPoint(from, s.angle), b = pizzaSpiralPoint(to, s.angle);
    // Sub-steps keep the hit test and the flour trail continuous even when the dough is flying fast.
    const steps = Math.min(48, Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.35)));
    for (let i = 1; i <= steps; i++) {
      const pt = pizzaSpiralPoint(lerp(from, to, i / steps), s.angle), x = s.x + pt.x, z = s.z + pt.z;
      pizzaHits(s, x, z, pt.size);
      particle(x + rand(-0.25, 0.25), 1 + rand(-0.1, 0.1), z + rand(-0.25, 0.25), 0, 0.2, 0, pick(['#fffaf0', '#f4e2bd', '#ffffff', '#e0b36e']), 0.16 + pt.size * 0.07, 0.85, 0, 0);
    }
    dough.position.set(s.x + b.x, 1 + Math.max(0, 1 - to / 0.3) * 1.45, s.z + b.z);
    dough.scale.setScalar(b.size);
    s.whoosh -= dt; if (s.whoosh <= 0) { s.whoosh = 0.26; AudioSys.sfx('spin'); }
    if (b.r - b.size > screenReach(s.x, s.z)) { cleanupHeroPower(); p.heroT = 0; return; }
  }
  if (p.heroT <= dt) cleanupHeroPower();
}
function posePizza(p) {
  const s = p.pizza, [rodArm, freeArm] = p.rig.arms;
  if (s.t < PIZZA_WINDUP) {
    const k = s.t / PIZZA_WINDUP;
    rodArm.rotation.set(-2.95, 0, -0.25); freeArm.rotation.set(-2.95, 0, 0.25);
    p.rig.body.rotation.y = (k * 2 * TAU) % TAU;
  } else if (s.t < PIZZA_WINDUP + 0.35) {
    // Release: arms open wide after sending the dough off.
    const k = (s.t - PIZZA_WINDUP) / 0.35;
    rodArm.rotation.set(lerp(-1.7, -0.3, k), 0, lerp(-1.1, 0, k)); freeArm.rotation.set(lerp(-1.7, -0.3, k), 0, lerp(1.1, 0, k));
  }
  weaponVisible(p.wMesh, s.t >= PIZZA_WINDUP + 0.2);
}
function poseCurse(p, t) {
  const shouting = t < 1.8, shake = shouting ? Math.sin(t * 34) * 0.16 : 0;
  p.rig.arms[1].rotation.set(shouting ? -2.8 + shake : -0.3, 0, shouting ? 0.3 : 0.75);
  p.rig.head.rotation.x = shouting ? -0.2 : 0;
}function updateSkinPower(dt) {
  const p = player; p.specialTick -= dt;
  if (p.specialKind === 'idol') {
    if (p.specialTick <= dt) { p.specialTick = 1.15; AudioSys.sfx('kpop'); }
    for (const victim of p.specialVictims) {
      const e = victim.enemy;
      if (e.dead) continue;
      victim.elapsed += dt; e.st.stun = Math.max(e.st.stun, 0.12); e.rig.body.rotation.y += dt * 13;
      if (victim.elapsed >= 3.8 && !victim.finished) {
        victim.finished = true;
        if (e.def.boss) damageEnemy(e, Math.min(Math.max(0, e.hp - 1), Math.round(e.maxHp * 0.1)), 'special');
        else damageEnemy(e, e.hp + 1, 'special');
      }
    }
    if (Math.random() < 0.5) particle(p.pos.x + rand(-3, 3), 1.5, p.pos.z + rand(-3, 3), 0, 1.3, 0, pick(['#a855f7', '#ff77c8', '#ffd166']), 0.12, 0.5, 1);
  } else if (p.specialKind === 'honey') {
    p.specialRing.position.set(p.pos.x, 0.1, p.pos.z); p.specialRing.scale.setScalar(1 + Math.sin(game.time * 7) * 0.15);
    const pulse = p.specialTick <= dt;
    if (pulse) p.specialTick = 0.75;
    for (const victim of p.specialVictims) {
      const e = victim.enemy;
      if (e.dead) { if (victim.mesh) { scene.remove(victim.mesh); if (!victim.mesh.geometry.userData.shared) victim.mesh.geometry.dispose(); victim.mesh.material.dispose(); victim.mesh = null; } continue; }
      if (victim.mesh) victim.mesh.position.set(e.pos.x, 0.045, e.pos.z);
      e.st.slow = 0.3; e.st.slowAmt = Math.max(e.st.slowAmt, 0.9); e.st.stun = Math.max(e.st.stun, 0.2);
      if (pulse) {
        const damage = e.def.boss ? Math.min(7, Math.max(0, e.hp - 1)) : 8;
        if (damage) playerHit(e, damage, 'special', { knock: 0.4 });
        particle(e.pos.x, 0.8, e.pos.z, 0, 0.8, 0, '#ffbe0b', 0.2, 0.5);
      }
    }
    if (pulse) AudioSys.sfx('honey');
  } else if (p.specialKind === 'skate') {
    const skate = p.specialRig; const t = game.time * 8, radius = 4.5;
    skate.position.set(p.pos.x + Math.cos(t) * radius, 0.8 + Math.sin(t * 2) * 0.25, p.pos.z + Math.sin(t) * radius);
    skate.rotation.set(Math.sin(t) * 0.4, -t, Math.cos(t) * 0.35);
    for (const victim of p.specialVictims) {
      const e = victim.enemy; if (e.dead) continue;
      victim.hitCd -= dt;
      if (victim.hitCd <= 0) {
        playerHit(e, 8, 'special', { knock: 1.5 }); victim.hitCd = 0.65; AudioSys.sfx('skate');
      }
    }
    if (p.specialTick <= 0) {
      p.specialTick = 0.55;
      for (const { enemy } of p.specialVictims) if (!enemy.dead) particle(enemy.pos.x, enemy.r + 0.5, enemy.pos.z, 0, 0.7, 0, '#ffbe0b', 0.13, 0.45);
    }
  } else if (p.specialKind === 'buoy') {
    const buoy = p.specialRig; const t = game.time;
    if (p.japaPool) { p.japaPool.position.set(p.pos.x, 0, p.pos.z); p.japaPool.rotation.y += dt * 0.12; }
    buoy.position.set(p.pos.x + Math.sin(t * 3) * 0.8, 0.35 + Math.sin(t * 7) * 0.12, p.pos.z - 1.5 + Math.cos(t * 3) * 0.8);
    buoy.rotation.x = Math.PI / 2; buoy.rotation.z += dt * 3;
    if (p.heroT < 3.8 && p.heroT > 3.65) { shockRing(p.pos.x, p.pos.z, 6, 0.35, '#4cc9f0'); AudioSys.sfx('splash'); }
    if (p.heroT <= 3.8) {
      for (const victim of p.specialVictims) {
        const e = victim.enemy; if (e.dead) continue;
        e.pos.x += (p.pos.x - e.pos.x) * Math.min(1, dt * 4); e.pos.z += (p.pos.z - e.pos.z) * Math.min(1, dt * 4);
      }
    }
    if (p.specialTick <= 0 && p.heroT < 3.5) {
      p.specialTick = Infinity;
      for (const victim of p.specialVictims) {
        const e = victim.enemy; if (e.dead || Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) > 7.5) continue;
        if (e.def.boss) damageEnemy(e, Math.min(Math.max(0, e.hp - 1), Math.round(e.maxHp * 0.1)), 'special');
        else playerHit(e, 28, 'special', { knock: 3 });
      }
    }
  }
  if (p.heroT <= dt) cleanupHeroPower();
}
function updateSedanPower(dt) {
  const p = player; p.specialTick -= dt;
  p.specialRig.position.set(p.pos.x, 0, p.pos.z); p.specialRig.rotation.y = p.face;
  const ring = p.specialRing; ring.position.set(p.pos.x, 0.13, p.pos.z); ring.scale.setScalar(1 + ((game.time * 1.5) % 1) * 4.5);
  const pulse = p.specialTick <= dt;
  if (pulse) { p.specialTick = 0.72; AudioSys.sfx('engine'); AudioSys.sfx('sonar'); }
  for (const e of enemies) {
    if (e.dead || e.spawning || Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) > 8) continue;
    e.pos.x += (p.pos.x - e.pos.x) * Math.min(1, dt * (e.def.boss ? 0.45 : 1.5));
    e.pos.z += (p.pos.z - e.pos.z) * Math.min(1, dt * (e.def.boss ? 0.45 : 1.5));
    e.root.rotation.y += dt * 11;
    if (pulse) {
      if (e.def.boss) damageEnemy(e, Math.min(Math.max(0, e.hp - 1), 8), 'special');
      else playerHit(e, 7, 'special', { knock: 0.2 });
    }
  }
  if (p.heroT <= dt) cleanupHeroPower();
}
// Vitão sits down and plays for the whole power: he cannot move (specialLocksMovement), the music does the work.
function updateGuitarPower(dt) {
  const p = player; p.specialTick -= dt;
  p.specialRig.position.set(p.pos.x + 0.75, 0, p.pos.z + 0.5); p.specialRig.rotation.y = p.face;
  p.specialRig.visible = true;
  const guitarRig = p.specialRig.userData.guitarRig;
  if (guitarRig) { guitarRig.arms[0].rotation.x = -1.2 + Math.sin(game.time * 11) * 0.3; guitarRig.body.rotation.y = Math.sin(game.time * 3) * 0.08; }
  const ring = p.specialRing; ring.position.set(p.pos.x, 0.1, p.pos.z); ring.scale.setScalar(1 + Math.sin(game.time * 4) * 0.08);
  const pulse = p.specialTick <= dt;
  if (pulse) {
    p.specialTick = 0.85; AudioSys.sfx('guitar'); shockRing(p.pos.x, p.pos.z, 6, 0.2, '#ffd166');
    for (const e of enemies) {
      if (e.dead || e.spawning) continue;
      if (e.def.boss) damageEnemy(e, Math.min(Math.max(0, e.hp - 1), 8), 'special');
      else playerHit(e, 10, 'special', { knock: 0.3 });
      e.st.stun = Math.max(e.st.stun, 0.18);
      const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, l = Math.hypot(dx, dz) || 1;
      e.kb.x += dx / l * 5; e.kb.z += dz / l * 5;
    }
  }
  if (p.heroT <= dt) cleanupHeroPower();
}
function updateJapaPower(dt) {
  const p = player;
  if (!p.japaPool || !p.sharkRig) return;
  p.japaPool.position.set(p.pos.x, 0, p.pos.z);
  p.japaPool.rotation.y += dt * 0.5;
  const shark = p.sharkRig.root;
  shark.position.set(p.pos.x, 0.15 + Math.sin(game.time * 6) * 0.12, p.pos.z);
  shark.rotation.y = p.face;
  animShark(p.sharkRig, game.time);
  for (const e of enemies) {
    if (p.poolVictims.length >= 24) break;
    if (!e.dead && !e.spawning && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 5.3 && !p.poolVictims.some((v) => v.enemy === e)) {
      const heart = new THREE.Sprite(heartEyesMaterial);
      heart.scale.set(0.82, 0.62, 1); scene.add(heart);
      p.poolVictims.push({ enemy: e, heart, x: e.pos.x, z: e.pos.z, elapsed: 0, originalScaleY: e.root.scale.y });
    }
  }
  let feeding = null;
  for (let i = p.poolVictims.length - 1; i >= 0; i--) {
    const victim = p.poolVictims[i], e = victim.enemy;
    if (e.dead) { scene.remove(victim.heart); p.poolVictims.splice(i, 1); continue; }
    victim.elapsed += dt;
    const progress = Math.min(1, victim.elapsed / 1.15);
    e.pos.x += (p.pos.x - e.pos.x) * Math.min(1, dt * 2.4);
    e.pos.z += (p.pos.z - e.pos.z) * Math.min(1, dt * 2.4);
    e.root.scale.y = victim.originalScaleY * (1 - progress * 0.82);
    victim.heart.position.set(e.pos.x, 1.8 + e.r, e.pos.z);
    if (!feeding || victim.elapsed > feeding.elapsed) feeding = victim;
    if (progress >= 1) {
      scene.remove(victim.heart);
      p.poolVictims.splice(i, 1);
      if (e.def.boss) {
        damageEnemy(e, Math.min(Math.max(0, e.hp - 1), Math.round(e.maxHp * 0.1)), 'special');
        e.root.scale.y = victim.originalScaleY;
        e.st.stun = Math.max(e.st.stun, 0.65);
      } else damageEnemy(e, e.hp + 1, 'special');
    }
  }
  if (feeding) {
    shark.rotation.y = Math.atan2(feeding.x - p.pos.x, feeding.z - p.pos.z);
    shark.position.x = lerp(p.pos.x, feeding.x, 0.38);
    shark.position.z = lerp(p.pos.z, feeding.z, 0.38);
  }
  if (p.heroT <= dt) cleanupJapaPower();
}

// ---- Luigi: five green shells in five directions, each ricocheting three times off the walls ----
const SHELLS = { n: 5, speed: 15, r: 0.5, dmg: 26, bounce: 3, life: 4.8 };
function startShells() {
  const p = player; p.shells = [];
  for (const d of shellDirections(p.face, SHELLS.n)) {
    p.shells.push(spawnProj({
      owner: 'p', kind: 'shell', x: p.pos.x + d.x * 0.8, z: p.pos.z + d.z * 0.8, y: 0.38, vx: d.x * SHELLS.speed, vz: d.z * SHELLS.speed,
      r: SHELLS.r, dmg: SHELLS.dmg, source: 'special', life: SHELLS.life, bounce: SHELLS.bounce, pierce: 999, knock: 7, power: true, layer: pool.active ? 'both' : null,
    }));
    burst(p.pos.x + d.x * 0.9, 0.4, p.pos.z + d.z * 0.9, ['#2fb344', '#8ce99a', '#fff4d6'], 5, 3, 0.14, 0.35);
  }
  AudioSys.sfx('shell');
}
function updateShellsPower() {
  const p = player;
  // The shells also bat enemy shots out of the air.
  for (const sh of p.shells) {
    if (sh.dead) continue;
    for (const pr of projs) {
      if (pr.owner !== 'e' || pr.dead || pr.kind === 'bigball') continue;
      if (Math.hypot(pr.x - sh.x, pr.z - sh.z) < sh.r + pr.r + 0.1) { pr.dead = true; netCutProj(pr); burst(pr.x, pr.y, pr.z, ['#8ce99a', '#ffffff'], 5, 3, 0.12, 0.3); }
    }
  }
  if (p.heroT <= 0.05 || p.shells.every((sh) => sh.dead)) { cleanupHeroPower(); p.heroT = 0; }
}

// ---- Shadow Pedro: the blue screen of death; every enemy glitches, then the crash deals 80 ----
const BSOD = { screen: 1.05, crash: 1.5, end: 2.25, dmg: 80, range: 15 };
function bsodTargets() { return enemies.filter((e) => !e.dead && !e.spawning && (!br.active || brNear(e, BSOD.range))); }
function startBsod() {
  const p = player;
  p.bsod = { t: 0, crashed: false, pct: -1, tear: false };
  p.invuln = Math.max(p.invuln, BSOD.crash + 0.2);
  for (const pr of projs) if (pr.owner === 'e' && !pr.dead) { pr.dead = true; burst(pr.x, pr.y, pr.z, ['#0078d7', '#ffffff', '#4cc9f0'], 4, 2, 0.14, 0.4); }
  for (const e of bsodTargets()) { e.st.glitch = Math.max(e.st.glitch || 0, BSOD.crash + 0.5); if (br.active) e.st.stun = Math.max(e.st.stun, 1); }
  bsodOverlay(true);
  AudioSys.sfx('bsod'); AudioSys.duck(0.2, 1.4);
}
function updateBsodPower(dt) {
  const p = player, s = p.bsod; if (!s) return;
  s.t += dt;
  // Enemies that show up mid-crash glitch too.
  if (!s.crashed) for (const e of bsodTargets()) e.st.glitch = Math.max(e.st.glitch || 0, BSOD.crash - s.t + 0.5);
  if (Math.random() < 0.6) {
    const list = bsodTargets(), e = list[Math.floor(Math.random() * list.length)];
    if (e) particle(e.pos.x + rand(-0.6, 0.6), rand(0.4, 2), e.pos.z + rand(-0.6, 0.6), rand(-2, 2), rand(-1, 1), 0, pick(['#0078d7', '#4cc9f0', '#ff2a6d', '#ffffff']), rand(0.08, 0.2), 0.25, 0, 0);
  }
  bsodOverlayUpdate(s);
  if (!s.crashed && s.t >= BSOD.crash) {
    s.crashed = true;
    AudioSys.sfx('glitch'); addShake(0.6); zoomPunch(0.4); hitstop = Math.max(hitstop, 0.08);
    for (const e of bsodTargets()) {
      shockRing(e.pos.x, e.pos.z, 1.6 + e.r, 0.3, '#4cc9f0');
      burst(e.pos.x, 1, e.pos.z, ['#0078d7', '#4cc9f0', '#ffffff', '#ff2a6d'], 12, 4, 0.16, 0.45);
      damageEnemy(e, BSOD.dmg, 'glitch');
    }
  }
  if (s.t >= BSOD.end || p.heroT <= dt) { cleanupHeroPower(); p.heroT = 0; }
}

// ---- Matheus: a sun ray hits his bald head and he spins, sweeping the reflection around the screen ----
const SUNRAY = { windup: 0.75, spin: 4.4, dmg: 20, burn: 7, width: 0.6, hitCd: 0.45, brRange: 16, headY: 2.05 };
function startSunray() {
  // The activation cinematic already brought the sun down onto his head: keep that one.
  const p = player, handed = powerIntro.handoff, rig = handed || buildSunRig();
  powerIntro.handoff = null; if (!handed) scene.add(rig);
  p.sun = { t: 0, angle: p.face, hit: new Map(), rig, hum: 0 };
  AudioSys.sfx('sunray');
}
function updateSunrayPower(dt) {
  const p = player, s = p.sun; if (!s) return;
  s.t += dt;
  const spinning = s.t >= SUNRAY.windup;
  if (spinning) s.angle += SUNRAY.spin * dt * Math.min(1, (s.t - SUNRAY.windup) / 0.35 + 0.25);
  const reach = br.active ? SUNRAY.brRange : screenReach(p.pos.x, p.pos.z) + 2;
  updateSunRig(s, p, reach, dt);
  if ((s.hum -= dt) <= 0) { s.hum = spinning ? 0.42 : 0.6; AudioSys.sfx(spinning ? 'spin' : 'sunray'); }
  if (!spinning) return endSunrayCheck(p, dt);
  for (const e of enemies) {
    if (e.dead || e.spawning || (br.active && !brNear(e, SUNRAY.brRange))) continue;
    if (game.time < (s.hit.get(e) ?? -1)) continue;
    if (!beamHits(p.pos.x, p.pos.z, s.angle, reach, SUNRAY.width, e.pos.x, e.pos.z, e.r)) continue;
    s.hit.set(e, game.time + SUNRAY.hitCd);
    playerHit(e, SUNRAY.dmg, 'special', { knock: 1.5, kx: Math.sin(s.angle), kz: Math.cos(s.angle) });
    if (!e.dead) applyBurn(e, SUNRAY.burn);
    burst(e.pos.x, 1.1, e.pos.z, ['#fff3bf', '#ffd43b', '#ff922b'], 7, 3, 0.14, 0.35);
  }
  endSunrayCheck(p, dt);
}
function endSunrayCheck(p, dt) { if (p.heroT <= dt) cleanupHeroPower(); }
function poseSunray(p) {
  const s = p.sun, rig = p.rig, spinning = s.t >= SUNRAY.windup;
  // Looks up into the light, then spins with the arms open, aiming the shine off his bald head.
  p.root.rotation.y = spinning ? s.angle : p.root.rotation.y;
  p.face = spinning ? s.angle : p.face;
  const open = Math.min(1, s.t / SUNRAY.windup);
  rig.head.rotation.x = spinning ? -0.18 : -0.55 * open;
  rig.arms[0].rotation.set(spinning ? -0.2 : -2.4 * open, 0, spinning ? -1.35 : -0.5 * open);
  rig.arms[1].rotation.set(spinning ? -0.2 : -2.4 * open, 0, spinning ? 1.35 : 0.5 * open);
  rig.legs[0].rotation.x = spinning ? Math.sin(s.t * 14) * 0.25 : 0; rig.legs[1].rotation.x = -rig.legs[0].rotation.x;
  weaponVisible(p.wMesh, !spinning);
}

function startDash(inp) {
  const p = player; let dx = inp.x, dz = inp.z;
  if (!dx && !dz) { dx = Math.sin(p.face); dz = Math.cos(p.face); }
  p.dashDir.set(dx, 0, dz); p.dashT = 0.17; p.invuln = Math.max(p.invuln, 0.25);
  p.dashCharges--; p.dashRegen = 0.5; p.dashHit = new Set(); p.face = Math.atan2(dx, dz); p.aimLock = 0; p.ghostT = 0;
  AudioSys.sfx('dash', p.pos.x);
  burst(p.pos.x, 0.2, p.pos.z, '#efe3c8', 8, 3, 0.22, 0.4, -4, 1.5);
  if (P('totes_dash')) dropTote(p.pos.x, p.pos.z);
}
function onDashEnd() {
  const p = player;
  if (P('apito_dash')) {
    shockRing(p.pos.x, p.pos.z, 3, 0.3, '#ffd166'); AudioSys.sfx('stun');
    for (const e of enemies) if (!e.dead && !e.spawning && onLayer(e) && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 3 + e.r) stunEnemy(e, P('apito_dash'));
  }
  if (P('totes_dash')) dropTote(p.pos.x, p.pos.z);
}
function dropTote(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0.15, z);
  const m = new THREE.Mesh(SG.cyl, new THREE.MeshStandardMaterial({ color: '#d62828', flatShading: true })); m.scale.set(0.1, 0.3, 0.1); g.add(m);
  addFx(g, 0.6, (o) => { if (Math.random() < 0.5) particle(x, 0.4, z, rand(-1, 1), 2, rand(-1, 1), '#ffd166', 0.08, 0.2, -5); }, () => explode(x, z, 2, P('totes_dash'), 'totes', '#ffb703'));
}

// damage dealt by the player to an enemy
const SRC_KEY = { attack: 'ataque', special: 'especial', cast: 'trompo' };
function playerHit(e, base, source, o = {}) {
  if (e.dead || e.spawning || e.data.invuln) return 0;
  if (!heroPowerHit && !onLayer(e)) return 0;
  let dmg = base, crit;
  if (e.def.br) ({ dmg, crit } = brPlayerDamage(base, source));
  else {
    if (source === 'attack' || source === 'special') dmg *= stat.weaponMult();
    if (source === 'attack' && HERO_WEAPON_AFFINITY[player.hero] === player.weapon) dmg *= 1 + WEAPON_AFFINITY_BONUS;
    if (source === 'attack') dmg *= 1 + P('chute_forte');
    if (source === 'special') dmg *= 1 + P('especial_forte');
    if (player.hero === 'jorgito' && player.heroT > 0) dmg *= 1.5;
    if (source === 'cast') dmg *= stat.castMult();
    if (e.st.slow > 0 && P('grudento')) dmg *= 1 + P('grudento');
    crit = Math.random() < stat.crit();
    if (crit) dmg *= 2;
    dmg = Math.max(1, Math.round(dmg));
  }
  damageEnemy(e, dmg, crit ? 'crit' : '');
  const kb = (o.knock ?? 3) * (source === 'attack' ? 1 + P('chute_forte') * 2 : 1);
  if (kb > 0 && !e.dead) {
    let dx = o.kx ?? (e.pos.x - player.pos.x), dz = o.kz ?? (e.pos.z - player.pos.z); const l = Math.hypot(dx, dz) || 1;
    const res = e.def.heavy ? 0.12 : 1; e.kb.x += dx / l * kb * res; e.kb.z += dz / l * kb * res;
  }
  const key = SRC_KEY[source];
  if (key) {
    const aj = P('aji_' + key); if (aj) applyBurn(e, aj);
    const ch = P('chiclete_' + key); if (ch) applySlow(e, ch);
    if (source === 'attack' && P('totes_ataque') && Math.random() < 0.2) { const x = e.pos.x, z = e.pos.z; later(0.1, () => explode(x, z, 1.8, P('totes_ataque'), 'totes', '#ffb703')); }
    if (source === 'special' && P('totes_especial') && Math.random() < 0.35) { const x = e.pos.x, z = e.pos.z; later(0.1, () => explode(x, z, 2.2, P('totes_especial'), 'totes', '#ffb703')); }
  }
  return dmg;
}
function applyBurn(e, dps) { e.st.burn = 3; e.st.burnDps = Math.max(e.st.burnDps || 0, dps); }
// Shock (Shadow Pedro's circuit board): damage over time plus little twitches that interrupt the enemy.
function applyShock(e, dps, t = 2.5) { e.st.shock = Math.max(e.st.shock || 0, t); e.st.shockDps = Math.max(e.st.shockDps || 0, dps); }
function applySlow(e, amt) { e.st.slow = 2.5; e.st.slowAmt = Math.max(e.st.slowAmt || 0, Math.min(0.7, amt)); }
function stunEnemy(e, t) { if (e.def.boss) t *= 0.35; e.st.stun = Math.max(e.st.stun, t); }

function meleeArc(range, arc, dmg, source, knock, anglePadding = 0.2) {
  const p = player; let hits = 0;
  for (const e of enemies) {
    if (e.dead || e.spawning || !onLayer(e)) continue;
    const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, d = Math.hypot(dx, dz);
    if (d > range + e.r) continue;
    if (arc < TAU - 0.01 && d > e.r && Math.abs(angDiff(p.face, Math.atan2(dx, dz))) > arc / 2 + anglePadding) continue;
    playerHit(e, dmg, source, { knock }); hits++;
  }
  for (const pr of projs) {
    if (pr.owner !== 'e' || pr.dead || pr.kind === 'bigball' || !onLayer(pr)) continue;
    const dx = pr.x - p.pos.x, dz = pr.z - p.pos.z, d = Math.hypot(dx, dz);
    if (d < range && (arc >= TAU - 0.01 || Math.abs(angDiff(p.face, Math.atan2(dx, dz))) < arc / 2)) { pr.dead = true; netCutProj(pr); burst(pr.x, pr.y, pr.z, '#ffffff', 5, 3, 0.12, 0.3); }
  }
  hitBreakablesArc(p.pos.x, p.pos.z, p.face, range, arc);
  if (hits) { hitstop = Math.max(hitstop, 0.045); addShake(0.14); camKick(Math.sin(p.face), Math.cos(p.face), 0.18); }
  return hits;
}

function explode(x, z, r, dmg, source, color = '#ff9f1c', owner = 'p') {
  burst(x, 0.4, z, [color, '#ffd166', '#ffffff', '#6c757d'], 16 + r * 4, r * 3, 0.3, 0.55, -10, 5);
  shockRing(x, z, r, 0.25, color); addShake(0.2 + r * 0.05); AudioSys.sfx('boom');
  if (owner === 'p') { hitBreakablesCircle(x, z, r); for (const e of enemies) if (!e.dead && !e.spawning && Math.hypot(e.pos.x - x, e.pos.z - z) < r + e.r) playerHit(e, dmg, source, { knock: 5, kx: e.pos.x - x, kz: e.pos.z - z }); }
  else forPlayers(() => { if (Math.hypot(player.pos.x - x, player.pos.z - z) < r + player.r) hurtPlayer(dmg, x, z); });
}

// `layer` is the layer the attack happens on (pool rooms): it misses a player on the other one.
// Drowning ignores invulnerability frames and knockback.
function hurtPlayer(dmg, sx, sz, layer, o = {}) {
  const p = player;
  if (br.active) return p.remote ? false : brTakeHit({ d: dmg, x: sx, z: sz });
  if (p.remote) return netHurtRemote(p, dmg, sx, sz, layer);
  if (layer !== undefined && pool.active && !layersMeet(layer, p.layer)) return false;
  if (!p.alive || (!o.drown && (p.invuln > 0 || p.jumpT > 0)) || game.state !== 'play') return false;
  // Matheusinho inside the sedan: nothing hurts him (not even the water) while the power lasts.
  if (heroPowerImmune(p.specialKind, p.heroT)) { withLayer(p.layer, () => floatText(p.pos.x, 2.5, p.pos.z, `${HERO_POWER_ICON[p.hero]} imune!`, 'info')); return false; }
  dmg = o.drown ? dmg : Math.max(1, Math.round(dmg * stat.dmgTaken() * incomingDamageScale(difficultyRoom(game.room))));
  const lostPower = p.safeT >= heroPowerChargeTime(br.active);
  p.hp -= dmg; p.safeT = 0;
  if (!o.drown) { p.invuln = 0.85; p.hurtBlink = 0.85; addShake(0.55); hitstop = 0.08; }
  if (sx !== undefined) { const dx = p.pos.x - sx, dz = p.pos.z - sz, l = Math.hypot(dx, dz) || 1; p.vel.x += dx / l * 9; p.vel.z += dz / l * 9; camKick(dx, dz, 0.35); }
  $('hurtFlash').style.opacity = 1; setTimeout(() => ($('hurtFlash').style.opacity = 0), 140);
  if (touch.on && navigator.vibrate) navigator.vibrate(40);
  AudioSys.sfx('hurt', p.pos.x); AudioSys.duck(0.5, 0.25);
  withLayer(p.layer, () => {
    floatText(p.pos.x, 2.2, p.pos.z, (o.drown ? '🫧 -' : '-') + dmg, 'hurt');
    if (lostPower) floatText(p.pos.x, 3, p.pos.z, 'poder perdido…', 'burn');
    burst(p.pos.x, 1, p.pos.z, ['#ff4d4d', '#ffffff'], 10, 4, 0.18, 0.4);
  });
  hudPulse('hp');
  if (p.hp <= 0) {
    if (p.revives > 0) {
      p.revives--; p.hp = Math.round(p.maxHp * 0.5); p.invuln = 2; p.hurtBlink = 2;
      toast('📿 A Vó rezou por você! Levanta, mijo!'); AudioSys.sfx('heal');
      burst(p.pos.x, 1, p.pos.z, ['#c77dff', '#ffffff', '#ffd166'], 30, 6, 0.25, 0.9);
      for (const e of enemies) if (!e.dead) { const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, l = Math.hypot(dx, dz) || 1; e.kb.x += dx / l * 14; e.kb.z += dz / l * 14; }
    } else { p.hp = 0; playerDie(); }
  }
  return true;
}
function healPlayer(v) {
  const p = player; const before = p.hp; p.hp = Math.min(p.maxHp, p.hp + Math.round(v));
  if (p.hp > before) floatText(p.pos.x, 2.2, p.pos.z, '+' + (p.hp - before), 'heal');
}

// ================= projectiles / lobs / trompos =================
const projs = [], lobs = [], trompos = [];
const projGeo = { fizz: SPH(1, 6, 5), pebble: ICO(1, 0), balloon: SPH(1, 10, 8), spit: ICO(1, 0), tennisball: tennisBallGeometry, ring: new THREE.TorusGeometry(1, 0.35, 6, 14) };
for (const k in projGeo) projGeo[k].userData.shared = true;
function projMesh(kind, r) {
  let m;
  switch (kind) {
    case 'fizz': m = new THREE.Mesh(projGeo.fizz, M(Math.random() < 0.55 ? '#7a4419' : '#f6ead2')); break;
    case 'ecap': m = new THREE.Mesh(projGeo.cap, M('#ff3b30', { emissive: '#ff3b30', emissiveIntensity: 0.5 })); break;
    case 'spit': m = new THREE.Mesh(projGeo.spit, M('#9ef01a', { emissive: '#70e000', emissiveIntensity: 0.6 })); break;
    case 'cigarette': {
      m = new THREE.Group();
      const body = new THREE.Mesh(SG.cyl, M('#e7decf')); body.scale.set(0.035, 0.25, 0.035); body.rotation.x = Math.PI / 2; m.add(body);
      const ember = new THREE.Mesh(SG.sph, M('#ff5a36', { emissive: '#ff3b30', emissiveIntensity: 0.8 })); ember.scale.setScalar(0.045); ember.position.z = 0.13; m.add(ember);
      break;
    }
    case 'balloon': m = new THREE.Mesh(projGeo.balloon, M('#4cc9f0', { roughness: 0.2, emissive: '#0077b6', emissiveIntensity: 0.25 })); break;
    case 'tennisball': {
      m = new THREE.Group();
      const ball = new THREE.Mesh(projGeo.tennisball, M('#c8ed54', { roughness: 0.55 }));
      const seam = new THREE.Mesh(tennisSeamGeometry, M('#f4f6df'));
      seam.rotation.x = Math.PI / 2; m.add(ball, seam);
      break;
    }
    case 'chicken': m = weaponMesh('frango'); break;
    case 'water': m = new THREE.Mesh(projGeo.balloon, M('#7fdbff', { transparent: true, opacity: 0.8, roughness: 0.1, emissive: '#00b4d8', emissiveIntensity: 0.3 })); break;
    case 'bubble': m = new THREE.Mesh(projGeo.balloon, M('#e0fbff', { transparent: true, opacity: 0.6, roughness: 0.05, emissive: '#90e0ef', emissiveIntensity: 0.3 })); break;
    case 'ink': m = new THREE.Mesh(projGeo.fizz, M('#3c1361', { roughness: 0.4 })); break;
    case 'light': m = new THREE.Mesh(projGeo.fizz, M(pick(['#ff4fd8', '#4cc9f0', '#ffd166', '#7bf1a8']), { emissive: '#ffffff', emissiveIntensity: 0.55 })); break;
    case 'divering': m = new THREE.Mesh(projGeo.ring, M(pick(['#ff6b6b', '#ffd166', '#06d6a0', '#4cc9f0']))); break;
    case 'heart': {
      m = new THREE.Group(); const mat = M('#ff3c8e', { emissive: '#ff3c8e', emissiveIntensity: 0.45 });
      for (const s of [-1, 1]) { const lobe = new THREE.Mesh(projGeo.balloon, mat); lobe.scale.setScalar(0.55); lobe.position.set(s * 0.42, 0.2, 0); m.add(lobe); }
      const tip = new THREE.Mesh(SG.cone, mat); tip.scale.set(0.78, 0.85, 0.45); tip.rotation.x = Math.PI; tip.position.y = -0.38; m.add(tip);
      break;
    }
    case 'stinger': {
      m = new THREE.Group();
      const tip = new THREE.Mesh(SG.cone, M('#252525')); tip.scale.set(0.35, 1.3, 0.35); tip.rotation.x = Math.PI / 2; tip.position.z = 0.4; m.add(tip);
      const base = new THREE.Mesh(SG.sph, M('#f7c948', { emissive: '#ffbe0b', emissiveIntensity: 0.35 })); base.scale.set(0.4, 0.4, 0.55); m.add(base);
      break;
    }
    case 'bigball': m = new THREE.Mesh(ballGeo, ballMat); break;
    case 'ball': m = new THREE.Mesh(ballGeo, ballMat); break;
    case 'pad': m = weaponMesh('controle'); break;
    case 'shell': m = buildShell(); break;
    case 'board': m = weaponMesh('placa'); break;
    case 'fireball': {
      m = new THREE.Group();
      const core = new THREE.Mesh(projGeo.balloon, M('#fff3bf', { emissive: '#ffd43b', emissiveIntensity: 1 })); core.scale.setScalar(0.62); m.add(core);
      const shell = new THREE.Mesh(projGeo.balloon, M('#ff6b1a', { emissive: '#ff4500', emissiveIntensity: 0.85, transparent: true, opacity: 0.72 })); m.add(shell);
      for (let i = 0; i < 4; i++) { const lick = new THREE.Mesh(SG.cone, M('#ff922b', { emissive: '#ff6a00', emissiveIntensity: 0.9 })); lick.scale.set(0.38, 0.85, 0.38); lick.position.set(Math.sin(i * 1.57) * 0.55, 0.35, Math.cos(i * 1.57) * 0.55); lick.rotation.set(Math.cos(i * 1.57) * 0.6, 0, -Math.sin(i * 1.57) * 0.6); m.add(lick); }
      break;
    }
    default: m = new THREE.Mesh(projGeo.pebble, M('#fff'));
  }
  if (kind === 'pad' || kind === 'board') m.scale.setScalar(r * 2.4);
  else if (kind !== 'cigarette') m.scale.setScalar(r * (kind === 'chicken' ? 1.28 : 1));
  m.castShadow = true; m.userData.pk = [kind, r]; scene.add(m); return m;
}
function spawnProj(o) {
  const pr = Object.assign({ y: 0.8, life: 1, pierce: 0, bounce: 0, hit: new Set(), hitAt: new Map(), knock: 2, t: 0, dead: false, layer: currentFxLayer() }, o);
  pr.mesh = projMesh(pr.kind, pr.r); pr.mesh.position.set(pr.x, pr.y, pr.z); projs.push(pr); netMirrorProj(pr); return pr;
}
function updateProjs(dt) {
  for (let i = projs.length - 1; i >= 0; i--) {
    const pr = projs[i]; fxLayer = pr.layer;
    if (!pr.dead) {
      pr.t += dt; pr.life -= dt; pr.x += pr.vx * dt; pr.z += pr.vz * dt;
      if (pr.life <= 0) pr.dead = true;
      if (pr.kind === 'cigarette' && Math.random() < 0.75) particle(pr.x, pr.y + 0.08, pr.z, rand(-0.3, 0.3), 0.6, rand(-0.3, 0.3), '#b9b4ac', 0.07, 0.3, -0.5);
      // Player shots smash pots and crates on the way.
      if (pr.owner === 'p' && !pr.ghost && !pr.dead && hitBreakablesCircle(pr.x, pr.z, pr.r + 0.1) && pr.kind !== 'tennisball' && pr.pierce-- <= 0) pr.dead = true;
      const pp = { x: pr.x, z: pr.z }; const n = projectileCollide(pp, Math.min(pr.r, 0.4));
      if (n) {
        const ricochet = ricochetVelocity(pr.vx, pr.vz, n.x, n.z, pr.bounce);
        pr.x = pp.x; pr.z = pp.z;
        if (ricochet.type === 'bounce') {
          pr.vx = ricochet.vx; pr.vz = ricochet.vz; pr.bounce = ricochet.remaining; pr.hit.clear();
          if (pr.kind === 'shell') { AudioSys.sfx('shell', pr.x); burst(pr.x, 0.5, pr.z, ['#2fb344', '#fff4d6', '#ffffff'], 8, 4, 0.15, 0.35); addShake(0.08); }
        } else if (ricochet.type === 'exhausted') { pr.dead = true; burst(pr.x, pr.y, pr.z, pr.burning || pr.kind === 'fireball' ? '#ff7b32' : pr.kind === 'shell' ? ['#2fb344', '#fff4d6'] : '#e9dcc3', pr.kind === 'shell' ? 12 : 6, 3, 0.14, 0.35); }
      }
      if (!pr.dead && !pr.ghost) {
        if (pr.owner === 'b') { if (brAuthority()) brBotProjHits(pr); }
        else if (pr.owner === 'p') {
          for (const e of enemies) {
            if (e.dead || e.spawning || pr.hit.has(e) || !onLayer(e, pr.layer) || pr.t - (pr.hitAt.get(e) ?? -Infinity) < 0.28) continue;
            const dx = e.pos.x - pr.x, dz = e.pos.z - pr.z, rr = e.r + pr.r;
            if (dx * dx + dz * dz < rr * rr) {
              pr.hit.add(e); pr.hitAt.set(e, pr.t);
              // Hero-power shots (Luigi's shells) reach every pool layer and follow the power caps.
              const wasPower = heroPowerHit; heroPowerHit = wasPower || !!pr.power;
              try { playerHit(e, pr.dmg * (pr.burning ? 1.75 : 1), pr.source, { knock: pr.knock, kx: pr.vx, kz: pr.vz }); } finally { heroPowerHit = wasPower; }
              if (pr.kind === 'chicken') serveChicken(e);
              if (pr.burnDps && !e.dead) { applyBurn(e, pr.burnDps); burst(pr.x, pr.y, pr.z, ['#ff6b1a', '#ffd43b', '#e63946'], 6, 3, 0.14, 0.35); }
              if (pr.kind === 'shell') { AudioSys.sfx('kick', e.pos.x); addShake(0.06); }
              burst(pr.x, pr.y, pr.z, pr.kind === 'fizz' ? ['#7a4419', '#f6ead2'] : '#ffffff', 3, 2.5, 0.12, 0.25);
              if (pr.pierce-- <= 0 && pr.kind !== 'tennisball') { pr.dead = true; break; }
            }
          }
        } else forPlayers(() => {
          if (!player.alive || pr.dead) return;
          const dx = player.pos.x - pr.x, dz = player.pos.z - pr.z, rr = player.r * 0.85 + pr.r;
          if (dx * dx + dz * dz < rr * rr && hurtPlayer(pr.dmg, pr.x, pr.z, pool.active ? pr.layer : undefined) && pr.kind !== 'bigball') { pr.dead = true; netCutProj(pr); }
        });
      }
      if (pr.kind === 'bigball') { pr.y = pr.r + Math.abs(Math.sin(pr.t * 4)) * 1.2; pr.mesh.rotation.x += dt * 6; pr.mesh.rotation.z += dt * 3; }
      else if (pr.kind === 'fireball') {
        // Hops along the ground like a fire flower shot, shedding flames.
        pr.y = pr.r + Math.abs(Math.sin(pr.t * 11)) * 0.55; pr.mesh.rotation.x += dt * 14;
        if (Math.random() < 0.8) particle(pr.x + rand(-0.12, 0.12), pr.y, pr.z + rand(-0.12, 0.12), rand(-0.4, 0.4), rand(1, 2.2), rand(-0.4, 0.4), pick(['#ff6b1a', '#ffd43b', '#e63946', '#fff3bf']), pr.r * 0.55, 0.3, 1);
      } else if (pr.kind === 'shell') {
        pr.mesh.rotation.y += dt * 16;
        if (Math.random() < 0.5) particle(pr.x + rand(-0.3, 0.3), 0.2, pr.z + rand(-0.3, 0.3), 0, 0.8, 0, pick(['#8ce99a', '#2fb344', '#ffffff']), 0.1, 0.35, -1);
      }
      else if (pr.kind === 'stinger') pr.mesh.rotation.y = Math.atan2(pr.vx, pr.vz);
      else pr.mesh.rotation.y += dt * 12;
      if (pr.kind === 'tennisball' && pr.burning && Math.random() < 0.85) particle(pr.x, pr.y, pr.z, rand(-0.5, 0.5), 1.2, rand(-0.5, 0.5), pick(['#ff7b32', '#ffd166', '#d62828']), 0.12, 0.35, -2);
      pr.mesh.position.set(pr.x, pr.y + layerOffset(pr.layer), pr.z);
    }
    function serveChicken(e) {
      if (e.dead) return;
      e.st.poison = Math.max(e.st.poison, 3);
      e.st.poisonDps = Math.max(e.st.poisonDps, 5);
      e.st.food = Math.max(e.st.food, 0.7);
      e.st.stun = Math.max(e.st.stun, 0.7);
      if (!e.data.mealMesh) {
        const meal = weaponMesh('frango'); meal.scale.setScalar(0.42); meal.position.set(0, 1.75, 0.18);
        e.root.add(meal); e.data.mealMesh = meal;
      }
    }
    if (pr.dead) { scene.remove(pr.mesh); projs.splice(i, 1); }
  }
  fxLayer = null;
}
function lob(o) {
  const l = Object.assign({ t: 0, h: 3, y0: 1, layer: currentFxLayer() }, o); if (l.mesh && !l.mesh.parent) scene.add(l.mesh); lobs.push(l); netMirrorLob(l); return l;
}
function updateLobs(dt) {
  for (let i = lobs.length - 1; i >= 0; i--) {
    const l = lobs[i]; l.t += dt; const k = Math.min(1, l.t / l.dur);
    const x = lerp(l.fromX, l.toX, k), z = lerp(l.fromZ, l.toZ, k), y = lerp(l.y0, 0.3, k) + l.h * 4 * k * (1 - k);
    if (l.mesh) {
      l.mesh.position.set(x, y + layerOffset(l.layer), z);
      if (l.mesh.userData.kaiserCan) l.mesh.rotation.y += dt * 1.5;
      else l.mesh.rotation.x += dt * 8;
    }
    if (l.trail && Math.random() < 0.6) withLayer(l.layer, () => particle(x, y, z, 0, 0.5, 0, l.trail, 0.15, 0.4, 0));
    if (k >= 1) {
      if (l.mesh && !l.keep) { scene.remove(l.mesh); disposeOwn(l.mesh); }
      lobs.splice(i, 1); withLayer(l.layer, () => l.onLand(l.toX, l.toZ));
    }
  }
}
function aimTarget(maxD) {
  const p = player; let tx = mouse.world.x, tz = mouse.world.z;
  // Stick aiming has no cursor: lob towards the enemy inside the aim cone, or a fixed distance ahead.
  if (lastAimSource !== 'mouse' && (touch.on || gamepad.connected)) {
    const a = aimAngle(); let best = null, bd = Infinity;
    for (const e of enemies) {
      if (e.dead || e.spawning || e.def.dummy && game.state !== 'hub') continue;
      const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, d = Math.hypot(dx, dz);
      if (d > maxD || Math.abs(angDiff(a, Math.atan2(dx, dz))) > 0.5) continue;
      if (d < bd) { bd = d; best = e; }
    }
    if (best) { tx = best.pos.x; tz = best.pos.z; }
    else { tx = p.pos.x + Math.sin(a) * maxD * 0.7; tz = p.pos.z + Math.cos(a) * maxD * 0.7; }
  }
  const dx = tx - p.pos.x, dz = tz - p.pos.z, d = Math.hypot(dx, dz);
  if (d > maxD) { tx = p.pos.x + dx / d * maxD; tz = p.pos.z + dz / d * maxD; }
  return { x: clamp(tx, -W + 0.5, W - 0.5), z: clamp(tz, -D + 0.5, D - 0.5) };
}
function castTrompo() {
  const p = player; const t = aimTarget(9);
  const m = trompoMesh(); m.scale.setScalar(1.3); scene.add(m);
  AudioSys.sfx('swing');
  lob({ fromX: p.pos.x, fromZ: p.pos.z, toX: t.x, toZ: t.z, dur: 0.35, h: 2, mesh: m, keep: true, onLand: (x, z) => {
    trompos.push({ x, z, t: 0, dur: 3, tick: 0, mesh: m, r: 2.1, layer: player.layer }); AudioSys.sfx('spin'); burst(x, 0.2, z, '#efe3c8', 8, 3, 0.2, 0.4);
  } });
}
function updateTrompos(dt) {
  for (let i = trompos.length - 1; i >= 0; i--) {
    const tr = trompos[i]; tr.t += dt; tr.tick -= dt;
    tr.mesh.position.set(tr.x + Math.sin(tr.t * 9) * 0.06, 0.48 + layerOffset(tr.layer), tr.z + Math.cos(tr.t * 9) * 0.06);
    tr.mesh.rotation.set(Math.sin(tr.t * 5) * 0.12, tr.mesh.rotation.y + dt * 28, 0);
    if (Math.random() < 0.5) { const a = Math.random() * TAU; particle(tr.x + Math.sin(a) * tr.r * 0.8, 0.1, tr.z + Math.cos(a) * tr.r * 0.8, Math.cos(a) * 3, 0.6, -Math.sin(a) * 3, '#efe3c8', 0.14, 0.35, -2); }
    const pull = P('chiclete_trompo');
    for (const e of enemies) {
      if (e.dead || e.spawning || !onLayer(e, tr.layer)) continue;
      const dx = tr.x - e.pos.x, dz = tr.z - e.pos.z, d = Math.hypot(dx, dz);
      if (pull && d < 5 && d > 0.6 && !e.def.heavy) { e.kb.x += dx / d * dt * 22; e.kb.z += dz / d * dt * 22; }
      if (tr.tick <= 0 && d < tr.r + e.r) playerHit(e, 6, 'cast', { knock: 0.4 });
    }
    if (tr.tick <= 0) { tr.tick = 0.25; hitBreakablesCircle(tr.x, tr.z, tr.r); }
    if (tr.t >= tr.dur) {
      if (P('totes_trompo')) explode(tr.x, tr.z, 3, P('totes_trompo'), 'totes', '#ffb703');
      burst(tr.x, 0.4, tr.z, ['#e9c46a', '#d62828'], 8, 3, 0.2, 0.5);
      scene.remove(tr.mesh); trompos.splice(i, 1);
    }
  }
}

// ================= weapons =================
function tennisRacketAttack(special = false) {
  const p = player;
  let nearby = null, nearest = 1.9;
  for (const pr of projs) {
    if (pr.dead || pr.kind !== 'tennisball' || pr.owner !== 'p') continue;
    const distance = Math.hypot(pr.x - p.pos.x, pr.z - p.pos.z);
    if (distance < nearest) { nearby = pr; nearest = distance; }
  }
  if (nearby) {
    nearby.vx = Math.sin(p.face) * 25; nearby.vz = Math.cos(p.face) * 25;
    nearby.burning = true;
    nearby.life = Math.max(nearby.life, 2.4); nearby.hit.clear();
    AudioSys.sfx('swing'); burst(nearby.x, nearby.y, nearby.z, ['#ff7b32', '#ffd166'], 12, 4, 0.17, 0.45);
    return special ? 1.0 : 0.24;
  }
  spawnProj({
    owner: 'p', kind: 'tennisball', x: p.pos.x + Math.sin(p.face) * 0.65, z: p.pos.z + Math.cos(p.face) * 0.65,
    y: 0.9, vx: Math.sin(p.face) * 25, vz: Math.cos(p.face) * 25, r: 0.24,
    dmg: special ? 20 : 15, source: special ? 'special' : 'attack', life: 2.4, bounce: 3, pierce: 99, knock: 2.2,
  });
  AudioSys.sfx('shoot');
  p.swingT = 0.14; p.swingSide = 1;
  return special ? 1.0 : 0.24;
}
// Fishing rod: Castlevania-style whip. The line shoots straight out from the rod tip, hits everything
// along it once and is pulled back. The special casts farther and reels the first light enemy in.
const WHIP = {
  attack: { len: 5.6, dmg: 20, width: 0.42, knock: 2.6, windup: 0.08, extend: 0.07, hold: 0.07, retract: 0.1, cd: 0.42 },
  special: { len: 8.6, dmg: 28, width: 0.5, knock: 0, windup: 0.13, extend: 0.1, hold: 0.09, retract: 0.18, cd: 1.3 },
};
function fishingWhip(special) {
  const p = player, o = special ? WHIP.special : WHIP.attack, angle = p.face, dx = Math.sin(angle), dz = Math.cos(angle);
  const dur = o.windup + o.extend + o.hold + o.retract, activeEnd = o.windup + o.extend + o.hold;
  p.whipT = p.whipDur = dur; p.whipWindup = o.windup / dur;
  p.aimLock = Math.max(p.aimLock, activeEnd); p.atkSlow = Math.max(p.atkSlow, activeEnd);
  const tip = p.wMesh?.userData.tip, bobber = p.wMesh?.userData.bobber;
  const g = new THREE.Group();
  const line = new THREE.Mesh(SG.box, basicMat('#f4f7fb', 0.95));
  const hook = new THREE.Mesh(SG.sph, basicMat(special ? '#ffd166' : '#e63946', 1)); hook.scale.setScalar(special ? 0.2 : 0.16);
  // Flat streak on the ground showing the reach and width of the crack (like the gloves' arc indicator).
  const streakMat = basicMat(special ? '#ffd166' : '#ffffff', 0.32), streak = new THREE.Mesh(SG.box, streakMat);
  g.add(line, hook, streak); g.visible = false;
  const hit = new Set(), hitProps = new Set(), start = new THREE.Vector3(), end = new THREE.Vector3();
  let hooked = null, cracked = false;
  AudioSys.sfx('swing');
  addFx(g, dur, (fx) => {
    const t = fx.t - o.windup;
    const len = t <= 0 ? 0 : t < o.extend ? o.len * t / o.extend : t < o.extend + o.hold ? o.len : o.len * Math.max(0, 1 - (t - o.extend - o.hold) / o.retract);
    if (tip) tip.getWorldPosition(start); else start.set(p.pos.x + dx * 0.9, 1.2, p.pos.z + dz * 0.9);
    end.set(p.pos.x + dx * (0.9 + len), 0.85, p.pos.z + dz * (0.9 + len));
    if (hooked && !hooked.dead) end.set(hooked.pos.x, 0.9, hooked.pos.z);
    const out = len > 0.05;
    g.visible = out; if (bobber) bobber.visible = !out;
    if (!out) return;
    line.position.copy(start).add(end).multiplyScalar(0.5); line.lookAt(end);
    line.scale.set(0.065, 0.065, Math.max(0.05, start.distanceTo(end))); hook.position.copy(end);
    streak.position.set(p.pos.x + dx * (0.9 + len) / 2, 0.07, p.pos.z + dz * (0.9 + len) / 2); streak.rotation.set(0, angle, 0);
    streak.scale.set(o.width * 2, 0.02, 0.9 + len); streakMat.opacity = fx.t > activeEnd ? 0.32 * Math.max(0, 1 - (fx.t - activeEnd) / o.retract) : 0.32;
    if (fx.t > activeEnd) return;
    if (!cracked && t >= o.extend) { cracked = true; AudioSys.sfx('whip'); burst(end.x, end.y, end.z, ['#ffffff', '#90e0ef'], 6, 3, 0.1, 0.25); }
    const ex = p.pos.x + dx * (0.9 + len), ez = p.pos.z + dz * (0.9 + len);
    hitBreakablesSegment(p.pos.x, p.pos.z, ex, ez, o.width, hitProps);
    const fresh = [];
    for (const e of enemies) {
      if (e.dead || e.spawning || hit.has(e) || !onLayer(e) || segmentDistance(e.pos.x, e.pos.z, p.pos.x, p.pos.z, ex, ez) > o.width + e.r) continue;
      hit.add(e); fresh.push(e);
    }
    fresh.sort((a, b) => Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) - Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z));
    for (const e of fresh) {
      playerHit(e, o.dmg, special ? 'special' : 'attack', { knock: o.knock, kx: dx, kz: dz });
      burst(e.pos.x, 0.9, e.pos.z, ['#ffffff', '#90e0ef'], 4, 2.5, 0.1, 0.25);
      if (special && !hooked && !e.dead && !e.def.heavy) {
        // Fisgada: reel the fish in, stopping just in front of Ber.
        hooked = e; stunEnemy(e, 0.8); AudioSys.sfx('reel');
        const ddx = p.pos.x - e.pos.x, ddz = p.pos.z - e.pos.z, d = Math.hypot(ddx, ddz) || 1, pull = Math.max(0, d - 1.4) * 7;
        e.kb.x = ddx / d * pull; e.kb.z = ddz / d * pull;
        floatText(e.pos.x, 2 + e.r, e.pos.z, 'FISGADO!', 'info');
      }
    }
    for (const pr of projs) {
      if (pr.owner !== 'e' || pr.dead || pr.kind === 'bigball' || !onLayer(pr)) continue;
      if (segmentDistance(pr.x, pr.z, p.pos.x, p.pos.z, ex, ez) < o.width + pr.r) { pr.dead = true; netCutProj(pr); burst(pr.x, pr.y, pr.z, '#ffffff', 5, 3, 0.12, 0.3); }
    }
    if (fresh.length) { hitstop = Math.max(hitstop, 0.03); addShake(0.1); }
  }, () => { if (bobber) bobber.visible = true; });
  return o.cd;
}
// Luigi's fire flower: fireballs hop out of the bloom and set whoever they touch on fire.
function shootFireball(angle, big) {
  const p = player, tip = p.wMesh?.userData.tip, at = new THREE.Vector3();
  if (tip && p.wMesh.visible) tip.getWorldPosition(at); else at.set(p.pos.x + Math.sin(angle) * 0.7, 0.9, p.pos.z + Math.cos(angle) * 0.7);
  const speed = big ? 16 : 17.5;
  spawnProj({
    owner: 'p', kind: 'fireball', x: at.x, z: at.z, y: 0.6, vx: Math.sin(angle) * speed, vz: Math.cos(angle) * speed, r: big ? 0.34 : 0.25,
    dmg: big ? 16 : 11, source: big ? 'special' : 'attack', life: big ? 1.35 : 1.15, bounce: 1, pierce: big ? 1 : 0, knock: big ? 2 : 1.3, burnDps: big ? 9 : 6,
  });
  burst(at.x, at.y, at.z, ['#ff6b1a', '#ffd43b', '#fff3bf'], big ? 7 : 4, 2.5, 0.12, 0.25);
}
// Shadow Pedro's circuit board: a boomerang on a curved loop (see circuitBoardPoint). The special throws two mirrored ones.
const BOARD_THROW = {
  attack: { len: CIRCUIT_PATH.len, width: CIRCUIT_PATH.width, dur: CIRCUIT_PATH.dur, out: 15, back: 12, shock: 6 },
  special: { len: 9.6, width: 3.4, dur: 1.25, out: 22, back: 16, shock: 10 },
};
function throwBoard(sign, special) {
  const p = player, o = special ? BOARD_THROW.special : BOARD_THROW.attack;
  const mesh = weaponMesh('placa'); mesh.scale.setScalar(1.35); ownMaterials(mesh); scene.add(mesh);
  const b = { mesh, sign, o, special, main: !special, u: 0, lx: p.pos.x, lz: p.pos.z, face: p.face, x: p.pos.x, z: p.pos.z, vx: 0, vz: 0, hit: new Set(), back: false, homing: false, spin: 0 };
  mesh.position.set(b.x, 1, b.z);
  p.boards.push(b);
  AudioSys.sfx('swing'); burst(b.x, 1, b.z, ['#2b8a3e', '#e0b84a', '#4cc9f0'], 6, 2.5, 0.1, 0.3);
}
function updateBoards(dt) {
  const p = player;
  for (let i = p.boards.length - 1; i >= 0; i--) {
    const b = p.boards[i], o = b.o, px = b.x, pz = b.z;
    b.u += dt / o.dur; b.spin += dt * 22;
    if (!b.homing) {
      const pt = circuitBoardPoint(b.u, b.sign, o), fx = Math.sin(b.face), fz = Math.cos(b.face), sx = Math.cos(b.face), sz = -Math.sin(b.face);
      // On the way back the loop bends towards wherever the thrower is now.
      const k = Math.max(0, b.u * 2 - 1), pull = k * k * (3 - 2 * k), ox = lerp(b.lx, p.pos.x, pull), oz = lerp(b.lz, p.pos.z, pull);
      const next = { x: ox + fx * pt.f + sx * pt.s, z: oz + fz * pt.f + sz * pt.s };
      if (projectileCollide(next, 0.3) || hitBreakablesCircle(next.x, next.z, 0.45) && !b.back) { b.homing = true; if (!b.back) { b.back = true; b.hit.clear(); } burst(next.x, 1, next.z, ['#4cc9f0', '#ffffff'], 6, 3, 0.1, 0.3); AudioSys.sfx('zap', next.x); }
      b.x = next.x; b.z = next.z;
      if (!b.back && b.u >= 0.5) { b.back = true; b.hit.clear(); }
      if (b.u >= 1) b.homing = true;
    } else {
      const dx = p.pos.x - b.x, dz = p.pos.z - b.z, d = Math.hypot(dx, dz) || 1, step = Math.min(d, 26 * dt);
      b.x += dx / d * step; b.z += dz / d * step;
    }
    b.vx = (b.x - px) / Math.max(dt, 1e-4); b.vz = (b.z - pz) / Math.max(dt, 1e-4);
    b.mesh.position.set(b.x, 1 + Math.sin(b.spin * 0.35) * 0.08 + layerOffset(p.layer), b.z);
    b.mesh.rotation.set(Math.sin(b.spin * 0.2) * 0.25, b.spin, 0);
    if (Math.random() < 0.7) particle(b.x + rand(-0.2, 0.2), 1, b.z + rand(-0.2, 0.2), rand(-1, 1), rand(-0.5, 1), rand(-1, 1), pick(['#4cc9f0', '#ffffff', '#8ce99a', '#e0b84a']), rand(0.05, 0.1), 0.25, 0, 0);
    // Swept hit test along this frame's path, like the controller.
    const segX = b.x - px, segZ = b.z - pz, lenSq = segX * segX + segZ * segZ;
    for (const e of enemies) {
      if (e.dead || e.spawning || b.hit.has(e) || !onLayer(e)) continue;
      const along = lenSq ? clamp(((e.pos.x - px) * segX + (e.pos.z - pz) * segZ) / lenSq, 0, 1) : 0;
      if (Math.hypot(e.pos.x - (px + segX * along), e.pos.z - (pz + segZ * along)) >= e.r + 0.45) continue;
      b.hit.add(e);
      playerHit(e, b.back ? o.back : o.out, b.special ? 'special' : 'attack', { knock: 2.4, kx: b.vx, kz: b.vz });
      if (!e.dead) applyShock(e, o.shock);
      AudioSys.sfx('zap', e.pos.x);
      burst(e.pos.x, 1, e.pos.z, ['#4cc9f0', '#ffffff', '#ffd43b'], 7, 4, 0.1, 0.3);
    }
    if (b.homing && Math.hypot(p.pos.x - b.x, p.pos.z - b.z) < 0.75) {
      scene.remove(b.mesh); disposeOwn(b.mesh); p.boards.splice(i, 1);
      AudioSys.sfx('coinPick', p.pos.x);
    }
  }
  weaponVisible(p.wMesh, !p.boards.some((b) => b.main) && p.introT <= 0);
}
// Matheus' molotov: the bottle shatters into a pool of fire that keeps burning whoever stands in it.
const MOLOTOV = { attack: { r: 2.2, dur: 2.6, hit: 12, dps: 7 }, special: { r: 2.5, dur: 3.0, hit: 16, dps: 9 } };
function throwMolotov(tx, tz, special, flight = 0.62) {
  const p = player, o = special ? MOLOTOV.special : MOLOTOV.attack, mesh = weaponMesh('whisky');
  mesh.scale.setScalar(1.15);
  lob({ fromX: p.pos.x, fromZ: p.pos.z, toX: tx, toZ: tz, dur: flight, h: 3.8, y0: 1.2, mesh, trail: '#ff8c1a', onLand: (x, z) => {
    AudioSys.sfx('glass', x); AudioSys.sfx('fire', x);
    burst(x, 0.5, z, ['#7a3d12', '#f1f3f5', '#c08457'], 10, 5, 0.1, 0.4, -14, 3);
    burst(x, 0.4, z, ['#ff6b1a', '#ffd43b', '#e63946'], 18, 5, 0.22, 0.5, -4, 5);
    firePool(x, z, o.r, o.dur, o.hit, o.dps, special ? 'special' : 'attack');
  } });
  teleCircle(tx, tz, o.r, flight, '#ff8c1a');
}
const _fireRing = new THREE.RingGeometry(0.72, 1, 36).rotateX(-Math.PI / 2); _fireRing.userData.shared = true;
const _fireCone = new THREE.ConeGeometry(0.22, 0.75, 6); _fireCone.userData.shared = true;
// Burning pool on the ground. Replays on the other machines are only the picture: damage stays with the thrower.
// A pool with no damage (a battle royale bot's bottle, which deals its own) is only the picture everywhere.
function firePool(x, z, r, dur, hit, dps, source) {
  if (netFx('firePool', arguments)) return;
  const owner = !net.replaying && (hit > 0 || dps > 0), layer = currentFxLayer();
  const g = new THREE.Group(); g.position.set(x, 0.06, z);
  const glowMat = basicMat('#ff6b1a', 0.5), ringMat = basicMat('#ffd43b', 0.75), flameMat = new THREE.MeshBasicMaterial({ color: '#ff8c1a', transparent: true, opacity: 0.85, depthWrite: false });
  glowMat.blending = THREE.AdditiveBlending; ringMat.blending = THREE.AdditiveBlending;
  const glow = new THREE.Mesh(circGeo, glowMat); glow.scale.setScalar(0.2); g.add(glow);
  const ring = new THREE.Mesh(_fireRing, ringMat); ring.scale.setScalar(0.2); ring.position.y = 0.02; g.add(ring);
  const flames = [];
  for (let i = 0; i < 9; i++) {
    const f = new THREE.Mesh(_fireCone, flameMat), a = i * 2.4, d = i ? Math.sqrt(i / 9) * r * 0.82 : 0;
    f.position.set(Math.sin(a) * d, 0.3, Math.cos(a) * d); f.userData.ph = Math.random() * 9; g.add(f); flames.push(f);
  }
  let tick = 0, first = true;
  addFx(g, dur, (fx, step) => {
    const grow = Math.min(1, fx.t / 0.18), fade = Math.min(1, (fx.dur - fx.t) / 0.4);
    glow.scale.setScalar(r * grow); ring.scale.setScalar(r * grow * (1 + Math.sin(fx.t * 9) * 0.03));
    glowMat.opacity = 0.42 * fade + Math.sin(fx.t * 23) * 0.05; ringMat.opacity = 0.7 * fade;
    for (const f of flames) { const k = 0.6 + Math.abs(Math.sin(fx.t * 11 + f.userData.ph)) * 0.7; f.scale.set(grow * fade, k * grow * fade, grow * fade); f.position.y = 0.3 * k * fade; }
    flameMat.opacity = 0.85 * fade;
    if (Math.random() < 0.9) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * r; particle(x + Math.sin(a) * d, 0.2, z + Math.cos(a) * d, rand(-0.3, 0.3), rand(2, 3.5), rand(-0.3, 0.3), pick(['#ff6b1a', '#ffd43b', '#e63946', '#fff3bf']), rand(0.1, 0.2), rand(0.3, 0.55), 1.5); }
    if (Math.random() < 0.12) particle(x + rand(-r, r) * 0.5, 1.2, z + rand(-r, r) * 0.5, 0, 1.2, 0, '#6c757d', 0.22, 0.7, 0.5);
    if (!owner || (tick -= step) > 0) return;
    tick = 0.25;
    withLayer(layer, () => {
      hitBreakablesCircle(x, z, r);
      for (const e of enemies) {
        if (e.dead || e.spawning || !onLayer(e, layer) || Math.hypot(e.pos.x - x, e.pos.z - z) > r + e.r) continue;
        if (first) playerHit(e, hit, source, { knock: 1.5, kx: e.pos.x - x, kz: e.pos.z - z });
        if (!e.dead) applyBurn(e, dps);
      }
    });
    first = false;
  });
}
const WEAPONS = {
  // Empty hands: how everyone lands in the battle royale. Not a real weapon (hidden from stands, lobbies and loot):
  // the attack button throws a weak punch (BR_PUNCH) until a weapon is picked up from the ground, a chest or a supply crate.
  nada: {
    name: 'Sem arma', icon: '✋', hidden: true,
    desc: 'Mãos vazias: soco fraco e curto. Pegue uma arma no chão, num Baú Viking ou na caixa da Volvo.',
    attack() {
      const p = player, P = BR_PUNCH;
      meleeArc(P.range, P.arc, P.dmg, 'attack', P.knock, 0);
      swingArc(p.pos.x, p.pos.z, p.face, P.range, P.arc, '#f1f3f5', 0.22);
      p.swingT = 0.13; p.swingSide = p.combo % 2 ? -1 : 1; p.combo = (p.combo + 1) % 2; p.comboT = 0.5;
      AudioSys.sfx('punch'); lunge(1.6);
      if (game.time - (p.noWeaponT || 0) > 6) { p.noWeaponT = game.time; floatText(p.pos.x, 2.4, p.pos.z, '👊 soco fraco: pegue uma arma!', 'info'); }
      return P.cd;
    },
    special() { return WEAPONS.nada.attack(); },
  },
  bola: {
    name: 'Bola de Futebol', icon: '⚽',
    desc: 'Chute que quica nas paredes e volta pro pé. Clique de novo para chamar a bola. <b>Especial:</b> Bicicleta — salto com impacto em área.',
    init() {
      const m = new THREE.Mesh(ballGeo, ballMat); m.scale.setScalar(0.28); m.castShadow = true; scene.add(m);
      player.ball = { mesh: m, state: 'held', vx: 0, vz: 0, x: player.pos.x, z: player.pos.z, y: 0.28, t: 0, bounces: 0, hit: new Set() };
    },
    attack() {
      const b = player.ball, p = player;
      if (b.state === 'held') {
        const a = p.face; b.state = 'fly'; b.x = p.pos.x + Math.sin(a) * 0.6; b.z = p.pos.z + Math.cos(a) * 0.6;
        b.vx = Math.sin(a) * 25; b.vz = Math.cos(a) * 25; b.t = 0; b.bounces = 3; b.hit.clear();
        AudioSys.sfx('kick'); p.legKick = 0.15; return 0.22;
      }
      if (b.state === 'fly' && b.t > 0.12) { b.state = 'ret'; b.hit.clear(); }
      return 0.1;
    },
    special() {
      const p = player; p.jumpT = p.jumpDur = 0.42; p.aimLock = 0.5; AudioSys.sfx('dash');
      later(0.42, () => {
        if (!p.alive) return;
        meleeArc(3.5, TAU, 34, 'special', 10); shockRing(p.pos.x, p.pos.z, 3.8, 0.3, '#ffffff');
        burst(p.pos.x, 0.2, p.pos.z, '#efe3c8', 20, 7, 0.3, 0.5, -6, 3); addShake(0.45); AudioSys.sfx('boom');
      });
      return 1.5;
    },
    update(dt) {
      const b = player.ball, p = player; if (!b) return;
      if (b.state === 'held') {
        const a = p.root.rotation.y; b.x = p.pos.x + Math.sin(a) * 0.6; b.z = p.pos.z + Math.cos(a) * 0.6; b.y = 0.28 + p.yOff;
        b.mesh.rotation.x += Math.hypot(p.vel.x, p.vel.z) * dt * 3;
      } else {
        b.t += dt;
        if (b.state === 'fly') {
          b.x += b.vx * dt; b.z += b.vz * dt;
          if (hitBreakablesCircle(b.x, b.z, 0.4)) { b.state = 'ret'; b.hit.clear(); }
          const pp = { x: b.x, z: b.z }; const n = projectileCollide(pp, 0.3);
          if (n) {
            b.x = pp.x; b.z = pp.z; const dot = b.vx * n.x + b.vz * n.z; if (dot < 0) { b.vx -= 2 * dot * n.x; b.vz -= 2 * dot * n.z; }
            b.bounces--; b.hit.clear(); AudioSys.sfx('kick'); burst(b.x, 0.3, b.z, '#ffffff', 4, 2, 0.12, 0.3);
            if (b.bounces < 0) b.state = 'ret';
          }
          if (b.t > 1.3) b.state = 'ret';
        } else {
          const dx = p.pos.x - b.x, dz = p.pos.z - b.z, d = Math.hypot(dx, dz);
          if (d < 0.9) b.state = 'held';
          else { b.vx = dx / d * 28; b.vz = dz / d * 28; b.x += b.vx * dt; b.z += b.vz * dt; }
        }
        b.y = 0.35 + Math.abs(Math.sin(b.t * 9)) * 0.45; b.mesh.rotation.x += dt * 20; b.mesh.rotation.z += dt * 7;
        if (Math.random() < 0.4) particle(b.x, b.y, b.z, 0, 0.3, 0, '#ffffff', 0.1, 0.25, 0);
        for (const e of enemies) {
          if (e.dead || e.spawning || b.hit.has(e) || !onLayer(e)) continue;
          if (Math.hypot(e.pos.x - b.x, e.pos.z - b.z) < e.r + 0.4) { b.hit.add(e); playerHit(e, b.state === 'ret' ? 10 : 17, 'attack', { knock: 4, kx: b.vx, kz: b.vz }); AudioSys.sfx('kick'); }
        }
      }
      b.mesh.position.set(b.x, b.y, b.z);
    },
  },
  pet: {
    name: 'Garrafa PET de Refri', icon: '🧃',
    desc: 'Segure para chacoalhar e borrifar refri borbulhante em curto alcance. <b>Especial:</b> Foguete de Garrafa PET que explode onde você mirar.',
    attack() {
      const p = player;
      for (let i = 0; i < 3; i++) {
        const a = p.face + rand(-0.3, 0.3), s = rand(15, 19);
        spawnProj({ owner: 'p', x: p.pos.x + Math.sin(p.face) * 0.7, z: p.pos.z + Math.cos(p.face) * 0.7, y: 0.9, vx: Math.sin(a) * s, vz: Math.cos(a) * s, r: rand(0.14, 0.24), dmg: 4, source: 'attack', life: 0.34, pierce: 1, kind: 'fizz', knock: 0.8 });
      }
      AudioSys.sfx('spray'); p.atkSlow = 0.12; return 0.085;
    },
    special() {
      const p = player; const t = aimTarget(11);
      const m = weaponMesh('pet'); m.scale.setScalar(1.4);
      lob({ fromX: p.pos.x, fromZ: p.pos.z, toX: t.x, toZ: t.z, dur: 0.55, h: 4, mesh: m, trail: '#f6ead2', onLand: (x, z) => explode(x, z, 3.0, 40, 'special', '#ff9f1c') });
      teleCircle(t.x, t.z, 3.0, 0.55, '#ffd166'); AudioSys.sfx('shoot');
      return 1.4;
    },
  },
  controle: {
    name: 'Controle de PlayStation', icon: '🎮',
    desc: 'Arremesse o controle como um bumerangue: ele atinge inimigos na ida e na volta. <b>Especial:</b> lançamento reforçado com dano maior.',
    init() {
      player.pad = { mesh: player.wMesh, state: 'held', x: 0, y: 0, z: 0, vx: 0, vz: 0, distance: 0, elapsed: 0, hit: new Set(), special: false };
    },
    launch(special) {
      const p = player, pad = p.pad;
      if (!pad || pad.state !== 'held') {
        if (special && pad?.state === 'out') { pad.state = 'return'; pad.hit.clear(); }
        return special ? 1.1 : 0.14;
      }
      const origin = new THREE.Vector3(); pad.mesh.getWorldPosition(origin);
      pad.mesh.parent.remove(pad.mesh); scene.add(pad.mesh);
      pad.x = origin.x; pad.y = origin.y; pad.z = origin.z;
      pad.vx = Math.sin(p.face) * (special ? 24 : 21);
      pad.vz = Math.cos(p.face) * (special ? 24 : 21);
      pad.distance = 0; pad.elapsed = 0; pad.hit.clear(); pad.special = special; pad.state = 'out';
      pad.mesh.position.set(pad.x, pad.y, pad.z); pad.mesh.rotation.set(0, p.face, 0);
      AudioSys.sfx('shoot');
      burst(pad.x, 0.6, pad.z, ['#5b6575', '#55c1ff', '#ffffff'], 8, 2.5, 0.12, 0.3);
      return special ? 1.1 : 0.24;
    },
    attack() { return this.launch(false); },
    special() { return this.launch(true); },
    update(dt) {
      const p = player, pad = p.pad;
      if (!pad || pad.state === 'held') return;
      const outbound = pad.state === 'out';
      pad.elapsed += dt;
      const startX = pad.x, startZ = pad.z;
      let blocked = false;
      if (outbound) {
        const dx = pad.vx * dt, dz = pad.vz * dt;
        const next = { x: pad.x + dx, z: pad.z + dz };
        blocked = !!projectileCollide(next, 0.28);
        pad.x = next.x; pad.z = next.z; pad.distance += Math.hypot(dx, dz);
      } else {
        const dx = p.pos.x - pad.x, dz = p.pos.z - pad.z, distance = Math.hypot(dx, dz) || 1;
        const step = Math.min(distance, 29 * dt);
        pad.x += dx / distance * step; pad.z += dz / distance * step;
        pad.vx = dx / distance * 29; pad.vz = dz / distance * 29;
      }
      if (hitBreakablesCircle(pad.x, pad.z, 0.45) && outbound) { pad.state = 'return'; pad.hit.clear(); }
      pad.mesh.position.set(pad.x, pad.y + Math.sin(pad.elapsed * 16) * 0.12, pad.z);
      pad.mesh.rotation.y = Math.atan2(pad.vx, pad.vz);
      pad.mesh.rotation.z += dt * (outbound ? 15 : -18);
      const segmentX = pad.x - startX, segmentZ = pad.z - startZ;
      const segmentLengthSq = segmentX * segmentX + segmentZ * segmentZ;
      for (const e of enemies) {
        if (e.dead || e.spawning || pad.hit.has(e) || !onLayer(e)) continue;
        const along = segmentLengthSq ? clamp(((e.pos.x - startX) * segmentX + (e.pos.z - startZ) * segmentZ) / segmentLengthSq, 0, 1) : 0;
        const nearX = startX + segmentX * along, nearZ = startZ + segmentZ * along;
        if (Math.hypot(e.pos.x - nearX, e.pos.z - nearZ) < e.r + 0.42) {
          pad.hit.add(e);
          playerHit(e, pad.special ? (outbound ? 24 : 18) : (outbound ? 16 : 12), pad.special ? 'special' : 'attack', { knock: 3.5, kx: pad.vx, kz: pad.vz });
          AudioSys.sfx('kick');
        }
      }
      if (outbound && (blocked || pad.distance >= 8.5 || pad.elapsed >= 1.15)) {
        pad.state = 'return'; pad.hit.clear();
      } else if (!outbound && Math.hypot(p.pos.x - pad.x, p.pos.z - pad.z) < 0.65) {
        scene.remove(pad.mesh); p.rig.hand.add(holdWeapon(pad.mesh)); pad.state = 'held';
      }
    },
    reset() {
      const pad = player.pad;
      if (!pad) return;
      scene.remove(pad.mesh); player.rig.hand.add(holdWeapon(pad.mesh));
      pad.state = 'held'; pad.hit.clear(); pad.distance = 0; pad.elapsed = 0;
    },
  },
  luvas: {
    name: 'Luvas de Boxe', icon: '🥊',
    desc: 'Combo de socos em arco com alcance marcado; o terceiro golpe é mais forte. <b>Especial:</b> uppercut que abre espaço ao redor.',
    attack() {
      const p = player, big = p.combo === 2, range = big ? 3.0 : 2.5, arc = big ? 2.7 : 2.0;
      meleeArc(range, arc, big ? 25 : 15, 'attack', big ? 6 : 3.5, 0);
      swingArc(p.pos.x, p.pos.z, p.face, range, arc, big ? '#ffd166' : '#ff3b30', 0.28);
      p.swingT = 0.13; p.swingSide = p.combo % 2 ? -1 : 1; p.combo = (p.combo + 1) % 3; p.comboT = 0.55;
      AudioSys.sfx('punch'); lunge(big ? 5 : 2.4); return big ? 0.34 : 0.2;
    },
    special() {
      meleeArc(3.2, 2.8, 38, 'special', 9); shockRing(player.pos.x, player.pos.z, 3.2, 0.3, '#e63946');
      AudioSys.sfx('punch'); return 1.2;
    },
  },
  lata: {
    name: 'Lata Kaiser (Morteiro)', icon: '🥫',
    desc: 'Arremessa uma lata que cai em arco e causa dano em área. <b>Especial:</b> rajada de morteiro mais potente.',
    attack() {
      const target = aimTarget(9), mesh = weaponMesh('lata');
      ownMaterials(mesh);
      mesh.scale.setScalar(0.45);
      lob({ fromX: player.pos.x, fromZ: player.pos.z, toX: target.x, toZ: target.z, dur: 0.72, h: 4.5, y0: 1.1, mesh, trail: '#f4a261', onLand: (x, z) => explode(x, z, 2.8, 24, 'attack', '#f4a261') });
      teleCircle(target.x, target.z, 2.8, 0.72, '#f4a261'); AudioSys.sfx('can'); return 0.6;
    },
    special() {
      const target = aimTarget(11), mesh = weaponMesh('lata'); mesh.scale.setScalar(0.45);
      ownMaterials(mesh);
      lob({ fromX: player.pos.x, fromZ: player.pos.z, toX: target.x, toZ: target.z, dur: 0.62, h: 5.2, y0: 1.1, mesh, trail: '#ffd166', onLand: (x, z) => explode(x, z, 3.8, 42, 'special', '#ff9f1c') });
      teleCircle(target.x, target.z, 3.8, 0.62, '#ffd166'); AudioSys.sfx('can'); return 1.35;
    },
  },
  vara: {
    name: 'Vara de Pesca', icon: '🎣',
    desc: 'Chicote em linha reta: a linha estala à frente e acerta todos os inimigos no caminho, além de cortar projéteis. <b>Especial:</b> Fisgada — arremesso longo que fisga o primeiro inimigo e o puxa até você.',
    attack() { return fishingWhip(false); },
    special() { return fishingWhip(true); },
  },
  raquete: {
    name: 'Raquete de Tênis', icon: '🎾',
    desc: 'Atire bolas que ricocheteiam até 3 vezes. Clique/ataque com uma bola ao alcance do golpe para rebatê-la em chamas, mais forte e sem recuperar ricochetes.',
    attack() { return tennisRacketAttack(false); },
    special() { return tennisRacketAttack(true); },
  },
  frango: {
    name: 'Coxa de Frango', icon: '🍗',
    desc: 'Atire coxas rosadas maiores em cadência mais lenta: o impacto causa dano, o inimigo para brevemente para comer e sofre veneno. <b>Especial:</b> leque com três coxas.',
    attack() {
      const p = player, a = p.face;
      spawnProj({ owner: 'p', kind: 'chicken', x: p.pos.x + Math.sin(a) * 0.65, z: p.pos.z + Math.cos(a) * 0.65, y: 1.0, vx: Math.sin(a) * 19, vz: Math.cos(a) * 19, r: 0.28, dmg: 9, source: 'attack', life: 1, knock: 1.3 });
      AudioSys.sfx('shoot'); p.atkSlow = 0.12; return 0.48;
    },
    special() {
      const p = player;
      for (let i = -1; i <= 1; i++) {
        const a = p.face + i * 0.13;
        spawnProj({ owner: 'p', kind: 'chicken', x: p.pos.x + Math.sin(a) * 0.65, z: p.pos.z + Math.cos(a) * 0.65, y: 1.0, vx: Math.sin(a) * 18, vz: Math.cos(a) * 18, r: 0.3, dmg: 12, source: 'special', life: 1, knock: 1.6 });
      }
      AudioSys.sfx('shoot'); return 1.1;
    },
  },
  flor: {
    name: 'Flor de Fogo', icon: '🔥',
    desc: 'Dispara bolas de fogo que quicam pelo chão e deixam os inimigos <b>em chamas</b> por alguns segundos. <b>Especial:</b> leque com três bolas de fogo maiores.',
    attack() { shootFireball(player.face, false); AudioSys.sfx('fireball'); player.atkSlow = 0.08; return 0.3; },
    special() {
      for (let i = -1; i <= 1; i++) shootFireball(player.face + i * 0.2, true);
      AudioSys.sfx('fireball'); AudioSys.sfx('fire'); return 1.1;
    },
  },
  placa: {
    name: 'Placa de Circuito', icon: '💾',
    desc: 'Arremessa a placa como um bumerangue em curva: ela sai por um lado, volta pelo outro e dá <b>choque</b> em quem atravessa. <b>Especial:</b> duas placas em curvas espelhadas, mais longe e com choque mais forte.',
    attack() { if (player.boards.some((b) => b.main)) return 0.12; throwBoard(1, false); return 0.3; },
    special() { throwBoard(1, true); throwBoard(-1, true); AudioSys.sfx('zap'); return 1.3; },
    update(dt) { updateBoards(dt); },
    reset() { for (const b of player.boards) { scene.remove(b.mesh); disposeOwn(b.mesh); } player.boards = []; weaponVisible(player.wMesh, true); },
  },
  whisky: {
    name: 'Garrafa de Uísque (Molotov)', icon: '🥃',
    desc: 'Arremessa a garrafa como um coquetel molotov: ela estoura e deixa uma <b>poça de fogo</b> que queima quem estiver na área. <b>Especial:</b> três garrafas em leque.',
    attack() { const t = aimTarget(8.5); throwMolotov(t.x, t.z, false); AudioSys.sfx('swing'); return 0.72; },
    special() {
      const p = player, t = aimTarget(9.5), a = Math.atan2(t.x - p.pos.x, t.z - p.pos.z), sx = Math.cos(a) * 2.6, sz = -Math.sin(a) * 2.6;
      for (let i = -1; i <= 1; i++) throwMolotov(clamp(t.x + sx * i, -W + 0.5, W - 0.5), clamp(t.z + sz * i, -D + 0.5, D - 0.5), true, 0.62 + Math.abs(i) * 0.08);
      AudioSys.sfx('swingHeavy'); return 1.6;
    },
    update() {
      const flame = player.wMesh?.userData.flame; if (!flame) return;
      const k = 0.8 + Math.sin(game.time * 31) * 0.15 + Math.sin(game.time * 17) * 0.1; flame.scale.set(1, k, 1);
    },
  },
};
