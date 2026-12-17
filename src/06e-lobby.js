// ================= multiplayer lobby stage =================
// While the room is open the party's heroes stand on a lit stage (Fortnite-style): each machine shows the
// whole roster with names, crowns and the weapons picked, updated live as people pick and join. The lobby
// menu docks to the side so the stage stays in view; emotes and the start countdown are shared over the net.
const LOBBY_POS = { x: 0, z: 64 }, LOBBY_SKY = new THREE.Color('#1c2444'), HUB_SKY_COLOR = new THREE.Color(DRY_SKY);
const LOBBY_TIER_D = 1.7, LOBBY_TIER_H = 0.42;
const LOBBY_EMOTE_DUR = { hero: 5, wave: 1.8, dance: 2.8, punch: 1.5, jump: 0.9 };
const LOBBY_EMOTE_UI = { hero: ['⭐', 'Especial'], wave: ['👋', 'Acenar'], dance: ['💃', 'Dançar'], punch: ['🥊', 'Socar'], jump: ['🦘', 'Pular'] };
// The menu shows the hero's own emote (icon and name) in place of the generic 'hero' entry.
function lobbyEmoteUi(kind, hero, skin = 'base') { return kind === 'hero' ? EMOTE_UI[emoteKey(hero, skin)] || LOBBY_EMOTE_UI.hero : LOBBY_EMOTE_UI[kind]; }
const lobby = { on: false, k: 0, group: null, members: new Map(), width: 0, t: 0, cd: 0, cdN: -1, head: null, panels: [], glow: null, theme: '', skyOn: false, yaw: 0, yawV: 0, drag: null, spinT: -9 };
// Turning the heroes: drag sideways on the stage (mouse or finger) or push the right stick; every figure
// turns in place by the same angle, keeps a little momentum when let go, and eases back to face the
// camera a few seconds after the last touch. It is local only: nothing is sent to the room.
const LOBBY_SPIN = { drag: 0.012, fling: 30, friction: 3.5, stick: 3.2, rest: 3.5, restRate: 2.2 };
const _lobbyOff = new THREE.Vector3(), _lobbyTarget = new THREE.Vector3();

// The stage shows while the room's lobby menu is on screen in the hub.
function lobbyWanted() { return net.active && !net.inRun && net.lobbyOpen && Menu.active && game.state === 'hub'; }

