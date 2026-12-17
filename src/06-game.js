// ================= game flow =================
// Stage label: phase 1 crosses the plaza to the school, phase 2 is the Pool Party do Japa.
function currentPhase() { return PHASE_BY_ID[game.phase] || PHASES[0]; }
function phaseRooms(ph = currentPhase()) { return ph.end - ph.start + 1; }
function stageLabel() {
  if (br.active) return '🪂 Battle Royale Viking';
  const ph = currentPhase();
  return `${ph.id === 'japa' ? 'Piscina' : 'Trecho'} ${game.room - ph.start + 1}/${phaseRooms(ph)}`;
}
const game = { state: 'title', phase: 'tigre', room: 0, recentLayouts: [], layout: 'praca', type: 'combat', exits: [], cleared: false, begun: false, startT: 0, waves: [], wave: 0, breather: 0, reward: null, theme: THEMES[THEMES.length - 1], bossE: null, time: 0, runTime: 0, pickups: [], coins: [], interact: [], timers: [], elitesDone: 0, canicasRun: 0, pesosRun: 0, endingT: 0, slowmo: 0, heartT: 0, pausedFrom: null };
let controllerStatus = 'Nenhum controle conectado.';
let inputDevice = touch.on ? 'touch' : 'kb';
window.addEventListener('gamepadstatus', (event) => {
  controllerStatus = event.detail.connected ? `🎮 Controle conectado` : 'Nenhum controle conectado.';
  const status = $('controller-status');
  if (status) status.textContent = controllerStatus;
  if (event.detail.connected) inputDevice = 'pad';
  toast(event.detail.connected ? '🎮 Controle conectado' : '🎮 Controle desconectado', 1.5);
});
addEventListener('keydown', () => { inputDevice = 'kb'; });
addEventListener('mousedown', (e) => { if (!(e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents)) inputDevice = 'kb'; });
function later(t, fn) { game.timers.push({ t, fn, layer: fxLayer }); }

// Button glyphs follow the last device used.
const GLYPHS = {
  kb: { attack: 'Clique', special: 'Btn. dir.', dash: 'Espaço', cast: 'Q', use: 'E', pause: 'Esc', move: 'WASD', aim: 'Mouse', emote: 'B' },
  pad: { attack: 'X', special: 'B', dash: 'LB', cast: 'Y', use: 'A', pause: 'Start', move: 'L', aim: 'R', emote: '⬇' },
  touch: { attack: 'Stick dir.', special: '⭐', dash: '💨', cast: '🌀', use: '✋', pause: '⏸', move: 'Stick esq.', aim: 'Stick dir.', emote: '😄' },
};
function glyph(action) { const g = GLYPHS[inputDevice][action]; return `<span class="kb${inputDevice === 'pad' ? ' pad' : ''}">${g}</span>`; }
function shortGlyph(action) { return inputDevice === 'pad' ? GLYPHS.pad[action] : inputDevice === 'touch' ? '' : { attack: 'J', special: 'K', dash: '␣', cast: 'Q', use: 'E' }[action]; }

const REWARD_INFO = {
  boon: (r) => ({ icon: PATRONS[r.patron].icon, name: PATRONS[r.patron].name, color: PATRONS[r.patron].color }),
  pesos: () => ({ icon: '💰', name: 'Pesos', color: '#ffd166' }),
  pandebono: () => ({ icon: '🥯', name: 'Pandebono (+25 vida máx.)', color: '#f4a261' }),
  fita: () => ({ icon: '🩹', name: 'Fita Adesiva (melhora arma)', color: '#ced4da' }),
  canicas: () => ({ icon: '🔮', name: 'Bolinhas de Gude', color: '#4cc9f0' }),
  empanada: () => ({ icon: '🥟', name: 'Empanada (cura 30)', color: '#e9c46a' }),
  shop: () => ({ icon: '🏪', name: 'Tienda de Doña Rosa', color: '#06d6a0' }),
  rest: () => ({ icon: '⛲', name: 'Fonte dos Desejos', color: '#4cc9f0' }),
  boss: () => ({ icon: '🐕', name: 'El Reyna', color: '#e63946' }),
  army: () => ({ icon: '🚪', name: 'Portão da escola', color: '#ffd166' }),
  school: () => ({ icon: '🏫', name: 'Escola de Montería', color: '#4cc9f0' }),
  poolRest: () => ({ icon: '🍧', name: 'Quiosque do Açaí', color: '#c77dff' }),
  poolBoss: () => ({ icon: '🐝', name: 'A parte funda', color: '#ffbe0b' }),
};
function rewardInfo(r) { return REWARD_INFO[r.kind](r); }
function heroDisplayName(hero) { return HEROES[hero]?.name || 'Jorgito'; }

// ---------- UI helpers ----------
let toastTimer = 0, bannerTimer = 0, hintTimer = 0;
function toast(msg, dur = 2.6) { if (touch.on) dur *= 0.75; const el = $('toast'); el.innerHTML = msg; el.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), dur * 1000); }
function showBanner(title, sub = '', dur = 2.4) {
  if (net.applying) return;
  if (net.host) netFx('banner', arguments);
  if (touch.on) dur *= 0.75;
  const el = $('banner'); el.querySelector('h2').textContent = title; el.querySelector('p').textContent = sub;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); el.style.opacity = 1;
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => (el.style.opacity = 0), dur * 1000);
}
function showHint(html, dur = 6) { const el = $('hint'); el.innerHTML = html; el.style.opacity = 1; clearTimeout(hintTimer); hintTimer = setTimeout(() => (el.style.opacity = 0), dur * 1000); }
function fade(on) { $('fade').style.opacity = on ? 1 : 0; }
// Re-triggerable CSS animation on a HUD element.
function hudPulse(kind) {
  const el = kind === 'hp' ? $('hpBar') : kind === 'pesos' ? $('pesos') : kind === 'canicas' ? $('canicas') : kind === 'sp' ? $('slotSp') : null;
  if (!el) return; const cls = kind === 'hp' ? 'pulse' : kind === 'sp' ? 'flash' : 'bump';
  el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
}
const setText = (el, v) => { if (el._v !== v) { el._v = v; el.textContent = v; } };
const setStyle = (el, k, v) => { if (el['_' + k] !== v) { el['_' + k] = v; el.style[k] = v; } };
let lastBoonCount = 0;
function refreshBoonList() {
  const el = $('boonList'); const ids = Object.keys(player.boons);
  let html = player.weaponLvl ? `<div class="bi" style="border-color:#ced4da" title="+${player.weaponLvl * 20}% de dano da arma"><span class="e">🩹</span>Fita Adesiva <span class="lv">Nv ${player.weaponLvl}</span></div>` : '';
  ids.forEach((id, i) => {
    const b = BOON_BY_ID[id], pt = PATRONS[b.p], fresh = i >= lastBoonCount;
    const tip = b.desc(player.boons[id].power).replace(/<[^>]+>/g, '');
    html += `<div class="bi${fresh ? ' new' : ''}" style="border-color:${pt.color}" title="${tip}"><span class="e">${pt.icon}</span>${b.name}${player.boons[id].lvl > 1 ? ` <span class="lv">Nv ${player.boons[id].lvl}</span>` : ''}</div>`;
  });
  lastBoonCount = ids.length;
  el.innerHTML = html;
}
function buildRunTrack() {
  const ph = currentPhase();
  $('runTrack').innerHTML = RUN_PLAN.map((type, i) => (i < ph.start || i > ph.end ? '' : `${i > ph.start ? `<div class="link" data-i="${i}"></div>` : ''}<div class="node" data-i="${i}" title="${type}">${ROOM_ICONS[type]}</div>`)).join('');
}
function refreshRunTrack() {
  for (const el of $('runTrack').children) {
    const i = +el.dataset.i;
    if (el.classList.contains('node')) { el.classList.toggle('done', i < game.room); el.classList.toggle('cur', i === game.room); }
    else el.classList.toggle('done', i <= game.room);
  }
}
let hpChipK = 1, bossChipK = 1;
function updateHUD(dt) {
  if (game.state === 'hub' || game.state === 'title') return;
  const p = player;
  const hpK = clamp(p.hp / p.maxHp, 0, 1);
  hpChipK = hpChipK < hpK ? hpK : damp(hpChipK, hpK, 3.5, dt);
  setStyle($('hpFill'), 'width', (hpK * 100).toFixed(1) + '%');
  setStyle($('hpChip'), 'width', (hpChipK * 100).toFixed(1) + '%');
  $('hpFill').classList.toggle('low', hpK <= 0.3);
  setText($('hpText'), `${Math.max(0, Math.ceil(p.hp))} / ${p.maxHp}`);
  // hero power meter
  const chargeT = heroPowerChargeTime(br.active), intro = p.introT > 0, ready = p.safeT >= chargeT && !intro, active = p.heroT > 0 || intro;
  const powerK = intro ? 1 : active ? p.heroT / 5 : Math.min(1, p.safeT / chargeT);
  setStyle($('powerFill'), 'width', (powerK * 100).toFixed(1) + '%');
  const pb = $('powerBar'); pb.classList.toggle('ready', ready && !active); pb.classList.toggle('active', active);
  // The charge only fills during fights; outside them it shows as paused.
  setText($('powerText'), intro ? `${HERO_POWER_ICON[p.hero] || '⭐'} ATIVANDO…` : active ? 'PODER ATIVO!' : ready ? `PODER PRONTO — ${shortGlyph('special')}` : p.charging ? `PODER · ${Math.ceil(chargeT - p.safeT)}s sem dano` : `PODER · ⏸ carrega em combate`);
  pb.classList.toggle('paused', !ready && !active && !p.charging);
  const skinIcon = p.skin === 'idol' ? '🎤' : p.skin === 'abelha' ? '🍯' : p.skin === 'skatista' ? '🛹' : p.skin === 'piscina' ? '🛟' : HERO_POWER_ICON[p.hero] || '🐯';
  setText($('portrait'), skinIcon);
  $('portrait').classList.toggle('ready', ready && !active); $('portrait').classList.toggle('active', active);
  $('portrait').title = `${HEROES[p.hero].name}: ${HEROES[p.hero].desc}`;
  // weapon special & trompo
  const W = WEAPONS[p.weapon];
  setText($('slotSp').querySelector('.ic'), W.icon);
  setStyle($('slotSp').querySelector('.cd'), 'height', (Math.max(0, p.spCd) / (p.spMax || 1) * 100).toFixed(0) + '%');
  setText($('slotSp').querySelector('small'), ready ? '⭐' : shortGlyph('special'));
  $('slotSp').classList.toggle('ready', p.spCd <= 0);
  // In the battle royale the slot glows in the colour of the weapon's rarity (brHud sets the border).
  const rar = br.active ? BR_RARITY[weaponRarity()] : null;
  setStyle($('slotSp'), 'boxShadow', rar && rar.id > 0 ? `0 0 ${4 + rar.id * 3}px ${rar.color}` : '');
  $('slotSp').title = `Especial da arma (${W.name}${rar ? ` · ${rar.name}` : ''}). Com o poder pronto, o mesmo botão ativa o poder do personagem.`;
  setStyle($('slotCast').querySelector('.cd'), 'height', (Math.max(0, p.castCd) / p.castMax * 100).toFixed(0) + '%');
  setText($('slotCast').querySelector('small'), shortGlyph('cast'));
  $('slotCast').classList.toggle('ready', p.castCd <= 0);
  const dm = stat.dashMax(); const pips = $('dashPips');
  if (pips.children.length !== dm) pips.innerHTML = '<div class="pip"></div>'.repeat(dm);
  [...pips.children].forEach((c, i) => c.classList.toggle('off', i >= p.dashCharges));
  setText($('revives'), '📿'.repeat(p.revives));
  setText($('pesos'), '$ ' + p.pesos);
  setText($('canicas'), '🔮 ' + meta.canicas);
  setText($('timeChip'), `⏱ ${Math.floor(game.runTime / 60)}:${String(Math.floor(game.runTime % 60)).padStart(2, '0')}`);
  // wave / objective line
  let wave = '';
  if (game.state !== 'play' && game.state !== 'transition') wave = '';
  else if (game.cleared) wave = game.type === 'shop' ? '🏪 Compre e siga para o norte ↑' : game.type === 'rest' ? '⛲ Descanse e siga para o norte ↑' : game.type === 'poolRest' ? '🍧 Descanse e siga para o norte ↑' : game.state === 'ending' ? '' : '✨ Trecho limpo! Siga para o norte ↑';
  else if (game.begun && (game.type === 'combat' || game.type === 'army' || game.type === 'pool')) {
    const left = enemies.filter((e) => !e.dead && !e.def.dummy).length + pendingSpawns.length;
    wave = `Onda ${Math.max(1, game.wave)}/${game.waves.length} · ${left} inimigo${left === 1 ? '' : 's'}`;
  } else if (game.begun && game.type === 'elite') wave = '💀 Derrote o chefe da turma';
  else if (game.begun && game.type === 'boss') wave = '🐕 Derrote El Reyna';
  else if (game.begun && game.type === 'poolMid') wave = '🐙 Derrote o DJ Polvo';
  else if (game.begun && game.type === 'poolBoss') wave = '🐝 Derrote o CrazyLeleo';
  if (net.inRun && !br.active) {
    if (!p.alive) wave = '💀 Você caiu — volta na próxima sala' + (wave ? ' · ' + wave : '');
    else if (game.cleared && net.exitInfo && game.state === 'play') wave = `👥 ${net.exitInfo.c}/${net.exitInfo.n} na saída` + (net.exitInfo.w >= 0 ? ` · saindo em ${net.exitInfo.w}s` : ' · esperem todos na mesma porta');
  }
  setText($('waveInfo'), wave);
  $('waveInfo').classList.toggle('clear', game.cleared && !!wave);
  $('waveInfo').style.display = wave ? '' : 'none';
  // boss bar
  const be = game.bossE; const bb = $('bossBar');
  if (be && !be.dead && game.state !== 'hub') {
    bb.classList.remove('hidden'); setText(bb.querySelector('.nm'), be.name || be.def.name);
    const k = clamp(be.hp / be.maxHp, 0, 1); bossChipK = bossChipK < k ? k : damp(bossChipK, k, 2.5, dt);
    setStyle(bb.querySelector('.fill'), 'width', (k * 100).toFixed(1) + '%');
    setStyle(bb.querySelector('.chip'), 'width', (bossChipK * 100).toFixed(1) + '%');
    bb.classList.toggle('enraged', be.type === 'elReyna' && k < 0.42);
    for (const m of bb.querySelectorAll('.mark')) m.style.display = be.type === 'elReyna' ? '' : 'none';
  } else { bb.classList.add('hidden'); bossChipK = 1; }
  // air meter (Pool Party)
  if (pool.active) {
    setStyle($('airFill'), 'width', (p.air * 100).toFixed(1) + '%');
    setText($('airText'), `${p.layer === 'deep' ? '🫧 Fundo' : '🌊 Superfície'} · ar ${Math.ceil(p.air * 100)}%`);
    $('airWrap').classList.toggle('low', p.air < 0.3);
  }
  // low health feedback
  const low = p.alive && hpK <= 0.3 && game.state === 'play';
  $('lowHp').classList.toggle('on', low);
  if (low) { game.heartT -= dt; if (game.heartT <= 0) { game.heartT = 0.9; AudioSys.sfx('heart'); } }
}

