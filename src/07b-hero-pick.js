// ================= character select: the hero on a turntable, striking a pose, with the looks to pick =================
// Using a hero pedestal in the yard opens this popup instead of swapping at once. The hero stands on a lit
// turntable (a small renderer of its own, inside the popup), jumps in with a spin and lands in their power's
// signature pose, then idles, breathing and looking around; drag (or the right stick) turns them. The looks
// (normal + skins) are picked beside it, and the confirm button chooses the hero (buying the look if needed).
const heroPick = { open: false, hero: '', skin: null, kind: '', kit: null, rig: null, weapon: null, pose: null, t: 0, emoteT: 99, lite: false, landed: true, yaw: 0.32, drag: null, lastDragT: -9, idleT: 0 };
const HERO_PICK_REST_YAW = 0.32;
const HERO_PICK_EMOTE = 2.4;
const HERO_PICK_TOP = 0.16; // the turntable's top, where the hero stands

// ---------- the turntable scene (built once, kept for the session) ----------
const heroPickShadowTex = canvasTexture(64, 64, (ctx) => {
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(0,0,0,0.7)'); g.addColorStop(0.55, 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
});
function heroPickKit() {
  if (heroPick.kit !== null) return heroPick.kit;
  try {
    const canvas = document.createElement('canvas'); canvas.className = 'hp-canvas';
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.08; r.outputColorSpace = THREE.SRGBColorSpace; r.setClearColor(0x000000, 0);
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
    const key = new THREE.DirectionalLight('#ffffff', 2.3); key.position.set(2.6, 4.2, 4.5);
    const rimL = new THREE.DirectionalLight('#ffd166', 2.8); rimL.position.set(-3.4, 2.6, -3);
    const rimR = new THREE.DirectionalLight('#ffffff', 1.7); rimR.position.set(3.2, 2.2, -3.4);
    scene.add(new THREE.HemisphereLight('#fff4e0', '#3a2a40', 1.25), key, rimL, rimR);
    const basic = (o) => new THREE.MeshBasicMaterial(Object.assign({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }, o));
    // Turntable: dark base, lit top, glowing rim and a glow on the floor; a halo behind the hero.
    const table = new THREE.Group(); scene.add(table);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.46, 0.3, 48), new THREE.MeshStandardMaterial({ color: '#2b2135', roughness: 0.55, metalness: 0.25 })); base.position.y = 0.01; table.add(base);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.02, 48), new THREE.MeshStandardMaterial({ color: '#3b2d4a', roughness: 0.4, metalness: 0.3 })); top.position.y = HERO_PICK_TOP; table.add(top);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.31, 0.035, 8, 64), basic({ color: '#ffd166', opacity: 1 })); rim.rotation.x = Math.PI / 2; rim.position.y = HERO_PICK_TOP + 0.01; table.add(rim);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), basic({ map: introGlowTex, color: '#ffd166', opacity: 0.55 })); glow.scale.set(3.3, 1, 3.3); glow.position.y = HERO_PICK_TOP + 0.015; table.add(glow);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: heroPickShadowTex, transparent: true, depthWrite: false })); shadow.scale.set(1.5, 1, 1.5); shadow.position.y = HERO_PICK_TOP + 0.02; table.add(shadow);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), basic({ map: introGlowTex, color: '#ffd166', opacity: 0.45 })); halo.scale.set(4.2, 5.2, 1); halo.position.set(0, 1.35, -1.2); scene.add(halo);
    // Landing flash ring and confetti, reused for every pose.
    const flash = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 8, 64), basic({ color: '#ffffff', opacity: 0 })); flash.rotation.x = Math.PI / 2; flash.position.y = HERO_PICK_TOP + 0.03; scene.add(flash);
    const confMats = [0, 1, 2, 3].map(() => new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }));
    const confGeo = new THREE.PlaneGeometry(0.07, 0.12);
    const confetti = Array.from({ length: 44 }, (_, i) => { const m = new THREE.Mesh(confGeo, confMats[i % 4]); m.visible = false; m.userData.v = new THREE.Vector3(); m.userData.life = 0; scene.add(m); return m; });
    const stand = new THREE.Group(); scene.add(stand);
    // Drag to turn the hero (mouse or finger).
    canvas.addEventListener('pointerdown', (ev) => { heroPick.drag = { x: ev.clientX, yaw: heroPick.yaw, id: ev.pointerId, lastX: ev.clientX, v: 0 }; canvas.setPointerCapture?.(ev.pointerId); canvas.classList.add('drag'); ev.preventDefault(); ev.stopPropagation(); });
    canvas.addEventListener('pointermove', (ev) => { const d = heroPick.drag; if (!d || d.id !== ev.pointerId) return; heroPick.yaw = d.yaw + (ev.clientX - d.x) * 0.012; d.v = (ev.clientX - d.lastX) * 0.012; d.lastX = ev.clientX; heroPick.lastDragT = heroPick.t; });
    const release = (ev) => { const d = heroPick.drag; if (!d || d.id !== ev.pointerId) return; heroPick.spinV = d.v * 30; heroPick.drag = null; heroPick.lastDragT = heroPick.t; canvas.classList.remove('drag'); };
    canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release);
    heroPick.kit = { canvas, r, scene, cam, stand, rimL, rimR, rim, glow, halo, flash, confetti, confMats, w: 0, h: 0, pr: 0 };
  } catch (err) {
    console.warn('hero preview', err);
    heroPick.kit = false;
  }
  return heroPick.kit;
}
function heroPickColors(info) {
  const K = heroPick.kit; if (!K) return;
  K.rimL.color.set(info.c1); K.rimR.color.set(info.c3);
  K.rim.material.color.set(info.c1); K.glow.material.color.set(info.c1); K.halo.material.color.set(info.c1); K.flash.material.color.set(info.c3);
  [info.c1, info.c2, info.c3, '#ffffff'].forEach((c, i) => K.confMats[i].color.set(c));
}

