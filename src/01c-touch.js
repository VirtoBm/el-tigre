// ================= touch controls (mobile) =================
// Twin-stick layout: floating move stick (left), floating aim stick (right, holding it attacks),
// and a column of buttons (dash, hero/weapon special, trompo, interact) plus pause.
const touch = {
  on: !!(window.matchMedia && matchMedia('(pointer: coarse)').matches),
  moveX: 0, moveY: 0, aim: { x: 0, y: 1, active: false }, special: false,
  ids: { move: null, aim: null }, ui: null, interactVisible: false,
};
const TOUCH_STICK_R = 54;

function touchEl(tag, cls, parent, html = '') { const e = document.createElement(tag); e.className = cls; if (html) e.innerHTML = html; parent.appendChild(e); return e; }

function buildTouchUI() {
  const root = touchEl('div', 'hidden', document.body); root.id = 'touch';
  const ui = touch.ui = { root };
  ui.zoneL = touchEl('div', 'tz', root); ui.zoneL.id = 'tzL';
  ui.zoneR = touchEl('div', 'tz', root); ui.zoneR.id = 'tzR';
  for (const key of ['move', 'aim']) {
    const base = touchEl('div', 'stick hidden', root), knob = touchEl('div', 'knob', base);
    ui[key] = { base, knob, ox: 0, oy: 0 };
  }
  ui.aim.base.classList.add('aim');
  const btn = (id, icon, cls) => { const b = touchEl('button', `tb ${cls}`, root, `<span>${icon}</span>`); b.id = id; b.type = 'button'; return b; };
  ui.dash = btn('tbDash', '💨', 'big');
  ui.special = btn('tbSpecial', '⭐', 'mid');
  ui.cast = btn('tbCast', '🌀', 'sm');
  ui.interact = btn('tbUse', '✋', 'sm hidden');
  ui.attack = btn('tbAtk', '🥊', 'sm hidden');
  ui.pause = btn('tbPause', '⏸', 'pause');
  ui.rotate = touchEl('div', 'hidden', document.body, '📱↻ Gire o celular para jogar na horizontal'); ui.rotate.id = 'rotateHint';

  const bindStick = (zone, key) => {
    const s = ui[key];
    const update = (e) => {
      let dx = e.clientX - s.ox, dy = e.clientY - s.oy, l = Math.hypot(dx, dy);
      // The floating base follows the thumb when it is dragged far away.
      if (l > TOUCH_STICK_R * 1.5) { const over = (l - TOUCH_STICK_R * 1.5) / l; s.ox += dx * over; s.oy += dy * over; dx = e.clientX - s.ox; dy = e.clientY - s.oy; l = Math.hypot(dx, dy); }
      const k = Math.min(1, l / TOUCH_STICK_R), nx = l ? dx / l : 0, ny = l ? dy / l : 0;
      s.base.style.transform = `translate(${s.ox}px,${s.oy}px)`;
      s.knob.style.transform = `translate(${nx * k * TOUCH_STICK_R}px,${ny * k * TOUCH_STICK_R}px)`;
      if (key === 'move') { const m = k < 0.14 ? 0 : k; touch.moveX = nx * m; touch.moveY = ny * m; }
      else if (l > 12) { touch.aim.x = nx; touch.aim.y = ny; }
    };
    zone.addEventListener('pointerdown', (e) => {
      if (touch.ids[key] !== null) return;
      e.preventDefault(); try { zone.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      AudioSys.init(); touch.ids[key] = e.pointerId; s.ox = e.clientX; s.oy = e.clientY;
      s.base.classList.remove('hidden');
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
  bindBtn(ui.pause, () => { pressed.Escape = true; });
  // Hub only: the yard uses tap-to-walk, so attacking the training dummy gets its own hold button.
  bindBtn(ui.attack, () => { touch.aim.x = Math.sin(player.face); touch.aim.y = Math.cos(player.face); touch.aim.active = true; vib(6); }, () => { touch.aim.active = false; });
  bindBtn(ui.special, () => { touch.special = true; vib(8); }, () => { touch.special = false; });
}

function touchRelease(key) {
  const s = touch.ui[key]; touch.ids[key] = null; s.base.classList.add('hidden');
  if (key === 'move') { touch.moveX = touch.moveY = 0; } else { touch.aim.active = false; }
}
function touchResetAll() { touchRelease('move'); touchRelease('aim'); touch.special = false; for (const b of ['dash', 'special', 'cast', 'interact', 'pause', 'attack']) touch.ui[b].classList.remove('down'); }

// Switch between touch and mouse/keyboard modes by what the player actually uses.
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { touch.on = true; if (typeof inputDevice !== 'undefined') inputDevice = 'touch'; } else if (e.pointerType === 'mouse') touch.on = false; }, true);
addEventListener('keydown', () => { touch.on = false; });

function updateTouchUI() {
  const ui = touch.ui; if (!ui) return;
  const live = touch.on && (game.state === 'play' || game.state === 'hub');
  document.body.classList.toggle('touch', touch.on);
  if (!live && !ui.root.classList.contains('hidden')) touchResetAll();
  ui.root.classList.toggle('hidden', !live);
  ui.rotate.classList.toggle('hidden', !(touch.on && innerHeight > innerWidth * 1.05 && game.state !== 'title'));
  if (!live) return;
  const hubMode = game.state === 'hub';
  ui.root.classList.toggle('hub', hubMode);
  ui.attack.classList.toggle('hidden', !hubMode);
  if (hubMode && ui.attack.classList.contains('down')) { touch.aim.x = Math.sin(player.face); touch.aim.y = Math.cos(player.face); }
  ui.attack.firstChild.textContent = WEAPONS[player.weapon].icon;
  const p = player, ready = p.safeT >= 15 && p.heroT <= 0;
  ui.special.classList.toggle('ready', ready);
  ui.special.classList.toggle('cd', p.spCd > 0 && !ready);
  ui.special.firstChild.textContent = ready ? '⭐' : WEAPONS[p.weapon].icon;
  ui.cast.classList.toggle('cd', p.castCd > 0);
  const canUse = game.state === 'hub' ? !!(hub.nearest && hub.nearest.action) : game.interact.some((it) => it.near && !it.done);
  if (canUse !== touch.interactVisible) { touch.interactVisible = canUse; ui.interact.classList.toggle('hidden', !canUse); }
  ui.dash.classList.toggle('cd', p.dashCharges <= 0);
}

buildTouchUI();
