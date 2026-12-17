'use strict';
// Shared toy kit: one portrait canvas (400x720 logical), touch, soft sounds, puffs, cartoon guys.
const K = (() => {
  const [W, H] = window.KIT_SIZE || [400, 720], OUT = '#1d1b2a';
  const K = { W, H, OUT, time: 0, dt: 0, over: null, bg: '#2b3a2a' };
  const cv = document.createElement('canvas');
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  K.ctx = ctx;
  let s = 1, ox = 0, oy = 0, dpr = 1;
  function fit() {
    dpr = Math.min(3, window.devicePixelRatio || 1);
    const w = innerWidth, h = innerHeight;
    // phones: keep the game below the app's top bar, which sits over the page
    const top = window.KIT_TOP && matchMedia('(pointer: coarse)').matches ? window.KIT_TOP : 0;
    s = Math.min(w / W, (h - top) / H); ox = (w - W * s) / 2; oy = top + (h - top - H * s) / 2;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
  }
  addEventListener('resize', fit); fit();

  // ---------- input ----------
  const P = { down: false, x: 0, y: 0, sx: 0, sy: 0, t0: 0, pressed: false, released: false, id: null };
  K.P = P;
  const loc = e => [(e.clientX - ox) / s, (e.clientY - oy) / s];
  K.taps = []; K.ptrs = new Map(); // every finger on the screen, for two-thumb controls
  cv.addEventListener('pointerdown', e => {
    K.taps.push(loc(e)); { const [x, y] = loc(e); K.ptrs.set(e.pointerId, { x, y, sx: x, sy: y }); try { cv.setPointerCapture(e.pointerId); } catch (_) {} }
    if (P.down) return;
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    unlockAudio();
    const [x, y] = loc(e);
    if (!K.noBack && x < 52 && y < 52) { location.href = 'index.html'; return; }
    P.down = true; P.x = P.sx = x; P.y = P.sy = y; P.t0 = K.time; P.pressed = true; P.id = e.pointerId;
  });
  cv.addEventListener('pointermove', e => { const q = K.ptrs.get(e.pointerId); if (q) [q.x, q.y] = loc(e); if (e.pointerId !== P.id) return; const [x, y] = loc(e); P.x = x; P.y = y; });
  const up = e => { K.ptrs.delete(e.pointerId); if (e.pointerId !== P.id || !P.down) return; const [x, y] = loc(e); P.x = x; P.y = y; P.down = false; P.released = true; P.id = null; };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);

  // ---------- sound (soft) ----------
  let ac = null, noiseBuf = null, recent = 0, recentT = 0;
  function unlockAudio() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.4, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (_) { ac = null; }
  }
  function budget() {
    if (!ac) return false;
    const t = performance.now();
    if (t - recentT > 90) { recentT = t; recent = 0; }
    return ++recent <= 6;
  }
  K.tone = (f, d = 0.1, type = 'sine', v = 0.06, f2) => {
    if (!budget()) return;
    try {
      const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + d);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(v, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + 0.03);
    } catch (_) {}
  };
  K.thud = (v = 0.12, cut = 500, d = 0.18) => {
    if (!budget()) return;
    try {
      const t = ac.currentTime, n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      n.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.value = cut;
      g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      n.connect(f).connect(g).connect(ac.destination); n.start(t); n.stop(t + d + 0.02);
    } catch (_) {}
  };
  K.sfx = {
    pop: () => { K.tone(520, 0.09, 'triangle', 0.05, 900); },
    poof: () => { K.thud(0.07, 1400, 0.14); K.tone(300, 0.12, 'sine', 0.04, 120); },
    bonk: () => { K.thud(0.16, 380, 0.2); K.tone(160, 0.12, 'triangle', 0.06, 90); },
    hit: () => { K.thud(0.06, 900, 0.07); },
    boom: () => { K.thud(0.22, 260, 0.45); K.tone(110, 0.35, 'sine', 0.07, 40); },
    whoosh: () => { K.thud(0.04, 2400, 0.16); },
    yay: () => { K.tone(523, 0.12, 'triangle', 0.05); setTimeout(() => K.tone(659, 0.12, 'triangle', 0.05), 110); setTimeout(() => K.tone(784, 0.22, 'triangle', 0.05), 220); },
    aww: () => { K.tone(392, 0.2, 'triangle', 0.05, 330); setTimeout(() => K.tone(330, 0.35, 'triangle', 0.05, 250), 200); },
    baa: (hi) => { K.tone(hi ? 430 : 300, 0.22, 'sawtooth', 0.018, hi ? 380 : 260); },
    tick: () => { K.tone(880, 0.04, 'square', 0.02); },
  };

  // ---------- helpers ----------
  K.rand = (a, b) => a + Math.random() * (b - a);
  K.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  K.dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  K.pick = a => a[Math.floor(Math.random() * a.length)];
  K.rng = seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  K.shade = (hex, amt) => {
    const n = parseInt(hex.slice(1), 16);
    const f = c => Math.round(K.clamp(amt > 0 ? c + (255 - c) * amt : c * (1 + amt), 0, 255));
    return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map(v => v.toString(16).padStart(2, '0')).join('');
  };
  const ell = (c, x, y, rx, ry) => { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, 6.2832); };
  K.ell = ell;
  K.rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  K.text = (c, t, x, y, size, col = '#fff', align = 'center') => {
    c.font = `${size}px "Lilita One", system-ui, sans-serif`;
    c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.lineWidth = Math.max(3, size * 0.2); c.strokeStyle = OUT; c.strokeText(t, x, y);
    c.fillStyle = col; c.fillText(t, x, y);
  };
  K.layerQ = () => Math.max(1, Math.min(4, Math.ceil(s * dpr))); // pre-drawn layers match the real screen sharpness
  K.layer = fn => {
    const q = K.layerQ(), l = document.createElement('canvas'); l.width = W * q; l.height = H * q;
    const c = l.getContext('2d'); c.scale(q, q); fn(c); return l;
  };
  K.paintGrass = (c, base, seed = 7) => {
    const r = K.rng(seed);
    c.fillStyle = base; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 34; i++) {
      c.globalAlpha = 0.12 + r() * 0.1;
      c.fillStyle = r() < 0.5 ? K.shade(base, -0.18) : K.shade(base, 0.12);
      ell(c, r() * W, r() * H, 30 + r() * 70, 18 + r() * 40); c.fill();
    }
    c.globalAlpha = 0.5; c.strokeStyle = K.shade(base, -0.3); c.lineWidth = 1.4; c.lineCap = 'round';
    for (let i = 0; i < 420; i++) {
      const x = r() * W, y = r() * H, h = 3 + r() * 4;
      c.beginPath(); c.moveTo(x - 2, y - h); c.lineTo(x, y); c.lineTo(x + 2.2, y - h * 0.9); c.stroke();
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 26; i++) {
      const x = r() * W, y = r() * H;
      c.fillStyle = r() < 0.5 ? '#fff6d8' : '#ffd84a';
      for (let k = 0; k < 4; k++) { ell(c, x + Math.cos(k * 1.57) * 2.2, y + Math.sin(k * 1.57) * 2.2, 1.8, 1.8); c.fill(); }
      c.fillStyle = '#e08a2a'; ell(c, x, y, 1.3, 1.3); c.fill();
    }
  };

  K.hit = (x, y, w, h) => P.pressed && P.sx >= x && P.sx <= x + w && P.sy >= y && P.sy <= y + h;
  K.button = (c, x, y, w, h, label, col = '#ffd84a', size = 24, on = true) => {
    const held = on && P.down && P.sx >= x && P.sx <= x + w && P.sy >= y && P.sy <= y + h, d = held ? 4 : 0;
    c.globalAlpha = on ? 1 : 0.5;
    c.fillStyle = OUT; K.rr(c, x, y + 6, w, h, 16); c.fill();
    c.fillStyle = col; c.strokeStyle = OUT; c.lineWidth = 4; K.rr(c, x, y + d, w, h, 16); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.35)'; K.rr(c, x + 8, y + d + 6, w - 16, h * 0.28, 8); c.fill();
    K.text(c, label, x + w / 2, y + d + h / 2 + 1, size, '#fff');
    c.globalAlpha = 1;
  };
  K.clearHint = () => { hint = null; };

  // ---------- cartoon guy ----------
  // o: x,y (feet), z, r, col, face, sq, look (-1..1), t, walk, hat, wool, alpha
  K.guy = (c, o) => {
    const r = o.r, z = o.z || 0, sq = o.sq || 0;
    c.globalAlpha = (o.alpha ?? 1) * 0.28; c.fillStyle = '#10200c';
    const sh = 1 - Math.min(z, 160) / 260;
    ell(c, o.x, o.y, r * 0.95 * sh, r * 0.38 * sh); c.fill();
    c.globalAlpha = o.alpha ?? 1;
    c.save(); c.translate(o.x, o.y - z); c.scale(1 + sq, 1 - sq);
    const t = o.t || 0, step = o.walk ? Math.sin(t * 16) : 0, bob = o.walk ? Math.abs(step) * r * 0.12 : 0;
    // feet
    c.fillStyle = OUT;
    ell(c, -r * 0.42, -r * 0.12 - Math.max(0, step) * r * 0.25, r * 0.3, r * 0.2); c.fill();
    ell(c, r * 0.42, -r * 0.12 - Math.max(0, -step) * r * 0.25, r * 0.3, r * 0.2); c.fill();
    c.translate(0, -bob);
    const cy = -r * 0.95;
    c.lineWidth = Math.max(2, r * 0.17); c.strokeStyle = OUT;
    if (o.wool) {
      c.fillStyle = o.wool;
      for (let k = 0; k < 8; k++) { const a = k * 0.785; ell(c, Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.62, r * 0.42, r * 0.42); c.stroke(); }
      for (let k = 0; k < 8; k++) { const a = k * 0.785; ell(c, Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.62, r * 0.42, r * 0.42); c.fill(); }
      ell(c, 0, cy, r * 0.85, r * 0.75); c.fill();
      c.fillStyle = o.col; ell(c, 0, cy - r * 0.05, r * 0.62, r * 0.55); c.fill(); c.stroke();
    } else {
      c.fillStyle = o.col; ell(c, 0, cy, r, r * 0.95); c.fill(); c.stroke();
      c.fillStyle = K.shade(o.col, 0.35); ell(c, 0, cy + r * 0.32, r * 0.58, r * 0.42); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.35)'; ell(c, -r * 0.42, cy - r * 0.45, r * 0.22, r * 0.14); c.fill();
    }
    // hats
    const hat = o.hat;
    if (hat === 'band') {
      c.fillStyle = o.band || '#fff'; c.fillRect(-r * 0.92, cy - r * 0.62, r * 1.84, r * 0.26);
      c.beginPath(); c.moveTo(r * 0.85, cy - r * 0.5); c.lineTo(r * 1.35, cy - r * 0.75 + Math.sin(t * 9) * 2); c.lineTo(r * 1.3, cy - r * 0.3); c.closePath(); c.fill();
    } else if (hat === 'helmet') {
      c.fillStyle = '#b8c0cc'; c.beginPath(); c.arc(0, cy - r * 0.25, r * 0.98, Math.PI * 1.05, Math.PI * 1.95); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#8b93a0'; c.fillRect(-r * 0.12, cy - r * 1.3, r * 0.24, r * 0.4);
    } else if (hat === 'horn') {
      c.fillStyle = '#f4ead2';
      for (const sx of [-1, 1]) { c.beginPath(); c.moveTo(sx * r * 0.45, cy - r * 0.75); c.lineTo(sx * r * 0.85, cy - r * 1.45); c.lineTo(sx * r * 0.8, cy - r * 0.6); c.closePath(); c.fill(); c.stroke(); }
    } else if (hat === 'fuse') {
      c.strokeStyle = '#6b4a2a'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(r * 0.3, cy - r * 0.85); c.quadraticCurveTo(r * 0.6, cy - r * 1.5, r * 0.95, cy - r * 1.35); c.stroke();
      c.fillStyle = (t * 20 | 0) % 2 ? '#ffd23a' : '#ff7a2a'; ell(c, r * 0.95, cy - r * 1.35, 3.5, 3.5); c.fill();
    } else if (hat === 'crown') {
      c.fillStyle = '#ffcf3a'; c.beginPath(); c.moveTo(-r * 0.6, cy - r * 0.7); c.lineTo(-r * 0.6, cy - r * 1.3); c.lineTo(-r * 0.3, cy - r * 1.0); c.lineTo(0, cy - r * 1.4); c.lineTo(r * 0.3, cy - r * 1.0); c.lineTo(r * 0.6, cy - r * 1.3); c.lineTo(r * 0.6, cy - r * 0.7); c.closePath(); c.fill(); c.stroke();
    }
    // face
    const lk = (o.look || 0) * r * 0.14, face = o.face || 'o', ey = cy - r * 0.12;
    c.strokeStyle = OUT; c.lineWidth = Math.max(1.6, r * 0.12); c.lineCap = 'round';
    if (face === 'ow') {
      for (const sx of [-1, 1]) { c.beginPath(); c.moveTo(sx * r * 0.18 + lk, ey - r * 0.12); c.lineTo(sx * r * 0.42 + lk, ey); c.lineTo(sx * r * 0.18 + lk, ey + r * 0.12); c.stroke(); }
      c.fillStyle = OUT; ell(c, lk, ey + r * 0.42, r * 0.2, r * 0.24); c.fill();
    } else if (face === 'dizzy') {
      for (const sx of [-1, 1]) { c.beginPath(); c.arc(sx * r * 0.33 + lk, ey, r * 0.18, t * 10, t * 10 + 4.5); c.stroke(); }
      c.beginPath(); c.moveTo(-r * 0.2 + lk, ey + r * 0.45); c.quadraticCurveTo(lk, ey + r * 0.3, r * 0.2 + lk, ey + r * 0.45); c.stroke();
    } else {
      c.fillStyle = '#fff';
      for (const sx of [-1, 1]) { ell(c, sx * r * 0.33 + lk, ey, r * 0.25, r * 0.3); c.fill(); }
      c.fillStyle = OUT;
      for (const sx of [-1, 1]) { ell(c, sx * r * 0.33 + lk * 1.8, ey + r * 0.04, r * 0.12, r * 0.15); c.fill(); }
      if (face === 'grr') {
        for (const sx of [-1, 1]) { c.beginPath(); c.moveTo(sx * r * 0.58 + lk, ey - r * 0.38); c.lineTo(sx * r * 0.12 + lk, ey - r * 0.2); c.stroke(); }
        c.beginPath(); c.moveTo(-r * 0.22 + lk, ey + r * 0.48); c.lineTo(r * 0.22 + lk, ey + r * 0.44); c.stroke();
      } else if (face === 'yay') {
        c.fillStyle = '#7a2230'; c.beginPath(); c.arc(lk, ey + r * 0.32, r * 0.3, 0, Math.PI); c.closePath(); c.fill(); c.stroke();
      } else {
        c.fillStyle = OUT; ell(c, lk, ey + r * 0.44, r * 0.1, r * 0.12); c.fill();
      }
    }
    c.restore(); c.globalAlpha = 1;
  };

  // ---------- effects ----------
  const fx = [], texts = [];
  let shakeA = 0, freezeT = 0;
  K.puff = (x, y, col, n = 6, sp = 40, r = 6, up = 0) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.2832, v = sp * (0.35 + Math.random() * 0.65);
      fx.push({ k: 0, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - up, r: r * (0.6 + Math.random() * 0.7), life: 0, max: 0.35 + Math.random() * 0.4, col });
    }
  };
  K.bits = (x, y, col, n = 6, sp = 120) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.2832, v = sp * (0.4 + Math.random() * 0.6);
      fx.push({ k: 1, x, y, z: 4, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.5, vz: 160 + Math.random() * 200, r: 2 + Math.random() * 3, rot: Math.random() * 6, life: 0, max: 1.2, col });
    }
  };
  K.say = (x, y, t, col = '#fff', size = 22) => texts.push({ x, y, t, col, size, life: 0, max: 0.9 });
  K.shake = a => { shakeA = Math.max(shakeA, a); };
  K.freeze = t => { freezeT = Math.max(freezeT, t); };
  function updFx(dt) {
    for (let i = fx.length - 1; i >= 0; i--) {
      const p = fx[i]; p.life += dt;
      if (p.life > p.max) { fx.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.k === 0) { p.vx *= Math.pow(0.05, dt); p.vy *= Math.pow(0.05, dt); }
      else { p.z += p.vz * dt; p.vz -= 900 * dt; p.rot += dt * 8; if (p.z < 0) { p.z = 0; p.vz *= -0.35; p.vx *= 0.6; p.vy *= 0.6; } }
    }
    for (let i = texts.length - 1; i >= 0; i--) { const t = texts[i]; t.life += dt; if (t.life > t.max) texts.splice(i, 1); }
  }
  K.drawFx = c => {
    for (const p of fx) {
      const f = p.life / p.max;
      if (p.k === 0) { c.globalAlpha = (1 - f) * 0.85; c.fillStyle = p.col; ell(c, p.x, p.y, p.r * (1 + f * 1.4), p.r * (1 + f * 1.4)); c.fill(); }
      else { c.globalAlpha = Math.min(1, (1 - f) * 3); c.fillStyle = p.col; c.save(); c.translate(p.x, p.y - p.z); c.rotate(p.rot); c.fillRect(-p.r, -p.r, p.r * 2, p.r * 2); c.restore(); }
    }
    c.globalAlpha = 1;
  };
  K.drawTexts = c => {
    for (const t of texts) {
      const f = t.life / t.max, pop = f < 0.15 ? 0.6 + f / 0.15 * 0.6 : 1.2 - Math.min(0.2, (f - 0.15));
      c.globalAlpha = f > 0.7 ? (1 - f) / 0.3 : 1;
      c.save(); c.translate(t.x, t.y - f * 30); c.scale(pop, pop); K.text(c, t.t, 0, 0, t.size, t.col); c.restore();
    }
    c.globalAlpha = 1;
  };

  // ---------- hint bubble ----------
  let hint = null;
  K.hint = (t, x = W / 2, y = H - 150) => { hint = { t, x, y, a: 0, on: true }; };
  K.hintOff = () => { if (hint) hint.on = false; };
  function drawHint(c, dt) {
    if (!hint) return;
    hint.a = K.clamp(hint.a + (hint.on ? dt * 3 : -dt * 3), 0, 1);
    if (!hint.on && hint.a <= 0) { hint = null; return; }
    c.globalAlpha = hint.a;
    c.font = '20px "Lilita One", system-ui, sans-serif';
    const w = c.measureText(hint.t).width + 32, y = hint.y + Math.sin(K.time * 4) * 3;
    c.fillStyle = '#fffaf0'; c.strokeStyle = OUT; c.lineWidth = 3;
    K.rr(c, hint.x - w / 2, y - 20, w, 40, 14); c.fill(); c.stroke();
    c.fillStyle = OUT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(hint.t, hint.x, y + 1);
    c.globalAlpha = 1;
  }

  // ---------- play counter (read by index.html) ----------
  let name = '';
  function stat(k) {
    try {
      const all = JSON.parse(localStorage.getItem('toybox') || '{}');
      all[name] = all[name] || { plays: 0, again: 0 };
      all[name][k]++;
      localStorage.setItem('toybox', JSON.stringify(all));
    } catch (_) {}
  }

  // ---------- loop ----------
  let game = null, last = 0;
  function restart() { K.over = null; K.time = 0; fx.length = 0; texts.length = 0; game.reset(); }
  K.end = (title, sub, win) => {
    if (K.over) return;
    K.over = { title, sub, win, t: 0 };
    (win ? K.sfx.yay : K.sfx.aww)();
  };
  K.run = (g, nm) => { game = g; name = nm; stat('plays'); restart(); requestAnimationFrame(frame); };
  function frame(ts) {
    const now = ts / 1000;
    let dt = last ? Math.min(1 / 30, Math.max(0, now - last)) : 1 / 60;
    last = now;
    const realDt = dt;
    if (freezeT > 0) { freezeT -= dt; dt = 0; }
    K.dt = dt; K.time += dt;
    if (K.over) {
      K.over.t += realDt;
      if (P.pressed && K.over.t > 0.8) { stat('again'); if (game.after) { K.over = null; game.after(); } else restart(); } else game.update(dt * 0.3);
      P.pressed = P.released = false; K.taps.length = 0;
    } else game.update(dt);
    updFx(dt);
    // draw
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = K.bg; ctx.fillRect(0, 0, cv.width, cv.height);
    const sx = (Math.random() - 0.5) * shakeA, sy = (Math.random() - 0.5) * shakeA;
    shakeA *= Math.pow(0.004, realDt);
    if (shakeA < 0.3) shakeA = 0;
    ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * (ox + sx * s), dpr * (oy + sy * s));
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    game.draw(ctx);
    drawHint(ctx, realDt);
    // back key
    if (!K.noBack) {
    ctx.fillStyle = 'rgba(29,27,42,0.55)'; K.rr(ctx, 10, 10, 36, 36, 10); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(32, 18); ctx.lineTo(22, 28); ctx.lineTo(32, 38); ctx.stroke();
    }
    if (K.over) {
      const o = K.over, a = Math.min(1, o.t * 2.5);
      ctx.fillStyle = `rgba(20,18,30,${0.45 * a})`; ctx.fillRect(0, 0, W, H);
      const sc = o.t < 0.35 ? 0.4 + (o.t / 0.35) * 0.8 : 1.2 - Math.min(0.2, (o.t - 0.35) * 0.8);
      ctx.save(); ctx.translate(W / 2, H / 2 - 30); ctx.rotate(Math.sin(o.t * 3) * 0.03); ctx.scale(sc, sc);
      K.text(ctx, o.title, 0, 0, 54, o.win ? '#ffd84a' : '#ff8a8a');
      ctx.restore();
      if (o.t > 0.8) { ctx.globalAlpha = 0.6 + Math.sin(o.t * 5) * 0.4; K.text(ctx, o.sub, W / 2, H / 2 + 34, 22, '#fff'); ctx.globalAlpha = 1; }
    }
    ctx.restore();
    P.pressed = P.released = false; K.taps.length = 0;
    requestAnimationFrame(frame);
  }
  return K;
})();
