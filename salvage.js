'use strict';
// Milestone 1: does steering a built ship feel skilful? Hold = fly, let go = stop and fight.
// Tests: warned heavy shots, firing arcs + weak rear, asteroid cover, visible reloads.
{
  const { W, H } = K;
  K.noBack = true; K.bg = '#0b0e1c';
  const CS = 14, TEAMC = { you: '#3f7fe0', foe: '#e0483f' };
  const P_ = {
    C: { name: 'Core', hp: 70, mass: 2, range: 230, arc: 3.3, cd: 0.7 },
    F: { name: 'Frame', hp: 10, mass: 0.8 },
    A: { name: 'Armour', hp: 24, mass: 2 },
    T: { name: 'Thruster', hp: 9, mass: 0.8 },
    G: { name: 'Autocannon', hp: 14, mass: 1, range: 300, arc: 0.45, cd: 0.35 },
    L: { name: 'Railgun', hp: 16, mass: 1.5, range: 650, arc: 0.2, charge: 1.0, cd: 3.0, heavy: true },
    K: { name: 'Flak', hp: 14, mass: 1, range: 185, arc: 0.8, cd: 0.65 },
    P: { name: 'Rocket pod', hp: 14, mass: 1, range: 520, arc: 1.0, charge: 0.6, cd: 5.0, heavy: true },
  };
  const parseShip = rows => {
    const parts = {}; let core = null;
    rows.forEach((r, y) => r.trim().split(/\s+/).forEach((tok, x) => {
      if (tok === '.') return;
      parts[x + ',' + y] = { t: tok[0], dir: +(tok[1] || 0), x, y };
      if (tok[0] === 'C') core = [x, y];
    }));
    for (const k in parts) { parts[k].lx = parts[k].x - core[0]; parts[k].ly = parts[k].y - core[1]; }
    return parts;
  };
  const MINE = [
    { name: 'Lancer', core: 1.22, line: 'Railgun nose, flak for anyone who gets close.', rows: ['. A0 L0 A0 .', 'K0 A0 F0 A0 G0', '. F0 C0 F0 .', '. T2 F0 T2 .'] },
    { name: 'Broadside', core: 0.68, line: 'Flak, guns and rockets on both sides. It fights side-on.', rows: ['. A0 A0 A0 .', 'K3 F0 F0 F0 G1', 'G3 F0 C0 F0 G1', 'P3 F0 F0 F0 K1', '. T2 . T2 .'] },
    { name: 'Hunter', core: 1.2, line: 'Rocket pods. Fire, then hide while they fly.', rows: ['P0 A0 G0 A0 P0', '. F0 F0 F0 .', '. F0 C0 F0 .', '. T2 F0 T2 .'] },
  ];
  const FOES = [
    { name: 'Sniper', core: 1.04, line: 'Long railgun, thick nose, slow to turn. Get behind it.', rows: ['A0 A0 L0 A0 A0', 'K3 A0 G0 A0 K1', '. F0 C0 F0 .', 'A2 T2 A2 T2 A2'], ai: { range: 320, dodge: 0.5, cover: 0.4, flank: 0 } },
    { name: 'Brawler', core: 0.85, line: 'Flak all over, fast. Keep your distance.', rows: ['K0 A0 A0 A0 K0', 'K3 A0 A0 A0 K1', 'T3 A0 C0 A0 T1', 'T2 T2 A0 T2 T2'], ai: { range: 90, dodge: 0.5, cover: 0, flank: 0.8 } },
    { name: 'Rocketeer', core: 1.0, line: 'Hides behind rocks and lobs rockets.', rows: ['. F0 G0 F0 .', 'P3 F0 F0 F0 P1', 'G3 F0 C0 F0 G1', '. T2 F0 T2 .'], ai: { range: 260, dodge: 0.4, cover: 0.9, flank: 0 } },
  ];
  const TOP = 36, BOT = H - 2, CY = 218; // CY: arena centre; every arena is point-mirrored through (W/2, CY)
  // each arena lists one half; the other half is the same rocks turned 180 degrees round the centre
  const ARENAS = [
    { name: 'Scrap Field', line: 'Loose junk and crates of parts. Shoot crates open, grab what falls out.', rocks: [[110, 250, 34], [300, 220, 30], [200, 300, 14, 'c'], [90, 420, 13, 'c']] },
    { name: 'Broken Hull', line: 'Hull slabs split the middle. Shoot them loose to open a lane.', rocks: [[122, 336, 32], [168, 310, 22], [300, 520, 18], [260, 330, 14, 'c']] },
    { name: 'Junk Station', line: 'Walls with gaps. Break a wall and the junk drifts into the fight.', rocks: [[90, 358, 24], [130, 358, 24], [148, 512, 20], [124, 496, 16], [200, 250, 14, 'c']] },
  ];
  const LS = ([x, y, r, k]) => [Math.round(W / 2 - (y - 358) * 1.15), Math.round(CY + (x - 200) * 0.9), Math.round(r * 0.95), k]; // arenas were drawn portrait; turned sideways here
  const ROCKS = [];
  let arena = 0;
  function setArena(i) {
    arena = i; ROCKS.length = 0; const r = K.rng(7 + i * 13);
    const rock = (x, y, rad, k, vx, vy, va) => ({ x, y, r: rad, crate: k === 'c', vx, vy, va, ang: r() * 6.28, hp: k === 'c' ? 4 : rad * 0.9, maxHp: k === 'c' ? 4 : rad * 0.9, seed: r(), pts: Array.from({ length: 7 }, () => 0.8 + r() * 0.3) });
    for (const [x, y, rad, k] of ARENAS[i].rocks.map(LS)) { const vx = (r() - 0.5) * 10, vy = (r() - 0.5) * 10, va = (r() - 0.5) * 0.3; ROCKS.push(rock(x, y, rad, k, vx, vy, va)); if (Math.abs(x - W / 2) > 1 || Math.abs(y - CY) > 1) ROCKS.push(rock(W - x, 2 * CY - y, rad, k, -vx, -vy, va)); }
  }
  setArena(0);
  const WELL = { x: W / 2, y: CY, t: -999, pull: 420, full: 0.75 }; // starts at 1:20, full strength by 1:50
  const CELL_AT = [], CELL_R = 34, CELL_GRAB = 1, BOOST = 5; // power cell: appears at 0:30 and 1:00 (clock 1:30 and 1:00)
  const INTRO = 3, LATE = 10, MAXGRAB = 4, GRABT = 0.6, COLLAPSE = 40;
  const DRAG_SPEED = 0.5; // sliding your ship is gentle: about 30% slower than the old drag
  const SPEED = 0.65; // calmer ships: movement is positioning, not twitching
  const ARMOR_BLEED = 0.15; // armour soaks hits: only 15% reaches the core (other blocks pass on 50%)
  const DMG = 0.45, BLEED = 0.5, AUTOFIRE = 3, RAIL = 10;
  const FIRE = { x: W - 150, y: H - 92, w: 130, h: 72 }, JOY = { x: 100, y: H - 95, r: 55 };
  const keys = new Set();
  addEventListener('keydown', e => { keys.add(e.key.toLowerCase()); if (e.key === ' ') e.preventDefault(); });
  addEventListener('keyup', e => { if (e.key !== ' ') keys.delete(e.key.toLowerCase()); }); // weapons last; most of a fight is wearing down the core

  // ---------- save ----------
  let pickMine = 0, pickFoe = 0, played = {}, ctrl = 'D';
  try { const s = JSON.parse(localStorage.getItem('shipfight_v1') || '{}'); pickMine = s.m || 0; pickFoe = s.f || 0; played = s.p || {}; ctrl = s.c || 'D'; } catch (_) {}
  const save = () => { try { localStorage.setItem('shipfight_v1', JSON.stringify({ m: pickMine, f: pickFoe, p: played, c: ctrl })); } catch (_) {} };

  // ---------- part art ----------
  function drawPart(c, t, x, y, s, team, dir, o = {}) {
    const h = s / 2, k = s / 40, tc = TEAMC[team];
    c.save(); c.translate(x, y); c.rotate(dir * Math.PI / 2);
    c.lineWidth = Math.max(1.2, 3 * k); c.strokeStyle = K.OUT; c.lineJoin = 'round';
    const plate = col => { c.fillStyle = o.flash ? '#fff' : col; K.rr(c, -h + 0.5, -h + 0.5, s - 1, s - 1, 5 * k); c.fill(); c.stroke(); };
    const metal = team === 'you' ? '#97a3b6' : '#b39a9a';
    switch (t) {
      case 'C': plate(tc); c.fillStyle = '#bfe6ff'; K.ell(c, 0, -3 * k, 10 * k, 9 * k); c.fill(); c.stroke(); c.fillStyle = '#fff'; K.ell(c, -3 * k, -6 * k, 3 * k, 2 * k); c.fill(); break;
      case 'F': plate(K.shade(metal, -0.25)); c.strokeStyle = 'rgba(29,27,42,0.55)'; c.lineWidth = 3 * k; c.beginPath(); c.moveTo(-h + 4 * k, -h + 4 * k); c.lineTo(h - 4 * k, h - 4 * k); c.moveTo(h - 4 * k, -h + 4 * k); c.lineTo(-h + 4 * k, h - 4 * k); c.stroke(); break;
      case 'A': plate('#5d6676'); c.fillStyle = '#7c8696'; K.rr(c, -h + 5 * k, -h + 5 * k, s - 10 * k, 12 * k, 3 * k); c.fill(); c.fillStyle = 'rgba(29,27,42,0.35)'; for (const d of [-9, 9]) { K.ell(c, d * k, 9 * k, 2.5 * k, 2.5 * k); c.fill(); } break;
      case 'T': {
        plate('#454a58'); c.fillStyle = '#262934'; K.rr(c, -10 * k, -18 * k, 20 * k, 14 * k, 3 * k); c.fill(); c.stroke();
        if (o.flame > 0) { const f = o.flame * (0.75 + Math.random() * 0.45); c.fillStyle = '#ffb347'; c.beginPath(); c.moveTo(-8 * k, -18 * k); c.lineTo(0, (-18 - 26 * f) * k); c.lineTo(8 * k, -18 * k); c.fill(); c.fillStyle = '#fff3b0'; c.beginPath(); c.moveTo(-4 * k, -18 * k); c.lineTo(0, (-18 - 13 * f) * k); c.lineTo(4 * k, -18 * k); c.fill(); }
        break;
      }
      case 'G': plate(metal); c.fillStyle = '#323744'; K.rr(c, -4 * k, -26 * k, 8 * k, 26 * k, 2 * k); c.fill(); c.stroke(); K.ell(c, 0, 4 * k, 10 * k, 9 * k); c.fill(); c.stroke(); if (o.recoil) { c.fillStyle = '#ffd27a'; K.ell(c, 0, -28 * k, 5 * k, 5 * k); c.fill(); } break;
      case 'K': plate(metal); c.fillStyle = '#323744'; K.rr(c, -13 * k, -20 * k, 26 * k, 18 * k, 4 * k); c.fill(); c.stroke(); c.fillStyle = '#11131a'; for (const d of [-7, 0, 7]) { K.ell(c, d * k, -14 * k, 2.6 * k, 2.6 * k); c.fill(); } break;
      case 'L': {
        plate('#3c4152');
        const g = o.ready ? 0.55 + Math.sin(K.time * 8) * 0.35 : 0.12 + (o.fill || 0) * 0.3;
        c.fillStyle = '#262a36'; for (const d of [-7, 4]) { K.rr(c, d * k, -50 * k, 4 * k, 52 * k, 1.5 * k); c.fill(); c.stroke(); }
        c.fillStyle = `rgba(255,70,90,${o.charging ? 0.6 + Math.random() * 0.4 : g})`; K.rr(c, -3 * k, -46 * k, 7 * k, 44 * k, 2 * k); c.fill();
        c.fillStyle = '#5a6074'; K.ell(c, 0, 6 * k, 11 * k, 10 * k); c.fill(); c.stroke();
        break;
      }
      case 'P': {
        plate('#555c6c');
        const lit = o.charging ? ((K.time * 12 | 0) % 2 ? '#ffe36a' : '#ff5a4a') : o.ready ? '#ff5a4a' : '#5a3a3a';
        for (const d of [-10, 0, 10]) { c.fillStyle = '#e8e8ee'; K.rr(c, (d - 4) * k, -16 * k, 8 * k, 22 * k, 3 * k); c.fill(); c.stroke(); c.fillStyle = lit; c.beginPath(); c.arc(d * k, -16 * k, 4 * k, Math.PI, 0); c.fill(); }
        break;
      }
    }
    if (o.dmg > 0.05) { c.fillStyle = `rgba(29,27,42,${o.dmg * 0.55})`; K.rr(c, -h + 0.5, -h + 0.5, s - 1, s - 1, 5 * k); c.fill(); }
    c.restore();
  }
  function shipPreview(c, rows, cx, cy, s, team) {
    const parts = parseShip(rows);
    for (const k in parts) { const p = parts[k]; drawPart(c, p.t, cx + p.lx * s, cy + p.ly * s, s, team, p.dir, { ready: true }); }
  }

  // ---------- geometry ----------
  const wrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
  const wpos = (s, p) => { const co = Math.cos(s.ang), si = Math.sin(s.ang); return [s.x + co * (-p.ly * CS) - si * (p.lx * CS), s.y + si * (-p.ly * CS) + co * (p.lx * CS)]; };
  const pang = (s, p) => s.ang + p.dir * Math.PI / 2; // world angle a part faces
  function cellAt(s, x, y) {
    const dx = x - s.x, dy = y - s.y, co = Math.cos(s.ang), si = Math.sin(s.ang);
    const fwd = dx * co + dy * si, right = -dx * si + dy * co;
    for (const k in s.parts) { const p = s.parts[k]; if (Math.abs(p.lx * CS - right) <= CS / 2 && Math.abs(-p.ly * CS - fwd) <= CS / 2) return k; }
    return null;
  }
  function segRock(x1, y1, x2, y2) { // first rock hit along a segment, returns t (0..1) or null
    let best = null; segRock.hit = null;
    for (const R of ROCKS) {
      const dx = x2 - x1, dy = y2 - y1, fx = x1 - R.x, fy = y1 - R.y, a = dx * dx + dy * dy, b = 2 * (fx * dx + fy * dy), cc = fx * fx + fy * fy - (R.r * 0.92) ** 2;
      const disc = b * b - 4 * a * cc; if (disc < 0 || a === 0) continue;
      const t = (-b - Math.sqrt(disc)) / (2 * a);
      if (t >= 0 && t <= 1 && (best === null || t < best)) { best = t; segRock.hit = R; }
    }
    return best;
  }
  const inRock = (x, y, pad = 0) => ROCKS.some(R => Math.hypot(x - R.x, y - R.y) < R.r * 0.92 + pad);

  // ---------- ships ----------
  function makeShip(def, team) {
    const parts = parseShip(def.rows);
    for (const k in parts) { const p = parts[k], d = P_[p.t]; p.hp = d.hp; p.max = d.hp; p.cd = d.heavy ? 5 + Math.random() * 0.3 : Math.random() * 0.6; p.charge = 0; p.flash = 0; p.recoil = 0; }
    const s = { team, name: def.name, parts, x: team === 'you' ? 150 : W - 150, y: CY, homeX: team === 'you' ? 150 : W - 150, boost: 0, ang: team === 'you' ? 0 : Math.PI, vx: 0, vy: 0, fly: false, dead: false, ai: def.ai, maxHp: 0, brain: { t: 0, mode: 'fight', tx: 0, ty: 0, dodgeT: 0 }, grabs: 0 };
    for (const k in parts) if (parts[k].t === 'C') { parts[k].hp = parts[k].max = Math.round(P_.C.hp * (def.core || 1)); s.maxHp = parts[k].max; } // def.core = hull class
    stats(s); return s;
  }
  function stats(s) {
    let mass = 0, thr = 0, rad = 0;
    for (const k in s.parts) { const p = s.parts[k]; mass += P_[p.t].mass; if (p.t === 'T') thr++; rad = Math.max(rad, Math.hypot(p.lx, p.ly) * CS + CS * 0.7); }
    s.mass = mass; s.rad = rad;
    s.acc = (40 + thr * 70) * 12 / Math.max(6, mass) * SPEED;
    s.turn = K.clamp(0.9 + thr * 14 / Math.max(6, mass), 0.8, 3.4);
    s.vmax = (120 + thr * 22) * SPEED;
  }
  const coreKey = s => Object.keys(s.parts).find(k => s.parts[k].t === 'C');
  const hpOf = s => { const k = coreKey(s); return k ? Math.max(0, s.parts[k].hp) : 0; };

  // ---------- state ----------
  let mode = 'menu', S = null, hints = {};
  const hint = (key, text) => { if (hints[key]) return; hints[key] = true; S.hint = { text, t: 3.2 }; K.tone(880, 0.08, 'triangle', 0.03, 1100); };

  function start() {
    setArena(arena);
    S = { you: makeShip(MINE[pickMine], 'you'), foe: makeShip(FOES[pickFoe], 'foe'), shots: [], beams: [], debris: [], loose: [], margin: 0, t: 120, done: false, hint: null, ammo: 0, ctrl, order: null, intro: INTRO, cell: null, ci: 0, cellWarn: -1, first: null };
    S.you.ai = { range: S.you.parts && Object.values(S.you.parts).some(p => p.t === 'L') ? 260 : 200, dodge: 0.25, cover: 0.4, flank: 0 };
    mode = 'fight';
    hint('fly', CTRLS[ctrl].hint);
  }

  function hurt(s, k, d, fromX, fromY) {
    const p = s.parts[k]; if (!p || s.dead) return;
    d *= DMG; const late = S.t < LATE ? 2 : 1; p.hp -= p.t === 'C' ? d * late : d; p.flash = 0.09;
    if (d > 0 && S.first === null) S.first = 120 - S.t;
    if (p.t !== 'C') { const ck = coreKey(s); if (ck) { s.parts[ck].hp -= d * (p.t === 'A' ? ARMOR_BLEED : BLEED) * late; s.parts[ck].flash = 0.05; if (s.parts[ck].hp <= 0) { hurt(s, ck, 0, fromX, fromY); return; } } }
    if (s.team === 'foe') { // tell the player when the back is soft
      const back = Math.cos(wrap(Math.atan2(fromY - s.y, fromX - s.x) - s.ang)) < -0.3;
      if (back && d >= 1) hint('flank', 'Hitting their back: no armour there!');
    }
    if (p.hp > 0) return;
    const [x, y] = wpos(s, p);
    delete s.parts[k];
    if (p.t !== 'C') loose(p.t, p.dir, x, y, s, Math.atan2(y - s.y, x - s.x), 60, P_[p.t].hp * 0.4);
    K.puff(x, y, '#ffb347', 6, 70, 7); K.puff(x, y, '#5a5560', 4, 50, 7); K.bits(x, y, p.t === 'C' ? TEAMC[s.team] : '#9aa6b8', 5, 120); K.sfx.hit(); K.shake(3);
    if (p.t === 'C') { blowUp(s); return; }
    // loose parts break away
    const conn = new Set(), coreK = Object.keys(s.parts).find(kk => s.parts[kk].t === 'C');
    if (coreK) { const st = [coreK]; while (st.length) { const q = st.pop(); if (conn.has(q)) continue; conn.add(q); const [qx, qy] = q.split(',').map(Number); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (qx + dx) + ',' + (qy + dy); if (s.parts[n] && !conn.has(n)) st.push(n); } } }
    for (const kk of Object.keys(s.parts)) if (!conn.has(kk)) {
      const o = s.parts[kk], [ox, oy] = wpos(s, o), a = Math.atan2(oy - s.y, ox - s.x);
      loose(o.t, o.dir, ox, oy, s, a, 50, o.hp);
      delete s.parts[kk];
    }
    stats(s);
  }
  function loose(t, dir, x, y, s, a, sp, hp) {
    S.loose.push({ t, dir, x, y, vx: Math.cos(a) * sp + s.vx * 0.5, vy: Math.sin(a) * sp + s.vy * 0.5, ang: s.ang, va: K.rand(-2.5, 2.5), hp: Math.max(2, hp), lhp: 2, from: s.team, grab: { you: 0, foe: 0 }, born: 0 });
    if (!S.bot) hint('loose', 'Loose part! Hold still on it to bolt it onto your ship.');
  }
  function breakChunk(R) {
    const i = ROCKS.indexOf(R); if (i < 0) return; ROCKS.splice(i, 1);
    K.puff(R.x, R.y, R.crate ? '#ffb347' : '#cfc6b8', R.crate ? 10 : 8, 90, 8); K.thud(0.1, 500, 0.2); K.shake(R.crate ? 3 : 4);
    if (R.crate) { const kinds = ['L', 'P', 'G', 'K', 'A', 'T'], n = R.seed < 0.5 ? 2 : 1; for (let j = 0; j < n; j++) { const t = kinds[Math.floor(((R.seed * 7 + j * 0.37) % 1) * kinds.length)]; loose(t, 0, R.x, R.y, { team: 'none', vx: 0, vy: 0, ang: R.ang, x: R.x, y: R.y }, j * 3.1 + R.ang, 30, P_[t].hp * 0.8); } if (!S.bot) K.say(R.x, R.y - 24, 'PARTS!', '#ffd27a', 16); return; }
    if (R.r > 17) for (const sg of [-1, 1]) { const a = R.ang + sg * 1.4; ROCKS.push({ x: R.x + Math.cos(a) * R.r * 0.4, y: R.y + Math.sin(a) * R.r * 0.4, r: R.r * 0.62, vx: R.vx + Math.cos(a) * 35, vy: R.vy + Math.sin(a) * 35, va: sg * 1.2, ang: R.ang, hp: R.r * 0.5, maxHp: R.r * 0.5, seed: (R.seed * 3.7 + sg) % 1, pts: R.pts.slice() }); }
  }
  function hitChunk(R, dmg, vx, vy) {
    const m = Math.max(1, R.r * R.r / 300), l = Math.hypot(vx, vy) || 1;
    R.vx += vx / l * dmg * 9 / m; R.vy += vy / l * dmg * 9 / m; R.va += (Math.random() - 0.5) * dmg * 0.3 / m;
    R.hp -= dmg; R.flash = 0.08; if (R.hp <= 0) breakChunk(R);
  }
  function tryGrab(s, L, dt) {
    if (s.dead) return false;
    const d = Math.hypot(L.x - s.x, L.y - s.y), slow = Math.hypot(s.vx, s.vy) < 45;
    if (d < s.rad + 12 && slow && s.grabs < MAXGRAB) L.grab[s.team] += dt; else L.grab[s.team] = Math.max(0, L.grab[s.team] - dt * 2);
    if (L.grab[s.team] < GRABT) return false;
    // nearest free cell touching the hull, on the side the part is on
    const dx = L.x - s.x, dy = L.y - s.y, co = Math.cos(s.ang), si = Math.sin(s.ang), fwd = dx * co + dy * si, right = -dx * si + dy * co, tlx = right / CS, tly = -fwd / CS;
    let best = null, bd = 1e9;
    for (const k in s.parts) { const p = s.parts[k]; for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const key = (p.x + ax) + ',' + (p.y + ay); if (s.parts[key]) continue; const lx = p.lx + ax, ly = p.ly + ay, dd = (lx - tlx) ** 2 + (ly - tly) ** 2; if (dd < bd) { bd = dd; best = { key, x: p.x + ax, y: p.y + ay, lx, ly }; } } }
    if (!best) return false;
    const w = P_[L.t], dir = L.t === 'T' ? 2 : Math.abs(best.lx) > Math.abs(best.ly) ? (best.lx > 0 ? 1 : 3) : (best.ly < 0 ? 0 : 2);
    s.parts[best.key] = { t: L.t, dir: w.range ? dir : 0, x: best.x, y: best.y, lx: best.lx, ly: best.ly, hp: Math.min(w.hp, L.hp), max: w.hp, cd: w.heavy ? 2.5 : 0.3, charge: 0, flash: 0.25, recoil: 0, stolen: L.from !== s.team && L.from !== 'none' ? L.from : null };
    s.grabs++; stats(s);
    const [x, y] = wpos(s, s.parts[best.key]);
    K.puff(x, y, s.team === 'you' ? '#7fe8ff' : '#ffb07a', 8, 60, 6); K.thud(0.06, 900, 0.18); K.shake(2);
    if (!S.bot) { const stole = L.from !== s.team && L.from !== 'none'; K.say(x, y - 26, (s.team === 'you' ? (stole ? 'STOLEN ' : 'GRABBED ') : 'THEY TOOK ') + w.name.toUpperCase(), s.team === 'you' ? '#bfe3ff' : '#ff9a90', 15); K.tone(stole ? 990 : 760, 0.18, 'triangle', 0.05, 1480); }
    return true;
  }
  function blowUp(s) {
    if (s.dead) return; s.dead = true;
    for (const k of Object.keys(s.parts)) { const o = s.parts[k], [ox, oy] = wpos(s, o), a = Math.atan2(oy - s.y, ox - s.x) + K.rand(-0.4, 0.4); S.debris.push({ t: o.t, dir: o.dir, x: ox, y: oy, vx: Math.cos(a) * 130, vy: Math.sin(a) * 130, ang: s.ang, va: K.rand(-5, 5), life: 3, team: s.team }); }
    s.parts = {};
    K.puff(s.x, s.y, '#ffd84a', 20, 200, 14); K.puff(s.x, s.y, '#ff7a3a', 16, 160, 12); K.sfx.boom(); K.shake(20); K.freeze(0.2);
    finish(s.team === 'foe' ? 'win' : 'lose');
  }
  function finish(res) {
    if (S.done) return; S.done = true; S.result = res;
    if (S.bot) return;
    const key = MINE[pickMine].name + ' vs ' + FOES[pickFoe].name;
    played[key] = played[key] || { w: 0, l: 0 }; res === 'win' ? played[key].w++ : played[key].l++; save();
    K.end(res === 'win' ? 'YOU WIN!' : res === 'lose' ? 'DESTROYED' : 'DRAW', 'tap to pick another fight', res === 'win');
  }

  const CTRLS = {
    A: { name: 'Auto', line: 'Watch: the ship flies, aims and fires by itself.', hint: 'Your ship fights by itself. Watch it go!' },
    B: { name: 'Fire', line: 'The ship flies itself. You tap FIRE for the big weapon.', hint: 'Your ship flies itself. Tap FIRE for your big weapon.' },
    C: { name: 'Orders', line: 'Tap a spot to send the ship there. Tap FIRE for the big weapon.', hint: 'Tap a spot to send your ship there.' },
    D: { name: 'Manual', line: 'Left thumb: slide your ship (guns stay on them). Right thumb: FIRE.', hint: 'Left thumb slides your ship. Your guns stay aimed.' },
  };
  const onFire = (x, y) => x >= FIRE.x - 20 && y >= FIRE.y - 30; // the whole bottom-right corner fires
  function touchInput(P) {
    if (!S.armed && !K.ptrs.size) S.armed = true; // ignore the finger still on FIGHT
    const fire = keys.has(' ') || K.taps.some(([x, y]) => onFire(x, y)); keys.delete(' ');
    let joy = [0, 0], tap = null;
    if (S.ctrl === 'D') {
      let jx = 0, jy = 0;
      S.joyAt = null;
      if (S.armed) for (const q of K.ptrs.values()) if (q.sx < W / 2 && !onFire(q.sx, q.sy)) { jx = q.x - q.sx; jy = q.y - q.sy; const l = Math.hypot(jx, jy); if (l > 55) { jx *= 55 / l; jy *= 55 / l; } S.joyAt = [q.sx, q.sy]; break; }
      if (keys.has('a') || keys.has('arrowleft')) jx -= 55; if (keys.has('d') || keys.has('arrowright')) jx += 55;
      if (keys.has('w') || keys.has('arrowup')) jy -= 55; if (keys.has('s') || keys.has('arrowdown')) jy += 55;
      joy = [jx, jy];
    }
    if (S.ctrl === 'C' && S.armed) { const t = K.taps.find(([x, y]) => !onFire(x, y) && y > TOP && y < BOT); if (t) tap = t; }
    return { joy, tap, fire };
  }

  // ---------- control ----------
  function bestSide(s, e) { // which side (0 front,1 right,2 back,3 left) has the most firepower for this range
    const d = Math.hypot(e.x - s.x, e.y - s.y), score = [0, 0, 0, 0];
    for (const k in s.parts) {
      const p = s.parts[k], w = P_[p.t];
      if (!w.range || p.t === 'C' || p.hp <= 0) continue;
      const v = p.t === 'L' ? 3 : p.t === 'P' ? 2 : p.t === 'K' ? (d < 200 ? 3 : 0.2) : 1.3;
      score[p.dir] += d < w.range * 1.1 ? v : v * 0.3;
    }
    let b = 0; for (let i = 1; i < 4; i++) if (score[i] > score[b]) b = i;
    return b;
  }
  function pilot(s, e, wantFly, tx, ty, dt) {
    if (s.dead) return;
    s.fly = wantFly;
    const steered = s.team === 'you' && S.ctrl === 'D';
    if (!e.dead) { // the ship always turns its strongest side to the enemy; moving slides it without turning
      const tr = s.turn;
      const goal = Math.atan2(e.y - s.y, e.x - s.x) - bestSide(s, e) * Math.PI / 2;
      s.ang = wrap(s.ang + K.clamp(wrap(goal - s.ang), -tr * dt, tr * dt));
    }
    s.thrust = 0;
    if (wantFly) {
      const dx = tx - s.x, dy = ty - s.y, dist = Math.hypot(dx, dy);
      if (dist > 12) { s.thrust = Math.min(1, dist / 60) * (steered ? DRAG_SPEED : 1); s.vx += dx / dist * s.acc * s.thrust * dt; s.vy += dy / dist * s.acc * s.thrust * dt;
        if (steered && !S.bot && (s.puffT = (s.puffT || 0) - dt) <= 0) { s.puffT = 0.07; K.puff(s.x - dx / dist * 30, s.y - dy / dist * 30, '#cfe6ff', 1, 40, 3); } } // side-thruster puffs
    }
    const damp = Math.pow(wantFly ? 0.45 : 0.6, dt); s.vx *= damp; s.vy *= damp;
    const sp = Math.hypot(s.vx, s.vy); if (sp > s.vmax) { s.vx *= s.vmax / sp; s.vy *= s.vmax / sp; }
    s.x += s.vx * dt; s.y += s.vy * dt;
    // walls and rocks
    const r = s.rad * 0.6;
    if (s.x < r) { s.x = r; s.vx = Math.abs(s.vx) * 0.4; } if (s.x > W - r) { s.x = W - r; s.vx = -Math.abs(s.vx) * 0.4; }
    if (s.y < TOP + r) { s.y = TOP + r; s.vy = Math.abs(s.vy) * 0.4; } if (s.y > BOT - r) { s.y = BOT - r; s.vy = -Math.abs(s.vy) * 0.4; }
    const M = S.margin, mx = M * 2.2;
    if (s.x < r + mx) { s.x = r + mx; s.vx = Math.abs(s.vx) * 0.4; } if (s.x > W - r - mx) { s.x = W - r - mx; s.vx = -Math.abs(s.vx) * 0.4; }
    if (s.y < TOP + r + M) { s.y = TOP + r + M; s.vy = Math.abs(s.vy) * 0.4; } if (s.y > BOT - r - M) { s.y = BOT - r - M; s.vy = -Math.abs(s.vy) * 0.4; }
    for (const R of ROCKS) { const dx = s.x - R.x, dy = s.y - R.y, d = Math.hypot(dx, dy) || 1, m = R.r + r * 0.8; if (d < m) { const nx = dx / d, ny = dy / d, ms = s.mass / (s.mass + R.r * R.r / 60); s.x += nx * (m - d) * (1 - ms * 0.3); s.y += ny * (m - d) * (1 - ms * 0.3); R.x -= nx * (m - d) * ms * 0.3; R.y -= ny * (m - d) * ms * 0.3; const vn = (s.vx - R.vx) * nx + (s.vy - R.vy) * ny; if (vn < 0) { s.vx -= 1.3 * vn * nx * (1 - ms); s.vy -= 1.3 * vn * ny * (1 - ms); R.vx += 1.3 * vn * nx * ms; R.vy += 1.3 * vn * ny * ms; if (vn < -60) { K.thud(0.06, 600, 0.12); K.shake(3); const k = cellAt(s, s.x - nx * s.rad * 0.7, s.y - ny * s.rad * 0.7); if (k && vn < -90) hurt(s, k, -vn / 40, R.x, R.y); } } } }
  }

  // ---------- weapons ----------
  function weapons(s, e, dt) {
    if (s.dead) return;
    const mv = 1 + Math.min(1, Math.hypot(s.vx, s.vy) / 80); // moving makes small guns less accurate (up to 2x spread)
    for (const k in s.parts) {
      const p = s.parts[k], w = P_[p.t]; p.flash -= dt; p.recoil -= dt;
      if (!w.range) continue;
      p.cd -= dt * (s.boost > 0 && !w.heavy ? 1.3 : 1);
      const [x, y] = wpos(s, p), fa = pang(s, p);
      const ta = Math.atan2(e.y - y, e.x - x), off = Math.abs(wrap(ta - fa)), dist = Math.hypot(e.x - x, e.y - y);
      const sees = !e.dead && dist < w.range && off < w.arc && segRock(x, y, e.x, e.y) === null;
      if (w.charge) {
        if (p.charge > 0) { // warning phase: keeps tracking with the ship
          p.charge += dt;
          if (p.charge >= w.charge) { p.charge = 0; p.cd = w.cd; fireHeavy(s, e, p, x, y, fa); }
          continue;
        }
        const manual = s.team === 'you' && S.ctrl !== 'A';
        if (manual && p.cd <= 0) p.readyT = (p.readyT || 0) + dt; else p.readyT = 0;
        const autoGo = manual && p.readyT > AUTOFIRE && sees; // left ready too long: fires itself
        if (p.cd <= 0 && (manual ? S.fire || autoGo : sees)) { p.readyT = 0; p.charge = manual ? w.charge * 0.5 : 0.001; if (p.t === 'L') K.tone(220, 0.9, 'sawtooth', 0.012, 900); else K.tone(500, 0.5, 'square', 0.012, 700); }
        continue;
      }
      if (p.cd > 0 || !sees) continue;
      p.cd = w.cd; p.recoil = 0.06;
      if (p.t === 'C') { const a = ta + K.rand(-0.05, 0.05) * mv; S.shots.push({ team: s.team, k: 'G', x, y, vx: Math.cos(a) * 480, vy: Math.sin(a) * 480, dmg: 0.6, life: w.range / 480 + 0.1 }); K.tone(700, 0.04, 'square', 0.006, 450); }
      else if (p.t === 'G') { const a = fa + K.rand(-0.04, 0.04) * mv; S.shots.push({ team: s.team, k: 'G', x, y, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, dmg: 1, life: w.range / 520 + 0.1 }); K.tone(900, 0.04, 'square', 0.008, 500); }
      else if (p.t === 'K') { for (let i = 0; i < 5; i++) { const a = fa + K.rand(-0.35, 0.35); S.shots.push({ team: s.team, k: 'K', x, y, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, dmg: 1.2, life: w.range / 420 }); } K.thud(0.05, 1800, 0.1); }
    }
  }
  function fireHeavy(s, e, p, x, y, fa) {
    if (p.t === 'L') {
      const len = 700, ex = x + Math.cos(fa) * len, ey = y + Math.sin(fa) * len, rt = segRock(x, y, ex, ey);
      const stop = rt === null ? 1 : rt, hit = new Set();
      for (let d = 0; d < len * stop; d += 5) { const px = x + Math.cos(fa) * d, py = y + Math.sin(fa) * d, kk = cellAt(e, px, py); if (kk && !hit.has(kk)) { hit.add(kk); if (hit.size <= 2) hurt(e, kk, RAIL, x, y); } }
      S.beams.push({ x1: x, y1: y, x2: x + Math.cos(fa) * len * stop, y2: y + Math.sin(fa) * len * stop, life: 0.25, team: s.team });
      if (rt !== null) { hitChunk(segRock.hit, RAIL * 0.7, Math.cos(fa), Math.sin(fa)); K.puff(x + Math.cos(fa) * len * stop, y + Math.sin(fa) * len * stop, '#ffb0b0', 6, 60, 6); if (s.team === 'foe') hint('cover', 'The rock blocked it. Rocks are cover!'); }
      K.thud(0.18, 900, 0.3); K.tone(1400, 0.2, 'sawtooth', 0.03, 200); K.shake(hit.size ? 8 : 3);
      if (s.team === 'foe') S.dodgeCheck = { t: 0.4, hit: hit.size > 0 };
      p.recoil = 0.2;
    } else if (p.t === 'P') {
      for (let i = 0; i < 3; i++) { const a = fa + (i - 1) * 0.35; S.shots.push({ team: s.team, k: 'P', x, y, vx: Math.cos(a) * 170, vy: Math.sin(a) * 170, dmg: 2.3, life: 4.5 }); }
      K.thud(0.07, 1400, 0.25);
      if (s.team === 'foe') hint('rockets', 'Rockets coming. Put a rock between you!');
    }
  }

  // ---------- computer pilot ----------
  function brain(s, e, dt) {
    if (s.dead || e.dead) { pilot(s, e, false, 0, 0, dt); return; }
    const A = s.ai, B = s.brain; B.t -= dt; B.dodgeT -= dt;
    // dodge a warned railgun line
    if (B.dodgeT <= 0) for (const k in e.parts) {
      const p = e.parts[k]; if (p.t !== 'L' || !(p.charge > 0.25)) continue;
      const [x, y] = wpos(e, p), fa = pang(e, p), rx = s.x - x, ry = s.y - y, along = rx * Math.cos(fa) + ry * Math.sin(fa), side = -rx * Math.sin(fa) + ry * Math.cos(fa);
      if (along > 0 && Math.abs(side) < 40 && Math.random() < A.dodge * dt * 8) { const sg = side >= 0 ? 1 : -1; B.tx = s.x - Math.sin(fa) * 120 * sg; B.ty = s.y + Math.cos(fa) * 120 * sg; B.mode = 'fly'; B.dodgeT = 0.9; }
    }
    if (B.dodgeT > 0) { pilot(s, e, true, B.tx, B.ty, dt); return; }
    if (B.t <= 0) {
      B.t = 0.3;
      const d = Math.hypot(e.x - s.x, e.y - s.y);
      const heavyReloading = Object.values(s.parts).some(p => P_[p.t].heavy && p.cd > 1 && p.charge === 0);
      const cd = S.cell ? Math.hypot(S.cell.x - s.x, S.cell.y - s.y) : 1e9;
      let lp = null, ld = 1e9; if (s.grabs < MAXGRAB) for (const L of S.loose) { const d1 = Math.hypot(L.x - s.x, L.y - s.y); if (d1 < 260 && d1 < Math.hypot(L.x - e.x, L.y - e.y) + 30 && d1 < ld) { ld = d1; lp = L; } }
      if (lp && (B.greed ??= Math.random() < 0.75)) { B.tx = lp.x; B.ty = lp.y; B.mode = ld > s.rad * 0.8 ? 'fly' : 'fight'; }
      else if (S.cell && cd < Math.hypot(S.cell.x - e.x, S.cell.y - e.y) + 40 && (s.brain.wantCell ??= Math.random() < (A.cell ?? 0.7))) { // grab the power cell
        B.tx = S.cell.x; B.ty = S.cell.y; B.mode = cd > 14 ? 'fly' : 'fight';
      } else if (A.cover && heavyReloading && Math.random() < A.cover) { // hide behind the rock furthest from the enemy's line
        let best = null, bd = 1e9;
        for (const R of ROCKS) { const dd = Math.hypot(R.x - s.x, R.y - s.y); if (dd < bd) { bd = dd; best = R; } }
        if (!best) best = { x: W / 2, y: CY, r: 10 };
        const a = Math.atan2(best.y - e.y, best.x - e.x); B.tx = best.x + Math.cos(a) * (best.r + 34); B.ty = best.y + Math.sin(a) * (best.r + 34); B.mode = 'fly';
      } else if (A.flank && d > 60) { // get behind the enemy
        const bx = e.x - Math.cos(e.ang) * A.range, by = e.y - Math.sin(e.ang) * A.range;
        B.tx = K.clamp(bx, 30, W - 30); B.ty = K.clamp(by, TOP + 30, BOT - 30); B.mode = Math.hypot(B.tx - s.x, B.ty - s.y) > 50 ? 'fly' : 'fight';
      } else if (d > A.range + 70) { B.tx = e.x; B.ty = e.y; B.mode = 'fly'; }
      else if (d < A.range - 90) { const a = Math.atan2(s.y - e.y, s.x - e.x); B.tx = s.x + Math.cos(a) * 120; B.ty = s.y + Math.sin(a) * 120; B.mode = 'fly'; }
      else B.mode = 'fight';
      if (B.mode === 'fly' && inRock(B.tx, B.ty, 20)) B.mode = 'fight';
    }
    pilot(s, e, B.mode === 'fly', B.tx, B.ty, dt);
  }

  // ---------- update ----------
  function updFight(dt) {
    const { you, foe } = S, P = K.P, live = !S.done && !K.over;
    if (S.intro > 0) { // fly-in: both ships glide to their spawns, no control yet
      S.intro -= dt; const f = Math.max(0, S.intro / INTRO);
      for (const sh of [you, foe]) { sh.x = sh.homeX + (sh.team === 'you' ? -1 : 1) * 170 * f * f; sh.thrust = 1; }
      if (S.intro <= 0 && !S.bot) K.tone(660, 0.15, 'square', 0.04, 990);
      return;
    }
    if (live) {
      // power cell: a 3 s warning ring, then it sits in the middle until someone holds it for 1 s alone
      const at = CELL_AT[S.ci];
      S.cellWarn = at !== undefined && S.t - at < 3 ? S.t - at : -1;
      if (at !== undefined && S.t <= at) { S.ci++; S.cell = { x: W / 2, y: CY, you: 0, foe: 0 }; S.cellWarn = -1; if (!S.bot) { K.tone(520, 0.2, 'triangle', 0.05, 1040); hint('cell', 'Power cell! Sit on it for 1 s to reload your big weapon.'); } }
      if (S.cell) {
        const inY = !you.dead && Math.hypot(you.x - S.cell.x, you.y - S.cell.y) < CELL_R, inF = !foe.dead && Math.hypot(foe.x - S.cell.x, foe.y - S.cell.y) < CELL_R;
        if (inY && !inF) S.cell.you += dt; else if (!inY) S.cell.you = Math.max(0, S.cell.you - dt * 0.5);
        if (inF && !inY) S.cell.foe += dt; else if (!inF) S.cell.foe = Math.max(0, S.cell.foe - dt * 0.5);
        for (const sh of [you, foe]) if (S.cell && S.cell[sh.team] >= CELL_GRAB) {
          for (const k in sh.parts) { const q = sh.parts[k]; if (P_[q.t].heavy && !(q.charge > 0)) q.cd = 0; }
          sh.boost = BOOST; K.puff(S.cell.x, S.cell.y, '#ffe27a', 10, 110, 8); if (!S.bot) K.tone(880, 0.25, 'triangle', 0.06, 1320);
          S.cellBy = sh.team; S.cell = null;
        }
      }
      you.boost -= dt; foe.boost -= dt;
      S.t -= dt;
      if (S.t <= 0) { const a = hpOf(you) / you.maxHp, b = hpOf(foe) / foe.maxHp; finish(a > b ? 'win' : a < b ? 'lose' : 'draw'); }
      const inp = S.bot ? S.bot(S, dt) : touchInput(P);
      if (S.ctrl === 'D') {
        const [jx, jy] = inp.joy || [0, 0]; S.joy = [jx, jy];
        pilot(you, foe, Math.hypot(jx, jy) > 6, you.x + jx * 1.2, you.y + jy * 1.2, dt);
      } else {
        if (S.ctrl === 'C' && inp.tap) { S.order = { x: K.clamp(inp.tap[0], 20, W - 20), y: K.clamp(inp.tap[1], TOP + 20, BOT - 20), t: 4 }; if (!S.bot) K.sfx.tick(); }
        if (S.order) { S.order.t -= dt; if (S.order.t <= 0 || Math.hypot(S.order.x - you.x, S.order.y - you.y) < 18) S.order = null; }
        if (S.order) pilot(you, foe, true, S.order.x, S.order.y, dt); else brain(you, foe, dt);
      }
      S.fire = S.ctrl !== 'A' && !!inp.fire;
      if (!S.bot) {
        const ready = Object.values(you.parts).some(p => P_[p.t].heavy && p.cd <= 0 && !(p.charge > 0));
        if (S.fire && ready) K.sfx.tick();
        if (ready && S.ctrl !== 'A') hint('fire', 'Big weapon ready: tap FIRE when it points at them.');
      }
    } else pilot(you, foe, false, 0, 0, dt);
    brain(foe, you, dt);
    // last 40 s: a gravity well pulls both ships to the middle so fights end in a brawl, not a standoff
    if (S.t < WELL.t && live) {
      if (!S.bot) hint('well', 'Gravity well! Both ships get pulled together.');
      const f = Math.min(1, (1 - S.t / WELL.t) / WELL.full) * WELL.pull;
      for (const sh of [you, foe]) { const dx = WELL.x - sh.x, dy = WELL.y - sh.y, d = Math.hypot(dx, dy) || 1; if (d > 30) { sh.vx += dx / d * f * dt; sh.vy += dy / d * f * dt; } }
    }
    weapons(you, foe, dt); weapons(foe, you, dt);
    // teach the four ideas when they first come up
    for (const k in foe.parts) { const p = foe.parts[k]; if (p.t === 'L' && p.charge > 0) hint('warn', 'Red line = their railgun is about to fire. Move!'); }
    if (S.dodgeCheck) { S.dodgeCheck.t -= dt; if (S.dodgeCheck.t <= 0) { if (!S.dodgeCheck.hit) { K.say(you.x, you.y - 40, 'DODGED!', '#bfe3ff', 20); } S.dodgeCheck = null; } }
    const heavy = Object.values(foe.parts).filter(p => P_[p.t].heavy);
    if (heavy.length && heavy.every(p => p.cd > 1.5 && p.charge === 0) && Math.hypot(foe.x - you.x, foe.y - you.y) < 400) hint('reload', 'Their big gun is reloading. Attack now!');
    // ship contact
    if (!you.dead && !foe.dead) {
      const dx = foe.x - you.x, dy = foe.y - you.y, d = Math.hypot(dx, dy) || 1, m = (you.rad + foe.rad) * 0.6;
      if (d < m) { const nx = dx / d, ny = dy / d, p = (m - d) / 2; you.x -= nx * p; you.y -= ny * p; foe.x += nx * p; foe.y += ny * p; const rv = (foe.vx - you.vx) * nx + (foe.vy - you.vy) * ny; if (rv < 0) { you.vx += nx * rv * 0.7; you.vy += ny * rv * 0.7; foe.vx -= nx * rv * 0.7; foe.vy -= ny * rv * 0.7; if (rv < -80) { K.thud(0.1, 500, 0.15); K.shake(5); } } }
    }
    // shots
    for (let i = S.shots.length - 1; i >= 0; i--) {
      const b = S.shots[i], e = b.team === 'you' ? foe : you;
      if (b.k === 'P' && !b.gone) for (const f of S.shots) if (f.k === 'K' && f.team !== b.team && !f.gone && Math.abs(f.x - b.x) < 9 && Math.abs(f.y - b.y) < 9) { b.gone = f.gone = true; K.puff(b.x, b.y, '#ffb347', 5, 40, 5); break; }
      if (b.gone) { S.shots.splice(i, 1); continue; }
      if (b.k === 'P' && !e.dead) { const a = Math.atan2(e.y - b.y, e.x - b.x), cur = Math.atan2(b.vy, b.vx), na = cur + K.clamp(wrap(a - cur), -1.0 * dt, 1.0 * dt); b.vx = Math.cos(na) * 175; b.vy = Math.sin(na) * 175; if (Math.random() < dt * 30) K.puff(b.x, b.y, '#8a8fa0', 1, 10, 3); }
      const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt;
      let gone = (b.life -= dt) <= 0 || nx < -20 || nx > W + 20 || ny < -20 || ny > H + 20;
      if (!gone) for (const L of S.loose) if (Math.hypot(L.x - nx, L.y - ny) < 9) { gone = true; L.lhp -= b.k === 'P' ? 2 : 1; K.puff(nx, ny, '#ffe0a0', 2, 30, 3); if (L.lhp <= 0) { L.dead = true; K.puff(L.x, L.y, '#9aa6b8', 6, 70, 6); K.sfx.hit(); } break; }
      if (!gone && segRock(b.x, b.y, nx, ny) !== null) { gone = true; hitChunk(segRock.hit, b.k === 'P' ? b.dmg * 1.5 : b.dmg * 0.6, b.vx, b.vy); K.puff(nx, ny, b.k === 'P' ? '#ffb347' : '#cfc6b8', b.k === 'P' ? 7 : 2, 40, b.k === 'P' ? 7 : 3); if (b.k === 'P') { K.thud(0.08, 700, 0.2); if (b.team === 'foe') K.say(nx, ny - 20, 'BLOCKED', '#cfc6b8', 15); } }
      b.x = nx; b.y = ny;
      if (!gone && !e.dead && Math.hypot(b.x - e.x, b.y - e.y) < e.rad + 6) {
        const k = cellAt(e, b.x, b.y);
        if (k) {
          hurt(e, k, b.dmg, b.x - b.vx * 0.1, b.y - b.vy * 0.1); gone = true;
          if (b.k === 'P') { K.puff(b.x, b.y, '#ffb347', 8, 70, 8); K.sfx.bonk(); const pk = e.parts[k]; for (const kk of Object.keys(e.parts)) { const o = e.parts[kk]; if (o && pk && o !== pk && Math.abs(o.lx - pk.lx) + Math.abs(o.ly - pk.ly) === 1) hurt(e, kk, 1, b.x, b.y); } }
          else K.puff(b.x, b.y, '#ffe0a0', 2, 30, 3);
        }
      }
      if (gone) S.shots.splice(i, 1);
    }
    if (live && S.t < COLLAPSE) { if (!S.bot) hint('collapse', 'The wreck is collapsing! The edges close in.'); S.margin = Math.min(55, (1 - S.t / COLLAPSE) * 70); }
    for (const R of ROCKS) {
      if (S.margin > 0) { const dx = W / 2 - R.x, dy = CY - R.y, d = Math.hypot(dx, dy) || 1; R.vx += dx / d * 10 * dt; R.vy += dy / d * 10 * dt; }
      R.x += R.vx * dt; R.y += R.vy * dt; R.ang += R.va * dt; const dmp = Math.pow(0.85, dt); R.vx *= dmp; R.vy *= dmp; R.va *= Math.pow(0.9, dt); R.flash = (R.flash || 0) - dt;
      if (R.x < R.r) { R.x = R.r; R.vx = Math.abs(R.vx); } if (R.x > W - R.r) { R.x = W - R.r; R.vx = -Math.abs(R.vx); }
      if (R.y < TOP + R.r) { R.y = TOP + R.r; R.vy = Math.abs(R.vy); } if (R.y > BOT - R.r) { R.y = BOT - R.r; R.vy = -Math.abs(R.vy); }
    }
    for (let i = 0; i < ROCKS.length; i++) for (let j = i + 1; j < ROCKS.length; j++) { const a = ROCKS[i], b = ROCKS[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, m = (a.r + b.r) * 0.9; if (d < m) { const nx = dx / d, ny = dy / d, p = (m - d) / 2; a.x -= nx * p; a.y -= ny * p; b.x += nx * p; b.y += ny * p; const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (rv < 0) { a.vx += nx * rv * 0.5; a.vy += ny * rv * 0.5; b.vx -= nx * rv * 0.5; b.vy -= ny * rv * 0.5; } } }
    for (let i = S.loose.length - 1; i >= 0; i--) {
      const L = S.loose[i]; if (L.dead) { S.loose.splice(i, 1); continue; }
      L.born += dt; L.x += L.vx * dt; L.y += L.vy * dt; L.ang += L.va * dt; const dmp = Math.pow(0.5, dt); L.vx *= dmp; L.vy *= dmp; L.va *= dmp;
      L.x = K.clamp(L.x, 12 + S.margin * 2.2, W - 12 - S.margin * 2.2); L.y = K.clamp(L.y, TOP + 12 + S.margin, BOT - 12 - S.margin);
      for (const R of ROCKS) { const dx = L.x - R.x, dy = L.y - R.y, d = Math.hypot(dx, dy) || 1; if (d < R.r + 8) { L.x = R.x + dx / d * (R.r + 8); L.y = R.y + dy / d * (R.r + 8); } }
      if (L.born > 0.8 && live && (tryGrab(you, L, dt) || tryGrab(foe, L, dt))) S.loose.splice(i, 1);
    }
    for (let i = S.beams.length - 1; i >= 0; i--) if ((S.beams[i].life -= dt) <= 0) S.beams.splice(i, 1);
    for (let i = S.debris.length - 1; i >= 0; i--) { const d = S.debris[i]; d.x += d.vx * dt; d.y += d.vy * dt; d.ang += d.va * dt; d.vx *= Math.pow(0.6, dt); d.vy *= Math.pow(0.6, dt); if ((d.life -= dt) <= 0) S.debris.splice(i, 1); }
    if (S.hint) { S.hint.t -= dt; if (S.hint.t <= 0) S.hint = null; }
  }

  // ---------- draw ----------
  const drawBg = c => {
    c.fillStyle = '#0b0e1c'; c.fillRect(0, 0, W, H);
    for (const [x, y, rx, ry, col] of [[80, 200, 200, 120, '#17244a'], [330, 520, 210, 140, '#26183f'], [220, 380, 150, 100, '#112a40']]) { c.globalAlpha = 0.55; c.fillStyle = col; K.ell(c, x, y, rx, ry); c.fill(); }
    const r = K.rng(3); c.globalAlpha = 1;
    for (let i = 0; i < 80; i++) { c.globalAlpha = 0.15 + r() * 0.45; c.fillStyle = '#d6e2ff'; c.fillRect(r() * W, r() * H, 1.4, 1.4); }
    c.globalAlpha = 1;
    for (const R of []) {
      c.fillStyle = 'rgba(0,0,0,0.35)'; K.ell(c, R.x + 6, R.y + 8, R.r, R.r * 0.9); c.fill();
      const path = () => { c.beginPath(); R.pts.forEach((m, i) => { const a = i / R.pts.length * 6.283; c[i ? 'lineTo' : 'moveTo'](R.x + Math.cos(a) * R.r * m, R.y + Math.sin(a) * R.r * m); }); c.closePath(); };
      path(); c.fillStyle = '#6b6258'; c.fill(); c.strokeStyle = K.OUT; c.lineWidth = 3; c.stroke();
      c.save(); path(); c.clip(); c.fillStyle = '#857b6e'; K.ell(c, R.x - R.r * 0.3, R.y - R.r * 0.35, R.r * 0.7, R.r * 0.5); c.fill();
      c.fillStyle = '#4f483f'; for (const [dx, dy, rr] of [[0.3, 0.2, 0.22], [-0.35, 0.35, 0.16], [0.1, -0.45, 0.12]]) { K.ell(c, R.x + dx * R.r, R.y + dy * R.r, R.r * rr, R.r * rr * 0.8); c.fill(); }
      c.restore();
    }
  };
  const bgs = {}; const BG = () => { const k = arena + ':' + K.layerQ(); return bgs[k] || (bgs[k] = K.layer(drawBg)); }; // redrawn when the screen size changes

  function drawShip(c, s) {
    if (s.dead) return;
    c.save(); c.translate(s.x, s.y); c.rotate(s.ang + Math.PI / 2);
    for (const k in s.parts) {
      const p = s.parts[k], w = P_[p.t];
      drawPart(c, p.t, p.lx * CS, p.ly * CS, CS, p.stolen || s.team, p.dir, { flash: p.flash > 0, flame: p.t === 'T' ? Math.max(s.thrust || 0, 0.15) : 0, recoil: p.recoil > 0, charging: p.charge > 0, ready: w.heavy && p.cd <= 0 && !(p.charge > 0), fill: w.heavy ? 1 - K.clamp(p.cd / w.cd, 0, 1) : 0, dmg: 1 - p.hp / p.max });
    }
    c.restore();
    // warning line for charging railguns
    for (const k in s.parts) {
      const p = s.parts[k]; if (p.t !== 'L' || !(p.charge > 0)) continue;
      const [x, y] = wpos(s, p), fa = pang(s, p), f = p.charge / P_.L.charge, len = 700, rt = segRock(x, y, x + Math.cos(fa) * len, y + Math.sin(fa) * len), L = len * (rt === null ? 1 : rt);
      c.globalAlpha = 0.25 + f * 0.6; c.strokeStyle = s.team === 'foe' ? '#ff3a4a' : '#7fc8ff'; c.lineWidth = 1 + f * 3; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(fa) * L, y + Math.sin(fa) * L); c.stroke(); c.globalAlpha = 1;
    }
  }
  function chunkPath(c, R) { c.beginPath(); R.pts.forEach((m, i) => { const a = R.ang + i / R.pts.length * 6.283; c[i ? 'lineTo' : 'moveTo'](R.x + Math.cos(a) * R.r * m, R.y + Math.sin(a) * R.r * m); }); c.closePath(); }
  function drawWorld(c) {
    // collapse: hull walls slide in from the edges
    if (S.margin > 0) { const M = S.margin; c.fillStyle = '#3a4052'; c.fillRect(0, 0, M * 2.2, H); c.fillRect(W - M * 2.2, 0, M * 2.2, H); c.fillRect(0, TOP, W, M); c.fillRect(0, BOT - M, W, M);
      c.strokeStyle = '#2a2e3c'; c.lineWidth = 2; for (let y = TOP; y < H; y += 28) { c.beginPath(); c.moveTo(0, y); c.lineTo(M * 2.2, y); c.moveTo(W - M * 2.2, y); c.lineTo(W, y); c.stroke(); }
      c.fillStyle = '#e0822f'; c.fillRect(M * 2.2 - 4, TOP, 4, H); c.fillRect(W - M * 2.2, TOP, 4, H); }
    for (const R of ROCKS) {
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.save(); c.translate(5, 7); chunkPath(c, R); c.fill(); c.restore();
      if (R.crate) { c.save(); c.translate(R.x, R.y); c.rotate(R.ang); const h = R.r * 0.85; c.fillStyle = R.flash > 0 ? '#fff' : '#e9dcc7'; c.strokeStyle = K.OUT; c.lineWidth = 2.5; K.rr(c, -h, -h, h * 2, h * 2, 4); c.fill(); c.stroke(); c.fillStyle = '#e0822f'; c.fillRect(-h * 0.25, -h, h * 0.5, h * 2); c.fillStyle = 'rgba(29,27,42,0.3)'; c.fillRect(-h, h * 0.45, h * 2, h * 0.55); c.restore(); continue; }
      chunkPath(c, R); c.fillStyle = R.flash > 0 ? '#c8ccd6' : '#5d6676'; c.fill(); c.strokeStyle = K.OUT; c.lineWidth = 3; c.stroke();
      c.save(); chunkPath(c, R); c.clip(); c.translate(R.x, R.y); c.rotate(R.ang);
      c.fillStyle = '#7c8696'; c.fillRect(-R.r, -R.r, R.r * 2, R.r * 0.55); // lit upper plate
      c.strokeStyle = 'rgba(29,27,42,0.55)'; c.lineWidth = 2; for (let x = -R.r; x < R.r; x += 12) { c.beginPath(); c.moveTo(x, -R.r); c.lineTo(x, R.r); c.stroke(); } // panel seams
      c.fillStyle = '#e0822f'; if (R.r > 20) c.fillRect(-R.r, R.r * 0.15, R.r * 2, 5); // stripe
      c.fillStyle = 'rgba(29,27,42,0.35)'; for (let x = -R.r + 6; x < R.r; x += 12) { K.ell(c, x, -R.r * 0.6, 1.6, 1.6); c.fill(); }
      const dmg = 1 - R.hp / R.maxHp; if (dmg > 0.05) { c.fillStyle = `rgba(20,14,10,${dmg * 0.5})`; c.fillRect(-R.r, -R.r, R.r * 2, R.r * 2); }
      c.restore();
    }
    for (const L of S.loose) {
      const pulse = 0.5 + 0.5 * Math.sin(K.time * 6 + L.x);
      c.globalAlpha = 0.25 + 0.25 * pulse; c.fillStyle = '#ffe27a'; K.ell(c, L.x, L.y, 15, 15); c.fill(); c.globalAlpha = 1;
      c.save(); c.translate(L.x, L.y); c.rotate(L.ang); drawPart(c, L.t, 0, 0, CS, L.from === 'none' ? 'you' : L.from, L.dir, { dmg: 0.25 }); c.restore();
      for (const [team, col] of [['you', '#7fc8ff'], ['foe', '#ff6b5e']]) { const g = L.grab[team]; if (g > 0) { c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.arc(L.x, L.y, 15, -Math.PI / 2, -Math.PI / 2 + 6.283 * Math.min(1, g / GRABT)); c.stroke(); } }
    }
  }
  function drawFight(c) {
    c.drawImage(BG(), 0, 0, W, H);
    if (S.t < WELL.t) { const f = 1 - S.t / WELL.t; for (let i = 3; i > 0; i--) { c.globalAlpha = 0.07 * f * (4 - i); c.fillStyle = '#9a7bff'; K.ell(c, WELL.x, WELL.y, 30 + i * 26 + Math.sin(K.time * 3 + i) * 4, 22 + i * 20); c.fill(); } c.globalAlpha = 1; }
    for (const d of S.debris) { c.save(); c.globalAlpha = Math.min(1, d.life); c.translate(d.x, d.y); c.rotate(d.ang + Math.PI / 2); drawPart(c, d.t, 0, 0, CS, d.team, d.dir, { dmg: 0.5 }); c.restore(); }
    c.globalAlpha = 1;
    // fight-mode marker: a soft glow under the ship that is holding still to fight
    if (S.cellWarn >= 0) { const f = 1 - S.cellWarn / 3; c.globalAlpha = 0.25 + 0.3 * f; c.strokeStyle = '#ffe27a'; c.lineWidth = 3; K.ell(c, W / 2, CY, CELL_R * (1.6 - 0.6 * f), CELL_R * (1.6 - 0.6 * f)); c.stroke(); c.globalAlpha = 1; }
    if (S.cell) {
      const b = 1 + Math.sin(K.time * 6) * 0.08; c.globalAlpha = 0.25; c.fillStyle = '#ffe27a'; K.ell(c, S.cell.x, S.cell.y, CELL_R, CELL_R); c.fill(); c.globalAlpha = 1;
      c.fillStyle = '#ffd23a'; c.strokeStyle = K.OUT; c.lineWidth = 3; K.rr(c, S.cell.x - 9 * b, S.cell.y - 13 * b, 18 * b, 26 * b, 5); c.fill(); c.stroke();
      c.fillStyle = '#fff6c8'; K.rr(c, S.cell.x - 4, S.cell.y - 8, 8, 9, 2); c.fill();
      for (const [team, col] of [['you', '#7fc8ff'], ['foe', '#ff6b5e']]) { const g = S.cell[team]; if (g > 0) { c.strokeStyle = col; c.lineWidth = 5; c.beginPath(); c.arc(S.cell.x, S.cell.y, CELL_R + 4, -Math.PI / 2, -Math.PI / 2 + 6.283 * Math.min(1, g / CELL_GRAB)); c.stroke(); } }
    }
    drawWorld(c);
    drawShip(c, S.foe); drawShip(c, S.you);
    for (const sh of [S.you, S.foe]) if (sh.boost > 0 && !sh.dead) { c.globalAlpha = 0.2 + 0.1 * Math.sin(K.time * 10); c.fillStyle = '#ffe27a'; K.ell(c, sh.x, sh.y, 48, 48); c.fill(); c.globalAlpha = 1; }
    if (S.intro > 0) { const n = Math.ceil(S.intro); K.text(c, 'ROUND 1', W / 2, CY - 40, 40, '#fff'); K.text(c, String(n), W / 2, CY + 12, 34, '#ffd84a'); }
    for (const b of S.beams) { c.globalAlpha = b.life * 4; c.strokeStyle = b.team === 'foe' ? '#ff8a8a' : '#bfe3ff'; c.lineWidth = 7 * b.life * 4; c.beginPath(); c.moveTo(b.x1, b.y1); c.lineTo(b.x2, b.y2); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); c.globalAlpha = 1; }
    for (const b of S.shots) {
      if (b.k === 'P') { const a = Math.atan2(b.vy, b.vx); c.save(); c.translate(b.x, b.y); c.rotate(a); c.fillStyle = '#eee'; c.strokeStyle = K.OUT; c.lineWidth = 1.5; K.rr(c, -6, -2.5, 12, 5, 2); c.fill(); c.stroke(); c.fillStyle = '#ff5a4a'; K.ell(c, 6, 0, 2.5, 2.5); c.fill(); c.fillStyle = '#ffb347'; K.ell(c, -8, 0, 3 + Math.random() * 2, 2); c.fill(); c.restore(); }
      else { const l = Math.hypot(b.vx, b.vy); c.strokeStyle = b.team === 'you' ? '#bfe3ff' : '#ffc2a8'; c.lineWidth = b.k === 'K' ? 2 : 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x - b.vx / l * 9, b.y - b.vy / l * 9); c.stroke(); }
    }
    // your finger target while flying
    { const [bx, by] = S.joyAt || [JOY.x, JOY.y], j = S.joyAt && S.joy ? S.joy : [0, 0]; c.globalAlpha = S.joyAt ? 0.28 : 0.12; c.fillStyle = '#7fc8ff'; K.ell(c, bx, by, JOY.r, JOY.r); c.fill(); c.globalAlpha = S.joyAt ? 0.7 : 0.25; K.ell(c, bx + j[0], by + j[1], 22, 22); c.fill(); c.globalAlpha = 1; }
    K.drawFx(c); K.drawTexts(c);
    // HUD: you on the left, them on the right, clock in the middle
    const { you, foe } = S;
    c.fillStyle = 'rgba(16,18,34,0.85)'; c.fillRect(0, 0, W, TOP - 2);
    K.text(c, you.name, 12, 11, 13, '#8fc0ff', 'left'); bar(c, 12, 21, 150, you.dead ? 0 : hpOf(you) / you.maxHp, '#7fd36a');
    K.text(c, `grabs ${MAXGRAB - you.grabs}`, 170, 25, 10, '#8fc0ff', 'left');
    K.text(c, foe.name, W - 12, 11, 13, '#ff9a90', 'right'); bar(c, W - 162, 21, 150, foe.dead ? 0 : hpOf(foe) / foe.maxHp, '#ff6b5e');
    let cx = W - 236;
    for (const k in foe.parts) {
      const p = foe.parts[k], w = P_[p.t]; if (!w.heavy) continue;
      const ready = p.cd <= 0, f = p.charge > 0 ? 1 : 1 - K.clamp(p.cd / w.cd, 0, 1);
      c.fillStyle = p.charge > 0 ? '#ff3a4a' : ready ? '#5a2430' : '#2a2d40'; K.rr(c, cx, 3, 64, 28, 7); c.fill();
      K.text(c, w.name.split(' ')[0], cx + 32, 11, 10, '#fff');
      bar(c, cx + 5, 19, 54, f, p.charge > 0 ? '#fff' : ready ? '#ff6b5e' : '#8a8fa8');
      cx -= 70; if (cx < W / 2 + 40) break;
    }
    const tt = Math.ceil(Math.max(0, S.t));
    K.text(c, `${Math.floor(tt / 60)}:${String(tt % 60).padStart(2, '0')}`, W / 2, 13, 18, tt <= 15 ? '#ff8a8a' : '#fff');
    if (S.t < LATE && !S.done) K.text(c, 'CORE x2', W / 2, 28, 10, '#ff8a8a');
    // FIRE button (bottom right): fires every big weapon that is ready; fills as they reload
    const heavy = S.ctrl === 'A' ? [] : Object.values(you.parts).filter(p => P_[p.t].heavy);
    const fill = heavy.length ? Math.max(...heavy.map(p => p.charge > 0 ? 1 : 1 - K.clamp(p.cd / P_[p.t].cd, 0, 1))) : 0, ready = fill >= 1;
    const pulse = ready ? 1 + Math.sin(K.time * 8) * 0.04 : 1;
    c.save(); c.translate(FIRE.x + FIRE.w / 2, FIRE.y + FIRE.h / 2); c.scale(pulse, pulse); c.globalAlpha = 0.92;
    c.fillStyle = '#2a2d40'; K.rr(c, -FIRE.w / 2, -FIRE.h / 2, FIRE.w, FIRE.h, 18); c.fill();
    c.fillStyle = ready ? '#ff5a3a' : '#5a3a40'; K.rr(c, -FIRE.w / 2, -FIRE.h / 2, Math.max(18, FIRE.w * fill), FIRE.h, 18); c.fill();
    c.strokeStyle = K.OUT; c.lineWidth = 3; K.rr(c, -FIRE.w / 2, -FIRE.h / 2, FIRE.w, FIRE.h, 18); c.stroke(); c.globalAlpha = 1;
    K.text(c, heavy.length ? 'FIRE' : 'NO BIG GUN', 0, 1, heavy.length ? 26 : 15, ready ? '#fff' : '#9aa0b8');
    c.restore();
    if (S.hint) { const a = Math.min(1, S.hint.t * 2, (3.2 - S.hint.t) * 4); c.globalAlpha = a; c.font = '16px "Lilita One", system-ui'; const w = Math.min(W - 20, c.measureText(S.hint.text).width + 30); c.fillStyle = '#fffaf0'; c.strokeStyle = K.OUT; c.lineWidth = 3; K.rr(c, W / 2 - w / 2, TOP + 8, w, 34, 12); c.fill(); c.stroke(); c.fillStyle = K.OUT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(S.hint.text, W / 2, TOP + 26); c.globalAlpha = 1; }
  }
  function bar(c, x, y, w, f, col) { c.fillStyle = '#2a2d40'; K.rr(c, x, y, w, 9, 4); c.fill(); c.fillStyle = col; K.rr(c, x, y, Math.max(3, w * K.clamp(f, 0, 1)), 9, 4); c.fill(); }

  function drawMenu(c) {
    c.drawImage(BG(), 0, 0, W, H);
    c.fillStyle = 'rgba(11,14,28,0.7)'; c.fillRect(0, 0, W, H);
    K.text(c, 'Salvage fight test', W / 2, 22, 24, '#fff');
    const group = (title, list, pick, gx, team, setPick) => {
      K.text(c, title, gx + 2, 52, 16, team === 'you' ? '#8fc0ff' : '#ff9a90', 'left');
      list.forEach((d, i) => {
        const x = gx + i * 116, y = 64, on = pick === i;
        c.fillStyle = on ? '#2a3260' : '#171b33'; c.strokeStyle = on ? '#ffd84a' : K.OUT; c.lineWidth = 3; K.rr(c, x, y, 110, 138, 14); c.fill(); c.stroke();
        c.save(); c.translate(x + 55, y + 54); c.rotate(team === 'you' ? Math.PI / 2 : -Math.PI / 2); shipPreview(c, d.rows, 0, 0, 13, team); c.restore();
        K.text(c, d.name, x + 55, y + 110, 14, '#fff');
        const key = team === 'you' ? null : MINE[pickMine].name + ' vs ' + d.name, rec = key && played[key];
        if (rec) K.text(c, `won ${rec.w}  lost ${rec.l}`, x + 55, y + 127, 10, '#9aa6c8');
        if (K.hit(x, y, 110, 138)) { setPick(i); save(); K.sfx.tick(); }
      });
      K.text(c, list[pick].line, gx + 170, 216, 11, '#cfd6ee');
    };
    group('Your ship', MINE, pickMine, 12, 'you', i => (pickMine = i));
    group('Opponent', FOES, pickFoe, 362, 'foe', i => (pickFoe = i));
    K.text(c, 'Arena', 176, 253, 15, '#cfd6ee', 'right');
    ARENAS.forEach((a, i) => {
      const x = 190 + i * 116, on = arena === i;
      c.fillStyle = on ? '#2a3260' : '#171b33'; c.strokeStyle = on ? '#ffd84a' : K.OUT; c.lineWidth = 3; K.rr(c, x, 238, 108, 30, 10); c.fill(); c.stroke();
      K.text(c, a.name, x + 54, 253, 13, on ? '#fff' : '#9aa6c8');
      if (K.hit(x, 238, 108, 30)) { setArena(i); K.sfx.tick(); }
    });
    K.text(c, ARENAS[arena].line, W / 2, 284, 11, '#9aa6c8');
    K.button(c, 260, 300, 200, 56, 'FIGHT', '#ffb12a', 28);
    if (K.hit(260, 300, 200, 60)) { ctrl = 'D'; start(); }
    K.text(c, CTRLS.D.line, W / 2, 380, 11, '#7a86a8');
  }

  // ---------- headless hook for the bot tournament ----------
  K.sim = {
    MINE, FOES, P_, ROCKS, TOP, BOT, wpos, pang, segRock, wrap, hpOf,
    ARENAS, setArena, CY,
    fight(m, f, c, bot, dt = 1 / 30, o = {}) {
      if (o.arena !== undefined) setArena(o.arena);
      pickMine = m; pickFoe = f; ctrl = c; K.over = null; start(); S.bot = bot; hints = { fly: 1, fire: 1, warn: 1, flank: 1, cover: 1, rockets: 1, reload: 1, cell: 1, well: 1, loose: 1, collapse: 1 };
      if (o.mirror) S.you.ai = { ...S.foe.ai };
      S.you.y += K.rand(-60, 60); S.foe.y = 2 * CY - S.you.y; // mirrored start
      let n = 0, dsum = 0, close = 0, minY = 1, minF = 1, at25 = null, at80 = null, cells = { you: 0, foe: 0 };
      const lost = () => (1 - hpOf(S.you) / S.you.maxHp) + (1 - hpOf(S.foe) / S.foe.maxHp);
      while (!S.done && n++ < 210 / dt) {
        updFight(dt); if (S.intro > 0) continue;
        if (S.cellBy) { cells[S.cellBy]++; S.cellBy = null; }
        const el = 120 - S.t; if (at25 === null && el >= 25) at25 = lost(); if (at80 === null && el >= 80) at80 = lost();
        minY = Math.min(minY, S.you.dead ? 0 : hpOf(S.you) / S.you.maxHp); minF = Math.min(minF, S.foe.dead ? 0 : hpOf(S.foe) / S.foe.maxHp);
        const d = Math.hypot(S.you.x - S.foe.x, S.you.y - S.foe.y); dsum += d; if (d < 185) close++;
      }
      const end = lost();
      return { dist: dsum / n, close: close / n, res: S.result || 'draw', t: 120 - S.t, you: hpOf(S.you) / S.you.maxHp, foe: hpOf(S.foe) / S.foe.maxHp, first: S.first, minY, minF, at25: at25 ?? end, at80: at80 ?? end, end, cells };
    },
  };

  K.run({
    reset() { mode = 'menu'; },
    update(dt) { if (mode === 'menu' && /auto/.test(location.search)) { ctrl = 'A'; const q = new URLSearchParams(location.search); if (q.get('arena')) setArena(+q.get('arena')); start(); const ff = +(q.get('t') || 0); for (let i = 0; i < ff * 30 && !S.done; i++) updFight(1 / 30); } if (mode === 'fight' && S) updFight(dt); },
    draw(c) { if (mode === 'fight' && S) drawFight(c); else drawMenu(c); },
    after() { mode = 'menu'; S = null; },
  }, 'salvage-fight');
}
