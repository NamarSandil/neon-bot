/* main.js — game loop, camera, input (keyboard, mouse, touch, gamepad) and Arabic UI */
(() => {
  const $ = s => document.querySelector(s), cv = $('#c'), touch = matchMedia('(pointer: coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = { get() { try { return JSON.parse(localStorage.getItem('nabd-neon') || '{}'); } catch { return {}; } }, set(o) { try { localStorage.setItem('nabd-neon', JSON.stringify(o)); } catch { } } };
  const save = Object.assign({ open: 1, best: {}, q: 'auto', snd: true, sens: 1, auto: null, cam: 'fixed' }, store.get()), keep = () => store.set(save);
  let pipe; try { pipe = new Gfx.Pipeline(cv); } catch (e) { $('#load').innerHTML = '<p>هالمتصفح ما بيدعم WebGL 2. جرّب Chrome أو Edge أو Safari حديث.</p>'; return; }
  pipe.R.debug.checkShaderErrors = false; const R = pipe.R, cam = new THREE.PerspectiveCamera(58, 1, .1, 520); Sound.on = save.snd;
  const G = window.__g = { state: 'load', level: 0, W: null, sim: null, A: null, pipe, cam, save }; let t = 0, cy = 0, cp = .36, dist = 7.4, cd = 7.4, idle = 9, shake = 0, stop = 0, focus = new THREE.Vector3(), menuT = 0, levelT = 0, hintI = 0, winT = 0;
  const tierNow = () => save.q !== 'auto' ? save.q : save.auto || (touch ? 'low' : 'med');

  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); G.manual = true; if (save.q === 'auto') { save.auto = 'low'; keep(); } $('#load').classList.add('on'); $('#load').innerHTML = '<p>كرت الشاشة وقف لحظة. تقدمك محفوظ.</p><button class="main">شغّل اللعبة من جديد</button>'; $('#load').style.pointerEvents = 'auto'; $('#load button').onclick = () => location.reload(); });

  /* ── input ── */
  const K = {}, act = { jump: false, dash: false }, stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 }, look = { id: null, x: 0, y: 0 }; let btnJump = false, padPrev = [], upAt = -1e9, upJump = false; // arrows only: a quick second tap on Up jumps, another tap in the air double-jumps
  const moveKeys = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
  addEventListener('keydown', e => { if (G.state === 'play' && (e.code in moveKeys || e.code === 'Space')) e.preventDefault(); if (e.repeat) return; K[e.code] = 1; if (G.state !== 'play') { if (e.code === 'Escape' && G.state === 'pause') resume(); return; } if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ControlRight' || e.code === 'Numpad0') { act.jump = true; e.preventDefault(); } if (e.code === 'ArrowUp' && (performance.now() - upAt < 300 || !G.sim.p.onG)) { act.jump = true; upJump = true; } if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyX' || e.code === 'KeyE') act.dash = true; if (e.code === 'Escape' || e.code === 'KeyP') pause(); });
  addEventListener('keyup', e => { delete K[e.code]; if (e.code === 'ArrowUp') { upAt = performance.now(); upJump = false; } }); addEventListener('blur', () => { for (const k in K) delete K[k]; upJump = mouse.jump = mouse.walk = false; if (G.state === 'play') pause(); });
  const fixed = () => save.cam !== 'free', turn = (dx, dy) => { if (fixed()) return; cy -= dx * .0032 * save.sens; cp = Core.clamp(cp + dy * .0026 * save.sens, -.12, 1.15); idle = 0; };
  // full mouse play: move = camera, left = jump (hold to hover), right held = walk, wheel button or double right = dash
  const mouse = { x: 0, y: 0, jump: false, walk: false, noLock: false, lastR: -1e9 }, locked = () => document.pointerLockElement === cv, live = () => locked() || mouse.noLock || fixed();
  const lock = () => { if (touch || locked() || fixed()) return; try { const p = cv.requestPointerLock(); p && p.catch && p.catch(() => { mouse.noLock = true; }); } catch { mouse.noLock = true; } };
  document.addEventListener('pointerlockerror', () => { mouse.noLock = true; });
  cv.addEventListener('mousedown', e => { if (touch || G.state !== 'play') return; e.preventDefault(); if (!live()) { lock(); if (e.button === 0) return; } if (e.button === 0) { act.jump = true; mouse.jump = true; } else if (e.button === 1) act.dash = true; else if (e.button === 2) { const n = performance.now(); if (n - mouse.lastR < 320) act.dash = true; mouse.lastR = n; mouse.walk = true; } });
  addEventListener('mouseup', e => { if (e.button === 0) mouse.jump = false; if (e.button === 2) mouse.walk = false; }); addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; if (!touch && G.state === 'play' && live()) turn(Core.clamp(e.movementX, -150, 150), Core.clamp(e.movementY, -150, 150)); });
  document.addEventListener('pointerlockchange', () => { if (locked()) mouse.noLock = false; else if (G.state === 'play' && !mouse.noLock) pause(); }); cv.addEventListener('contextmenu', e => e.preventDefault()); addEventListener('wheel', e => { if (G.state === 'play') dist = Core.clamp(dist + Math.sign(e.deltaY) * .6, 4.5, 11); }, { passive: true });
  const st = $('#stick'), nub = $('#nub'), pad = $('#touch');
  pad.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; pad.setPointerCapture(e.pointerId); if (e.clientX < innerWidth * .45 && stick.id === null) { Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 }); st.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;opacity:1`; nub.style.transform = ''; } else if (look.id === null) Object.assign(look, { id: e.pointerId, x: e.clientX, y: e.clientY }); });
  pad.addEventListener('pointermove', e => { if (e.pointerId === stick.id) { let x = (e.clientX - stick.ox) / 52, y = (e.clientY - stick.oy) / 52; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = -y; nub.style.transform = `translate(${x * 40}px,${y * 40}px)`; } else if (e.pointerId === look.id) { turn((e.clientX - look.x) * 1.9, (e.clientY - look.y) * 1.7); look.x = e.clientX; look.y = e.clientY; } });
  const lift = e => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; st.style.cssText = ''; nub.style.transform = ''; } if (e.pointerId === look.id) look.id = null; }; pad.addEventListener('pointerup', lift); pad.addEventListener('pointercancel', lift);
  $('#bj').addEventListener('pointerdown', e => { e.preventDefault(); act.jump = true; btnJump = true; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('#bj').addEventListener(n, () => { btnJump = false; }); $('#bd').addEventListener('pointerdown', e => { e.preventDefault(); act.dash = true; });
  const scr = new THREE.Vector3();
  function input(dt) {
    let x = 0, y = 0, held = !!(K.Space || K.Enter || K.ControlRight || K.Numpad0) || upJump || btnJump || mouse.jump; if (mouse.walk) { if (fixed()) { scr.set(G.sim.p.x, G.sim.p.y + .6, G.sim.p.z).project(cam); const dx = mouse.x - (scr.x + 1) / 2 * innerWidth, dy = (1 - scr.y) / 2 * innerHeight - mouse.y, l = Math.hypot(dx, dy * 1.5); if (l > 26) { x += dx / l; y += dy * 1.5 / l; } } else y += 1; } for (const k in moveKeys) if (K[k]) { x += moveKeys[k][0]; y += moveKeys[k][1]; } x += stick.x; y += stick.y;
    const gp = navigator.getGamepads && [...navigator.getGamepads()].find(g => g); if (gp) { const dz = v => Math.abs(v) < .18 ? 0 : v, b = gp.buttons.map(q => q.pressed); x += dz(gp.axes[0]); y -= dz(gp.axes[1]); const lx = dz(gp.axes[2] || 0), ly = dz(gp.axes[3] || 0); if (lx || ly) turn(lx * dt * 800, ly * dt * 600); if (b[0] && !padPrev[0]) act.jump = true; if ((b[2] && !padPrev[2]) || (b[5] && !padPrev[5])) act.dash = true; if (b[9] && !padPrev[9]) pause(); held = held || b[0]; padPrev = b; }
    if (K.KeyQ) turn(-dt * 700, 0); if (K.KeyR) turn(dt * 700, 0);
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } const s = Math.sin(cy), c = Math.cos(cy), o = { mx: -s * y + c * x, mz: -c * y - s * x, jump: act.jump, dash: act.dash, held: held || act.jump }; act.jump = act.dash = false; return o;
  }

  /* ── level lifecycle ── */
  // loading is cut into short steps with shaders compiled in the background: one long freeze can make the browser stop the page
  const rest = () => new Promise(r => setTimeout(r, 20)); let busy = false;
  async function load(i, state) {
    if (busy) return false; busy = true; G.state = 'load'; G.next = state; $('#load').classList.add('on'); $('#ldn').textContent = Core.levels.meta[i][0]; await rest(); await rest();
    try {
      if (G.W) { G.W.dispose(); G.W = null; await rest(); } const tier = tierNow(); if (pipe.tier !== tier) { pipe.setTier(tier); await pipe.warm(); await rest(); }
      const L = Core.levels[i](), sim = new Core.Sim(L); G.level = i; G.sim = sim; G.W = World.build(i, L, sim, pipe); await rest(); G.A = Actors.build(G.W.scene, G.W, sim); await rest(); cy = L.startYaw; cp = .36; focus.set(...L.start); focus.y += 1.3; levelT = 0; hintI = 0; winT = 0; warm = acc = cnt = ups = 0; pipe.f.hurt = 0; hud(true); Sound.music(i);
      R.setRenderTarget(pipe.main); await Promise.race([R.compileAsync(G.W.scene, cam), new Promise(r => setTimeout(r, 15000))]).catch(() => { }); await rest();
      frame(1 / 60, true); await rest(); frame(1 / 60, true); await rest();
    } finally { busy = false; }
    $('#load').classList.remove('on'); show(state); return true;
  }
  function show(s) { G.state = s; document.body.dataset.s = s; document.querySelectorAll('.pan').forEach(p => p.classList.toggle('on', p.dataset.p === s)); Sound.duck(s !== 'play'); if (s !== 'play' && document.pointerLockElement) document.exitPointerLock(); if (s === 'levels') cards(); if (s === 'play') cv.focus(); const b = document.querySelector('.pan.on .main'); if (b && !touch) b.focus({ preventScroll: true }); }
  const pause = () => { if (G.state === 'play') show('pause'); }, resume = () => { show('play'); lock(); mouse.jump = mouse.walk = false; act.jump = act.dash = false; };
  let setBack = 'title';
  const cmds = { play() { begin(Math.min(save.open, 3) - 1); }, levels() { show('levels'); }, set() { setBack = G.state; show('set'); }, back() { show(setBack); setBack = 'title'; }, title() { load(0, 'title'); }, resume, retry() { G.sim.revive(); focus.set(G.sim.p.x, G.sim.p.y + 1.3, G.sim.p.z); G.A.robot.root.rotation.z = 0; hud(true); resume(); }, restart() { begin(G.level); }, next() { G.level < 2 ? begin(G.level + 1) : load(0, 'title'); }, how() { setBack = G.state; show('how'); } };
  document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; Sound.init(); Sound.play('ui'); const a = b.dataset.a; if (a.startsWith('l')&& /^l\d$/.test(a)) begin(+a[1]); else cmds[a](); });
  $('#bp').addEventListener('click', pause);
  function begin(i) { Sound.init(); load(i, 'play').then(ok => { if (!ok) return; mouse.jump = mouse.walk = false; lock(); toast(Core.levels.meta[i][0], 'المرحلة ' + (i + 1)); }); }
  function cards() { $('#cards').innerHTML = Core.levels.meta.map(([n], i) => { const o = i < save.open, b = save.best[i]; return `<button data-a="l${i}" class="card k${i}" ${o ? '' : 'disabled'}><b>${n}</b><span>${o ? b ? `الشرائح ${b.chips} من 3، الوقت ${fmt(b.time)}` : 'لسا ما خلصتها' : 'خلّص المرحلة اللي قبلها'}</span></button>`; }).join(''); }
  const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  document.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => { save.q = b.dataset.q; keep(); marks(); pipe.scale = 1; const bk = setBack; if (bk === 'title') load(0, 'set'); else $('#qn').textContent = 'رح تتغير الجودة مع بداية المرحلة الجاية.'; }));
  document.querySelectorAll('[data-cam]').forEach(b => b.addEventListener('click', () => { save.cam = b.dataset.cam; keep(); marks(); }));
  function marks() { document.querySelectorAll('[data-cam]').forEach(b => b.setAttribute('aria-pressed', b.dataset.cam === save.cam)); document.querySelectorAll('[data-q]').forEach(b => b.setAttribute('aria-pressed', b.dataset.q === save.q)); $('#snd').checked = save.snd; $('#sens').value = save.sens; $('#qn').textContent = ''; }
  $('#snd').addEventListener('change', e => { save.snd = e.target.checked; Sound.init(); Sound.on = save.snd; keep(); }); $('#sens').addEventListener('input', e => { save.sens = +e.target.value; keep(); }); marks();

  /* ── HUD ── */
  const last = {}; const put = (k, v, f) => { if (last[k] !== v) { last[k] = v; f(v); } };
  function hud(force) { if (force) for (const k in last) delete last[k]; const p = G.sim.p, b = G.sim.boss; put('hp', p.hp, v => { $('#hp').innerHTML = Array.from({ length: Core.T.maxHp }, (_, i) => `<i class="${i < v ? 'f' : ''}"></i>`).join(''); $('#hp').setAttribute('aria-label', 'الطاقة ' + v + ' من ' + Core.T.maxHp); }); put('c', p.coins, v => { $('#coins').textContent = v; }); put('ch', p.chips, v => { $('#chips').textContent = v + '/3'; }); put('b', b && b.st !== 'sleep' && b.st !== 'dead' ? b.hp : 0, v => { $('#boss').classList.toggle('on', v > 0); $('#bossb').style.width = v / 3 * 100 + '%'; }); }
  let tt; function toast(a, b = '') { const e = $('#toast'); e.innerHTML = `<b></b><span></span>`; e.firstChild.textContent = a; e.lastChild.textContent = b; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 3400); }
  const hints = [[() => levelT > 3.8, touch ? 'حرّك إصبعك يسار الشاشة لتمشي' : 'امشي بالأسهم، أو خليك كابس يمين بالماوس والروبوت بيلحق المؤشر'], [p => p.z < -9, touch ? 'زر القفز: كبسة للنط، كبستين لنطة مزدوجة' : 'القفز: كبستين سريعتين عالسهم لفوق، أو المسافة، أو كبسة يسار. ومرة تانية بالهوا لنطة مزدوجة'], [p => p.z < -15, 'انطح الصناديق المضيئة من تحت لتاخد طاقة'], [p => p.z < -20, touch ? 'نط على راس الروبوت الأحمر، أو اضربه بزر الاندفاع' : 'نط على راس الروبوت الأحمر، أو اضربه بالاندفاع: كبستين يمين أو Shift'], [p => p.z < -45, 'الأرض المكهربة بتأذي! خليك مضغوط عالقفز بعد النطة المزدوجة لتحوم'], [p => p.z < -80, 'استنى الليزر ليطفي وبعدين اقطع']];

  /* ── events coming from the rules ── */
  function events(ev) {
    const A = G.A, p = G.sim.p;
    for (const [n, d] of ev) {
      Sound.play(n, d);
      if (n === 'coin') A.burst(d.x, d.y, d.z, '#ffc23a', 7, 3, .06, 1.5, .4);
      else if (n === 'chip') { A.burst(d.x, d.y, d.z, '#5affd8', 40, 6, .1, 2, .9); toast('شريحة ذاكرة!', p.chips + ' من 3'); }
      else if (n === 'jump') A.robot.squash(3.2); else if (n === 'djump') { A.robot.squash(4); A.burst(p.x, p.y, p.z, '#5ad8ff', 14, 3, .08, -1, .4); }
      else if (n === 'land') { A.robot.squash(-Math.min(6, d * .4)); if (d > 8) A.burst(p.x, p.y + .05, p.z, '#8aa0b0', 10, 3, .06, 1, .35); }
      else if (n === 'dash') { pipe.f.ca = .05; } else if (n === 'kill') { A.burst(d.x, d.y + .5, d.z, '#ff7a3a', 30, 7, .12, 3); stop = .05; shake = .18; } else if (n === 'crate') A.burst(d.x, d.y - .6, d.z, '#d98a45', 26, 6, .16, 3); else if (n === 'box') { A.burst(d.x, d.y + .2, d.z, '#ffc23a', 20, 4, .1, 5); shake = .08; }
      else if (n === 'hurt') { pipe.f.hurt = .85; pipe.f.ca = .08; shake = .35; if (d === 'fall') { focus.set(p.x, p.y + 1.3, p.z); pipe.f.fade = 0; A.burst(p.x, p.y + .6, p.z, '#5ad8ff', 24, 4, .08, 1); } }
      else if (n === 'pad') { A.robot.squash(8); A.burst(d.x, d.y + .2, d.z, '#ffb02e', 24, 5, .09, 6); } else if (n === 'check') { A.burst(d.x, d.y + 1, d.z, '#6dffb0', 40, 5, .09, 4); toast('نقطة حفظ', 'رجعتلك خلية طاقة'); }
      else if (n === 'heal') A.burst(p.x, p.y + .8, p.z, '#6dffb0', 20, 3, .08, 2); else if (n === 'boss') toast('المطرقة', 'نط فوق الموجة، ولما يفتح راسه نط عليه'); else if (n === 'slam') { shake = .55; A.burst(d.x, d.by + .2, d.z, '#ff8a4a', 50, 11, .16, 3); } else if (n === 'bosshit') { shake = .5; stop = .09; pipe.f.ca = .1; A.burst(d.x, d.y + 2, d.z, '#40ffd0', 60, 9, .16, 4); } else if (n === 'bossdead') { shake = .9; stop = .16; pipe.f.ca = .14; A.burst(d.x, d.y + 1.5, d.z, '#ffd23a', 140, 14, .24, 5, 1.4); toast('انفتحت البوابة', 'فوت فيها لترجع الإشارة للمدينة'); }
      else if (n === 'dead') setTimeout(() => { if (G.sim.p.dead && G.state === 'play') show('dead'); }, 900);
      else if (n === 'win') { winT = .01; const o = save.best[G.level]; save.best[G.level] = { chips: Math.max(p.chips, o ? o.chips : 0), time: Math.min(levelT, o ? o.time : 1e9), coins: Math.max(p.coins, o ? o.coins : 0) }; save.open = Math.max(save.open, Math.min(3, G.level + 2)); keep(); $('#wt').textContent = G.level === 2 ? 'رجعت الإشارة للمدينة!' : 'خلّصت ' + Core.levels.meta[G.level][0]; $('#ws').innerHTML = `<div><b>${fmt(levelT)}</b>الوقت</div><div><b>${p.coins}</b>الصواميل</div><div><b>${p.chips}/3</b>الشرائح</div>`; $('#wn').textContent = G.level === 2 ? 'القائمة الرئيسية' : 'المرحلة الجاية'; A.burst(p.x, p.y + 1, p.z, '#ffd23a', 80, 8, .12, 6, 1.3); }
    }
  }

  /* ── camera ── */
  const des = new THREE.Vector3(), dir = new THREE.Vector3();
  const boomLen = (x, y, z, d) => { for (let k = 1; k <= 22; k++) { const l = d * k / 22, px = x + dir.x * l, py = y + dir.y * l, pz = z + dir.z * l; if (py < .3) return Math.max(1.6, l - .4); for (const s of G.sim.near(px, pz, .4)) if (Math.abs(px - s.x) < s.hw + .3 && Math.abs(pz - s.z) < s.hd + .3 && py < s.y + .3 && py > s.y - s.h - .3) return Math.max(1.3, l - d / 22); } return d; };
  function camera(dt, play) {
    const p = G.sim.p;
    if (!play) { menuT += dt; const L = G.sim.L; if (G.state === 'pause' || G.state === 'dead' || G.state === 'win' || (setBack !== 'title')) return; const a = Math.sin(menuT * .12) * .35, wide = innerWidth > innerHeight; cam.fov = wide ? 42 : 58; cam.position.set(L.start[0] + Math.sin(a) * 5.4, 1.25 + .2 * Math.sin(menuT * .3), L.start[2] - Math.cos(a) * -5.4); cam.lookAt(L.start[0] + (wide ? 1.35 : 0), L.start[1] + (wide ? 1.25 : 2.1), L.start[2]); if (G.state === 'title' || G.next === 'title') p.onG = true, p.yaw = a * .6 + Math.sin(menuT * .5) * .25; return; }
    // fixed camera: never turns, shakes or zooms by itself. Only the tower climb keeps it on the outside of the tower, or the tower would hide the robot
    if (fixed()) { cp = .46; const T = G.sim.L.boss; if (T && p.y < T.y - 1.5 && p.z < 17) { let d = Math.atan2(p.x, p.z) - cy; d = Math.atan2(Math.sin(d), Math.cos(d)); cy += d * (1 - Math.exp(-dt * 2.5)); } else { const d = Math.atan2(Math.sin(cy), Math.cos(cy)); cy = d * Math.exp(-dt * 2.5); } shake = 0; }
    idle += dt; const sp = Math.hypot(p.vx, p.vz); if (!fixed() && idle > 1.1 && sp > 2 && !(document.pointerLockElement && idle < 2.5)) { let d = Math.atan2(-p.vx, -p.vz) - cy; d = Math.atan2(Math.sin(d), Math.cos(d)); cy += Math.sin(d) * dt * (touch ? 1.7 : 1.15); cp += (.38 - cp) * dt * .7; }
    const k = 1 - Math.exp(-dt * 12), ky = 1 - Math.exp(-dt * (p.onG || p.vy < -9 ? 9 : 3.5)); focus.x += (p.x - focus.x) * k; focus.z += (p.z - focus.z) * k; focus.y += (p.y + 1.3 - focus.y) * ky;
    const b = G.sim.boss, far = b && b.st !== 'sleep' && b.st !== 'dead' ? 3 : 0; dir.set(Math.sin(cy) * Math.cos(cp), Math.sin(cp), Math.cos(cy) * Math.cos(cp)); const want = boomLen(focus.x, focus.y, focus.z, dist + far + (innerWidth < innerHeight ? 1.5 : 0)); cd += (want - cd) * (want < cd ? 1 - Math.exp(-dt * 26) : 1 - Math.exp(-dt * 4)); des.copy(focus).addScaledVector(dir, cd); if (shake > 0 && !calm) { shake = Math.max(0, shake - dt * 1.4); des.x += (Math.random() - .5) * shake * .6; des.y += (Math.random() - .5) * shake * .6; }
    cam.fov += (58 + (p.dash > 0 && !fixed() ? 9 : 0) - cam.fov) * Math.min(1, dt * 9); cam.position.copy(des); cam.lookAt(focus.x, focus.y + .25, focus.z);
  }

  /* ── frame + adaptive resolution ── */
  let acc = 0, cnt = 0, ups = 0, warm = 0;
  function adapt(raw) { if (document.hidden || save.q !== 'auto' || G.state === 'load' || raw > .4) return; if ((warm += raw) < 1.5) return; acc += raw; if (++cnt < 40) return; const ms = acc / cnt * 1000; acc = cnt = 0; G.ms = ms; if (ms > 22.5) { if (pipe.scale > .61) { pipe.scale = Math.max(.6, pipe.scale * (ms > 34 ? .72 : .86)); pipe.resize(); } else if (G.state === 'title' && pipe.tier !== 'low') { save.auto = pipe.tier === 'high' ? 'med' : 'low'; keep(); pipe.scale = .85; load(0, 'title'); } else if (pipe.tier !== 'low') { save.auto = 'low'; keep(); } } else if (ms < 13 && pipe.scale < 1 && ups < 3) { ups++; pipe.scale = Math.min(1, pipe.scale * 1.12); pipe.resize(); } else if (G.state === 'title' && ms < 9 && pipe.scale >= 1 && pipe.tier === 'med' && !save.auto) { save.auto = 'high'; keep(); load(0, 'title'); } }
  function frame(dt, force) {
    const { sim, W, A } = G, play = G.state === 'play'; if (!sim) return; let sdt = dt; if (stop > 0) { stop -= dt; sdt = dt * .06; }
    if (play) { t += sdt; levelT += sim.won ? 0 : sdt; events(sim.step(input(dt), sdt)); hud(); if (G.level === 0 && hintI < hints.length && hints[hintI][0](sim.p)) toast(hints[hintI++][1]); if (winT) { winT += dt; if (winT > 1.7) { winT = 0; show('win'); } } }
    else if (G.state !== 'pause') t += dt; else if (!force && pipe.frame % 3) { pipe.frame++; return; }
    Gfx.U.time.value = t % 1000; const f = pipe.f; f.hurt = Math.max(0, f.hurt - dt * 2.2); f.ca = Math.max(0, f.ca - dt * .25); f.fade = Math.min(1, f.fade + dt * 3.5); if (calm) f.ca = 0;
    cam.aspect = innerWidth / innerHeight; camera(dt, play); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); A.update(play ? sdt : G.state === 'pause' ? 0 : dt, t); W.update(dt, t, play || G.state === 'pause' ? sim.p : cam.position, cam); pipe.render(W, cam);
  }
  G.frame = frame; G.load = load; G.show = show; G.begin = begin; G.cam3 = (y, p) => { cy = y; cp = p; idle = 0; }; G.input = o => Object.assign(K, o);
  addEventListener('resize', () => { if (pipe.q) pipe.resize(); });
  let prev = 0; function loop(n) { requestAnimationFrame(loop); const raw = (n - prev) / 1000; prev = n; if (G.manual || G.state === 'load') return; adapt(raw); frame(Math.min(.05, Math.max(.001, raw))); }
  (document.fonts ? Promise.all([document.fonts.load('800 72px Changa', 'نيون'), document.fonts.load('500 16px Changa', 'نيون')]).catch(() => { }) : Promise.resolve()).then(() => setTimeout(async () => { await World.initShared(R); load(0, 'title').then(() => requestAnimationFrame(loop)); }, 40));
})();
