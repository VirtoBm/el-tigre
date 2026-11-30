// ================= UI: input devices, glyphs, screen stack, menus and touch controls =================

// ---------- active input device ----------
// Prompts follow the device the player last used: keyboard/mouse, gamepad or touch.
const INPUT = { device: matchMedia('(pointer: coarse)').matches ? 'touch' : 'kbm', lastTouch: 0 };
function setDevice(d) {
  if (INPUT.device === d) return;
  INPUT.device = d;
  document.body.classList.remove('in-kbm', 'in-pad', 'in-touch');
  document.body.classList.add('in-' + d);
  refreshTouchVisibility();
  hub.hudKey = '';
  if (game.state === 'hub') refreshHubLabels();
  for (const it of game.interact) if (!it.done && it.render) it.render(it.near);
}
addEventListener('keydown', () => setDevice('kbm'), true);
addEventListener('mousemove', (e) => { if (performance.now() - INPUT.lastTouch > 900 && (e.movementX || e.movementY)) setDevice('kbm'); });
addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') { INPUT.lastTouch = performance.now(); setDevice('touch'); }
  else if (e.pointerType === 'mouse' && performance.now() - INPUT.lastTouch > 900) setDevice('kbm');
}, true);
function trackGamepadDevice() {
  if (!gamepad.connected) return;
  if (gamepad.pressed.some(Boolean) || Math.hypot(gamepad.moveX, gamepad.moveY) > 0.5 || Math.hypot(gamepad.aimX, gamepad.aimY) > 0.5) setDevice('pad');
}

// ---------- glyphs ----------
const GLYPHS = {
  move: { kbm: ['WASD'], pad: ['LS'], touch: '🕹️ Arraste' },
  aim: { kbm: ['Mouse'], pad: ['RS'], touch: 'Mira automática' },
  attack: { kbm: ['Clique', 'J'], pad: ['X'], touch: '⚔️' },
  special: { kbm: ['Botão dir.', 'K'], pad: ['B'], touch: '⭐' },
  dash: { kbm: ['Espaço'], pad: ['LB', 'RB'], touch: '💨' },
  cast: { kbm: ['Q'], pad: ['Y'], touch: '🌀' },
  interact: { kbm: ['E'], pad: ['A'], touch: 'Toque' },
  menu: { kbm: ['Esc'], pad: ['Select'], touch: '☰' },
  pause: { kbm: ['Esc'], pad: ['Start'], touch: 'II' },
  start: { kbm: [], pad: ['Start'], touch: '' },
  confirm: { kbm: ['Enter'], pad: ['A'], touch: 'Toque' },
  back: { kbm: ['Esc'], pad: ['B'], touch: '' },
  navigate: { kbm: ['←', '→'], pad: ['D-pad'], touch: '' },
  mute: { kbm: ['M'], pad: [], touch: '' },
};
const PAD_CLASS = { A: 'a', B: 'b', X: 'x', Y: 'y' };
function glyphParts(action, device, short = false) {
  const g = GLYPHS[action]; if (!g) return '';
  if (device === 'touch') return g.touch && !short ? `<span class="g touch">${g.touch}</span>` : '';
  const keys = short ? g[device].slice(device === 'kbm' ? -1 : 0, device === 'kbm' ? undefined : 1) : g[device];
  return keys.map((k) => `<span class="g${device === 'pad' ? ' pad ' + (PAD_CLASS[k] || 'pill') : ''}">${k}</span>`).join('');
}
// Every prompt carries all three variants; CSS (body.in-*) shows the one for the active device.
// short: a single key per device, for tight spots such as ability slots.
function glyph(action, short = false) {
  return `<span class="gs"><span class="gs g-kbm">${glyphParts(action, 'kbm', short)}</span><span class="gs g-pad">${glyphParts(action, 'pad', short)}</span><span class="gs g-touch">${glyphParts(action, 'touch', short)}</span></span>`;
}
function controlsStrip() {
  const rows = [['move', 'Mover'], ['aim', 'Mirar'], ['attack', 'Atacar'], ['special', 'Especial'], ['dash', 'Esquiva'], ['cast', 'Trompo'], ['interact', 'Usar'], ['pause', 'Pausa']];
  return rows.map(([a, label]) => `<span class="h">${glyph(a)} ${label}</span>`).join('');
}
function fillGlyphSlots(root = document) { root.querySelectorAll('[data-glyph]').forEach((el) => { el.innerHTML = glyph(el.dataset.glyph, el.hasAttribute('data-short')); }); }