// ---------- the stage ----------
function lobbyBuildStage() {
  if (lobby.group) return;
  const g = new THREE.Group(); g.position.set(LOBBY_POS.x, 0, LOBBY_POS.z); scene.add(g); lobby.group = g;
  // round platform with a gold rim, a lit inner ring and steps at the front
  mk(CYL(11, 11.6, 0.5, 56), '#1f2340', 0, -0.25, 0, g, false);
  mk(CYL(11.1, 11.1, 0.06, 56), '#ffd166', 0, -0.02, 0, g, false);
  mk(CYL(8.6, 8.6, 0.04, 56), '#2a2f55', 0, 0.01, 0, g, false);
  const glow = new THREE.Mesh(ringGeo, holoMat('#4cc9f0', 0.5)); glow.userData.ownMat = true; glow.scale.setScalar(8.7); glow.position.y = 0.04; g.add(glow); lobby.glow = glow;
  for (const [r, op] of [[6.2, 0.18], [3.6, 0.12]]) { const ring = new THREE.Mesh(ringGeo, holoMat('#ffd166', op)); ring.userData.ownMat = true; ring.scale.setScalar(r); ring.position.y = 0.035; g.add(ring); }
  // two raised tiers at the back for the bigger rooms
  for (const r of [1, 2]) {
    mk(BOX(17 - r * 1.5, r * LOBBY_TIER_H, LOBBY_TIER_D), '#262b4e', 0, r * LOBBY_TIER_H / 2, -r * LOBBY_TIER_D, g, false);
    mk(BOX(17 - r * 1.5, 0.05, LOBBY_TIER_D), '#ffd166', 0, r * LOBBY_TIER_H + 0.01, -r * LOBBY_TIER_D, g, false).material = holoMat('#ffd166', 0.12);
  }
  // the phase's hologram floats over the back of the stage
  const holder = new THREE.Group(); holder.position.set(-3.2, 2.2, -4.5); g.add(holder); lobby.holder = holder;
  // backdrop: an arc of tall panels behind the heroes, lit in the phase colour
  lobby.panels = [];
  for (let i = 0; i < 15; i++) {
    const a = Math.PI + (i - 7) * 0.165, x = Math.sin(a) * 12.4, z = Math.cos(a) * 12.4;
    const lit = i % 2 === 0, mat = lit ? new THREE.MeshStandardMaterial({ color: '#4cc9f0', emissive: '#4cc9f0', emissiveIntensity: 0.35, roughness: 0.6 }) : M('#171a30');
    const panel = mk(BOX(2.1, 8 + Math.abs(i - 7) * 0.35, 0.4), mat, x, 4 + Math.abs(i - 7) * 0.17, z, g, false);
    panel.rotation.y = a + Math.PI; panel.userData.ownMat = lit;
    if (lit) lobby.panels.push(panel);
    mk(BOX(2.3, 0.25, 0.6), '#ffd166', x, 0.12, z, g, false).rotation.y = a + Math.PI;
  }
  // light beams from the rig above
  for (const s of [-1, 1]) for (const z of [-3, 3]) {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 2.4, 11, 16, 1, true), holoMat('#ffffff', 0.05)); beam.userData.ownMat = true;
    beam.position.set(s * 6.5, 5.5, z); beam.rotation.z = -s * 0.25; g.add(beam);
  }
  lobby.head = makeLabel('', LOBBY_POS.x, 1.7, LOBBY_POS.z - 11.8); lobby.head.el.className = 'wl lb-head'; lobby.head.visible = false;
  lobby.theme = '';
}
function lobbyClearStage() {
  for (const m of lobby.members.values()) lobbyRemoveMember(m);
  lobby.members.clear();
  if (lobby.group) { scene.remove(lobby.group); disposeOwn(lobby.group); lobby.group = null; }
  removeLabel(lobby.head); lobby.head = null; lobby.panels = []; lobby.glow = null; lobby.holder = null; lobby.holoId = ''; lobby.theme = '';
  lobby.cd = 0; lobby.cdN = -1; $('lbCount').classList.add('hidden');
  lobby.on = false; lobby.k = 0; lobby.skyOn = false; document.body.classList.remove('lobby');
  lobby.yaw = 0; lobby.yawV = 0; lobby.drag = null; renderer.domElement.classList.remove('drag');
}
// Backdrop colours and the big sign follow the phase the host picked.
function lobbyTheme() {
  if (!lobby.group) return;
  const ph = PHASE_BY_ID[net.phase] || PHASES[0], max = netRoomMax();
  const key = [ph.id, net.code, net.roster.length, max].join('|');
  if (key === lobby.theme) return;
  lobby.theme = key;
  for (const p of lobby.panels) { p.material.color.set(ph.color); p.material.emissive.set(ph.color); }
  lobby.glow.material.color.set(ph.color);
  if (lobby.holoId !== ph.id) {
    lobby.holoId = ph.id;
    while (lobby.holder.children.length) { const c = lobby.holder.children[0]; lobby.holder.remove(c); disposeOwn(c); }
    const holo = hologramize(phaseHologramModel(ph), holoMat(ph.color, 0.55)); holo.scale.setScalar(1.7); lobby.holder.add(holo);
  }
  lobby.head.el.innerHTML = `${ph.icon} ${ph.name}<small>Sala <b>${netEsc(net.code || '…')}</b> · ${net.roster.length}/${max} jogadores</small>`;
}

