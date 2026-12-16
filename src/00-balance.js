// Pure balance rules (no DOM / three.js) so pacing and scaling can be unit tested.

// The run: each entry is one stretch of the plaza, walked from south to north.
// Phase 1 crosses the plaza to the school; phase 2 (after the school ending) is the Pool Party do Japa.
const PHASE1_PLAN = ['combat', 'combat', 'combat', 'elite', 'combat', 'shop', 'combat', 'rest', 'boss', 'army'];
const POOL_PLAN = ['pool', 'pool', 'poolMid', 'pool', 'poolRest', 'pool', 'poolBoss'];
const RUN_PLAN = [...PHASE1_PLAN, ...POOL_PLAN];
const POOL_START = PHASE1_PLAN.length;
// Story phases picked on the holograms of the hub's Sala das Fases. Each plays its own slice of RUN_PLAN;
// a phase with `requires` opens once that phase has been cleared, `soon` ones are placeholders.
// El Tigre and the Pool Party are open for everyone from the start (Vitor's call); a future phase can still
// ask for one of them with `requires`.
const PHASES = [
  { id: 'tigre', name: 'El Tigre na Praça', where: 'Montería, Colômbia', icon: '🐯', color: '#ffb703', boss: 'El Reyna', start: 0, end: POOL_START - 1 },
  { id: 'japa', name: 'Pool Party do Japa', where: 'A piscina do Japa', icon: '🏊', color: '#4cc9f0', boss: 'CrazyLeleo Bêbado', start: POOL_START, end: RUN_PLAN.length - 1 },
  ...[2, 3, 4, 5].map((n) => ({ id: `breve${n}`, name: 'Em breve', icon: '❔', color: '#8d99ae', soon: true })),
];
// The battle royale is its own mode, not a story phase: it plays on its own map (no slice of RUN_PLAN) with
// up to 20 heroes (bots fill the gaps), is entered from its own pad in the pátio and is always open.
const BR_PHASE = { id: 'viking', name: 'Battle Royale Viking', where: 'Associação Viking · Curitiba', icon: '🪂', color: '#06d6a0', boss: '19 rivais', br: true, start: 0, end: 0 };
const PHASE_BY_ID = Object.fromEntries([...PHASES, BR_PHASE].map((p) => [p.id, p]));
function phaseStatus(phase, cleared = {}) {
  if (phase.soon) return 'soon';
  return !phase.requires || cleared[phase.requires] ? 'open' : 'locked';
}
// What a multiplayer room's host can pick: the story phases this save has opened, then the battle royale.
function lobbyPhases(cleared = {}) { return [...PHASES.filter((p) => phaseStatus(p, cleared) === 'open'), BR_PHASE]; }
// Saved progress (`meta`) loaded from storage. `cleared` records the story phases that were won.
// Saves from before the Sala das Fases (no `cleared`) infer it from how far the single long run went.
// Saves from the first weeks of the battle royale got every story phase marked as cleared after one
// royale win (`wins` counts those too): PROGRESS_V 2 drops those marks unless the run really got that far.
const PROGRESS_V = 2;
function migrateProgress(m) {
  if (!m.cleared) {
    m.cleared = {};
    if (m.best > POOL_START || m.wins > 0) m.cleared.tigre = true;
    if (m.wins > 0) m.cleared.japa = true;
  } else if (!(m.progressV >= 2)) {
    if (m.cleared.tigre && !(m.best >= POOL_START)) delete m.cleared.tigre;
    if (m.cleared.japa && !(m.best >= RUN_PLAN.length)) delete m.cleared.japa;
  }
  m.progressV = PROGRESS_V;
  return m;
}
// Difficulty follows the room inside its phase: the Pool Party is played from the hub without the plaza's
// blessings, so its first pool plays like the plaza's fourth stretch and its boss like the plaza's ninth.
const POOL_DIFFICULTY_OFFSET = 3;
function difficultyRoom(room) { return room >= POOL_START ? room - POOL_START + POOL_DIFFICULTY_OFFSET : room; }
const ROOM_ICONS = { combat: '⚔️', elite: '💀', shop: '🏪', rest: '⛲', boss: '🐕', army: '🪖', pool: '🏊', poolMid: '🐙', poolRest: '🍧', poolBoss: '🐝' };