// ---------- screen stack ----------
// Menus are a stack: push for overlays, pop for back. Only the top screen takes input; screens
// below are made inert so neither focus nor clicks can escape into them.
const UI = {
  stack: [], navDir: '', navT: 0,
  active() { return this.stack.length > 0; },
  top() { return this.stack[this.stack.length - 1]; },
  push(def) {
    const prev = this.top();
    if (prev) { prev.lastFocus = document.activeElement; prev.el.inert = true; }
    const el = document.createElement('section');
    el.className = `screen ${def.dim ? 'dim' : ''} ${def.className || ''} screen-${def.id}`;
    el.innerHTML = def.html;
    $('screens').appendChild(el);
    const screen = { ...def, el };
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-action]');
      if (!b || !el.contains(b) || b.disabled || UI.top() !== screen) return;
      AudioSys.init(); AudioSys.sfx('uiOk');
      screen.actions?.[b.dataset.action]?.(b, e);
    });
    el.addEventListener('pointerover', (e) => { const n = e.target.closest('[data-nav]'); if (n && document.activeElement !== n && e.pointerType === 'mouse') n.focus({ preventScroll: true }); });
    this.stack.push(screen);
    this.syncBody();
    screen.onOpen?.(el);
    this.focusFirst(screen);
    mouse.left = mouse.right = false;
    for (const k in keys) keys[k] = false;
    return screen;
  },
  pop() {
    const s = this.stack.pop(); if (!s) return;
    s.el.remove(); s.onClose?.();
    const top = this.top();
    if (top) {
      top.el.inert = false;
      const f = top.lastFocus && top.el.contains(top.lastFocus) ? top.lastFocus : null;
      if (f) f.focus({ preventScroll: true }); else this.focusFirst(top);
    }
    this.syncBody();
  },
  clear() { while (this.stack.length) { const s = this.stack.pop(); s.el.remove(); s.onClose?.(); } this.syncBody(); },
  syncBody() {
    document.body.classList.toggle('ui-open', this.active());
    document.body.classList.toggle('ui-clean', this.stack.some((s) => s.clean));
  },
  navs(screen = this.top()) { return [...screen.el.querySelectorAll('[data-nav]')].filter((n) => !n.disabled && n.offsetParent !== null); },
  focusFirst(screen) {
    const n = screen.el.querySelector('[data-autofocus]') || this.navs(screen)[0];
    n?.focus({ preventScroll: false });
  },
  current() { const a = document.activeElement; return a && this.top()?.el.contains(a) && a.matches('[data-nav]') ? a : null; },
  // Spatial navigation: pick the nearest control in the pressed direction.
  move(dir) {
    const cur = this.current();
    if (!cur) { this.focusFirst(this.top()); return; }
    if (cur.dataset.set && (dir === 'left' || dir === 'right')) { stepSetting(cur.dataset.set, dir === 'left' ? -1 : 1); return; }
    const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best = null, bs = Infinity;
    for (const n of this.navs()) {
      if (n === cur) continue;
      const b = n.getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2;
      const dx = bx - ax, dy = by - ay;
      const main = dir === 'left' ? -dx : dir === 'right' ? dx : dir === 'up' ? -dy : dy;
      const side = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
      if (main <= 4) continue;
      const score = main + side * 2.2;
      if (score < bs) { bs = score; best = n; }
    }
    if (best) { best.focus({ preventScroll: false }); AudioSys.sfx('uiMove'); }
  },
  activate() { const cur = this.current(); if (cur) cur.click(); else this.focusFirst(this.top()); },
  back() { const t = this.top(); if (t?.onBack) { AudioSys.sfx('uiBack'); t.onBack(); } },
  // Gamepad: d-pad or left stick (with key-repeat), A confirms, B goes back, Start acts like back on pause.
  tick(dt) {
    if (!gamepad.connected || !this.active()) return;
    const P = gamepad.pressed, B = gamepad.buttons;
    if (P[0]) { this.activate(); return; }
    if (P[1]) { this.back(); return; }
    if (P[9] && this.top()?.id === 'pause') { this.back(); return; }
    let dir = B[12] ? 'up' : B[13] ? 'down' : B[14] ? 'left' : B[15] ? 'right' : '';
    if (!dir && Math.hypot(gamepad.moveX, gamepad.moveY) > 0.55) dir = Math.abs(gamepad.moveX) > Math.abs(gamepad.moveY) ? (gamepad.moveX > 0 ? 'right' : 'left') : (gamepad.moveY > 0 ? 'down' : 'up');
    if (!dir) { this.navDir = ''; return; }
    if (dir !== this.navDir) { this.navDir = dir; this.navT = 0.38; this.move(dir); return; }
    this.navT -= dt;
    if (this.navT <= 0) { this.navT = 0.11; this.move(dir); }
  },
};
// Keyboard reaches menus before the game's own key handler, so a key that closes a menu cannot
// also reach gameplay (e.g. Esc closing the pause menu and instantly reopening it).
const NAV_KEYS = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
addEventListener('keydown', (e) => {
  if (!UI.active()) return;
  const top = UI.top();
  let used = true;
  if (top.onKey?.(e.code)) { /* handled by the screen */ }
  else if (NAV_KEYS[e.code]) UI.move(NAV_KEYS[e.code]);
  else if (e.code === 'Tab') UI.move(e.shiftKey ? 'up' : 'down');
  else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') { if (!e.repeat) UI.activate(); }
  else if (e.code === 'Escape' || e.code === 'Backspace' || e.code === 'KeyP') { if (!e.repeat) UI.back(); }
  else used = false;
  if (used) { e.preventDefault(); e.stopPropagation(); AudioSys.init(); }
}, true);