// ---------- the heroes on it ----------
// Centre-out seating: the local hero in front and centre, the others spreading to both sides (two rows past six).
function lobbySlots(n) {
  const slots = [], rows = n <= 6 ? 1 : n <= 14 ? 2 : 3, per = Math.ceil(n / rows), sp = 1.45;
  for (let r = 0, left = n; r < rows; r++) {
    const count = Math.min(per, left); left -= count;
    for (let i = 0; i < count; i++) {
      const off = Math.ceil(i / 2) * (i % 2 ? -1 : 1), x = off * sp + (count % 2 ? 0 : sp / 2);
      slots.push({ x, z: -r * LOBBY_TIER_D - Math.abs(x) * 0.06, y: r * LOBBY_TIER_H, face: -x * 0.05 });
    }
  }
  return slots;
}
function lobbyMakeMember(r, key, slot) {
  const rig = buildKid(heroLook(r.hero, r.skin || 'base'));
  rig.root.scale.setScalar(heroScale(r.hero)); rig.root.position.set(slot.x, slot.y, slot.z); rig.root.rotation.y = slot.face;
  const wMesh = equipWeapon(rig, lobbyWeapon(r));
  lobby.group.add(rig.root);
  const me = r.id === net.id;
  const disc = new THREE.Mesh(circGeo, holoMat(me ? '#ffd166' : '#4cc9f0', me ? 0.35 : 0.16)); disc.userData.ownMat = true; disc.scale.setScalar(0.85); disc.position.set(slot.x, slot.y + 0.05, slot.z); lobby.group.add(disc);
  const label = makeLabel('', LOBBY_POS.x + slot.x, slot.y + 2.45 * heroScale(r.hero), LOBBY_POS.z + slot.z);
  label.el.className = 'wl lb-tag' + (me ? ' me' : '');
  return { id: r.id, key, rig, wMesh, disc, label, hero: r.hero, skin: r.skin || 'base', weapon: lobbyWeapon(r), me, slot, x: slot.x, z: slot.z, seed: Math.random() * 7, em: null, emT: 0, emn: 0, nextIdle: lobby.t + rand(4, 12), tag: '' };
}
function lobbyRemoveMember(m) {
  if (!lobby.group) return;
  if (m.who) emoteEnd(m.who);
  lobby.group.remove(m.rig.root); disposeOwn(m.rig.root);
  lobby.group.remove(m.disc); m.disc.material.dispose();
  removeLabel(m.label);
}
// Rebuilds what changed on the stage from the roster (called whenever the lobby refreshes).
function lobbyStageSync() {
  if (!lobby.group) return;
  const roster = net.roster, live = lobby.on && lobby.t > 0.6;
  for (const [id, m] of lobby.members) if (!roster.some((r) => r.id === id)) {
    if (live) { burst(LOBBY_POS.x + m.x, 1, LOBBY_POS.z + m.z, ['#8d99ae', '#ffffff'], 14, 3, 0.16, 0.5); AudioSys.sfx('back'); }
    lobbyRemoveMember(m); lobby.members.delete(id);
  }
  const order = [...roster].sort((a, b) => (a.id === net.id ? -1 : b.id === net.id ? 1 : 0));
  const slots = lobbySlots(order.length), compact = order.length > 6;
  order.forEach((r, i) => {
    const key = [r.hero, r.skin || 'base', lobbyWeapon(r)].join('|'), slot = slots[i];
    let m = lobby.members.get(r.id);
    if (m && m.key !== key) {
      // a new pick: the hero changes clothes or weapon in a puff of sparks
      if (live) { burst(LOBBY_POS.x + m.x, 1.1, LOBBY_POS.z + m.z, ['#ffd166', '#ffffff', '#4cc9f0'], 16, 3.5, 0.16, 0.5); AudioSys.sfx(r.hero !== m.hero ? 'materialize' : 'pickup'); }
      const keep = { x: m.x, z: m.z, seed: m.seed, emn: m.emn, nextIdle: m.nextIdle };
      lobbyRemoveMember(m); m = lobbyMakeMember(r, key, slot); Object.assign(m, keep); lobby.members.set(r.id, m);
    } else if (!m) {
      m = lobbyMakeMember(r, key, slot); lobby.members.set(r.id, m);
      m.emn = r.emn || 0;
      if (live) { burst(LOBBY_POS.x + slot.x, 1, LOBBY_POS.z + slot.z, ['#06d6a0', '#ffffff', '#ffd166'], 22, 4, 0.18, 0.6); AudioSys.sfx('materialize'); }
    }
    m.slot = slot; m.entry = r;
    // big rooms get name-only tags so they do not pile up over the rows
    const tag = `${r.id === 'H' ? '👑 ' : ''}<b>${netEsc(r.name)}</b>${m.me ? ' <em>você</em>' : ''}${r.ready ? ' ✅' : ''}${compact ? '' : `<small>${HERO_POWER_ICON[r.hero]} ${heroDisplayName(r.hero)} · ${WEAPONS[lobbyWeapon(r)].icon} ${WEAPONS[lobbyWeapon(r)].name.split(' ')[0]}</small>`}`;
    if (tag !== m.tag) { m.tag = tag; m.label.el.innerHTML = tag; m.label.el.classList.toggle('ok', !!r.ready); m.label.el.classList.toggle('sm', compact); }
    if ((r.emn || 0) !== m.emn) { m.emn = r.emn || 0; if (r.em) lobbyPlayEmote(m, r.em); }
  });
  lobby.width = slots.length ? Math.max(...slots.map((s) => Math.abs(s.x))) * 2 + 0.8 : 0;
  lobbyTheme();
}
function lobbyPlayEmote(m, kind) {
  if (!LOBBY_EMOTE_DUR[kind]) return;
  if (m.who) emoteEnd(m.who);
  m.em = kind; m.emT = 0; m.nextIdle = lobby.t + rand(8, 18);
  // The hero's signature emote runs the in-game script on the stage figure (props sit in world space).
  if (kind === 'hero') {
    m.who ||= { rig: m.rig, root: m.rig.root, wMesh: m.wMesh, hero: m.hero, skin: m.skin, pos: new THREE.Vector3(), face: m.slot.face, alive: true, emote: null };
    m.who.pos.set(LOBBY_POS.x + m.x, 0, LOBBY_POS.z + m.z); m.who.face = m.slot.face + lobby.yaw;
    if (!emoteBegin(m.who, m.hero)) m.em = null;
  }
}
// Your own emote: shown here at once and sent to the room (the roster carries it to everyone).
function lobbyEmote(kind) {
  const me = netMe(); if (!me || !LOBBY_EMOTE_DUR[kind]) return;
  if (net.host) { applyPick(net.roster, 'H', { em: kind }, false); netBroadcast({ t: 'roster', r: net.roster, ph: net.phase, code: net.code }); }
  else { me.em = kind; me.emn = (me.emn || 0) + 1; netToHost({ t: 'pick', em: kind }); }
  lobbyStageSync();
}
function lobbyAnimMember(m, dt) {
  const rig = m.rig, t = lobby.t, ph = t * 1.7 + m.seed;
  m.x = damp(m.x, m.slot.x, 7, dt); m.z = damp(m.z, m.slot.z, 7, dt); m.y = damp(m.y ?? m.slot.y, m.slot.y, 7, dt);
  rig.root.rotation.y = m.slot.face + lobby.yaw;
  m.label.x = LOBBY_POS.x + m.x; m.label.z = LOBBY_POS.z + m.z; m.label.y = m.y + 2.45 * heroScale(m.hero); m.disc.position.set(m.x, m.y + 0.05, m.z);
  // easy idle: a breath, a look around, gloves up on guard
  animHero(m.hero, rig, 0.1, ph);
  rig.head.rotation.y = Math.sin(t * 0.6 + m.seed) * 0.3; rig.head.rotation.z = Math.sin(t * 0.9 + m.seed) * 0.05;
  if (m.weapon === 'luvas') { rig.arms[0].rotation.set(-1.15 + Math.sin(ph) * 0.05, 0.3, 0); rig.arms[1].rotation.set(-1.15 - Math.sin(ph) * 0.05, -0.3, 0); }
  else rig.arms[0].rotation.set(Math.min(-0.35, carryArmX(m.weapon, 0, 0)) + Math.sin(ph) * 0.05, 0, -0.1);
  let y = 0, spin = 0;
  if (m.em === 'hero') {
    const who = m.who; who.pos.set(LOBBY_POS.x + m.x, 0, LOBBY_POS.z + m.z);
    netQuietly(() => emoteFrame(who, dt));
    if (!who.emote) m.em = null;
    else { rig.root.position.set(m.x, m.y + who.emote.hop, m.z); return; }
  }
  if (m.em) {
    const k = (m.emT += dt) / LOBBY_EMOTE_DUR[m.em];
    if (k >= 1) m.em = null;
    else if (m.em === 'wave') { rig.arms[1].rotation.set(-2.9, 0, 0.3 + Math.sin(m.emT * 16) * 0.35); rig.head.rotation.z = 0.15; }
    else if (m.em === 'dance') {
      const s = Math.sin(m.emT * 7.5);
      spin = s * 0.5; y = Math.abs(s) * 0.14;
      rig.arms[0].rotation.set(-1.5 + s * 0.7, 0, -0.6); rig.arms[1].rotation.set(-1.5 - s * 0.7, 0, 0.6);
      rig.legs[0].rotation.x = s * 0.5; rig.legs[1].rotation.x = -s * 0.5;
    } else if (m.em === 'punch') {
      const step = 0.36, i = Math.floor(m.emT / step), kk = (m.emT % step) / step, side = i % 2 ? -1 : 1;
      const arm = swingArm(rig, 'luvas', side), other = side < 0 ? rig.arms[0] : rig.arms[1];
      arm.rotation.set(-1.5, side * (1 - 2 * kk) * 1.1, 0); other.rotation.set(-1.4, -side * 0.35, 0); spin = side * (1 - 2 * kk) * 0.3;
      if (m.emI !== i) { m.emI = i; if (lobby.on) { AudioSys.sfx('punch'); particle(LOBBY_POS.x + m.x + side * 0.4, 1.3, LOBBY_POS.z + m.z + 0.7, side * 2, 1, 2, '#ffd166', 0.12, 0.3, -6); } }
    } else if (m.em === 'jump') { y = Math.sin(Math.PI * k) * 1.0; rig.arms[0].rotation.set(-2.7, 0, -0.3); rig.arms[1].rotation.set(-2.7, 0, 0.3); }
  }
  if (!m.em && t > m.nextIdle) lobbyPlayEmote(m, pick(m.weapon === 'luvas' ? ['punch', 'wave', 'jump', 'hero'] : ['wave', 'jump', 'dance', 'hero']));
  rig.root.position.set(m.x, m.y + y, m.z); rig.body.rotation.y = damp(rig.body.rotation.y, spin, m.em === 'dance' || m.em === 'punch' ? 30 : 10, dt);
  if (!m.em) { rig.arms[1].rotation.z = damp(rig.arms[1].rotation.z, 0, 12, dt); rig.arms[0].rotation.z = damp(rig.arms[0].rotation.z, m.weapon === 'luvas' ? 0 : -0.1, 12, dt); }
  m.disc.material.opacity = (m.me ? 0.35 : 0.16) * (0.85 + Math.sin(t * 3 + m.seed) * 0.15);
}

