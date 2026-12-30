/* world.js — builds a level's city: everything repeated is an InstancedMesh generated from a seed */
const World = (() => {
  const C = (h, k = 1) => new THREE.Color(h).multiplyScalar(k), V3 = THREE.Vector3;
  const themes = [
    { top: '#071a24', hor: '#7a2f4a', fog: '#1d2433', fogD: .0125, warm: C('#ff9a4a', 1.5), cool: C('#48d6d0', 1.2), neon: ['#ff3d6e', '#19e0d0', '#ffb02e', '#ff6a3d', '#6df07a'], rim: '#19e0d0', rim2: '#ffb02e', sun: C('#ffb7a0', 2.4), shaft: C('#ff7f8c', .012), moon: '#ffc6a8', hemi: ['#4f7f93', '#3a1f2a', .55], sunDir: [-.42, .5, -.78], grade: { lift: [.0, .012, .02], gamma: [1, 1.02, 1.05], gain: [1.05, .99, .97], sh: [.36, .56, .64], hi: [.62, .5, .42], sat: 1.14, exp: 1.12, bloom: .17 } },
    { top: '#06201f', hor: '#8a5a1e', fog: '#1c3130', fogD: .0085, warm: C('#ffc05a', 1.5), cool: C('#4affb0', 1.05), neon: ['#ffa01e', '#2bf09a', '#ff4b3a', '#ffe14d', '#29c8ff'], rim: '#ffa01e', rim2: '#2bf09a', sun: C('#ffe0a0', 2.3), shaft: C('#ffb65a', .0065), moon: '#ffe3a4', hemi: ['#5f9a86', '#40280f', .55], sunDir: [.5, .46, -.72], grade: { lift: [.004, .014, .01], gamma: [1.02, 1.03, .98], gain: [1.05, 1.01, .92], sh: [.38, .6, .54], hi: [.63, .54, .36], sat: 1.12, exp: 1.12, bloom: .17 } },
    { top: '#0b0d2b', hor: '#5a2140', fog: '#1e2140', fogD: .0085, warm: C('#ff6f6a', 1.4), cool: C('#7fb4ff', 1.35), neon: ['#5aa8ff', '#ff3355', '#b9e3ff', '#ff8a3a', '#7d7bff'], rim: '#7cc0ff', rim2: '#ff3355', sun: C('#bcd2ff', 2.7), shaft: C('#8fb0ff', .012), moon: '#dfe9ff', hemi: ['#6d86c9', '#3a1830', .6], sunDir: [-.6, .5, .3], grade: { lift: [.008, .008, .022], gamma: [1, 1, 1.06], gain: [1.02, .99, 1.04], sh: [.42, .47, .68], hi: [.6, .5, .5], sat: 1.1, exp: 1.16, bloom: .17 } },
  ];
  const WORDS = ['شاورما', 'سينما', 'مقهى', 'ألعاب', 'فندق', 'صيدلية', 'عصير', 'ورد', 'موسيقى', 'مخبز', 'نجوم', 'كهرباء', 'قطار', 'حلويات', 'مفتوح', 'نيون'];
  function atlas() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.direction = 'rtl';
    WORDS.forEach((w, i) => {
      const x = (i % 2) * 512 + 256, y = Math.floor(i / 2) * 128 + 64; g.save(); g.beginPath(); g.rect(x - 256, y - 64, 512, 128); g.clip(); g.font = '800 72px Changa, "Segoe UI", Tahoma, sans-serif';
      const draw = (col, lw, bl) => { g.strokeStyle = col; g.lineWidth = lw; g.shadowColor = '#fff'; g.shadowBlur = bl; g.beginPath(); if (i % 3 === 0) g.roundRect(x - 236, y - 50, 472, 100, 26); else if (i % 3 === 1) { g.moveTo(x - 220, y + 50); g.lineTo(x + 220, y + 50); g.moveTo(x - 220, y - 50); g.lineTo(x + 220, y - 50); } else g.roundRect(x - 240, y - 52, 480, 104, 6); g.stroke(); g.strokeText(w, x, y + 6); };
      draw('rgba(255,255,255,.28)', 15, 18); draw('rgba(255,255,255,.55)', 8, 0); draw('#fff', 3, 0); g.restore();
    });
    const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
  }
  const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new V3(), S = new V3(), Y = new V3(0, 1, 0);
  const boxGeo = () => new THREE.BoxGeometry(1, 1, 1);

  class Batch { // collects boxes, then becomes one InstancedMesh
    constructor() { this.a = []; }
    add(x, y, z, w, h, d, col = '#ffffff', glow = null, style = 0, seed = 0, lit = 0, gi = 1) { this.a.push({ x, y, z, w, h, d, col, glow, style, seed, lit, gi }); return this.a.length - 1; }
    mesh(mat, shadow = true) {
      const n = Math.max(1, this.a.length), g = boxGeo(), m = new THREE.InstancedMesh(g, mat, n), gl = new Float32Array(n * 3), inf = new Float32Array(n * 4), c = new THREE.Color(); m.count = this.a.length;
      this.a.forEach((b, i) => { m.setMatrixAt(i, M4.makeScale(b.w, b.h, b.d).setPosition(b.x, b.y, b.z)); m.setColorAt(i, c.set(b.col)); if (b.glow) { c.set(b.glow); gl.set([c.r, c.g, c.b], i * 3); } inf.set([b.style, b.seed, b.lit, b.glow ? b.gi : 0], i * 4); });
      g.setAttribute('aGlow', new THREE.InstancedBufferAttribute(gl, 3)); g.setAttribute('aInfo', new THREE.InstancedBufferAttribute(inf, 4)); m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; return m;
    }
  }
  let shared;
  async function initShared(R) {
    const sets = await Gfx.bake();
    shared = { sets, atlas: atlas(), panel: Gfx.cityMat(sets.panel, .28), brick: Gfx.cityMat(sets.brick, .3), metal: Gfx.cityMat(sets.metal, .3), pm: new THREE.PMREMGenerator(R) }; shared.pm.compileCubemapShader();
    return shared;
  }
  const SKY = `varying vec3 vD; uniform vec3 uTop, uHor, uMoon, uDir, uFog; uniform float uTime; ${Gfx.NOISE}
    void main(){ vec3 d = normalize(vD); float h = d.y; vec3 c = mix(uHor*.5, uTop, smoothstep(-.02,.5,h)); c = mix(uFog, c, smoothstep(-.02,.16,h)); 
      float a = acos(clamp(dot(d, uDir), -1., 1.)); float r = .125; float disc = smoothstep(r, r-.004, a); vec3 t = normalize(cross(uDir, vec3(0,1,0))), b = cross(t, uDir); vec2 q = vec2(dot(d,t), dot(d,b))/sin(r); float cr = vn(q*3.+4.)*.6 + vn(q*8.)*.4;
      vec2 sp = d.xz/(abs(d.y)+.25); float cl = vn(sp*2.2 + uTime*.01)*.55 + vn(sp*5. - uTime*.016)*.3 + vn(sp*11.)*.15; cl = smoothstep(.42,.8,cl)*smoothstep(.02,.2,h);
      float st = step(.9975, h21(floor(d.xy*220.+d.z*140.)))*smoothstep(.2,.6,h); c += st*.5;
      c += uMoon * disc * (.55 + .75*cr) * smoothstep(1.05,.2,length(q)*.75) * 1.9; c += uMoon * (.24*exp(-max(a-r,0.)*7.) + .09*exp(-a*1.6)); c = mix(c, uHor*.55 + uMoon*.35*exp(-a*3.), cl*.55); gl_FragColor = vec4(c, 1.); }`;

  function build(idx, L, sim, pipe) {
    const T = themes[idx], scene = new THREE.Scene(), r = rng(L.seed * 977), root = scene, q = pipe.q, W = { scene, theme: T, L, sim, noReflect: [], lights: [], cones: [], anim: [] };
    const pick = a => a[Math.floor(r() * a.length)], nc = () => pick(T.neon);
    scene.fog = new THREE.FogExp2(T.fog, T.fogD); Gfx.U.warm.value.copy(T.warm); Gfx.U.cool.value.copy(T.cool);
    const G = pipe.grade, g = T.grade; G.lift.setRGB(...g.lift); G.gamma.setRGB(...g.gamma); G.gain.setRGB(...g.gain); G.sh.setRGB(...g.sh); G.hi.setRGB(...g.hi); G.sat = g.sat; G.exp = g.exp; G.bloom = g.bloom;
    const sunDir = new V3(...T.sunDir).normalize(), lin = h => { const c = new THREE.Color(h); return c; };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: SKY, uniforms: { uTop: { value: lin(T.top) }, uHor: { value: lin(T.hor) }, uFog: { value: lin(T.fog) }, uMoon: { value: lin(T.moon) }, uDir: { value: sunDir }, uTime: Gfx.U.time } })); sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky); W.sky = sky;
    // lights
    const sun = W.sun = new THREE.DirectionalLight(T.sun.clone(), 1); sun.castShadow = true; sun.shadow.mapSize.set(q.shadow, q.shadow); Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 190 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; scene.add(sun, sun.target); W.sunDir = sunDir;
    scene.add(new THREE.HemisphereLight(T.hemi[0], T.hemi[1], T.hemi[2]));
    W.points = Array.from({ length: q.pts }, () => { const p = new THREE.PointLight(0xffffff, 0, 17, 1.6); p.slot = null; p.k = 0; scene.add(p); return p; });

    /* city blocks */
    const brick = new Batch(), panel = new Batch(), metal = new Batch(), emis = new Batch(), extra = [], signs = [], screens = [];
    const light = (x, y, z, col, k = 1) => W.lights.push({ p: new V3(x, y, z), c: new THREE.Color(col), k });
    const solidRects = L.solids.map(s => { const m = s.move || { dx: 0, dy: 0, dz: 0 }; return [Math.min(s.x, s.x + m.dx) - s.w / 2, Math.max(s.x, s.x + m.dx) + s.w / 2, Math.min(s.z, s.z + m.dz) - s.d / 2, Math.max(s.z, s.z + m.dz) + s.d / 2]; });
    const placed = [], over = (a, m, b) => a[0] - m < b[1] && a[1] + m > b[0] && a[2] - m < b[3] && a[3] + m > b[2];
    const nearest = (x, z) => { let bd = 1e9, bx = 0, bz = 0; const pts = L.zones ? L.route : L.solids; for (const s of pts) { const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; bx = s.x; bz = s.z; } } return [bd, bx, bz]; };
    const face = (x, z, w, d, nx, nz) => [x + nx * (w / 2 + .12), z + nz * (d / 2 + .12), Math.atan2(nx, nz)];
    const dress = (x, z, w, d, h, nx, nz, base) => { // signs, pipes, AC units on the face that looks at the player
      const span = nx ? d : w, tx = nz ? 1 : 0, tz = nx ? 1 : 0, [fx, fz, yaw] = face(x, z, w, d, nx, nz);
      const n = 1 + Math.floor(r() * 2.4); for (let i = 0; i < n; i++) { const col = nc(), vert = r() < .45 && h - base > 12, ww = vert ? 6 + r() * 3 : Math.min(span * .85, 4 + r() * 3.5), hh = ww / 4, y = base + 4.7 + (vert ? ww / 2 : hh / 2) + r() * Math.min(9, Math.max(0, h - base - 9)); const o = (r() - .5) * Math.max(0, span - (vert ? hh : ww)), px = fx + tx * o + nx * .15, pz = fz + tz * o + nz * .15; if (vert && r() < .7) { signs.push([px + nx * (hh / 2 + .1), y, pz + nz * (hh / 2 + .1), yaw + Math.PI / 2, ww, hh, 1, col]); metal.add(px + nx * .2, y, pz + nz * .2, .3, .2, .3, '#444'); } else signs.push([px, y, pz, yaw, ww, hh, vert ? 1 : 0, col]); light(px + nx * 1.2, y, pz + nz * 1.2, col, .8 + ww * .1); }
      for (let i = 0; i < span * .5; i++) { const o = (r() - .5) * (span - 1), y = base + 5 + r() * Math.min(26, h - base - 6); metal.add(fx + tx * o + nx * .25, y, fz + tz * o + nz * .25, tx ? 1 : .7, .75, tz ? 1 : .7, pick(['#8b9296', '#6c757a', '#9b8f80']), null, 0, r()); }
      const o = (r() < .5 ? -1 : 1) * (span / 2 - .5); metal.add(fx + tx * o, base + (h - base) / 2, fz + tz * o, .22, h - base, .22, '#6d5a4c', null, 0, r());
      if (r() < .3 && h - base > 14) { const sw = Math.min(span * .8, 6 + r() * 3), sh = sw * (.6 + r() * .7), y = base + 9 + sh / 2 + r() * 5; if (y + sh / 2 < h) { const c = nc(); screens.push([fx + nx * .3, y, fz + nz * .3, yaw, sw, sh, c, r()]); metal.add(fx + nx * .1, y, fz + nz * .1, tx ? sw + .4 : .3, sh + .4, tz ? sw + .4 : .3, '#333'); light(fx + nx * 3, y, fz + nz * 3, c, 2); } }
    };
    const building = (x, z, w, d, h, shop, nx, nz, dr) => {
      const col = pick(['#b8a99c', '#8d9ca3', '#a8877c', '#9aa08c', '#7f8794', '#c2b49a']); (r() < .6 ? brick : panel).add(x, h / 2 - 1.5, z, w, h + 3, d, col, shop ? nc() : null, shop ? 2 : 1, r(), .16 + r() * .22, 0); placed.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2]);
      extra.push({ x, y: h, z, w, d, h: h + 3, kind: 'city' });
      if (dr) dress(x, z, w, d, h, nx, nz, 0);
      const k = 1 + r() * 3; for (let i = 0; i < k; i++) { const s = 1 + r() * 2.5; metal.add(x + (r() - .5) * (w - 3), h + s * .4, z + (r() - .5) * (d - 3), s, s * .8, s * 1.2, '#777f85', null, 0, r()); }
      if (h > 26) { const a = 4 + r() * 9; metal.add(x, h + a / 2, z, .16, a, .16, '#999'); emis.add(x, h + a, z, .35, .35, .35, '#ff2a2a'); }
    };
    if (L.zones) { // continuous shopfronts along the streets
      for (const [x0, z0, x1, z1] of L.rows) {
        const len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len; let nx = uz, nz = -ux; const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, inside = (x, z) => L.zones.some(q => x > q[0] && x < q[1] && z > q[2] && z < q[3]); if (!inside(mx + nx * 2, mz + nz * 2)) { nx = -nx; nz = -nz; }
        for (let t = 0; t < len - .5;) { let w = Math.min(7 + r() * 6, len - t); if (len - t - w < 4) w = len - t; const dep = 7, h = 9 + r() * r() * 34, cx = x0 + ux * (t + w / 2) - nx * dep / 2, cz = z0 + uz * (t + w / 2) - nz * dep / 2; building(cx, cz, Math.abs(ux) > .5 ? w : dep, Math.abs(uz) > .5 ? w : dep, h, true, nx, nz, true);
          if (r() < .75) panel.add(cx + nx * (dep / 2 + .8), 3.75, cz + nz * (dep / 2 + .8), nx ? 1.6 : w * .8, .14, nz ? 1.6 : w * .8, '#8a8f92', nc(), 0, r(), 0, .9);
          t += w; }
      }
    }
    const bx = [1e9, -1e9, 1e9, -1e9]; solidRects.forEach(s => { bx[0] = Math.min(bx[0], s[0]); bx[1] = Math.max(bx[1], s[1]); bx[2] = Math.min(bx[2], s[2]); bx[3] = Math.max(bx[3], s[3]); });
    const step = 15, m = 75;
    for (let gx = bx[0] - m; gx < bx[1] + m; gx += step) for (let gz = bx[2] - m; gz < bx[3] + m; gz += step) {
      const w = 8 + r() * 5, d = 8 + r() * 5, x = gx + (r() - .5) * 3, z = gz + (r() - .5) * 3, rc = [x - w / 2, x + w / 2, z - d / 2, z + d / 2]; if (r() < .1) continue;
      if (placed.some(p => over(rc, .3, p)) || (L.zones ? L.zones.some(p => over(rc, 7.5, p)) : solidRects.some(p => over(rc, idx === 2 ? 11 : 7, p)))) continue;
      const [bd, nxp, nzp] = nearest(x, z), dx = nxp - x, dz = nzp - z, ax = Math.abs(dx) > Math.abs(dz); const base = L.zones ? 14 : idx === 1 ? 12 + (-Math.max(-124, Math.min(0, z)) * .1) : 22, h = base + r() * 16 + Math.max(0, bd - 25) * (.25 + r() * .5);
      building(x, z, w, d, h, false, ax ? Math.sign(dx) : 0, ax ? 0 : Math.sign(dz), !L.zones && bd < 34);
    }

    /* walkable geometry */
    const rimOf = s => s.kind === 'mover' ? T.rim2 : s.kind === 'fall' ? '#ff4a3a' : T.rim, dyn = new Batch(), crates = new Batch(), boxes = new Batch(); W.dynList = []; W.crateList = []; W.boxList = [];
    for (const s of L.solids) { const y = s.y - s.h / 2;
      if (s.kind === 'mover' || s.kind === 'fall') { W.dynList.push(s.ref); dyn.add(s.x, y, s.z, s.w, s.h, s.d, s.kind === 'fall' ? '#b39a94' : '#c9d2d6', rimOf(s), 0, r(), 0, 1.25); }
      else if (s.kind === 'crate') { W.crateList.push(s.ref); crates.add(s.x, y, s.z, s.w, s.h, s.d, '#ffa65c', null, 0, r()); }
      else if (s.kind === 'box') { W.boxList.push(s.ref); boxes.add(s.x, y, s.z, s.w, s.h, s.d, '#ffffff', '#ffc531', 0, r()); }
      else if (s.kind === 'metal') metal.add(s.x, y, s.z, s.w, s.h, s.d, pick(['#c8553d', '#2f8f8a', '#d9a441', '#5a7fa8']), T.rim, 0, r(), 0, .9);
      else if (s.kind === 'roof') { brick.add(s.x, y, s.z, s.w, s.h, s.d, '#b0a498', T.rim, 1, r(), .3, 1); // parapet dressing, purely visual
        for (let i = 0; i < 2; i++) signs.push([s.x + (i ? -1 : 1) * (s.w / 2 + .14), s.y - 2.2 - r() * 2, s.z + (r() - .5) * 3, i ? -Math.PI / 2 : Math.PI / 2, 5.4, 1.35, 0, nc()]); signs.push([s.x, s.y - 1.7, s.z + s.d / 2 + .14, 0, 5.4, 1.35, 0, nc()]); }
      else if (s.kind === 'tower') { panel.add(s.x, y, s.z, s.w, s.h, s.d, '#9fb0c4', T.rim, 1, .37, .42, 1); for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) { const a = k * Math.PI / 2, nx = Math.round(Math.sin(a)), nz = Math.round(Math.cos(a)), yy = 8 + j * 9 + k * 1.7, cc = nc(); if (yy + 5 > s.y) continue; if ((j + k) % 2) screens.push([nx * 7.9, yy, nz * 7.9, a, 7, 5, cc, r()]); else signs.push([nx * 7.8, yy, nz * 7.8, a, 9, 2.25, 0, cc]); light(nx * 11, yy, nz * 11, cc, 2); } }
      else { panel.add(s.x, y, s.z, s.w, s.h, s.d, s.arena ? '#8fa0b8' : '#c4ccd2', rimOf(s), 0, r(), 0, 1.15); if (s.arm) { const l = Math.max(Math.abs(s.x), Math.abs(s.z)) - 7; Math.abs(s.x) > Math.abs(s.z) ? metal.add(Math.sign(s.x) * (7 + l / 2), s.y - .95, s.z, l, .3, .5, '#69768a') : metal.add(s.x, s.y - .95, Math.sign(s.z) * (7 + l / 2), .5, .3, l, '#69768a'); } else if (!L.zones && !s.arena && s.y > 5) metal.add(s.x, s.y / 2 - .5, s.z, .5, s.y, .5, '#5b6468'); }
    }
    for (const s of W.dynList) light(s.x, s.y + .4, s.z, s.kind === 'fall' ? '#ff4a3a' : T.rim2, .5);

    /* lamps: post + arm + head + volumetric cone */
    for (const [x, y, z, dx, dz] of L.lamps) { const l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, hx = x + ux * 1.5, hz = z + uz * 1.5; metal.add(x, y + 2.7, z, .18, 5.4, .18, '#4d565c'); metal.add(x, y + .2, z, .42, .4, .42, '#4d565c'); metal.add(x + ux * .75, y + 5.4, z + uz * .75, ux ? 1.7 * Math.abs(ux) : .12, .12, uz ? 1.7 * Math.abs(uz) : .12, '#4d565c'); emis.add(hx, y + 5.28, hz, .55, .1, .55, '#ffe2b8'); W.cones.push({ p: new V3(hx, y + 5.2, hz), d: new V3(ux * .06, -1, uz * .06).normalize(), len: 8, w: .42, c: C(T.warm.getHex(), 1).lerp(new THREE.Color('#ffe2b8'), .6).multiplyScalar(.2) }); light(hx, y + 4.4, hz, '#ffd9a0', 1.5); }
    if (!L.zones) for (let i = 0; i < 5; i++) { const s = pick(L.route), a = r() * 6.28, R0 = 26 + r() * 14, c = { p: new V3(s.x + Math.cos(a) * R0, 1, s.z + Math.sin(a) * R0), d: new V3(0, 1, 0), len: 70, w: .07, c: C(pick(T.neon), .8), sweep: r() * 6.28 }; W.cones.push(c); }
    /* lantern strings */
    for (const [x0, z0, x1, z1] of L.strings) { const n = 13, cc = nc(); for (let i = 0; i <= n * 3; i++) { const t = i / (n * 3), y = 6.4 - 1.5 * 4 * t * (1 - t), x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; metal.add(x, y, z, Math.abs(x1 - x0) / (n * 3) + .02, .03, .03 + Math.abs(z1 - z0) / (n * 3), '#222'); if (i % 3 === 1) emis.add(x, y - .22, z, .24, .32, .24, i % 2 ? cc : '#ffc98a'); } light((x0 + x1) / 2, 4.6, (z0 + z1) / 2, cc, 1.1); }

    const add = o => (scene.add(o), o);
    W.dressing = [add(brick.mesh(shared.brick)), add(panel.mesh(shared.panel)), add(metal.mesh(shared.metal))];
    W.dyn = add(dyn.mesh(shared.panel)); W.crates = add(crates.mesh(shared.panel)); W.boxes = add(boxes.mesh(new THREE.MeshStandardMaterial({ color: '#6b4a1c', emissive: '#ffb52e', emissiveIntensity: .8, roughness: .35, metalness: .3, emissiveMap: boxTex() }))); W.boxes.material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor * vColor;'); };
    const eg = boxGeo(), em = new THREE.InstancedMesh(eg, new THREE.MeshBasicMaterial({ color: 0xffffff }), Math.max(1, emis.a.length)); em.count = emis.a.length; const c = new THREE.Color(); emis.a.forEach((b, i) => { em.setMatrixAt(i, M4.makeScale(b.w, b.h, b.d).setPosition(b.x, b.y, b.z)); em.setColorAt(i, c.set(b.col).multiplyScalar(4)); }); em.frustumCulled = false; add(em);

    /* neon signs */
    { const g = new THREE.PlaneGeometry(1, 1), n = Math.max(1, signs.length), uvo = new Float32Array(n * 3), col = new Float32Array(n * 3); const sm = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { t: { value: shared.atlas }, uTime: Gfx.U.time, uD: { value: T.fogD } }, vertexShader: 'attribute vec3 aU, aC; varying vec2 vUv; varying vec3 vC; varying float vS, vZ; void main(){ vUv = (uv + vec2(aU.x, aU.y)) * vec2(.5,.125); vC = aC; vS = aU.z; vec4 p = modelViewMatrix * instanceMatrix * vec4(position,1.); vZ = -p.z; gl_Position = projectionMatrix * p; }', fragmentShader: `uniform sampler2D t; uniform float uTime, uD; varying vec2 vUv; varying vec3 vC; varying float vS, vZ; ${Gfx.NOISE} void main(){ float l = texture2D(t, vUv).r; float fl = vS > .86 ? step(.35, vn(vec2(uTime*9., vS*99.))) * .9 + .1 : .93 + .07*sin(uTime*60.+vS*9.); vec3 c = mix(vC, vec3(1.), smoothstep(.72, 1., l)*.75) * l * l * 5.5 * fl * exp(-pow(vZ*uD, 2.)); gl_FragColor = vec4(gl_FrontFacing ? c : c*.6, 1.); }` }), n); sm.count = signs.length;
      signs.forEach((s, i) => { const [x, y, z, yaw, w, h, vert, cc] = s, k = Math.floor(r() * 16); Q.setFromAxisAngle(Y, yaw); if (vert) Q.multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 0, 1), Math.PI / 2)); sm.setMatrixAt(i, M4.compose(P.set(x, y, z), Q, S.set(w, h, 1))); uvo.set([k % 2, 7 - Math.floor(k / 2), r()], i * 3); c.set(cc); col.set([c.r, c.g, c.b], i * 3); }); g.setAttribute('aU', new THREE.InstancedBufferAttribute(uvo, 3)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(col, 3)); sm.frustumCulled = false; add(sm); }
    /* animated billboards */
    { const g = new THREE.PlaneGeometry(1, 1), n = Math.max(1, screens.length), col = new Float32Array(n * 4); const sm = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ uniforms: { uTime: Gfx.U.time, uD: { value: T.fogD }, uF: { value: lin(T.fog) } }, vertexShader: 'attribute vec4 aC; varying vec2 vUv; varying vec4 vC; varying float vZ; void main(){ vUv = uv; vC = aC; vec4 p = modelViewMatrix * instanceMatrix * vec4(position,1.); vZ = -p.z; gl_Position = projectionMatrix * p; }', fragmentShader: `uniform float uTime, uD; uniform vec3 uF; varying vec2 vUv; varying vec4 vC; varying float vZ; ${Gfx.NOISE}
        void main(){ vec2 u = vUv; float t = uTime + vC.w*40.; float k = floor(mod(t/7. + vC.w*3., 3.)); vec3 a = vC.rgb, b = vC.gbr; vec3 c; float gl = step(.985, vn(vec2(t*6., 1.)))*.06; u.x += gl*sin(u.y*40.);
          if (k < .5) { vec2 q = (u-.5)*2.; float e = length(q*vec2(1.,1.6)); float blink = smoothstep(.0,.1,abs(sin(t*.7))-.06); float iris = smoothstep(.42,.38,length(q-vec2(.25*sin(t),0.)))*step(abs(q.y), .5*blink); c = mix(a*.18, a*1.1, smoothstep(.95,.9,e)*step(abs(q.y),.55*blink)); c = mix(c, b*1.4, iris); c *= 1.-smoothstep(.16,.13,length(q-vec2(.25*sin(t),0.)))*.9; }
          else if (k < 1.5) { float x = floor(u.x*14.); float h = .2 + .7*vn(vec2(x*3.1, t*2.4)); c = mix(b*.12, mix(a, b, u.y)*1.3, step(u.y, h)*step(.2, fract(u.x*14.))*step(.25, fract(u.y*18.))); }
          else { vec2 q = (u-vec2(.5,.35))*vec2(2.,2.4); float s = smoothstep(.8,.78,length(q))*step(.12, fract(u.y*11.-t*.3) + step(.5,u.y)); c = mix(mix(b*.1, a*.35, u.y), mix(a, b, u.y*1.3)*1.6, s*step(.22,u.y)); c += a*.8*step(u.y,.22)*step(.9, max(fract(u.x*12.), fract(.6/(.23-u.y)*.12 + t))); }
          c *= .72 + .28*sin(vUv.y*420.); c *= smoothstep(0.,.02,vUv.x)*smoothstep(1.,.98,vUv.x)*smoothstep(0.,.02,vUv.y)*smoothstep(1.,.98,vUv.y); gl_FragColor = vec4(mix(uF, c*1.5, exp(-pow(vZ*uD, 2.))), 1.); }` }), n); sm.count = screens.length;
      screens.forEach((s, i) => { Q.setFromAxisAngle(Y, s[3]); sm.setMatrixAt(i, M4.compose(P.set(s[0], s[1], s[2]), Q, S.set(s[4], s[5], 1))); c.set(s[6]); col.set([c.r, c.g, c.b, s[7]], i * 4); }); g.setAttribute('aC', new THREE.InstancedBufferAttribute(col, 4)); sm.frustumCulled = false; add(sm); }

    /* ground / canal */
    const gm = Gfx.groundMat(shared.sets.asphalt); gm.userData.u.uWater.value = L.ground === 'water' ? 1 : 0; const ground = W.ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700).rotateX(-Math.PI / 2), gm); ground.receiveShadow = true; ground.position.set((bx[0] + bx[1]) / 2, 0, (bx[2] + bx[3]) / 2); add(ground);
    if (L.zones) { const mk = new THREE.MeshStandardMaterial({ color: '#c9cdbf', roughness: .7, transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), g = new THREE.PlaneGeometry(.22, 2.4).rotateX(-Math.PI / 2), im = new THREE.InstancedMesh(g, mk, 80); let k = 0; for (let z = -6; z > -90; z -= 5) if (z > -48 || z < -66) im.setMatrixAt(k++, M4.makeTranslation(0, .012, z)); for (let z = -114; z > -190; z -= 5) if (z > -131 || z < -158) im.setMatrixAt(k++, M4.makeTranslation(61, .012, z)); im.count = k; im.frustumCulled = false; add(im); W.noReflect.push(im); }
    for (const h of L.hazards) { const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: Gfx.U.time, uS: { value: new THREE.Vector2(h[1] - h[0], h[3] - h[2]) } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: `varying vec2 vUv; uniform float uTime; uniform vec2 uS; ${Gfx.NOISE} void main(){ vec2 p = vUv*uS; float a = 0.; for(int i=0;i<3;i++){ float f = float(i); float n = vn(p*(.55+f*.4) + vec2(uTime*(1.1+f), -uTime*.8) + f*9.)*.65 + vn(p*(1.9+f) - uTime*1.7)*.35; a += .010/(abs(n-.5)+.012); } vec2 e = min(p, uS-p); float ed = smoothstep(.14,.05,min(e.x,e.y)); float fl = .7+.3*vn(vec2(uTime*14.,3.)); vec3 c = vec3(.06,.42,1.)*a*a*.85*fl + vec3(1.,.35,.1)*ed*2.5*step(.5,fract((p.x+p.y)*1.2)); gl_FragColor = vec4(c, 1.); }` }); const pm = new THREE.Mesh(new THREE.PlaneGeometry(h[1] - h[0], h[3] - h[2]).rotateX(-Math.PI / 2), mat); pm.position.set((h[0] + h[1]) / 2, .02, (h[2] + h[3]) / 2); add(pm); W.noReflect.push(pm); light(pm.position.x, .8, pm.position.z + 3, '#4ac8ff', 2.4); light(pm.position.x, .8, pm.position.z - 3, '#4ac8ff', 2.4); }

    /* rain */
    { const n = q.rain, g = new THREE.InstancedBufferGeometry(); g.index = new THREE.PlaneGeometry(1, 1).index; g.setAttribute('position', new THREE.PlaneGeometry(1, 1).attributes.position); const s = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) s[i] = Math.random(); g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 3)); g.instanceCount = n; const rn = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: Gfx.U.time, uC: { value: lin(T.moon) } }, vertexShader: `attribute vec3 aS; uniform float uTime; varying float vA; void main(){ vec3 B = vec3(34., 22., 34.); vec3 p = aS*B; p.y -= uTime*(19.+aS.x*7.); p.x += uTime*1.6; p = mod(p - cameraPosition, B) - B*.5 + cameraPosition; vec3 dir = normalize(vec3(.075,-1.,0.)); vec3 sd = normalize(cross(dir, p - cameraPosition)); float dd = distance(p, cameraPosition); vec3 w = p + dir*position.y*.75 + sd*position.x*(.006+dd*.0011); vA = smoothstep(1.,4.,dd)*(1.-smoothstep(11.,17.,dd))*step(0., p.y); gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }`, fragmentShader: 'uniform vec3 uC; varying float vA; void main(){ gl_FragColor = vec4(uC*.2*vA, 1.); }' })); rn.frustumCulled = false; add(rn); W.noReflect.push(rn); }

    /* flying traffic */
    { const n = 46, cars = []; const body = new THREE.InstancedMesh(new THREE.BoxGeometry(1.7, .7, 4.2), new THREE.MeshStandardMaterial({ color: '#39424a', roughness: .25, metalness: .8 }), n), lt = new THREE.InstancedMesh(boxGeo(), new THREE.MeshBasicMaterial(), n * 2); for (let i = 0; i < n; i++) { const ax = r() < .5, lane = Math.floor(r() * 5), y = 26 + lane * 6 + (idx === 2 ? 12 : 0); cars.push({ ax, y, o: (ax ? (bx[2] + bx[3]) / 2 : (bx[0] + bx[1]) / 2) + (r() - .5) * 170, s: (lane % 2 ? 1 : -1) * (12 + r() * 8), u: r() * 420 }); lt.setColorAt(i * 2, c.set('#fff1d0').multiplyScalar(7)); lt.setColorAt(i * 2 + 1, c.set('#ff2030').multiplyScalar(6)); } body.frustumCulled = lt.frustumCulled = false; add(body); add(lt); const cx = (bx[0] + bx[1]) / 2, cz = (bx[2] + bx[3]) / 2;
      W.anim.push(t => { cars.forEach((k, i) => { const v = ((k.u + t * k.s) % 420 + 420) % 420 - 210, x = k.ax ? cx + v : k.o, z = k.ax ? k.o : cz + v, yaw = k.ax ? (k.s > 0 ? Math.PI / 2 : -Math.PI / 2) : k.s > 0 ? 0 : Math.PI, fx = Math.sin(yaw), fz = Math.cos(yaw); Q.setFromAxisAngle(Y, yaw); S.set(1, 1, 1); body.setMatrixAt(i, M4.compose(P.set(x, k.y, z), Q, S)); S.set(1.5, .14, .1); lt.setMatrixAt(i * 2, M4.compose(P.set(x + fx * 2.12, k.y, z + fz * 2.12), Q, S)); lt.setMatrixAt(i * 2 + 1, M4.compose(P.set(x - fx * 2.12, k.y, z - fz * 2.12), Q, S)); }); body.instanceMatrix.needsUpdate = lt.instanceMatrix.needsUpdate = true; }); }

    /* image-based lighting rendered from this theme's own sky and neon */
    { const es = new THREE.Scene(), sk = sky.clone(); sk.scale.setScalar(.2); es.add(sk); const rr = rng(5); for (let i = 0; i < 26; i++) { const a = rr() * 6.28, b = new THREE.Mesh(new THREE.BoxGeometry(2 + rr() * 5, .6 + rr() * 5, .4), new THREE.MeshBasicMaterial({ color: new THREE.Color(T.neon[i % 5]).multiplyScalar(3.5) })); b.position.set(Math.cos(a) * 26, -2 + rr() * 16, Math.sin(a) * 26); b.lookAt(0, b.position.y, 0); es.add(b); } const fl = new THREE.Mesh(new THREE.CircleGeometry(60, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(T.fog).multiplyScalar(.4) })); fl.position.y = -6; es.add(fl); W.env = shared.pm.fromScene(es, .03, .1, 200); es.traverse(o => { if (o.isMesh && o !== sk) { o.geometry.dispose(); o.material.dispose(); } }); scene.environment = W.env.texture; scene.environmentIntensity = .75; }

    sim.addStatic(extra);
    W.update = (dt, t, pos, cam) => {
      sky.position.copy(cam.position); W.anim.forEach(f => f(t, dt));
      const tx = .5; sun.target.position.set(Math.round(pos.x / tx) * tx, Math.round(pos.y / tx) * tx, Math.round((pos.z) / tx) * tx); sun.position.copy(sun.target.position).addScaledVector(sunDir, 95); sun.target.updateMatrixWorld();
      W.dynList.forEach((s, i) => { const sh = s.kind === 'fall' && s.st === 1 ? Math.sin(t * 60) * .04 : 0; W.dyn.setMatrixAt(i, M4.makeScale(s.on ? s.hw * 2 : .0001, s.h, s.hd * 2).setPosition(s.x + sh, s.y - s.h / 2, s.z)); }); W.dyn.instanceMatrix.needsUpdate = true;
      W.crateList.forEach((s, i) => { if (!s.on && !s.gone) { s.gone = 1; W.crates.setMatrixAt(i, M4.makeScale(0, 0, 0)); W.crates.instanceMatrix.needsUpdate = true; } });
      W.boxList.forEach((s, i) => { if (s.bump > 0 || s.dirty) { s.dirty = s.bump > 0; W.boxes.setMatrixAt(i, M4.makeScale(1.1, 1.1, 1.1).setPosition(s.x, s.y - .55 + Math.sin(s.bump * Math.PI) * .35, s.z)); W.boxes.setColorAt(i, c.set('#4a4038')); W.boxes.instanceMatrix.needsUpdate = W.boxes.instanceColor.needsUpdate = true; } });
      for (const k of W.cones) if (k.sweep !== undefined) { const a = t * .25 + k.sweep; k.d.set(Math.sin(a) * .5, 1, Math.cos(a * .8) * .5).normalize(); }
      // hand the few real point lights to the nearest neon sources, fading so nothing pops
      for (const l of W.lights) l.s = l.p.distanceTo(pos) / (.6 + l.k * .4); W.lights.sort((a, b) => a.s - b.s); const want = W.lights.slice(0, W.points.length);
      for (const p of W.points) { if (p.slot && want.includes(p.slot)) p.k = Math.min(1, p.k + dt * 2.5); else { p.k -= dt * 3; if (p.k <= 0) { p.k = 0; p.slot = want.find(w => !W.points.some(o => o.slot === w)) || null; if (p.slot) { p.position.copy(p.slot.p); p.color.copy(p.slot.c); } } } p.intensity = p.slot ? p.k * p.slot.k * 26 : 0; }
      W.camPos = cam.position; if (!W.fwd) W.fwd = new V3(); cam.getWorldDirection(W.fwd);
    };
    const tmp = new V3();
    W.fillVolume = (m, q) => {
      const sc = (p, reach) => { tmp.copy(p).sub(W.camPos); const d = tmp.length(), f = tmp.dot(W.fwd); return d - f * .6 - reach; };
      const L2 = W.lights.map(l => [sc(l.p, l.k * 3), l]).sort((a, b) => a[0] - b[0]), edge = L2[Math.min(q.nl, L2.length - 1)][0];
      for (let i = 0; i < q.nl; i++) { const e = L2[i], v = m.uLP.value[i]; if (e && i < L2.length) { v.set(e[1].p.x, e[1].p.y, e[1].p.z, e[1].k * Core.clamp((edge - e[0]) / 5, 0, 1)); m.uLC.value[i].copy(e[1].c); } else v.w = 0; }
      const C2 = W.cones.map(k => [sc(k.p, k.len), k]).sort((a, b) => a[0] - b[0]), ce = C2[Math.min(q.nc, C2.length - 1)][0];
      for (let i = 0; i < q.nc; i++) { const e = C2[i]; if (e) { const k = e[1]; m.uCP.value[i].set(k.p.x, k.p.y, k.p.z, k.len); m.uCD.value[i].set(k.d.x, k.d.y, k.d.z, k.w); m.uCC.value[i].copy(k.c).multiplyScalar(C2.length > q.nc ? Core.clamp((ce - e[0]) / 5, 0, 1) : 1); } }
    };
    W.dispose = () => { scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.material && ![shared.panel, shared.brick, shared.metal].includes(o.material)) [].concat(o.material).forEach(m => m.dispose()); }); W.env.dispose(); if (sun.shadow.map) sun.shadow.map.dispose(); };
    return W;
  }
  let bt; function boxTex() { if (bt) return bt; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#2a1a04'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#ffcf6a'; g.lineWidth = 9; g.strokeRect(9, 9, 110, 110); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(74, 24); g.lineTo(38, 70); g.lineTo(60, 70); g.lineTo(52, 104); g.lineTo(90, 56); g.lineTo(67, 56); g.closePath(); g.fill(); bt = new THREE.CanvasTexture(c); bt.colorSpace = THREE.SRGBColorSpace; return bt; }
  return { build, initShared, themes };
})();
