// Autopilot: proves each level can be finished using the real physics and controls.
const C = require('../src/core.js');
let bad = 0;
C.levels.forEach((mk, li) => {
  const L = mk(), S = new C.Sim(L); S.god = true; const p = S.p; let i = 0, last = 0, falls = 0, jumped = false, prevHeld = false; const dt = 1 / 60; let stuck = null, chips = 0;
  const floor = (x, y, z) => { if (L.ground === 'street' && y < 0.7 && !L.hazards.some(q => x > q[0] - .2 && x < q[1] + .2 && z > q[2] - .2 && z < q[3] + .2)) return true; for (const s of S.near(x, z, 1)) if (Math.abs(x - s.x) < s.hw + .1 && Math.abs(z - s.z) < s.hd + .1 && s.y <= y + .5 && s.y > y - 1.6) return true; return false; };
  while (S.t < 600 && !S.won) {
    const inp = { mx: 0, mz: 0, jump: false, held: false, dash: false };
    const r = L.route[i];
    if (r) {
      const s = r.ref || r, tx = r.pt ? r.x : C.clamp(p.x, s.x - Math.max(0, s.hw - 1.2), s.x + Math.max(0, s.hw - 1.2)), tz = r.pt ? r.z : C.clamp(p.z, s.z - Math.max(0, s.hd - 1.2), s.z + Math.max(0, s.hd - 1.2));
      const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), ty = s.y;
      if ((r.pt ? d < .7 && Math.abs(p.y - r.y) < 1.2 : p.g === s && d < .9)) { i++; last = S.t; continue; }
      let go = 1; const ux = dx / (d || 1), uz = dz / (d || 1);
      if (p.onG) {
        const ahead = floor(p.x + ux * .55, p.y, p.z + uz * .55), wall = ty > p.y + .4;
        const edge = r.pt ? d : Math.hypot(Math.max(0, Math.abs(p.x - s.x) - s.hw), Math.max(0, Math.abs(p.z - s.z) - s.hd));
        const mov = s.kind === 'mover', need = (!ahead && p.g !== s && !(r.pt && r.y < p.y - .5)) || (wall && edge < 1.6);
        if (need) { if (s.on === false || s.st === 2 || (mov && (edge > 3.4 || ty > p.y + 2.2))) go = 0; else { inp.jump = inp.held = true; } }
        if (mov && p.g && p.g.kind !== 'mover' && ty > p.y + 2.5) go = 0;
        for (const l of S.lasers) { const a = l.axis === 'x' ? l.z - p.z : l.x - p.x, u = l.axis === 'x' ? uz : ux; if (Math.abs(l.y - p.y) < 1 && a * u > 0 && Math.abs(a) < 2 && Math.abs(a) > .7) { const c = (S.t + l.phase) % (l.on + l.off); if (c > l.off * .45) go = 0; } }
      } else { inp.held = true; const up = ty > p.y - .1, hd = Math.hypot(Math.max(0, Math.abs(p.x - s.x) - (s.hw || .5)), Math.max(0, Math.abs(p.z - s.z) - (s.hd || .5))); if (p.vy < 1 && p.dj && (hd > .1 && !r.pt || up && p.vy < 0) && p.y < ty + 1.2) inp.jump = true; }
      inp.mx = ux * go * Math.min(1, d * 2); inp.mz = uz * go * Math.min(1, d * 2);
    } else { // boss, then goal
      const b = S.boss;
      if (b && b.st !== 'dead') {
        let dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz) || 1; inp.held = true;
        const wv = b.waves.some(w => { const q = Math.hypot(p.x - w.x, p.z - w.z) - w.r; return q > 0 && q < 1.4; });
        if (b.st === 'stun' && b.t > .3) { if (wv && p.onG) inp.jump = true; else if (b.waves.some(w => Math.hypot(p.x - w.x, p.z - w.z) > w.r - .5) && d < 5) { dx = -dx; dz = -dz; } inp.mx = dx / d; inp.mz = dz / d; if (p.onG && d < 4 && dx * (b.x - p.x) >= 0) inp.jump = true; else if (!p.onG && p.dj && p.vy < 1) inp.jump = true; }
        else { const A = L.boss; let ax = -dx / d - (p.x - A.x) / 9, az = -dz / d - (p.z - A.z) / 9; inp.mx = ax + dz / d; inp.mz = az - dx / d; for (const w of b.waves) { const wd = Math.hypot(p.x - w.x, p.z - w.z) - w.r; if (wd > 0 && wd < 1.6 && p.onG) inp.jump = true; } if (Math.abs(p.x - A.x) > 11) inp.mx = -Math.sign(p.x - A.x); if (Math.abs(p.z - A.z) > 11) inp.mz = -Math.sign(p.z - A.z); }
      } else { inp.mx = L.goal[0] - p.x; inp.mz = L.goal[2] - p.z; }
    }
    for (const [n, w] of S.step(inp, dt)) { if (n === 'hurt' && w === 'fall') falls++; }
    if (S.t - last > 60 && i < L.route.length) { stuck = { i, r: { x: r.x, y: r.y, z: r.z, kind: r.kind }, p: [p.x, p.y, p.z].map(v => +v.toFixed(1)) }; break; }
    if (falls > 12) { stuck = { falls, i, r: { x: r && r.x, y: r && r.y, z: r && r.z, kind: r && r.kind }, p: p.safe }; break; }
  }
  // chips must sit on something
  for (const c of L.chips) if (!L.solids.some(s => Math.abs(s.x - c[0]) < s.w / 2 && Math.abs(s.z - c[2]) < s.d / 2 && Math.abs(s.y + 1 - c[1]) < .2)) { console.log('  chip floating', c); bad++; }
  console.log(`level ${li + 1} won=${S.won} time=${S.t.toFixed(0)}s hits=${S.hits || 0} falls=${falls} route=${i}/${L.route.length} coins=${p.coins} chips total=${L.chips.length}`, stuck || ''); if (!S.won) bad++;
});
process.exit(bad ? 1 : 0);