// ---------- turning the heroes (drag / right stick) ----------
function lobbySpin(dt) {
  const S = LOBBY_SPIN;
  if (Math.abs(gamepad.aimX) > 0.2) { lobby.yaw += gamepad.aimX * dt * S.stick; lobby.yawV = 0; lobby.spinT = lobby.t; }
  if (lobby.drag) { lobby.spinT = lobby.t; return; }
  if (Math.abs(lobby.yawV) > 0.01) { lobby.yaw += lobby.yawV * dt; lobby.yawV *= Math.exp(-dt * S.friction); lobby.spinT = lobby.t; }
  else if (lobby.t - lobby.spinT > S.rest && lobby.yaw) {
    // back to the front the short way round (the drag angle may have wound several turns)
    lobby.yaw = angDiff(0, lobby.yaw); lobby.yaw = damp(lobby.yaw, 0, S.restRate, dt);
    if (Math.abs(lobby.yaw) < 0.002) lobby.yaw = 0;
  }
}
// The stage sits beside the docked menu, so a press on the 3D view while the room is open starts a turn
// (and never walks the hero in the yard: the hub's tap-to-move listener is registered after this one).
renderer.domElement.addEventListener('pointerdown', (ev) => {
  if (!lobby.on || lobby.drag || ev.button > 0) return;
  ev.preventDefault(); ev.stopImmediatePropagation(); AudioSys.init();
  lobby.drag = { id: ev.pointerId, x: ev.clientX, yaw: lobby.yaw, lastX: ev.clientX, v: 0 }; lobby.yawV = 0; lobby.spinT = lobby.t;
  try { renderer.domElement.setPointerCapture(ev.pointerId); } catch (err) { /* ignore */ }
  renderer.domElement.classList.add('drag');
});
addEventListener('pointermove', (ev) => {
  const d = lobby.drag; if (!d || d.id !== ev.pointerId) return;
  lobby.yaw = d.yaw + (ev.clientX - d.x) * LOBBY_SPIN.drag; d.v = (ev.clientX - d.lastX) * LOBBY_SPIN.drag; d.lastX = ev.clientX; lobby.spinT = lobby.t;
});
function lobbyDragEnd(ev) {
  const d = lobby.drag; if (!d || d.id !== ev.pointerId) return;
  lobby.yawV = clamp(d.v * LOBBY_SPIN.fling, -12, 12); lobby.drag = null; lobby.spinT = lobby.t; renderer.domElement.classList.remove('drag');
}
addEventListener('pointerup', lobbyDragEnd); addEventListener('pointercancel', lobbyDragEnd);

