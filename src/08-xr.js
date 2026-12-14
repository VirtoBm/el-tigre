// ================= Meta Quest 3: mixed reality diorama (WebXR immersive-ar) =================
// The whole game becomes a miniature on a wooden base that sits on a real table (hit-test) or floats in the room.
// Nothing in the game logic changes scale: the headset camera hangs from a scaled "dolly", so the player sees the
// world as a giant would. HUD, menus, labels and damage numbers are redrawn on canvas panels, because the DOM
// overlay is not visible inside the headset. The Touch controllers feed the same virtual gamepad as a console pad.

const XR_SCALE = { def: 0.02, min: 0.007, max: 0.08 };
const XR_BASE_Y = -4.6; // game-space height of the bottom of the wooden base (below the deepest pool floor)
const xrState = {
  session: null, refSpace: null, mode: 'placing', anchor: new THREE.Vector3(0, 0.8, -0.6), yaw: 0, yawOffset: 0,
  scale: XR_SCALE.def, hitSource: null, hitPose: null, sources: { left: null, right: null }, prev: {}, viewYaw: 0,
  head: new THREE.Vector3(0, 1.5, 0), headFwd: new THREE.Vector3(0, 0, -1), menuWasOpen: false, savedFov: 30, savedNear: 0.5, savedFar: 220,
  pointer: { on: false, origin: new THREE.Vector3(), dir: new THREE.Vector3(), menuHit: -1, uvx: 0 }, glyphs: null, holdT: 0,
};
const _xrM = new THREE.Matrix4(), _xrMinv = new THREE.Matrix4(), _xrT = new THREE.Matrix4(), _xrQ = new THREE.Quaternion();
const _xrA = new THREE.Vector3(), _xrB = new THREE.Vector3(), _xrC = new THREE.Vector3(), _xrUp = new THREE.Vector3(0, 1, 0);

// Camera parent: maps the headset's real-world pose (meters) into game space.
const xrDolly = new THREE.Object3D(); xrDolly.matrixAutoUpdate = false;
// Second pass rendered without clipping: panels in real-world meters (xrReal) and labels/numbers in game space (xrGame).
const xrOverlay = new THREE.Scene();
const xrReal = new THREE.Group(); xrReal.matrixAutoUpdate = false; xrOverlay.add(xrReal);
const xrGame = new THREE.Group(); xrOverlay.add(xrGame);
// The diorama is cut to a box around the arena; these planes follow the room size.
const xrClip = [new THREE.Plane(new THREE.Vector3(1, 0, 0), 0), new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0), new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), new THREE.Plane(new THREE.Vector3(0, 0, -1), 0)];

// Sprites take their size in view space, which is in meters inside the headset: shrink them by the diorama scale
// just for the draw call (this covers the game's own sprites as well as the XR labels and damage numbers).
THREE.Sprite.prototype.onBeforeRender = function () {
  if (!XR.on) return;
  const k = xrState.scale, e = this.matrixWorld.elements; this.userData.xrK = k;
  e[0] *= k; e[1] *= k; e[2] *= k; e[4] *= k; e[5] *= k; e[6] *= k;
};
THREE.Sprite.prototype.onAfterRender = function () {
  const k = this.userData.xrK; if (!k) return; this.userData.xrK = 0;
  const e = this.matrixWorld.elements; e[0] /= k; e[1] /= k; e[2] /= k; e[4] /= k; e[5] /= k; e[6] /= k;
};

// ---------- wooden base ----------
const xrBase = (() => {
  const g = new THREE.Group(); g.visible = false;
  const wood = new THREE.MeshStandardMaterial({ color: '#6b4329', roughness: 0.7, metalness: 0.05 });
  const trim = new THREE.MeshStandardMaterial({ color: '#d9a45b', roughness: 0.45, metalness: 0.35 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), wood); body.receiveShadow = true;
  const band = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), trim);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), wood);
  g.add(body, band, foot); g.userData = { body, band, foot }; scene.add(g); return g;
})();
function xrBounds() {
  const tall = game.state !== 'hub' && (game.type === 'boss' || game.type === 'army');
  return { x0: -W - 3.6, x1: W + 3.6, z0: -D - (tall ? 10 : 4.6), z1: D + 3.6 };
}
function updateXrBase() {
  const b = xrBounds(), w = b.x1 - b.x0, d = b.z1 - b.z0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
  // Pool rooms show the deep floor, so the base top drops under it; elsewhere it hugs the ground.
  const top = pool.active ? layerOffset('deep') - 0.4 : -0.2, h = Math.max(0.6, top - XR_BASE_Y);
  const { body, band, foot } = xrBase.userData;
  body.scale.set(w, h, d); body.position.set(cx, top - h / 2, cz);
  band.scale.set(w + 0.25, 0.35, d + 0.25); band.position.set(cx, top - 0.5, cz);
  foot.scale.set(w + 0.6, 0.5, d + 0.6); foot.position.set(cx, XR_BASE_Y + 0.25, cz);
  xrClip[0].constant = -b.x0; xrClip[1].constant = b.x1; xrClip[2].constant = -b.z0; xrClip[3].constant = b.z1;
  // A hair of slack so the base itself is never cut.
  for (const p of xrClip) p.constant += 0.35;
}

// ---------- canvas panels ----------
function xrPanel(widthM, px = 1024, pyMax = 1024, space = xrReal) {
  const canvas = document.createElement('canvas'); canvas.width = px; canvas.height = pyMax;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); mesh.renderOrder = 10; mesh.visible = false; space.add(mesh);
  const panel = { canvas, ctx, tex, mesh, widthM, px, pyMax, used: pyMax, key: '' };
  panel.commit = (usedPx) => {
    panel.used = clamp(Math.ceil(usedPx), 16, pyMax);
    const k = panel.used / pyMax; tex.repeat.set(1, k); tex.offset.set(0, 1 - k); tex.needsUpdate = true;
    mesh.scale.set(widthM, widthM * panel.used / px, 1);
  };
  return panel;
}
const XR_FONT = (size, weight = 800) => `${weight} ${size}px Nunito, 'Segoe UI', sans-serif`;
const XR_DISPLAY = (size) => `400 ${size}px 'Lilita One', 'Arial Black', sans-serif`;
function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
function panelBox(ctx, x, y, w, h, { fill = 'rgba(36,24,16,.88)', line = '#f6e7c8', lw = 4, r = 22 } = {}) {
  rrect(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.stroke(); }
}
function wrapText(ctx, text, maxW) {
  const out = [];
  for (const para of String(text).split('\n')) {
    const words = para.split(/\s+/).filter(Boolean); let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
    }
    if (line) out.push(line);
  }
  return out;
}
function bar(ctx, x, y, w, h, k, colA, colB, back = 'rgba(0,0,0,.55)', chip = null) {
  rrect(ctx, x, y, w, h, h / 2); ctx.fillStyle = back; ctx.fill();
  if (chip !== null && chip > k) { rrect(ctx, x, y, Math.max(h, w * chip), h, h / 2); ctx.fillStyle = '#fff3c4'; ctx.fill(); }
  if (k > 0) { const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, colA); g.addColorStop(1, colB); rrect(ctx, x, y, Math.max(h, w * k), h, h / 2); ctx.fillStyle = g; ctx.fill(); }
  rrect(ctx, x, y, w, h, h / 2); ctx.lineWidth = 3; ctx.strokeStyle = '#f6e7c8'; ctx.stroke();
}
function centerText(ctx, text, x, y, font, color = '#fff8e7', stroke = 'rgba(0,0,0,.65)') {
  ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (stroke) { ctx.lineWidth = 6; ctx.lineJoin = 'round'; ctx.strokeStyle = stroke; ctx.strokeText(text, x, y); }
  ctx.fillStyle = color; ctx.fillText(text, x, y); ctx.textAlign = 'left';
}