// ---------- coins ----------
const coinGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.05, 12).rotateX(Math.PI / 2); coinGeo.userData.shared = true;
const coinMat = new THREE.MeshStandardMaterial({ color: '#ffd166', emissive: '#b8860b', emissiveIntensity: 0.45, metalness: 0.6, roughness: 0.3 });
const foodGeo = new THREE.SphereGeometry(0.22, 10, 6, 0, TAU, 0, Math.PI / 2); foodGeo.userData.shared = true;
const foodMat = new THREE.MeshStandardMaterial({ color: '#e9c46a', emissive: '#a86b1d', emissiveIntensity: 0.35, roughness: 0.6 });
// A small empanada that heals when picked up (dropped by pots now and then).
function spawnFood(x, z, heal) {
  const mesh = new THREE.Mesh(foodGeo, foodMat); mesh.scale.set(1.3, 0.9, 0.8); mesh.castShadow = true; scene.add(mesh);
  const a = Math.random() * TAU;
  game.coins.push({ mesh, x, z, y: 0.6, vx: Math.sin(a) * 2, vz: Math.cos(a) * 2, vy: 6, t: 0, value: 0, heal });
}
function spawnCoins(x, z, value) {
  const n = Math.min(8, value), per = Math.floor(value / n), extra = value - per * n;
  for (let i = 0; i < n; i++) {
    const mesh = new THREE.Mesh(coinGeo, coinMat); mesh.castShadow = true; scene.add(mesh);
    const a = Math.random() * TAU, s = rand(2, 4.5);
    game.coins.push({ mesh, x, z, y: 0.6, vx: Math.sin(a) * s, vz: Math.cos(a) * s, vy: rand(5, 8), t: 0, value: per + (i < extra ? 1 : 0) });
  }
}
function updateCoins(dt) {
  const p = player;
  for (let i = game.coins.length - 1; i >= 0; i--) {
    const c = game.coins[i]; c.t += dt;
    const dx = p.pos.x - c.x, dz = p.pos.z - c.z, d = Math.hypot(dx, dz);
    if (c.t > 0.45 && (d < 4.2 || game.cleared)) {
      const pull = Math.min(40, 10 + c.t * 14);
      c.vx = damp(c.vx, dx / (d || 1) * pull, 10, dt); c.vz = damp(c.vz, dz / (d || 1) * pull, 10, dt); c.vy = 0; c.y = damp(c.y, 0.9, 10, dt);
    } else {
      c.vy -= 22 * dt; c.y += c.vy * dt;
      if (c.y < 0.12) { c.y = 0.12; c.vy = Math.abs(c.vy) > 1.5 ? -c.vy * 0.45 : 0; c.vx *= 0.7; c.vz *= 0.7; }
      c.vx *= Math.exp(-dt * 2); c.vz *= Math.exp(-dt * 2);
    }
    c.x += c.vx * dt; c.z += c.vz * dt;
    c.mesh.position.set(c.x, c.y, c.z); c.mesh.rotation.y += dt * (c.heal ? 2 : 9);
    if (c.t > 0.3 && d < 0.7) {
      if (c.heal) { healPlayer(c.heal); AudioSys.sfx('heal', c.x); }
      else { p.pesos += c.value; game.pesosRun += c.value; AudioSys.sfx('coinPick', c.x, { gap: 0.02 }); hudPulse('pesos'); }
      scene.remove(c.mesh); game.coins.splice(i, 1);
    }
  }
}

