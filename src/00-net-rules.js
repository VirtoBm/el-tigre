// Pure multiplayer rules (no DOM / three.js / network) so the lobby and co-op scaling can be unit tested.

// A co-op room holds up to 8 players: each picks a hero and a weapon nobody else in the room holds.
const NET_MAX_PLAYERS = 8;
const NET_HERO_ORDER = ['jorgito', 'crazyleleo', 'japa', 'matheusinho', 'vitao', 'bruno', 'thiagao', 'ber', 'luigi', 'shadowpedro', 'matheus'];
// 'hero' is the character's own signature emote (see 04c-emotes.js).
const LOBBY_EMOTES = ['hero', 'wave', 'dance', 'punch', 'jump'];
const NET_WEAPON_ORDER = ['bola', 'pet', 'controle', 'luvas', 'lata', 'vara', 'raquete', 'frango', 'flor', 'placa', 'whisky'];
// TURN relay for networks that block direct WebRTC (company/school Wi-Fi): a credentials URL (Metered, or the
// Cloudflare Worker in turn-worker/) hands out short-lived TURN logins. Empty = PeerJS defaults only.
const NET_TURN_URL = '';
// Fixed Metered credential (app "eltigre", free 500 MB/month): used when there is no credentials URL. It only
// opens the relay, so it is fine in the page; if the month's quota runs out the relay just stops until it renews.
const NET_TURN_STATIC = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun.relay.metered.ca:80' },
  {
    urls: ['turn:global.relay.metered.ca:80', 'turn:global.relay.metered.ca:80?transport=tcp', 'turn:global.relay.metered.ca:443', 'turns:global.relay.metered.ca:443?transport=tcp'],
    username: '7dddd1ceaa4db018c12b92e8', credential: 'iTNw0/vzBHshL3Mf',
  },
];
// The Worker's answer as RTCIceServer entries: port 53 dropped (browsers block it), plus a public STUN.
function turnIceServers(resp) {
  const raw = resp && resp.iceServers;
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const out = [];
  for (const s of list) {
    if (!s || !s.urls) continue;
    const urls = (Array.isArray(s.urls) ? s.urls : [s.urls]).filter((u) => typeof u === 'string' && !/:53(\?|$)/.test(u));
    if (!urls.length) continue;
    const e = { urls };
    if (s.username) { e.username = s.username; e.credential = s.credential; }
    out.push(e);
  }
  if (!out.some((s) => s.urls.some((u) => /^turns?:/.test(u)))) return null;
  out.unshift({ urls: 'stun:stun.l.google.com:19302' });
  return out;
}
// Room codes skip look-alike characters (0/O, 1/I/L) so they can be read aloud or typed from a phone.
const ROOM_CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LEN = 5;
function makeRoomCode(rng = Math.random) {
  let code = '';
  for (let i = 0; i < ROOM_CODE_LEN; i++) code += ROOM_CODE_CHARS[Math.floor(rng() * ROOM_CODE_CHARS.length)];
  return code;
}
// Accepts what people actually type: lower case, spaces and dashes; anything outside the alphabet is dropped.
function normalizeRoomCode(raw) {
  return [...String(raw || '').toUpperCase()].filter((c) => ROOM_CODE_CHARS.includes(c)).join('').slice(0, ROOM_CODE_LEN);
}
function validRoomCode(code) { return typeof code === 'string' && code.length === ROOM_CODE_LEN && [...code].every((c) => ROOM_CODE_CHARS.includes(c)); }

// Who already holds a hero or weapon (other than `selfId`)? Returns that player or null.
function pickOwner(roster, kind, value, selfId) {
  return roster.find((p) => p.id !== selfId && p[kind] === value) || null;
}
function firstFree(roster, kind, order, selfId, preferred) {
  if (preferred && order.includes(preferred) && !pickOwner(roster, kind, preferred, selfId)) return preferred;
  return order.find((v) => !pickOwner(roster, kind, v, selfId)) || null;
}
// A new player joins with their favourite hero/weapon when free, otherwise the first free ones.
// In the battle royale (`unique` false) heroes and weapons can repeat and the room holds 20.
function joinRoster(roster, player, max = NET_MAX_PLAYERS, unique = true) {
  if (roster.length >= max) return { ok: false, reason: 'full' };
  const fav = (order, v) => (order.includes(v) ? v : order[0]);
  const hero = unique ? firstFree(roster, 'hero', NET_HERO_ORDER, player.id, player.hero) : fav(NET_HERO_ORDER, player.hero);
  const weapon = unique ? firstFree(roster, 'weapon', NET_WEAPON_ORDER, player.id, player.weapon) : fav(NET_WEAPON_ORDER, player.weapon);
  if (!hero || !weapon) return { ok: false, reason: 'full' };
  const entry = { ...player, hero, weapon };
  roster.push(entry);
  return { ok: true, entry };
}
// Changing hero or weapon in the lobby: refused when another player holds it.
function applyPick(roster, id, change, unique = true) {
  const me = roster.find((p) => p.id === id);
  if (!me) return { ok: false, reason: 'missing' };
  for (const kind of ['hero', 'weapon']) {
    const value = change[kind]; if (value === undefined) continue;
    const order = kind === 'hero' ? NET_HERO_ORDER : NET_WEAPON_ORDER;
    if (!order.includes(value)) return { ok: false, reason: 'invalid', kind };
    const owner = unique ? pickOwner(roster, kind, value, id) : null;
    if (owner) return { ok: false, reason: 'taken', kind, owner: owner.name };
  }
  if (change.hero !== undefined) me.hero = change.hero;
  if (change.weapon !== undefined) me.weapon = change.weapon;
  if (change.skin !== undefined) me.skin = change.skin;
  if (typeof change.ready === 'boolean') me.ready = change.ready;
  // a lobby emote: the counter tells every machine it is a new one, even when the kind repeats
  if (LOBBY_EMOTES.includes(change.em)) { me.em = change.em; me.emn = (me.emn || 0) + 1; }
  return { ok: true, entry: me };
}
// The co-op campaign needs everybody on a different hero and weapon (and at most 8 players).
function rosterValid(roster) {
  const heroes = new Set(roster.map((p) => p.hero)), weapons = new Set(roster.map((p) => p.weapon));
  return roster.length <= NET_MAX_PLAYERS && heroes.size === roster.length && weapons.size === roster.length;
}

// Co-op scaling: more heroes in the fight means tougher and slightly more numerous enemies.
function coopHpScale(players) { return 1 + Math.max(0, players - 1) * 0.45; }
function coopWaveScale(players) { return 1 + Math.max(0, players - 1) * 0.22; }

// Room exits in co-op: the party leaves when every standing player is on the same exit, or after a short
// countdown once most of them are waiting there (so one idle player can't hold everyone forever).
const EXIT_WAIT = 10;
function exitVote(standing, exits, D, waited = 0) {
  const counts = exits.map(() => 0);
  for (const p of standing) {
    if (p.z > -D + 1.0) continue;
    const i = exits.findIndex((ex) => Math.abs(p.x - ex.x) < 1.7);
    if (i >= 0) counts[i]++;
  }
  const total = standing.length;
  let best = -1;
  counts.forEach((c, i) => { if (c > 0 && (best < 0 || c > counts[best])) best = i; });
  if (best < 0 || total === 0) return { counts, go: -1, majority: -1 };
  if (counts[best] === total) return { counts, go: best, majority: best };
  const majority = counts[best] * 2 >= total ? best : -1;
  return { counts, go: majority >= 0 && waited >= EXIT_WAIT ? best : -1, majority };
}
