// ================= character emotes =================
// Every hero has one signature emote (B on the keyboard, D-pad down on a controller, 😄 on touch, left stick
// click on the Quest). The hero stops and plays a short scripted scene with props, sounds and particles; moving,
// attacking, dodging or taking damage cuts it short. Remote heroes replay the same script from the state they
// send (`em` = hero, `et` = time into it), so a co-op party or a battle royale lobby sees everyone's emotes.
// Scripts follow the power-intro conventions: pose(rig, k, t, E, who) after a reset, tick(E, who, k, dt) for
// props and effects, start/end for set-up and clean-up. `E` is the emote state hung on the hero (or avatar).
const EMOTE_UI = {
  jorgito: ['🐯', 'Virar tigre'], crazyleleo: ['🐝', 'Voo de abelhinha'], japa: ['💞', 'Abraço da ruivinha'], matheusinho: ['💨', 'Vape'],
  vitao: ['🍺', 'Kaiser até cair'], bruno: ['🪘', 'Samba de pandeiro'], thiagao: ['🎸', 'Solo de guitarra elétrica'], ber: ['🎣', 'Pescaria'],
  luigi: ['🎧', 'Mesa de DJ'], shadowpedro: ['🏴', 'Flag de IT'], matheus: ['✨', 'Lustrar a careca'],
};

// ---------- helpers ----------
function emoteMat(E, o) { const m = new THREE.MeshBasicMaterial(Object.assign({ transparent: true, depthWrite: false, side: THREE.DoubleSide }, o)); E.mats.push(m); return m; }
function emoteSprite(E, map, color, size, blending = THREE.NormalBlending) {
  const m = new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, blending }); E.mats.push(m);
  const s = new THREE.Sprite(m); s.scale.set(size, size, 1); return s;
}
function emoteAdd(E, obj, parent = scene) { parent.add(obj); E.objs.push(obj); return obj; }
// A floating glyph (note, heart, binary digit) that drifts up and fades; ticked by tickNotes (shared with the intros).
function emoteNote(E, ch, x, y, z, color, size = 0.5) {
  const s = emoteAdd(E, emoteSprite(E, introCharTex(ch), color, size));
  s.position.set(x, y, z); s.userData.v = { x: rand(-0.5, 0.5), y: rand(1.2, 2), z: rand(-0.3, 0.3), life: 1, t: 0 };
  (E.notes ||= []).push(s);
}
function emoteFwd(who) { return { x: Math.sin(who.face), z: Math.cos(who.face), sx: Math.cos(who.face), sz: -Math.sin(who.face) }; }
// Baked rigs (buildKid, buildTiger) own their merged geometries; cached materials stay.
function emoteDispose(root) {
  root.traverse((o) => { if (o.userData.baked && o.geometry) o.geometry.dispose(); });
  disposeOwn(root);
}
function emoteSfx(who, name, opts) { AudioSys.sfx(name, who.pos.x, opts); }
const emoteHandsOnHips = (rig) => { rig.arms[0].rotation.set(0.25, 0, -0.95); rig.arms[1].rotation.set(0.25, 0, 0.95); };

