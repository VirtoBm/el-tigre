// ================= multiplayer (co-op over WebRTC) =================
// Star topology: the host's browser runs the world (enemies, waves, rooms, exits) and relays everything;
// every guest simulates their own hero with no input lag and sends its state ~15 times a second.
// Guests see the host's enemies as puppets; their hits, status effects and kills go to the host.
// Visual effects are mirrored: each machine records the effects it plays and the others replay them.

// ---------- connection ----------
function netPeerOptions() {
  const q = new URLSearchParams(location.search), o = { debug: 0 };
  // ?peerHost=localhost&peerPort=9000 points the room server at a local PeerServer (tests, LAN parties).
  if (q.get('peerHost')) { o.host = q.get('peerHost'); o.port = +(q.get('peerPort') || 9000); o.path = q.get('peerPath') || '/'; o.secure = q.get('peerSecure') === '1'; }
  // TURN relay (Cloudflare, also over TLS on 443) for networks that block direct WebRTC.
  if (netIceCache && netIceCache.until > Date.now()) o.config = { iceServers: netIceCache.servers };
  else if (!netTurnUrl() && NET_TURN_STATIC.length) o.config = { iceServers: NET_TURN_STATIC.map((e) => ({ ...e })) };
  // ?relay=1 forces every link through TURN (to check the relay works without a blocking network).
  if (o.config && q.get('relay') === '1') o.config.iceTransportPolicy = 'relay';
  return o;
}
// ---------- TURN credentials ----------
// ?turnUrl=https://… overrides NET_TURN_URL (testing a Worker before baking it into the build).
let netIceCache = null, netIceWait = null, netIceTok = 0;
function netTurnUrl() { return new URLSearchParams(location.search).get('turnUrl') || NET_TURN_URL; }
function netIceServers() {
  const url = netTurnUrl();
  if (!url) return Promise.resolve(null);
  if (netIceCache && netIceCache.until > Date.now()) return Promise.resolve(netIceCache.servers);
  if (netIceWait) return netIceWait;
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = setTimeout(() => ctl?.abort(), 4000);
  netIceWait = fetch(url, { cache: 'no-store', signal: ctl?.signal })
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => { const servers = turnIceServers(j); if (servers) netIceCache = { servers, until: Date.now() + 3 * 3600e3 }; return servers; })
    .catch(() => null)
    .finally(() => { clearTimeout(timer); netIceWait = null; });
  return netIceWait;
}
// Runs fn once the TURN credentials are in (or failed / timed out: then PeerJS' defaults are used).
function netWithIce(fn) {
  const url = netTurnUrl();
  if (!url || (netIceCache && netIceCache.until > Date.now())) { fn(); return; }
  const tok = ++netIceTok;
  netIceServers().then(() => { if (tok === netIceTok) fn(); });
}
if (netTurnUrl()) setTimeout(() => netIceServers(), 3000);
const netPeerId = (code) => 'eltigre-' + code.toLowerCase();
function netErrorText(err) {
  switch (err && err.type) {
    case 'peer-unavailable': return 'Sala não encontrada. Confira o código (e se o anfitrião ainda está com o jogo aberto).';
    case 'browser-incompatible': return 'Este navegador não suporta o modo multijogador (WebRTC).';
    case 'network': case 'server-error': case 'socket-error': case 'socket-closed': case 'disconnected': return 'Sem conexão com o servidor de salas. Verifique a internet e tente de novo.';
    case 'webrtc': return 'Não deu para ligar os aparelhos (WebRTC). Tente outra rede.';
    default: return 'Erro de conexão' + (err && err.type ? ` (${err.type})` : '') + '.';
  }
}
function netName() { return (net.name || '').trim() || 'Jogador'; }
function netEquippedSkin(hero) { const s = meta.equippedSkins?.[hero]; return s && skinOwned(s) ? s : 'base'; }
function netSendTo(conn, msg) { if (conn && conn.open) { try { conn.send(msg); } catch (e) { /* closed meanwhile */ } } }
function netBroadcast(msg, except = null) { for (const [id, c] of net.conns) if (id !== except) netSendTo(c, msg); }
function netToHost(msg) { netSendTo(net.hostConn, msg); }
function netSend(msg) { if (net.host) netBroadcast(msg); else if (net.client) netToHost(msg); }
// The host announces something that happened in its world (no-op on guests and while replaying).
function netWorldEvent(msg) { if (net.host && net.inRun && !net.applying) netBroadcast(msg); }
function netApply(origin, fn) { const prev = net.origin; net.applying++; net.origin = origin; try { return fn(); } finally { net.applying--; net.origin = prev; } }
function netQuietly(fn) { net.quiet++; try { return fn(); } finally { net.quiet--; } }

function netShutdown() {
  const peer = net.peer;
  net.peer = null;
  if (peer) setTimeout(() => { try { peer.destroy(); } catch (e) { /* already gone */ } }, 250);
  netClearAvatars();
  Object.assign(net, { active: false, host: false, client: false, inRun: false, id: '', code: '', hostConn: null, status: '', roster: [], inbox: [], fxOut: [], efx: new Map(), exitInfo: null, exitWait: 0, spectate: null, lobbyOpen: false, welcomed: false });
  net.conns.clear(); net.lastHeard.clear(); net.byNid.clear();
  $('party').classList.add('hidden');
  lobbyClearStage();
}
function netCreateRoom(attempt = 0, iceReady = false) {
  if (!iceReady && netTurnUrl() && !netIceCache) { netWithIce(() => netCreateRoom(attempt, true)); return; }
  netShutdown();
  const code = makeRoomCode();
  const peer = new Peer(netPeerId(code), netPeerOptions());
  Object.assign(net, { peer, code, host: true, active: true, id: 'H', status: 'Criando a sala…', lobbyOpen: true });
  const open = lobbyPhases(meta.cleared);
  net.phase = open.some((p) => p.id === game.phase) ? game.phase : (open[0] || PHASES[0]).id;
  openLobby();
  peer.on('open', () => {
    if (net.peer !== peer) return;
    net.roster = [];
    joinRoster(net.roster, { id: 'H', name: netName(), hero: meta.hero, weapon: meta.weapon, skin: netEquippedSkin(meta.hero) });
    net.status = ''; openLobby();
  });
  peer.on('connection', (conn) => {
    if (net.peer !== peer) { conn.close(); return; }
    conn.on('data', (d) => { net.lastHeard.set(conn.peer, performance.now()); net.inbox.push([conn.peer, d, conn]); });
    conn.on('close', () => net.inbox.push([conn.peer, { t: '_close' }, conn]));
    conn.on('error', () => net.inbox.push([conn.peer, { t: '_close' }, conn]));
  });
  peer.on('disconnected', () => { if (net.peer === peer && !peer.destroyed) setTimeout(() => { if (net.peer === peer && !peer.destroyed) peer.reconnect(); }, 1500); });
  peer.on('error', (err) => {
    if (net.peer !== peer) return;
    if (err.type === 'unavailable-id' && attempt < 4) { netCreateRoom(attempt + 1, true); return; }
    if (err.type === 'peer-unavailable' || (net.roster.length && (err.type === 'network' || err.type === 'disconnected'))) return; // the room still works
    netFail(netErrorText(err));
  });
}
function netJoinRoom(code, iceReady = false) {
  if (!iceReady && netTurnUrl() && !netIceCache) { netWithIce(() => netJoinRoom(code, true)); return; }
  netShutdown();
  const peer = new Peer(netPeerOptions());
  Object.assign(net, { peer, code, client: true, active: true, iceOk: false, status: `Entrando na sala ${code}…`, lobbyOpen: true });
  openLobby();
  peer.on('open', (id) => {
    if (net.peer !== peer) return;
    net.id = id;
    const conn = peer.connect(netPeerId(code), { reliable: true, serialization: 'json' });
    net.hostConn = conn;
    conn.on('open', () => { net.lastHeard.set('H', performance.now()); netToHost({ t: 'hello', v: NET_VERSION, name: netName(), hero: meta.hero, weapon: meta.weapon, skin: netEquippedSkin(meta.hero) }); });
    // Heard-from times and the welcome are noted on arrival: a busy device may only reach its next frame later.
    conn.on('data', (d) => { net.lastHeard.set('H', performance.now()); if (d && d.t === 'welcome') net.welcomed = true; net.inbox.push(['H', d]); });
    // The two devices could not open a direct link (typical of company, school or hotel Wi-Fi that blocks WebRTC).
    conn.on('iceStateChanged', (st) => {
      if (st === 'connected' || st === 'completed') net.iceOk = true;
      else if (st === 'failed' && net.peer === peer && !net.welcomed) netFail(NET_BLOCKED_TEXT);
    });
    conn.on('close', () => { if (net.welcomed) net.inbox.push(['H', { t: '_close' }]); });
    conn.on('error', () => { if (net.welcomed) net.inbox.push(['H', { t: '_close' }]); });
  });
  peer.on('error', (err) => { if (net.peer === peer && !(net.welcomed && err.type === 'disconnected')) netFail(netErrorText(err)); });
  setTimeout(() => {
    if (net.peer !== peer || net.welcomed) return;
    netFail(net.iceOk ? 'A sala não respondeu. Confira se o anfitrião está com o jogo aberto na tela e tente de novo.' : NET_BLOCKED_TEXT);
  }, 15000);
}
const NET_BLOCKED_TEXT = 'Não deu para ligar os aparelhos: esta rede parece bloquear a conexão direta do multiplayer (comum em redes de empresa, escola ou hotel). Tente outra rede, como o 4G do celular.';
// Leaving on purpose (button) or because the room is gone.
function netLeave(reason = '') {
  if (!net.active) return;
  const wasRun = net.inRun;
  if (net.host) netBroadcast({ t: 'bye' }); else netToHost({ t: 'bye' });
  netShutdown();
  Menu.close();
  if (wasRun || game.state !== 'hub') openHub(true);
  if (reason) toast(reason, 3.5);
}
function netFail(msg) {
  const wasRun = net.inRun;
  netShutdown();
  if (wasRun) { openHub(true); toast('👥 ' + msg, 4); return; }
  openMultiplayer(msg);
}

