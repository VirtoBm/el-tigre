// ================= touch controls (mobile) =================
// Twin-stick layout: move stick (bottom-left) and aim stick (bottom-right, holding it attacks) are always
// visible at rest and jump under the thumb when touched; a column of buttons (dash, special, trompo,
// interact) and pause sit on the right edge. The hub keeps the move stick and swaps aiming for a hold-to-attack button.
const IS_ANDROID_APP = / ElTigreApp\//.test(navigator.userAgent);
const touch = {
  on: IS_ANDROID_APP || !!(window.matchMedia && matchMedia('(pointer: coarse)').matches),
  moveX: 0, moveY: 0, aim: { x: 0, y: 1, active: false }, special: false,
  ids: { move: null, aim: null }, ui: null, interactVisible: false,
};
const TOUCH_STICK_R = 52;

function touchEl(tag, cls, parent, html = '') { const e = document.createElement(tag); e.className = cls; if (html) e.innerHTML = html; parent.appendChild(e); return e; }

// Rest position (screen px) of each stick; recomputed every frame so rotation/resizes just work.
let safeArea = null;
addEventListener('resize', () => { safeArea = null; });
function stickRest(key) {
  if (!safeArea) {
    const cs = getComputedStyle(document.documentElement);
    safeArea = { l: parseFloat(cs.getPropertyValue('--sal')) || 0, r: parseFloat(cs.getPropertyValue('--sar')) || 0, b: parseFloat(cs.getPropertyValue('--sab')) || 0 };
  }
  const y = innerHeight - 92 - safeArea.b;
  if (key === 'move') return { x: 98 + safeArea.l, y };
  // On narrow (portrait) screens the two sticks would overlap, so the aim stick sits above the move stick.
  if (innerWidth < 560) return { x: 98 + safeArea.l, y: y - 150 };
  return { x: innerWidth - 262 - safeArea.r, y };
}