// ---------- run / rooms ----------
function clearRoomObjects() {
  brStop();
  for (const e of enemies) removeEnemyVisuals(e);
  enemies.length = 0; pendingSpawns.length = 0;
  if (player.pad) WEAPONS[player.weapon].reset();
  for (const pr of projs) scene.remove(pr.mesh); projs.length = 0;
  for (const l of lobs) if (l.mesh) { scene.remove(l.mesh); disposeOwn(l.mesh); } lobs.length = 0;
  for (const t of trompos) scene.remove(t.mesh); trompos.length = 0;
  for (const h of hazards) { fxRoot.remove(h.mesh); h.m.dispose(); } hazards.length = 0;
  for (const pk of game.pickups) scene.remove(pk.g); game.pickups.length = 0;
  for (const c of game.coins) { player.pesos += c.value; scene.remove(c.mesh); } game.coins.length = 0;
  game.interact.length = 0; game.timers.length = 0; game.bossE = null; net.byNid.clear();
  clearFx(); clearLabels(); setPoolMode(false);
}
function startRun(phaseId = game.phase) {
  AudioSys.init();
  // In co-op the host's choice wins, even for a phase this player has not opened yet.
  const ph = PHASE_BY_ID[phaseId] && (net.inRun || phaseStatus(PHASE_BY_ID[phaseId], meta.cleared) === 'open') ? PHASE_BY_ID[phaseId] : PHASES[0];
  game.phase = ph.id;
  meta.runs++; saveMeta();
  clearTia();
  Menu.close();
  $('hubHud').classList.add('hidden'); $('hud').classList.remove('hidden');
  clearRoomObjects();
  const pickMp = net.inRun ? netMe() : null;
  setupPlayer(pickMp ? pickMp.weapon : meta.weapon, pickMp ? pickMp.hero : null);
  game.recentLayouts = []; player.broken = 0;
  game.room = ph.start; game.runTime = 0; game.elitesDone = 0; game.canicasRun = 0; game.pesosRun = 0; game.state = 'play'; game.slowmo = 0; game.endingKind = '';
  lastBoonCount = 0; hpChipK = 1; refreshBoonList(); buildRunTrack();
  // The battle royale has its own map and match flow (solo against bots or in a room).
  if (ph.br) { brStart(); return; }
  // Guests wait for the host to send the first room.
  if (net.client && net.inRun) { game.state = 'transition'; net.waitingRoom = true; fade(true); if (ph.id !== 'japa') runHint(); return; }
  if (ph.id === 'japa') { startPoolRun(); return; }
  enterRoom({ type: 'combat', reward: { kind: 'boon', patron: pick(Object.keys(PATRONS)) } });
  runHint();
}
function runHint() {
  const characterHint = player.weapon === 'raquete' ? `<br><b>Raquete:</b> ${glyph('attack')} perto de uma bola lançada rebate em chamas` : player.weapon === 'frango' ? '<br><b>Coxa:</b> o impacto envenena e o inimigo para para comer' : player.weapon === 'bola' ? `<br><b>Bola:</b> ${glyph('attack')} de novo chama a bola de volta` : player.weapon === 'vara' ? '<br><b>Vara:</b> a linha estala em linha reta e acerta todos no caminho' : '';
  if (inputDevice === 'touch') showHint('<b>Stick esquerdo</b> move · <b>stick direito</b> mira e ataca (segure) · ⭐ especial · 💨 esquiva · 🌀 trompo · 😄 emote', 9);
  else showHint(`${glyph('move')} mover · ${glyph('aim')} mirar · ${glyph('attack')} atacar · ${glyph('special')} especial · ${glyph('dash')} esquiva · ${glyph('cast')} trompo · ${glyph('emote')} emote · ${glyph('pause')} pausa${characterHint}`, 9);
}
function makeExits() {
  const next = RUN_PLAN[game.room + 1]; if (!next) return [];
  let rewards;
  if (['shop', 'rest', 'boss', 'army', 'poolRest', 'poolBoss'].includes(next)) rewards = [{ kind: next }];
  else {
    const n = next === 'elite' || next === 'poolMid' ? 2 : randi(2, 3); rewards = []; const used = new Set();
    // Low health nudges the offer towards food.
    const hurt = player.hp / player.maxHp < 0.45;
    for (let i = 0; i < n; i++) {
      let rw = null;
      for (let tries = 0; tries < 30 && !rw; tries++) {
        const k = weighted([{ w: 50, v: 'boon' }, { w: 14, v: 'pesos' }, { w: 10, v: 'pandebono' }, { w: 8, v: 'fita' }, { w: 8, v: 'canicas' }, { w: hurt ? 22 : 8, v: 'empanada' }]);
        if (k === 'boon') {
          const pts = Object.keys(PATRONS).filter((pt) => !used.has(pt) && boonChoices(pt, 1).length);
          if (!pts.length) continue; const pt = pick(pts); used.add(pt); rw = { kind: 'boon', patron: pt };
        } else {
          if (used.has(k) || (k === 'fita' && player.weaponLvl >= 4)) continue;
          used.add(k); rw = { kind: k };
        }
      }
      rewards.push(rw || { kind: 'pesos' });
    }
  }
  const xs = exitXs(rewards.length, W);
  return rewards.map((rw, i) => ({ x: xs[i], next, reward: rw, color: rewardInfo(rw).color }));
}
const ROOM_TITLES = { combat: 'Praça arborizada', elite: 'Bosque de Montería', shop: 'Tienda de Doña Rosa', rest: 'Fonte dos Desejos', boss: 'Portão da escola', army: 'A escola está logo ali!',
  pool: 'Piscina do Japa', poolMid: 'Palco do DJ Polvo', poolRest: 'Quiosque do Açaí', poolBoss: 'A parte funda' };
const ROOM_SUBS = { combat: 'Entre as árvores, siga para o norte', elite: 'Uma turma perigosa bloqueia o caminho', shop: 'Gaste seus pesos, mijo', rest: 'Respire um pouco', boss: 'O portão se abre depois de El Reyna', army: 'A Tia luta do seu lado — atravesse o portão',
  pool: 'Mergulhe: tem inimigo na superfície e no fundo', poolMid: 'Grave na superfície, tentáculos no fundo', poolRest: 'Recupere o fôlego e gaste seus pesos', poolBoss: 'Tem alguém cambaleando no deque…' };
function enterRoom(def) { netQuietly(() => enterRoomNow(def)); }
function enterRoomNow(def) {
  clearRoomObjects();
  netRevive();
  const sync = def.net || null; // a guest builds the room the host described
  game.type = def.type; game.reward = def.reward || null; game.cleared = false; game.begun = false; game.startT = 1.1; game.wave = 0; game.waves = []; game.breather = 0;
  game.theme = THEMES[THEMES.length - 1];
  // Pick the arena shape first: its size decides where the exits and spawns go.
  const layoutId = sync ? sync.layout : pickLayout(def.type, game.room, game.recentLayouts);
  if (def.type === 'combat') { game.recentLayouts.push(layoutId); if (game.recentLayouts.length > 3) game.recentLayouts.shift(); }
  game.layout = layoutId; setRoomSize(ROOM_LAYOUTS[layoutId].W, ROOM_LAYOUTS[layoutId].D);
  if (isPoolRoom(def.type)) setRoomSize(16, 12); // the pool basin is always 32 x 24
  game.exits = sync ? sync.exits.map((ex) => ({ ...ex, color: rewardInfo(ex.reward).color }))
    : def.type === 'army' ? [{ x: 0, next: null, reward: { kind: 'school' }, color: '#4cc9f0' }] : makeExits();
  const seed = sync ? sync.seed : net.inRun ? Math.floor(Math.random() * 2147483647) : null;
  netSeeded(seed, () => {
    if (isPoolRoom(def.type)) { setPoolMode(true); buildPoolRoom(def.type, game.exits); }
    else buildRoom(def.type, game.theme, game.exits, layoutId);
  });
  if (net.host && net.inRun) netBroadcast(netRoomMessage(def, layoutId, seed));
  for (const ex of game.exits) {
    const info = rewardInfo(ex.reward), badge = ex.next === 'elite' ? '💀' : ex.next === 'poolMid' ? '🐙' : '';
    const elite = ex.next === 'elite' ? '<div style="color:#ff6b6b">💀 Desafio de Elite</div>' : ex.next === 'poolMid' ? '<div style="color:#ff4fd8">🐙 DJ Polvo na pista</div>' : '';
    ex.label = makeLabel(`<span class="ic">${info.icon}</span>${info.name}${elite}`, ex.x, 5.6, -D - 1.1, { compact: `<span class="ic">${info.icon}${badge}</span>`, near: 7, z: -D + 1 });
  }
  const p = player;
  p.pos.set(netSpawnX(), 0, D - 1.5); p.vel.set(0, 0, 0); p.face = Math.PI; p.root.rotation.y = Math.PI; p.dashCharges = stat.dashMax();
  if (p.ball) p.ball.state = 'held';
  camTarget.set(0, 0, 8);
  const title = def.type === 'combat' ? (game.room === 0 ? 'Entrada da praça' : ROOM_LAYOUTS[layoutId].name) : def.type === 'pool' && game.room === POOL_START ? 'Pool Party do Japa' : ROOM_TITLES[def.type];
  const sub = def.type === 'combat' && game.room === 0 ? 'Montería, Colômbia — avance ao norte' : ROOM_SUBS[def.type];
  showBanner(title, `${stageLabel()} — ${sub}`);
  refreshRunTrack();
  // Combat music starts with the first wave (see the frame loop); until then the calm tune plays.
  AudioSys.setMood('calm');
  if (def.type === 'shop') { setupShop(); game.cleared = true; game.begun = true; }
  if (def.type === 'rest') { setupRest(); game.cleared = true; game.begun = true; }
  if (!net.client && (def.type === 'combat' || def.type === 'army')) game.waves = buildWaves(game.room, Math.random, (W * D) / (16 * 12) * (net.inRun ? coopWaveScale(netPartySize()) : 1));
  if (!net.client && def.type === 'pool') game.waves = makePoolWaves(game.room - POOL_START);
  if (def.type === 'poolRest') { setupPoolRest(); game.cleared = true; game.begun = true; }
  // Multiplayer: compile the room's shaders now, behind the fade, instead of on the first frame they are drawn
  // (a guest also carries the other heroes, their weapons and effects, which single player never shows together).
  if (net.inRun) { try { renderer.compile(scene, camera); } catch (e) { /* a lost GL context compiles later */ } }
}
function beginRoom() {
  game.begun = true;
  netWorldEvent({ t: 'begin' });
  if (game.type === 'combat' || game.type === 'army' || game.type === 'pool') startWave();
  else if (game.type === 'poolMid') {
    queueSpawn('djPolvo', 0, -5.6, 1.4);
    for (let i = 0; i < 3; i++) { const s = randomSpawnSpot(6); queueSpawn(i ? 'patinho' : 'aguaViva', s.x, s.z, 1.2 + i * 0.15); }
    showBanner('DJ Polvo', 'O grave varre a superfície e os tentáculos varrem o fundo!', 2.6);
  } else if (game.type === 'poolBoss') {
    spawnLeleoBoss();
    showBanner('CrazyLeleo Bêbado', 'Ele tomou todas no deque… cuidado com esse deque!', 2.4);
  }
  else if (game.type === 'elite') {
    queueSpawn('fumadorChefe', 0, -5, 1.4);
    for (let i = 0; i < 4; i++) { const s = randomSpawnSpot(6); queueSpawn(i % 2 ? 'gato' : 'pombo', s.x, s.z, 1.1 + i * 0.12); }
    showBanner('Turma do cigarro aceso', 'Desvie da fumaça e dos cigarros arremessados', 2.2);
  } else if (game.type === 'boss') {
    spawnElReyna();
  }
}
function startWave() {
  const list = game.waves[game.wave++];
  // Stagger arrivals so a wave reads as a group pouring in rather than a pop-in.
  list.forEach((t, i) => { const s = randomSpawnSpot(6); queueSpawn(t, s.x, s.z, 0.55 + i * 0.09); });
  if (game.waves.length > 1) { AudioSys.sfx('wave'); if (game.wave > 1) { floatText(player.pos.x, 3, player.pos.z, `ONDA ${game.wave}/${game.waves.length}`, 'info'); AudioSys.combatJump(); } }
  game.breather = 0.8;
}
function roomCleared() {
  netWorldEvent({ t: 'clear', boss: !!net.bossClear });
  netQuietly(roomClearedNow);
}
function roomClearedNow() {
  game.cleared = true; AudioSys.sfx('door');
  if (game.type === 'army') { beginSchoolEnding(); return; }
  if (game.type === 'poolBoss') { beginPoolEnding(); return; }
  // A short slow-motion beat sells the last hit.
  game.slowmo = 0.55; zoomPunch(0.5); AudioSys.sfx('clear'); AudioSys.setMood('calm');
  const base = Math.round(randi(8, 15) * stat.pesosMult() * (game.type === 'elite' ? 3 : 1));
  player.pesos += base; game.pesosRun += base; floatText(player.pos.x, 2.4, player.pos.z, '+$' + base, 'coin'); hudPulse('pesos');
  if (P('sancocho')) healPlayer(P('sancocho'));
  if (game.type === 'elite') game.elitesDone++;
  if (game.reward) { let x = 0, z = 3; for (let i = 0; i < 40 && !spotFree(x, z, 1); i++) { x = rand(-6, 6); z = rand(-4, 6); } spawnReward(game.reward, x, z); }
  for (const ex of game.exits) if (ex.label) ex.label.el.classList.add('exit-open');
  toast(game.type === 'boss' ? '🚪 El Reyna caiu! A Tia segue com você até a escola.' : '✨ Trecho limpo! Pegue a recompensa e siga pela saída ao norte.');
}
function spawnReward(rw, x, z) {
  const info = rewardInfo(rw);
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  const orbMat = new THREE.MeshStandardMaterial({ color: info.color, emissive: info.color, emissiveIntensity: 0.55, roughness: 0.3 });
  const orb = new THREE.Mesh(SG.ico, orbMat); orb.scale.setScalar(0.45); orb.position.y = 1; orb.castShadow = true; g.add(orb);
  const ring = new THREE.Mesh(circGeo, basicMat(info.color, 0.3)); ring.scale.setScalar(1.1); ring.position.y = 0.05; g.add(ring);
  const beam = new THREE.Mesh(SG.cyl, basicMat(info.color, 0.18)); beam.scale.set(0.5, 6, 0.5); beam.position.y = 3; g.add(beam);
  const label = makeLabel(`<span class="ic">${info.icon}</span>${info.name}`, x, 2.4, z, { compact: `<span class="ic">${info.icon}</span>`, near: 4.5 });
  game.pickups.push({ rw, g, orb, ring, beam, label, x, z, t: 0 });
  burst(x, 1, z, [info.color, '#ffffff'], 20, 4, 0.2, 0.6); shockRing(x, z, 2.5, 0.4, info.color); AudioSys.sfx('pickup', x);
}
function updatePickups(dt) {
  for (let i = game.pickups.length - 1; i >= 0; i--) {
    const pk = game.pickups[i]; pk.t += dt;
    pk.orb.position.y = 1 + Math.sin(pk.t * 3) * 0.15; pk.orb.rotation.y += dt * 2; pk.orb.rotation.x += dt;
    pk.ring.scale.setScalar(1.1 + Math.sin(pk.t * 4) * 0.12); pk.beam.material.opacity = 0.12 + Math.sin(pk.t * 3) * 0.06;
    pk.g.position.y = layerOffset('surface');
    if (Math.random() < 0.15) withLayer('surface', () => particle(pk.x + rand(-0.4, 0.4), 0.6, pk.z + rand(-0.4, 0.4), 0, 1.5, 0, '#ffffff', 0.08, 0.6, 0));
    if (Math.hypot(player.pos.x - pk.x, player.pos.z - pk.z) < 1.25) {
      scene.remove(pk.g); pk.g.traverse((o) => o.material && o.material.dispose()); removeLabel(pk.label); game.pickups.splice(i, 1);
      collectReward(pk.rw);
    }
  }
}
function collectReward(rw) {
  const p = player;
  burst(p.pos.x, 1.2, p.pos.z, [rewardInfo(rw).color, '#ffffff'], 18, 4, 0.18, 0.6);
  switch (rw.kind) {
    case 'boon': openBoonModal(rw.patron); return;
    case 'pesos': { const v = Math.round(randi(60, 100) * stat.pesosMult()); p.pesos += v; game.pesosRun += v; toast(`💰 +${v} pesos!`); AudioSys.sfx('coin'); hudPulse('pesos'); break; }
    case 'pandebono': p.maxHp += 25; healPlayer(25); toast('🥯 Pandebono quentinho! +25 de vida máxima'); AudioSys.sfx('heal'); break;
    case 'fita': p.weaponLvl++; toast(`🩹 Fita Adesiva! ${WEAPONS[p.weapon].name} agora Nv ${p.weaponLvl} (+20% dano)`); AudioSys.sfx('boon'); refreshBoonList(); break;
    case 'canicas': { const v = randi(8, 14); meta.canicas += v; game.canicasRun += v; saveMeta(); toast(`🔮 +${v} bolinhas de gude (ficam pra sempre!)`); AudioSys.sfx('pickup'); hudPulse('canicas'); break; }
    case 'empanada': healPlayer(30); toast('🥟 Empanada com ají! +30 de vida'); AudioSys.sfx('heal'); break;
  }
}