// A key that the menu consumed on keydown must not then activate a focused button on keyup.
addEventListener('keyup', (e) => { if (UI.active() && (e.code === 'Space' || e.code === 'Enter')) e.preventDefault(); }, true);

// The logo SVG is shown in several places; give each copy its own ids so gradient/filter refs resolve.
function logoSvg(tag) {
  return $('logo-template').innerHTML
    .replace(/id="([^"]+)"/g, `id="$1-${tag}"`)
    .replace(/url\(#([^)]+)\)/g, `url(#$1-${tag})`)
    .replace(/aria-labelledby="([^"]+)"/, (m, ids) => `aria-labelledby="${ids.split(' ').map((i) => `${i}-${tag}`).join(' ')}"`);
}

// ---------- shared screens ----------
function openConfirm({ title, text, yes = 'Confirmar', no = 'Cancelar', danger = false, onYes }) {
  UI.push({
    id: 'confirm', dim: true,
    html: `<div class="wrap"><div class="confirm plate"><h2>${title}</h2><p>${text}</p>
      <div class="row-btns"><button class="btn ghost" data-nav data-autofocus data-action="no">${no}</button><button class="btn ${danger ? 'danger' : ''}" data-nav data-action="yes">${yes}</button></div></div></div>`,
    onBack: () => UI.pop(),
    actions: { no: () => UI.pop(), yes: () => onYes() },
  });
}

