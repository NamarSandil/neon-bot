/* core.js — game rules only (no rendering): levels, physics, enemies. Also runs in node for tests. */
const Core = (() => {
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const T = { speed: 7.6, g: 28, jump: 11.2, djump: 10, hoverFuel: 0.9, dashV: 17, dashT: 0.2, dashCd: 0.7, R: 0.34, H: 1.25, step: 0.45, maxHp: 4 };

  /* ───────── level builder ───────── */
  function builder(meta) {
    const L = Object.assign({ solids: [], coins: [], chips: [], enemies: [], lasers: [], pads: [], checks: [], route: [], lamps: [], zones: null, hazards: [], rows: [], strings: [], boss: null }, meta);
    const B = {
      L,
      // top of the box at y, centre at x,z
      plat(x, y, z, w, d, h = 0.8, o = {}) {
        const s = Object.assign({ x, y, z, w, d, h, kind: 'plat' }, o);
        L.solids.push(s);
        if (!o.off) L.route.push(s);
        return s;
      },
      roof(x, y, z, w, d, o = {}) { return B.plat(x, y, z, w, d, y + 3, Object.assign({ kind: 'roof' }, o)); },
      deco(x, y, z, w, d, h, o = {}) { return B.plat(x, y, z, w, d, h, Object.assign({ off: 1 }, o)); },
      mover(x, y, z, w, d, dx, dy, dz, period, o = {}) { return B.plat(x, y, z, w, d, 0.6, Object.assign({ kind: 'mover', move: { dx, dy, dz, period, phase: o.phase || 0 } }, o)); },
      falling(x, y, z, w = 3, d = 3, o = {}) { return B.plat(x, y, z, w, d, 0.5, Object.assign({ kind: 'fall' }, o)); },
      crate(x, y, z) { L.solids.push({ x, y: y + 1.2, z, w: 1.2, d: 1.2, h: 1.2, kind: 'crate' }); },
      box(x, y, z, gift = 'coins') { L.solids.push({ x, y: y + 1.1, z, w: 1.1, d: 1.1, h: 1.1, kind: 'box', gift }); },
      coins(x0, y0, z0, x1, y1, z1, n, arc = 0) { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0; L.coins.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + 0.75 + arc * 4 * t * (1 - t), z0 + (z1 - z0) * t]); } },
      ring(x, y, z, r, n) { for (let i = 0; i < n; i++) L.coins.push([x + Math.cos(i / n * 6.283) * r, y + 0.75, z + Math.sin(i / n * 6.283) * r]); },
      chip(x, y, z) { L.chips.push([x, y + 1, z]); },
      roller(x0, y, z0, x1, z1, sp = 2.4) { L.enemies.push({ type: 'roller', x0, z0, x1, z1, y, sp }); },
      flyer(x0, y, z0, x1, z1, sp = 2.6) { L.enemies.push({ type: 'flyer', x0, z0, x1, z1, y, sp }); },
      laser(x, y, z, len, axis, on = 1.5, off = 1.7, phase = 0) { L.lasers.push({ x, y, z, len, axis, on, off, phase }); },
      pad(x, y, z, v = 19) { L.pads.push({ x, y, z, v }); },
      check(x, y, z) { L.checks.push({ x, y, z }); },
      via(x, y, z) { L.route.push({ x, y, z, w: 1, d: 1, h: 0, pt: 1 }); },
    };
    return B;
  }

  const levels = [
    /* 1 — wet market street. Ground is walkable and mirrors the city. */
    () => {
      const b = builder({ name: 'سوق المطر', theme: 0, ground: 'street', start: [0, 0, 3], startYaw: 0, seed: 11 }), L = b.L;
      L.zones = [[-9, 9, -110, 8], [-9, 70, -110, -92], [52, 70, -192, -92]];
      L.rows = [[-9, 8, -9, -110], [9, -92, 9, 8], [-9, 8, 9, 8], [70, -92, 70, -192], [9, -92, 70, -92], [-9, -110, 52, -110], [52, -110, 52, -192], [52, -192, 70, -192]];
      b.coins(0, 0, -3, 0, 0, -11, 5);
      b.crate(-4, 0, -13); b.crate(-5.4, 0, -13); b.crate(-4.7, 1.2, -13);
      b.box(-1.6, 2.35, -17); b.box(0, 2.35, -17, 'heart'); b.box(1.6, 2.35, -17);
      b.via(4, 0, -17);
      b.roller(-5, 0, -25, 5, -25);
      b.via(0, 0, -28);
      b.deco(-5, 1.6, -32, 4, 5, 1.6, { kind: 'metal' }); b.deco(-5, 3.2, -38.5, 4, 5, 3.2, { kind: 'metal' }); b.deco(-5, 4.8, -45, 5, 5, 0.4);
      b.coins(-5, 1.6, -31, -5, 1.6, -33, 2); b.coins(-5, 3.2, -37.5, -5, 3.2, -39.5, 2); b.chip(-5, 4.8, -45);
      b.coins(5, 0, -30, 5, 0, -42, 5);
      b.via(0, 0, -44);
      L.hazards.push([-9, 9, -64, -50]);
      b.plat(0, 1.1, -48.6, 6, 2.6, 1.1); b.plat(0, 1.3, -54, 3.4, 3.2, 1.3); b.plat(3.2, 1.9, -59, 3.4, 3.2, 1.9); b.plat(-0.5, 1.4, -64.4, 6, 3, 1.4);
      b.coins(0, 1.1, -49.6, 0, 1.3, -53, 3, 1.2); b.coins(3.2, 1.9, -60, 0, 1.4, -63.5, 3, 1);
      b.via(0, 0, -69); b.check(0, 0, -69);
      b.roller(-6, 0, -74, 6, -74, 3); b.roller(6, 0, -78, -6, -78, 3);
      b.coins(-4, 0, -72, 4, 0, -80, 6);
      b.deco(-6, 4, -85, 6, 1, 4, { kind: 'metal' }); b.deco(6, 4, -85, 6, 1, 4, { kind: 'metal' });
      b.laser(0, 0, -85, 6, 'x');
      b.via(0, 0, -82.4); b.via(0, 0, -89);
      b.via(4, 0, -101);
      b.pad(12.5, 0, -101, 19.5); b.via(12, 0, -101);
      b.plat(20, 5.2, -101, 8, 7, 5.2, { kind: 'metal' }); b.ring(20, 5.2, -101, 2, 6);
      L.hazards.push([24, 47.5, -110, -92]);
      b.plat(30.5, 6, -101, 5, 5, 0.8); b.flyer(28.9, 7.2, -99.6, 32, -102.4, 1.6);
      b.mover(36, 6.4, -101, 3.8, 3.8, 7.5, 0, 0, 7);
      b.coins(36, 6.4, -101, 43.5, 6.4, -101, 5);
      b.plat(50.5, 5.6, -101, 6, 7, 5.6, { kind: 'metal' });
      b.deco(41, 9.6, -107, 3, 3, 0.6); b.chip(41, 9.6, -107); b.deco(47, 8, -106.6, 3, 3, 0.6);
      b.via(61, 0, -104); b.check(61, 0, -104);
      b.crate(55, 0, -112); b.crate(56.3, 0, -112); b.crate(67, 0, -113); b.box(61, 2.35, -114, 'heart'); b.box(62.6, 2.35, -114);
      b.flyer(56, 0.9, -119, 66, -119, 3); b.roller(66, 0, -123, 56, -123, 3.2);
      b.coins(61, 0, -117, 61, 0, -127, 6);
      b.via(57, 0, -120); b.via(61, 0, -128);
      L.hazards.push([52, 70, -156, -133]);
      b.plat(61, 1.2, -132, 7, 2.8, 1.2);
      b.falling(61, 1.6, -137.5); b.falling(57.5, 2, -142); b.falling(61, 2.4, -146.5); b.falling(64, 2.6, -151);
      b.coins(61, 1.6, -137.5, 57.5, 2, -142, 3); b.coins(61, 2.4, -146.5, 64, 2.6, -151, 3);
      b.plat(61, 1.6, -156.4, 8, 3, 1.6);
      b.via(61, 0, -161); b.check(61, 0, -161);
      b.deco(55, 1.7, -166, 4, 4, 1.7, { kind: 'metal' }); b.deco(55, 3.4, -171, 4, 4, 3.4, { kind: 'metal' }); b.deco(55, 5.6, -177, 4, 4, 0.5); b.chip(55, 5.6, -177);
      b.roller(58, 0, -168, 68, -168, 3.6);
      b.laser(61, 0, -174, 17.6, 'x', 1.3, 2);
      b.via(61, 0, -171.5); b.via(61, 0, -178);
      L.goal = [61, 0, -184]; b.via(61, 0, -184);
      for (let z = 0; z > -90; z -= 15) { L.lamps.push([-7.6, 0, z, 1, 0]); L.lamps.push([7.6, 0, z - 7, -1, 0]); }
      for (let x = 0; x < 52; x += 17) L.lamps.push([x + 4, 0, -108.8, 0, 1]);
      for (let z = -112; z > -190; z -= 15) { L.lamps.push([53.4, 0, z, 1, 0]); L.lamps.push([68.6, 0, z - 7, -1, 0]); }
      L.strings = [[-9, 9, -9, -9], [-9, -21, 9, -23], [-9, -41, 9, -38], [-9, -57, 9, -57], [-9, -71, 9, -74], [15, -92, 17, -110], [52, -118, 70, -120], [52, -129, 70, -128], [52, -160, 70, -163], [52, -178, 70, -178]];
      return L;
    },
    /* 2 — rooftops above a flooded canal */
    () => {
      const b = builder({ name: 'سطوح النيون', theme: 1, ground: 'water', start: [0, 8, 3], startYaw: 0, seed: 27 }), L = b.L;
      b.roof(0, 8, 0, 12, 12); b.coins(0, 8, -1, 0, 8, -5, 3);
      b.plat(0, 8.5, -10, 3.4, 3.4);
      b.roof(0, 9, -20, 12, 12); b.roller(-4, 9, -19, 4, -19); b.crate(-4.6, 9, -24.6); b.crate(-3.3, 9, -24.6); b.box(3, 11.35, -17, 'heart'); b.box(4.6, 11.35, -17);
      b.deco(-10.5, 8.6, -20, 3, 3, 0.8); b.deco(-16, 9.6, -20, 3, 3, 0.8); b.chip(-16, 9.6, -20); b.coins(-10.5, 8.6, -20, -10.5, 8.6, -20, 1);
      b.roof(10, 10.4, -34, 10, 10); b.coins(4, 9, -25, 8, 10.4, -30, 4, 1.4); b.flyer(7, 11.4, -35, 13, -35);
      b.mover(10, 10.4, -42.5, 3.8, 3.8, 0, 0, -8.5, 7); b.coins(10, 10.4, -42.5, 10, 10.4, -51, 5);
      b.roof(10, 10.4, -61, 13, 12); b.check(10, 10.4, -57);
      b.deco(5.2, 14.4, -61.5, 3.4, 0.8, 4, { kind: 'metal' }); b.deco(14.8, 14.4, -61.5, 3.4, 0.8, 4, { kind: 'metal' }); b.laser(10, 10.4, -61.5, 6.2, 'x', 1.4, 1.8);
      b.via(10, 10.4, -59.2); b.via(10, 10.4, -63.2);
      b.pad(10, 10.4, -65.4, 20); b.via(10, 10.4, -65.2);
      b.roof(10, 16.4, -76, 10, 10); b.ring(10, 16.4, -76, 2.2, 6);
      b.deco(17.5, 18, -76, 3, 3, 0.8); b.deco(17.5, 20, -82, 3, 3, 0.8); b.chip(17.5, 20, -82);
      b.falling(2, 16.6, -76); b.falling(-3.2, 17, -77); b.falling(-8.4, 17.4, -76); b.coins(3, 16.6, -76, -8.4, 17.4, -76, 6, 0.6);
      b.roof(-18, 17.4, -76, 12, 14); b.check(-14.5, 17.4, -76); b.roller(-22, 17.4, -72, -22, -80, 3); b.flyer(-16, 18.5, -81, -21, -81, 2);
      b.mover(-18, 17.4, -85.6, 4, 4, 0, 6.2, 0, 7); b.coins(-18, 18, -85.6, -18, 23, -85.6, 4);
      b.roof(-18, 23.4, -97, 12, 12); b.roller(-22, 23.4, -95, -14, -95, 3.4); b.laser(-18, 23.4, -99.5, 12, 'x', 1.2, 1.9); b.box(-21, 25.75, -93, 'heart');
      b.via(-18, 23.4, -97.4); b.via(-18, 23.4, -101.6);
      b.plat(-18, 23.4, -110.4, 1.7, 12, 0.5); b.coins(-18, 23.4, -106, -18, 23.4, -115, 5); b.flyer(-20.5, 24.3, -110, -15.5, -110, 2.2);
      b.mover(-18, 23, -119.6, 3.6, 3.6, 6, 0, 0, 6);
      b.roof(-12, 22.4, -129, 14, 12); b.check(-12, 22.4, -125.5); b.crate(-16.5, 22.4, -126); b.crate(-16.5, 23.6, -126);
      b.deco(-23, 24, -129, 3, 3, 0.8); b.deco(-28.5, 25.6, -129, 3, 3, 0.8); b.chip(-28.5, 25.6, -129);
      b.via(-12, 22.4, -131);
      L.goal = [-12, 22.4, -132.4];
      L.lamps = [[-5, 8, -4, 1, 0], [5, 9, -15.5, -1, 0], [14, 10.4, -30.5, -1, 0], [4.6, 10.4, -56, 1, 0], [6, 16.4, -80, 1, 0], [-23, 17.4, -70.5, 1, 0], [-23, 23.4, -102, 1, 0], [-6, 22.4, -134, -1, 0]];
      return L;
    },
    /* 3 — climb the signal tower, then the boss */
    () => {
      const b = builder({ name: 'برج الإشارة', theme: 2, ground: 'water', start: [0, 4, 27], startYaw: 0, seed: 43 }), L = b.L;
      b.roof(0, 4, 25, 14, 13); b.box(-3, 6.35, 24, 'heart'); b.box(3, 6.35, 24); b.roller(-4, 4, 21, 4, 21, 2.6);
      const N = 24, off = 14.4, side = off * 2, per = side * 4, sp = 6.1;
      const at = s => { s = ((s % per) + per) % per; const k = Math.floor(s / side), t = s % side; return k === 0 ? [off - t, off, -1, 0] : k === 1 ? [-off, off - t, 0, -1] : k === 2 ? [-off + t, -off, 1, 0] : [off, -off + t, 0, 1]; };
      const kinds = 'pp.mpfc.pvflpcp.mfpvp.c'.padEnd(N, 'p'); let y = 4;
      for (let i = 0; i < N; i++) {
        y += 1.45; const [x, z, tx, tz] = at(off + 2 + i * sp), k = kinds[i];
        if (k === 'f') b.falling(x, y, z, 3.2, 3.2);
        else if (k === 'm') b.mover(x - tx * 0.8, y, z - tz * 0.8, 3.4, 3.4, tx * 1.6, 0, tz * 1.6, 4);
        else if (k === 'v') b.mover(x, y - 0.5, z, 3.4, 3.4, 0, 1.2, 0, 4);
        else { const w = k === 'c' || k === 'l' ? 4.6 : 3.6; b.plat(x, y, z, w, w, 0.8, { arm: 1 }); if (k === 'c') b.check(x, y, z); if (k === '.') b.flyer(x - tx * 1.5 , y + 1, z - tz * 1.5, x + tx * 1.5, z + tz * 1.5, 1.4); if (k === 'l') b.box(x, y + 2.35, z, 'heart'); }
        if (i % 2 === 0) b.coins(x, y, z, x, y, z, 1); else b.coins(x - tx * 3.4, y, z - tz * 3.4, x - tx * 2.6, y, z - tz * 2.6, 2);
        if (i === 5 || i === 13 || i === 20) { const ox = -tz, oz = tx, sg = (x * ox + z * oz) > 0 ? 1 : -1; b.deco(x + ox * sg * 5.8, y + 0.8, z + oz * sg * 5.8, 2.6, 2.6, 0.6); b.chip(x + ox * sg * 5.8, y + 0.8, z + oz * sg * 5.8); }
      }
      const top = y + 1.4;
      L.solids.push({ x: 0, y: top - 1.2, z: 0, w: 15, d: 15, h: top + 2, kind: 'tower' });
      b.plat(0, top, 0, 24.6, 24.6, 1.2, { arena: 1 });
      const [lx, lz] = at(off + 2 + (N - 1) * sp); L.checks.push({ x: clamp(lx, -10.5, 10.5), y: top, z: clamp(lz, -10.5, 10.5) });
      L.boss = { x: 0, y: top, z: 0, half: 12.3 }; L.goal = [0, top, 0]; L.goalLocked = true;
      L.lamps = [[-5.5, 4, 30, 1, 0], [5.5, 4, 30, -1, 0], [-11, top, -11, 1, 1], [11, top, -11, -1, 1], [11, top, 11, -1, -1], [-11, top, 11, 1, -1]];
      return L;
    },
  ];
  levels.meta = [['سوق المطر', 0], ['سطوح النيون', 1], ['برج الإشارة', 2]];

  /* ───────── simulation ───────── */
  class Sim {
    constructor(L, extraSolids = []) {
      this.L = L; this.t = 0; this.ev = []; this.god = false;
      this.solids = L.solids.concat(extraSolids).filter(s => s.w > 0.05).map((s, i) => { const o = { i, src: s, kind: s.kind, on: true, x: s.x, y: s.y, z: s.z, hw: s.w / 2, hd: s.d / 2, h: s.h, dx: 0, dy: 0, dz: 0, t: 0, st: 0, bump: 0 }; s.ref = o; return o; });
      this.dyn = this.solids.filter(s => s.kind === 'mover' || s.kind === 'fall');
      this.grid = new Map(); this.index(this.solids.filter(s => !this.dyn.includes(s)));
      this.coins = L.coins.map(c => ({ x: c[0], y: c[1], z: c[2], on: true }));
      this.chips = L.chips.map(c => ({ x: c[0], y: c[1], z: c[2], on: true }));
      this.enemies = L.enemies.map(e => ({ ...e, x: e.x0, z: e.z0, dir: 1, u: 0, alive: true, dead: 0, yaw: 0, by: e.y }));
      this.lasers = L.lasers.map(l => ({ ...l, live: false, warn: false }));
      this.checks = L.checks.map(c => ({ ...c, on: false }));
      this.pads = L.pads.map(p => ({ ...p, t: 0 }));
      this.goalOpen = !L.goalLocked; this.won = false;
      const [x, y, z] = L.start; this.spawn = [x, y, z];
      this.p = { x, y, z, vx: 0, vy: 0, vz: 0, yaw: Math.PI, hp: T.maxHp, coins: 0, chips: 0, g: null, onG: false, coy: 0, buf: 0, dj: true, fuel: T.hoverFuel, hover: false, dash: 0, dcd: 0, inv: 0, dead: false, stun: 0, safe: [x, y, z], safeT: 0, ch: 0 };
      if (L.boss) this.resetBoss();
      this.moveDyn(0);
    }
    resetBoss() { const b = this.L.boss; this.boss = { x: b.x, y: b.y, z: b.z - 5, by: b.y, st: 'sleep', t: 0, hp: 3, yaw: 0, waves: [], from: [0, 0], to: [0, 0] }; }
    index(list) { for (const s of list) for (let a = Math.floor((s.x - s.hw) / 8); a <= Math.floor((s.x + s.hw) / 8); a++) for (let c = Math.floor((s.z - s.hd) / 8); c <= Math.floor((s.z + s.hd) / 8); c++) { const k = a * 4096 + c; let l = this.grid.get(k); l || this.grid.set(k, l = []); l.push(s); } }
    addStatic(list) { const l = list.map(s => ({ kind: s.kind, on: true, x: s.x, y: s.y, z: s.z, hw: s.w / 2, hd: s.d / 2, h: s.h, st: 0, bump: 0 })); this.index(l); }
    emit(n, d) { this.ev.push([n, d]); }
    *near(x, z, r) {
      const seen = new Set();
      for (let a = Math.floor((x - r) / 8); a <= Math.floor((x + r) / 8); a++) for (let c = Math.floor((z - r) / 8); c <= Math.floor((z + r) / 8); c++) { const l = this.grid.get(a * 4096 + c); if (l) for (const s of l) if (s.on && !seen.has(s)) { seen.add(s); yield s; } }
      for (const s of this.dyn) if (s.on && Math.abs(s.x - x) < s.hw + r && Math.abs(s.z - z) < s.hd + r) yield s;
    }
    hit(s, x, y, z) { const R = T.R; return x + R > s.x - s.hw && x - R < s.x + s.hw && z + R > s.z - s.hd && z - R < s.z + s.hd && y + T.H > s.y - s.h && y < s.y; }
    blocked(x, y, z) { for (const s of this.near(x, z, 1)) if (this.hit(s, x, y, z)) return s; return null; }
    inZones(x, z) { const Z = this.L.zones; if (!Z) return true; for (const q of Z) if (x > q[0] + 0.4 && x < q[1] - 0.4 && z > q[2] + 0.4 && z < q[3] - 0.4) return true; return false; }
    moveDyn(dt) {
      for (const s of this.dyn) {
        const ox = s.x, oy = s.y, oz = s.z, m = s.src;
        if (s.kind === 'mover') { const u = 0.5 - 0.5 * Math.cos((this.t / m.move.period + m.move.phase) * 6.2832); s.x = m.x + m.move.dx * u; s.y = m.y + m.move.dy * u; s.z = m.z + m.move.dz * u; }
        else {
          if (s.st === 1) { s.t += dt; if (s.t > 0.75) { s.st = 2; s.t = 0; this.emit('drop', s); } }
          else if (s.st === 2) { s.t += dt; s.y -= 12 * s.t * dt + 1 * dt; if (s.t > 1) s.on = false; if (s.t > 3) { s.st = 0; s.t = 0; s.y = m.y; s.on = true; } }
        }
        s.dx = s.x - ox; s.dy = s.y - oy; s.dz = s.z - oz;
      }
    }
    hurt(kx, kz, why) {
      const p = this.p; if (p.inv > 0 || p.dead || this.won) return;
      this.hits = (this.hits || 0) + 1;
      if (!this.god) p.hp--; p.inv = 1.6;
      if (why === 'fall') this.toSafe(); else { p.vx = kx * 8; p.vz = kz * 8; p.vy = 7; p.stun = 0.28; p.dash = 0; }
      this.emit('hurt', why); if (p.hp <= 0) { p.dead = true; this.emit('dead'); }
    }
    toSafe() { const p = this.p; [p.x, p.y, p.z] = p.safe; p.y += 0.05; p.vx = p.vy = p.vz = 0; p.stun = 0.35; p.dash = 0; p.g = null; }
    revive() { const p = this.p; [p.x, p.y, p.z] = this.spawn; p.safe = this.spawn.slice(); p.vx = p.vy = p.vz = 0; p.hp = T.maxHp; p.dead = false; p.inv = 1.5; p.g = null; if (this.boss && this.boss.st !== 'dead') this.resetBoss(); }
    addCoin() { const p = this.p; p.coins++; if (++p.ch >= 25) { p.ch = 0; if (p.hp < T.maxHp) { p.hp++; this.emit('heal'); } } }
    breakCrate(s) { s.on = false; for (let i = 0; i < 2; i++) this.addCoin(); this.emit('crate', s); }
    bumpBox(s) { if (s.st) { this.emit('clank', s); return; } s.st = 1; s.bump = 1; if (s.src.gift === 'heart' && this.p.hp < T.maxHp) { this.p.hp++; this.emit('heal'); this.emit('box', s); } else { for (let i = 0; i < 4; i++) this.addCoin(); this.emit('box', s); } }

    step(inp, dt) {
      const n = Math.max(1, Math.ceil(dt / (1 / 90))), h = dt / n; this.ev.length = 0;
      for (let i = 0; i < n; i++) { this.sub(inp, h); inp = { ...inp, jump: false, dash: false }; }
      return this.ev;
    }
    sub(inp, dt) {
      this.t += dt; const p = this.p; this.moveDyn(dt);
      if (!p.dead) this.player(inp, dt);
      this.actors(dt);
    }
    player(inp, dt) {
      const p = this.p;
      p.inv = Math.max(0, p.inv - dt); p.dcd = Math.max(0, p.dcd - dt); p.stun = Math.max(0, p.stun - dt); p.buf = Math.max(0, p.buf - dt); p.coy = Math.max(0, p.coy - dt);
      // carried by a moving platform
      if (p.g && this.dyn.includes(p.g)) { const nx = p.x + p.g.dx, nz = p.z + p.g.dz; if (!this.blockedBy(nx, p.y + 0.05, nz, p.g)) { p.x = nx; p.z = nz; } p.y = p.g.y; }
      let mx = inp.mx, mz = inp.mz; const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
      if (p.stun > 0 || this.won) { mx = mz = 0; }
      if (inp.jump) p.buf = 0.13;
      if (inp.dash && p.dcd <= 0 && p.stun <= 0 && !this.won) { p.dash = T.dashT; p.dcd = T.dashCd; const a = ml > 0.1 ? Math.atan2(mx, mz) : p.yaw; p.yaw = a; p.dx = Math.sin(a); p.dz = Math.cos(a); this.emit('dash'); }
      if (p.dash > 0) { p.dash -= dt; p.vx = p.dx * T.dashV; p.vz = p.dz * T.dashV; p.vy = 0; if (p.dash <= 0) { p.vx *= 0.45; p.vz *= 0.45; } }
      else {
        const ac = (p.onG ? 62 : 34) * dt, tx = mx * T.speed, tz = mz * T.speed;
        if (p.stun <= 0) { const ex = tx - p.vx, ez = tz - p.vz, el = Math.hypot(ex, ez); if (el > ac) { p.vx += ex / el * ac; p.vz += ez / el * ac; } else { p.vx = tx; p.vz = tz; } }
        if (ml > 0.05 && p.stun <= 0) { let d = Math.atan2(mx, mz) - p.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); p.yaw += d * Math.min(1, dt * 14); }
        p.hover = false;
        if (p.buf > 0 && p.stun <= 0 && !this.won) {
          if (p.coy > 0) { p.vy = T.jump; p.coy = 0; p.buf = 0; p.onG = false; p.g = null; p.cut = true; this.emit('jump'); }
          else if (p.dj) { p.vy = T.djump; p.dj = false; p.buf = 0; p.cut = true; this.emit('djump'); }
        }
        if (p.cut && !inp.held && p.vy > 4) { p.vy *= 0.55; p.cut = false; }
        if (!p.dj && inp.held && p.vy < 0 && p.fuel > 0 && !p.onG) { p.fuel -= dt; p.hover = true; p.vy += (-0.9 - p.vy) * Math.min(1, dt * 14); }
        else p.vy = Math.max(-24, p.vy - T.g * dt * (p.vy < 0 ? 1.12 : 1));
      }
      // horizontal
      const parts = Math.max(1, Math.ceil(Math.hypot(p.vx, p.vz) * dt / 0.25));
      for (let k = 0; k < parts; k++) { this.axis('x', p.vx * dt / parts); this.axis('z', p.vz * dt / parts); }
      // vertical
      const wasG = p.onG, vy0 = p.vy; let ny = p.y + p.vy * dt; p.onG = false; let land = null;
      for (const s of this.near(p.x, p.z, 1)) {
        if (!this.hit(s, p.x, ny - (p.vy <= 0 ? 0.03 : 0), p.z)) continue;
        if (p.vy <= 0 && p.y >= s.y - 0.5) { if (!land || s.y > land.y) land = s; }
        else if (p.vy > 0 && p.y + T.H <= s.y - s.h + 0.3) { ny = s.y - s.h - T.H - 0.001; p.vy = 0; if (s.kind === 'box') this.bumpBox(s); else if (s.kind === 'crate') this.breakCrate(s); else this.emit('clank', s); }
      }
      if (land) { ny = land.y; p.g = land; p.onG = true; }
      else { p.g = null; if (this.L.ground === 'street' && ny <= 0 && p.vy <= 0) { ny = 0; p.onG = true; } }
      p.y = ny;
      if (p.onG) {
        if (!wasG && vy0 < -3) this.emit('land', -vy0);
        p.vy = 0; p.coy = 0.11; p.dj = true; p.fuel = T.hoverFuel;
        if (p.g && p.g.kind === 'fall' && p.g.st === 0) { p.g.st = 1; p.g.t = 0; this.emit('shake', p.g); }
        const bad = !p.g && this.L.hazards.some(q => p.x > q[0] && p.x < q[1] && p.z > q[2] && p.z < q[3]);
        if (bad) { p.inv = 0; this.hurt(0, 0, 'fall'); return; }
        if (!p.g || (!this.dyn.includes(p.g) && p.g.kind !== 'crate' && p.g.kind !== 'box' && Math.abs(p.x - p.g.x) < p.g.hw - 0.25 && Math.abs(p.z - p.g.z) < p.g.hd - 0.25)) { p.safeT += dt; if (p.safeT > 0.15) { p.safe = [p.x, p.y, p.z]; p.safeT = 0; } }
      }
      if ((this.L.ground === 'water' && p.y < 0.1) || p.y < p.safe[1] - 17) { p.inv = 0; this.emit('splash', [p.x, p.y, p.z]); this.hurt(0, 0, 'fall'); }
    }
    blockedBy(x, y, z, skip) { for (const s of this.near(x, z, 1)) if (s !== skip && this.hit(s, x, y, z)) return s; return null; }
    axis(a, d) {
      const p = this.p; if (!d) return; const nx = a === 'x' ? p.x + d : p.x, nz = a === 'z' ? p.z + d : p.z;
      if (!this.inZones(nx, nz) && this.inZones(p.x, p.z)) { a === 'x' ? p.vx = 0 : p.vz = 0; return; }
      const s = this.blocked(nx, p.y + 0.02, nz);
      if (s) {
        if (p.dash > 0 && s.kind === 'crate') { this.breakCrate(s); }
        else if ((p.onG || p.vy <= 0) && s.y - p.y <= T.step && !this.blocked(nx, s.y + 0.02, nz)) { p.y = s.y; }
        else { // already inside something (pushed by a platform)? let the player leave it
          const c = a === 'x' ? s.x : s.z, q = a === 'x' ? p.x : p.z; if (this.hit(s, p.x, p.y + 0.02, p.z) && (q - c) * d > 0) { p.x = nx; p.z = nz; return; }
          a === 'x' ? p.vx = 0 : p.vz = 0; return;
        }
      }
      p.x = nx; p.z = nz;
    }
    actors(dt) {
      const p = this.p, cy = p.y + 0.6;
      for (const c of this.coins) if (c.on && Math.abs(c.x - p.x) < 0.85 && Math.abs(c.z - p.z) < 0.85 && Math.abs(c.y - cy) < 1.05) { c.on = false; this.addCoin(); this.emit('coin', c); }
      for (const c of this.chips) if (c.on && Math.hypot(c.x - p.x, c.y - cy, c.z - p.z) < 1.2) { c.on = false; p.chips++; this.emit('chip', c); }
      for (const s of this.solids) if (s.bump > 0) s.bump = Math.max(0, s.bump - dt * 4);
      for (const q of this.pads) { q.t = Math.max(0, q.t - dt); if (!p.dead && p.vy <= 0.1 && Math.abs(q.x - p.x) < 1.05 && Math.abs(q.z - p.z) < 1.05 && p.y - q.y < 0.35 && p.y > q.y - 0.2) { p.vy = q.v; p.cut = false; p.onG = false; p.g = null; p.coy = 0; p.dj = true; p.dash = 0; p.fuel = T.hoverFuel; q.t = 0.4; this.emit('pad', q); } }
      for (const c of this.checks) if (!c.on && Math.hypot(c.x - p.x, c.z - p.z) < 2.2 && Math.abs(c.y - p.y) < 1.5 && p.onG) { this.checks.forEach(o => o.on = false); c.on = true; this.spawn = [c.x, c.y, c.z]; p.hp = Math.min(T.maxHp, p.hp + 1); this.emit('check', c); }
      for (const l of this.lasers) {
        const u = (this.t + l.phase) % (l.on + l.off);
        l.live = u > l.off; l.warn = !l.live && u > l.off - 0.45;
        if (l.live && !p.dead) { const along = l.axis === 'x' ? p.x - l.x : p.z - l.z, across = l.axis === 'x' ? p.z - l.z : p.x - l.x; if (Math.abs(along) < l.len / 2 && Math.abs(across) < 0.4 && p.y < l.y + 2.7 && p.y > l.y - 1) { const s = Math.sign(across) || 1; this.hurt(l.axis === 'x' ? 0 : s, l.axis === 'x' ? s : 0, 'laser'); } }
      }
      for (const e of this.enemies) {
        if (!e.alive) { e.dead += dt; continue; }
        const len = Math.hypot(e.x1 - e.x0, e.z1 - e.z0) || 1; e.u += e.dir * e.sp * dt / len; if (e.u > 1) { e.u = 1; e.dir = -1; } if (e.u < 0) { e.u = 0; e.dir = 1; }
        e.x = e.x0 + (e.x1 - e.x0) * e.u; e.z = e.z0 + (e.z1 - e.z0) * e.u; e.y = e.type === 'flyer' ? e.by + Math.sin(this.t * 2.2 + e.x0) * 0.25 : e.by;
        const ty = Math.atan2((e.x1 - e.x0) * e.dir, (e.z1 - e.z0) * e.dir); let d = ty - e.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); e.yaw += d * Math.min(1, dt * 8);
        if (p.dead || this.won) continue;
        const dx = p.x - e.x, dz = p.z - e.z, dist = Math.hypot(dx, dz);
        if (dist < 0.95 && p.y < e.y + 1.05 && p.y + T.H > e.y) {
          if (p.dash > 0 || (p.vy < -0.5 && p.y > e.y + 0.4)) { e.alive = false; if (p.dash <= 0) { p.vy = 9.5; p.cut = false; p.dj = true; p.fuel = T.hoverFuel; } this.addCoin(); this.addCoin(); this.emit('kill', e); }
          else if (p.inv <= 0) this.hurt(dx / (dist || 1), dz / (dist || 1), 'enemy');
        }
      }
      if (this.boss) this.bossStep(dt);
      const g = this.L.goal; if (this.goalOpen && !this.won && !p.dead && Math.hypot(g[0] - p.x, g[2] - p.z) < 1.4 && Math.abs(g[1] - p.y) < 2) { this.won = true; this.emit('win'); }
    }
    bossStep(dt) {
      const b = this.boss, p = this.p, B = this.L.boss, inArena = p.y > B.y - 1 && Math.abs(p.x - B.x) < B.half && Math.abs(p.z - B.z) < B.half; b.t += dt;
      const go = s => { b.st = s; b.t = 0; }, dx = p.x - b.x, dz = p.z - b.z, dist = Math.hypot(dx, dz) || 1, lim = B.half - 2;
      if (b.st === 'sleep') { if (inArena && p.onG && !p.dead) { go('wake'); this.emit('boss'); } }
      else if (b.st === 'wake') { if (b.t > 1.4) go('chase'); }
      else if (b.st === 'chase') { const v = 2.8 + (3 - b.hp) * 0.8; if (dist > 0.5) { b.x = clamp(b.x + dx / dist * v * dt, B.x - lim, B.x + lim); b.z = clamp(b.z + dz / dist * v * dt, B.z - lim, B.z + lim); } if (b.t > 2.2) { go('crouch'); this.emit('charge'); } }
      else if (b.st === 'crouch') { if (b.t > 0.55) { go('hop'); b.from = [b.x, b.z]; b.to = [clamp(p.x, B.x - lim, B.x + lim), clamp(p.z, B.z - lim, B.z + lim)]; } }
      else if (b.st === 'hop') { const u = Math.min(1, b.t / 0.95); b.x = b.from[0] + (b.to[0] - b.from[0]) * u; b.z = b.from[1] + (b.to[1] - b.from[1]) * u; b.y = b.by + 18 * u * (1 - u); if (u >= 1) { b.y = b.by; b.waves.push({ x: b.x, z: b.z, r: 1.5, hit: false }); b.again = b.hp < 3 ? 0.55 : 0; go('stun'); this.emit('slam', b); } }
      else if (b.st === 'stun') { if (b.again > 0 && b.t > b.again) { b.again = 0; b.waves.push({ x: b.x, z: b.z, r: 1.5, hit: false }); this.emit('slam', b); } if (b.t > 3.5) go('chase'); }
      else if (b.st === 'hit') { if (b.t > 0.9) go('chase'); }
      if (b.st !== 'dead' && b.st !== 'sleep') b.yaw = Math.atan2(dx, dz);
      for (const w of b.waves) { w.r += 8.5 * dt; const d = Math.hypot(p.x - w.x, p.z - w.z); if (inArena && Math.abs(d - w.r) < 0.45 && p.y < b.by + 0.55 && !p.dead) this.hurt((p.x - w.x) / (d || 1), (p.z - w.z) / (d || 1), 'wave'); }
      b.waves = b.waves.filter(w => w.r < 20);
      if (b.st === 'dead' || p.dead || b.st === 'sleep') return;
      const top = b.st === 'stun' ? 1.7 : 2.4;
      if (dist < 1.9 && p.y < b.y + top && p.y + T.H > b.y) {
        if (p.vy < -0.5 && p.y > b.y + top - 0.8) {
          p.vy = 12; p.cut = false; p.dj = true; p.fuel = T.hoverFuel; p.vx = dx / dist * 6; p.vz = dz / dist * 6;
          if (b.st === 'stun') { b.hp--; b.waves = []; p.inv = Math.max(p.inv, 0.6); if (b.hp <= 0) { go('dead'); this.goalOpen = true; for (let i = 0; i < 20; i++) this.addCoin(); this.emit('bossdead', b); } else { go('hit'); this.emit('bosshit', b); } } else this.emit('clank', b);
        } else if (b.st !== 'stun' && b.st !== 'hit') this.hurt(dx / dist, dz / dist, 'boss');
        else { const q = 1.95 / dist; const nx = b.x + dx * q, nz = b.z + dz * q; if (!this.blocked(nx, p.y + 0.05, nz)) { p.x = nx; p.z = nz; } }
      }
    }
  }
  return { T, levels, Sim, clamp };
})();
if (typeof module !== 'undefined' && !(typeof window !== 'undefined')) module.exports = Core;