// ---------- menu controller (keyboard, mouse and gamepad) ----------
const Menu = {
  items: [], idx: 0, onBack: null, repeatT: 0, lockT: 0, horizontal: false, actions: {}, bound: false,
  get active() { return !$('modal').classList.contains('hidden'); },
  open(html, { actions = {}, onBack = null, focus = 0, lock = 0, horizontal = false, cls = '' } = {}) {
    const m = $('modal'); this.bind(m); m.innerHTML = html; m.classList.remove('hidden', 'show'); m.classList.toggle('lobby', cls === 'lobby'); void m.offsetWidth; m.classList.add('show');
    this.onBack = onBack; this.lockT = lock; this.horizontal = horizontal; this.repeatT = 0.25; this.actions = actions;
    this.items = [...m.querySelectorAll('[data-nav]')];
    this.idx = -1; this.focus(Math.min(focus, this.items.length - 1));
    AudioSys.setMuffle(true);
    mouse.left = mouse.right = false;
  },
  // Updates a screen that is already open without replaying its entrance animation, losing the scroll position
  // or moving the focus: only the top-level blocks of the panel whose markup changed are swapped. Used by the
  // multiplayer room, which is redrawn whenever anyone in the room changes something.
  refresh(html, { actions = {}, onBack = null } = {}) {
    const m = $('modal'); this.bind(m);
    const tpl = document.createElement('template'); tpl.innerHTML = html.trim();
    const panel = m.firstElementChild, next = tpl.content.firstElementChild;
    if (!panel || !next || tpl.content.children.length !== 1 || panel.className !== next.className) return false;
    const was = this.items[this.idx], key = was ? `${was.dataset.nav}|${was.dataset.v ?? ''}` : null;
    const scroll = panel.scrollTop;
    const a = [...panel.children], b = [...next.children];
    b.forEach((nb, i) => { const ob = a[i]; if (!ob) panel.appendChild(nb); else if (ob.outerHTML !== nb.outerHTML) panel.replaceChild(nb, ob); });
    for (let i = b.length; i < a.length; i++) a[i].remove();
    panel.scrollTop = scroll;
    this.actions = actions; this.onBack = onBack;
    this.items = [...m.querySelectorAll('[data-nav]')];
    let idx = key ? this.items.findIndex((it) => `${it.dataset.nav}|${it.dataset.v ?? ''}` === key) : -1;
    if (idx < 0) idx = Math.min(Math.max(0, this.idx), this.items.length - 1);
    this.items.forEach((x) => x.classList.remove('focus'));
    this.idx = -1; if (this.items[idx]) { this.idx = idx; this.items[idx].classList.add('focus'); }
    return true;
  },
  // Pointer events are delegated to the modal once, so refreshed blocks need no re-wiring.
  bind(m) {
    if (this.bound) return; this.bound = true;
    const item = (ev) => { const it = ev.target.closest?.('[data-nav]'); const i = it ? this.items.indexOf(it) : -1; return i < 0 ? null : [it, i]; };
    m.addEventListener('mouseover', (ev) => { const r = item(ev); if (r && !(ev.relatedTarget && r[0].contains(ev.relatedTarget))) this.focus(r[1], true); });
    m.addEventListener('click', (ev) => { const r = item(ev); if (!r) return; ev.stopPropagation(); if (r[0].dataset.range) return; this.focus(r[1]); this.activate(); });
    m.addEventListener('pointerdown', (ev) => { const bar = ev.target.closest?.('.bar'); const it = bar?.closest('[data-nav][data-range]'); if (!it) return; const r = bar.getBoundingClientRect(); setOption(it.dataset.range, (ev.clientX - r.left) / r.width); });
  },
  close() { $('modal').classList.add('hidden'); $('modal').classList.remove('lobby'); this.items = []; this.onBack = null; AudioSys.setMuffle(false); mouse.left = mouse.right = false; },
  focus(i, sound = false) {
    if (!this.items.length) return;
    i = (i + this.items.length) % this.items.length;
    if (i === this.idx) return;
    this.items.forEach((x) => x.classList.remove('focus'));
    this.idx = i; this.items[i].classList.add('focus');
    if (sound) AudioSys.sfx('hover', null, { pitch: 1 });
    this.items[i].scrollIntoView?.({ block: 'nearest' });
  },
  activate() {
    if (this.lockT > 0) return;
    const it = this.items[this.idx]; if (!it) return;
    if (it.dataset.toggle) { setOption(it.dataset.toggle); return; }
    if (it.dataset.range) return;
    const fn = this.actions[it.dataset.nav]; if (!fn) return;
    AudioSys.sfx('select', null, { pitch: 1 }); fn(it);
  },
  back() { if (this.onBack) { AudioSys.sfx('back', null, { pitch: 1 }); this.onBack(); } },
  update(dt) {
    if (!this.active) return;
    // While a text box has focus (multiplayer nickname / room code) the keys belong to it.
    if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
    this.lockT -= dt; this.repeatT -= dt;
    const it = this.items[this.idx];
    let dy = 0, dx = 0;
    if (pressed.ArrowUp || pressed.KeyW || gamepad.pressed[12]) dy = -1;
    if (pressed.ArrowDown || pressed.KeyS || gamepad.pressed[13]) dy = 1;
    if (pressed.ArrowLeft || pressed.KeyA || gamepad.pressed[14]) dx = -1;
    if (pressed.ArrowRight || pressed.KeyD || gamepad.pressed[15]) dx = 1;
    const sx = gamepad.moveX, sy = gamepad.moveY;
    if (!dx && !dy && this.repeatT <= 0 && Math.max(Math.abs(sx), Math.abs(sy)) > 0.6) {
      if (Math.abs(sy) > Math.abs(sx)) dy = Math.sign(sy); else dx = Math.sign(sx);
      this.repeatT = 0.2;
    } else if (Math.max(Math.abs(sx), Math.abs(sy)) < 0.3) this.repeatT = 0;
    if (dx && it?.dataset.range) { setOption(it.dataset.range, (settings[it.dataset.range] / (SETTINGS_RANGES[it.dataset.range][1])) + dx * 0.1); }
    else if (dx && this.horizontal) this.focus(this.idx + dx, true);
    else if (dy) this.focus(this.idx + dy, true);
    let consumed = false;
    if (pressed.Enter || pressed.NumpadEnter || pressed.Space || pressed.KeyE || gamepad.pressed[0]) { this.activate(); consumed = true; }
    else if (pressed.Escape || pressed.Backspace || gamepad.pressed[1] || (gamepad.pressed[9] && this.onBack)) { this.back(); consumed = true; }
    for (let i = 1; i <= 9; i++) if (pressed['Digit' + i] || pressed['Numpad' + i]) {
      const target = this.items.findIndex((x) => x.dataset.hotkey === String(i));
      if (target >= 0) { this.focus(target); this.activate(); consumed = true; }
    }
    // Keys handled by the menu must not leak into gameplay on the same frame.
    if (consumed) { clearPressed(); gamepad.pressed = []; }
  },
};
const navHelp = (h = false, back = true) => inputDevice === 'touch' ? '' : `<div class="navhelp">${inputDevice === 'pad' ? `<span class="kb pad">L</span>/<span class="kb pad">✚</span> navegar · <span class="kb pad">A</span> confirmar${back ? ' · <span class="kb pad">B</span> voltar' : ''}` : `${h ? '<kbd>←</kbd><kbd>→</kbd>' : '<kbd>↑</kbd><kbd>↓</kbd>'} navegar · <kbd>Enter</kbd> confirmar${back ? ' · <kbd>Esc</kbd> voltar' : ''}`}</div>`;

