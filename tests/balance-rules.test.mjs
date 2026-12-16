import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const load = (file, names) => vm.runInNewContext(`${readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8')}\n({ ${names} })`);
const balance = load('00-balance.js', 'RUN_PLAN, PHASE1_PLAN, POOL_PLAN, POOL_START, ROOM_ICONS, enemyHpScale, incomingDamageScale, nextWaveReady, roomFinished, buildWaves, coinDrop, PHASES, BR_PHASE, PHASE_BY_ID, phaseStatus, lobbyPhases, migrateProgress, PROGRESS_V, difficultyRoom');
const settings = load('00-settings.js', 'SETTINGS_DEFAULTS, sanitizeSettings, volumeCurve');

const seeded = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test('phase 1 has ten stretches ending with boss then army, then the Pool Party follows', () => {
  assert.equal(balance.PHASE1_PLAN.length, 10);
  assert.deepEqual([...balance.PHASE1_PLAN.slice(-2)], ['boss', 'army']);
  assert.equal(balance.POOL_START, 10);
  assert.deepEqual([...balance.RUN_PLAN], [...balance.PHASE1_PLAN, ...balance.POOL_PLAN]);
  assert.equal(balance.POOL_PLAN[0], 'pool');
  assert.equal(balance.POOL_PLAN.at(-1), 'poolBoss');
  assert.ok(balance.POOL_PLAN.includes('poolMid') && balance.POOL_PLAN.includes('poolRest'));
  for (const type of balance.RUN_PLAN) assert.ok(balance.ROOM_ICONS[type], `icon for ${type}`);
});

test('enemy hp scaling leaves bosses and the dummy untouched', () => {
  assert.equal(balance.enemyHpScale(8, { boss: true }), 1);
  assert.equal(balance.enemyHpScale(8, { dummy: true }), 1);
  assert.ok(balance.enemyHpScale(8, {}) > balance.enemyHpScale(8, { elite: true }));
  assert.ok(balance.incomingDamageScale(9) < 1.3);
});

test('first wave waits for an empty room, later waves overlap with one straggler', () => {
  assert.equal(balance.nextWaveReady({ alive: 1, pending: 0, wave: 0, waves: 3, breather: 0 }), false);
  assert.equal(balance.nextWaveReady({ alive: 0, pending: 0, wave: 0, waves: 3, breather: 0 }), true);
  assert.equal(balance.nextWaveReady({ alive: 1, pending: 0, wave: 1, waves: 3, breather: 0 }), true);
  assert.equal(balance.nextWaveReady({ alive: 2, pending: 0, wave: 1, waves: 3, breather: 0 }), false);
  assert.equal(balance.nextWaveReady({ alive: 0, pending: 2, wave: 1, waves: 3, breather: 0 }), false);
  assert.equal(balance.nextWaveReady({ alive: 0, pending: 0, wave: 1, waves: 3, breather: 0.4 }), false);
  assert.equal(balance.nextWaveReady({ alive: 0, pending: 0, wave: 3, waves: 3, breather: 0 }), false);
});

test('room only finishes after every wave is spawned and defeated', () => {
  assert.equal(balance.roomFinished({ alive: 0, pending: 0, wave: 3, waves: 3 }), true);
  assert.equal(balance.roomFinished({ alive: 1, pending: 0, wave: 3, waves: 3 }), false);
  assert.equal(balance.roomFinished({ alive: 0, pending: 0, wave: 2, waves: 3 }), false);
});

test('waves grow along the run and respect the size cap', () => {
  const early = balance.buildWaves(1, seeded()), late = balance.buildWaves(7, seeded());
  assert.equal(early.length, 3);
  assert.equal(late.length, 4);
  const size = (ws) => ws.flat().length;
  assert.ok(size(late) > size(early));
  for (const w of [...early, ...late]) assert.ok(w.length > 0 && w.length <= 18);
  const army = balance.buildWaves(9, seeded());
  assert.ok(army.flat().every((t) => t === 'soldado'));
});

test('coin drops: bosses pay big, dummy never pays', () => {
  assert.equal(balance.coinDrop({ dummy: true }, () => 0), 0);
  assert.equal(balance.coinDrop({ boss: true }), 30);
  assert.ok(balance.coinDrop({ cost: 3 }, () => 0) >= 1);
  assert.equal(balance.coinDrop({ cost: 1 }, () => 0.99), 0);
});