// ---------- props built only for emotes (kept out of 03-models-fx.js) ----------
function buildTiger() {
  const col = '#e88324', dark = '#3b2a1a', light = '#fff8e7';
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  part('box', col, 0.7, 0.58, 1.35, 0, 0.95, 0, body);
  part('box', light, 0.5, 0.26, 0.95, 0, 0.74, 0.08, body);
  for (const z of [-0.5, -0.24, 0.02, 0.28]) part('box', dark, 0.74, 0.46, 0.07, 0, 1.05, z, body);
  const head = new THREE.Group(); head.position.set(0, 1.25, 0.78); body.add(head);
  part('box', col, 0.58, 0.52, 0.5, 0, 0, 0, head);
  part('box', light, 0.34, 0.22, 0.28, 0, -0.1, 0.3, head);
  part('box', '#222', 0.14, 0.09, 0.06, 0, -0.02, 0.45, head);
  for (const z of [-0.12, 0.06]) part('box', dark, 0.52, 0.06, 0.05, 0, 0.23, z, head);
  for (const s of [-1, 1]) {
    const ear = part('box', col, 0.16, 0.2, 0.08, s * 0.22, 0.3, -0.08, head); ear.rotation.z = s * 0.3;
    part('box', dark, 0.1, 0.12, 0.04, s * 0.22, 0.3, -0.03, head).rotation.z = s * 0.3;
    part('sph', '#ffd166', 0.07, 0.07, 0.04, s * 0.15, 0.08, 0.25, head);
    part('sph', '#111', 0.035, 0.05, 0.03, s * 0.15, 0.08, 0.28, head);
    const cheek = part('box', dark, 0.05, 0.22, 0.04, s * 0.26, 0.02, 0.2, head); cheek.rotation.z = s * 0.5;
    const fang = part('cone', light, 0.035, 0.12, 0.035, s * 0.1, -0.24, 0.36, head); fang.rotation.x = Math.PI;
  }
  const jaw = new THREE.Group(); jaw.position.set(0, -0.22, 0.14); head.add(jaw);
  part('box', light, 0.3, 0.09, 0.3, 0, -0.03, 0.15, jaw);
  part('box', '#c0392b', 0.22, 0.04, 0.24, 0, 0.02, 0.14, jaw);
  const legs = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const piv = new THREE.Group(); piv.position.set(sx * 0.24, 0.72, sz * 0.48); body.add(piv);
    part('cyl', col, 0.11, 0.6, 0.11, 0, -0.3, 0, piv);
    part('box', dark, 0.24, 0.06, 0.24, 0, -0.3, 0, piv);
    part('box', light, 0.2, 0.1, 0.24, 0, -0.62, 0.04, piv);
    legs.push(piv);
  }
  const tail = new THREE.Group(); tail.position.set(0, 1.12, -0.68); tail.rotation.x = -1.1; body.add(tail);
  part('cyl', col, 0.05, 0.8, 0.05, 0, 0.4, 0, tail);
  part('box', dark, 0.11, 0.08, 0.11, 0, 0.55, 0, tail);
  part('sph', dark, 0.08, 0.1, 0.08, 0, 0.82, 0, tail);
  bakeRig(root);
  return { root, body, head, jaw, legs, tail };
}
function buildGuitar() {
  const g = new THREE.Group();
  part('sph', '#bd7d3c', 0.34, 0.48, 0.15, 0, 0, 0, g);
  part('sph', '#e0aa66', 0.21, 0.3, 0.16, 0, 0.14, 0.02, g);
  part('cyl', '#1b1b1b', 0.09, 0.09, 0.03, 0, -0.04, 0.1, g).rotation.x = Math.PI / 2;
  const neck = part('box', '#754c29', 0.12, 0.82, 0.1, 0, 0.62, 0, g); neck.rotation.z = -0.25;
  for (let i = 0; i < 4; i++) { const s = part('box', '#dee2e6', 0.008, 1.0, 0.004, -0.03 + i * 0.02, 0.45, 0.09, g); s.rotation.z = -0.25; s.castShadow = false; }
  part('cyl', '#5a3a22', 0.13, 0.1, 0.13, -0.1, 1.04, 0, g);
  return g;
}
// Thiagão's electric guitar: a cherry double-cutaway solid body with a cream pickguard, three pickups, a chrome
// bridge, a maple neck with a dark fretboard and a pointy headstock with six in-line tuners. Everything on the
// string line (pickups, bridge, strings, head) sits in the tilted `neck` group so it stays aligned.
function buildElectricGuitar() {
  const g = new THREE.Group();
  const red = '#d62839', dark = '#1b1b1b', cream = '#f5f0e1', maple = '#e9c893', rose = '#3d2a1e';
  const chrome = M('#d9dee3', { metalness: 0.8, roughness: 0.3 });
  const flat = (m) => { m.castShadow = false; return m; };
  // solid body: lower bout, upper bout and two horns (the bass-side horn is longer, like a Strat)
  part('sph', red, 0.4, 0.4, 0.1, 0, -0.14, 0, g);
  part('sph', red, 0.33, 0.32, 0.1, 0, 0.12, 0, g);
  part('sph', red, 0.11, 0.27, 0.09, -0.2, 0.32, 0, g).rotation.z = 0.22;
  part('sph', red, 0.1, 0.21, 0.09, 0.2, 0.29, 0, g).rotation.z = -0.28;
  flat(part('sph', cream, 0.24, 0.38, 0.014, 0.04, -0.02, 0.1, g));
  // knobs and a pickup switch on the lower bout
  for (const [x, y] of [[0.2, -0.1], [0.2, -0.22], [0.14, -0.33]]) flat(part('cyl', dark, 0.035, 0.03, 0.035, x, y, 0.11, g)).rotation.x = Math.PI / 2;
  flat(part('box', cream, 0.012, 0.08, 0.03, 0.23, 0.03, 0.11, g)).rotation.z = 0.3;
  const neck = new THREE.Group(); neck.position.set(0, 0.05, 0); neck.rotation.z = -0.25; g.add(neck);
  part('box', maple, 0.11, 0.86, 0.06, 0, 0.68, -0.01, neck);
  flat(part('box', rose, 0.11, 0.86, 0.02, 0, 0.68, 0.03, neck));
  for (let i = 0; i < 6; i++) flat(part('cyl', cream, 0.016, 0.01, 0.016, 0, 0.36 + i * 0.13, 0.042, neck)).rotation.x = Math.PI / 2;
  // pickups + chrome bridge on the body, under the strings
  for (const y of [0.1, -0.04, -0.18]) flat(part('box', dark, 0.18, 0.045, 0.03, 0, y, 0.12, neck));
  flat(part('box', chrome, 0.2, 0.05, 0.035, 0, -0.29, 0.125, neck));
  for (let i = 0; i < 6; i++) flat(part('box', '#e9ecef', 0.006, 1.38, 0.004, -0.035 + i * 0.014, 0.4, 0.14, neck));
  // pointy headstock with six in-line tuners
  const head = new THREE.Group(); head.position.set(0, 1.11, 0); head.rotation.z = 0.12; neck.add(head);
  part('box', red, 0.13, 0.26, 0.04, -0.02, 0.12, -0.01, head);
  part('box', red, 0.1, 0.15, 0.04, -0.07, 0.25, -0.01, head).rotation.z = 0.55;
  for (let i = 0; i < 6; i++) flat(part('cyl', chrome, 0.018, 0.05, 0.018, -0.095, 0.03 + i * 0.037, 0, head)).rotation.z = Math.PI / 2;
  // jack on the lower edge: the amp cable plugs in here (world position read every frame)
  const jack = new THREE.Group(); jack.position.set(0.3, -0.3, 0.02); g.add(jack); g.userData.jack = jack;
  flat(part('cyl', chrome, 0.03, 0.05, 0.03, 0, 0, 0, jack)).rotation.z = Math.PI / 2;
  return g;
}
// A small practice amp (black box, cream grille, chrome handle, a row of knobs and a red power light) that
// thumps with every power chord.
function buildAmp() {
  const g = new THREE.Group();
  part('box', '#1f2124', 0.72, 0.62, 0.42, 0, 0.31, 0, g);
  const grille = part('box', '#c9bf9e', 0.6, 0.4, 0.03, 0, 0.26, 0.21, g); grille.castShadow = false;
  for (let i = 0; i < 5; i++) part('box', '#3a3f46', 0.6, 0.012, 0.012, 0, 0.1 + i * 0.08, 0.225, g).castShadow = false;
  part('box', '#2b2f35', 0.68, 0.1, 0.03, 0, 0.55, 0.21, g).castShadow = false;
  for (let i = 0; i < 5; i++) { const k = part('cyl', '#e9ecef', 0.022, 0.025, 0.022, -0.26 + i * 0.1, 0.55, 0.235, g); k.rotation.x = Math.PI / 2; k.castShadow = false; }
  const led = part('sph', M('#ff3b30', { emissive: '#ff3b30', emissiveIntensity: 1.5 }), 0.025, 0.025, 0.025, 0.3, 0.55, 0.235, g); led.castShadow = false;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 6, 12, Math.PI), M('#2b2f35')); handle.position.set(0, 0.63, 0); handle.castShadow = true; g.add(handle);
  const jack = new THREE.Group(); jack.position.set(0.3, 0.42, 0.22); g.add(jack); g.userData.jack = jack;
  return g;
}
function buildPandeiro() {
  const g = new THREE.Group();
  const skin = part('cyl', '#f1e4c8', 0.235, 0.03, 0.235, 0, 0, 0, g); skin.rotation.x = Math.PI / 2;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 8, 24), M('#8b5e3c')); rim.castShadow = true; g.add(rim);
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6 + 0.3;
    for (const z of [-0.035, 0.035]) { const j = part('cyl', M('#d4af37', { metalness: 0.7, roughness: 0.3 }), 0.045, 0.012, 0.045, Math.cos(a) * 0.24, Math.sin(a) * 0.24, z, g); j.rotation.x = Math.PI / 2; j.castShadow = false; }
  }
  return g;
}
function buildDjTable() {
  const g = new THREE.Group();
  part('box', '#2b2f35', 1.7, 0.08, 0.7, 0, 0.92, 0, g);
  part('box', '#ffd166', 1.7, 0.03, 0.72, 0, 0.87, 0, g);
  for (const [x, z] of [[-0.75, -0.25], [0.75, -0.25], [-0.75, 0.25], [0.75, 0.25]]) part('cyl', '#3a3f46', 0.035, 0.88, 0.035, x, 0.44, z, g);
  const decks = [];
  for (const s of [-1, 1]) {
    part('cyl', '#1b1e23', 0.3, 0.05, 0.3, s * 0.5, 0.975, 0.06, g);
    // the record and its label spin together
    const deck = new THREE.Group(); deck.position.set(s * 0.5, 1.01, 0.06); g.add(deck); decks.push(deck);
    part('cyl', '#0f1115', 0.26, 0.02, 0.26, 0, 0, 0, deck);
    part('cyl', s < 0 ? '#e63946' : '#4cc9f0', 0.085, 0.022, 0.085, 0, 0.004, 0, deck);
    part('box', '#f8f9fa', 0.03, 0.03, 0.2, 0, 0.004, 0.17, deck).castShadow = false;
    const arm = part('box', '#adb5bd', 0.03, 0.03, 0.3, s * 0.78, 1.02, -0.05, g); arm.rotation.y = -s * 0.5;
  }
  part('box', '#3a3f46', 0.4, 0.06, 0.44, 0, 0.99, 0.08, g);
  [['#e63946', -0.12, -0.05], ['#ffd166', 0, -0.05], ['#06d6a0', 0.12, -0.05], ['#f8f9fa', -0.08, 0.14], ['#f8f9fa', 0.08, 0.14]].forEach(([c, x, z]) => part('cyl', c, 0.03, 0.05, 0.03, x, 1.04, 0.08 + z, g));
  for (const x of [-0.08, 0.08]) part('box', '#dee2e6', 0.025, 0.02, 0.16, x, 1.03, 0.22, g);
  const laptop = part('box', '#495057', 0.44, 0.025, 0.3, 0, 0.975, -0.22, g);
  const screen = part('box', '#495057', 0.44, 0.3, 0.02, 0, 1.13, -0.36, g); screen.rotation.x = -0.25;
  const face = part('box', M('#4cc9f0', { emissive: '#4cc9f0', emissiveIntensity: 0.9 }), 0.38, 0.24, 0.005, 0, 1.13, -0.35, g); face.rotation.x = -0.25; face.castShadow = false;
  const speakers = [];
  for (const s of [-1, 1]) {
    const sp = new THREE.Group(); sp.position.set(s * 1.35, 0, 0.1); g.add(sp); speakers.push(sp);
    part('box', '#1b1e23', 0.55, 0.95, 0.5, 0, 0.475, 0, sp);
    for (const [y, r] of [[0.3, 0.19], [0.72, 0.11]]) {
      part('cyl', '#3a3f46', r + 0.03, 0.02, r + 0.03, 0, y, -0.25, sp).rotation.x = Math.PI / 2;
      part('cyl', '#0f1115', r, 0.03, r, 0, y, -0.26, sp).rotation.x = Math.PI / 2;
    }
  }
  bakeRig(g);
  return { root: g, decks, speakers, face, laptop };
}
function buildHeadphones() {
  const g = new THREE.Group();
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.045, 8, 20, Math.PI), M('#1b1e23')); band.castShadow = false; g.add(band);
  for (const s of [-1, 1]) { const cup = part('cyl', '#e63946', 0.16, 0.1, 0.16, s * 0.47, 0, 0, g); cup.rotation.z = Math.PI / 2; part('cyl', '#1b1e23', 0.12, 0.04, 0.12, s * 0.53, 0, 0, g).rotation.z = Math.PI / 2; }
  return g;
}
function buildFish() {
  const g = new THREE.Group();
  part('sph', '#f4a261', 0.13, 0.17, 0.32, 0, 0, 0, g);
  part('sph', '#fff1d0', 0.1, 0.1, 0.26, 0, -0.06, 0.02, g);
  const tail = part('cone', '#e76f51', 0.16, 0.2, 0.05, 0, 0, -0.38, g); tail.rotation.x = -Math.PI / 2;
  part('cone', '#e76f51', 0.05, 0.12, 0.02, 0, 0.17, 0, g);
  for (const s of [-1, 1]) { part('sph', '#111', 0.03, 0.03, 0.03, s * 0.08, 0.05, 0.22, g); part('cone', '#e76f51', 0.04, 0.1, 0.02, s * 0.13, -0.05, 0.05, g).rotation.z = s * 1.3; }
  return g;
}
const emoteFlagTexture = canvasTexture(256, 160, (ctx, w, h) => {
  ctx.fillStyle = '#0b1020'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#05d9e8'; ctx.lineWidth = 8; ctx.strokeRect(6, 6, w - 12, h - 12);
  ctx.fillStyle = '#39ff14'; ctx.font = '900 92px "Courier New", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('IT', w / 2, h / 2 - 6);
  ctx.fillStyle = '#ff2a6d'; ctx.font = '700 22px "Courier New", monospace'; ctx.fillText('flag{captured}', w / 2, h - 30);
});
const emoteTerminalTexture = canvasTexture(256, 160, (ctx, w, h) => {
  ctx.fillStyle = '#060a12'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#39ff14'; ctx.font = '700 17px "Courier New", monospace'; ctx.textBaseline = 'top';
  ['> ssh shadow@it.local', '> sudo ./exploit.sh', '> bypass: OK', '> root access granted', '> cat /root/flag.txt', '  flag{IT} █'].forEach((l, i) => ctx.fillText(l, 12, 10 + i * 24));
});
function buildFlag() {
  const g = new THREE.Group();
  part('cyl', M('#c9d2d9', { metalness: 0.6, roughness: 0.35 }), 0.025, 1.9, 0.025, 0, 0, 0, g);
  part('sph', '#ffd166', 0.05, 0.05, 0.05, 0, 0.97, 0, g);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.58, 8, 1), new THREE.MeshBasicMaterial({ map: emoteFlagTexture, side: THREE.DoubleSide }));
  cloth.position.set(0.48, 0.64, 0); cloth.userData.ownMat = true; g.add(cloth);
  g.userData.cloth = cloth;
  return g;
}
function buildKaiserCan() { const g = weaponMesh('lata'); return g; }
// Little redhead girl for Japa's hug (built like the heroes so she animates with the same rig).
function buildRuivinha() {
  const rig = buildKid({ skin: '#f7d9c4', shirt: '#ff7eb6', stripe: '#ff4f91', shorts: '#f8f9fa', socks: '#f8f9fa', shoes: '#f8f9fa', sole: '#ffb3d1', hair: '#c8451c', longMessyHair: true, roundEyes: true, slim: true, wide: 0.9 });
  rig.root.scale.setScalar(0.76);
  return rig;
}