// ---------- settings & controls screens ----------
const OPTION_LABELS = { master: '🔊 Volume geral', music: '🎵 Música', sfx: '💥 Efeitos', shake: '📳 Tremor de tela', damageNumbers: '🔢 Números de dano', aimAssist: '🎯 Mira assistida (controle)', quality: '🖥️ Qualidade gráfica', allSkins: '🧪 Todas as fantasias (teste)' };
function setOption(key, value) {
  if (SETTINGS_CHOICES[key]) settings[key] = (settings[key] + 1) % SETTINGS_CHOICES[key].length;
  else if (typeof SETTINGS_DEFAULTS[key] === 'boolean') settings[key] = !settings[key];
  else settings[key] = clamp(value, 0, 1) * SETTINGS_RANGES[key][1];
  Object.assign(settings, sanitizeSettings(settings)); saveSettings();
  AudioSys.sfx(key === 'music' ? 'ui' : 'hit', null, { pitch: 1, gap: 0.06 });
  refreshOptionRows();
}
function optionRow(key) {
  if (SETTINGS_CHOICES[key]) return `<div class="opt" data-nav="opt" data-toggle="${key}"><span>${OPTION_LABELS[key]}</span><b class="choice">${SETTINGS_CHOICES[key][settings[key]]}</b></div>`;
  if (typeof SETTINGS_DEFAULTS[key] === 'boolean') return `<div class="opt" data-nav="opt" data-toggle="${key}"><span>${OPTION_LABELS[key]}</span><div class="tg${settings[key] ? ' on' : ''}"></div></div>`;
  const k = settings[key] / SETTINGS_RANGES[key][1];
  return `<div class="opt" data-nav="opt" data-range="${key}"><span>${OPTION_LABELS[key]}</span><div class="bar"><i style="width:${Math.round(k * 100)}%"></i></div><b>${Math.round(k * 100)}%</b></div>`;
}
function refreshOptionRows() {
  for (const el of $('modal').querySelectorAll('.opt')) {
    const key = el.dataset.range || el.dataset.toggle;
    if (SETTINGS_CHOICES[key]) el.querySelector('b').textContent = SETTINGS_CHOICES[key][settings[key]];
    else if (el.dataset.toggle) el.querySelector('.tg').classList.toggle('on', settings[key]);
    else { const k = settings[key] / SETTINGS_RANGES[key][1]; el.querySelector('i').style.width = Math.round(k * 100) + '%'; el.querySelector('b').textContent = Math.round(k * 100) + '%'; }
  }
}
function openSettings(back) {
  Menu.open(`<h1>⚙️ Configurações</h1><h3>Ajustes ficam salvos neste navegador</h3>
    <div class="opts">${['master', 'music', 'sfx', 'quality', 'shake', 'damageNumbers', 'aimAssist', 'allSkins'].map(optionRow).join('')}</div>
    <div class="btns"><button class="btn alt" data-nav="back">Voltar</button></div>${navHelp()}`,
  { actions: { back }, onBack: back });
}
function openControls(back) {
  if (XR.on) return Menu.open(`<h1>🥽 Controles do Quest</h1>
    <table class="ctable"><tr><th>Ação</th><th>Controle</th></tr>
    <tr><td>Mover</td><td>Analógico esquerdo (relativo a onde você olha)</td></tr>
    <tr><td>Mirar</td><td>Analógico direito ou apontar o controle direito para a maquete</td></tr>
    <tr><td>Ataque</td><td>Gatilho direito</td></tr>
    <tr><td>Especial da arma · Poder</td><td>B</td></tr>
    <tr><td>Esquiva</td><td>Grip (qualquer lado) · gatilho esquerdo</td></tr>
    <tr><td>Mergulhar / subir (Pool Party)</td><td>Gatilho esquerdo</td></tr>
    <tr><td>Trompo</td><td>X</td></tr>
    <tr><td>Interagir · confirmar</td><td>A</td></tr>
    <tr><td>Emote do personagem</td><td>Clique no analógico esquerdo</td></tr>
    <tr><td>Menu / pausa</td><td>Y</td></tr>
    <tr><td>Mover a maquete</td><td>Clique no analógico direito</td></tr></table>
    <div class="btns"><button class="btn alt" data-nav="back">Voltar</button></div>${navHelp()}`,
  { actions: { back }, onBack: back });
  Menu.open(`<h1>🎮 Controles</h1>
    <table class="ctable"><tr><th>Ação</th><th>Teclado e mouse</th><th>Controle</th></tr>
    <tr><td>Mover</td><td><kbd>WASD</kbd> / setas</td><td>Analógico esquerdo</td></tr>
    <tr><td>Mirar</td><td>Mouse</td><td>Analógico direito</td></tr>
    <tr><td>Ataque</td><td>Clique esquerdo / <kbd>J</kbd></td><td><span class="kb pad">X</span></td></tr>
    <tr><td>Especial da arma · Poder</td><td>Clique direito / <kbd>K</kbd></td><td><span class="kb pad">B</span></td></tr>
    <tr><td>Esquiva</td><td><kbd>Espaço</kbd> / <kbd>Shift</kbd></td><td><span class="kb pad">LB</span> <span class="kb pad">RB</span> <span class="kb pad">LT</span> <span class="kb pad">RT</span></td></tr>
    <tr><td>Trompo</td><td><kbd>Q</kbd> / <kbd>L</kbd></td><td><span class="kb pad">Y</span></td></tr>
    <tr><td>Interagir</td><td><kbd>E</kbd> / <kbd>Enter</kbd></td><td><span class="kb pad">A</span></td></tr>
    <tr><td>Emote do personagem</td><td><kbd>B</kbd></td><td><span class="kb pad">⬇</span> (direcional)</td></tr>
    <tr><td>Pausa</td><td><kbd>Esc</kbd> / <kbd>P</kbd></td><td><span class="kb pad">Start</span></td></tr>
    <tr><td>Som</td><td><kbd>M</kbd></td><td>—</td></tr></table>
    <div class="ctrl">O <b>poder do personagem</b> carrega após <b>${HERO_POWER_CHARGE.story} segundos sem sofrer dano</b> (${HERO_POWER_CHARGE.br} no battle royale). Com ele pronto, o botão do especial ativa o poder.</div>
    <div class="btns"><button class="btn alt" data-nav="back">Voltar</button></div>${navHelp()}`,
  { actions: { back }, onBack: back });
}

// ---------- title screen ----------
function openTitle() {
  game.state = 'title';
  $('titleScreen').classList.remove('hidden'); $('hubHud').classList.add('hidden'); aimReticle.visible = false; $('labels').style.visibility = 'hidden';
  $('titlePress').textContent = 'PRESSIONE QUALQUER TECLA';
  AudioSys.setMood('title');
}
function leaveTitle() {
  AudioSys.init(); AudioSys.sfx('select', null, { pitch: 1 });
  $('titleScreen').classList.add('hidden'); $('hubHud').classList.remove('hidden'); $('labels').style.visibility = '';
  game.state = 'hub'; AudioSys.setMood('hub');
  showBanner('Pátio de Treino', 'Escolha personagem, arma e melhorias — depois siga o tapete até o portão', 3);
}
$('titleScreen').addEventListener('pointerdown', (e) => { e.preventDefault(); if (game.state === 'title') leaveTitle(); });

// ---------- boon modal ----------
let modalChoices = null, modalDone = null;
function openBoonModal(patron, onDone) {
  const ch = boonChoices(patron);
  if (!ch.length) { player.pesos += 80; toast('💰 Nada de novo... +80 pesos'); return; }
  modalChoices = ch; modalDone = onDone || null; if (!net.inRun) game.state = 'modal';
  const pt = PATRONS[patron];
  const html = `<h1 style="color:${pt.color}">${pt.icon} ${pt.name}</h1><h3>${pt.line}</h3>
    <div class="cards">${ch.map((c, i) => {
      const lv = boonLvl(c.b.id); const shown = c.b.onTake ? c.value : P(c.b.id) + c.value;
      return `<div class="card r-${c.rar.name}" data-nav="pick" data-hotkey="${i + 1}" data-i="${i}" style="border-color:${c.rar.color}"><span class="k">${i + 1}</span>
        <div><span class="tag" style="background:${c.rar.color};color:#1b1b1b">${c.rar.name}</span> <span class="tag">${c.b.slot}</span>${lv ? ' <span class="tag" style="background:#ffd166;color:#3b2a1a">MELHORIA</span>' : ''}</div>
        <div class="big">${pt.icon}</div><div class="t">${c.b.name}${lv ? ` <small>(Nv ${lv + 1})</small>` : ''}</div><div class="d">${c.b.desc(shown)}</div></div>`;
    }).join('')}</div>
    <div class="ctrl">${inputDevice === 'touch' ? 'Toque numa carta para escolher a bênção' : `Escolha uma bênção · <kbd>1</kbd>–<kbd>${ch.length}</kbd> ou ${inputDevice === 'pad' ? '<span class="kb pad">L</span> + <span class="kb pad">A</span>' : '<kbd>←</kbd><kbd>→</kbd> + <kbd>Enter</kbd>'}`}</div>`;
  Menu.open(html, { actions: { pick: (el) => chooseBoon(+el.dataset.i) }, horizontal: true, lock: 0.35, focus: 0 });
  AudioSys.sfx('pickup');
}
function chooseBoon(i) {
  if (!modalChoices || !modalChoices[i]) return;
  takeBoon(modalChoices[i]);
  toast(`${PATRONS[modalChoices[i].b.p].icon} ${modalChoices[i].b.name}!`);
  modalChoices = null; Menu.close(); game.state = 'play';
  burst(player.pos.x, 1, player.pos.z, ['#ffd166', '#ffffff'], 24, 5, 0.2, 0.7); shockRing(player.pos.x, player.pos.z, 3, 0.35, '#ffd166');
  if (modalDone) { const f = modalDone; modalDone = null; f(); }
}