test('settings are sanitized and clamped', () => {
  const s = settings.sanitizeSettings({ master: 3, music: -1, sfx: 'x', shake: 0.5, damageNumbers: false, junk: 1 });
  assert.equal(s.master, 1);
  assert.equal(s.music, 0);
  assert.equal(s.sfx, settings.SETTINGS_DEFAULTS.sfx);
  assert.equal(s.shake, 0.5);
  assert.equal(s.damageNumbers, false);
  assert.equal('junk' in s, false);
  assert.deepEqual({ ...settings.sanitizeSettings(null) }, { ...settings.SETTINGS_DEFAULTS });
  assert.equal(settings.volumeCurve(0), 0);
  assert.equal(settings.volumeCurve(1), 1);
  assert.ok(settings.volumeCurve(0.5) < 0.5);
});

const music = load('00-settings.js', 'COMBAT_TRACK, pickExcerpt, radioProximity');
test('combat excerpts are bar-aligned, avoid intro/outro and recent bars', () => {
  const cfg = music.COMBAT_TRACK, dur = 220, beat = 60 / cfg.bpm, bar = beat * 4;
  const seen = new Set(), recent = [];
  for (let i = 0; i < 200; i++) {
    const ex = music.pickExcerpt(dur, recent, Math.random);
    assert.ok(ex.start >= cfg.introSkip - 0.01, 'skips the intro');
    assert.ok(ex.start + ex.length <= dur - cfg.outroSkip + 0.5, 'skips the outro');
    assert.ok(Math.abs((ex.start - cfg.phase) / bar - ex.bar) < 1e-6, 'starts on a bar line');
    assert.ok(!recent.includes(ex.bar), 'avoids recently played bars');
    recent.push(ex.bar); if (recent.length > 5) recent.shift(); seen.add(ex.bar);
  }
  assert.ok(seen.size > 15, 'uses many different parts of the song');
  const shifted = music.pickExcerpt(dur, [], () => 0.5, cfg, 2);
  assert.ok(Math.abs(shifted.start - (cfg.phase + shifted.bar * bar + 2 * beat)) < 1e-6, 'keeps the beat position when jumping');
  assert.equal(music.pickExcerpt(10, [], Math.random).bar, 0, 'tiny tracks fall back safely');
});

test('radio loudness falls off with distance but never fully vanishes', () => {
  assert.equal(music.radioProximity(0), 1);
  assert.equal(music.radioProximity(2.5), 1);
  assert.ok(music.radioProximity(8) < 1 && music.radioProximity(8) > 0.12);
  assert.equal(music.radioProximity(40), 0.12);
  assert.ok(music.radioProximity(5) > music.radioProximity(10));
});

test('graphics quality is a rounded preset index', () => {
  const s = load('00-settings.js', 'sanitizeSettings, QUALITY_PRESETS, SETTINGS_CHOICES');
  assert.equal(s.sanitizeSettings({ quality: 1.4 }).quality, 1);
  assert.equal(s.sanitizeSettings({ quality: 9 }).quality, 2);
  assert.equal(s.sanitizeSettings({ quality: -3 }).quality, 0);
  assert.equal(s.QUALITY_PRESETS.length, s.SETTINGS_CHOICES.quality.length);
});

const layouts = load('00-balance.js', 'ROOM_LAYOUTS, COMBAT_LAYOUTS, pickLayout, exitXs, layoutReachable, breakableDrop, BREAKABLES');
test('every room layout lets the hero walk from the entrance to every exit', () => {
  for (const id of Object.keys(layouts.ROOM_LAYOUTS)) assert.ok(layouts.layoutReachable(id), `layout ${id} is fully reachable`);
});
test('layouts vary in size and avoid repeating recent ones', () => {
  const sizes = new Set(layouts.COMBAT_LAYOUTS.map((id) => `${layouts.ROOM_LAYOUTS[id].W}x${layouts.ROOM_LAYOUTS[id].D}`));
  assert.ok(sizes.size >= 4);
  for (const id of layouts.COMBAT_LAYOUTS) assert.ok(layouts.ROOM_LAYOUTS[id].W >= 16, 'combat rooms are at least as big as before');
  assert.equal(layouts.pickLayout('combat', 0), 'praca');
  assert.equal(layouts.pickLayout('boss', 8), 'boss');
  const recent = ['canal', 'lago', 'jardim'];
  for (let i = 0; i < 50; i++) assert.ok(!recent.includes(layouts.pickLayout('combat', 3, recent)));
  for (const n of [1, 2, 3]) for (const x of layouts.exitXs(n, 21)) assert.ok(Math.abs(x) < 21 - 2);
});
test('breakables drop pesos and only sometimes food (battle royale chests drop loot instead)', () => {
  for (const k of Object.keys(layouts.BREAKABLES)) {
    if (k === 'bau' || k === 'carga') { assert.equal(layouts.breakableDrop(k, () => 0).coins, 0); continue; }
    const lo = layouts.breakableDrop(k, () => 0), hi = layouts.breakableDrop(k, () => 0.999);
    assert.ok(lo.coins >= 1 && hi.coins >= lo.coins);
    assert.equal(lo.heal, 8); assert.equal(hi.heal, 0);
  }
});