// Enemy health grows gently along the run; elites and bosses have hand-tuned pools.
function enemyHpScale(room, def) {
  if (def.boss || def.dummy) return 1;
  if (def.elite) return 1 + room * 0.05;
  return 1 + room * 0.12;
}
// Enemies get a little faster and more aggressive further north.
function enemyPace(room) { return 1 + room * 0.02; }
// Damage the hero takes grows slowly so late rooms stay threatening without one-shots.
function incomingDamageScale(room) { return 1 + room * 0.025; }

// A wave is "almost done" when at most this many ordinary enemies remain:
// the next wave starts early so the fight keeps flowing instead of hunting stragglers.
const WAVE_OVERLAP_ALIVE = 1;
function nextWaveReady({ alive, pending, wave, waves, breather }) {
  if (pending > 0 || breather > 0) return false;
  if (wave >= waves) return false;
  return alive <= (wave === 0 ? 0 : WAVE_OVERLAP_ALIVE);
}
function roomFinished({ alive, pending, wave, waves }) {
  return alive === 0 && pending === 0 && wave >= waves;
}

// Wave budgets: more enemies per wave and per room. Returns the list of enemy type ids.
// areaScale: bigger arenas (area relative to the classic 16x12 square) get a bit more enemies.
function buildWaves(room, rng = Math.random, areaScale = 1) {
  const army = room === 9;
  const n = army ? 3 : room < 2 ? 3 : 4, waves = [];
  const pool = room === 0
    ? [{ t: 'morador', c: 2, min: 0 }, { t: 'idoso', c: 1.5, min: 0 }, { t: 'ciclista', c: 2.5, min: 1 }, { t: 'rato', c: 1, min: 0 }, { t: 'cachorro', c: 2, min: 1 }]
    : army
      ? [{ t: 'soldado', c: 3, min: 0 }]
      : [{ t: 'pombo', c: 1, min: 0 }, { t: 'passarinho', c: 1, min: 0 }, { t: 'gato', c: 1.8, min: 0 }, { t: 'rato', c: 0.9, min: 0 }, { t: 'fumador', c: 3, min: 1 }, { t: 'iguana', c: 3.5, min: 2 }, { t: 'ciclista', c: 2.7, min: 1 }];
  for (let w = 0; w < n; w++) {
    let budget = (army ? 26 + w * 8 : 15 + room * 1.7 + w * 4.5) * (0.85 + 0.15 * Math.min(1.6, areaScale));
    const list = [], avail = pool.filter((p) => w >= p.min), cap = army ? 16 : 18;
    while (budget >= 0.9 && list.length < cap) {
      const opts = avail.filter((p) => p.c <= budget); if (!opts.length) break;
      const p = opts[Math.floor(rng() * opts.length)]; list.push(p.t); budget -= p.c;
    }
    waves.push(list);
  }
  return waves;
}

// Small coin drops from defeated enemies keep the economy (and the screen) lively.
function coinDrop(def, rng = Math.random) {
  if (def.dummy) return 0;
  if (def.boss) return 30;
  if (def.elite) return 18;
  const cost = def.cost || 1;
  return rng() < 0.45 + cost * 0.12 ? Math.max(1, Math.round(cost * 0.8)) : 0;
}