// ---------- the scripts ----------
const EMOTES = {
  // Jorgito: crouches, vanishes in orange smoke and a tiger prowls in his place, roars, then he is back.
  jorgito: {
    dur: 4.4,
    start(E, who) {
      const tiger = buildTiger(); tiger.root.scale.setScalar(0.01); tiger.root.visible = false;
      E.props.tiger = tiger; emoteAdd(E, tiger.root);
    },
    pose(rig, k, t, E) {
      const a = easeOut(win(k, 0, 0.14));
      rig.body.rotation.x = 0.4 * a; rig.legs[0].rotation.x = 0.4 * a; rig.legs[1].rotation.x = -0.3 * a;
      rig.arms[0].rotation.set(-0.8 * a, 0, -0.5 * a); rig.arms[1].rotation.set(-0.8 * a, 0, 0.5 * a);
      rig.head.rotation.x = -0.2 * a;
      E.hideRig = k >= 0.14 && k < 0.92;
    },
    tick(E, who, k, dt) {
      const T = E.props.tiger, t = E.t;
      once(E, 'poof', k, 0.14, () => { burst(who.pos.x, 1, who.pos.z, ['#e88324', '#3b2a1a', '#fff8e7', '#ffd166'], 26, 5, 0.22, 0.6, -3, 2); emoteSfx(who, 'materialize'); T.root.visible = true; });
      once(E, 'back', k, 0.92, () => { burst(who.pos.x, 1, who.pos.z, ['#e88324', '#fff8e7', '#ffd166'], 22, 4.5, 0.2, 0.5, -3, 2); emoteSfx(who, 'materialize'); T.root.visible = false; });
      if (!T.root.visible) return;
      const pop = easeBack(win(k, 0.14, 0.3)) * (1 - win(k, 0.9, 0.93));
      T.root.scale.setScalar(Math.max(0.01, 1.15 * pop)); T.root.position.set(who.pos.x, who.root.position.y, who.pos.z); T.root.rotation.y = who.face;
      const roar = win(k, 0.5, 0.56) * (1 - win(k, 0.72, 0.8)), prowl = 1 - roar;
      const s = Math.sin(t * 7);
      T.legs[0].rotation.x = s * 0.45 * prowl; T.legs[3].rotation.x = s * 0.45 * prowl; T.legs[1].rotation.x = -s * 0.45 * prowl; T.legs[2].rotation.x = -s * 0.45 * prowl;
      T.body.position.y = Math.abs(s) * 0.04 * prowl; T.body.position.z = Math.sin(t * 3.5) * 0.12 * prowl;
      T.head.rotation.y = Math.sin(t * 1.6) * 0.45 * prowl; T.head.rotation.x = -0.4 * roar + Math.sin(t * 40) * 0.03 * roar;
      T.jaw.rotation.x = 0.65 * roar; T.tail.rotation.z = Math.sin(t * 5) * 0.45;
      T.body.scale.set(1 + 0.06 * roar, 1 + 0.08 * roar, 1 + 0.06 * roar);
      once(E, 'roar', k, 0.5, () => { emoteSfx(who, 'growl'); addShake(0.3); shockRing(who.pos.x, who.pos.z, 3.2, 0.45, '#e88324'); });
      if (roar > 0.5 && Math.random() < 0.7) { const f = emoteFwd(who); particle(who.pos.x + f.x * 1.3, 1.45, who.pos.z + f.z * 1.3, f.x * rand(2, 4), rand(0.5, 1.5), f.z * rand(2, 4), pick(['#e88324', '#ffd166', '#fff8e7']), 0.1, 0.35, -2, 1); }
    },
  },
  // CrazyLeleo: bee wings sprout from his back and he buzzes up into the air, pollen raining down.
  crazyleleo: {
    dur: 3.8,
    start(E, who) {
      E.props.wings = [-1, 1].map((s) => {
        const wing = new THREE.Mesh(SG.sph, M('#effaff', { transparent: true, opacity: 0.6, roughness: 0.2, depthWrite: false }));
        wing.scale.set(0.42, 0.1, 0.62); wing.position.set(s * 0.26, 1.1, -0.42); wing.castShadow = false; emoteAdd(E, wing, who.rig.body); return wing;
      });
    },
    pose(rig, k, t, E) {
      const up = easeOut(win(k, 0.05, 0.3)) * (1 - easeInOut(win(k, 0.84, 0.98)));
      E.hop = up * 1.5 + Math.sin(t * 5) * 0.12 * up;
      rig.arms[0].rotation.set(-0.35 * up, 0, -(0.3 + 0.9 * up)); rig.arms[1].rotation.set(-0.35 * up, 0, 0.3 + 0.9 * up);
      rig.legs[0].rotation.x = (-0.2 + Math.sin(t * 6) * 0.25) * up; rig.legs[1].rotation.x = (-0.2 - Math.sin(t * 6) * 0.25) * up;
      rig.body.rotation.z = Math.sin(t * 3) * 0.12 * up; rig.body.rotation.x = -0.1 * up;
      rig.head.rotation.x = -0.25 * up; rig.head.rotation.z = Math.sin(t * 2.3) * 0.1 * up;
    },
    tick(E, who, k, dt) {
      const grow = easeBack(win(k, 0, 0.12)) * (1 - win(k, 0.96, 1)), t = E.t;
      E.props.wings.forEach((w, i) => { const s = i ? 1 : -1; w.scale.set(0.42 * grow, 0.1 * grow, 0.62 * grow); w.rotation.set(0, s * 0.35, s * (0.2 + Math.sin(t * 40) * 0.55)); });
      once(E, 'b1', k, 0.04, () => emoteSfx(who, 'honey')); once(E, 'b2', k, 0.45, () => emoteSfx(who, 'honey'));
      once(E, 'land', k, 0.97, () => { emoteSfx(who, 'hop'); burst(who.pos.x, 0.15, who.pos.z, '#efe3c8', 10, 3, 0.16, 0.35); });
      if (k > 0.1 && k < 0.9 && Math.random() < 0.6) particle(who.pos.x + rand(-0.5, 0.5), who.root.position.y + 1.1, who.pos.z + rand(-0.4, 0.4), rand(-0.4, 0.4), rand(-0.8, -0.2), rand(-0.4, 0.4), pick(['#ffbe0b', '#f7c948', '#fff3b0']), rand(0.08, 0.14), 0.8, -2, 1.5);
    },
  },
  // Japa: the little redhead runs in, they hug under floating hearts, she waves and skips away.
  japa: {
    dur: 4.6,
    start(E, who) { const girl = buildRuivinha(); E.props.girl = girl; emoteAdd(E, girl.root); girl.root.visible = false; },
    pose(rig, k, t) {
      const open = easeOut(win(k, 0, 0.2)) * (1 - win(k, 0.26, 0.34)), hug = easeInOut(win(k, 0.26, 0.36)) * (1 - win(k, 0.84, 0.9));
      rig.arms[0].rotation.set(-1.2 * open - 1.5 * hug, 0, -0.9 * open + 0.55 * hug); rig.arms[1].rotation.set(-1.2 * open - 1.5 * hug, 0, 0.9 * open - 0.55 * hug);
      rig.body.rotation.x = 0.14 * hug; rig.body.rotation.z = Math.sin(t * 2.6) * 0.08 * hug; rig.head.rotation.z = 0.22 * hug; rig.head.rotation.x = 0.1 * hug;
      rig.body.position.y = Math.abs(Math.sin(t * 9)) * 0.05 * open;
      if (k > 0.9) { rig.arms[1].rotation.set(-2.7, 0, 0.3 + Math.sin(t * 16) * 0.3); }
    },
    tick(E, who, k, dt) {
      const G = E.props.girl, f = emoteFwd(who), t = E.t, y = who.root.position.y;
      const run = easeOut(win(k, 0.02, 0.26)), back = easeInOut(win(k, 0.86, 0.94));
      const d = lerp(3.4, 0.95, run) + 0.8 * back;
      G.root.position.set(who.pos.x + f.x * d, y, who.pos.z + f.z * d); G.root.rotation.y = who.face + Math.PI;
      G.root.visible = k > 0.02 && k < 0.985;
      resetRigPose(G);
      if (run < 1) animKid(G, 1, t * 14);
      else if (back === 0) { G.arms[0].rotation.set(-1.5, 0, 0.55); G.arms[1].rotation.set(-1.5, 0, -0.55); G.body.rotation.x = 0.14; G.body.rotation.z = Math.sin(t * 2.6) * 0.08; G.head.rotation.z = -0.22; G.head.rotation.x = 0.1; }
      else { G.arms[0].rotation.set(-2.7, 0, -0.3 - Math.sin(t * 16) * 0.3); G.body.position.y = Math.abs(Math.sin(t * 9)) * 0.06; }
      once(E, 'in', k, 0.02, () => { burst(G.root.position.x, 0.8, G.root.position.z, ['#ff7eb6', '#ffffff', '#ffd166'], 16, 3.5, 0.16, 0.5); emoteSfx(who, 'materialize'); });
      once(E, 'hug', k, 0.3, () => emoteSfx(who, 'heart')); once(E, 'kiss', k, 0.6, () => emoteSfx(who, 'kiss'));
      once(E, 'bye', k, 0.985, () => { burst(G.root.position.x, 0.8, G.root.position.z, ['#ff7eb6', '#ffffff'], 16, 3.5, 0.16, 0.5); emoteSfx(who, 'pickup'); });
      if (k > 0.3 && k < 0.84 && Math.random() < dt * 5) emoteNote(E, '♥', who.pos.x + f.x * 0.5 + rand(-0.6, 0.6), y + 1.6, who.pos.z + f.z * 0.5 + rand(-0.4, 0.4), pick(['#ff4f91', '#ff7eb6', '#ffffff']), 0.45);
      tickNotes(E, dt);
    },
  },
  // Vitão: downs the Kaiser in three gulps, wobbles, keels over on his back, stars circling, then staggers up.
  vitao: {
    dur: 5.2,
    start(E, who) {
      const can = buildKaiserCan(); can.position.set(0.02, -0.1, 0); can.rotation.set(-0.7, 0, 0); can.scale.multiplyScalar(1.35); E.props.can = can; emoteAdd(E, can, who.rig.hand); E.hideWeapon = true;
    },
    pose(rig, k, t, E) {
      const drink = easeOut(win(k, 0, 0.12)) * (1 - win(k, 0.48, 0.55)), tilt = win(k, 0.12, 0.42), wob = win(k, 0.42, 0.5) * (1 - win(k, 0.6, 0.66));
      const fall = easeInOut(win(k, 0.6, 0.7)) * (1 - easeInOut(win(k, 0.9, 1)));
      rig.arms[0].rotation.set(-2.45 * drink - 0.4 * fall, 0, 0.55 * drink - 0.9 * fall); rig.arms[1].rotation.set(0.15 - 0.4 * fall, 0, 0.25 + 0.9 * fall);
      rig.head.rotation.x = -0.55 * tilt * drink + 0.25 * fall; rig.head.rotation.z = Math.sin(t * 9) * 0.25 * wob;
      rig.body.rotation.z = Math.sin(t * 7) * 0.22 * wob; rig.body.rotation.x = -0.12 * tilt * drink - 1.5 * fall;
      rig.legs[0].rotation.x = 0.35 * fall + Math.sin(t * 7) * 0.2 * wob; rig.legs[1].rotation.x = -0.15 * fall;
      rig.body.position.y = -0.1 * fall;
      E.lying = fall > 0.8;
    },
    tick(E, who, k, dt) {
      const can = E.props.can, f = emoteFwd(who);
      for (const [key, at] of [['g1', 0.16], ['g2', 0.26], ['g3', 0.36]]) once(E, key, k, at, () => emoteSfx(who, 'bubble'));
      once(E, 'ahh', k, 0.44, () => emoteSfx(who, 'gasp'));
      once(E, 'thud', k, 0.68, () => {
        emoteSfx(who, 'kick'); emoteSfx(who, 'can'); addShake(0.3); burst(who.pos.x, 0.2, who.pos.z, '#efe3c8', 14, 3, 0.2, 0.4, -4, 1.5);
        who.rig.hand.remove(can); scene.add(can); can.position.set(who.pos.x + f.sx * 0.6, who.root.position.y + 0.3, who.pos.z + f.sz * 0.6); can.rotation.set(Math.PI / 2, 0, who.face); E.canV = { x: f.sx * 2.2 + f.x * 0.6, z: f.sz * 2.2 + f.z * 0.6, vy: 2 };
      });
      if (E.canV) { const v = E.canV; v.vy -= dt * 14; can.position.x += v.x * dt; can.position.z += v.z * dt; can.position.y = Math.max(who.root.position.y + 0.09, can.position.y + v.vy * dt); if (can.position.y <= who.root.position.y + 0.095) { v.x *= 0.92; v.z *= 0.92; } can.rotation.y += dt * 9 * Math.hypot(v.x, v.z) / 2.2; }
      if (E.lying && Math.random() < dt * 4) emoteNote(E, pick(['★', 'z', '✦']), who.pos.x + rand(-0.4, 0.4), who.root.position.y + 0.9, who.pos.z + rand(-0.4, 0.4), pick(['#ffd166', '#ffffff', '#9be7ff']), 0.42);
      if (k > 0.12 && k < 0.44 && Math.random() < dt * 6) particle(who.pos.x + f.x * 0.3 + rand(-0.1, 0.1), who.root.position.y + 1.6, who.pos.z + f.z * 0.3, 0, rand(0.5, 1.2), 0, '#fff3b0', 0.07, 0.4, -1);
      once(E, 'up', k, 0.92, () => emoteSfx(who, 'hop'));
      tickNotes(E, dt);
    },
  },
  // Matheusinho: two long drags on the vape, each followed by a huge cloud, chest out, very chill.
  matheusinho: {
    dur: 4.2,
    start(E, who) {
      const vape = new THREE.Group(); part('box', '#1b1b1b', 0.05, 0.04, 0.17, 0, 0, 0.09, vape);
      const led = part('sph', M('#4cc9f0', { emissive: '#4cc9f0', emissiveIntensity: 1 }), 0.02, 0.02, 0.02, 0, 0, -0.005, vape); led.castShadow = false;
      vape.position.set(0.03, -0.06, 0.04); vape.rotation.set(-0.5, 0, 0); E.props.vape = vape; E.props.led = led; emoteAdd(E, vape, who.rig.hand); E.hideWeapon = true;
    },
    pose(rig, k, t, E) {
      const puff = (a, b) => easeInOut(win(k, a, a + 0.08)) * (1 - easeInOut(win(k, b - 0.06, b)));
      const drag = Math.max(puff(0.06, 0.34), puff(0.56, 0.82)), exhale = Math.max(win(k, 0.34, 0.4) * (1 - win(k, 0.52, 0.58)), win(k, 0.82, 0.88) * (1 - win(k, 0.96, 1)));
      rig.arms[0].rotation.set(lerp(-0.9, -2.5, drag), 0, lerp(-0.2, 0.62, drag)); rig.arms[1].rotation.set(0.25, 0, 0.95);
      rig.head.rotation.x = -0.12 * drag - 0.42 * exhale; rig.body.rotation.y = Math.sin(t * 1.6) * 0.07; rig.body.rotation.x = -0.06 * exhale;
      rig.body.scale.set(1 + 0.05 * drag, 1 + 0.03 * drag, 1 + 0.06 * drag);
      E.exhale = exhale; E.drag = drag;
    },
    tick(E, who, k, dt) {
      const f = emoteFwd(who), y = who.root.position.y;
      E.props.led.material.emissiveIntensity = 0.3 + E.drag * 1.2;
      once(E, 'c1', k, 0.08, () => emoteSfx(who, 'ui')); once(E, 'c2', k, 0.58, () => emoteSfx(who, 'ui'));
      once(E, 'e1', k, 0.36, () => emoteSfx(who, 'spray')); once(E, 'e2', k, 0.84, () => emoteSfx(who, 'spray'));
      if (E.exhale > 0.2) for (let i = 0; i < 3; i++) particle(who.pos.x + f.x * 0.45, y + 1.62, who.pos.z + f.z * 0.45, f.x * rand(1.2, 2.6) + rand(-0.5, 0.5), rand(0.6, 1.4), f.z * rand(1.2, 2.6) + rand(-0.5, 0.5), pick(['#ffffff', '#f1f3f5', '#e9ecef']), rand(0.26, 0.5), rand(1, 1.6), 0.6, 1.8);
    },
  },
  // Bruno: samba steps with a pandeiro, one hand shaking it and the other slapping the skin; a full spin at the end.
  bruno: {
    dur: 4.4,
    start(E, who) { const p = buildPandeiro(); p.position.set(0.02, -0.1, 0.18); p.rotation.set(0.35, 0.3, 0); E.props.pandeiro = p; emoteAdd(E, p, who.rig.hand); E.hideWeapon = true; },
    pose(rig, k, t) {
      const ph = t * 8.5, s = Math.sin(ph);
      animSamba(rig, 1, ph);
      rig.arms[0].rotation.set(-1.55 + Math.sin(ph * 2) * 0.08, 0, -0.55 + Math.sin(ph) * 0.1);
      rig.arms[1].rotation.set(-1.35 + Math.max(0, Math.sin(ph * 2 + 1.2)) * 0.5, 0, 0.75 - Math.max(0, Math.sin(ph * 2 + 1.2)) * 0.45);
      rig.body.rotation.y += easeInOut(win(k, 0.5, 0.68)) * TAU;
      rig.head.rotation.z = s * 0.12; rig.head.rotation.y = Math.sin(ph * 0.5) * 0.25;
    },
    tick(E, who, k, dt) {
      const beat = Math.floor(E.t * 8.5 / Math.PI);
      if (beat !== E.beat) { E.beat = beat; emoteSfx(who, beat % 2 ? 'coinPick' : 'coin'); }
      once(E, 'w', k, 0.5, () => emoteSfx(who, 'whistle'));
      if (Math.random() < dt * 5) emoteNote(E, pick(['♪', '♫']), who.pos.x + rand(-0.7, 0.7), who.root.position.y + 1.9, who.pos.z + rand(-0.4, 0.4), pick(['#e63946', '#ffd166', '#f8f9fa']), 0.5);
      if (Math.random() < dt * 14) particle(who.pos.x + rand(-1.2, 1.2), who.root.position.y + rand(1.5, 2.6), who.pos.z + rand(-1, 1), rand(-0.5, 0.5), rand(-1, -0.3), rand(-0.5, 0.5), pick(['#e63946', '#111111', '#ffd166']), 0.09, 1.2, -1.5, 1.5);
      tickNotes(E, dt);
    },
  },
  // Thiagão: electric guitar slung across the chest, plugged into a small amp: power chords, headbanging, a windmill
  // strum with feedback and a jump to finish on a big open chord.
  thiagao: {
    dur: 4.6,
    start(E, who) {
      const g = buildElectricGuitar(); g.position.set(0.12, 0.8, 0.36); g.rotation.set(-0.25, 0, -1.15); g.scale.setScalar(0.8); E.props.guitar = g; emoteAdd(E, g, who.rig.body); E.hideWeapon = true;
      // the amp sits behind him on the jack side, away from the neck, plugged in with a cable that follows the guitar
      const f = emoteFwd(who), amp = buildAmp(); amp.position.set(who.pos.x - f.x * 1.2 - f.sx * 1.6, who.root.position.y, who.pos.z - f.z * 1.2 - f.sz * 1.6); amp.rotation.y = who.face - 0.45; E.props.amp = amp; emoteAdd(E, amp);
      const cable = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: '#111111' }));
      cable.frustumCulled = false; E.mats.push(cable.material); E.props.cable = cable; emoteAdd(E, cable);
      E.thump = 0; E.riff = 0;
    },
    pose(rig, k, t, E) {
      const bang = win(k, 0.25, 0.32) * (1 - win(k, 0.78, 0.84)), mill = win(k, 0.84, 0.9) * (1 - win(k, 0.93, 0.96)), jump = win(k, 0.9, 1);
      rig.arms[1].rotation.set(-1.25, 0, 0.9); rig.arms[0].rotation.set(-1.05 + Math.sin(t * 24) * 0.25 * (1 - mill) + Math.sin(t * 2.5) * 0.1, 0, 0.42);
      if (mill > 0) rig.arms[0].rotation.set(-1.05 + (t * 22) % TAU, 0, -0.1);
      rig.head.rotation.x = 0.1 + Math.sin(t * 7.2) * 0.32 * bang; rig.body.rotation.z = Math.sin(t * 3.6) * 0.1;
      rig.legs[0].rotation.x = -0.4; rig.legs[1].rotation.x = 0.3; rig.body.rotation.x = 0.1 * bang;
      E.hop = Math.sin(jump * Math.PI) * 0.9;
      if (jump > 0 && jump < 1) { rig.legs[0].rotation.x = -0.8; rig.legs[1].rotation.x = -0.5; rig.arms[0].rotation.set(-2.9, 0, -0.3); }
    },
    tick(E, who, k, dt) {
      // power-chord riff (E E G A) through the amp; the windmill ends on a feedback squeal and the jump on a big open E
      const chord = Math.floor(E.t / 0.55);
      if (chord !== E.chord && k < 0.9) { E.chord = chord; emoteSfx(who, 'eguitar', { pitch: [1, 1, 1.189, 1.335][chord % 4] }); E.thump = 1; }
      once(E, 'squeal', k, 0.86, () => emoteSfx(who, 'feedback'));
      once(E, 'land', k, 0.995, () => { emoteSfx(who, 'eguitar', { pitch: 1 }); emoteSfx(who, 'kick'); addShake(0.3); burst(who.pos.x, 0.15, who.pos.z, '#efe3c8', 12, 3, 0.18, 0.4); E.thump = 1.6; });
      E.thump = Math.max(0, E.thump - dt * 6);
      const amp = E.props.amp; amp.scale.set(1 + E.thump * 0.06, 1 - E.thump * 0.05, 1 + E.thump * 0.06);
      if (E.thump > 0.5 && Math.random() < dt * 20) emoteNote(E, pick(['♪', '♫']), amp.position.x + rand(-0.3, 0.3), amp.position.y + 0.7, amp.position.z, pick(['#ffd166', '#f4a261']), 0.4);
      // cable: amp jack -> a sag point -> guitar jack
      const a = amp.userData.jack.getWorldPosition(new THREE.Vector3()), b = E.props.guitar.userData.jack.getWorldPosition(new THREE.Vector3());
      const pos = E.props.cable.geometry.attributes.position;
      pos.setXYZ(0, a.x, a.y, a.z); pos.setXYZ(1, (a.x + b.x) / 2, Math.min(a.y, b.y) - 0.25, (a.z + b.z) / 2); pos.setXYZ(2, b.x, b.y, b.z); pos.needsUpdate = true;
      if (Math.random() < dt * 8) emoteNote(E, pick(['♪', '♫', '♬']), who.pos.x + rand(-0.7, 0.7), who.root.position.y + 1.5, who.pos.z + rand(-0.3, 0.3), pick(['#ffd166', '#f4a261', '#fff8e7']), 0.55);
      tickNotes(E, dt);
    },
  },
  // Ber: casts the rod into a puddle, waits, the bobber dips and he reels in a flapping orange fish.
  ber: {
    dur: 5.4,
    start(E, who) {
      const rod = weaponMesh('vara'); rod.userData.bobber.visible = false; rod.position.set(0, -0.05, 0.05); rod.rotation.set(1.05, 0, 0);
      E.props.rod = rod; emoteAdd(E, rod, who.rig.hand); E.hideWeapon = true;
      const f = emoteFwd(who), hx = who.pos.x + f.x * 2.1, hz = who.pos.z + f.z * 2.1, y = who.root.position.y;
      const hole = new THREE.Mesh(circGeo, emoteMat(E, { color: '#2699bd', opacity: 0.7, blending: THREE.NormalBlending })); hole.position.set(hx, y + 0.04, hz); hole.scale.setScalar(0.01); E.props.hole = hole; emoteAdd(E, hole);
      const bob = new THREE.Group(); part('sph', '#e63946', 0.08, 0.07, 0.08, 0, 0.04, 0, bob); part('sph', '#f8f9fa', 0.08, 0.07, 0.08, 0, -0.03, 0, bob); bob.visible = false; E.props.bob = bob; emoteAdd(E, bob);
      const fish = buildFish(); fish.visible = false; E.props.fish = fish; emoteAdd(E, fish);
      const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
      const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: '#eef2f5' })); line.frustumCulled = false; E.mats.push(line.material); E.props.line = line; emoteAdd(E, line);
      E.props.hole.userData.at = { x: hx, z: hz };
    },
    pose(rig, k, t) {
      const wind = easeOut(win(k, 0, 0.1)) * (1 - win(k, 0.1, 0.16)), cast = win(k, 0.1, 0.16), tug = win(k, 0.66, 0.7) * (1 - win(k, 0.74, 0.78)), reel = win(k, 0.74, 0.8);
      let ax = lerp(-0.6, -2.9, wind);
      if (cast > 0) ax = lerp(-2.9, -1.3, easeOut(cast));
      rig.arms[0].rotation.set(ax - 0.2 * tug - 1.05 * reel, 0, -0.12);
      rig.arms[1].rotation.set(-0.35 + 0.1 * Math.sin(t * 2) - 1.0 * reel, 0, 0.2 + 0.6 * reel);
      rig.body.rotation.y = -0.3 * wind + 0.12 * cast * (1 - reel); rig.body.rotation.x = 0.08 * cast * (1 - reel) + 0.08 * tug - 0.1 * reel;
      rig.head.rotation.x = 0.3 * cast * (1 - reel) - 0.45 * reel; rig.legs[0].rotation.x = -0.25 * cast; rig.legs[1].rotation.x = 0.2 * cast;
      if (k > 0.8) rig.head.rotation.y = Math.sin(t * 2) * 0.1;
    },
    tick(E, who, k, dt) {
      const P = E.props, at = P.hole.userData.at, y = who.root.position.y, t = E.t;
      P.hole.scale.setScalar(Math.max(0.01, 0.9 * easeOut(win(k, 0.12, 0.3))));
      const tip = _emoteV.set(0, 0, 0); P.rod.userData.tip.getWorldPosition(tip);
      const flight = easeOut(win(k, 0.13, 0.22)), reel = easeInOut(win(k, 0.76, 0.86));
      const bobY = y + 0.08 - 0.12 * (win(k, 0.66, 0.69) * (1 - win(k, 0.72, 0.76)));
      let ex = tip.x, ey = tip.y, ez = tip.z;
      if (k > 0.13 && k < 0.78) {
        P.bob.visible = true; const arc = Math.sin(flight * Math.PI) * 1.6;
        P.bob.position.set(lerp(tip.x, at.x, flight), lerp(tip.y, bobY, flight) + arc, lerp(tip.z, at.z, flight)); P.bob.position.y += Math.sin(t * 4) * 0.02 * (flight >= 1 ? 1 : 0);
        ex = P.bob.position.x; ey = P.bob.position.y; ez = P.bob.position.z;
      } else P.bob.visible = false;
      if (k >= 0.78) {
        P.fish.visible = true;
        const f = emoteFwd(who), hang = Math.sin(t * 2.2) * 0.25;
        const tx = lerp(at.x, who.pos.x + f.x * 1.05, reel), tz = lerp(at.z, who.pos.z + f.z * 1.05, reel), ty = lerp(y + 0.1, tip.y - 0.75, reel) + Math.sin(reel * Math.PI) * 1.4;
        P.fish.position.set(tx + f.sx * hang * reel, ty, tz + f.sz * hang * reel); P.fish.rotation.set(Math.PI / 2 + Math.sin(t * 22) * 0.35, who.face + Math.PI / 2, Math.sin(t * 17) * 0.3);
        P.fish.scale.setScalar(1.1);
        ex = P.fish.position.x; ey = P.fish.position.y + 0.2; ez = P.fish.position.z;
      }
      const pos = P.line.geometry.attributes.position; pos.setXYZ(0, tip.x, tip.y, tip.z); pos.setXYZ(1, ex, ey, ez); pos.needsUpdate = true;
      P.line.visible = k > 0.1;
      once(E, 'cast', k, 0.1, () => emoteSfx(who, 'whip'));
      once(E, 'plop', k, 0.22, () => { emoteSfx(who, 'splash'); for (let i = 0; i < 10; i++) particle(at.x, y + 0.1, at.z, rand(-1, 1), rand(1.5, 3), rand(-1, 1), pick(['#4cc9f0', '#e0fbff', '#ffffff']), 0.1, 0.5); });
      once(E, 'tug', k, 0.66, () => emoteSfx(who, 'bubble'));
      once(E, 'reel', k, 0.76, () => { emoteSfx(who, 'reel'); emoteSfx(who, 'splash'); for (let i = 0; i < 16; i++) particle(at.x, y + 0.1, at.z, rand(-1.5, 1.5), rand(2, 4.5), rand(-1.5, 1.5), pick(['#4cc9f0', '#e0fbff', '#ffffff']), 0.12, 0.6); });
      once(E, 'yay', k, 0.9, () => emoteSfx(who, 'pickup'));
      if (k > 0.3 && k < 0.76 && Math.random() < dt * 2) particle(at.x + rand(-0.3, 0.3), y + 0.1, at.z + rand(-0.3, 0.3), 0, 0.6, 0, '#e0fbff', 0.06, 0.5, -0.5);
      if (k > 0.86 && Math.random() < dt * 6) particle(P.fish.position.x, P.fish.position.y, P.fish.position.z, rand(-0.5, 0.5), 0, rand(-0.5, 0.5), '#9be7ff', 0.05, 0.5);
    },
  },
  // Luigi: a DJ table rolls in, headphones on, scratching both decks while the speakers pump out notes.
  luigi: {
    dur: 4.8,
    start(E, who) {
      const T = buildDjTable(); E.props.table = T; emoteAdd(E, T.root); T.root.scale.setScalar(0.01);
      const hp = buildHeadphones(); hp.position.set(0, 0.06, 0); hp.scale.setScalar(0.01); E.props.hp = hp; emoteAdd(E, hp, who.rig.head); E.hideWeapon = true;
    },
    pose(rig, k, t, E) {
      const on = easeOut(win(k, 0.04, 0.16)), up = win(k, 0.56, 0.6) * (1 - win(k, 0.72, 0.76)), beat = t * 8;
      const s = Math.sin(beat), s2 = Math.sin(beat * 0.5);
      rig.arms[0].rotation.set(lerp(-0.2, -1.2 + s * 0.22, on), 0, lerp(0, -0.35 + s2 * 0.1, on));
      rig.arms[1].rotation.set(lerp(0, -1.1 - s * 0.22, on), 0, lerp(0, 0.4 - s2 * 0.1, on));
      if (up > 0) rig.arms[1].rotation.set(lerp(-1.1, -2.9, up), 0, lerp(0.4, 0.2, up));
      rig.head.rotation.x = (0.15 + Math.sin(beat) * 0.14) * on; rig.head.rotation.z = Math.sin(beat * 0.5) * 0.08 * on;
      rig.body.position.y = Math.abs(Math.sin(beat)) * 0.06 * on; rig.body.rotation.z = Math.sin(beat * 0.5) * 0.05 * on;
      rig.legs[0].rotation.x = 0.1 * on; rig.legs[1].rotation.x = -0.1 * on;
      E.beatK = Math.abs(s);
    },
    tick(E, who, k, dt) {
      const T = E.props.table, f = emoteFwd(who), y = who.root.position.y, pop = easeBack(win(k, 0, 0.14)) * (1 - win(k, 0.96, 1));
      T.root.scale.setScalar(Math.max(0.01, pop)); T.root.position.set(who.pos.x + f.x * 1.05, y, who.pos.z + f.z * 1.05); T.root.rotation.y = who.face;
      E.props.hp.scale.setScalar(Math.max(0.01, pop));
      for (const d of T.decks) d.rotation.y += dt * 4;
      T.speakers.forEach((sp) => sp.scale.set(1 + E.beatK * 0.04, 1 + E.beatK * 0.06, 1 + E.beatK * 0.04));
      once(E, 'in', k, 0.02, () => { emoteSfx(who, 'materialize'); burst(who.pos.x + f.x, 0.8, who.pos.z + f.z, ['#4cc9f0', '#ffd166', '#ffffff'], 18, 4, 0.16, 0.5); });
      const beat = Math.floor(E.t * 8 / Math.PI);
      if (beat !== E.beat && k > 0.14 && k < 0.95) {
        E.beat = beat; emoteSfx(who, 'bass');
        T.speakers.forEach((sp) => { const p = _emoteV.set(0, 0, 0); sp.getWorldPosition(p); shockRing(p.x, p.z, 1.5, 0.3, beat % 2 ? '#4cc9f0' : '#e63946'); if (Math.random() < 0.8) emoteNote(E, pick(['♪', '♫', '♬']), p.x, p.y + 1.1, p.z, pick(['#4cc9f0', '#ffd166', '#06d6a0', '#ff77c8']), 0.5); });
      }
      tickNotes(E, dt);
    },
  },
  // Shadow Pedro: types at a holographic terminal, pops the root shell and hoists the captured IT flag.
  shadowpedro: {
    dur: 4.6,
    start(E, who) {
      const term = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.88), emoteMat(E, { map: emoteTerminalTexture, opacity: 0, blending: THREE.NormalBlending })); E.props.term = term; emoteAdd(E, term);
      const flag = buildFlag(); flag.position.set(0, -0.8, 0); flag.rotation.set(0, Math.PI / 2, Math.PI); flag.scale.setScalar(0.01); E.props.flag = flag; emoteAdd(E, flag, who.rig.hand);
    },
    pose(rig, k, t, E) {
      const type = easeOut(win(k, 0, 0.08)) * (1 - win(k, 0.26, 0.3)), hoist = easeBack(win(k, 0.3, 0.4)), wave = win(k, 0.4, 0.45), jump = win(k, 0.62, 0.78);
      rig.arms[0].rotation.set(-1.45 * type + (Math.sin(t * 28) * 0.08) * type - 3.05 * hoist, 0, 0.15 * type - 0.15 * hoist + Math.sin(t * 5) * 0.28 * wave);
      rig.arms[1].rotation.set((-1.45 + Math.sin(t * 28 + 1.5) * 0.08) * type + 0.25 * hoist, 0, -0.15 * type + 0.95 * hoist);
      rig.body.rotation.x = 0.22 * type; rig.head.rotation.x = 0.15 * type - 0.3 * hoist; rig.body.rotation.y = Math.sin(t * 5) * 0.12 * wave;
      E.hop = Math.sin(jump * Math.PI) * 1.1;
      if (jump > 0 && jump < 1) { rig.legs[0].rotation.x = -0.7; rig.legs[1].rotation.x = -0.3; }
      E.hideWeapon = k > 0.3 || type > 0.5;
    },
    tick(E, who, k, dt) {
      const P = E.props, f = emoteFwd(who), y = who.root.position.y, show = easeOut(win(k, 0.02, 0.1)) * (1 - win(k, 0.27, 0.3));
      P.term.position.set(who.pos.x + f.x * 1.1, y + 1.45, who.pos.z + f.z * 1.1); P.term.rotation.y = who.face; P.term.scale.set(1, Math.max(0.01, show), 1);
      P.term.material.opacity = 0.9 * show * (0.8 + Math.sin(E.t * 30) * 0.2);
      P.flag.scale.setScalar(Math.max(0.01, easeBack(win(k, 0.3, 0.42)) * (1 - win(k, 0.97, 1))));
      P.flag.userData.cloth.rotation.y = Math.sin(E.t * 9) * 0.35; P.flag.userData.cloth.rotation.x = Math.sin(E.t * 6) * 0.12;
      for (const [key, at] of [['t1', 0.06], ['t2', 0.12], ['t3', 0.18], ['t4', 0.23]]) once(E, key, k, at, () => emoteSfx(who, 'ui'));
      once(E, 'root', k, 0.27, () => { emoteSfx(who, 'zap'); emoteSfx(who, 'glitch'); addShake(0.2); burst(P.term.position.x, P.term.position.y, P.term.position.z, ['#39ff14', '#05d9e8', '#ff2a6d'], 20, 4, 0.12, 0.5, -2, 1); });
      once(E, 'flag', k, 0.32, () => emoteSfx(who, 'materialize'));
      once(E, 'win', k, 0.62, () => emoteSfx(who, 'hop'));
      once(E, 'out', k, 0.97, () => { emoteSfx(who, 'glitch'); burst(who.pos.x, y + 2.2, who.pos.z, ['#39ff14', '#05d9e8', '#ff2a6d'], 16, 3, 0.1, 0.4, -2, 1); });
      E.ghostT = (E.ghostT || 0) - dt;
      if (E.ghostT <= 0 && k > 0.04 && k < 0.95 && Math.random() < 0.5) { E.ghostT = rand(0.08, 0.2); for (const [c, dx] of [['#ff2a6d', -0.1], ['#05d9e8', 0.1]]) { const g = ghostTrail(who.root, c, 0.12); g.mesh.position.x += dx; } }
      if (Math.random() < dt * 9) emoteNote(E, Math.random() < 0.5 ? '0' : '1', who.pos.x + rand(-1.2, 1.2), y + rand(0.5, 1.8), who.pos.z + rand(-0.8, 0.8), pick(['#39ff14', '#05d9e8', '#ff2a6d']), 0.38);
      tickNotes(E, dt);
    },
  },
  // Matheus: buffs his bald head with a cloth until it gleams, then strikes a proud pose under the glint.
  matheus: {
    dur: 4.2,
    start(E, who) {
      const cloth = part('box', '#f8f9fa', 0.24, 0.03, 0.24, 0, -0.1, 0.04, new THREE.Group()); const g = cloth.parent; g.rotation.x = 0.4; E.props.cloth = g; emoteAdd(E, g, who.rig.hand); E.hideWeapon = true;
      const shine = emoteSprite(E, introGlowTex, '#fff9db', 0.01, THREE.AdditiveBlending); E.props.shine = shine; emoteAdd(E, shine);
    },
    pose(rig, k, t) {
      const rub = easeOut(win(k, 0, 0.1)) * (1 - easeInOut(win(k, 0.7, 0.78))), proud = easeBack(win(k, 0.72, 0.84));
      const ph = t * 13;
      rig.arms[0].rotation.set(lerp(0.25, -2.9 + Math.sin(ph) * 0.14, rub), 0, lerp(-0.95, 0.42 + Math.cos(ph) * 0.14, rub));
      rig.arms[1].rotation.set(0.25, 0, 0.95);
      rig.head.rotation.x = 0.5 * rub - 0.3 * proud; rig.head.rotation.z = Math.sin(t * 2.6) * 0.08 * rub; rig.head.rotation.y = -0.15 * rub;
      rig.body.rotation.z = Math.sin(ph) * 0.02 * rub; rig.body.scale.set(1 + 0.06 * proud, 1 + 0.02 * proud, 1 + 0.08 * proud); rig.body.rotation.x = -0.08 * proud;
      if (proud > 0) emoteHandsOnHips(rig);
    },
    tick(E, who, k, dt) {
      const crown = _emoteV.set(0, 0.42, 0); who.rig.head.localToWorld(crown);
      const sq = Math.floor(E.t / 0.36);
      if (sq !== E.sq && k < 0.7) { E.sq = sq; emoteSfx(who, 'squeak'); }
      if (k > 0.2 && k < 0.7 && Math.random() < dt * 6) emoteNote(E, '✦', crown.x + rand(-0.3, 0.3), crown.y + rand(0, 0.2), crown.z + rand(-0.3, 0.3), pick(['#ffffff', '#fff9db', '#ffd166']), 0.3);
      const glint = easeBack(win(k, 0.74, 0.86)) * (1 - win(k, 0.96, 1));
      E.props.shine.position.set(crown.x, crown.y + 0.05, crown.z); E.props.shine.scale.set(Math.max(0.01, 1.6 * glint), Math.max(0.01, 1.6 * glint), 1); E.props.shine.material.opacity = glint * (0.85 + Math.sin(E.t * 20) * 0.15);
      once(E, 'ding', k, 0.76, () => { emoteSfx(who, 'pickup'); burst(crown.x, crown.y, crown.z, ['#ffffff', '#fff9db', '#ffd166'], 14, 2.5, 0.08, 0.5, -1, 1.5); });
      tickNotes(E, dt);
    },
  },
};
const _emoteV = new THREE.Vector3();