test('the Sala das Fases lists El Tigre, the Pool Party and four upcoming phases; the battle royale is a mode of its own', () => {
  assert.deepEqual([...balance.PHASES.map((p) => p.id)], ['tigre', 'japa', 'breve2', 'breve3', 'breve4', 'breve5']);
  assert.ok(!balance.PHASES.some((p) => p.br));
  assert.equal(balance.BR_PHASE.id, 'viking'); assert.ok(balance.BR_PHASE.br);
  assert.equal(balance.PHASE_BY_ID.viking, balance.BR_PHASE);
  const { tigre, japa } = balance.PHASE_BY_ID;
  assert.deepEqual([...[tigre.start, tigre.end]], [0, balance.POOL_START - 1]);
  assert.deepEqual([japa.start, japa.end], [balance.POOL_START, balance.RUN_PLAN.length - 1]);
  assert.equal(balance.RUN_PLAN[tigre.end], 'army');
  assert.equal(balance.RUN_PLAN[japa.end], 'poolBoss');
});

test('a fresh save opens El Tigre and the Pool Party; a phase with `requires` waits for it; upcoming phases never open', () => {
  const { tigre, japa, viking, breve2 } = balance.PHASE_BY_ID;
  assert.deepEqual([...balance.PHASES.filter((p) => balance.phaseStatus(p, {}) === 'open').map((p) => p.id)], ['tigre', 'japa']);
  assert.equal(balance.phaseStatus(tigre, {}), 'open');
  assert.equal(balance.phaseStatus(japa, {}), 'open');
  const gated = { id: 'x', requires: 'tigre' };
  assert.equal(balance.phaseStatus(gated, {}), 'locked');
  assert.equal(balance.phaseStatus(gated, { tigre: true }), 'open');
  assert.equal(balance.phaseStatus(breve2, { tigre: true, japa: true }), 'soon');
  assert.equal(balance.phaseStatus(viking, {}), 'open');
});

test('a room host picks among the story phases plus the battle royale', () => {
  assert.deepEqual([...balance.lobbyPhases({}).map((p) => p.id)], ['tigre', 'japa', 'viking']);
});

test('a battle royale win never unlocks story phases (old saves are repaired once)', () => {
  const { POOL_START, RUN_PLAN } = balance;
  // save from before the Sala das Fases: the single long run tells what was cleared
  assert.deepEqual({ ...balance.migrateProgress({ best: 3, wins: 0 }).cleared }, {});
  assert.deepEqual({ ...balance.migrateProgress({ best: POOL_START + 2, wins: 0 }).cleared }, { tigre: true });
  assert.deepEqual({ ...balance.migrateProgress({ best: RUN_PLAN.length, wins: 1 }).cleared }, { tigre: true, japa: true });
  // save that only ever won the battle royale: the bogus story marks are dropped
  const brOnly = balance.migrateProgress({ best: 2, wins: 3, cleared: { tigre: true, japa: true, viking: true } });
  assert.deepEqual({ ...brOnly.cleared }, { viking: true });
  assert.equal(brOnly.progressV, balance.PROGRESS_V);
  // real story clears survive: the run reached the last room of each phase
  assert.deepEqual({ ...balance.migrateProgress({ best: POOL_START, wins: 1, cleared: { tigre: true, japa: true } }).cleared }, { tigre: true });
  assert.deepEqual({ ...balance.migrateProgress({ best: RUN_PLAN.length, wins: 2, cleared: { tigre: true, japa: true } }).cleared }, { tigre: true, japa: true });
  // once repaired, later loads leave the save alone even if it only won royales afterwards
  const fixed = balance.migrateProgress({ best: 1, wins: 9, cleared: { tigre: true }, progressV: balance.PROGRESS_V });
  assert.deepEqual({ ...fixed.cleared }, { tigre: true });
});

test('difficulty restarts inside the Pool Party instead of following the absolute room', () => {
  assert.equal(balance.difficultyRoom(0), 0);
  assert.equal(balance.difficultyRoom(balance.POOL_START - 1), balance.POOL_START - 1);
  assert.ok(balance.difficultyRoom(balance.POOL_START) < balance.difficultyRoom(balance.POOL_START - 1));
  assert.ok(balance.difficultyRoom(balance.RUN_PLAN.length - 1) <= balance.POOL_START - 1);
});