function buildTouchUI() {
  // Zones sit under the world labels (so hub stations stay tappable); sticks and buttons sit above them.
  const zones = touchEl('div', 'hidden', document.body); zones.id = 'touchZones';
  const root = touchEl('div', 'hidden', document.body); root.id = 'touch';
  const ui = touch.ui = { root, zones };
  ui.zoneL = touchEl('div', 'tz', zones); ui.zoneL.id = 'tzL';
  ui.zoneR = touchEl('div', 'tz', zones); ui.zoneR.id = 'tzR';
  for (const key of ['move', 'aim']) {
    const base = touchEl('div', 'stick idle', root), knob = touchEl('div', 'knob', base);
    touchEl('span', 'stick-label', base, key === 'move' ? 'ANDAR' : 'MIRAR · ATACAR');
    ui[key] = { base, knob, ox: 0, oy: 0 };
  }
  ui.aim.base.classList.add('aim');
  const btn = (id, icon, cls, label) => { const b = touchEl('button', `tb ${cls}`, root, `<span class="ti">${icon}</span><span class="tl">${label}</span>`); b.id = id; b.type = 'button'; return b; };
  ui.dash = btn('tbDash', '💨', 'big', 'ESQUIVA');
  ui.special = btn('tbSpecial', '⭐', 'mid', 'ESPECIAL');
  ui.cast = btn('tbCast', '🌀', 'sm', 'TROMPO');
  ui.interact = btn('tbUse', '✋', 'sm hidden', 'USAR');
  ui.emote = btn('tbEmote', '😄', 'sm', 'EMOTE');
  ui.dive = btn('tbDive', '🤿', 'sm hidden', 'MERGULHAR');
  ui.attack = btn('tbAtk', '🥊', 'mid hidden', 'ATACAR');
  ui.pause = btn('tbPause', '⏸', 'pause', '');
  ui.rotate = touchEl('div', 'hidden', document.body, '📱↻ Gire o celular para jogar na horizontal'); ui.rotate.id = 'rotateHint';

  const bindStick = (zone, key) => {
    const s = ui[key];
    const update = (e) => {
      let dx = e.clientX - s.ox, dy = e.clientY - s.oy, l = Math.hypot(dx, dy);
      // The base follows the thumb when it is dragged far away.
      if (l > TOUCH_STICK_R * 1.4) { const over = (l - TOUCH_STICK_R * 1.4) / l; s.ox += dx * over; s.oy += dy * over; dx = e.clientX - s.ox; dy = e.clientY - s.oy; l = Math.hypot(dx, dy); }
      const k = Math.min(1, l / TOUCH_STICK_R), nx = l ? dx / l : 0, ny = l ? dy / l : 0;
      s.base.style.transform = `translate(${s.ox}px,${s.oy}px)`;
      s.knob.style.transform = `translate(${nx * k * TOUCH_STICK_R}px,${ny * k * TOUCH_STICK_R}px)`;
      if (key === 'move') { const m = k < 0.12 ? 0 : Math.min(1, k * 1.15); touch.moveX = nx * m; touch.moveY = ny * m; }
      else if (l > 10) { touch.aim.x = nx; touch.aim.y = ny; }
    };
    zone.addEventListener('pointerdown', (e) => {
      if (touch.ids[key] !== null) return;
      e.preventDefault(); try { zone.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      AudioSys.init(); touch.ids[key] = e.pointerId;
      // Touching near the resting stick grabs it in place; touching elsewhere moves it under the thumb.
      const rest = stickRest(key);
      if (Math.hypot(e.clientX - rest.x, e.clientY - rest.y) < TOUCH_STICK_R * 1.2) { s.ox = rest.x; s.oy = rest.y; } else { s.ox = e.clientX; s.oy = e.clientY; }
      s.base.classList.remove('idle');
      if (key === 'aim') { touch.aim.x = Math.sin(player.face); touch.aim.y = Math.cos(player.face); touch.aim.active = true; }
      update(e);
    });
    zone.addEventListener('pointermove', (e) => { if (e.pointerId === touch.ids[key]) { e.preventDefault(); update(e); } });
    const release = (e) => { if (e.pointerId === touch.ids[key]) touchRelease(key); };
    zone.addEventListener('pointerup', release); zone.addEventListener('pointercancel', release); zone.addEventListener('lostpointercapture', release);
  };
  bindStick(ui.zoneL, 'move'); bindStick(ui.zoneR, 'aim');

  const bindBtn = (el, down, up) => {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } AudioSys.init(); el.classList.add('down'); down(); });
    const end = () => { if (el.classList.contains('down')) { el.classList.remove('down'); if (up) up(); } };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('lostpointercapture', end);
  };
  const vib = (ms) => { if (navigator.vibrate) navigator.vibrate(ms); };
  bindBtn(ui.dash, () => { pressed.Space = true; vib(8); });
  bindBtn(ui.cast, () => { pressed.KeyQ = true; vib(8); });
  bindBtn(ui.interact, () => { pressed.KeyE = true; vib(8); });
  bindBtn(ui.emote, () => { pressed.KeyB = true; vib(8); });
  bindBtn(ui.dive, () => { pressed.KeyF = true; vib(10); });
  bindBtn(ui.pause, () => { pressed.Escape = true; });
  bindBtn(ui.attack, () => { touch.aim.x = Math.sin(player.face); touch.aim.y = Math.cos(player.face); touch.aim.active = true; vib(6); }, () => { touch.aim.active = false; });
  bindBtn(ui.special, () => { touch.special = true; vib(8); }, () => { touch.special = false; });
}

function touchRelease(key) {
  const s = touch.ui[key]; touch.ids[key] = null; s.base.classList.add('idle');
  s.knob.style.transform = 'translate(0px,0px)';
  if (key === 'move') { touch.moveX = touch.moveY = 0; } else { touch.aim.active = false; }
}
function touchResetAll() { touchRelease('move'); touchRelease('aim'); touch.special = false; for (const b of ['dash', 'special', 'cast', 'interact', 'pause', 'attack', 'dive', 'emote']) touch.ui[b].classList.remove('down'); }