// ---------- room layouts (Hades-style arenas of different sizes and walkable shapes) ----------
// Obstacles: { k: 'water' (blocks walking, not shots/flyers) | 'hedge' | 'stall' (solid boxes), x, z, hw, hd }
//            { k: 'col', x, z, r } solid round column.
// Every layout keeps a clear band along the south entrance and the north exits.
// Each layout is a stretch of the park: `court` is the paved clearing painted in the middle ('oval',
// 'rect', the 'cross' of the garden, or 'none' for a wood with only a trail), `obstacles` the things to
// fight around (trees are trunk-sized circles; their crowns are drawn with the belt around the arena).
const treeAt = (x, z, s) => ({ k: 'tree', x, z, r: 0.45, s });
const ROOM_LAYOUTS = {
  praca: {
    W: 17, D: 12, name: 'Praça arborizada', props: [3, 5], court: 'oval', sideCourt: true,
    // the clearing of the real plaza: trees in the corners, the monument at the head of the court
    obstacles: (W, D) => [
      { k: 'monument', x: 0, z: -(D - 4) - 0.5 + 2.9, r: 1.7 },
      ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => treeAt(sx * (W - 2.8), sz * (D - 3.2), 1.25))),
      ...[-1, 1].flatMap((sx) => [treeAt(sx * (W - 2.6), -1.6, 1.15), treeAt(sx * (W - 2.4), 2.2, 1.1)]),
      treeAt(-W * 0.42, D - 2.4, 1.2), treeAt(W * 0.5, D - 2.6, 1.2),
    ],
  },
  canal: {
    W: 19, D: 14, name: 'Canal da praça', props: [3, 5], court: 'rect',
    obstacles: (W) => {
      const b = 0.45 * W, half = 1.7, z = -1, hd = 1.3;
      return [
        { k: 'water', x: (-W + (-b - half)) / 2, z, hw: (W - b - half) / 2, hd },
        { k: 'water', x: 0, z, hw: b - half, hd },
        { k: 'water', x: (W + b + half) / 2, z, hw: (W - b - half) / 2, hd },
      ];
    },
  },
  jardim: {
    W: 18, D: 14, name: 'Jardim em cruz', props: [2, 3], court: 'cross',
    obstacles: (W, D) => {
      const x0 = 4.6, x1 = W - 3.2, z0 = 3.4, zN = D - 5, zS = D - 5.2;
      const out = [];
      for (const sx of [-1, 1]) {
        out.push({ k: 'hedge', x: sx * (x0 + x1) / 2, z: -(z0 + zN) / 2, hw: (x1 - x0) / 2, hd: (zN - z0) / 2 });
        out.push({ k: 'hedge', x: sx * (x0 + x1) / 2, z: (z0 + zS) / 2, hw: (x1 - x0) / 2, hd: (zS - z0) / 2 });
      }
      return out;
    },
  },
  lago: {
    W: 20, D: 14, name: 'Lago dos patos', props: [3, 5], court: 'oval', sideCourt: true,
    obstacles: (W, D) => [{ k: 'water', x: 0, z: -0.6, hw: 7, hd: 3.2 }, ...[-1, 1].map((sx) => treeAt(sx * (W - 2.8), -(D - 3.4), 1.2))],
  },
  colunata: {
    W: 17, D: 13, name: 'Colunata', props: [2, 4], court: 'rect',
    obstacles: (W) => {
      const out = [];
      for (const z of [-4.6, 1.8]) for (const x of [-0.62, -0.31, 0, 0.31, 0.62]) if (!(z > 0 && x === 0)) out.push({ k: 'col', x: Math.round(x * W * 10) / 10, z, r: 0.85 });
      return out;
    },
  },
  corredor: {
    W: 21, D: 13, name: 'Corredor de sebes', props: [3, 5], court: 'rect',
    obstacles: (W) => [
      { k: 'hedge', x: (-W + 6) / 2, z: -3.4, hw: (W + 6) / 2, hd: 0.75 },
      { k: 'hedge', x: (W - 6) / 2, z: 3.6, hw: (W + 6) / 2, hd: 0.75 },
    ],
  },
  mercado: {
    W: 18, D: 14, name: 'Feira da praça', props: [1, 3], court: 'rect',
    obstacles: (W) => {
      const out = [];
      for (const z of [-3.8, 3]) for (const [a, b] of [[-W + 3.2, -8], [-4.2, 4.2], [8, W - 3.2]]) out.push({ k: 'stall', x: (a + b) / 2, z, hw: (b - a) / 2, hd: 0.8 });
      return out;
    },
  },
  // A wood with no court: a staggered grid of trees and one dirt trail snaking through it.
  trilha: {
    W: 18, D: 13, name: 'Trilha das ceibas', props: [1, 2], court: 'none',
    trail: (W, D) => [[0, D + 9], [0, D - 2.5], [1, 5], [-2, 0.5], [1, -4], [0, -D + 4.5]],
    obstacles: () => [
      ...[-12, -5, 6, 13].map((x) => treeAt(x, -8.5, 1.05)),
      ...[-14, -7, 4, 11].map((x) => treeAt(x, -4, 1.0)),
      ...[-10, -4, 7, 14].map((x) => treeAt(x, 0.5, 1.1)),
      ...[-13, -6, 4, 11].map((x) => treeAt(x, 5, 1.0)),
      ...[-10, -4, 6, 12].map((x) => treeAt(x, 9, 1.05)),
    ],
  },
  // Fixed rooms
  elite: { W: 17, D: 13, name: 'Bosque de Montería', props: [2, 3], court: 'none', obstacles: (W) => [-0.45, -0.2, 0.2, 0.45].flatMap((x) => [-3.8, 3.2].map((z) => treeAt(x * W, z, 1.25))) },
  boss: { W: 19, D: 14, name: 'Portão da escola', props: [0, 0], court: 'rect', obstacles: () => [] },
  army: { W: 19, D: 13, name: 'A escola está logo ali!', props: [0, 0], court: 'rect', obstacles: () => [] },
  shop: { W: 15, D: 11, name: 'Tienda de Doña Rosa', props: [2, 3], court: 'oval', obstacles: () => [] },
  rest: { W: 15, D: 11, name: 'Fonte dos Desejos', props: [2, 3], court: 'oval', obstacles: () => [] },
};
const COMBAT_LAYOUTS = ['praca', 'canal', 'jardim', 'lago', 'colunata', 'corredor', 'mercado', 'trilha'];
// Room 0 is the plaza entrance (classic square); later combat rooms pick a layout not used recently.
function pickLayout(type, room, recent = [], rng = Math.random) {
  if (type !== 'combat') return ROOM_LAYOUTS[type] ? type : 'praca';
  if (room === 0) return 'praca';
  const pool = COMBAT_LAYOUTS.filter((id) => !recent.includes(id));
  const choices = pool.length ? pool : COMBAT_LAYOUTS;
  return choices[Math.floor(rng() * choices.length)];
}
// Exit door x positions spread with the room width.
function exitXs(n, W) { return n === 1 ? [0] : n === 2 ? [-0.44 * W, 0.44 * W].map((v) => Math.round(v * 10) / 10) : [-0.62 * W, 0, 0.62 * W].map((v) => Math.round(v * 10) / 10); }
// Grid flood fill used by tests: is every exit reachable from the entrance for a walker of radius r?
function layoutReachable(id, r = 0.55, step = 0.25) {
  const L = ROOM_LAYOUTS[id], W = L.W, D = L.D, obs = L.obstacles(W, D);
  const blocked = (x, z) => {
    if (x < -W + r || x > W - r || z < -D + r || z > D - r) return true;
    for (const o of obs) {
      if (o.k === 'col' || o.k === 'tree' || o.k === 'monument') { if (Math.hypot(x - o.x, z - o.z) < o.r + r) return true; }
      else { const cx = Math.max(o.x - o.hw, Math.min(x, o.x + o.hw)), cz = Math.max(o.z - o.hd, Math.min(z, o.z + o.hd)); if (Math.hypot(x - cx, z - cz) < r) return true; }
    }
    return false;
  };
  const nx = Math.floor(2 * W / step), nz = Math.floor(2 * D / step), seen = new Uint8Array(nx * nz);
  const idx = (x, z) => Math.round((z + D) / step) * nx + Math.round((x + W) / step);
  const start = [0, D - 1.5]; if (blocked(...start)) return false;
  const q = [[Math.round((start[0] + W) / step), Math.round((start[1] + D) / step)]]; seen[q[0][1] * nx + q[0][0]] = 1;
  while (q.length) {
    const [i, j] = q.pop();
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= nz || seen[b * nx + a]) continue;
      if (blocked(a * step - W, b * step - D)) continue;
      seen[b * nx + a] = 1; q.push([a, b]);
    }
  }
  return [1, 2, 3].every((n) => exitXs(n, W).every((x) => seen[idx(x, -D + 1.2)] === 1));
}

// ---------- breakable props ----------
const BREAKABLES = {
  vaso: { hp: 1, r: 0.45, coins: [1, 3], heal: 0.05 },
  jarro: { hp: 1, r: 0.38, coins: [2, 4], heal: 0.04 },
  caixote: { hp: 2, r: 0.55, coins: [2, 5], heal: 0.08 },
  // battle royale: the treasure chests of the Viking and the Volvo supply crates (loot instead of pesos)
  bau: { hp: 3, r: 0.65, coins: [0, 0], heal: 0 },
  carga: { hp: 6, r: 0.85, coins: [0, 0], heal: 0 },
};
// What a broken prop drops: some pesos and, rarely, a bite of food.
function breakableDrop(kind, rng = Math.random) {
  const b = BREAKABLES[kind] || BREAKABLES.vaso;
  const coins = b.coins[0] + Math.floor(rng() * (b.coins[1] - b.coins[0] + 1));
  return { coins, heal: rng() < b.heal ? 8 : 0 };
}
