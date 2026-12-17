// ================= settings =================
const settings = (() => {
  let raw = null; try { raw = JSON.parse(localStorage.getItem(SETTINGS_KEY)); } catch (e) { /* ignore */ }
  const s = sanitizeSettings(raw);
  // First launch on a phone/tablet: start on the medium preset to keep the frame rate smooth.
  if (!raw && window.matchMedia && matchMedia('(pointer: coarse)').matches) s.quality = 1;
  return s;
})();
function applyQuality() {
  const q = QUALITY_PRESETS[settings.quality] || QUALITY_PRESETS[2];
  if (!renderer.xr.isPresenting) { renderer.setPixelRatio(Math.min(devicePixelRatio, q.pixelRatio)); renderer.setSize(innerWidth, innerHeight); }
  // Soft shadows and the tilt-shift blur (a full-screen backdrop blur over the 3D view) only on Alta.
  const shadowType = settings.quality >= 2 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  if (renderer.shadowMap.type !== shadowType) { renderer.shadowMap.type = shadowType; renderer.shadowMap.needsUpdate = true; }
  document.body.dataset.quality = settings.quality;
  if (sun.shadow.mapSize.x !== q.shadow) { sun.shadow.mapSize.set(q.shadow, q.shadow); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
}
applyQuality();
function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* ignore */ } AudioSys.applyVolumes(); applyQuality(); }