// DOM -> lines of plain text (block elements, <br> and icon spans break lines; hidden elements are skipped).
const XR_BLOCK = new Set(['DIV', 'P', 'H1', 'H2', 'H3', 'H4', 'LI', 'TR', 'TABLE', 'UL', 'BUTTON', 'SECTION']);
function richLines(el) {
  const out = [''];
  const brk = () => { if (out[out.length - 1].trim()) out.push(''); };
  const walk = (n) => {
    for (const c of n.childNodes) {
      if (c.nodeType === 3) { out[out.length - 1] += c.nodeValue.replace(/\s+/g, ' '); continue; }
      if (c.nodeType !== 1 || c.classList.contains('hidden') || c.style.display === 'none') continue;
      if (c.tagName === 'BR') { brk(); continue; }
      if (c.tagName === 'TD' || c.tagName === 'TH') { if (out[out.length - 1].trim()) out[out.length - 1] += ' · '; walk(c); continue; }
      const block = XR_BLOCK.has(c.tagName) || c.classList.contains('ic');
      if (block) brk(); walk(c); if (block) brk();
    }
  };
  walk(el);
  return out.map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

// ---------- HUD panel (vitals, wave, boss, banner) ----------
const xrHud = xrPanel(0.52, 1024, 560);
let xrHudT = 0, xrHpChip = 1;
function drawXrHud(dt) {
  xrHudT -= dt; if (xrHudT > 0) return; xrHudT = 1 / 15;
  const { ctx, px } = xrHud, p = player; ctx.clearRect(0, 0, px, xrHud.pyMax);
  const banner = $('banner'), toastEl = $('toast');
  const bannerOn = +(banner.style.opacity || 0) > 0.05 && banner.querySelector('h2').textContent;
  const toastOn = toastEl.classList.contains('on') ? richLines(toastEl).join(' ') : '';
  let y = 0;
  if (game.state === 'hub' || game.state === 'warp') {
    panelBox(ctx, 4, 4, px - 8, 120);
    centerText(ctx, hub.mode === 'warp' ? 'Sala das Fases' : 'Pátio de Treino', px / 2, 50, XR_DISPLAY(54), '#ffd166');
    ctx.font = XR_FONT(28, 800); centerText(ctx, `🔮 ${meta.canicas} bolinhas de gude · ${heroDisplayName(meta.hero)} · ${WEAPONS[meta.weapon].icon} ${WEAPONS[meta.weapon].name}`, px / 2, 98, XR_FONT(28), '#fff8e7', null);
    y = 136;
    const hint = hub.mode === 'warp' ? 'Escolha uma fase nos hologramas (A) · porta ao sul volta ao pátio' : 'Analógico esquerdo anda · A usa a estação · siga o tapete até a Sala das Fases';
    ctx.font = XR_FONT(26, 700); const lines = wrapText(ctx, hint, px - 60);
    panelBox(ctx, 4, y, px - 8, 24 + lines.length * 34, { fill: 'rgba(36,24,16,.7)', lw: 2 });
    ctx.fillStyle = '#f6e7c8'; ctx.textBaseline = 'middle'; lines.forEach((l, i) => ctx.fillText(l, 30, y + 29 + i * 34)); y += 34 + lines.length * 34;
  } else if (game.state !== 'title') {
    const hpK = clamp(p.hp / p.maxHp, 0, 1); xrHpChip = xrHpChip < hpK ? hpK : damp(xrHpChip, hpK, 3.5, 1 / 15);
    panelBox(ctx, 4, 4, px - 8, 196);
    // portrait
    ctx.beginPath(); ctx.arc(80, 100, 62, 0, TAU); ctx.fillStyle = p.safeT >= heroPowerChargeTime(br.active) && p.heroT <= 0 ? '#ffd166' : '#3b2a1a'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#f6e7c8'; ctx.stroke();
    centerText(ctx, $('portrait').textContent || '🐯', 80, 104, XR_FONT(66), '#fff', null);
    const bx = 160, bw = 520;
    bar(ctx, bx, 22, bw, 44, hpK, hpK <= 0.3 ? '#ff8a8a' : '#7bf1a8', hpK <= 0.3 ? '#e63946' : '#2a9d8f', 'rgba(0,0,0,.55)', xrHpChip);
    centerText(ctx, `${Math.max(0, Math.ceil(p.hp))} / ${p.maxHp}`, bx + bw / 2, 45, XR_FONT(28, 900));
    const chargeT = heroPowerChargeTime(br.active), ready = p.safeT >= chargeT, active = p.heroT > 0, powerK = active ? p.heroT / 5 : Math.min(1, p.safeT / chargeT);
    bar(ctx, bx, 76, bw, 30, powerK, active ? '#ffb3ff' : ready ? '#ffe08a' : '#bde0fe', active ? '#c77dff' : ready ? '#ffb703' : '#4cc9f0');
    centerText(ctx, active ? 'PODER ATIVO!' : ready ? 'PODER PRONTO — botão B' : p.charging ? `PODER · ${Math.ceil(chargeT - p.safeT)}s sem dano` : 'PODER · carrega em combate', bx + bw / 2, 92, XR_FONT(21, 900));
    let rowY = 116;
    if (pool.active) {
      bar(ctx, bx, rowY, bw, 26, p.air, p.air < 0.3 ? '#ff8fab' : '#90e0ef', p.air < 0.3 ? '#e63946' : '#00b4d8');
      centerText(ctx, `${p.layer === 'deep' ? '🫧 Fundo' : '🌊 Superfície'} · ar ${Math.ceil(p.air * 100)}%`, bx + bw / 2, rowY + 13, XR_FONT(19, 900)); rowY += 32;
    }
    // weapon special, trompo, dash charges, revives
    const slot = (x, icon, k, label) => {
      rrect(ctx, x, rowY, 64, 64, 14); ctx.fillStyle = k > 0 ? 'rgba(0,0,0,.6)' : 'rgba(255,209,102,.3)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#f6e7c8'; ctx.stroke();
      if (k > 0) { ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(x + 3, rowY + 3, 58, 58 * k); }
      centerText(ctx, icon, x + 32, rowY + 30, XR_FONT(34), '#fff', null); centerText(ctx, label, x + 54, rowY + 56, XR_FONT(18, 900), '#06d6a0');
    };
    slot(bx, WEAPONS[p.weapon].icon, Math.max(0, p.spCd) / (p.spMax || 1), 'B'); slot(bx + 76, '🌀', Math.max(0, p.castCd) / p.castMax, 'X');
    const dm = stat.dashMax(); for (let i = 0; i < dm; i++) { ctx.beginPath(); ctx.arc(bx + 170 + i * 30, rowY + 32, 11, 0, TAU); ctx.fillStyle = i < p.dashCharges ? '#4cc9f0' : 'rgba(255,255,255,.18)'; ctx.fill(); }
    if (p.revives) centerText(ctx, '📿'.repeat(p.revives), bx + 200 + dm * 30, rowY + 32, XR_FONT(28), '#fff', null);
    // right column: pesos, marbles, time, stage
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffd166'; ctx.font = XR_FONT(34, 900);
    ctx.fillText('$ ' + p.pesos, px - 30, 44); ctx.fillStyle = '#e0c3fc'; ctx.fillText('🔮 ' + meta.canicas, px - 30, 90);
    ctx.fillStyle = '#f6e7c8'; ctx.font = XR_FONT(26, 800);
    ctx.fillText(`⏱ ${Math.floor(game.runTime / 60)}:${String(Math.floor(game.runTime % 60)).padStart(2, '0')}`, px - 30, 132);
    ctx.fillText(stageLabel(), px - 30, 168); ctx.textAlign = 'left';
    y = 212;
    const wave = $('waveInfo').style.display === 'none' ? '' : $('waveInfo').textContent;
    if (wave) { panelBox(ctx, 120, y, px - 240, 56, { fill: game.cleared ? 'rgba(42,157,143,.85)' : 'rgba(36,24,16,.85)', lw: 3 }); centerText(ctx, wave, px / 2, y + 29, XR_FONT(30, 900)); y += 68; }
    const be = game.bossE;
    if (be && !be.dead) {
      const k = clamp(be.hp / be.maxHp, 0, 1);
      panelBox(ctx, 40, y, px - 80, 84, { fill: 'rgba(60,10,16,.88)', line: '#ffb3b3', lw: 3 });
      centerText(ctx, be.name || be.def.name, px / 2, y + 24, XR_DISPLAY(32), '#ffd6d6');
      bar(ctx, 70, y + 46, px - 140, 26, k, '#ff6b6b', '#c1121f'); y += 96;
    }
  }
  if (bannerOn) {
    const sub = banner.querySelector('p').textContent;
    panelBox(ctx, 40, y, px - 80, sub ? 120 : 84, { fill: 'rgba(43,29,20,.92)', line: '#ffd166' });
    centerText(ctx, banner.querySelector('h2').textContent, px / 2, y + 42, XR_DISPLAY(50), '#ffd166', '#2a1c12');
    if (sub) { ctx.font = XR_FONT(24, 800); centerText(ctx, wrapText(ctx, sub, px - 140)[0] || '', px / 2, y + 92, XR_FONT(24, 800)); }
    y += (sub ? 120 : 84) + 10;
  }
  if (toastOn) {
    ctx.font = XR_FONT(28, 900); const lines = wrapText(ctx, toastOn, px - 120).slice(0, 2);
    panelBox(ctx, 60, y, px - 120, 20 + lines.length * 38, { fill: 'rgba(36,24,16,.92)', lw: 3 });
    lines.forEach((l, i) => centerText(ctx, l, px / 2, y + 29 + i * 38, XR_FONT(28, 900))); y += 30 + lines.length * 38;
  }
  xrHud.commit(Math.max(y, 40));
}

// ---------- menu panel (mirrors the DOM menu; stick/A or point and pull the trigger) ----------
const xrMenu = xrPanel(0.66, 1024, 1600);
let xrMenuDirty = true, xrMenuRects = [], xrMenuScroll = 0;
new MutationObserver(() => { xrMenuDirty = true; }).observe($('modal'), { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style'] });
function menuBlocks(root) {
  const blocks = [];
  const walk = (node) => {
    for (const c of node.children) {
      if (c.classList.contains('hidden') || c.classList.contains('navhelp')) continue;
      if (c.dataset.nav) { blocks.push({ kind: 'item', idx: Menu.items.indexOf(c), lines: richLines(c), el: c }); continue; }
      const navs = c.querySelectorAll('[data-nav]');
      if (navs.length) {
        const direct = [...c.children].filter((x) => x.dataset.nav);
        if (direct.length >= 2 && direct.length === navs.length && (Menu.horizontal || c.classList.contains('cards'))) blocks.push({ kind: 'row', items: direct.map((x) => ({ idx: Menu.items.indexOf(x), lines: richLines(x), el: x })) });
        else walk(c);
        continue;
      }
      const lines = richLines(c); if (!lines.length) continue;
      blocks.push({ kind: c.tagName === 'H1' ? 'h1' : /^H[2-4]$/.test(c.tagName) ? 'h3' : 'text', lines });
    }
  };
  walk(root);
  return blocks;
}
function drawXrMenu() {
  const { ctx, px, pyMax } = xrMenu; ctx.clearRect(0, 0, px, pyMax);
  const title = game.state === 'title';
  const blocks = title ? [{ kind: 'h1', lines: ['El Tigre · Adventures'] }, { kind: 'h3', lines: ['Lendas da Praça — um roguelike de infância em Montería'] }, { kind: 'text', lines: ['Aperte A ou o gatilho para entrar no pátio'] }] : menuBlocks($('modal'));
  const pad = 36, inner = px - pad * 2; let y = pad; xrMenuRects = [];
  const items = [];
  // measure + draw into a list of draw ops so the panel can scroll to keep the focused item in view
  const ops = [];
  for (const b of blocks) {
    if (b.kind === 'h1') { ctx.font = XR_DISPLAY(64); for (const l of wrapText(ctx, b.lines.join(' '), inner)) { ops.push({ t: 'text', s: l, y: y + 38, font: XR_DISPLAY(64), color: '#ffd166', center: true }); y += 72; } y += 6; continue; }
    if (b.kind === 'h3' || b.kind === 'text') {
      const font = b.kind === 'h3' ? XR_FONT(32, 900) : XR_FONT(28, 700); ctx.font = font;
      for (const l of b.lines.flatMap((x) => wrapText(ctx, x, inner))) { ops.push({ t: 'text', s: l, y: y + 20, font, color: b.kind === 'h3' ? '#fff8e7' : '#f6e7c8', center: b.kind === 'h3' }); y += b.kind === 'h3' ? 42 : 36; }
      y += 10; continue;
    }
    const row = b.kind === 'row' ? b.items : [b];
    const colW = (inner - (row.length - 1) * 16) / row.length; let rowH = 0;
    const laid = row.map((it, i) => {
      ctx.font = XR_FONT(row.length > 1 ? 26 : 32, 900);
      const lines = it.lines.flatMap((x, li) => { ctx.font = li === 0 ? XR_FONT(row.length > 1 ? 30 : 32, 900) : XR_FONT(24, 700); return wrapText(ctx, x, colW - 40).map((s) => ({ s, first: li === 0 })); });
      const h = 28 + lines.reduce((a, l) => a + (l.first ? 40 : 32), 0); rowH = Math.max(rowH, h);
      return { it, lines, x: pad + i * (colW + 16) };
    });
    for (const l of laid) { const r = { x: l.x, y, w: colW, h: rowH, idx: l.it.idx }; xrMenuRects.push(r); items.push(r); ops.push({ t: 'item', r, lines: l.lines, focus: l.it.idx === Menu.idx && !title, center: row.length > 1 }); }
    y += rowH + 14;
  }
  const navY = y + 8; y += 60;
  // scroll: keep the focused item inside the canvas
  const f = items.find((r) => r.idx === Menu.idx);
  const room = pyMax - 20; let scroll = 0;
  if (y > room && f) scroll = clamp(f.y + f.h / 2 - room / 2, 0, y - room);
  xrMenuScroll = scroll;
  panelBox(ctx, 4, 4, px - 8, Math.min(y, pyMax) - 8, { fill: 'rgba(36,24,16,.94)', lw: 5, r: 30 });
  ctx.save(); ctx.translate(0, -scroll);
  for (const o of ops) {
    if (o.t === 'text') { ctx.font = o.font; ctx.fillStyle = o.color; ctx.textBaseline = 'middle'; if (o.center) centerText(ctx, o.s, px / 2, o.y, o.font, o.color, null); else ctx.fillText(o.s, pad + 8, o.y); continue; }
    const { r } = o;
    panelBox(ctx, r.x, r.y, r.w, r.h, { fill: o.focus ? 'rgba(255,209,102,.28)' : 'rgba(255,248,231,.07)', line: o.focus ? '#ffd166' : 'rgba(246,231,200,.45)', lw: o.focus ? 6 : 3, r: 18 });
    let ly = r.y + 14;
    for (const l of o.lines) {
      const font = l.first ? XR_FONT(o.center ? 30 : 32, 900) : XR_FONT(24, 700); const lh = l.first ? 40 : 32;
      if (o.center) centerText(ctx, l.s, r.x + r.w / 2, ly + lh / 2, font, l.first ? '#fff8e7' : '#f6e7c8', null);
      else { ctx.font = font; ctx.fillStyle = l.first ? '#fff8e7' : '#f6e7c8'; ctx.textBaseline = 'middle'; ctx.fillText(l.s, r.x + 20, ly + lh / 2); }
      ly += lh;
    }
  }
  ctx.restore();
  const help = title ? '' : 'Analógico esquerdo navega · A ou gatilho confirma · B volta · aponte para escolher';
  if (help) centerText(ctx, help, px / 2, clamp(navY - scroll + 22, 40, pyMax - 30), XR_FONT(24, 800), '#06d6a0', null);
  xrMenu.commit(Math.min(y, pyMax));
}

// ---------- placement panel ----------
const xrPlaceHelp = xrPanel(0.42, 1024, 300);
function drawXrPlaceHelp() {
  const { ctx, px } = xrPlaceHelp; ctx.clearRect(0, 0, px, xrPlaceHelp.pyMax);
  panelBox(ctx, 4, 4, px - 8, 280, { fill: 'rgba(36,24,16,.92)', line: '#ffd166', lw: 5, r: 30 });
  centerText(ctx, 'Posicione a maquete', px / 2, 52, XR_DISPLAY(52), '#ffd166');
  const lines = [xrState.hitPose ? '✅ Superfície encontrada — a maquete fica apoiada nela' : '☁️ Sem superfície — a maquete fica flutuando', 'Aponte o controle direito · GATILHO ou A confirma', 'Analógico direito: ← → gira · ↑ ↓ tamanho', 'Clique no analógico direito durante o jogo para mover de novo'];
  lines.forEach((l, i) => centerText(ctx, l, px / 2, 112 + i * 44, XR_FONT(i ? 27 : 29, i ? 700 : 900), i ? '#f6e7c8' : '#fff8e7', null));
  xrPlaceHelp.commit(290);
}

// ---------- world labels and damage numbers as sprites ----------
const xrLabelSprites = new Map();
function labelSprite(l) {
  let s = xrLabelSprites.get(l);
  if (!s) {
    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 256;
    const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false }));
    sp.center.set(0.5, 0); sp.renderOrder = 8; xrGame.add(sp);
    s = { sp, canvas, tex, key: null }; xrLabelSprites.set(l, s);
  }
  return s;
}
function drawLabelSprite(s, lines, locked, near) {
  const ctx = s.canvas.getContext('2d'), W2 = s.canvas.width; ctx.clearRect(0, 0, W2, 256);
  const fonts = lines.map((l, i) => (i === 0 && /^\p{Extended_Pictographic}/u.test(l) && lines.length > 1 ? XR_FONT(54) : XR_FONT(i === 0 ? 38 : 30, 900)));
  const wrapped = []; lines.forEach((l, i) => { ctx.font = fonts[i]; for (const w of wrapText(ctx, l, W2 - 60)) wrapped.push({ s: w, font: fonts[i], h: fonts[i].includes('54px') ? 60 : i === 0 ? 46 : 38 }); });
  const show = wrapped.slice(0, near ? 5 : 3), h = Math.min(250, 18 + show.reduce((a, l) => a + l.h, 0));
  let w = 0; for (const l of show) { ctx.font = l.font; w = Math.max(w, ctx.measureText(l.s).width); } w = Math.min(W2 - 8, w + 44);
  panelBox(ctx, (W2 - w) / 2, 256 - h - 4, w, h, { fill: 'rgba(43,29,20,.88)', line: near ? '#ffd166' : '#f6e7c8', lw: 4, r: 18 });
  let y = 256 - h - 4 + 9;
  for (const l of show) { centerText(ctx, l.s, W2 / 2, y + l.h / 2, l.font, locked ? 'rgba(255,248,231,.55)' : '#fff8e7', null); y += l.h; }
  s.tex.needsUpdate = true;
}
let xrLabelT = 0;
function updateXrLabels(dt) {
  // Label text is re-read from the DOM ~8 times a second; positions follow every frame.
  xrLabelT -= dt; const refresh = xrLabelT <= 0; if (refresh) xrLabelT = 0.12;
  if (!refresh) { for (const [l, s] of xrLabelSprites) if (s.sp.visible) s.sp.position.set(l.x, l.y + layerOffset(l.layer ?? 'surface') + 0.2, l.z); return; }
  const live = new Set();
  for (const l of worldLabels) {
    if (!l.visible || l.el.style.display === 'none' || game.state === 'title') continue;
    const lines = richLines(l.el); if (!lines.length) continue;
    live.add(l);
    const s = labelSprite(l), near = l.el.classList.contains('near') || l.el.classList.contains('exit-open'), locked = l.el.classList.contains('locked');
    const key = lines.join('|') + near + locked;
    if (s.key !== key) { s.key = key; drawLabelSprite(s, lines, locked, near); }
    s.sp.visible = true; s.sp.position.set(l.x, l.y + layerOffset(l.layer ?? 'surface') + 0.2, l.z); s.sp.scale.set(5.2, 2.6, 1);
  }
  for (const [l, s] of xrLabelSprites) if (!live.has(l)) { if (!worldLabels.includes(l)) { xrGame.remove(s.sp); s.tex.dispose(); s.sp.material.dispose(); xrLabelSprites.delete(l); } else s.sp.visible = false; }
}
const xrFloaters = [];
XR.floatText = (x, y, z, text, cls, numeric) => {
  let f = xrFloaters.find((o) => o.t >= 0.9);
  if (!f) {
    if (xrFloaters.length >= 28) f = xrFloaters.reduce((a, b) => (a.t > b.t ? a : b));
    else {
      const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 96;
      const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false })); sp.renderOrder = 9; xrGame.add(sp);
      f = { sp, canvas, tex, t: 1 }; xrFloaters.push(f);
    }
  }
  const ctx = f.canvas.getContext('2d'); ctx.clearRect(0, 0, 256, 96);
  const color = cls === 'crit' ? '#ffb703' : cls === 'hurt' ? '#ff6b6b' : cls === 'heal' ? '#7bf1a8' : cls === 'info' ? '#bde0fe' : '#fff8e7';
  const size = numeric ? clamp(44 + Math.sqrt(+text) * 2.5, 44, 74) : 34;
  ctx.font = XR_FONT(size, 900); const lines = wrapText(ctx, text, 250);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 8; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(30,15,5,.85)';
  lines.slice(0, 2).forEach((l, i, a) => { const yy = 48 + (i - (a.length - 1) / 2) * (size + 2); ctx.strokeText(l, 128, yy); ctx.fillStyle = color; ctx.fillText(l, 128, yy); });
  f.tex.needsUpdate = true;
  Object.assign(f, { x, y, z, t: 0, vx: rand(-0.9, 0.9), vy: numeric ? 3.2 : 1.8, layer: currentFxLayer(), big: numeric ? 1 : 1.4 });
  f.sp.visible = true;
};
function updateXrFloaters(dt) {
  for (const f of xrFloaters) {
    if (f.t >= 0.9) { f.sp.visible = false; continue; }
    f.t += dt; f.vy = Math.max(0.6, f.vy - dt * 6); f.y += dt * f.vy; f.x += f.vx * dt;
    const sc = (f.t < 0.1 ? 0.6 + f.t * 9 : f.t < 0.2 ? 1.5 - (f.t - 0.1) * 5 : 1) * f.big;
    f.sp.position.set(f.x, f.y + layerOffset(f.layer), f.z); f.sp.scale.set(3.4 * sc, 1.275 * sc, 1);
    f.sp.material.opacity = f.t > 0.6 ? Math.max(0, 1 - (f.t - 0.6) / 0.3) : 1;
  }
}