// ---------- shop & rest ----------
const SHOP_ITEMS = [
  { id: 'arepa', icon: '🫓', name: 'Arepa com Queijo', desc: 'Cura 40', price: 35, color: '#f6e7c8', buy: () => healPlayer(40) },
  { id: 'avena', icon: '🥤', name: 'Avena Gelada', desc: 'Cura tudo', price: 85, color: '#fefae0', buy: () => healPlayer(9999) },
  { id: 'boon', icon: '✨', name: 'Bênção Surpresa', desc: 'Uma bênção aleatória', price: 110, color: '#c77dff', buy: () => openBoonModal(pick(Object.keys(PATRONS).filter((pt) => boonChoices(pt, 1).length))) },
  { id: 'pandebono', icon: '🥯', name: 'Pandebono', desc: '+25 vida máxima', price: 80, color: '#f4a261', buy: () => { player.maxHp += 25; healPlayer(25); } },
  { id: 'fita', icon: '🩹', name: 'Fita Adesiva', desc: '+20% dano da arma', price: 130, color: '#ced4da', buy: () => { player.weaponLvl++; refreshBoonList(); } },
  { id: 'canica', icon: '🔮', name: 'Saquinho de Gude', desc: '+15 bolinhas de gude', price: 60, color: '#4cc9f0', buy: () => { meta.canicas += 15; game.canicasRun += 15; saveMeta(); } },
];
function shopStall() {
  const g = new THREE.Group(); g.position.set(0, 0, -7.5); world.group.add(g);
  mk(BOX(9, 1.1, 1.4), '#8c5a3c', 0, 0.55, 0, g); mk(BOX(9.2, 0.12, 1.6), '#f6e7c8', 0, 1.15, 0, g);
  for (const s of [-1, 1]) { mk(BOX(0.18, 3.4, 0.18), '#6b4226', s * 4.4, 1.7, 0.6, g); mk(BOX(0.18, 3.4, 0.18), '#6b4226', s * 4.4, 1.7, -1.6, g); }
  for (let i = 0; i < 10; i++) { const st = mk(BOX(0.95, 0.12, 2.8), i % 2 ? '#ffffff' : '#e63946', -4.3 + i * 0.95, 3.5, -0.3, g); st.rotation.x = 0.22; }
  const goods = ['#ffbe0b', '#fb8500', '#e63946', '#8ac926', '#ffd60a', '#ff006e', '#7a4419'];
  for (let i = 0; i < 26; i++) mk(SPH(rand(0.1, 0.18), 6, 5), pick(goods), rand(-4.2, 4.2), 1.32, rand(-0.6, 0.6), g);
  for (let i = 0; i < 6; i++) mk(CYL(0.1, 0.1, 0.5, 8), M(pick(['#7dd87d', '#ff9f1c', '#e63946']), { transparent: true, opacity: 0.8 }), -3.5 + i * 0.5, 1.45, -0.5, g);
  bakeStatic(g);
  const rosa = buildKid({ shirt: '#ff70a6', shorts: '#5e548e', hair: '#d9d9d9', skin: '#b07a4f', socks: '#5e548e', stripe: '#ffffff', wide: 1.3 });
  rosa.root.position.set(0.5, 0, -9.1); rosa.root.scale.setScalar(1.25); world.group.add(rosa.root);
  world.animated.push((t) => { rosa.arms[0].rotation.x = -1.2 + Math.sin(t * 4) * 0.5; rosa.head.rotation.z = Math.sin(t * 1.5) * 0.1; });
  addBox(0, -7.5, 4.6, 0.8); addCircle(0.5, -9.1, 0.7);
  makeLabel('<span class="ic">🏪</span>Tienda de Doña Rosa', 0, 4.8, -7.5, { compact: '<span class="ic">🏪</span>', near: 6 });
}
function setupShop() {
  const items = shuffle(SHOP_ITEMS.filter((it) => it.id !== 'fita' || player.weaponLvl < 4)).slice(0, 3);
  // Hurt heroes always find something to eat.
  if (player.hp / player.maxHp < 0.5 && !items.some((it) => it.id === 'arepa' || it.id === 'avena')) items[2] = SHOP_ITEMS[0];
  const xs = [-5, 0, 5];
  items.forEach((it, i) => {
    const x = xs[i], z = -3;
    const g = new THREE.Group(); g.position.set(x, 0, z); world.group.add(g);
    mk(CYL(0.7, 0.8, 0.9, 10), '#d4a373', 0, 0.45, 0, g); mk(CYL(0.8, 0.8, 0.08, 10), '#f6e7c8', 0, 0.92, 0, g);
    const orb = mk(SG.ico, M(it.color, { emissive: it.color, emissiveIntensity: 0.4 }), 0, 1.4, 0, g); orb.scale.setScalar(0.35);
    world.animated.push((t) => { orb.position.y = 1.4 + Math.sin(t * 3 + i) * 0.1; orb.rotation.y = t; });
    addCircle(x, z, 0.8);
    const label = makeLabel('', x, 2.3, z);
    const it2 = { x, z, r: 2, label, item: it, done: false, g };
    it2.render = (near) => {
      const poor = player.pesos < it.price, price = `<span class="price" style="${poor ? 'color:#ff8b8b' : ''}">$ ${it.price}</span>`;
      label.el.innerHTML = near ? `<span class="ic">${it.icon}</span>${it.name}<br><small>${it.desc}</small><br>${price}<br>${glyph('use')} comprar` : `<span class="ic">${it.icon}</span>${price}`;
    };
    it2.render(false);
    it2.action = () => {
      if (player.pesos < it.price) { AudioSys.sfx('deny'); toast(`😅 Faltam $ ${it.price - player.pesos}, mijo!`); return; }
      player.pesos -= it.price; it2.done = true; removeLabel(label); world.group.remove(g); AudioSys.sfx('coin'); hudPulse('pesos');
      burst(x, 1.2, z, [it.color, '#ffd166', '#ffffff'], 20, 4, 0.18, 0.6);
      toast(`${it.icon} ${it.name}!`); it.buy();
      for (const other of game.interact) if (!other.done) other.render(other.near);
    };
    game.interact.push(it2);
  });
}
function setupRest() {
  const label = makeLabel('', 0, 5, -1);
  const it = { x: 0, z: -1, r: 4.6, label, done: false };
  it.render = (near) => { label.el.innerHTML = near ? `<span class="ic">⛲</span>Fonte dos Desejos<br><small>Cura 50% da vida</small><br>${glyph('use')} beber` : '<span class="ic">⛲</span>'; };
  it.render(false);
  it.action = () => { it.done = true; removeLabel(label); healPlayer(player.maxHp * 0.5); AudioSys.sfx('heal'); burst(player.pos.x, 1, player.pos.z, ['#4cc9f0', '#ffffff'], 24, 4, 0.2, 0.8); toast('⛲ Água fresquinha! A Vó diria pra não beber da fonte...'); };
  game.interact.push(it);
}
function updateInteract() {
  let best = null, bd = 1e9;
  for (const it of game.interact) { if (it.done) continue; const d = Math.hypot(player.pos.x - it.x, player.pos.z - it.z); if (d < it.r && d < bd) { bd = d; best = it; } }
  for (const it of game.interact) { if (it.done) continue; const near = it === best; if (it.near !== near) { it.near = near; it.render(near); } }
  if (best && (pressed.KeyE || pressed.Enter || gamepad.pressed[0])) best.action();
}

// ---------- exits ----------
function checkExits() {
  if (!game.cleared || game.state !== 'play') return;
  if (player.pos.z > -D + 1.0) return;
  for (const ex of game.exits) {
    if (Math.abs(player.pos.x - ex.x) < 1.7) { goToExit(ex); return; }
  }
}
function goToExit(ex) {
  game.state = 'transition'; fade(true); AudioSys.sfx('door');
  if (pool.active) player.layer = 'surface';
  setTimeout(() => {
    game.room++;
    const rw = ['shop', 'rest', 'boss', 'army', 'poolRest', 'poolBoss'].includes(ex.reward.kind) ? null : ex.reward;
    enterRoom({ type: ex.next, reward: rw });
    fade(false); game.state = 'play';
  }, 420);
}