// ---------- roster helpers ----------
function netMe() { return net.roster.find((p) => p.id === net.id) || null; }
function netPartySize() { return Math.max(1, net.roster.length); }
function netSpawnX() {
  if (!net.inRun) return 0;
  const i = Math.max(0, net.roster.findIndex((p) => p.id === net.id)), n = net.roster.length;
  return clamp((i - (n - 1) / 2) * 1.3, -W + 1.5, W - 1.5);
}
// Every hero in the run: this machine's own and the remote ones (connected).
function netPlayers() {
  if (!net.inRun) return [LOCAL_PLAYER];
  const list = [LOCAL_PLAYER];
  for (const av of net.avatars.values()) if (av.connected) list.push(av);
  return list;
}
// Runs fn once per hero with `player` pointing at it (host only: guests only ever check their own hero).
function forPlayers(fn) {
  if (!(net.host && net.inRun) || net.avatars.size === 0) return fn();
  const prev = player;
  for (const p of netPlayers()) { player = p; try { fn(); } finally { player = prev; } }
}
// Enemy AI chases one hero at a time: the closest one, re-chosen every couple of seconds.
function netWithTarget(e, fn) {
  if (!(net.host && net.inRun) || net.avatars.size === 0) return fn();
  let t = e.netTgt;
  if (!t || !t.alive || (t.remote && !t.connected) || game.time > (e.netRetarget || 0)) {
    let best = null, bd = Infinity;
    for (const p of netPlayers()) {
      if (!p.alive) continue;
      const d = Math.hypot(p.pos.x - e.pos.x, p.pos.z - e.pos.z) + (pool.active && e.layer !== 'both' && !layersMeet(e.layer, p.layer) ? 6 : 0);
      if (d < bd) { bd = d; best = p; }
    }
    t = e.netTgt = best || LOCAL_PLAYER; e.netRetarget = game.time + rand(1.6, 3);
  }
  const prev = player; player = t;
  try { return fn(); } finally { player = prev; }
}
function netInputBlocked() { return Menu.active && (net.inRun || net.lobbyOpen); }
// A remote hero got hit on the host: the damage is applied on its own machine.
function netHurtRemote(av, dmg, sx, sz, layer) {
  if (layer !== undefined && pool.active && !layersMeet(layer, av.layer)) return false;
  if (!av.alive || av.invuln > 0 || game.state !== 'play') return false;
  if (heroPowerImmune(av.specialKind, av.heroT)) return false; // Matheusinho's sedan
  av.invuln = 0.6;
  netSendTo(net.conns.get(av.id), { t: 'hurt', d: dmg, x: sx ?? null, z: sz ?? null, l: layer ?? null });
  return true;
}

// ---------- enemies ----------
const NET_LAYERS = [null, 'surface', 'deep', 'both'];
const netLayerCode = (l) => Math.max(0, NET_LAYERS.indexOf(l ?? null));
const NET_ST_KEYS = ['burn', 'burnDps', 'poison', 'poisonDps', 'food', 'embarrass', 'slow', 'slowAmt', 'stun', 'shock', 'shockDps', 'glitch'];
function netEnemySpawned(e) {
  if (!net.inRun) return;
  if (net.host && !net.applying) {
    e.nid = net.nextNid++; net.byNid.set(e.nid, e);
    if (game.state !== 'hub' && !e.def.br) { e.hp = Math.round(e.hp * coopHpScale(netPartySize())); e.maxHp = e.hp; }
    const m = { t: 'sp', id: e.nid, ty: e.type, x: +e.pos.x.toFixed(2), z: +e.pos.z.toFixed(2), hp: e.hp, l: netLayerCode(e.layer) };
    if (e.def.br && brBotSpec) m.bi = brBotSpec;
    netBroadcast(m);
  }
}
function netEnemyDamaged(e, dmg, cls) {
  if (!(net.client && net.inRun) || net.applying || !e.nid) return;
  netToHost({ t: 'd', id: e.nid, d: dmg, c: cls });
  e.netHitT = game.time;
}
function netRequestKill(e) {
  if (!(net.client && net.inRun) || net.applying) return false;
  if (e.nid && !e.netKillAsked) { e.netKillAsked = true; netToHost({ t: 'kr', id: e.nid }); }
  return true;
}
function netEnemyKilled(e) { if (net.host && net.inRun && e.nid) netBroadcast({ t: 'k', id: e.nid }); }
function netEnemyExpelled(e, delay) {
  if (!net.inRun || !e.nid) return;
  if (net.client && !net.applying) netToHost({ t: 'xp', id: e.nid, d: delay });
  else if (net.host) netBroadcast({ t: 'xp', id: e.nid, d: delay }, net.origin);
}
// Guests: remember what each puppet looked like before the hero acted, then send what changed.
function netBeforeLocal() {
  if (!(net.client && net.inRun)) return;
  for (const e of enemies) if (!e.dead && e.nid) e.netPre = [e.kb.x, e.kb.z, e.pos.x, e.pos.z, ...NET_ST_KEYS.map((k) => e.st[k] || 0)];
}
function netAfterLocal() {
  if (!(net.client && net.inRun)) return;
  for (const e of enemies) {
    const pre = e.netPre; if (!pre) continue; e.netPre = null;
    if (e.dead) continue;
    let fx = net.efx.get(e.nid);
    const add = () => (fx ||= { st: {}, kb: [0, 0], dp: [0, 0] });
    NET_ST_KEYS.forEach((k, i) => { const v = e.st[k] || 0; if (v > pre[4 + i] + 1e-4) add().st[k] = Math.max(fx.st[k] || 0, v); });
    const kx = e.kb.x - pre[0], kz = e.kb.z - pre[1];
    if (Math.abs(kx) + Math.abs(kz) > 1e-3) { add(); fx.kb[0] += kx; fx.kb[1] += kz; }
    e.kb.set(0, 0, 0);
    const px = e.pos.x - pre[2], pz = e.pos.z - pre[3];
    if (Math.abs(px) + Math.abs(pz) > 1e-3) { add(); fx.dp[0] += px; fx.dp[1] += pz; if (e.net) { e.net.x += px; e.net.z += pz; } }
    if (fx) net.efx.set(e.nid, fx);
  }
}
// Guests: the enemy follows the host's snapshots (smoothed and extrapolated), then animates like the real one.
function updatePuppet(e, dt) {
  e.anim += dt;
  if (e.pop > 0) { e.pop -= dt; e.root.scale.setScalar(e.baseScale * (1 - Math.max(0, e.pop) / 0.25 * 0.7)); }
  if (e.data.expel) { updateExpelledEnemy(e, dt); return; }
  const n = e.net;
  if (n) {
    const age = Math.min(0.25, game.time - n.t), tx = n.x + n.vx * age, tz = n.z + n.vz * age;
    if (Math.hypot(tx - e.pos.x, tz - e.pos.z) > 5) e.pos.set(tx, 0, tz);
    else { const k = 1 - Math.exp(-dt * 14); e.pos.x += (tx - e.pos.x) * k; e.pos.z += (tz - e.pos.z) * k; }
    e.vel.set(n.vx, 0, n.vz); e.face = n.f;
    e.yOff = damp(e.yOff, n.y, 18, dt);
  }
  const st = e.st;
  if (st.burn > 0 && Math.random() < 0.35) particle(e.pos.x + rand(-0.3, 0.3), 1, e.pos.z + rand(-0.3, 0.3), 0, 2, 0, pick(['#ff6b35', '#e63946', '#ffd166']), 0.12, 0.4, 2);
  if (st.poison > 0 && Math.random() < 0.3) particle(e.pos.x + rand(-0.3, 0.3), 0.8, e.pos.z + rand(-0.3, 0.3), 0, 1.1, 0, '#85d34a', 0.1, 0.35, -0.5);
  if (st.stun > 0 && Math.random() < 0.3) particle(e.pos.x + Math.sin(e.anim * 8) * 0.5, 1.5 + e.r, e.pos.z + Math.cos(e.anim * 8) * 0.5, 0, 0, 0, '#ffd166', 0.14, 0.25, 0);
  if (st.shock > 0) shockSparks(e);
  if (st.food <= 0 && e.data.mealMesh) { e.root.remove(e.data.mealMesh); e.data.mealMesh = null; }
  if (e.data.mealMesh) { e.data.mealMesh.rotation.y += dt * 2; e.data.mealMesh.position.y = 1.75 + Math.sin(e.anim * 8) * 0.06; }
  e.sm = st.slow > 0 ? 1 - st.slowAmt : 1;
  enemyVisual(e, dt);
  if (player.specialKind === 'sedan' && player.heroT > 0 && Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z) < 8) e.root.rotation.y += dt * 11;
}
function netEnemySnapshot() {
  const list = [];
  for (const e of enemies) {
    if (e.dead || !e.nid || e.data.expel) continue;
    const s = e.st;
    const flags = (e.windup ? 1 : 0) | (e.data.invuln ? 2 : 0) | (e.spawning ? 4 : 0) | (e.root.visible ? 0 : 8) | (s.stun > 0 ? 16 : 0) | (s.embarrass > 0 ? 32 : 0) | (s.slow > 0 ? 64 : 0) | (s.burn > 0 ? 128 : 0) | (s.poison > 0 ? 256 : 0) | (s.food > 0 ? 512 : 0) | (s.shock > 0 ? 1024 : 0) | (s.glitch > 0 ? 2048 : 0);
    list.push([e.nid, +e.pos.x.toFixed(2), +e.pos.z.toFixed(2), +e.face.toFixed(2), +e.yOff.toFixed(2), +e.vel.x.toFixed(1), +e.vel.z.toFixed(1), Math.max(0, Math.round(e.hp)), flags, e.state, netLayerCode(e.layer), +(s.embarrass || 0).toFixed(1), +(s.slowAmt || 0).toFixed(2)]);
  }
  return list;
}
function netApplyEnemySnapshot(list) {
  const seen = new Set();
  for (const r of list) {
    const e = net.byNid.get(r[0]); if (!e || e.dead) continue;
    seen.add(e);
    e.net = { x: r[1], z: r[2], f: r[3], y: r[4], vx: r[5], vz: r[6], t: game.time };
    if (!e.netInit) { e.netInit = true; e.pos.set(r[1], 0, r[2]); e.face = r[3]; }
    e.hp = game.time - (e.netHitT || -9) < 0.5 ? Math.min(e.hp, r[7]) : r[7];
    const f = r[8], s = e.st;
    e.windup = !!(f & 1); e.data.invuln = !!(f & 2); e.spawning = !!(f & 4); e.root.visible = !(f & 8);
    s.stun = f & 16 ? Math.max(s.stun, 0.2) : 0; s.embarrass = f & 32 ? Math.max(r[11], 0.1) : 0;
    s.slow = f & 64 ? Math.max(s.slow, 0.2) : 0; s.slowAmt = f & 64 ? r[12] : 0;
    s.burn = f & 128 ? Math.max(s.burn, 0.2) : 0; s.poison = f & 256 ? Math.max(s.poison, 0.2) : 0; s.food = f & 512 ? Math.max(s.food, 0.2) : 0;
    s.shock = f & 1024 ? Math.max(s.shock || 0, 0.2) : 0; s.glitch = f & 2048 ? Math.max(s.glitch || 0, 0.2) : 0;
    e.state = r[9]; e.layer = NET_LAYERS[r[10]];
    e.netMissing = 0; e.netFar = false;
  }
  // An enemy the host no longer lists (missed message): fade it out after a moment.
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if (e.dead || !e.nid || seen.has(e) || e.data.expel) continue;
    // battle royale: the host only sends the bots around this camera; the others wait, hidden
    if (e.def.br) { e.netFar = true; e.spawning = true; continue; }
    if ((e.netMissing = (e.netMissing || 0) + 1) > 30) { removeEnemyVisuals(e); enemies.splice(i, 1); net.byNid.delete(e.nid); }
  }
}