// ================= audio (synthesized sound effects + the MP3 tracks in assets/audio/game) =================
// Bus layout: sfx (panned, pitch-varied) + reverb send, music (duck + low-pass for menus), all into a compressor.
// Heard from under the water: the low-pass cutoff (Hz) and how loud it gets at the pool floor (1 = unchanged).
const UNDERWATER_AUDIO = { cutoff: 480, level: 0.5 };
const AudioSys = {
  ctx: null, last: {}, mood: 'hub', nextMood: 'hub', bpm: 92, _dest: null, _pitch: 1,
  tracks: {}, combatOn: false, cur: null, recent: [], jumpAt: 0, radioOn: true, radio: null, radioLevel: 0, radioStation: 'radio',
  get muted() { return settings.muted; },
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const ctx = this.ctx = new C();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.18;
    comp.connect(ctx.destination);
    // Underwater (pool floor) everything is heard through the water: a low-pass + lower level after the master.
    this.water = ctx.createBiquadFilter(); this.water.type = 'lowpass'; this.water.frequency.value = 18000; this.water.Q.value = 0.5;
    this.waterG = ctx.createGain(); this.water.connect(this.waterG); this.waterG.connect(comp);
    this.depth = 0;
    this.master = ctx.createGain(); this.master.connect(this.water);
    this.sfxG = ctx.createGain(); this.sfxG.connect(this.master);
    // Small plaza reverb built from a decaying noise impulse.
    const len = Math.floor(ctx.sampleRate * 1.4), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    this.verb = ctx.createConvolver(); this.verb.buffer = ir;
    this.verbSend = ctx.createGain(); this.verbSend.gain.value = 0.2;
    this.sfxG.connect(this.verbSend); this.verbSend.connect(this.verb); this.verb.connect(this.master);
    this.musDuck = ctx.createGain();
    this.musFilter = ctx.createBiquadFilter(); this.musFilter.type = 'lowpass'; this.musFilter.frequency.value = 18000; this.musFilter.Q.value = 0.7;
    this.musG = ctx.createGain();
    this.musG.connect(this.musDuck); this.musDuck.connect(this.musFilter); this.musFilter.connect(this.master);
    this.trackG = ctx.createGain(); this.trackG.connect(this.musDuck);
    const musVerb = ctx.createGain(); musVerb.gain.value = 0.12; this.musFilter.connect(musVerb); musVerb.connect(this.verb);
    const nlen = ctx.sampleRate; const buf = ctx.createBuffer(1, nlen, ctx.sampleRate); const nd = buf.getChannelData(0);
    for (let i = 0; i < nlen; i++) nd[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    this.applyVolumes();
    setInterval(() => this.schedule(), 25);
    this.loadTracks();
  },
  // The real music (embedded as base64 by the build) is decoded once.
  async loadTracks() {
    let data = null;
    try { data = JSON.parse(document.getElementById('audioData').textContent); } catch (e) { return; }
    for (const name of Object.keys(data || {})) {
      try {
        const bin = atob(data[name]), bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        this.tracks[name] = await this.ctx.decodeAudioData(bytes.buffer);
      } catch (e) { /* keep synth fallback for this track */ }
    }
    if (this.tracks.radio) this.buildRadio();
    this.applyVolumes();
  },
  // ---- old battery radio: band-limited, boxy, soft-clipped, hissy, with wow & flutter ----
  // The filter chain is built once; the station (which embedded track plays through it) can be swapped.
  buildRadio() {
    const c = this.ctx, r = this.radio = {};
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 460; hp.Q.value = 0.9;
    const lp = r.lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3000; lp.Q.value = 1.1;
    const box = c.createBiquadFilter(); box.type = 'peaking'; box.frequency.value = 1500; box.Q.value = 1.3; box.gain.value = 8;
    const nasal = c.createBiquadFilter(); nasal.type = 'peaking'; nasal.frequency.value = 2400; nasal.Q.value = 2; nasal.gain.value = 3;
    const shaper = c.createWaveShaper(), curve = new Float32Array(1024);
    for (let i = 0; i < curve.length; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(x * 3.2) * 0.9; }
    shaper.curve = curve; shaper.oversample = '2x';
    const drive = r.input = c.createGain(); drive.gain.value = 1.5;
    this.radioBus = c.createGain();
    drive.connect(hp); hp.connect(box); box.connect(nasal); nasal.connect(shaper); shaper.connect(lp); lp.connect(this.radioBus);
    // constant hiss
    const hiss = c.createBufferSource(); hiss.buffer = this.noiseBuf; hiss.loop = true;
    const hf = c.createBiquadFilter(); hf.type = 'bandpass'; hf.frequency.value = 3200; hf.Q.value = 0.4;
    const hg = c.createGain(); hg.gain.value = 0.055; hiss.connect(hf); hf.connect(hg); hg.connect(this.radioBus);
    r.an = c.createAnalyser(); r.an.fftSize = 256; lp.connect(r.an); r.buf = new Uint8Array(r.an.fftSize);
    r.g = c.createGain(); r.g.gain.value = 0; r.pan = c.createStereoPanner ? c.createStereoPanner() : null;
    this.radioBus.connect(r.g); if (r.pan) { r.g.connect(r.pan); r.pan.connect(this.musDuck); } else r.g.connect(this.musDuck);
    hiss.start();
    r.crackleT = 0;
    if (!this.tracks[this.radioStation]) this.radioStation = 'radio';
    this.radioPlay(this.radioStation);
  },
  // Puts a track on the air through the radio's filter chain (looping, from a random point, with tape wobble).
  radioPlay(key) {
    const c = this.ctx, r = this.radio, buf = this.tracks[key]; if (!r || !buf) return;
    if (r.src) { try { r.src.stop(); } catch (e) { /* already stopped */ } for (const o of r.wobble) { try { o.stop(); } catch (e) { /* ignore */ } } }
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    src.connect(r.input);
    // tape-like pitch wobble + a slow battery sag
    r.wobble = [];
    for (const [f, cents] of [[0.9, 7], [0.13, 14], [6.5, 2.5]]) {
      const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.value = cents; o.connect(g); g.connect(src.detune); o.start(); r.wobble.push(o);
    }
    src.start(0, Math.random() * Math.max(1, buf.duration - 20));
    r.src = src; this.radioStation = key;
  },
  // "Trocar de estação": steps the dial to the next embedded track, with a burst of static in between.
  radioTune() {
    const next = nextRadioStation(this.radioStation, Object.keys(this.tracks));
    if (!next) return null;
    if (this.ctx) { this.noise(0.08, 0.35, 1800, 'bandpass', 1.2, 0, null); this.tone(1400, 0.04, 'square', 0.04); }
    if (this.radio) this.radioPlay(next.key); else this.radioStation = next.key;
    return next;
  },
  radioToggle() {
    this.radioOn = !this.radioOn;
    if (this.ctx) { this.noise(0.03, 0.2, 2500, 'bandpass', 2, 0, null); this.tone(this.radioOn ? 900 : 500, 0.05, 'square', 0.05); }
    return this.radioOn;
  },
  // Called every frame: loudness follows distance, stereo follows the radio's place on screen.
  updateRadio(dt, listener, spot, active) {
    const r = this.radio; if (!this.ctx || !r) return;
    const t = this.ctx.currentTime, d = Math.hypot(listener.x - spot.x, listener.z - spot.z), prox = radioProximity(d);
    const target = active && this.radioOn && !settings.muted ? prox * 0.85 * volumeCurve(settings.music) * 1.6 : 0;
    r.g.gain.setTargetAtTime(target, t, 0.12);
    r.lp.frequency.setTargetAtTime(1700 + 1500 * prox, t, 0.2);
    if (r.pan) r.pan.pan.setTargetAtTime(clamp((spot.x - camTarget.x) / 16, -0.8, 0.8), t, 0.1);
    r.an.getByteTimeDomainData(r.buf);
    let sum = 0; for (let i = 0; i < r.buf.length; i++) { const v = (r.buf[i] - 128) / 128; sum += v * v; }
    this.radioLevel = damp(this.radioLevel, active && this.radioOn ? Math.min(1, Math.sqrt(sum / r.buf.length) * 2.6) : 0, 14, dt);
    // random speaker crackle
    r.crackleT -= dt;
    if (r.crackleT <= 0 && target > 0.02) { r.crackleT = rand(0.25, 1.6); this.noise(rand(0.006, 0.03), rand(0.12, 0.4), rand(2500, 6000), 'highpass', 1, 0, this.radioBus); }
  },
  // ---- Pool Party: the Japa track (tracks.pool, assets/audio/game/pool.mp3) loops through the whole phase 2 ----
  setPool(on) {
    if (!this.ctx || !this.tracks.pool) on = false;
    if (on === !!this.poolTrack) return;
    const t = this.ctx.currentTime;
    if (on) {
      const src = this.ctx.createBufferSource(); src.buffer = this.tracks.pool; src.loop = true;
      const g = this.ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 1.2);
      src.connect(g); g.connect(this.trackG); src.start(t);
      this.poolTrack = { src, g };
    } else {
      const { src, g } = this.poolTrack; this.poolTrack = null;
      g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t); g.gain.linearRampToValueAtTime(0, t + 1.2);
      try { src.stop(t + 1.3); } catch (e) { /* already stopped */ }
    }
  },
  // ---- combat music: random bar-aligned excerpts of "Mi Nombre Es Jorge" ----
  setCombat(on, boss = false) {
    if (!this.tracks.combate) { if (on !== this.combatOn) this.setMood(on ? (boss ? 'boss' : 'run') : 'calm'); this.combatOn = on; return; }
    if (on === this.combatOn) return;
    this.combatOn = on;
    if (on) { this.recent = []; this.jumpAt = 0; this.startSegment(this.ctx.currentTime + 0.05, pickExcerpt(this.tracks.combate.duration, this.recent), 0.9, true); }
    else this.stopCombat();
  },
  startSegment(at, ex, fade, first = false) {
    const c = this.ctx, buf = this.tracks.combate, cfg = COMBAT_TRACK, bar = 240 / cfg.bpm;
    const src = c.createBufferSource(); src.buffer = buf;
    const g = c.createGain(); src.connect(g); g.connect(this.trackG);
    g.gain.setValueAtTime(0, at);
    if (first) g.gain.linearRampToValueAtTime(1, at + fade);
    else { const n = 24, up = new Float32Array(n); for (let i = 0; i < n; i++) up[i] = Math.sin(i / (n - 1) * Math.PI / 2); g.gain.setValueCurveAtTime(up, at, fade); }
    src.start(at, ex.start, ex.length);
    this.recent.push(ex.bar); if (this.recent.length > 5) this.recent.shift();
    const old = this.cur;
    if (old) {
      const n = 24, down = new Float32Array(n); for (let i = 0; i < n; i++) down[i] = Math.cos(i / (n - 1) * Math.PI / 2);
      old.g.gain.cancelScheduledValues(at); old.g.gain.setValueCurveAtTime(down, at, fade);
      try { old.src.stop(at + fade + 0.05); } catch (e) { /* already stopped */ }
    }
    this.cur = { src, g, t0: at, start: ex.start, switchAt: at + cfg.segBars * bar };
    this.jumpAt = 0;
  },
  stopCombat() {
    const c = this.cur; this.cur = null; if (!c) return;
    const t = this.ctx.currentTime;
    c.g.gain.cancelScheduledValues(t); c.g.gain.setValueAtTime(Math.max(0.0001, c.g.gain.value), t); c.g.gain.linearRampToValueAtTime(0, t + 1.3);
    try { c.src.stop(t + 1.4); } catch (e) { /* ignore */ }
  },
  // A new wave: switch to another excerpt on the next beat so the fight "changes gear".
  combatJump() {
    if (!this.combatOn || !this.cur || !this.tracks.combate) return;
    const t = this.ctx.currentTime, beat = 60 / COMBAT_TRACK.bpm, pos = this.cur.start + (t + 0.12 - this.cur.t0);
    const k = Math.ceil((pos - COMBAT_TRACK.phase) / beat), at = this.cur.t0 + (COMBAT_TRACK.phase + k * beat - this.cur.start);
    this.jumpAt = Math.min(this.cur.switchAt, at);
  },
  runCombatSchedule() {
    const cur = this.cur; if (!cur || !this.combatOn) return;
    const now = this.ctx.currentTime, due = this.jumpAt || cur.switchAt;
    if (now + 0.12 < due) return;
    const cfg = COMBAT_TRACK, beat = 60 / cfg.bpm, T = Math.max(due, now + 0.02);
    const kk = Math.round((cur.start + (T - cur.t0) - cfg.phase) / beat), inBar = ((kk % 4) + 4) % 4;
    this.startSegment(T, pickExcerpt(this.tracks.combate.duration, this.recent, Math.random, cfg, inBar), cfg.fade);
  },
  applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.trackG.gain.setTargetAtTime(volumeCurve(settings.music) * 0.95, t, 0.03);
    this.master.gain.setTargetAtTime(settings.muted ? 0 : volumeCurve(settings.master) * 0.9, t, 0.03);
    this.sfxG.gain.setTargetAtTime(volumeCurve(settings.sfx), t, 0.03);
    this.musG.gain.setTargetAtTime(volumeCurve(settings.music) * 0.5, t, 0.03);
  },
  toggleMute() { settings.muted = !settings.muted; saveSettings(); return settings.muted; },
  setMood(mood) { this.nextMood = mood; },
  // Menus muffle the music; big moments briefly duck it so the sfx punch through.
  setMuffle(on) { if (this.ctx) this.musFilter.frequency.setTargetAtTime(on ? 650 : 18000, this.ctx.currentTime, 0.08); },
  // How deep the hero is in the pool (0 = surface, 1 = floor): music, sfx and radio all get muffled and quieter.
  setDepth(k) {
    k = Math.max(0, Math.min(1, k || 0));
    if (!this.ctx || Math.abs(k - this.depth) < 0.005) return;
    this.depth = k; const t = this.ctx.currentTime;
    this.water.frequency.setTargetAtTime(18000 * Math.pow(UNDERWATER_AUDIO.cutoff / 18000, k), t, 0.05);
    this.waterG.gain.setTargetAtTime(1 - (1 - UNDERWATER_AUDIO.level) * k, t, 0.05);
  },
  duck(amount = 0.45, hold = 0.35) {
    if (!this.ctx) return; const g = this.musDuck.gain, t = this.ctx.currentTime;
    g.cancelScheduledValues(t); g.setTargetAtTime(amount, t, 0.02); g.setTargetAtTime(1, t + hold, 0.25);
  },
  tone(f, dur, type = 'square', vol = 0.15, slide = 1, t0 = 0, dest = null) {
    const c = this.ctx; const t = t0 || c.currentTime;
    if (!dest) f *= this._pitch;
    const o = c.createOscillator(), g = c.createGain(); o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (slide !== 1) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this._dest || this.sfxG); o.start(t); o.stop(t + dur + 0.05);
  },
  noise(dur, vol = 0.2, freq = 1000, type = 'bandpass', q = 1, t0 = 0, dest = null, sweep = 1) {
    const c = this.ctx; const t = t0 || c.currentTime;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq * (dest ? 1 : this._pitch), t);
    if (sweep !== 1) f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * sweep), t + dur);
    f.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || this._dest || this.sfxG); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  },
  // name: sound id; x: optional world x for stereo placement; opts.pitch overrides the random pitch variation.
  sfx(name, x, opts = {}) {
    if (netSfx(name, x)) return;
    if (!this.ctx || settings.muted) return;
    // battle royale: what happens across the map is not heard
    if (br.active && x != null && Math.abs(x - camTarget.x) > 34) return;
    const now = this.ctx.currentTime;
    const gap = opts.gap ?? 0.035;
    if (this.last[name] && now - this.last[name] < gap) return;
    this.last[name] = now;
    let panner = null;
    if (x !== undefined && x !== null && this.ctx.createStereoPanner) {
      panner = this.ctx.createStereoPanner(); panner.pan.value = clamp((x - camTarget.x) / 15, -0.75, 0.75); panner.connect(this.sfxG);
      setTimeout(() => panner.disconnect(), 2500);
    }
    this._dest = panner; this._pitch = opts.pitch ?? rand(0.95, 1.05);
    try { this.play(name, now); } finally { this._dest = null; this._pitch = 1; }
  },
  play(name, now) {
    switch (name) {
      case 'swing': this.noise(0.13, 0.22, 1300, 'bandpass', 1.4, 0, null, 3); break;
      case 'swingHeavy': this.noise(0.2, 0.3, 700, 'bandpass', 1.2, 0, null, 3.5); this.tone(180, 0.12, 'triangle', 0.08, 0.5); break;
      case 'hit': this.tone(170, 0.09, 'sine', 0.32, 0.45); this.noise(0.05, 0.22, 2600, 'highpass', 0.8); this.tone(rand(420, 520), 0.05, 'square', 0.05, 0.6); break;
      case 'crit': this.tone(140, 0.14, 'sine', 0.38, 0.4); this.noise(0.08, 0.28, 3200, 'highpass'); this.tone(1320, 0.18, 'triangle', 0.09, 1.5); this.tone(1980, 0.22, 'sine', 0.05, 1.2, now + 0.03); break;
      case 'kill': this.tone(520, 0.12, 'square', 0.06, 2.1); this.noise(0.14, 0.18, 1600, 'bandpass', 0.9, 0, null, 0.4); this.tone(95, 0.16, 'sine', 0.3, 0.5); break;
      case 'kick': this.tone(150, 0.12, 'sine', 0.45, 0.4); this.noise(0.05, 0.2, 1500); break;
      case 'shoot': this.tone(rand(600, 720), 0.06, 'triangle', 0.12, 0.5); this.noise(0.04, 0.08, 3000, 'highpass'); break;
      case 'eshoot': this.tone(rand(380, 440), 0.08, 'square', 0.05, 0.6); this.noise(0.06, 0.1, 1800, 'bandpass', 1.5); break;
      case 'spray': this.noise(0.09, 0.1, 4500, 'highpass'); break;
      case 'dash': this.noise(0.2, 0.26, 420, 'bandpass', 0.9, 0, null, 5); this.tone(260, 0.12, 'sine', 0.05, 2); break;
      case 'hurt': this.tone(240, 0.24, 'sawtooth', 0.16, 0.45); this.tone(120, 0.2, 'sine', 0.35, 0.5); this.noise(0.12, 0.2, 900, 'lowpass'); break;
      case 'die': this.tone(rand(500, 620), 0.15, 'square', 0.07, 2.2); this.noise(0.15, 0.12, 1200); break;
      case 'boom': this.tone(85, 0.5, 'sine', 0.55, 0.28); this.noise(0.45, 0.38, 900, 'lowpass', 0.7, 0, null, 0.25); this.noise(0.08, 0.2, 3000, 'highpass'); break;
      case 'pickup': [660, 880, 1320].forEach((f, i) => this.tone(f, 0.12, 'triangle', 0.12, 1, now + i * 0.06)); break;
      case 'coin': this.tone(1300, 0.06, 'square', 0.06); this.tone(1750, 0.14, 'square', 0.06, 1, now + 0.06); break;
      case 'coinPick': this.tone(1600 + rand(0, 300), 0.07, 'triangle', 0.07, 1.2); break;
      case 'door': this.tone(200, 0.35, 'triangle', 0.18, 1.5); this.tone(300, 0.35, 'triangle', 0.13, 1.5, now + 0.12); break;
      case 'boon': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.12, 1, now + i * 0.07)); this.tone(2093, 0.5, 'sine', 0.03, 1, now + 0.28); break;
      case 'splash': this.noise(0.25, 0.28, 1500, 'bandpass', 0.6, 0, null, 0.4); break;
      case 'bark': this.tone(320, 0.1, 'sawtooth', 0.16, 0.6); this.tone(280, 0.12, 'sawtooth', 0.14, 0.6, now + 0.14); this.noise(0.08, 0.1, 900, 'bandpass', 2); break;
      case 'growl': this.tone(78, 0.7, 'sawtooth', 0.12, 1.15); this.noise(0.7, 0.12, 300, 'lowpass', 1, 0, null, 1.4); break;
      case 'coo': this.tone(430, 0.14, 'sine', 0.06, 0.8); break;
      case 'spin': this.noise(0.35, 0.12, 900, 'bandpass', 3, 0, null, 1.8); break;
      case 'deny': this.tone(150, 0.15, 'square', 0.09); this.tone(110, 0.15, 'square', 0.07, 1, now + 0.08); break;
      case 'stun': this.tone(1200, 0.25, 'triangle', 0.09, 0.5); break;
      case 'engine': this.tone(82, 0.36, 'sawtooth', 0.12, 1.8); this.tone(164, 0.28, 'triangle', 0.05, 1.35); break;
      case 'sonar': this.tone(660, 0.28, 'sine', 0.13, 0.55); this.tone(990, 0.36, 'sine', 0.07, 0.7, now + 0.08); break;
      // electric guitar: a distorted power chord (root, fifth, octave on saw + square, slightly detuned so it beats)
      // with a crunchy pick attack and a low rumble from the amp; `pitch` moves the chord along the riff.
      case 'eguitar': [82.4, 123.5, 164.8].forEach((f, i) => { this.tone(f, 0.62, 'sawtooth', 0.075, 0.985, now + i * 0.012); this.tone(f * 1.006, 0.56, 'square', 0.04, 0.985, now + i * 0.012); }); this.noise(0.07, 0.16, 2400, 'bandpass', 1.1); this.noise(0.5, 0.05, 420, 'lowpass', 0.8); break;
      case 'feedback': this.tone(1318, 1.0, 'sawtooth', 0.035, 1.5); this.tone(2637, 0.9, 'sine', 0.03, 1.5, now + 0.1); break;
      case 'guitar': [196, 247, 294, 392].forEach((f, i) => this.tone(f, 0.38, 'triangle', 0.08, 0.72, now + i * 0.025)); this.noise(0.24, 0.05, 1700, 'bandpass', 1.1); break;
      case 'whistle': this.tone(1550, 0.42, 'sine', 0.12, 1.12); this.tone(2050, 0.34, 'sine', 0.07, 0.92, now + 0.04); break;
      case 'bleep': this.tone(1000, 0.62, 'sine', 0.18); break;
      case 'gasp': this.noise(0.55, 0.15, 820, 'bandpass', 0.9, 0, null, 0.45); this.tone(330, 0.4, 'triangle', 0.06, 0.62); break;
      case 'redcard': this.tone(1550, 0.9, 'sine', 0.13, 1.04); this.tone(2080, 0.75, 'sine', 0.06, 0.98, now + 0.03); this.noise(0.4, 0.05, 3000, 'bandpass', 2); break;
      case 'kpop': [659, 784, 988, 1175, 988, 1318].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.09, 1, now + i * 0.075)); break;
      case 'honey': this.noise(0.16, 0.12, 360, 'lowpass', 2, 0, null, 2.2); this.tone(230, 0.13, 'sine', 0.09, 0.62); break;
      case 'punch': this.tone(115, 0.11, 'sine', 0.32, 0.42); this.noise(0.055, 0.15, 1100, 'bandpass', 1.6); break;
      case 'can': this.tone(520, 0.26, 'triangle', 0.11, 0.32); this.noise(0.16, 0.1, 2600, 'bandpass', 1.2, 0, null, 0.5); break;
      case 'skate': this.noise(0.16, 0.16, 2100, 'bandpass', 0.7, 0, null, 0.42); this.tone(310, 0.09, 'triangle', 0.09, 1.7); break;
      case 'crash': this.noise(0.22, 0.32, 2600, 'highpass', 0.8, 0, null, 0.5); this.tone(180, 0.08, 'sine', 0.25, 0.5); for (let i = 0; i < 4; i++) this.tone(rand(1800, 3400), 0.07, 'triangle', 0.05, 0.9, now + 0.03 + i * rand(0.02, 0.05)); break;
      case 'wood': this.tone(140, 0.1, 'triangle', 0.3, 0.6); this.noise(0.16, 0.28, 700, 'bandpass', 1.4, 0, null, 0.5); this.noise(0.05, 0.15, 3000, 'highpass'); break;
      case 'heal': [523, 784, 1046].forEach((f, i) => this.tone(f, 0.25, 'sine', 0.13, 1, now + i * 0.08)); break;
      case 'spawn': this.noise(0.22, 0.09, 600, 'bandpass', 1.2, 0, null, 3); this.tone(220, 0.16, 'sine', 0.05, 1.8); break;
      case 'wave': this.tone(90, 0.3, 'sine', 0.4, 0.5); this.noise(0.18, 0.18, 1400, 'bandpass', 1.2); [392, 523].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.08, 1, now + 0.08 + i * 0.09)); break;
      case 'clear': [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.1, 1, now + i * 0.08)); this.noise(0.6, 0.05, 6000, 'highpass', 1, now + 0.3); break;
      case 'ready': this.tone(880, 0.16, 'triangle', 0.1); this.tone(1318, 0.3, 'triangle', 0.1, 1, now + 0.09); this.tone(1760, 0.4, 'sine', 0.05, 1, now + 0.18); break;
      case 'power': this.tone(110, 0.6, 'sawtooth', 0.12, 2.2); this.noise(0.5, 0.18, 400, 'bandpass', 1, 0, null, 6); [523, 784, 1046].forEach((f, i) => this.tone(f, 0.35, 'square', 0.04, 1, now + 0.15 + i * 0.05)); break;
      case 'bossIntro': this.tone(55, 1.4, 'sawtooth', 0.14, 1); this.tone(82.4, 1.4, 'sawtooth', 0.1, 1); this.noise(1.2, 0.12, 200, 'lowpass', 1, 0, null, 3); this.tone(110, 0.5, 'sine', 0.4, 0.5, now + 0.9); break;
      case 'heart': this.tone(62, 0.12, 'sine', 0.4, 0.7); this.tone(58, 0.12, 'sine', 0.3, 0.7, now + 0.16); break;
      case 'ui': this.tone(880, 0.05, 'triangle', 0.07, 1.2); break;
      // cartoon spring: a sine that wobbles down an octave with a soft thump, and a slow rubbery creak for the stretch
      case 'boing': this.tone(620, 0.3, 'sine', 0.14, 0.45); this.tone(930, 0.22, 'triangle', 0.05, 0.5, now + 0.02); this.tone(1240, 0.14, 'sine', 0.04, 0.55, now + 0.04); this.tone(150, 0.08, 'sine', 0.2, 0.6); break;
      case 'creak': this.noise(0.09, 0.07, 700, 'bandpass', 8, 0, null, 1.3); this.tone(rand(170, 230), 0.08, 'sawtooth', 0.025, 1.15); break;
      case 'hover': this.tone(1320, 0.03, 'sine', 0.035); break;
      case 'select': this.tone(660, 0.07, 'triangle', 0.09); this.tone(990, 0.12, 'triangle', 0.09, 1, now + 0.05); break;
      case 'back': this.tone(660, 0.06, 'triangle', 0.08); this.tone(440, 0.1, 'triangle', 0.08, 1, now + 0.05); break;
      case 'win': [523, 659, 784, 1046, 784, 1046].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.14, 1, now + i * 0.13)); break;
      case 'whip': this.noise(0.07, 0.32, 3400, 'highpass', 1.4); this.tone(1900, 0.05, 'square', 0.06, 0.45); break;
      case 'reel': for (let i = 0; i < 6; i++) this.tone(2300 + i * 40, 0.022, 'square', 0.045, 1, now + i * 0.045); break;
      case 'pizza': this.noise(0.5, 0.16, 600, 'bandpass', 1.6, 0, null, 3.2); [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.09, 1, now + 0.05 + i * 0.06)); break;
      case 'quack': this.tone(520, 0.12, 'sawtooth', 0.08, 0.7); this.tone(470, 0.1, 'square', 0.05, 0.8, now + 0.09); break;
      case 'squeak': this.tone(1300, 0.16, 'sine', 0.08, 1.6); break;
      case 'dive': this.noise(0.4, 0.28, 900, 'lowpass', 0.8, 0, null, 0.3); this.tone(260, 0.3, 'sine', 0.12, 0.5); break;
      case 'surface': this.noise(0.25, 0.22, 1600, 'bandpass', 0.8, 0, null, 2.2); this.tone(330, 0.18, 'sine', 0.08, 1.6); break;
      case 'bubble': [700, 950, 1250].forEach((f, i) => this.tone(f, 0.08, 'sine', 0.09, 1.5, now + i * 0.05)); break;
      case 'bass': this.tone(55, 0.5, 'sine', 0.55, 0.6); this.tone(110, 0.35, 'square', 0.07, 0.5); break;
      case 'warp': [523, 659, 784, 1046, 1318, 1568, 2093].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.07, 1.02, now + i * 0.09)); this.tone(180, 1.3, 'sine', 0.1, 4.5); this.noise(1.2, 0.06, 900, 'bandpass', 1.2, 0, null, 5); break;
      case 'warpZip': this.tone(660, 0.35, 'square', 0.06, 3.5); this.noise(0.4, 0.22, 2400, 'highpass', 1, 0, null, 3); this.tone(1760, 0.5, 'sine', 0.07, 1.5, now + 0.08); break;
      case 'materialize': [2093, 1568, 1318, 1046].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.07, 0.98, now + i * 0.06)); this.noise(0.45, 0.12, 1800, 'bandpass', 1, 0, null, 0.3); this.tone(392, 0.4, 'sine', 0.12, 1.5, now + 0.2); break;
      case 'zap': this.noise(0.18, 0.2, 4200, 'highpass', 1.2); this.tone(1800, 0.15, 'sawtooth', 0.06, 0.4); break;
      case 'chomp': this.tone(140, 0.18, 'square', 0.22, 0.4); this.noise(0.12, 0.3, 700, 'bandpass', 1.4); break;
      case 'kiss': this.tone(900, 0.1, 'sine', 0.1, 1.8); this.tone(1300, 0.12, 'sine', 0.08, 0.8, now + 0.08); break;
      // hero power activation cinematic
      case 'introCharge': this.tone(110, 1.15, 'sawtooth', 0.05, 4); this.tone(220, 1.15, 'sine', 0.08, 4); this.noise(1.1, 0.12, 260, 'bandpass', 2.2, 0, null, 14); [1046, 1318, 1568, 2093].forEach((f, i) => this.tone(f, 0.12, 'triangle', 0.035, 1, now + 0.6 + i * 0.12)); break;
      case 'cutin': this.tone(90, 0.3, 'sine', 0.35, 0.5); this.noise(0.26, 0.28, 2600, 'bandpass', 1.6, 0, null, 3); this.tone(1568, 0.4, 'triangle', 0.06, 1, now + 0.03); this.tone(2349, 0.5, 'sine', 0.04, 1, now + 0.08); break;
      case 'release': this.tone(70, 0.6, 'sine', 0.5, 0.35); this.noise(0.5, 0.3, 1200, 'lowpass', 0.8, 0, null, 0.3); [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.5, 'sawtooth', 0.03, 1, now + i * 0.012)); this.noise(0.6, 0.06, 6000, 'highpass', 1, now + 0.05); break;
      case 'hop': this.tone(300, 0.22, 'square', 0.06, 2.6); break;
      case 'keyfob': this.tone(2200, 0.06, 'square', 0.05); this.tone(2200, 0.07, 'square', 0.05, 1, now + 0.09); break;
      // Luigi, Shadow Pedro and Matheus
      case 'fireball': this.tone(880, 0.12, 'square', 0.05, 0.45); this.noise(0.14, 0.12, 1400, 'bandpass', 1.2, 0, null, 0.5); break;
      case 'fire': this.noise(0.45, 0.16, 500, 'bandpass', 0.8, 0, null, 2.5); [0, 0.07, 0.15, 0.24].forEach((d) => this.noise(0.03, 0.1, 3500, 'highpass', 1, now + d + rand(0, 0.03))); break;
      case 'glass': [2637, 3136, 3951].forEach((f, i) => this.tone(f * rand(0.97, 1.03), 0.18, 'triangle', 0.05, 0.9, now + i * 0.02)); this.noise(0.25, 0.22, 5000, 'highpass', 1.2); break;
      case 'shell': this.tone(330, 0.08, 'square', 0.09, 0.6); this.noise(0.2, 0.14, 2200, 'bandpass', 2, 0, null, 0.5); break;
      case 'bsod': [880, 660].forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.12, 1, now + i * 0.16)); this.tone(220, 0.9, 'sawtooth', 0.05, 0.25, now + 0.3); this.noise(0.9, 0.05, 2000, 'bandpass', 0.6, now + 0.3); break;
      case 'glitch': for (let i = 0; i < 8; i++) this.tone(rand(200, 2400), 0.035, 'square', 0.05, rand(0.5, 2), now + i * 0.03); this.noise(0.25, 0.14, 3000, 'bandpass', 3, 0, null, 0.3); break;
      case 'sunray': [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.7, 'sine', 0.04, 1.01, now + i * 0.04)); this.noise(0.6, 0.035, 7000, 'highpass', 1); break;
      case 'lose': [440, 392, 330, 262].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.14, 1, now + i * 0.2)); break;
    }
  },
  // Only the real tracks play: the synthesized cumbia loop was removed. This just keeps the combat excerpts in time.
  schedule() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.runCombatSchedule();
  },
};