// ---------- end states ----------
function playerDie() {
  if (br.active) { brLocalDown('self', '💀'); return; }
  if (net.inRun) { netPlayerDown(); return; }
  endHeroPower();
  if (player.pad) WEAPONS[player.weapon].reset();
  player.alive = false; aimReticle.visible = false; game.state = 'dying'; AudioSys.sfx('lose'); AudioSys.setMood('calm'); AudioSys.setMuffle(true);
  burst(player.pos.x, 1, player.pos.z, ['#ffffff', '#ffd23f', '#1d3fbb'], 30, 4, 0.25, 0.8);
  zoomPunch(1); addShake(0.6); $('lowHp').classList.remove('on');
  setTimeout(() => endRun(false), 1900);
}
function onBossDefeated() {
  AudioSys.sfx('win');
  const final = game.type === 'poolBoss';
  net.bossClear = true; try { roomCleared(); } finally { net.bossClear = false; }
  if (final) showBanner('CrazyLeleo derrotado!', 'Curou o porre — a Pool Party do Japa está salva!', 3.2);
  else showBanner('El Reyna derrotado!', 'O caminho da escola está aberto — a Tia vem junto', 3.2);
}
function beginSchoolEnding() {
  netRevive();
  cleanupJapaPower();
  if (player.pad) WEAPONS[player.weapon].reset();
  game.state = 'ending'; aimReticle.visible = false;
  game.endingT = 0; game.endingKind = 'school';
  game.endingFrom = { x: player.pos.x, z: player.pos.z };
  $('bossBar').classList.add('hidden');
  AudioSys.setMood('calm'); AudioSys.sfx('win');
  const heroName = heroDisplayName(player.hero);
  showBanner('Um beijo da Tia!', `${heroName} entra na escola de Montería 💛`, 4.5);
}
function updateSchoolEnding(dt) {
  if (game.endingKind === 'pool') { updatePoolEnding(dt); return; }
  game.endingT += dt;
  const k = Math.min(1, game.endingT / 3.5);
  player.pos.x = lerp(game.endingFrom.x, 0, k);
  player.pos.z = lerp(game.endingFrom.z, -D - 5, k);
  player.face = Math.PI;
  player.root.rotation.y = Math.PI;
  player.root.position.set(player.pos.x, 0, player.pos.z);
  animKid(player.rig, 0.8, game.endingT * 9);
  if (tia) {
    tia.root.position.x = player.pos.x + 1.15;
    tia.root.position.z = player.pos.z + 0.1;
    tia.root.rotation.y = Math.PI;
  }
  if (Math.random() < 0.3) particle(player.pos.x + rand(-3, 3), 4, player.pos.z + rand(-3, 3), 0, -1, 0, pick(['#ffd166', '#ff70a6', '#4cc9f0', '#ffffff']), 0.15, 1.5, -2);
  // Reaching the school clears the phase (and opens the Pool Party in the Sala das Fases).
  if (game.endingT > 5) endRun(true);
}
function endRun(won) {
  if (game.state === 'win' || game.state === 'dead') return;
  cleanupJapaPower();
  const ph = currentPhase(), reached = game.room - ph.start + 1;
  const earned = reached * 2 + (won ? 40 : 0);
  meta.canicas += earned; game.canicasRun += earned;
  const newBest = game.room + 1 > meta.best;
  meta.best = Math.max(meta.best, game.room + 1); if (won) meta.wins++;
  const firstClear = won && !meta.cleared[ph.id];
  if (won) meta.cleared[ph.id] = true;
  const unlocked = firstClear ? PHASES.filter((p) => p.requires === ph.id && phaseStatus(p, meta.cleared) === 'open') : [];
  saveMeta();
  game.state = won ? 'win' : 'dead';
  $('lowHp').classList.remove('on');
  const heroName = heroDisplayName(player.hero);
  const mins = Math.floor(game.runTime / 60), secs = String(Math.floor(game.runTime % 60)).padStart(2, '0');
  const stats = [
    ['Trecho alcançado', `${reached}/${phaseRooms(ph)}${newBest ? ' ⭐' : ''}`],
    ['Inimigos derrotados', player.kills], ['Tempo', `${mins}:${secs}`],
    ['Bênçãos', Object.keys(player.boons).length], ['Vasos e caixotes quebrados', player.broken || 0], ['Pesos juntados', `$ ${game.pesosRun}`], ['Bolinhas de gude', `🔮 +${game.canicasRun}`],
  ];
  const title = !won ? '🍽️ A mãe chamou pra jantar!' : ph.id === 'japa' ? '🏆 Rei da Pool Party!' : '🏆 El Tigre chegou na escola!';
  const story = !won ? `${heroName} voltou pra casa... mas amanhã tem mais recreio. As bolinhas de gude ficam guardadas no cofrinho.`
    : ph.id === 'japa' ? `${heroName} derrubou o CrazyLeleo Abelhudo, salvou a Pool Party do Japa e saiu da piscina de mãos dadas com a ruiva de biquíni 💕`
    : `El Reyna ficou para trás e a Tia deu um beijo em ${heroName} no portão da escola!`;
  const unlockHtml = unlocked.map((p) => `<div class="unlock">🔓 Nova fase liberada na Sala das Fases: <b>${p.icon} ${p.name}</b></div>`).join('');
  const buttons = net.inRun ? '<button class="btn" data-nav="lobby">👥 Voltar à sala</button><button class="btn alt" data-nav="leave">Sair da sala</button>'
    : '<button class="btn" data-nav="again">Jogar de novo ▶</button><button class="btn alt" data-nav="hub">Voltar ao pátio</button>';
  Menu.open(`<h1>${title}</h1>
    <h3>${story}</h3>${unlockHtml}
    <div class="stats">${stats.map(([k, v]) => `<span>${k}</span><b>${v}</b>`).join('')}</div>
    <div class="btns h">${buttons}</div>${navHelp(true, false)}`,
  { actions: net.inRun ? netRunEnded() : { again: () => startRun(ph.id), hub: () => openHub(true) }, lock: 0.6, horizontal: true });
  if (unlocked.length) AudioSys.sfx('boon');
  AudioSys.setMuffle(false);
}
function openPause() {
  const fromHub = game.state === 'hub';
  // A co-op run never stops: the menu opens over the running game.
  if (net.inRun) game.pausedFrom = null; else { game.pausedFrom = game.state; game.state = 'pause'; }
  const resume = () => closePause();
  const back = () => openPause2();
  const openPause2 = () => {
    let body = '';
    if (!fromHub) {
      const boons = Object.keys(player.boons).map((id) => { const b = BOON_BY_ID[id], pt = PATRONS[b.p]; const v = player.boons[id].power; return `<div class="mu" style="border-color:${pt.color}"><b>${pt.icon} ${b.name}</b> <span class="lv">Nv ${player.boons[id].lvl}</span><br>${b.desc(v)}</div>`; }).join('') || '<div class="mu">Nenhuma bênção ainda — pegue recompensas de patronos nas saídas.</div>';
      const affinity = weaponAffinity(player.hero, player.weapon);
      const comboLine = affinity ? `<div class="combo-affinity ${affinity.active ? 'active' : ''}">${affinity.active ? `Afinidade ativa: +${Math.round(affinity.bonus * 100)}% de dano nos ataques básicos` : `Afinidade: ${WEAPONS[affinity.weapon].name} (+${Math.round(affinity.bonus * 100)}% nos ataques básicos)`}</div>` : '';
      if (net.inRun) body += `<div class="mp-err" style="background:#1b3a4b">👥 Co-op na sala <b>${net.code}</b> — o jogo continua rodando enquanto este menu está aberto.</div>`;
      body += `<h3>${HERO_POWER_ICON[player.hero]} ${heroDisplayName(player.hero)} · ${WEAPONS[player.weapon].icon} ${WEAPONS[player.weapon].name}${player.weaponLvl ? ' — Fita Nv ' + player.weaponLvl : ''} · ${stageLabel()}</h3>${comboLine}<div class="meta">${boons}</div>`;
    } else body = '<h3>Pátio de Treino</h3>';
    Menu.open(`<h1>⏸ Pausa</h1>${body}
      <div class="btns"><button class="btn" data-nav="resume">Continuar</button><button class="btn alt" data-nav="settings">Configurações</button><button class="btn alt" data-nav="controls">Controles</button>
      ${XR.on ? '<button class="btn alt" data-nav="xrMove">🪵 Mover a maquete</button><button class="btn alt" data-nav="xrExit">🥽 Sair da realidade mista</button>' : XR.supported ? '<button class="btn alt" data-nav="xrEnter">🥽 Jogar em realidade mista</button>' : ''}
      ${fromHub ? `<button class="btn alt" data-nav="mp">👥 Multiplayer${net.active ? ' · sala ' + net.code : ''}</button><button class="btn alt" data-nav="title">Tela inicial</button>` : net.inRun ? '<button class="btn danger" data-nav="mpQuit">Sair da sala</button>' : '<button class="btn danger" data-nav="quit">Desistir da partida</button>'}</div>${navHelp()}`,
    { actions: { resume, mp: () => { closePause(); openMultiplayer(); }, mpQuit: () => { Menu.close(); netLeave(); }, settings: () => openSettings(back), controls: () => openControls(back), xrEnter: () => { resume(); xrTryStart(); }, xrExit: () => { resume(); window.elTigreXR.end(); }, xrMove: () => { xrBeginPlacement(); }, quit: confirmQuit, title: () => { Menu.close(); game.state = 'hub'; openTitle(); } }, onBack: resume });
  };
  const confirmQuit = () => Menu.open(`<h1>Desistir?</h1><h3>A partida termina agora. As bolinhas de gude ganhas ficam guardadas.</h3>
    <div class="btns h"><button class="btn alt" data-nav="no">Não, continuar</button><button class="btn danger" data-nav="yes">Sim, desistir</button></div>${navHelp(true)}`,
  { actions: { no: back, yes: () => { Menu.close(); game.state = 'play'; player.hp = 0; player.revives = 0; playerDie(); } }, onBack: back, horizontal: true });
  openPause2();
}
function closePause() { Menu.close(); if (game.state === 'pause') game.state = game.pausedFrom || 'play'; game.pausedFrom = null; }

// Android app back button (called by the WebView wrapper): returns true when the game handled it.
window.elTigreBack = () => {
  if (Menu.active) {
    if (Menu.onBack) { Menu.back(); return true; }
    if (game.state === 'win' || game.state === 'dead') { openHub(true); return true; }
    return true;
  }
  if (game.state === 'play' || game.state === 'hub') { openPause(); return true; }
  return game.state !== 'title';
};

// App goes to the background (Android wrapper or a hidden browser tab): pause the run and silence audio.
window.elTigreSuspend = () => {
  if (XR.on) return; // in the headset the XR session's own visibility pauses the game
  if (game.state === 'play' && !Menu.active) openPause();
  if (AudioSys.ctx && AudioSys.ctx.state === 'running') AudioSys.ctx.suspend();
  touchResetAll(); for (const k in keys) keys[k] = false; mouse.left = mouse.right = false;
};
window.elTigreResume = () => { if (AudioSys.ctx && AudioSys.ctx.state === 'suspended') AudioSys.ctx.resume(); lastT = performance.now(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) window.elTigreSuspend(); else window.elTigreResume(); });