const SETTING_DEFS = [
  { id: 'music', label: 'Música', range: [0, 100, 10], fmt: (v) => `${v}%` },
  { id: 'sfx', label: 'Efeitos sonoros', range: [0, 100, 10], fmt: (v) => `${v}%` },
  { id: 'shake', label: 'Tremor de tela', options: [[1, 'Normal'], [0.5, 'Reduzido'], [0, 'Desligado']] },
  { id: 'textScale', label: 'Tamanho da interface', options: [[0.9, 'Compacto'], [1, 'Normal'], [1.15, 'Grande'], [1.3, 'Enorme']] },
  { id: 'touch', label: 'Controles de toque', options: [['auto', 'Automático'], ['on', 'Sempre'], ['off', 'Nunca']] },
  { id: 'hints', label: 'Dicas de controle', options: [[true, 'Mostrar'], [false, 'Ocultar']] },
];
function settingValueHtml(def) {
  const v = settings[def.id];
  if (def.range) return `<i class="dec">◀</i><span class="bar-mini"><span style="width:${v}%"></span></span><b>${def.fmt(v)}</b><i class="inc">▶</i>`;
  const o = def.options.find(([k]) => k === v) || def.options[0];
  return `<i class="dec">◀</i><b>${o[1]}</b><i class="inc">▶</i>`;
}
function applySettings() {
  document.documentElement.style.setProperty('--ts', settings.textScale);
  AudioSys.applyVolumes();
  refreshTouchVisibility();
}
function stepSetting(id, dir) {
  const def = SETTING_DEFS.find((d) => d.id === id); if (!def) return;
  if (def.range) {
    const [min, max, step] = def.range;
    settings[id] = clamp(settings[id] + dir * step, min, max);
  } else {
    const i = def.options.findIndex(([k]) => k === settings[id]);
    settings[id] = def.options[(Math.max(0, i) + dir + def.options.length) % def.options.length][0];
  }
  saveSettings(); applySettings(); AudioSys.sfx('uiMove');
  const row = UI.top()?.el.querySelector(`[data-set="${id}"] .set-val`);
  if (row) row.innerHTML = settingValueHtml(def);
}
function openSettings() {
  UI.push({
    id: 'settings', dim: true,
    html: `<div class="wrap"><div class="eyebrow">Opções</div><h1>Configurações</h1><p class="lede">As mudanças são salvas automaticamente neste navegador.</p>
      <div class="panel-wide plate"><div class="set-list">${SETTING_DEFS.map((d) => `<button class="set-row" data-nav data-set="${d.id}"><span>${d.label}</span><span class="set-val">${settingValueHtml(d)}</span></button>`).join('')}</div></div>
      <div class="row-btns"><button class="btn ghost" data-nav data-action="back">Voltar</button></div>
      <div class="foot-hint"><span>${glyph('navigate')} Ajustar</span><span>${glyph('back')} Voltar</span></div></div>`,
    onBack: () => UI.pop(),
    onOpen: (el) => el.querySelectorAll('[data-set]').forEach((row) => row.addEventListener('click', (e) => {
      stepSetting(row.dataset.set, e.target.closest('.dec') ? -1 : 1);
    })),
    actions: { back: () => UI.pop() },
  });
}
function openHowTo() {
  const rows = [['move', 'Mover'], ['aim', 'Mirar'], ['attack', 'Atacar'], ['special', 'Especial'], ['dash', 'Esquivar'], ['cast', 'Lançar trompo'], ['interact', 'Usar / interagir'], ['pause', 'Pausar'], ['mute', 'Som liga/desliga']];
  const col = (device, title, icon) => `<div class="ctl-col plate ${INPUT.device === device ? 'mine' : ''}"><div class="eyebrow">${icon} ${title}</div>${rows.map(([a, l]) => {
    const g = glyphParts(a, device); return g ? `<div class="ctl-row"><span>${l}</span><span class="k2">${g}</span></div>` : '';
  }).join('')}</div>`;
  UI.push({
    id: 'howto', dim: true,
    html: `<div class="wrap"><div class="eyebrow">Guia rápido</div><h1>Como jogar</h1><p class="lede">Avance pela praça rumo ao norte, limpe cada trecho e escolha suas recompensas. Se cair, você volta ao pátio — mas as bolinhas de gude ficam com você.</p>
      <div class="ctl-grid">${col('kbm', 'Teclado e mouse', '⌨️')}${col('pad', 'Controle', '🎮')}${col('touch', 'Toque', '📱')}</div>
      <div class="tips plate-flat"><b>Poder do personagem:</b> fique 15 segundos sem sofrer dano e use o especial para liberar o poder do herói. ·
        <b>Afinidade:</b> cada herói tem uma arma favorita que dá +25% de dano nos ataques básicos. ·
        <b>Toque:</b> o ataque mira sozinho no inimigo mais próximo.</div>
      <div class="row-btns"><button class="btn ghost" data-nav data-action="back">Voltar</button></div></div>`,
    onBack: () => UI.pop(),
    actions: { back: () => UI.pop() },
  });
}