// ---------- pointer ray and placement reticle ----------
const xrLaser = (() => {
  const g = new THREE.Group(); g.visible = false;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0025, 1, 6, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff8e7', transparent: true, opacity: 0.55, toneMapped: false, depthWrite: false }));
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.006, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffd166', toneMapped: false }));
  g.add(beam, dot); g.userData = { beam, dot }; xrReal.add(g); return g;
})();

// ---------- diorama transform ----------
function xrUpdateTransform() {
  const s = xrState.scale;
  _xrQ.setFromAxisAngle(_xrUp, xrState.yaw + xrState.yawOffset);
  _xrM.compose(xrState.anchor, _xrQ, _xrA.set(s, s, s)).multiply(_xrT.makeTranslation(0, -XR_BASE_Y, 0));
  _xrMinv.copy(_xrM).invert();
  xrDolly.matrix.copy(_xrMinv); xrDolly.updateMatrixWorld(true);
  xrReal.matrix.copy(_xrMinv); xrReal.updateMatrixWorld(true);
}
const xrToGame = (v) => v.applyMatrix4(_xrMinv);
const xrToReal = (v) => v.applyMatrix4(_xrM);

// ---------- controllers -> virtual gamepad ----------
function xrButtons(src) { const b = src?.gamepad?.buttons || []; return (i) => !!(b[i] && (b[i].pressed || b[i].value > 0.55)); }
function xrAxes(src) { const a = src?.gamepad?.axes || []; return { x: gamepadAxis(a[2] ?? 0), y: gamepadAxis(a[3] ?? 0) }; }
function xrEdge(name, down) { const was = xrState.prev[name]; xrState.prev[name] = down; return down && !was; }
// Sticks follow the player's own point of view around the diorama: "up" always pushes away from you.
function xrRotate(x, y) {
  const a = xrState.viewYaw, c = Math.cos(a), s = Math.sin(a);
  return { x: x * c + y * s, y: -x * s + y * c };
}
XR.poll = () => {
  const L = xrState.sources.left, R = xrState.sources.right;
  const lb = xrButtons(L), rb = xrButtons(R), ls = xrAxes(L), rs = xrAxes(R);
  // Edges come from the physical buttons: a virtual button that changes meaning (Y in the yard vs. in a menu)
  // must not fire again on the next frame.
  const pe = xrState.physPrev || (xrState.physPrev = {});
  const edge = (k, down) => { const was = pe[k]; pe[k] = down; return down && !was; };
  const phys = {}, hit = {};
  for (const [k, f, i] of [['la', lb, 0], ['lg', lb, 1], ['ls', lb, 3], ['lx', lb, 4], ['ly', lb, 5], ['ra', rb, 4], ['rbb', rb, 5], ['rt', rb, 0], ['rg', rb, 1], ['rs', rb, 3]]) { phys[k] = f(i); hit[k] = edge(k, phys[k]); }
  if (!gamepad.connected) { gamepad.connected = true; gamepad.id = 'Meta Quest Touch'; controllerStatus = '🥽 Controles do Quest'; }
  const menu = Menu.active || game.state === 'title';
  const placing = xrState.mode === 'placing';
  // Right stick click: pick the diorama up again.
  if (hit.rs && !placing) xrBeginPlacement();
  const b = new Array(16).fill(false), bp = new Array(16).fill(false);
  const set = (i, k, extra = true) => { if (extra) { b[i] = b[i] || phys[k]; bp[i] = bp[i] || hit[k]; } };
  if (!placing) {
    // A confirms/uses; in menus the trigger also confirms unless it is pointing at the panel (handled by the ray).
    set(0, 'ra'); set(0, 'rt', menu && xrState.pointer.menuHit === -1);
    set(1, 'rbb'); set(2, 'rt', !menu); set(3, 'lx'); set(4, 'lg'); set(5, 'rg'); set(6, 'la');
    // Y is always the menu; in the yard that is "Select". The left stick click plays the hero's emote
    // (D-pad down on a gamepad), except in the battle royale, where it opens the big map.
    const yard = game.state === 'hub';
    set(yard ? 8 : 9, 'ly'); set(br.active ? 8 : 13, 'ls');
  }
  gamepad.buttons = b; gamepad.pressed = bp;
  if (placing) { gamepad.moveX = gamepad.moveY = gamepad.aimX = gamepad.aimY = 0; return; }
  const m = menu ? ls : xrRotate(ls.x, ls.y), r = xrRotate(rs.x, rs.y);
  gamepad.moveX = m.x; gamepad.moveY = m.y; gamepad.aimX = menu ? 0 : r.x; gamepad.aimY = menu ? 0 : r.y;
  // Pointing at the arena with the right controller aims there (when the right stick is idle).
  const pt = xrState.pointer;
  if (pt.on && !menu && Math.hypot(rs.x, rs.y) < 0.2 && (game.state === 'play' || game.state === 'hub')) {
    const py = layerOffset(player.layer) + 0.6;
    _xrA.copy(pt.origin); _xrB.copy(pt.dir);
    if (Math.abs(_xrB.y) > 1e-3) {
      const t = (py - _xrA.y) / _xrB.y;
      if (t > 0) {
        const hx = _xrA.x + _xrB.x * t, hz = _xrA.z + _xrB.z * t, dx = hx - player.pos.x, dz = hz - player.pos.z, d = Math.hypot(dx, dz);
        const b2 = xrBounds();
        if (hx > b2.x0 && hx < b2.x1 && hz > b2.z0 && hz < b2.z1 && d > 0.6) { gamepad.aimX = dx / d; gamepad.aimY = dz / d; pt.ground = t; }
      }
    }
  }
};
function xrBeginPlacement() {
  if (game.state === 'play') openPause();
  xrState.mode = 'placing'; xrState.yawOffset = 0; xrState.prev = { ...xrState.prev, rtrig: true, ra: true };
}