// Switch between touch and mouse/keyboard modes by what the player actually uses (the Android app is always touch).
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { touch.on = true; if (typeof inputDevice !== 'undefined') inputDevice = 'touch'; } else if (e.pointerType === 'mouse' && !IS_ANDROID_APP) touch.on = false; }, true);
addEventListener('keydown', () => { if (!IS_ANDROID_APP) touch.on = false; });

function updateTouchUI() {
  const ui = touch.ui; if (!ui) return;
  // A gamepad in use hides the on-screen controls until the screen is touched again. While the multiplayer
  // room is open the sticks go away too, so a finger on the stage turns the heroes instead of grabbing a stick.
  const live = touch.on && inputDevice !== 'pad' && (game.state === 'play' || game.state === 'hub') && !(br.active && br.endShown) && !lobby.on;
  document.body.classList.toggle('touch', touch.on);
  if (!live && !ui.root.classList.contains('hidden')) touchResetAll();
  ui.root.classList.toggle('hidden', !live); ui.zones.classList.toggle('hidden', !live);
  ui.rotate.classList.toggle('hidden', !(touch.on && innerHeight > innerWidth * 1.05 && game.state !== 'title'));
  if (!live) return;
  const hubMode = game.state === 'hub';
  ui.root.classList.toggle('hub', hubMode); ui.zones.classList.toggle('hub', hubMode);
  for (const key of ['move', 'aim']) {
    if (touch.ids[key] !== null) continue;
    const s = ui[key], rest = stickRest(key);
    if (s.ox !== rest.x || s.oy !== rest.y) { s.ox = rest.x; s.oy = rest.y; s.base.style.transform = `translate(${rest.x}px,${rest.y}px)`; }
  }
  ui.attack.classList.toggle('hidden', !hubMode);
  if (hubMode && ui.attack.classList.contains('down')) { touch.aim.x = Math.sin(player.face); touch.aim.y = Math.cos(player.face); }
  ui.attack.querySelector('.ti').textContent = WEAPONS[player.weapon].icon;
  const p = player, ready = p.safeT >= heroPowerChargeTime(br.active) && p.heroT <= 0;
  ui.special.classList.toggle('ready', ready);
  ui.special.classList.toggle('cd', p.spCd > 0 && !ready);
  ui.special.querySelector('.ti').textContent = ready ? HERO_POWER_ICON[p.hero] || '⭐' : WEAPONS[p.weapon].icon;
  ui.special.querySelector('.tl').textContent = ready ? 'PODER!' : 'ESPECIAL';
  ui.cast.classList.toggle('cd', p.castCd > 0);
  ui.emote.classList.toggle('cd', !p.emote && !canEmote());
  const canUse = game.state === 'hub' ? !!(hub.nearest && hub.nearest.action) : game.interact.some((it) => it.near && !it.done) || (br.active && (!!br.nearItem || !!br.nearChest || !LOCAL_PLAYER.alive));
  if (canUse !== touch.interactVisible) { touch.interactVisible = canUse; ui.interact.classList.toggle('hidden', !canUse); }
  ui.dash.classList.toggle('cd', p.dashCharges <= 0);
  // Pool Party: dive / surface button
  const diving = pool.active && !hubMode;
  ui.dive.classList.toggle('hidden', !diving);
  if (diving) {
    const deep = p.layer === 'deep', label = deep ? 'SUBIR' : 'MERGULHAR';
    if (ui.dive.dataset.mode !== label) { ui.dive.dataset.mode = label; ui.dive.querySelector('.ti').textContent = deep ? '🏊' : '🤿'; ui.dive.querySelector('.tl').textContent = label; }
    ui.dive.classList.toggle('low', deep && p.air < 0.3);
  }
}

buildTouchUI();