// ---------- mirrored effects ----------
function netMirrorProj(pr) {
  if (net.applying || !net.inRun) return;
  if (net.replaying) { pr.ghost = true; return; }
  if (pr.owner === 'e' && net.host) pr.nid = net.projNid++;
  netFx('proj', [{ x: pr.x, y: pr.y, z: pr.z, vx: pr.vx, vz: pr.vz, r: pr.r, kind: pr.kind, life: pr.life, owner: pr.owner, bounce: pr.bounce, burning: !!pr.burning, nid: pr.nid || 0 }]);
}
function netCutProj(pr) {
  if (!net.inRun || !pr.nid || net.applying) return;
  if (net.host) netBroadcast({ t: 'pc', id: pr.nid }, net.origin); else netToHost({ t: 'pc', id: pr.nid });
}
function netMirrorLob(l) {
  if (net.applying || net.replaying || !net.inRun) return;
  const ud = l.mesh?.userData || {};
  const mk = ud.pk ? ['p', ud.pk[0], ud.pk[1]] : ud.wk ? ['w', ud.wk, l.mesh.scale.x] : ud.tk ? ['t', l.mesh.scale.x] : ud.dk ? ['d'] : null;
  netFx('lob', [{ fromX: l.fromX, fromZ: l.fromZ, toX: l.toX, toZ: l.toZ, dur: l.dur, h: l.h, y0: l.y0, mk, trail: l.trail || null }]);
}
const NET_FX = {
  burst: (...a) => burst(...a), teleCircle: (...a) => teleCircle(...a), teleRect: (...a) => teleRect(...a), shockRing: (...a) => shockRing(...a),
  swingArc: (...a) => swingArc(...a), floatText: (...a) => floatText(...a), sfx: (name, x) => AudioSys.sfx(name, x),
  banner: (...a) => showBanner(...a), hazard: (x, z, maxR, speed, dmg, color, layer) => hazardRing(x, z, maxR, speed, dmg, color, layer ?? null),
  proj: (o) => spawnProj({ ...o }),
  firePool: (...a) => firePool(...a),
  lob: (o) => {
    const mk = o.mk; let mesh = null;
    if (mk) {
      if (mk[0] === 'p') mesh = projMesh(mk[1], mk[2]);
      else if (mk[0] === 'w') { mesh = weaponMesh(mk[1]); mesh.scale.setScalar(mk[2]); }
      else if (mk[0] === 't') { mesh = trompoMesh(); mesh.scale.setScalar(mk[1]); }
      else if (mk[0] === 'd') mesh = discoBallMesh();
    }
    lob({ fromX: o.fromX, fromZ: o.fromZ, toX: o.toX, toZ: o.toZ, dur: o.dur, h: o.h, y0: o.y0, mesh, trail: o.trail || undefined, onLand: () => {} });
  },
};
function netReplayFx(list) {
  if (!list || !list.length || !net.inRun) return;
  net.replaying++;
  try {
    for (const [name, layer, ...a] of list) { const fn = NET_FX[name]; if (fn) { try { withLayer(layer, () => fn(...a)); } catch (err) { console.warn('fx', name, err); } } }
  } finally { net.replaying--; }
}