// ---------- title screen ----------
function openTitle() {
  UI.clear();
  game.state = 'hub';
  UI.push({
    id: 'title', clean: true, className: 'title',
    html: `<div class="title-col">
        <div class="title-logo">${logoSvg('title')}</div>
        <div class="tagline">Lendas da Praça · um roguelike de infância em Montería</div>
        <nav class="menu">
          <button class="mi primary" data-nav data-action="play">Jogar <span class="sub">Pátio de Treino</span></button>
          <button class="mi" data-nav data-action="howto">Como jogar</button>
          <button class="mi" data-nav data-action="settings">Configurações</button>
        </nav>
        <div class="title-meta">
          <div class="stat plate-flat">Partidas <b>${meta.runs}</b></div>
          <div class="stat plate-flat">Vitórias <b>${meta.wins}</b></div>
          <div class="stat plate-flat">🔮 <b>${meta.canicas}</b></div>
        </div>
        <div class="rotate-tip plate-flat">📱↻ Gire o celular para jogar na horizontal — a arena fica bem maior.</div>
      </div>
      <div class="title-foot"><span>${glyph('confirm')} Selecionar</span><span>${glyph('mute')} Som</span><span>v1.1</span></div>`,
    actions: {
      play: () => { UI.clear(); AudioSys.init(); showHubIntro(); },
      howto: openHowTo,
      settings: openSettings,
    },
  });
}