// ---------- per-frame XR work ----------
function xrReadInputs(frame) {
  const ref = xrState.refSpace;
  xrState.sources.left = xrState.sources.right = null;
  for (const src of xrState.session.inputSources) if (src.gamepad && (src.handedness === 'left' || src.handedness === 'right')) xrState.sources[src.handedness] = src;
  const vp = frame.getViewerPose(ref);
  if (vp) {
    const t = vp.transform; xrState.head.set(t.position.x, t.position.y, t.position.z);
    _xrQ.set(t.orientation.x, t.orientation.y, t.orientation.z, t.orientation.w); xrState.headFwd.set(0, 0, -1).applyQuaternion(_xrQ);
  }
  const R = xrState.sources.right, pt = xrState.pointer; pt.on = false; pt.ground = 0;
  if (R) {
    const pose = frame.getPose(R.targetRaySpace, ref);
    if (pose) {
      const t = pose.transform; _xrQ.set(t.orientation.x, t.orientation.y, t.orientation.z, t.orientation.w);
      pt.realOrigin = (pt.realOrigin || new THREE.Vector3()).set(t.position.x, t.position.y, t.position.z);
      pt.realDir = (pt.realDir || new THREE.Vector3()).set(0, 0, -1).applyQuaternion(_xrQ);
      pt.on = true;
    }
  }
  xrState.hitPose = null;
  if (xrState.hitSource) { const hits = frame.getHitTestResults(xrState.hitSource); if (hits.length) { const p = hits[0].getPose(ref); if (p) xrState.hitPose = p.transform; } }
}
function xrPlacementStep(dt) {
  const R = xrState.sources.right, rb = xrButtons(R), rs = xrAxes(R), pt = xrState.pointer;
  xrState.yawOffset += rs.x * dt * 1.6;
  xrState.scale = clamp(xrState.scale * Math.exp(-rs.y * dt * 1.3), XR_SCALE.min, XR_SCALE.max);
  if (xrState.hitPose) { const p = xrState.hitPose.position; xrState.anchor.lerp(_xrA.set(p.x, p.y, p.z), 1 - Math.exp(-dt * 18)); }
  else if (pt.on) {
    _xrA.copy(pt.realDir).multiplyScalar(0.55).add(pt.realOrigin); _xrA.y = Math.max(0.25, _xrA.y - 0.08);
    xrState.anchor.lerp(_xrA, 1 - Math.exp(-dt * 12));
  }
  // The base faces the player: its south edge (the plaza entrance) points at the head.
  xrState.yaw = Math.atan2(xrState.head.x - xrState.anchor.x, xrState.head.z - xrState.anchor.z);
  const confirm = xrEdge('rtrig', rb(0)) | xrEdge('ra', rb(4));
  if (confirm) {
    xrState.mode = 'play'; xrState.yaw += xrState.yawOffset; xrState.yawOffset = 0;
    AudioSys.sfx('select', null, { pitch: 1 });
    toast(xrState.hitPose ? '🪵 Maquete apoiada' : '☁️ Maquete flutuando', 1.4);
    try { localStorage.setItem('eltigre_xr_scale', String(xrState.scale)); } catch (e) { /* ignore */ }
  }
}
function xrBeforeUpdate(dt) {
  const frame = renderer.xr.getFrame(); if (!frame || !xrState.session) return;
  xrReadInputs(frame);
  if (xrState.mode === 'placing') xrPlacementStep(dt); else { xrEdge('rtrig', xrButtons(xrState.sources.right)(0)); xrEdge('ra', xrButtons(xrState.sources.right)(4)); }
  xrUpdateTransform();
  // pointer in game space + which side of the diorama the player stands on
  const pt = xrState.pointer;
  if (pt.on) { pt.origin.copy(pt.realOrigin); xrToGame(pt.origin); pt.dir.copy(pt.realDir).transformDirection(_xrMinv); }
  _xrA.copy(xrState.headFwd); _xrA.y = 0;
  let yaw;
  if (_xrA.lengthSq() > 0.04) { _xrA.transformDirection(_xrMinv); yaw = Math.atan2(-_xrA.x, -_xrA.z); }
  else { _xrB.copy(xrState.head); xrToGame(_xrB); yaw = Math.atan2(_xrB.x, _xrB.z); }
  xrState.viewYaw += angDiff(xrState.viewYaw, yaw) * Math.min(1, dt * 6);
  // Menus point-and-pick: focus what the ray touches, the trigger activates it.
  pt.menuHit = -1;
  if (xrMenu.mesh.visible && pt.on) {
    _ray.set(pt.origin, pt.dir); const hit = _ray.intersectObject(xrMenu.mesh, false)[0];
    if (hit && hit.uv) {
      const cx = hit.uv.x * xrMenu.px, cy = (1 - hit.uv.y) * xrMenu.used + xrMenuScroll;
      const r = xrMenuRects.find((q) => cx >= q.x && cx <= q.x + q.w && cy >= q.y && cy <= q.y + q.h);
      pt.menuDist = hit.distance; pt.menuHit = r ? r.idx : -2;
      if (r && r.idx >= 0 && Menu.active) {
        if (r.idx !== Menu.idx) Menu.focus(r.idx, true);
        const it = Menu.items[r.idx];
        if (xrEdge('mtrig', xrButtons(xrState.sources.right)(0))) {
          if (it?.dataset.range) setOption(it.dataset.range, (cx - r.x) / r.w);
          else Menu.activate();
          clearPressed(); gamepad.pressed = [];
        }
      }
    }
  }
  if (pt.menuHit === -1) xrEdge('mtrig', xrButtons(xrState.sources.right)(0));
}
// Orients an object living in real-world space (xrReal) so its +z faces a real-world point.
const _xrLook = new THREE.Matrix4();
function faceReal(obj, target) { _xrLook.lookAt(target, obj.position, _xrUp); obj.quaternion.setFromRotationMatrix(_xrLook); }
function placePanelFacing(mesh, pos, lean = 0) {
  mesh.position.copy(pos); _xrA.copy(xrState.head); _xrA.y = pos.y;
  faceReal(mesh, _xrA); mesh.rotateX(-lean);
}
function xrRender(dt) {
  if (!xrState.session) { renderer.render(scene, camera); return; }
  updateXrBase(); xrBase.visible = true;
  // Light the whole diorama evenly instead of following the hero.
  sun.position.set(-14, 28, 12); sun.target.position.set(0, 0, -1); sun.target.updateMatrixWorld();
  const placing = xrState.mode === 'placing';
  // Panels live in real-world meters around the base.
  const half = Math.hypot((W + 3.6) * xrState.scale, (D + 4.6) * xrState.scale);
  const topY = xrState.anchor.y + (6.5 - XR_BASE_Y) * xrState.scale;
  _xrB.copy(xrState.anchor).sub(xrState.head); _xrB.y = 0; if (_xrB.lengthSq() < 1e-4) _xrB.set(0, 0, -1); _xrB.normalize();
  // HUD floats above the far side of the diorama, tilted towards the player.
  const menuOpen = Menu.active || game.state === 'title';
  xrHud.mesh.visible = !placing && game.state !== 'title';
  if (xrHud.mesh.visible) {
    drawXrHud(dt);
    _xrC.copy(_xrB).multiplyScalar(half * 0.55).add(xrState.anchor); _xrC.y = topY + 0.08 + xrHud.mesh.scale.y / 2;
    if (_xrC.distanceTo(xrState.head) > 1.3) _xrC.sub(xrState.head).setLength(1.3).add(xrState.head);
    xrHud.target = (xrHud.target || _xrC.clone()); xrHud.target.lerp(_xrC, 1 - Math.exp(-dt * 4));
    placePanelFacing(xrHud.mesh, xrHud.target, 0.12);
  }
  // Menus appear in front of the player when they open.
  if (menuOpen && !placing) {
    if (!xrState.menuWasOpen) {
      _xrC.copy(xrState.headFwd); _xrC.y = 0; if (_xrC.lengthSq() < 1e-3) _xrC.set(0, 0, -1); _xrC.setLength(0.62).add(xrState.head); _xrC.y = xrState.head.y - 0.12;
      xrMenu.mesh.position.copy(_xrC); xrMenuDirty = true;
    }
    if (xrMenuDirty || xrMenu.key !== Menu.idx) { xrMenuDirty = false; xrMenu.key = Menu.idx; drawXrMenu(); }
    xrMenu.mesh.visible = true; placePanelFacing(xrMenu.mesh, xrMenu.mesh.position, 0.08);
  } else xrMenu.mesh.visible = false;
  xrState.menuWasOpen = menuOpen && !placing;
  xrPlaceHelp.mesh.visible = placing;
  if (placing) { drawXrPlaceHelp(); _xrC.copy(xrState.anchor); _xrC.y = topY + 0.12 + xrPlaceHelp.mesh.scale.y / 2; placePanelFacing(xrPlaceHelp.mesh, _xrC, 0.1); }
  // laser pointer (real space)
  const pt = xrState.pointer;
  xrLaser.visible = pt.on && (placing || menuOpen || !!pt.ground);
  if (xrLaser.visible) {
    let len = 0.35;
    if (placing && xrState.hitPose) len = pt.realOrigin.distanceTo(xrState.anchor);
    else if (pt.menuHit !== -1 && pt.menuDist) len = pt.menuDist * xrState.scale;
    else if (pt.ground) len = pt.ground * xrState.scale;
    xrLaser.position.copy(pt.realOrigin); faceReal(xrLaser, _xrA.copy(pt.realOrigin).add(pt.realDir));
    const { beam, dot } = xrLaser.userData; beam.scale.set(1, 1, len); dot.position.set(0, 0, len);
  }
  updateXrLabels(dt); updateXrFloaters(dt);
  // pass 1: the diorama, cut to its base; pass 2: panels, labels and pointer on top, uncut
  const bg = scene.background, fog = scene.fog; scene.background = null; scene.fog = null;
  renderer.clippingPlanes = xrClip; renderer.render(scene, camera); renderer.clippingPlanes = [];
  scene.background = bg; scene.fog = fog;
  const ac = renderer.autoClear; renderer.autoClear = false; renderer.render(xrOverlay, camera); renderer.autoClear = ac;
}