// ---------- per frame: visibility, sky, countdown ----------
function lobbyUpdate(dt) {
  const want = lobbyWanted();
  if (want && !lobby.group) lobbyBuildStage();
  if (want !== lobby.on) {
    lobby.on = want;
    document.body.classList.toggle('lobby', want);
    if (want) { lobby.t = 0; for (const st of hub.stations) st.label.visible = false; lobbyStageSync(); }
  }
  if (lobby.group) {
    lobby.group.visible = lobby.on || lobby.k > 0.02;
    if (lobby.head) lobby.head.visible = lobby.on;
    for (const m of lobby.members.values()) m.label.visible = lobby.on;
  }
  if (!lobby.on && lobby.k < 0.001) {
    if (lobby.skyOn) { lobby.skyOn = false; if (game.state === 'hub' && !pool.active) { scene.background.copy(HUB_SKY_COLOR); scene.fog.color.copy(HUB_SKY_COLOR); } }
    return;
  }
  lobby.t += dt;
  lobby.k = damp(lobby.k, lobby.on ? 1 : 0, 5, dt);
  if (lobby.on && pressed.KeyB) lobbyEmote('hero');
  if (lobby.on) lobbySpin(dt);
  if (lobby.on) for (const m of lobby.members.values()) lobbyAnimMember(m, dt);
  if (lobby.glow) { lobby.glow.material.opacity = 0.35 + Math.sin(lobby.t * 2) * 0.12; lobby.glow.rotation.y += dt * 0.15; }
  if (lobby.holder) { lobby.holder.rotation.y = lobby.t * 0.5; lobby.holder.position.y = 2.2 + Math.sin(lobby.t * 1.4) * 0.2; }
  if (lobby.on && Math.random() < dt * 6) particle(LOBBY_POS.x + rand(-9, 9), rand(0.2, 1), LOBBY_POS.z + rand(-6, 4), 0, rand(0.6, 1.4), 0, pick(['#ffd166', '#4cc9f0', '#ffffff']), 0.07, 2.2, 0.2, 0.4);
  // dusk sky over the stage, the yard's afternoon light back when the menu closes
  if (game.state === 'hub' && !pool.active) { lobby.skyOn = true; scene.background.lerpColors(HUB_SKY_COLOR, LOBBY_SKY, lobby.k); scene.fog.color.copy(scene.background); }
  lobbyCountdown(dt);
}
// Camera: a low, wide shot of the stage; the heroes sit left of the docked menu (above it on phones).
function lobbyCamera(dt) {
  const portrait = camera.aspect < 1, tan = Math.tan(camera.fov * Math.PI / 360), aspect = camera.aspect;
  const width = Math.max(2.6, lobby.width), room = portrait ? 1 : 0.55;
  const dist = clamp(Math.max(10, width * (portrait ? 1.45 : 1.15) / (room * 2 * tan * aspect) + 2, portrait ? width * 1.1 / (2 * tan) + 6 : 0), 10, 60);
  const shiftX = portrait ? 0 : 0.45 * dist * tan * aspect, lookY = 1.2 - (portrait ? 0.42 : 0.1) * dist * tan;
  _lobbyTarget.set(LOBBY_POS.x + shiftX, lookY, LOBBY_POS.z);
  _lobbyOff.set(0, dist * 0.36, dist);
  const k = lobby.k;
  camTarget.x = damp(camTarget.x, _lobbyTarget.x, 6, dt); camTarget.z = damp(camTarget.z, _lobbyTarget.z, 6, dt); camTarget.y = damp(camTarget.y, _lobbyTarget.y * k, 6, dt);
  camera.position.copy(camTarget).add(_lobbyOff.lerp(camOffset(HUB_CAM_OFF), 1 - k));
}
// The host's "Começar" counts down on every screen before the run starts.
function lobbyStartCountdown(n = 3) {
  lobby.cd = n + 0.05; lobby.cdN = -1;
  if (net.host) netBroadcast({ t: 'cd', n });
}
function lobbyCountdown(dt) {
  const el = $('lbCount');
  if (lobby.cd <= 0) { if (!el.classList.contains('hidden')) el.classList.add('hidden'); return; }
  lobby.cd -= dt;
  const n = Math.max(0, Math.ceil(lobby.cd));
  if (n !== lobby.cdN) {
    lobby.cdN = n; el.textContent = n > 0 ? String(n) : 'VAI!'; el.classList.remove('hidden', 'pop'); void el.offsetWidth; el.classList.add('pop');
    AudioSys.sfx(n > 0 ? 'bleep' : 'whistle');
    if (n > 0) for (const m of lobby.members.values()) if (!m.em || m.em === 'jump') lobbyPlayEmote(m, 'jump');
  }
  if (lobby.cd <= 0) { lobby.cd = 0; if (net.host && !net.inRun) netLaunchRun(); }
}
