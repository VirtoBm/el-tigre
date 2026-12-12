import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/00-net-rules.js', import.meta.url), 'utf8');
const rules = vm.runInNewContext(`${source}\n({ NET_MAX_PLAYERS, makeRoomCode, normalizeRoomCode, validRoomCode, joinRoster, applyPick, rosterValid, coopHpScale, coopWaveScale, exitVote, EXIT_WAIT, LOBBY_EMOTES, turnIceServers })`);

test('room codes use 5 unambiguous characters and survive sloppy typing', () => {
  for (let i = 0; i < 50; i++) assert.ok(rules.validRoomCode(rules.makeRoomCode()));
  assert.equal(rules.normalizeRoomCode(' ab-cd e '), 'ABCDE');
  assert.equal(rules.validRoomCode('AB0DE'), false);
  assert.equal(rules.validRoomCode('ABCD'), false);
});

test('players join with unique heroes and weapons, up to 8', () => {
  const roster = [];
  for (let i = 0; i < 8; i++) assert.equal(rules.joinRoster(roster, { id: 'p' + i, name: 'P' + i, hero: 'jorgito', weapon: 'bola' }).ok, true);
  assert.equal(roster[0].hero, 'jorgito');
  assert.notEqual(roster[1].hero, 'jorgito');
  assert.ok(rules.rosterValid(roster));
  assert.equal(rules.joinRoster(roster, { id: 'p8', name: 'P8' }).reason, 'full');
  assert.equal(roster.length, rules.NET_MAX_PLAYERS);
});

test('a hero or weapon held by someone else cannot be picked', () => {
  const roster = [];
  rules.joinRoster(roster, { id: 'a', name: 'Ana', hero: 'japa', weapon: 'lata' });
  rules.joinRoster(roster, { id: 'b', name: 'Beto', hero: 'ber', weapon: 'vara' });
  const r = rules.applyPick(roster, 'b', { hero: 'japa' });
  assert.deepEqual({ ok: r.ok, reason: r.reason, owner: r.owner }, { ok: false, reason: 'taken', owner: 'Ana' });
  assert.equal(roster[1].hero, 'ber');
  assert.equal(rules.applyPick(roster, 'b', { weapon: 'lata', hero: 'bruno' }).ok, false);
  assert.equal(roster[1].hero, 'ber', 'a refused change leaves the whole pick untouched');
  assert.equal(rules.applyPick(roster, 'b', { hero: 'bruno', weapon: 'bola' }).ok, true);
  assert.equal(rules.applyPick(roster, 'a', { hero: 'japa' }).ok, true, 'keeping your own pick is fine');
  assert.equal(rules.applyPick(roster, 'a', { weapon: 'espada' }).reason, 'invalid');
  assert.ok(rules.rosterValid(roster));
});

test('ready flags and lobby emotes ride on the same pick, emotes counted so repeats still play', () => {
  const roster = [];
  rules.joinRoster(roster, { id: 'a', name: 'Ana', hero: 'japa', weapon: 'lata' });
  assert.equal(rules.applyPick(roster, 'a', { ready: true }).ok, true);
  assert.equal(roster[0].ready, true);
  rules.applyPick(roster, 'a', { ready: 'sim' });
  assert.equal(roster[0].ready, true, 'only a real boolean changes the flag');
  rules.applyPick(roster, 'a', { em: 'dance' });
  rules.applyPick(roster, 'a', { em: 'dance' });
  assert.deepEqual({ em: roster[0].em, n: roster[0].emn }, { em: 'dance', n: 2 });
  rules.applyPick(roster, 'a', { em: 'moonwalk' });
  assert.deepEqual({ em: roster[0].em, n: roster[0].emn }, { em: 'dance', n: 2 }, 'unknown emotes are ignored');
  assert.ok(rules.LOBBY_EMOTES.includes('wave'));
  assert.equal(roster[0].hero, 'japa', 'a pick without hero or weapon keeps them');
});

test('co-op scaling grows with the party', () => {
  assert.equal(rules.coopHpScale(1), 1);
  assert.equal(rules.coopWaveScale(1), 1);
  assert.ok(rules.coopHpScale(8) > rules.coopHpScale(2));
  assert.ok(rules.coopWaveScale(8) < 3);
});

test('the party leaves when everyone stands on one exit, or a majority waits long enough', () => {
  const D = 10, exits = [{ x: -4 }, { x: 4 }];
  const at = (x) => ({ x, z: -D + 0.5 }), away = { x: 0, z: 0 };
  assert.equal(rules.exitVote([at(-4), at(-3.5)], exits, D).go, 0);
  assert.equal(rules.exitVote([at(-4), at(4)], exits, D).go, -1);
  const v = rules.exitVote([at(4), at(4), away], exits, D, 0);
  assert.deepEqual({ go: v.go, majority: v.majority }, { go: -1, majority: 1 });
  assert.equal(rules.exitVote([at(4), at(4), away], exits, D, rules.EXIT_WAIT).go, 1);
  assert.equal(rules.exitVote([at(4), away, away], exits, D, 99).go, -1);
});

test('TURN credentials from the Worker become ICE servers without port 53', () => {
  const resp = { iceServers: { urls: ['stun:stun.cloudflare.com:3478', 'turn:turn.cloudflare.com:3478?transport=udp', 'turn:turn.cloudflare.com:53?transport=udp', 'turns:turn.cloudflare.com:443?transport=tcp'], username: 'u', credential: 'c' } };
  const ice = rules.turnIceServers(resp);
  assert.equal(ice[0].urls, 'stun:stun.l.google.com:19302');
  assert.deepEqual([...ice[1].urls], ['stun:stun.cloudflare.com:3478', 'turn:turn.cloudflare.com:3478?transport=udp', 'turns:turn.cloudflare.com:443?transport=tcp']);
  assert.equal(ice[1].username, 'u');
  assert.equal(rules.turnIceServers({ iceServers: [{ urls: 'stun:x:3478' }] }), null);
  assert.equal(rules.turnIceServers(null), null);
});