// ---------- the hero on the turntable ----------
const heroPickJoints = (rig) => [rig.arms[0], rig.arms[1], rig.legs[0], rig.legs[1], rig.head, rig.body];
// Snapshot of the power's signature pose (the cut-in portrait pose plus a wide stance), blended in over the idle.
function heroPickCapturePose(rig, hero, kind) {
  resetRigPose(rig); portraitPose(rig, hero, kind);
  for (const leg of rig.legs) leg.rotation.z = (Math.sign(leg.position.x) || 1) * 0.13;
  const snap = heroPickJoints(rig).map((j) => j.rotation.clone());
  rig.tigerMask.visible = false; resetRigPose(rig);
  return snap;
}
function heroPickBuildRig() {
  const H = heroPick, K = H.kit; if (!K) return;
  if (H.rig) {
    K.stand.remove(H.rig.root);
    H.rig.root.traverse((o) => { if (o.isMesh && o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });
  }
  const skinId = H.skin ? H.skin.id : 'base', rig = buildKid(heroLook(H.hero, skinId));
  const weapon = HERO_WEAPON_AFFINITY[H.hero];
  H.weapon = weapon && weapon !== 'bola' ? equipWeapon(rig, weapon) : null;
  H.pose = heroPickCapturePose(rig, H.hero, H.kind);
  rig.root.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  K.stand.add(rig.root); H.rig = rig;
}
function heroPickEmote(lite = false) {
  const H = heroPick;
  H.emoteT = 0; H.lite = lite; H.landed = false; H.idleT = 0;
  if (!lite) AudioSys.sfx('hop');
}
function heroPickBurst() {
  const K = heroPick.kit; if (!K) return;
  K.flash.userData.t = 0;
  for (const m of K.confetti) {
    const a = Math.random() * TAU, s = rand(1.6, 3.4);
    m.position.set(rand(-0.3, 0.3), rand(1.2, 1.9), rand(-0.3, 0.3));
    m.userData.v.set(Math.sin(a) * s, rand(2.5, 5), Math.cos(a) * s * 0.6);
    m.userData.spin = new THREE.Vector3(rand(-9, 9), rand(-9, 9), rand(-9, 9));
    m.userData.life = rand(1.1, 1.8); m.visible = true;
  }
}
// Idle: breathing, weight shift, relaxed arms, a look around. The emote adds a hop with a spin and the pose.
function heroPickAnimate(dt) {
  const H = heroPick, rig = H.rig; if (!rig) return;
  const t = H.t, base = heroScale(H.hero);
  resetRigPose(rig);
  const breathe = Math.sin(t * 2.3), sway = Math.sin(t * 0.85);
  rig.body.rotation.z = sway * 0.035; rig.body.position.y = breathe * 0.012; rig.body.scale.y = 1 + breathe * 0.014;
  for (const a of rig.arms) { const s = Math.sign(a.position.x) || 1; a.rotation.set(Math.sin(t * 2.3 + s) * 0.05, 0, s * (0.14 + breathe * 0.025)); }
  for (const l of rig.legs) l.rotation.z = (Math.sign(l.position.x) || 1) * 0.05;
  rig.head.rotation.set(Math.sin(t * 0.7) * 0.05 - 0.04, Math.sin(t * 0.45) * 0.38, Math.sin(t * 0.6) * 0.04);
  let w = 0, hop = 0, spin = 0, squash = 0;
  H.emoteT += dt;
  const e = H.emoteT;
  if (e < HERO_PICK_EMOTE) {
    if (H.lite) w = easeBack(win(e, 0.05, 0.4)) * (1 - easeInOut(win(e, 1.7, 2.3)));
    else {
      squash = 0.12 * easeOut(win(e, 0, 0.18)) * (1 - win(e, 0.18, 0.24));
      const u = win(e, 0.2, 0.62);
      if (e >= 0.2 && e < 0.62) { hop = Math.sin(u * Math.PI) * 0.62; spin = easeInOut(u) * TAU; squash = -0.07 * (1 - u); }
      if (e >= 0.62) squash = 0.11 * (1 - win(e, 0.62, 0.8));
      w = easeBack(win(e, 0.56, 0.84)) * (1 - easeInOut(win(e, 1.85, 2.4)));
      // Arms thrown up during the jump.
      const up = Math.sin(u * Math.PI) * (e < 0.62 ? 1 : 0);
      if (up > 0) for (const a of rig.arms) { const s = Math.sign(a.position.x) || 1; a.rotation.set(-2.4 * up, 0, s * 0.5 * up); }
      if (!H.landed && e >= 0.62) { H.landed = true; heroPickBurst(); AudioSys.sfx('cutin'); }
    }
  } else if ((H.idleT += dt) > 9) heroPickEmote(true);
  // Blend the whole body towards the signature pose.
  if (w > 0) heroPickJoints(rig).forEach((j, i) => { const s = H.pose[i]; j.rotation.set(lerp(j.rotation.x, s.x, w), lerp(j.rotation.y, s.y, w), lerp(j.rotation.z, s.z, w)); });
  rig.head.rotation.y += Math.sin(t * 3) * 0.03 * w;
  rig.tigerMask.visible = H.kind === 'tiger' && w > 0.55;
  if (H.weapon) weaponVisible(H.weapon, !(H.kind === 'bsod' && w > 0.4));
  rig.root.position.set(0, HERO_PICK_TOP + hop, 0);
  rig.root.scale.set(base * (1 + squash * 0.6), base * (1 - squash), base * (1 + squash * 0.6));
  rig.root.rotation.y = H.yaw + spin;
}
function updateHeroPick(dt) {
  const H = heroPick, K = H.kit;
  if (!H.open) return;
  // Closed by anything else (a pause key, another menu replacing it): drop the preview.
  if (!K || !K.canvas.isConnected) { heroPickClosed(); return; }
  H.t += dt;
  const w = K.canvas.clientWidth, h = K.canvas.clientHeight; if (!w || !h) return;
  const pr = Math.min(devicePixelRatio || 1, (QUALITY_PRESETS[settings.quality] || QUALITY_PRESETS[2]).pixelRatio);
  if (w !== K.w || h !== K.h || pr !== K.pr) {
    Object.assign(K, { w, h, pr }); K.r.setPixelRatio(pr); K.r.setSize(w, h, false);
    // Keep the whole turntable in frame, even in a tall narrow box.
    const aspect = w / h, vis = Math.max(2.75, 3.15 / aspect), dist = vis / (2 * Math.tan(THREE.MathUtils.degToRad(13)));
    K.cam.aspect = aspect; K.cam.position.set(0, 1.42, dist); K.cam.lookAt(0, 1.05, 0); K.cam.updateProjectionMatrix();
  }
  // Turning: drag, the right stick, a little inertia, then back to the three-quarter view.
  if (Math.abs(gamepad.aimX) > 0.2) { H.yaw += gamepad.aimX * dt * 3.2; H.lastDragT = H.t; }
  if (!H.drag) {
    if (Math.abs(H.spinV || 0) > 0.01) { H.yaw += H.spinV * dt; H.spinV *= Math.exp(-dt * 3.5); H.lastDragT = H.t; }
    if (H.t - H.lastDragT > 3) { H.yaw = HERO_PICK_REST_YAW + angDiff(HERO_PICK_REST_YAW, H.yaw); H.yaw = damp(H.yaw, HERO_PICK_REST_YAW, 2.2, dt); }
  }
  heroPickAnimate(dt);
  // Effects: the rim pulses, the landing ring grows and the confetti falls.
  K.rim.material.opacity = 0.75 + Math.sin(H.t * 3) * 0.25;
  K.glow.material.opacity = 0.45 + Math.sin(H.t * 3) * 0.1;
  const f = K.flash, ft = f.userData.t ?? 9;
  if (ft < 0.55) { f.userData.t = ft + dt; const k = ft / 0.55; f.scale.setScalar(0.6 + k * 1.9); f.material.opacity = 1 - k; } else f.material.opacity = 0;
  for (const m of K.confetti) {
    if (!m.visible) continue;
    const d = m.userData; d.life -= dt; if (d.life <= 0) { m.visible = false; continue; }
    d.v.y -= 7 * dt; d.v.multiplyScalar(Math.exp(-dt * 1.6));
    m.position.addScaledVector(d.v, dt); m.rotation.x += d.spin.x * dt; m.rotation.y += d.spin.y * dt; m.rotation.z += d.spin.z * dt;
  }
  K.r.render(K.scene, K.cam);
}

// ---------- the popup ----------
function heroPickLooks(id) { return [null, ...(HERO_SKINS[id] || [])]; }
function heroPickChip(id, skin, weapon) {
  const sid = skin ? skin.id : 'base', owned = !skin || meta.unlockedSkins?.[skin.id];
  const wearing = (meta.equippedSkins?.[id] || 'base') === sid;
  const url = XR.on ? '' : heroPortrait(id, sid, weapon);
  const pic = url ? `<img src="${url}" alt="">` : `<span class="em">${skin ? skin.icon : HERO_POWER_ICON[id]}</span>`;
  const status = !owned ? `<span class="price ${canAffordSkin(meta, skin) ? '' : 'poor'}">🔒 ${skinPriceText(skin)}</span>` : wearing ? '<span class="pill">VESTIDA</span>' : '<span class="own">Sua</span>';
  return `<div class="hp-skin${owned ? '' : ' locked'}" data-nav="skin" data-skin="${sid}"><div class="sw">${pic}</div><b>${skin ? skin.name : 'Normal'}</b>${status}</div>`;
}
function heroPickHtml(id) {
  const hero = HEROES[id], weapon = HERO_WEAPON_AFFINITY[id], w = WEAPONS[weapon];
  const looks = heroPickLooks(id), noSkins = looks.length === 1;
  return `<div class="hp${XR.on ? ' xr' : ''}" id="heroPick">
    ${XR.on ? '' : `<div class="hp-stage"><div class="hp-bgname" style="--len:${Math.max(7, hero.name.length)}">${hero.name}</div><div class="hp-canvas-slot"></div><div class="hp-rot">⟲ arraste para girar</div></div>`}
    <div class="hp-info"><div class="hp-body">
      <div class="hp-top"><span class="hp-kicker">Escolha de personagem</span><span class="hp-bank">🔮 ${meta.canicas} · 🐯 ${meta.tigritos || 0}</span></div>
      <h1 class="hp-name">${hero.name}${meta.hero === id ? ' <span class="pill">EM CAMPO</span>' : ''}</h1>
      <div class="hp-power"><span class="ic">${HERO_POWER_ICON[id]}</span><div><b class="hp-ptitle"></b><p class="hp-pdesc"></p></div></div>
      <div class="hp-aff">Afinidade: ${w.icon} ${w.name} · +${Math.round(WEAPON_AFFINITY_BONUS * 100)}% de dano nos ataques básicos</div>
      <h3 class="hp-sub">Visual <small class="hp-shop">🐯 Tigritos: ${BR_WIN_TIGRITOS} por vitória no Battle Royale</small></h3>
      <div class="hp-skins">${looks.map((s) => heroPickChip(id, s, weapon)).join('')}${noSkins ? '<div class="hp-soon">Novas fantasias em breve</div>' : ''}</div>
      </div><div class="hp-foot">
      <div class="btns h"><button class="btn" data-nav="confirm"></button><button class="btn alt" data-nav="back">Voltar</button></div>
      ${navHelp(true)}
    </div></div>
  </div>`;
}
// Labels that depend on the look being previewed.
function heroPickRefresh() {
  const H = heroPick, root = $('heroPick'); if (!root) return;
  const id = H.hero, skin = H.skin, info = POWER_INFO[H.kind] || POWER_INFO.tiger, name = HEROES[id].name;
  const sid = skin ? skin.id : 'base';
  for (const el of root.querySelectorAll('.hp-skin')) el.classList.toggle('sel', el.dataset.skin === sid);
  root.querySelector('.hp-ptitle').textContent = info.title;
  root.querySelector('.hp-pdesc').textContent = skin ? (skin.power ? `Com esta fantasia: ${skin.power}.` : `Só muda o visual. ${HEROES[id].desc}`) : HEROES[id].desc;
  root.style.setProperty('--c1', info.c1); root.style.setProperty('--c2', info.c2); root.style.setProperty('--c3', info.c3);
  const action = heroPickAction(meta, id, skin), btn = root.querySelector('[data-nav="confirm"]');
  const sameHero = meta.hero === id;
  btn.innerHTML = action === 'same' ? '✔ Pronto'
    : action === 'buy' ? `🔓 Desbloquear<span class="hp-long"> e vestir</span> · ${skinPriceText(skin)}`
    : action === 'poor' ? `🔒 Faltam ${skinMissingText(meta, skin)}`
    : sameHero ? (skin ? `👕 Vestir ${skin.name}` : '👕 Voltar à roupa normal') : `✔ Escolher ${name}`;
  btn.classList.toggle('locked', action === 'poor');
}
function openHeroPick(id) {
  const H = heroPick;
  const worn = meta.equippedSkins?.[id], skin = worn && worn !== 'base' && meta.unlockedSkins?.[worn] ? HERO_SKIN_BY_ID[worn] : null;
  Object.assign(H, { open: true, hero: id, skin, kind: heroPowerKind(id, skin ? skin.id : 'base'), t: 0, yaw: HERO_PICK_REST_YAW, drag: null, spinV: 0, lastDragT: -9 });
  game.pausedFrom = 'hub'; game.state = 'pause'; player.autoMove = null;
  const looks = heroPickLooks(id);
  Menu.open(heroPickHtml(id), {
    actions: { skin: (it) => selectHeroPickLook(it.dataset.skin), confirm: confirmHeroPick, back: closeHeroPick },
    onBack: closeHeroPick, horizontal: true, focus: looks.length, lock: 0.25,
  });
  const K = XR.on ? null : heroPickKit();
  if (K) {
    document.querySelector('#heroPick .hp-canvas-slot')?.replaceWith(K.canvas);
    K.w = 0; heroPickColors(POWER_INFO[H.kind] || POWER_INFO.tiger); heroPickBuildRig(); heroPickEmote();
  } else { H.open = false; document.querySelector('#heroPick .hp-stage')?.classList.add('noview'); }
  heroPickRefresh();
}
function selectHeroPickLook(sid) {
  const H = heroPick, skin = sid === 'base' ? null : HERO_SKIN_BY_ID[sid];
  if ((skin?.id || 'base') === (H.skin?.id || 'base')) { heroPickEmote(); return; }
  H.skin = skin; H.kind = heroPowerKind(H.hero, sid);
  if (H.kit) { heroPickColors(POWER_INFO[H.kind] || POWER_INFO.tiger); heroPickBuildRig(); heroPickEmote(); }
  heroPickRefresh();
}
function confirmHeroPick() {
  const H = heroPick, id = H.hero, skin = H.skin, wasHero = meta.hero === id;
  const action = applyHeroPick(meta, id, skin);
  if (action === 'poor') {
    AudioSys.sfx('deny');
    const btn = document.querySelector('#heroPick [data-nav="confirm"]'); btn?.classList.remove('nope'); void btn?.offsetWidth; btn?.classList.add('nope');
    return;
  }
  closeHeroPick();
  const name = HEROES[id].name;
  if (action === 'same') { toast(`${HERO_POWER_ICON[id]} ${name} já está em campo.`, 1.6); return; }
  saveMeta();
  buildHeroStatue(id);
  const msg = action === 'buy' ? `${skin.icon} ${skin.name} desbloqueada! ${wasHero ? `${name} já está vestindo.` : `${name} entrou em campo.`}`
    : wasHero ? (skin ? `${skin.icon} ${name} vestiu ${skin.name}!` : `👕 ${name} voltou à roupa normal.`)
    : `${HERO_POWER_ICON[id]} ${name} entrou em campo!`;
  swapHubLoadout(msg, action === 'buy' ? 'boon' : 'pickup');
}
function closeHeroPick() { heroPickClosed(); closePause(); }
function heroPickClosed() {
  const H = heroPick; H.open = false; H.drag = null;
  for (const m of H.kit?.confetti || []) m.visible = false;
}
// Debug handle (?debug): this module loads after the hub, so it adds itself.
if (window.__elTigreAdventures) Object.assign(window.__elTigreAdventures, { heroPick, openHeroPick, confirmHeroPick });