// ---------- shared engine for the local hero and the remote avatars ----------
function emoteBegin(who, hero) {
  const script = EMOTES[hero]; if (!script || !who.rig) return null;
  const E = { kind: hero, script, t: 0, dur: script.dur, objs: [], mats: [], props: {}, flags: {}, face: who.face, hop: 0, hideWeapon: false, hideRig: false };
  who.emote = E;
  script.start?.(E, who);
  return E;
}
function emoteFrame(who, dt) {
  const E = who.emote; if (!E) return;
  E.t += dt;
  const k = Math.min(1, E.t / E.dur);
  resetRigPose(who.rig); E.hop = 0;
  E.script.pose(who.rig, k, E.t, E, who);
  E.script.tick?.(E, who, k, dt);
  weaponVisible(who.wMesh, !E.hideWeapon);
  who.root.visible = !E.hideRig;
  if (E.t >= E.dur) emoteEnd(who);
}
function emoteEnd(who) {
  const E = who.emote; if (!E) return;
  E.script.end?.(E, who);
  for (const o of E.objs) { o.parent?.remove(o); emoteDispose(o); }
  for (const m of E.mats) m.dispose();
  if (who.rig) resetRigPose(who.rig);
  if (who.root) who.root.visible = true;
  weaponVisible(who.wMesh, true);
  who.emote = null;
}