// ---------- touch controls ----------
const touchUi = { stickId: null, ox: 0, oy: 0, useOn: false, hubState: false };
function touchEnabled() { return settings.touch === 'on' || (settings.touch === 'auto' && INPUT.device === 'touch'); }
function refreshTouchVisibility() { document.body.classList.toggle('touch-on', touchEnabled()); }
function setHubState(on) { touchUi.hubState = on; document.body.classList.toggle('in-hubstate', on); releaseStick(); }
function stickRadius() { return parseFloat(getComputedStyle(document.documentElement).fontSize) * 3.6; }
function placeStickRest() {
  const s = $('stick'), r = parseFloat(getComputedStyle(document.documentElement).fontSize);
  s.style.left = `calc(${r * 6.2}px + env(safe-area-inset-left))`; s.style.top = `calc(100% - ${r * 6.2}px - env(safe-area-inset-bottom))`;
  s.querySelector('.knob').style.transform = '';
  s.classList.remove('live');
}
function releaseStick() { touchUi.stickId = null; touchInput.x = touchInput.z = 0; touchInput.active = false; placeStickRest(); }
$('stickZone').addEventListener('pointerdown', (e) => {
  e.preventDefault(); AudioSys.init();
  if (touchUi.stickId !== null) return;
  touchUi.stickId = e.pointerId; touchUi.ox = e.clientX; touchUi.oy = e.clientY;
  $('stickZone').setPointerCapture(e.pointerId);
  const s = $('stick'); s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.classList.add('live');
  touchInput.active = true;
});
$('stickZone').addEventListener('pointermove', (e) => {
  if (e.pointerId !== touchUi.stickId) return;
  const R = stickRadius(); let dx = e.clientX - touchUi.ox, dy = e.clientY - touchUi.oy;
  const d = Math.hypot(dx, dy);
  // Drag past the rim and the base follows the thumb, so direction changes stay quick.
  if (d > R) { touchUi.ox += dx - dx / d * R; touchUi.oy += dy - dy / d * R; dx = dx / d * R; dy = dy / d * R; const s = $('stick'); s.style.left = touchUi.ox + 'px'; s.style.top = touchUi.oy + 'px'; }
  const k = Math.hypot(dx, dy) / R;
  touchInput.x = k > 0.15 ? dx / R : 0; touchInput.z = k > 0.15 ? dy / R : 0;
  $('stick').querySelector('.knob').style.transform = `translate(${dx}px,${dy}px)`;
});
for (const type of ['pointerup', 'pointercancel']) $('stickZone').addEventListener(type, (e) => { if (e.pointerId === touchUi.stickId) releaseStick(); });

const TOUCH_HOLD = { attack: 'KeyJ', special: 'KeyK' };
const TOUCH_TAP = { dash: 'Space', cast: 'KeyQ', use: 'KeyE' };
document.querySelectorAll('#tButtons .tb').forEach((b) => {
  const t = b.dataset.t;
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation(); AudioSys.init();
    b.setPointerCapture(e.pointerId); b.classList.add('down');
    if (TOUCH_HOLD[t]) keys[TOUCH_HOLD[t]] = true;
    if (TOUCH_TAP[t]) pressed[TOUCH_TAP[t]] = true;
    navigator.vibrate?.(8);
  });
  // A quick tap can start and end between two frames; keep the key held briefly so it always registers.
  const up = () => {
    b.classList.remove('down');
    if (!TOUCH_HOLD[t]) return;
    b._upAt = performance.now();
    setTimeout(() => { if (!b.classList.contains('down')) keys[TOUCH_HOLD[t]] = false; }, 60);
  };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
});
// In combat a tap on the arena must not fall through as a mouse click (that would attack and flip the prompts to mouse).
renderer.domElement.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && game.state !== 'hub') e.preventDefault(); });
$('btnPause').addEventListener('click', () => { AudioSys.init(); if (game.state === 'play') openPause(); });
$('btnHubMenu').addEventListener('click', () => { AudioSys.init(); if (game.state === 'hub') openPause(); });
$('btnStartRun').addEventListener('click', () => leaveHubToRun());

function updateTouchHud(p) {
  if (!touchEnabled()) return;
  const sp = document.querySelector('.tb-special'), ready = p.safeT >= 15;
  setClass(sp, 'ready', ready);
  setText(sp.querySelector('.ico'), ready ? specialIcon(p) : WEAPONS[p.weapon].icon);
  setStyle(sp, '--p', ready || p.spCd <= 0 ? '0' : Math.min(1, p.spCd / p.spMax).toFixed(2));
  setStyle(document.querySelector('.tb-cast'), '--p', (Math.max(0, p.castCd) / p.castMax).toFixed(2));
}
// The contextual "Usar" button only shows while something usable is in reach.
function updateTouchUse() {
  if (!touchEnabled()) return;
  const near = game.state === 'hub' ? !!hub.nearest?.action : game.state === 'play' && game.interact.some((it) => it.near && !it.done);
  if (near !== touchUi.useOn) { touchUi.useOn = near; $('tButtons').querySelector('.tb-use').classList.toggle('hidden', !near); }
}
setInterval(updateTouchUse, 120);