// ---------- session lifecycle ----------
async function xrStart() {
  if (xrState.session || !navigator.xr) return;
  AudioSys.init();
  const session = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['local-floor'], optionalFeatures: ['hit-test', 'plane-detection'] });
  renderer.xr.setReferenceSpaceType('local-floor');
  renderer.xr.setFramebufferScaleFactor(settings.quality === 0 ? 0.8 : 1);
  renderer.xr.setFoveation(settings.quality === 2 ? 0.5 : 1);
  await renderer.xr.setSession(session);
  xrState.session = session; xrState.refSpace = renderer.xr.getReferenceSpace();
  try { const vs = await session.requestReferenceSpace('viewer'); xrState.hitSource = await session.requestHitTestSource?.({ space: vs }) || null; } catch (e) { xrState.hitSource = null; }
  // Aim the hit test along the right controller when it shows up.
  const aimHit = async (src) => {
    if (src.handedness !== 'right' || !session.requestHitTestSource) return;
    try { const hs = await session.requestHitTestSource({ space: src.targetRaySpace }); if (xrState.hitSource) xrState.hitSource.cancel?.(); xrState.hitSource = hs; } catch (e) { /* keep the head-based one */ }
  };
  for (const s of session.inputSources) aimHit(s);
  session.addEventListener('inputsourceschange', (e) => { for (const s of e.added) aimHit(s); });
  session.addEventListener('visibilitychange', () => { if (session.visibilityState !== 'visible' && game.state === 'play') openPause(); });
  session.addEventListener('end', xrEnd);
  XR.on = true;
  xrState.savedFov = camera.fov; xrState.savedNear = camera.near; xrState.savedFar = camera.far;
  camera.near = 0.03; camera.far = 40; xrDolly.add(camera);
  renderer.setClearColor(0x000000, 0);
  if (sun.shadow.mapSize.x !== 1024) { sun.shadow.mapSize.set(1024, 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  xrState.glyphs = { ...GLYPHS.pad }; Object.assign(GLYPHS.pad, { attack: 'Gatilho', special: 'B', dash: 'Grip', cast: 'X', use: 'A', pause: 'Y', move: 'L', aim: 'R' });
  inputDevice = 'pad';
  const saved = +(localStorage.getItem('eltigre_xr_scale') || 0); if (saved) xrState.scale = clamp(saved, XR_SCALE.min, XR_SCALE.max);
  xrState.mode = 'placing'; xrState.prev = { rtrig: true, ra: true, mtrig: true };
  xrState.anchor.set(0, 0.85, -0.7);
  document.body.classList.add('xr-on');
  if (game.state === 'title') leaveTitle();
  updateXrButton();
}
function xrEnd() {
  const s = xrState.session; xrState.session = null; XR.on = false;
  if (xrState.hitSource) { try { xrState.hitSource.cancel?.(); } catch (e) { /* ignore */ } xrState.hitSource = null; }
  xrDolly.remove(camera); camera.position.set(0, 30, 21); camera.quaternion.identity(); camera.scale.set(1, 1, 1);
  camera.fov = xrState.savedFov; camera.near = xrState.savedNear; camera.far = xrState.savedFar; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setClearColor(0x000000, 1); renderer.clippingPlanes = []; xrBase.visible = false;
  for (const p of [xrHud, xrMenu, xrPlaceHelp]) p.mesh.visible = false;
  for (const [, l] of xrLabelSprites) l.sp.visible = false; for (const f of xrFloaters) { f.t = 1; f.sp.visible = false; }
  if (xrState.glyphs) Object.assign(GLYPHS.pad, xrState.glyphs);
  gamepad.connected = false; gamepad.buttons = []; gamepad.pressed = []; gamepad.moveX = gamepad.moveY = gamepad.aimX = gamepad.aimY = 0;
  controllerStatus = 'Nenhum controle conectado.';
  applyQuality(); document.body.classList.remove('xr-on');
  if (game.state === 'play') openPause();
  updateXrButton();
  if (s && s.visibilityState !== 'hidden') { /* back to the 2D page */ }
}
window.elTigreXR = { start: () => xrStart(), end: () => xrState.session?.end(), state: xrState, panels: { hud: xrHud, menu: xrMenu, place: xrPlaceHelp }, labels: xrLabelSprites };

// ---------- entry button (only where immersive-ar exists, e.g. the Quest Browser) ----------
const xrBtn = document.createElement('button');
xrBtn.id = 'xrBtn'; xrBtn.className = 'hidden'; xrBtn.type = 'button';
xrBtn.innerHTML = '🥽 <span>Realidade mista</span>';
document.body.appendChild(xrBtn);
function updateXrButton() { xrBtn.classList.toggle('hidden', !XR.supported || XR.on); }
async function xrTryStart() {
  try { await xrStart(); }
  catch (e) { console.warn('XR', e); toast('🥽 Não deu para abrir a realidade mista: ' + (e && e.message ? e.message : e), 4); }
}
xrBtn.addEventListener('click', (e) => { e.stopPropagation(); xrTryStart(); });
xrBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
// Phones and tablets also report immersive-ar (ARCore), but the diorama needs headset controllers and the button just
// covers the touch controls, so only headset browsers (Quest/Oculus Browser, Pico, Wolvic...) get the entry button.
const XR_HEADSET_UA = /OculusBrowser|Quest|Pico|Wolvic|VR\b/i.test(navigator.userAgent);
const XR_PHONE_UA = !XR_HEADSET_UA && (IS_ANDROID_APP || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent));
if (navigator.xr && navigator.xr.isSessionSupported && !XR_PHONE_UA) {
  navigator.xr.isSessionSupported('immersive-ar').then((ok) => {
    XR.supported = !!ok; updateXrButton();
    // Installed Quest app (or ?xr in the URL): go straight into the headset view; browsers that want a tap keep the button.
    if (ok && /[?&]xr\b/.test(location.search)) xrStart().catch(() => { xrBtn.classList.add('big'); toast('🥽 Toque no botão para entrar na realidade mista', 5); });
  }).catch(() => {});
}