// ---------- main loop ----------
// Narrow screens (portrait phones, 4:3 tablets) pull the camera back so the arena still fits sideways;
// the follow range is trimmed on ultrawide, where the view already covers the whole room.
const _camOff = new THREE.Vector3();
const CAM_HALF_W_REF = CAM_OFF.length() * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.6;
function viewFit() { return clamp((1.6 / camera.aspect) ** 0.72, 1, 2.05); }
function camOffset(base) {
  const fit = viewFit();
  if (scene.fog && scene.fog._fit !== fit) { scene.fog._fit = fit; scene.fog.near = 48 * fit; scene.fog.far = 100 * fit; }
  return _camOff.copy(base).multiplyScalar(fit);
}
function camExtraHalfW() { return Math.max(0, camOffset(CAM_OFF).length() * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect - CAM_HALF_W_REF); }
let camEndZoom = 1;
function updateCamera(dt) {
  updateIntroCam(dt);
  if (game.state === 'title') {
    const t = game.time * 0.12;
    camTarget.x = damp(camTarget.x, Math.sin(t) * 3, 2, dt); camTarget.z = damp(camTarget.z, -2 + Math.cos(t * 0.8) * 1.5, 2, dt);
    camera.position.copy(camTarget).add(camOffset(HUB_CAM_OFF));
  } else if (game.state === 'hub' && (lobby.on || lobby.k > 0.001)) {
    lobbyCamera(dt);
  } else if (game.state === 'hub' || game.state === 'warp' || (game.state === 'pause' && game.pausedFrom === 'hub')) {
    // In portrait the yard is wider than the view, so the camera follows the hero sideways.
    const wide = viewFit() > 1.2, lim = wide ? Math.max(2, W - 3) : 2;
    const tx = clamp(player.pos.x * (wide ? 0.9 : 0.2), -lim, lim), tz = clamp(player.pos.z * 0.3 - 2.2, -4.5, -0.6);
    const intro = powerIntro.active && game.state === 'hub', rate = intro ? 7 : 4;
    camTarget.x = damp(camTarget.x, intro ? player.pos.x : tx, rate, dt); camTarget.z = damp(camTarget.z, intro ? player.pos.z : tz, rate, dt); camTarget.y = 0;
    camera.position.copy(camTarget).add(introCamOffset(camOffset(HUB_CAM_OFF)));
  } else if (game.state === 'pause' || game.state === 'modal') {
    camera.position.copy(camTarget).add(introCamOffset(camOffset(CAM_OFF)));
  } else {
    // Look a little ahead towards where the hero is aiming / moving.
    const live = game.state === 'play', cp = netCameraSubject();
    const ax = live ? Math.sin(cp.face) * 1.6 + cp.vel.x * 0.12 : 0, az = live ? Math.cos(cp.face) * 1.2 + cp.vel.z * 0.1 : 0;
    // Camera travel grows with the arena so bigger rooms can be explored edge to edge.
    const cx = Math.max(0, W - 10.5 - camExtraHalfW()), czMin = -D + 3.5, czMax = Math.max(czMin, D - 5.5);
    // In the rooms the camera leans towards the centre; the battle royale map is too big for that.
    const kx = br.active ? 1 : 0.85, kz = br.active ? 1 : 0.9;
    let tx = clamp(cp.pos.x * kx + ax, -cx, cx), tz = game.state === 'ending' ? cp.pos.z * 0.9 - 1.2 : clamp(cp.pos.z * kz - 1.2 + az, czMin, czMax);
    // A boss entrance can hold the camera on itself (CrazyLeleo on the deck).
    if (pool.camFocus && live) { tx = clamp(pool.camFocus.x, -cx, cx); tz = pool.camFocus.z; }
    // The Pool Party ending pushes in on the hero walking out hand in hand.
    const closeUp = game.state === 'ending' && game.endingKind === 'pool' && game.endingT > 1.2;
    camEndZoom = damp(camEndZoom, closeUp ? 0.48 : 1, 1.6, dt);
    if (closeUp) { tx = player.pos.x + 0.5; tz = player.pos.z - 0.4; }
    // A power activation centres the camera on the hero (see updateIntroCam).
    const intro = powerIntro.active && live;
    if (intro) { tx = player.pos.x; tz = player.pos.z; }
    camTarget.x = damp(camTarget.x, tx, intro ? 7 : 4.5, dt); camTarget.z = damp(camTarget.z, tz, intro ? 7 : 4.5, dt);
    camera.position.copy(camTarget).add(introCamOffset(camOffset(CAM_OFF).multiplyScalar(camEndZoom * brCamZoom())));
  }
  applyCameraFeedback(dt, game.time);
  camera.lookAt(introCamLook(camTarget));
  // The tree crowns of the plaza dissolve between the camera and the hero (the battle royale sets its own subject).
  if (!br.active) { const s = netCameraSubject(); vkSee.uSeeP.value.set(s.pos.x, 0, s.pos.z); vkSee.uSeeD.value.copy(camera.position).sub(camTarget).normalize(); }
  sun.position.set(camTarget.x - 14, 28, camTarget.z + 12); sun.target.position.copy(camTarget);
}
function runTimers(dt) {
  for (let i = game.timers.length - 1; i >= 0; i--) { const t = game.timers[i]; t.t -= dt; if (t.t <= 0) { game.timers.splice(i, 1); withLayer(t.layer, t.fn); } }
}
// `dt` moves the world; `heroDt` moves this machine's hero (in multiplayer the hit-stop slows only the hero).
function updateGame(dt, heroDt = dt) {
  game.runTime += dt;
  // Single player: the world holds still while the hero strikes the power's pose.
  if (powerIntroFreezes()) { updatePlayer(dt); return; }
  const guest = net.client && net.inRun;
  netBeforeLocal();
  if (br.active) brBeforeUpdate();
  runTimers(dt);
  if (guest) { updatePlayer(heroDt); updateProjs(dt); updateLobs(dt); updateTrompos(dt); netAfterLocal(); updateEnemies(dt); }
  else { updatePlayer(heroDt); updateEnemies(dt); updateProjs(dt); updateLobs(dt); updateTrompos(dt); }
  updateCoins(dt); updateBreakables(dt);
  if (br.active) { brUpdate(dt); return; }
  if (game.state !== 'play') return;
  if (pool.active) updatePoolRoom(dt);
  updatePickups(dt); updateInteract();
  if (guest) { /* the host runs waves, clears and exits */ }
  else if (!game.begun) { game.startT -= dt; if (game.startT <= 0) beginRoom(); }
  else if (!game.cleared) {
    game.breather -= dt;
    const alive = enemies.filter((e) => !e.dead).length, pending = pendingSpawns.length;
    // The next wave waits until the VAR referee has left the field.
    const varReview = netPlayers().some((p) => p.alive && p.specialKind === 'var' && p.heroT > 0);
    const waveState = { alive, pending, wave: game.wave, waves: game.waves.length, breather: game.breather };
    const waveRoom = game.type === 'combat' || game.type === 'army' || game.type === 'pool';
    if (!varReview && waveRoom && nextWaveReady(waveState)) startWave();
    else if (!varReview && game.type !== 'boss' && game.type !== 'poolBoss' && roomFinished({ ...waveState, waves: game.type === 'elite' || game.type === 'poolMid' ? 0 : waveState.waves })) roomCleared();
  }
  for (const ex of game.exits) if (ex.label) ex.label.el.classList.toggle('locked', !game.cleared);
  if (!net.inRun) checkExits();
  else if (net.host) { netCheckExits(dt); netCheckGameOver(); }
}
let lastT = performance.now();
// Phones with 120/144 Hz screens would update and render on every refresh; capping those at 60/72 fps
// halves the work (and the heat). 60/90 Hz screens and the Quest headset keep every frame.
const PHONE_FRAME_CAP = IS_ANDROID_APP || !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
// Driven by renderer.setAnimationLoop: window frames normally, headset frames during the Quest XR session.
function frame(now) {
  if (PHONE_FRAME_CAP && !XR.on && now - lastT < 10) return;
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  pollGamepad();
  netUpdate(dt);
  if (gamepad.pressed.some(Boolean) || Math.hypot(gamepad.moveX, gamepad.moveY) > 0.5) inputDevice = 'pad';
  game.time += dt;
  if (XR.on) xrBeforeUpdate(dt); else updateMouseWorld();
  if (pressed.KeyM) toast(AudioSys.toggleMute() ? '🔇 Som desligado' : '🔊 Som ligado', 1.2);
  // Time scale: hit-stop freezes for a few frames, slow-mo eases out after a room is cleared.
  let gdt = dt;
  if (hitstop > 0) { hitstop -= dt; gdt = dt * 0.08; }
  else if (game.slowmo > 0) { game.slowmo -= dt; gdt = dt * lerp(1, 0.25, Math.min(1, game.slowmo / 0.4)); }
  // Multiplayer: the world is shared, so one player's hit-stop or slow-mo must not freeze it. On the host every
  // hit, kill and room clear used to stop the enemies for a moment, and the guests saw each of those pauses as a
  // stutter (the snapshots stopped moving, then jumped). Only this machine's own hero keeps the hit-stop feel.
  const wdt = net.inRun ? dt : gdt;
  Menu.update(dt);
  // Music routing: the combat track plays only while a fight is running; the hub radio only in the hub.
  // In the Pool Party its own track plays for the whole phase; without that MP3 the pool fights use the combat track.
  const poolMusic = pool.active && !!AudioSys.tracks.pool && player.alive;
  const fighting = !poolMusic && (game.state === 'play' || game.state === 'pause' || game.state === 'modal') && game.begun && !game.cleared && player.alive && ['combat', 'elite', 'boss', 'army', 'pool', 'poolMid', 'poolBoss', 'br'].includes(game.type);
  AudioSys.setCombat(fighting, game.type === 'boss' || game.type === 'poolBoss');
  AudioSys.setPool(poolMusic);
  AudioSys.updateRadio(dt, player.pos, HUB_RADIO, game.state === 'hub' || (game.state === 'pause' && game.pausedFrom === 'hub'));
  const pausePressed = pressed.Escape || pressed.KeyP || gamepad.pressed[9];
  if (game.state === 'title') {
    if (Object.keys(pressed).length || gamepad.pressed.some(Boolean)) leaveTitle();
  } else if (game.state === 'play') {
    // In the battle royale Tab / the back button open the big map instead of pausing.
    if (br.active && !Menu.active && (pressed.Tab || gamepad.pressed[8])) brToggleMap();
    const wantPause = pausePressed || (!br.active && gamepad.pressed[8]);
    if (wantPause && !Menu.active) openPause();
    if (game.state === 'play' && (net.inRun || !wantPause)) updateGame(wdt, gdt);
  } else if (game.state === 'dying') {
    updateGame(dt * 0.35);
    player.rig.body.rotation.x = damp(player.rig.body.rotation.x, -1.45, 6, dt);
    player.root.position.y = 0;
  } else if (game.state === 'ending') {
    updateSchoolEnding(dt);
  } else if (game.state === 'warp') {
    updateWarp(dt);
  } else if (game.state === 'hub') {
    if (pressed.Escape || pressed.KeyP || gamepad.pressed[8]) openPause();
    else updateHub(gdt);
  } else if (game.state === 'pause' && pressed.KeyP) closePause();
  if (net.inRun) netUpdateAvatars(dt);
  lobbyUpdate(dt);
  if (br.active) brFrame(dt);
  for (const f of world.animated) f(game.time, dt);
  updateFadeables(dt, player.pos.x, player.pos.z);
  updateExits(dt, game.time, game.cleared);
  if (game.state !== 'pause' && game.state !== 'modal') { updateParticles(wdt); updateFx(wdt); }
  updateTouchUI(); powerIntroFrame(); emoteGuard();
  if (heroPick.open) updateHeroPick(dt);
  updateCamera(dt); updateFloaters(dt); updateLabels(); updateHUD(dt); updateHubHud(dt);
  if (XR.on) xrRender(dt); else renderer.render(scene, camera);
  clearPressed();
}