// ---------- the local hero ----------
function emotePressed() { return !!(pressed.KeyB || gamepad.pressed[13]); }
function canEmote() {
  const p = LOCAL_PLAYER;
  if (player !== p || !p.alive || p.emote || p.introT > 0 || p.heroT > 0 || p.dashT > 0 || p.swingT > 0 || p.whipT > 0 || p.spinT > 0 || p.jumpT > 0) return false;
  if (!(game.state === 'play' || game.state === 'hub') || Menu.active || netInputBlocked() || (brInputBlocked() && !brWinnerCanEmote()) || heroPick.open || lobby.on) return false;
  if (pool.active && p.layer === 'deep') return false;
  if ((p.ball && p.ball.state !== 'held') || (p.pad && p.pad.state !== 'held')) return false;
  return !!EMOTES[p.hero];
}
function startEmote() {
  const p = LOCAL_PLAYER, [icon, name] = EMOTE_UI[p.hero] || ['😄', 'Emote'];
  p.vel.set(0, 0, 0); p.autoMove = null; p.aimLock = 0; p.atkSlow = 0;
  const E = emoteBegin(p, p.hero); if (!E) return;
  E.hpRef = p.hp;
  floatText(p.pos.x, 2.6, p.pos.z, `${icon} ${name}`, 'info');
  aimReticle.visible = false;
  if (touch.on && navigator.vibrate) navigator.vibrate(12);
}
// Any real input or a hit ends the emote early; returns true while the emote owns the hero this frame.
function updateLocalEmote(dt) {
  const p = LOCAL_PLAYER, E = p.emote; if (!E) return false;
  const inp = moveInput();
  const acting = mouse.left || keys.KeyJ || gamepad.buttons[2] || touch.aim.active || mouse.right || keys.KeyK || gamepad.buttons[1] || touch.special
    || pressed.Space || pressed.ShiftLeft || pressed.ShiftRight || gamepad.pressed[4] || gamepad.pressed[5] || gamepad.pressed[6] || gamepad.pressed[7] || pressed.KeyQ || pressed.KeyL || gamepad.pressed[3];
  const hurt = p.hp < E.hpRef;
  if (inp.x || inp.z || acting || hurt || !p.alive || Menu.active || !(game.state === 'play' || game.state === 'hub')) { emoteEnd(p); return false; }
  p.vel.set(0, 0, 0); p.face = E.face; aimReticle.visible = false;
  const cur = p.root.rotation.y; p.root.rotation.y = cur + angDiff(cur, E.face) * Math.min(1, dt * 14);
  // Effects are not mirrored over the net: the others run the same script on their side.
  netQuietly(() => emoteFrame(p, dt));
  p.root.position.set(p.pos.x, poolSwimY(p) + (p.emote ? p.emote.hop : 0), p.pos.z);
  if (p.hero === 'jorgito') p.rig.tigerMask.visible = false;
  return !!p.emote;
}
// Called every frame: a cutscene, a room change or death cuts the emote (the player loop may not run there).
function emoteGuard() {
  const p = LOCAL_PLAYER;
  if (p.emote && (!p.alive || !['play', 'hub', 'pause', 'modal'].includes(game.state))) emoteEnd(p);
}

// ---------- remote heroes ----------
// `s.em` names the emote (the hero id) and `s.et` how far in it is; the avatar plays the same script locally.
function remoteEmote(av, s, dt) {
  if (s.em && av.alive && EMOTES[s.em]) {
    if (!av.emote || av.emote.kind !== s.em) { emoteEnd(av); av.face = s.f; emoteBegin(av, s.em); if (av.emote) av.emote.t = s.et || 0; }
    else if (Math.abs(av.emote.t - (s.et || 0)) > 0.4) av.emote.t = s.et || 0;
    if (av.emote) netQuietly(() => emoteFrame(av, dt));
  } else if (av.emote) emoteEnd(av);
}