// ---------- remote heroes (avatars) ----------
const _avBallGeo = new THREE.SphereGeometry(0.28, 14, 10); _avBallGeo.userData.shared = true;
function netMakeAvatar(entry) {
  const rig = buildKid(heroLook(entry.hero, entry.skin || 'base'));
  const root = rig.root; root.scale.setScalar(heroScale(entry.hero)); scene.add(root);
  const wMesh = equipWeapon(rig, entry.weapon);
  const av = {
    id: entry.id, name: entry.name, hero: entry.hero, weapon: entry.weapon, skin: entry.skin, remote: true, connected: true,
    rig, root, wMesh, label: null, pos: new THREE.Vector3(0, 0, D - 1.5), vel: new THREE.Vector3(), r: 0.5, face: Math.PI, alive: true, layer: pool.active ? 'surface' : null,
    // its own materials so a teammate floating above the local layer can fade like an enemy
    mats: ownMaterials(root).filter((m) => m.emissive), fadeOp: 1, layerView: 0,
    invuln: 0, dashT: 0, jumpT: 0, yOff: 0, hp: 100, maxHp: 100, specialKind: '', heroT: 0, walkPhase: 0, s: null, sT: 0, ball: null, trompos: [], pesos: 0, boons: {},
  };
  net.avatars.set(entry.id, av);
  return av;
}
function netRemoveAvatar(av) {
  scene.remove(av.root); disposeOwn(av.root);
  for (const m of av.boards || []) { scene.remove(m); disposeOwn(m); }
  if (av.sun) { scene.remove(av.sun.rig); disposeOwn(av.sun.rig); av.sun = null; }
  if (av.intro) remoteIntroEnd(av);
  if (av.emote) emoteEnd(av);
  unequipWeapon(av.wMesh);
  if (av.ball) scene.remove(av.ball);
  for (const t of av.trompos) scene.remove(t);
  removeLabel(av.label);
  av.connected = false; av.alive = false;
  net.avatars.delete(av.id);
}
function netClearAvatars() { for (const av of [...net.avatars.values()]) netRemoveAvatar(av); }
// This machine's hero, as sent to the others.
function netPlayerState() {
  const p = LOCAL_PLAYER, r = (v) => Math.round(v * 100) / 100;
  const fl = (p.swingT > 0 ? 1 : 0) | (p.whipT > 0 ? 2 : 0) | (p.spinT > 0 ? 4 : 0) | (p.aimLock > 0 ? 8 : 0) | (p.root?.visible === false ? 16 : 0) | (p.dashT > 0 ? 32 : 0) | (p.hurtBlink > 0 ? 64 : 0) | (p.introT > 0 ? 128 : 0);
  const s = { x: r(p.pos.x), z: r(p.pos.z), f: r(p.face), y: r(p.root ? p.root.position.y : 0), vx: r(p.vel.x), vz: r(p.vel.z), hp: Math.max(0, Math.round(p.hp)), mh: p.maxHp, a: p.alive ? 1 : 0, l: netLayerCode(p.layer), sp: p.heroT > 0 ? p.specialKind || p.hero : '', fl, ss: p.swingSide || 1, inv: p.invuln > 0 || p.dashT > 0 || p.jumpT > 0 ? 1 : 0 };
  if (p.ball && p.ball.mesh && p.ball.state !== 'held') { const m = p.ball.mesh.position; s.b = [r(m.x), r(m.y), r(m.z)]; }
  if (p.pad && p.pad.state !== 'held') s.pd = [r(p.pad.x), r(p.pad.y), r(p.pad.z)];
  if (p.boards?.length) s.pb = p.boards.map((b) => [r(b.x), r(b.z)]);
  if (p.introT > 0) s.ik = heroPowerKind(p.hero, p.skin);
  if (p.emote) { s.em = p.emote.kind; s.et = r(p.emote.t); }
  if (trompos.length) s.tr = trompos.map((t) => [r(t.x), r(t.z)]);
  if (br.active) brStateExtras(s);
  return s;
}
function netApplyPlayerState(id, s) {
  const av = net.avatars.get(id); if (!av || !s) return;
  if (!av.s) av.pos.set(s.x, 0, s.z);
  av.s = s; av.sT = game.time;
  av.hp = s.hp; av.maxHp = s.mh; av.alive = !!s.a; av.layer = NET_LAYERS[s.l];
  av.specialKind = s.a ? s.sp : ''; av.heroT = s.a && s.sp ? 1 : 0; // a fallen hero has no power running
  if (s.inv) av.invuln = Math.max(av.invuln, 0.12);
}
// A teammate is sent at the height of its own layer; on this screen that layer may be the one above or below
// (the pool slides when the local hero dives), so its body gets the same layer offset as everything else.
function avatarLayerY(av) {
  if (!pool.active || !av.layer) return 0;
  return (poolRenderView() - av.layerView) * POOL_DEPTH;
}
function netUpdateAvatars(dt) {
  for (const av of net.avatars.values()) {
    const s = av.s; av.invuln -= dt;
    if (!s) { av.root.visible = false; continue; }
    if (av.layer) av.layerView = approach(av.layerView, av.layer === 'deep' ? 1 : 0, dt / 0.34);
    const ly = avatarLayerY(av);
    fadeAboveLayer(av);
    const age = Math.min(0.2, game.time - av.sT), tx = s.x + s.vx * age, tz = s.z + s.vz * age;
    if (Math.hypot(tx - av.pos.x, tz - av.pos.z) > 4) av.pos.set(tx, 0, tz);
    else { const k = 1 - Math.exp(-dt * 16); av.pos.x += (tx - av.pos.x) * k; av.pos.z += (tz - av.pos.z) * k; }
    av.vel.set(s.vx, 0, s.vz); av.face = s.f;
    const rig = av.rig, spd = Math.hypot(s.vx, s.vz);
    av.root.position.set(av.pos.x, s.y + ly, av.pos.z);
    const cur = av.root.rotation.y; av.root.rotation.y = cur + angDiff(cur, s.f) * Math.min(1, dt * 20);
    av.root.visible = !(s.fl & 16) && !((s.fl & 64) && Math.floor(game.time * 18) % 2 === 0);
    av.root.scale.setScalar(heroScale(av.hero) * (av.hero === 'jorgito' && s.sp ? 1.16 : 1));
    if (rig.tigerMask) rig.tigerMask.visible = av.hero === 'jorgito' && !!s.sp;
    if (!av.alive) { rig.body.rotation.x = damp(rig.body.rotation.x, -1.45, 6, dt); av.root.position.y = ly; }
    else {
      if (!(s.fl & 32)) rig.body.rotation.x = damp(rig.body.rotation.x, 0, 12, dt);
      av.walkPhase += spd * dt * 1.7;
      const amt = Math.min(1, spd / 6);
      animHero(av.hero, rig, amt, av.walkPhase);
      const arm = rig.arms[0];
      if (s.fl & 2) arm.rotation.set(-2.2 + Math.sin(game.time * 30) * 0.6, 0, 0);
      else if (s.fl & 1) { av.swingK = (av.swingK || 0) + dt * 6; const sw = swingArm(rig, av.weapon, s.ss || 1); sw.rotation.set(-1.4, (s.ss || 1) * Math.cos(av.swingK * 6) * 1.3, 0); if (sw !== arm) arm.rotation.set(-1.5, 0.35, 0); }
      else if (s.fl & 4) { rig.body.rotation.y += dt * 20; arm.rotation.set(-1.5, 0, 0); }
      else { rig.body.rotation.y = damp(rig.body.rotation.y, 0, 20, dt); arm.rotation.set(s.fl & 8 ? -1.3 : carryArmX(av.weapon, av.walkPhase, amt), 0, 0); settleOffArm(rig, dt); }
      if ((s.fl & 32) && Math.random() < 0.5) particle(av.pos.x + rand(-0.2, 0.2), 0.15, av.pos.z + rand(-0.2, 0.2), 0, rand(0.5, 1.5), 0, '#efe3c8', rand(0.15, 0.3), 0.35, -2);
    }
    // the thrown controller flies on its own; otherwise it sits in the hand
    if (s.pd) { if (av.wMesh.parent !== scene) { av.wMesh.parent?.remove(av.wMesh); scene.add(av.wMesh); av.wMesh.rotation.set(0, 0, 0); } av.wMesh.position.set(s.pd[0], s.pd[1] + ly, s.pd[2]); av.wMesh.rotation.y += dt * 18; }
    else if (av.wMesh.parent !== rig.hand) { av.wMesh.parent?.remove(av.wMesh); rig.hand.add(holdWeapon(av.wMesh)); }
    netAvatarExtras(av, s, dt);
    if (s.b) { if (!av.ball) { av.ball = new THREE.Mesh(_avBallGeo, ballMat); av.ball.castShadow = true; scene.add(av.ball); } av.ball.position.set(s.b[0], s.b[1] + ly, s.b[2]); av.ball.rotation.x += dt * 8; }
    else if (av.ball) { scene.remove(av.ball); av.ball = null; }
    const tr = s.tr || [];
    while (av.trompos.length < tr.length) { const m = trompoMesh(); m.scale.setScalar(1.3); scene.add(m); av.trompos.push(m); }
    while (av.trompos.length > tr.length) scene.remove(av.trompos.pop());
    av.trompos.forEach((m, i) => { m.position.set(tr[i][0], 0.48 + layerOffset(av.layer), tr[i][1]); m.rotation.y += dt * 28; });
    // name tag with a small health bar
    if (!av.label || !worldLabels.includes(av.label)) { av.label = makeLabel('', av.pos.x, 2.9, av.pos.z); av.label.el.classList.add('mp-tag'); av.tagKey = ''; }
    av.label.x = av.pos.x; av.label.z = av.pos.z; av.label.y = 2.6 + Math.max(0, s.y); av.label.layer = av.layer ?? 'surface';
    const k = av.maxHp ? clamp(av.hp / av.maxHp, 0, 1) : 0;
    const key = `${av.name}|${Math.round(k * 20)}|${av.alive}|${s.sp}`;
    if (key !== av.tagKey) {
      av.tagKey = key;
      av.label.el.innerHTML = `<b>${av.alive ? '' : '💀 '}${netEsc(av.name)}${s.sp ? ' ' + (HERO_POWER_ICON[av.hero] || '⭐') : ''}</b><i><u style="width:${Math.round(k * 100)}%"></u></i>`;
    }
  }
  netUpdatePartyHud(dt);
}
// Remote heroes' flying circuit boards, Matheus' sun ray and the activation aura of a teammate.
function netAvatarExtras(av, s, dt) {
  av.boards ||= [];
  const pb = s.pb || [];
  while (av.boards.length < pb.length) { const m = weaponMesh('placa'); m.scale.setScalar(1.35); ownMaterials(m); scene.add(m); av.boards.push(m); }
  while (av.boards.length > pb.length) { const m = av.boards.pop(); scene.remove(m); disposeOwn(m); }
  av.boards.forEach((m, i) => { m.position.set(pb[i][0], 1 + layerOffset(av.layer), pb[i][1]); m.rotation.y += dt * 22; });
  if (av.weapon === 'placa') weaponVisible(av.wMesh, !pb.length);
  if (s.sp === 'sunray' && av.alive) {
    if (!av.sun) { av.sun = { t: 0, angle: s.f, rig: buildSunRig() }; scene.add(av.sun.rig); }
    av.sun.t += dt; av.sun.angle = s.f;
    updateSunRig(av.sun, av, br.active ? SUNRAY.brRange : screenReach(av.pos.x, av.pos.z) + 2, dt);
  } else if (av.sun) { scene.remove(av.sun.rig); disposeOwn(av.sun.rig); av.sun = null; }
  if ((s.fl & 128) && av.alive) remoteIntroUpdate(av, s.ik || '', dt);
  else if (av.intro) remoteIntroEnd(av);
  remoteEmote(av, s, dt);
}
function netEsc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
let netPartyT = 0;
function netUpdatePartyHud(dt) {
  if ((netPartyT -= dt) > 0) return; netPartyT = 0.25;
  const el = $('party');
  if (!net.inRun) { el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  const rows = net.roster.filter((r) => r.id !== net.id).map((r) => {
    const av = net.avatars.get(r.id); if (!av) return '';
    const k = av.maxHp ? clamp(av.hp / av.maxHp, 0, 1) : 0;
    return `<div class="pm${av.alive ? '' : ' down'}"><span class="ic">${HERO_POWER_ICON[r.hero]}</span><span class="nm">${netEsc(r.name)}</span><i><u style="width:${Math.round(k * 100)}%"></u></i></div>`;
  }).join('');
  const html = `<div class="pc">👥 ${net.code}</div>${rows}`;
  if (el._html !== html) { el._html = html; el.innerHTML = html; }
}
// Spectating after falling: the camera follows a teammate who is still standing.
function netCameraSubject() {
  if (br.active) return brCameraSubject();
  if (!net.inRun || LOCAL_PLAYER.alive) return LOCAL_PLAYER;
  for (const av of net.avatars.values()) if (av.alive && av.connected) return av;
  return LOCAL_PLAYER;
}

// ---------- run flow ----------
function netStartRun() {
  if (!net.host || net.inRun || lobby.cd > 0) return;
  const royale = !!PHASE_BY_ID[net.phase]?.br;
  if (!royale && !rosterValid(net.roster)) {
    toast(net.roster.length > NET_MAX_PLAYERS ? `O co-op aceita até ${NET_MAX_PLAYERS} jogadores: escolha o Battle Royale.` : 'Há personagens ou armas repetidos: no co-op cada um precisa de um diferente.', 3);
    return;
  }
  const waiting = net.roster.filter((p) => p.id !== 'H' && !p.ready).length;
  if (waiting && !net.startAnyway) { net.startAnyway = true; toast(`⏳ ${waiting} jogador${waiting > 1 ? 'es' : ''} ainda não marcou "Pronto". Aperte de novo para começar mesmo assim.`, 3.2); AudioSys.sfx('deny'); return; }
  net.startAnyway = false;
  lobbyStartCountdown(3);
  openLobby();
}
// After the countdown: the host deals the run to the room.
function netLaunchRun() {
  if (!net.host || net.inRun) return;
  net.brSeed = Math.floor(Math.random() * 2 ** 31);
  netBroadcast({ t: 'start', ph: net.phase, r: net.roster, sd: net.brSeed, bo: net.brBots ?? 'fill', md: brModeOf(net.brMode) });
  netBeginRun(net.phase);
}
function netBeginRun(phase) {
  net.lobbyOpen = false; Menu.close(); lobbyClearStage();
  netClearAvatars(); net.byNid.clear(); net.efx = new Map(); net.fxOut = []; net.exitInfo = null; net.exitWait = 0; net.endShown = false;
  net.inRun = true; net.snapAt = 0; net.stalled = false;
  for (const r of net.roster) if (r.id !== net.id) netMakeAvatar(r);
  startRun(phase);
  if (br.active) toast(brDuo() ? `🤝 Battle royale em duplas com ${net.roster.length} jogador${net.roster.length > 1 ? 'es' : ''}${br.botCount ? ` e ${br.botCount} bots` : ''}: a última dupla de pé vence!` : `🪂 Battle royale com ${net.roster.length} jogador${net.roster.length > 1 ? 'es' : ''}${br.botCount ? ` e ${br.botCount} bots` : ''}: o último de pé vence!`, 4.5);
  else toast(`👥 Co-op com ${net.roster.length} jogador${net.roster.length > 1 ? 'es' : ''}: a sala só muda quando o grupo estiver na mesma saída.`, 4.5);
}
// The room as the host built it, sent to the guests.
function netRoomMessage(def, layoutId, seed) {
  return { t: 'room', room: game.room, type: def.type, reward: def.reward || null, layout: layoutId, seed, exits: game.exits.map(({ x, next, reward }) => ({ x, next, reward })) };
}
// Same seed on every machine: the props, trees and pots land in the same places.
function netSeeded(seed, fn) {
  if (seed === undefined || seed === null) return fn();
  const real = Math.random; let a = seed >>> 0;
  Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  try { return fn(); } finally { Math.random = real; }
}
function netRevive() {
  const p = LOCAL_PLAYER;
  if (!net.inRun || p.alive) return;
  p.alive = true; p.hp = Math.max(1, Math.round(p.maxHp * 0.5)); p.invuln = 1.5; p.hurtBlink = 1.5;
  if (p.rig) p.rig.body.rotation.x = 0;
  toast('💪 Você voltou para a turma com metade da vida!', 2.6);
}
// Falling in co-op: the hero waits as a spectator and comes back in the next room.
function netPlayerDown() {
  const p = LOCAL_PLAYER;
  endHeroPower(); // a fallen hero's power stops at once, here and on the others' screens
  if (p.pad) WEAPONS[p.weapon].reset();
  p.alive = false; aimReticle.visible = false; AudioSys.sfx('lose');
  burst(p.pos.x, 1, p.pos.z, ['#ffffff', '#ffd23f', '#1d3fbb'], 30, 4, 0.25, 0.8);
  if (p.rig) p.rig.body.rotation.x = -1.45;
  zoomPunch(0.6); $('lowHp').classList.remove('on');
  toast('💀 Você caiu! Torça pelos amigos — você volta na próxima sala.', 4);
}
function netCheckExits(dt) {
  if (!game.cleared || game.state !== 'play' || !game.exits.length) { net.exitInfo = null; net.exitWait = 0; return; }
  const standing = netPlayers().filter((p) => p.alive).map((p) => ({ x: p.pos.x, z: p.pos.z }));
  const v = exitVote(standing, game.exits, D, net.exitWait);
  net.exitWait = v.majority >= 0 ? net.exitWait + dt : 0;
  const best = v.counts.reduce((m, c) => Math.max(m, c), 0);
  net.exitInfo = best ? { c: best, n: standing.length, w: v.majority >= 0 && best < standing.length ? Math.ceil(EXIT_WAIT - net.exitWait) : -1 } : null;
  if (v.go >= 0) { net.exitWait = 0; net.exitInfo = null; netBroadcast({ t: 'exit' }); goToExit(game.exits[v.go]); }
}
function netCheckGameOver() {
  if (game.state !== 'play' || net.overT) return;
  if (netPlayers().some((p) => p.alive)) return;
  net.overT = true; netBroadcast({ t: 'over' });
  setTimeout(() => { net.overT = false; endRun(false); }, 1600);
}
function netRunEnded() {
  // End screen in co-op: everyone goes back to the room's lobby together.
  return { lobby: netBackToLobby, leave: () => netLeave() };
}
function netBackToLobby() {
  net.inRun = false; netClearAvatars(); net.byNid.clear();
  openHub(true);
  if (net.host) { netBroadcast({ t: 'roster', r: net.roster, ph: net.phase, code: net.code }); }
  openLobby(true);
}

// ---------- messages ----------
function netHandle(from, m, conn) {
  if (!m || typeof m !== 'object') return;
  if (net.host) netHandleAtHost(from, m, conn); else netHandleAtGuest(m);
}
function netHandleAtHost(from, m, conn) {
  const av = net.avatars.get(from);
  switch (m.t) {
    case 'hello': {
      if (m.v !== NET_VERSION) { netSendTo(conn, { t: 'deny', why: 'Versões diferentes do jogo: atualizem a página.' }); return; }
      if (net.inRun) { netSendTo(conn, { t: 'deny', why: 'A partida já começou. Espere a turma voltar para o lobby.' }); return; }
      if (net.roster.some((p) => p.id === from)) return;
      const max = netRoomMax(), unique = !netRoyale();
      const res = joinRoster(net.roster, { id: from, name: String(m.name || 'Jogador').slice(0, 14), hero: m.hero, weapon: m.weapon, skin: m.skin || 'base' }, max, unique);
      if (!res.ok) { netSendTo(conn, { t: 'deny', why: `A sala está cheia (${max} jogadores).` }); return; }
      if (res.entry.hero !== m.hero) res.entry.skin = 'base';
      net.conns.set(from, conn);
      netSendTo(conn, { t: 'welcome', id: from, code: net.code });
      netBroadcast({ t: 'roster', r: net.roster, ph: net.phase, code: net.code, joined: res.entry.name });
      toast(`👥 ${res.entry.name} entrou na sala`, 2.2); AudioSys.sfx('pickup');
      toast(`👥 ${res.entry.name} entrou na sala`, 2);
      openLobby();
      return;
    }
    case 'pick': {
      const res = applyPick(net.roster, from, { hero: m.hero, weapon: m.weapon, skin: m.skin, ready: m.ready, em: m.em }, !netRoyale());
      if (!res.ok) netSendTo(conn, { t: 'nope', why: res.reason === 'taken' ? `${res.kind === 'hero' ? 'Personagem' : 'Arma'} já é de ${res.owner}.` : 'Escolha inválida.' });
      netBroadcast({ t: 'roster', r: net.roster, ph: net.phase, code: net.code });
      openLobby();
      return;
    }
    case 'bye': case '_close': netDropGuest(from); return;
    case 'ping': return;
  }
  if (!net.inRun || !av) return;
  if (br.active && /^b[a-z]$/.test(m.t)) { brHandleAtHost(from, m); return; }
  switch (m.t) {
    case 'p':
      netApplyPlayerState(from, m.s);
      if (m.fx && m.fx.length) netRelayGuestFx(m.fx, from);
      if (m.ef) for (const [id, fx] of m.ef) {
        const e = net.byNid.get(id); if (!e || e.dead) continue;
        for (const k in fx.st) if (NET_ST_KEYS.includes(k)) e.st[k] = Math.max(e.st[k] || 0, +fx.st[k] || 0);
        e.kb.x += fx.kb[0]; e.kb.z += fx.kb[1]; e.pos.x += fx.dp[0]; e.pos.z += fx.dp[1];
      }
      return;
    case 'd': { const e = net.byNid.get(m.id); if (e && !e.dead) netApply(from, () => damageEnemy(e, Math.max(0, +m.d || 0), m.c || '')); return; }
    case 'kr': { const e = net.byNid.get(m.id); if (e && !e.dead && !e.def.br) netApply(from, () => killEnemy(e)); return; }
    case 'xp': { const e = net.byNid.get(m.id); if (e && !e.dead) netApply(from, () => startExpel(e, +m.d || 0)); return; }
    case 'pc': { const pr = projs.find((q) => q.nid === m.id); if (pr) pr.dead = true; netBroadcast({ t: 'pc', id: m.id }, from); return; }
    case 'brk': netBreakAt(m.x, m.z); netBroadcast(m, from); return;
  }
}
function netDropGuest(id) {
  const i = net.roster.findIndex((p) => p.id === id);
  const conn = net.conns.get(id); net.conns.delete(id); net.lastHeard.delete(id);
  if (conn) { try { conn.close(); } catch (e) { /* gone */ } }
  if (i < 0) return;
  const [gone] = net.roster.splice(i, 1);
  if (br.active && net.host) brGuestGone(id, gone.name);
  const av = net.avatars.get(id); if (av) netRemoveAvatar(av);
  netBroadcast({ t: 'roster', r: net.roster, ph: net.phase, code: net.code, left: gone.name });
  toast(`👥 ${gone.name} saiu da sala`, 2.4);
  openLobby();
}
function netHandleAtGuest(m) {
  switch (m.t) {
    case 'welcome': net.welcomed = true; net.id = m.id; net.code = m.code; net.status = ''; return;
    case 'deny': netFail(m.why || 'Não foi possível entrar.'); return;
    case 'nope': toast('🙅 ' + m.why, 2.2); return;
    case 'roster': {
      net.roster = m.r || []; net.phase = m.ph || net.phase; net.code = m.code || net.code; if (m.md) net.brMode = brModeOf(m.md);
      if (m.left) toast(`👥 ${m.left} saiu da sala`, 2.4);
      if (m.joined && m.joined !== netName()) { toast(`👥 ${m.joined} entrou na sala`, 2.2); AudioSys.sfx('pickup'); }
      if (net.inRun) for (const av of [...net.avatars.values()]) if (!net.roster.some((r) => r.id === av.id)) netRemoveAvatar(av);
      openLobby();
      return;
    }
    case 'bye': netFail('O anfitrião fechou a sala.'); return;
    case '_close': netFail('A conexão com a sala caiu.'); return;
    case 'start': net.roster = m.r || net.roster; net.brSeed = m.sd >>> 0; net.brBots = m.bo ?? 'fill'; net.brMode = brModeOf(m.md); netBeginRun(m.ph); return;
    case 'cd': if (!net.inRun) lobbyStartCountdown(m.n | 0); return;
    case 'ping': return;
  }
  if (!net.inRun) return;
  if (br.active && /^b[a-z]$/.test(m.t)) { brHandleAtGuest(m); return; }
  switch (m.t) {
    case 'room': {
      net.waitingRoom = false; game.room = m.room;
      enterRoom({ type: m.type, reward: m.reward, net: m });
      fade(false); if (game.state === 'transition') game.state = 'play';
      if (m.type === 'pool' && m.room === POOL_START) poolRunIntro();
      return;
    }
    case 'begin': game.begun = true; return;
    case 'clear': netQuietly(() => { if (m.boss) onBossDefeated(); else roomCleared(); }); return;
    case 'exit': if (game.state === 'play') { game.state = 'transition'; fade(true); AudioSys.sfx('door'); if (pool.active) LOCAL_PLAYER.layer = 'surface'; } return;
    case 'over': setTimeout(() => endRun(false), 1600); return;
    case 's': netApplySnapshot(m); return;
    case 'fx': netReplayFx(m.l); return;
    case 'sp': {
      if (net.byNid.has(m.id)) return;
      if (m.ty === 'leleoBebado' && pool.leleoProp) { pool.leleoProp.parent?.remove(pool.leleoProp); disposeOwn(pool.leleoProp); pool.leleoProp = null; }
      brBotSpec = m.bi && typeof m.bi === 'object' ? m.bi : null;
      let e;
      try { e = netApply('H', () => withLayer(NET_LAYERS[m.l], () => spawnEnemy(m.ty, m.x, m.z))); } finally { brBotSpec = null; }
      if (e.def.br && m.bi) brBotAttach(e, m.bi);
      e.nid = m.id; net.byNid.set(m.id, e); e.hp = e.maxHp = m.hp; e.layer = NET_LAYERS[m.l]; e.netInit = false;
      if (m.ty === 'elReyna') e.pop = 0;
      return;
    }
    case 'k': { const e = net.byNid.get(m.id); if (e && !e.dead) netApply('H', () => killEnemy(e)); return; }
    case 'xp': { const e = net.byNid.get(m.id); if (e && !e.dead) netApply('H', () => startExpel(e, +m.d || 0)); return; }
    case 'pc': { const pr = projs.find((q) => q.nid === m.id); if (pr) pr.dead = true; return; }
    case 'hurt': if (LOCAL_PLAYER.alive) hurtPlayer(m.d, m.x ?? undefined, m.z ?? undefined, m.l ?? undefined); return;
    case 'brk': netBreakAt(m.x, m.z); return;
    case 'deck': netQuietly(() => breakLeleoDeck(0, 0)); return;
    case 'bee': {
      const e = net.byNid.get(m.id); if (!e) return;
      netQuietly(() => { swapEnemyModel(e, buildLeleoBee()); e.name = 'CrazyLeleo Abelhudo'; e.r = 1.6; });
      return;
    }
  }
}
function netApplySnapshot(m) {
  net.snapAt = performance.now();
  if (net.stalled) { net.stalled = false; $('hint').style.opacity = 0; }
  if (m.e) netApplyEnemySnapshot(m.e);
  if (m.p) for (const [id, s] of m.p) if (id !== net.id) netApplyPlayerState(id, s);
  if (m.fx) netReplayFx(m.fx);
  if (typeof m.w === 'number') { game.wave = m.w; if (game.waves.length !== m.wn) game.waves = Array.from({ length: m.wn }, () => []); }
  if (m.bg && !game.begun) game.begun = true;
  game.bossE = m.bo ? net.byNid.get(m.bo) || null : null;
  pool.camFocus = m.cf ? { x: m.cf[0], z: m.cf[1] } : null;
  if (m.tia) { if (!tia) netApply('H', () => spawnTia()); if (Array.isArray(m.tia)) tia.net = { x: m.tia[0], z: m.tia[1], f: m.tia[2], vx: m.tia[3], vz: m.tia[4], sw: m.tia[5], t: game.time }; }
  net.exitInfo = m.ex || null;
  if (typeof m.brt === 'number' && br.active) brSyncClock(m.brt, m.bra);
}
// Pots and crates broken by someone else disappear here too (the loot stays with whoever broke them).
function netBreakAt(x, z) {
  const b = world.breakables.find((q) => Math.abs(q.x - x) < 0.05 && Math.abs(q.z - z) < 0.05);
  if (b) netApply('remote', () => breakBreakable(b));
}
function netBreakableBroken(b) {
  if (!net.inRun || net.applying) return;
  netSend({ t: 'brk', x: +b.x.toFixed(3), z: +b.z.toFixed(3) });
}

// ---------- per frame ----------
function netUpdate(dt) {
  if (!net.active) return;
  net.frameAt = performance.now();
  // Process what arrived since the last frame (older snapshots are skipped when a newer one is queued).
  const inbox = net.inbox; net.inbox = [];
  const lastSnap = new Map();
  inbox.forEach(([from, m], i) => { if (m && (m.t === 's' || m.t === 'p')) lastSnap.set(from + m.t, i); });
  inbox.forEach(([from, m, conn], i) => {
    if (m && (m.t === 's' || m.t === 'p') && lastSnap.get(from + m.t) !== i) {
      // keep the effects and enemy changes carried by skipped snapshots
      if (m.fx && m.fx.length) { if (net.host) netRelayGuestFx(m.fx, from); else netReplayFx(m.fx); }
      if (m.t === 'p' && m.ef) netHandle(from, { t: 'p', ef: m.ef }, conn);
      return;
    }
    try { netHandle(from, m, conn); } catch (err) { console.warn('net message', m && m.t, err); }
  });
  if (!net.active) return;
  // Guest: when the host's snapshots stop (its game is in the background or its connection hiccupped) the world
  // holds still here; say why instead of looking frozen for no reason.
  if (net.client && net.inRun && net.snapAt && !net.stalled && net.frameAt - net.snapAt > 2500) { net.stalled = true; showHint('⏸️ Esperando o anfitrião… o jogo dele parou de responder por um instante', 30); }
  net.sendT -= dt;
  if (net.inRun && net.sendT <= 0) {
    net.sendT = NET_TICK;
    if (net.host && br.active) brSendSnapshots();
    else if (net.host) {
      const snap = { t: 's', e: netEnemySnapshot(), p: [['H', netPlayerState()], ...[...net.avatars.values()].filter((a) => a.s).map((a) => [a.id, a.s])], w: game.wave, wn: game.waves.length, bg: game.begun ? 1 : 0, bo: game.bossE && !game.bossE.dead ? game.bossE.nid || 0 : 0, cf: pool.camFocus ? [+pool.camFocus.x.toFixed(2), +pool.camFocus.z.toFixed(2)] : null, tia: tia ? [+tia.pos.x.toFixed(2), +tia.pos.z.toFixed(2), +tia.face.toFixed(2), +tia.vel.x.toFixed(1), +tia.vel.z.toFixed(1), tia.swingT > 0 ? 1 : 0] : 0, ex: net.exitInfo };
      if (net.fxOut.length) { snap.fx = net.fxOut; net.fxOut = []; }
      netBroadcast(snap);
    } else {
      const msg = { t: 'p', s: netPlayerState() };
      if (net.fxOut.length) { msg.fx = net.fxOut; net.fxOut = []; }
      if (net.efx.size) { msg.ef = [...net.efx.entries()]; net.efx = new Map(); }
      netToHost(msg);
    }
  }
  if (!net.inRun) net.fxOut.length = 0;
}
// Closing the tab or the app tells the room right away (instead of waiting for the connection to time out).
addEventListener('pagehide', () => { if (net.host) netBroadcast({ t: 'bye' }); else if (net.client) netToHost({ t: 'bye' }); });
// Heartbeat on a timer, not on frames: a slow phone or a tab in the background (where
// requestAnimationFrame stops) still says it is alive, and a vanished player is noticed.
setInterval(() => {
  if (!net.active) return;
  // A host whose game is in a background tab or minimised (e.g. sending the code on WhatsApp) gets no frames:
  // still answer the lobby so friends can join instead of timing out.
  if (!net.inRun && performance.now() - (net.frameAt || 0) > 1500) { try { netUpdate(0); } catch (err) { console.warn('net lobby', err); } }
  if (net.host) netBroadcast({ t: 'ping' }); else if (net.client && net.hostConn?.open) netToHost({ t: 'ping' });
  const now = performance.now();
  if (net.host) { for (const id of [...net.conns.keys()]) if (now - (net.lastHeard.get(id) || now) > 25000) netDropGuest(id); }
  else if (net.welcomed && now - (net.lastHeard.get('H') || now) > 25000) netFail('Perdemos a conexão com o anfitrião.');
}, 2000);

// ---------- lobby screens ----------
function openMultiplayer(error = '') {
  if (net.active) { openLobby(true); return; }
  net.lobbyOpen = true;
  const back = () => { net.lobbyOpen = false; Menu.close(); };
  Menu.open(`<h1>👥 Multiplayer</h1><h3>Co-op para até 8 amigos (personagens e armas únicos) · 🪂 Battle Royale na Associação Viking para até 20</h3>
    ${error ? `<div class="mp-err">⚠️ ${netEsc(error)}</div>` : ''}
    <div class="mp-form">
      <label>Seu apelido <input id="mpName" maxlength="14" autocomplete="off" spellcheck="false" value="${netEsc(net.name)}" placeholder="Jogador"></label>
      <button class="btn" data-nav="create">🏠 Criar sala</button>
      <div class="mp-or">ou entre na sala de um amigo</div>
      <label>Código da sala <input id="mpCode" maxlength="7" autocomplete="off" spellcheck="false" placeholder="ABCDE" style="text-transform:uppercase"></label>
      <button class="btn" data-nav="join">🔑 Entrar com código</button>
    </div>${brBotsHtml()}
    <div class="btns"><button class="btn alt" data-nav="back">Voltar</button></div>${navHelp()}`,
  { actions: { create: () => { netSaveName(); netCreateRoom(); }, join: netTryJoin, 'br-solo': () => startBrBots('solo'), 'br-duo': () => startBrBots('duo'), back }, onBack: back });
  netWireInput($('mpName'), () => $('mpCode').focus());
  netWireInput($('mpCode'), netTryJoin);
}
// The room code to the clipboard (and the phone's share sheet when there is one).
function netCopyCode() {
  const text = `Entra na minha sala do El Tigre Adventures: código ${net.code}`;
  const done = () => toast(`📋 Código ${net.code} copiado — mande para os amigos!`, 2.4);
  if (navigator.share && touch.on) { navigator.share({ text }).catch(() => {}); return; }
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(net.code).then(done, () => toast(`Código da sala: ${net.code}`, 3)); else toast(`Código da sala: ${net.code}`, 3);
}
function netSaveName() {
  const el = $('mpName'); if (!el) return;
  net.name = el.value.replace(/[<>]/g, '').trim().slice(0, 14);
  try { localStorage.setItem('elTigreNick', net.name); } catch (e) { /* private mode */ }
}
function netTryJoin() {
  netSaveName();
  const code = normalizeRoomCode($('mpCode')?.value);
  if (!validRoomCode(code)) { toast('Digite o código de 5 letras da sala.', 2); $('mpCode')?.focus(); return; }
  netJoinRoom(code);
}
// Typing in a text box must not move the hero, open the pause menu or navigate the menu.
function netWireInput(el, onEnter) {
  if (!el) return;
  for (const type of ['keydown', 'keyup', 'keypress']) el.addEventListener(type, (ev) => {
    ev.stopPropagation();
    if (type === 'keydown' && ev.key === 'Enter') { ev.preventDefault(); el.blur(); onEnter(); }
    else if (type === 'keydown' && ev.key === 'Escape') el.blur();
  });
  el.addEventListener('pointerdown', (ev) => ev.stopPropagation());
}
// The room's mode follows the phase the host picked: the battle royale holds 20 and lets heroes repeat.
function netRoyale() { return !!PHASE_BY_ID[net.phase]?.br; }
// The weapon a roster entry shows: in the battle royale everyone lands empty-handed, so the lobby shows each
// hero holding the weapon they have affinity with instead of a pick.
function lobbyWeapon(r) { return netRoyale() ? HERO_WEAPON_AFFINITY[r.hero] || r.weapon : r.weapon; }
function netRoomMax() { return netRoyale() ? BR_MAX_PLAYERS : NET_MAX_PLAYERS; }
// A guest's effects: replayed here and passed on (in the battle royale only to who can see them).
function netRelayGuestFx(list, from) {
  if (!br.active) { netReplayFx(list); netBroadcast({ t: 'fx', l: list }, from); return; }
  const c = netCameraSubject(), near = list.filter((f) => netFxNear(f, c.pos.x, c.pos.z));
  if (near.length) netReplayFx(near);
  brRelayFx(list, from);
}
function netPick(kind, value) {
  const me = netMe(); if (!me) return;
  if (kind === 'ready') { if (net.host) applyPick(net.roster, 'H', { ready: value }, false); else { me.ready = value; netToHost({ t: 'pick', ready: value }); } AudioSys.sfx(value ? 'ready' : 'back'); if (net.host) netBroadcast({ t: 'roster', r: net.roster, ph: net.phase, code: net.code }); openLobby(); return; }
  const owner = kind === 'skin' || netRoyale() ? null : net.roster.find((p) => p.id !== me.id && p[kind] === value);
  if (owner) { AudioSys.sfx('deny'); toast(`🙅 ${kind === 'hero' ? 'Personagem' : 'Arma'} já é de ${owner.name}.`, 2); return; }
  const change = { [kind]: value };
  if (kind === 'hero') change.skin = netEquippedSkin(value);
  if (kind === 'skin') {
    // a look of this hero that is already unlocked (lobbySkin buys it first); it is also what the hub will wear
    if (value !== 'base' && (HERO_SKIN_BY_ID[value]?.hero !== me.hero || !skinOwned(value))) return;
    meta.equippedSkins ||= {}; meta.equippedSkins[me.hero] = value; saveMeta();
  }
  if (net.host) { applyPick(net.roster, 'H', change, !netRoyale()); netBroadcast({ t: 'roster', r: net.roster, ph: net.phase, code: net.code }); openLobby(); }
  else { Object.assign(me, change); netToHost({ t: 'pick', ...change }); openLobby(); }
}
// The wardrobe inside the room: wearing a look, or unlocking it with Tigritos first (everyone sees it on the stage).
function lobbySkin(id) {
  const me = netMe(); if (!me) return;
  const skin = id === 'base' ? null : HERO_SKIN_BY_ID[id];
  if (skin && skin.hero !== me.hero) return;
  if (skin && !skinOwned(skin.id)) {
    if (!canAffordSkin(meta, skin)) { AudioSys.sfx('deny'); toast(`😅 Faltam ${skinMissingText(meta, skin)} para ${skin.name}. Tigritos vêm da vitória no Battle Royale (🐯 ${BR_WIN_TIGRITOS} por vitória).`, 2.8); return; }
    paySkin(meta, skin); saveMeta();
    AudioSys.sfx('boon'); toast(`${skin.icon} ${skin.name} desbloqueada e vestida!`, 2.4);
  } else if (skin && me.skin === skin.id) { id = 'base'; AudioSys.sfx('back'); } // tap the worn look again to take it off
  else AudioSys.sfx('pickup');
  netPick('skin', id);
}
// Refreshes the lobby when it is on screen; `force` brings it up (the 👥 button, back from a run).
function openLobby(force = false) {
  if (!net.active || net.inRun) return;
  if (game.state !== 'hub' && game.state !== 'title' && game.state !== 'win' && game.state !== 'dead') return;
  if (!net.lobbyOpen && (!force || Menu.active)) return;
  net.lobbyOpen = true;
  const focus = Menu.active ? Math.max(0, Menu.idx) : 0;
  const leave = () => netLeave();
  const close = () => { net.lobbyOpen = false; Menu.close(); };
  if (net.status || !netMe()) {
    Menu.open(`<div class="lb-panel"><div class="lb-head"><div class="lb-code">👥 Sala</div><div class="lb-sub">${netEsc(net.status || 'Conectando…')}</div></div><div class="mp-wait"><span></span><span></span><span></span></div>
      <div class="btns"><button class="btn alt" data-nav="cancel">Cancelar</button></div>${navHelp()}</div>`, { actions: { cancel: leave }, onBack: leave, cls: 'lobby' });
    lobbyStageSync();
    return;
  }
  const me = netMe(), royale = netRoyale(), max = netRoomMax();
  const roster = net.roster.map((p) => `<div class="lb-row${p.id === me.id ? ' me' : ''}${p.ready ? ' ok' : ''}" title="${heroDisplayName(p.hero)} · ${WEAPONS[lobbyWeapon(p)].name}"><span class="ic">${HERO_POWER_ICON[p.hero]}</span>${p.id === 'H' ? '👑 ' : ''}<b>${netEsc(p.name)}</b> <span class="lb-rw">${WEAPONS[lobbyWeapon(p)].icon}</span>${p.ready ? ' ✅' : ''}</div>`).join('');
  const taken = (kind, v) => (royale ? null : net.roster.find((p) => p.id !== me.id && p[kind] === v));
  const heroes = NET_HERO_ORDER.map((h) => { const o = taken('hero', h); return `<button class="mp-c${me.hero === h ? ' on' : ''}${o ? ' taken' : ''}" data-nav="hero" data-v="${h}" title="${o ? 'Escolhido por ' + netEsc(o.name) : HEROES[h].desc}"><span class="ic">${HERO_POWER_ICON[h]}</span>${heroDisplayName(h).split(' ')[0]}${o ? `<small>${netEsc(o.name)}</small>` : ''}</button>`; }).join('');
  const weapons = NET_WEAPON_ORDER.map((w) => { const o = taken('weapon', w); return `<button class="mp-c${me.weapon === w ? ' on' : ''}${o ? ' taken' : ''}" data-nav="weapon" data-v="${w}" title="${o ? 'Escolhida por ' + netEsc(o.name) : WEAPONS[w].name}"><span class="ic">${WEAPONS[w].icon}</span>${WEAPONS[w].name.split(' ')[0]}${o ? `<small>${netEsc(o.name)}</small>` : ''}</button>`; }).join('');
  const ph = PHASE_BY_ID[net.phase] || PHASES[0];
  const phases = net.host
    ? lobbyPhases(meta.cleared).map((p) => `<button class="mp-c wide${p.id === net.phase ? ' on' : ''}" data-nav="phase" data-v="${p.id}"><span class="ic">${p.icon}</span>${p.name}</button>`).join('')
    : `<div class="mp-c wide on"><span class="ic">${ph.icon}</span>${ph.name}</div>`;
  const skins = (HERO_SKINS[me.hero] || []).length ? [null, ...HERO_SKINS[me.hero]].map((k) => {
    const id = k ? k.id : 'base', owned = !k || skinOwned(k.id), on = (me.skin || 'base') === id;
    const price = owned ? '' : `<small>🔒 ${skinPriceText(k)}</small>`;
    return `<button class="mp-c${on ? ' on' : ''}${owned ? '' : ' locked'}" data-nav="skin" data-v="${id}" title="${k ? (k.power ? `Especial: ${k.power}.` : k.name) : 'Roupa normal do personagem'}"><span class="ic">${k ? k.icon : HERO_POWER_ICON[me.hero]}</span>${k ? k.name : 'Normal'}${price}</button>`;
  }).join('') : `<div class="mp-c wide on"><span class="ic">👕</span>${heroDisplayName(me.hero)} ainda não tem fantasias</div>`;
  const emotes = LOBBY_EMOTES.map((k) => { const ui = lobbyEmoteUi(k, me.hero, me.skin); return `<button class="mp-c em${k === 'hero' ? ' hero' : ''}" data-nav="em" data-v="${k}" title="${k === 'hero' ? 'Emote especial do personagem (tecla B)' : ''}"><span class="ic">${ui[0]}</span>${ui[1]}</button>`; }).join('');
  const ready = net.roster.filter((p) => p.ready || p.id === 'H').length;
  const mainBtn = net.host
    ? `<button class="btn" data-nav="start">${lobby.cd > 0 ? 'Começando…' : `Começar ▶${net.roster.length > 1 ? ` <small>${ready}/${net.roster.length} prontos</small>` : ''}`}</button>`
    : `<button class="btn${me.ready ? ' ok' : ''}" data-nav="ready">${me.ready ? '✅ Pronto!' : 'Marcar pronto'}</button>`;
  const html = `<div class="lb-panel">
    <div class="lb-head"><div class="lb-code">Sala <span class="mp-code" data-nav="copy" title="Copiar o código">${net.code}</span></div><div class="lb-sub">${net.host ? 'Passe o código para os amigos' : 'Esperando o anfitrião começar'} · 👥 ${net.roster.length}/${max}${royale ? ` · ${BR_MODES[brModeOf(net.brMode)].icon} ${BR_MODES[brModeOf(net.brMode)].name} · personagens podem repetir` : ''}</div></div>
    <div class="lb-list">${roster}</div>
    <div class="mp-sec">Seu personagem</div><div class="mp-grid">${heroes}</div>
    <div class="mp-sec">Sua fantasia · 🐯 ${meta.tigritos || 0} Tigritos${settings.allSkins ? ' · 🧪 modo teste: todas liberadas' : ''}</div><div class="mp-grid">${skins}</div>
    ${royale ? '' : `<div class="mp-sec">Sua arma</div><div class="mp-grid">${weapons}</div>`}
    <div class="mp-sec">Fase</div><div class="mp-grid">${phases}</div>${royale && net.host ? `
    <div class="mp-sec">Modo do battle royale</div><div class="mp-grid">${Object.values(BR_MODES).map((o) => `<button class="mp-c wide${brModeOf(net.brMode) === o.id ? ' on' : ''}" data-nav="mode" data-v="${o.id}"><span class="ic">${o.icon}</span>${o.name}<small>${o.desc}</small></button>`).join('')}</div>
    <div class="mp-sec">Bots no battle royale</div><div class="mp-grid">${BR_BOT_OPTIONS.map((o) => { const n = brModeOf(net.brMode) === 'duo' ? brDuoBotCount(net.roster.length, o) : brBotCount(net.roster.length, o); return `<button class="mp-c${(net.brBots ?? 'fill') === o ? ' on' : ''}" data-nav="bots" data-v="${o}"><span class="ic">🤖</span>${o === 'fill' ? `Completar ${BR_MAX_PLAYERS}<small>${n} bots</small>` : o ? `${o} bots${n !== o ? `<small>${n} nas duplas</small>` : ''}` : n ? `Sem bots<small>${n} nas duplas</small>` : 'Sem bots'}</button>`; }).join('')}</div>` : ''}
    <div class="mp-sec">Emotes</div><div class="mp-grid">${emotes}</div>
    <div class="lb-spin">🔄 ${inputDevice === 'pad' ? 'Analógico direito gira os bonecos' : inputDevice === 'touch' ? 'Arraste o palco para girar os bonecos' : 'Arraste o palco com o mouse para girar os bonecos'}</div>
    <div class="btns h">${mainBtn}<button class="btn alt" data-nav="hide">Esconder</button><button class="btn danger" data-nav="leave">Sair da sala</button></div>${navHelp(true)}</div>`;
  const opts = { actions: {
    hero: (el) => netPick('hero', el.dataset.v), weapon: (el) => netPick('weapon', el.dataset.v), skin: (el) => lobbySkin(el.dataset.v),
    phase: (el) => {
      if (!PHASE_BY_ID[el.dataset.v]?.br && net.roster.length > NET_MAX_PLAYERS) { AudioSys.sfx('deny'); toast(`O co-op aceita até ${NET_MAX_PLAYERS} jogadores.`, 2.4); return; }
      net.phase = el.dataset.v; netBroadcast({ t: 'roster', r: net.roster, ph: net.phase, code: net.code }); openLobby();
    },
    bots: (el) => { const v = el.dataset.v; net.brBots = v === 'fill' ? 'fill' : +v; openLobby(); },
    mode: (el) => { net.brMode = brModeOf(el.dataset.v); netBroadcast({ t: 'roster', r: net.roster, ph: net.phase, code: net.code, md: net.brMode }); openLobby(); },
    em: (el) => lobbyEmote(el.dataset.v),
    copy: () => netCopyCode(),
    ready: () => netPick('ready', !netMe()?.ready),
    start: netStartRun, leave, hide: () => { close(); toast('👥 A sala continua aberta: use o botão 👥 para voltar.', 2.6); },
  }, onBack: close, focus, cls: 'lobby' };
  // Someone else picking a hero, weapon or skin must not restart this player's screen: when the room is already
  // on screen only the blocks that changed are redrawn (scroll and focus stay put).
  if (!(Menu.active && $('modal').classList.contains('lobby') && $('modal').querySelector('.lb-panel .lb-list') && Menu.refresh(html, opts))) Menu.open(html, opts);
  lobbyStageSync();
}
