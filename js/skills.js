/* Skills tour: one small animated scene for each skill, in the same order as the list on the page.
   Every scene restarts from t = 0 when its skill is chosen. */
(function () {
  const T = THREE, M = Models, PI = Math.PI, { C, mat, add, box, cyl, ball, group } = M;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
  const pop = v => { v = clamp(v, 0, 1) - 1; return 1 + 2.2 * v * v * v + 1.2 * v * v; };   // eases in with a small overshoot
  const curve = pts => new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)));
  const wire = (g, pts, color, r) => { const c = curve(pts); add(g, new T.TubeGeometry(c, 36, r || 0.022, 8), mat(color)); return c; };

  // A flat picture that can be repainted while the scene runs
  function screen(w, h, res) {
    const c = document.createElement('canvas'), k = (res || 640) / Math.max(w, h); c.width = Math.round(w * k); c.height = Math.round(h * k);
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4;
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, toneMapped: false })); let last;
    return { mesh, paint(key, draw) { if (key === last) return; last = key; draw(c.getContext('2d'), c.width, c.height); map.needsUpdate = true; } };
  }

  function esp(g, x, y, z, s) {
    const e = group(g, x, y, z); e.scale.setScalar(s);
    add(e, box(0.52, 0.05, 1, 0.012), mat('#121a22')); add(e, box(0.4, 0.08, 0.44, 0.015), M.steel(), 0, 0.06, -0.18);
    const t = M.flat(M.text('ESP32', 0.36, 0.14, '#3a4145')); t.position.set(0, 0.103, -0.18); e.add(t);
    for (const s2 of [-0.22, 0.22]) for (let i = 0; i < 11; i++) add(e, box(0.03, 0.03, 0.03, 0), M.gold(), s2, 0.035, -0.42 + i * 0.084);
    add(e, box(0.17, 0.07, 0.13, 0.015), M.steel(), 0, 0.05, 0.45); add(e, box(0.08, 0.04, 0.08, 0.01), M.plastic(), 0.1, 0.045, 0.24);
    return e;
  }

  /* 1. Embedded systems: a breadboard circuit whose lights run in a pattern */
  function embedded() {
    const g = new T.Group(); add(g, box(3.3, 0.16, 2.1, 0.05), mat(C.white, { roughness: 0.7 }), 0, 0.08, 0);
    const holes = [], o = new T.Object3D(); for (let x = 0; x < 30; x++) for (let z = 0; z < 14; z++) if (z !== 6 && z !== 7) holes.push([-1.5 + x * 0.1035, -0.85 + z * 0.131]);
    const im = new T.InstancedMesh(box(0.035, 0.004, 0.035, 0), mat('#8d958f'), holes.length); holes.forEach((h, i) => { o.position.set(h[0], 0.162, h[1]); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); g.add(im);
    for (const [z, c] of [[-0.96, '#c9403a'], [0.96, C.blue]]) add(g, box(3.1, 0.004, 0.02, 0), mat(c), 0, 0.162, z);
    esp(g, -0.85, 0.24, 0, 1.25);
    const colors = ['#e23b32', '#f28a1e', '#f2c53b', '#3fae5a', '#3f82ff'], leds = colors.map((c, i) => {
      const x = 0.15 + i * 0.3, l = group(g, x, 0.16, -0.5), m = new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.1, roughness: 0.25 });
      for (const s of [-0.03, 0.03]) add(l, cyl(0.01, 0.2, 8), M.steel(), s, 0.1, 0); add(l, cyl(0.085, 0.14), m, 0, 0.27, 0); add(l, ball(0.085), m, 0, 0.34, 0);
      wire(g, [[-0.57, 0.28, -0.42 + i * 0.12], [-0.3 + i * 0.1, 0.62 + i * 0.05, -0.2], [x, 0.4, -0.12], [x, 0.17, -0.32]], c, 0.02); return m;
    });
    const oled = group(g, 0.8, 0.2, 0.5); oled.rotation.x = -0.35; add(oled, box(1.15, 0.72, 0.06, 0.02), mat('#1c3d70'), 0, 0.42, 0);
    const s = screen(1, 0.55, 512); s.mesh.position.set(0, 0.42, 0.042); oled.add(s.mesh);
    g.userData.tick = t => {
      const at = Math.abs((t * 4) % 8 - 4); leds.forEach((m, i) => { m.emissiveIntensity = 0.08 + 2.4 * Math.max(0, 1 - Math.abs(i - at) / 0.9); });
      const deg = (27 + Math.sin(t * 0.8) * 1.6).toFixed(1);
      s.paint(deg, (c, W, H) => { c.fillStyle = '#07111f'; c.fillRect(0, 0, W, H); c.fillStyle = '#8fc0ff'; c.font = `600 ${H * 0.2}px Saira, sans-serif`; c.fillText('Temperature', W * 0.08, H * 0.3); c.fillStyle = '#fff'; c.font = `700 ${H * 0.44}px Saira, sans-serif`; c.fillText(deg + ' °C', W * 0.08, H * 0.8); });
    };
    return g;
  }

  /* 2. IoT: readings travel from a device to the cloud and on to a phone */
  function iot() {
    const g = new T.Group(); add(g, box(1.25, 0.1, 1.25, 0.04), mat(C.white), -1.15, 0.05, 0.1); esp(g, -1.3, 0.17, 0.1, 0.95);
    add(g, box(0.28, 0.34, 0.16, 0.03), mat('#3f82ff'), -0.8, 0.27, -0.1); for (let i = 0; i < 4; i++) add(g, box(0.2, 0.022, 0.01, 0), mat('#123c91'), -0.8, 0.18 + i * 0.06, -0.016);
    const live = add(g, ball(0.045, 12), M.glow('#4fe07d', 2), -0.8, 0.13, 0.4);
    const cloud = group(g, -0.05, 2.15, -0.2), white = mat('#ffffff', { roughness: 0.6 }); for (const [x, y, z, r] of [[0, 0.12, 0, 0.42], [-0.42, -0.02, 0.02, 0.29], [0.42, 0, 0, 0.32], [0.18, -0.05, 0.2, 0.27], [-0.18, -0.06, 0.18, 0.26]]) add(cloud, ball(r, 32), white, x, y, z);
    const phone = group(g, 1.2, 1, 0.25); phone.rotation.set(-0.12, -0.25, 0); add(phone, box(0.92, 1.74, 0.1, 0.05), M.plastic());
    const s = screen(0.82, 1.6, 640); s.mesh.position.z = 0.066; phone.add(s.mesh); add(g, box(0.9, 0.1, 0.5, 0.03), mat(C.white), 1.2, 0.05, 0.2);
    const up = curve([[-1.3, 0.5, 0.1], [-1.35, 1.2, 0], [-0.95, 1.85, -0.1], [-0.35, 2.12, -0.15]]), down = curve([[0.3, 2.15, -0.1], [0.95, 2.35, 0], [1.25, 2.2, 0.2], [1.22, 1.7, 0.3]]);
    const line = new T.LineBasicMaterial({ color: '#1d5fe0', transparent: true, opacity: 0.35 });
    for (const c of [up, down]) g.add(new T.Line(new T.BufferGeometry().setFromPoints(c.getPoints(40)), line));
    const bits = Array.from({ length: 10 }, (_, i) => add(g, box(0.1, 0.1, 0.1, 0.02), M.glow(i % 2 ? '#f28a1e' : '#3f82ff', 0.7))), v = i => 0.5 + 0.22 * Math.sin(i * 0.55) + 0.14 * Math.sin(i * 1.7);
    g.userData.tick = t => {
      bits.forEach((b, i) => { const k = (t * 0.28 + i / 5) % 1; (i < 5 ? up : down).getPoint(k, b.position); b.rotation.set(t * 2, t * 2 + i, 0); b.scale.setScalar(Math.sin(k * PI) * 0.9 + 0.1); });
      cloud.position.y = 2.15 + Math.sin(t * 1.2) * 0.05; live.material.emissiveIntensity = 1 + Math.sin(t * 6);
      const f = Math.floor(t * 12);
      s.paint(f, (c, W, H) => {
        const p = f / 12 * 2.2; c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.fillStyle = '#1a56d6'; c.fillRect(0, 0, W, H * 0.17); c.fillStyle = '#fff'; c.font = `700 ${H * 0.062}px Saira, sans-serif`; c.fillText('My sensors', W * 0.08, H * 0.11);
        c.fillStyle = '#4b5a70'; c.font = `600 ${H * 0.045}px Saira, sans-serif`; c.fillText('Temperature', W * 0.08, H * 0.25); c.fillText('Humidity', W * 0.08, H * 0.77);
        c.fillStyle = '#101c2e'; c.font = `700 ${H * 0.1}px Saira, sans-serif`; c.fillText((25 + v(p + 10) * 5).toFixed(1) + ' °C', W * 0.08, H * 0.36); c.fillText(Math.round(60 + v(p * 0.6) * 12) + ' %', W * 0.08, H * 0.88);
        c.beginPath(); for (let i = 0; i <= 40; i++) c.lineTo(W * (0.08 + 0.84 * i / 40), H * (0.68 - 0.26 * v(p + i / 4))); c.strokeStyle = '#1a56d6'; c.lineWidth = W * 0.022; c.lineJoin = 'round'; c.stroke(); c.lineTo(W * 0.92, H * 0.7); c.lineTo(W * 0.08, H * 0.7); c.fillStyle = 'rgba(26,86,214,.16)'; c.fill();
      });
    };
    return g;
  }

  /* 3. Robotics: the line follower driving itself round a closed track */
  function robotics() {
    const g = new T.Group(); add(g, box(4.3, 0.08, 3.5, 0.03), mat(C.white), 0, 0.04, 0);
    const N = 240, pts = Array.from({ length: N }, (_, i) => { const a = i / N * PI * 2, r = 1 + 0.17 * Math.cos(3 * a); return [Math.cos(a) * 1.5 * r, Math.sin(a) * 1.16 * r]; });
    const line = add(g, M.ribbon(pts, 0.11, 0.086, true), mat('#101312')); line.castShadow = false;
    for (const [x, z] of [[0.1, 0.15], [1.8, -1.35]]) { add(g, box(0.3, 0.03, 0.3, 0.01), mat(C.orange), x, 0.095, z); add(g, cyl(0.02, 0.42, 24, 0.11), mat(C.orange), x, 0.31, z); add(g, cyl(0.055, 0.1, 24, 0.077), mat('#fff'), x, 0.31, z); }
    const bot = M.robot(), u = bot.userData; bot.scale.setScalar(0.62); g.add(bot);
    const at = k => { k = ((k % N) + N) % N; const i = Math.floor(k), a = pts[i], b = pts[(i + 1) % N], f = k - i; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; };
    g.userData.tick = t => {
      const k = 20 + t * 24, a = at(k), b = at(k + 11); bot.position.set(a[0], 0.085, a[1]); bot.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]) + Math.sin(t * 7) * 0.025;
      u.spin.forEach(w => { w.rotation.x = t * 6; }); const off = Math.sin(t * 3.1) * 1.4; u.sense([0, 1, 2, 3, 4, 5, 6, 7].map(n => Math.max(0, 1 - Math.abs(n - 3.5 - off) / 1.3)));
    };
    g.userData.follow = bot; return g;
  }

  /* 4. Programming: code is typed on a laptop, then it runs */
  const CODE = [['# line follower', 0], ['def follow(robot):', 1], ['  error = robot.line()', 0], ['  turn = kp * error', 0], ['  robot.steer(turn)', 0], ['', 0], ['while True:', 1], ['  follow(robot)', 0]], TOTAL = CODE.reduce((n, l) => n + l[0].length + 1, 0);
  function programming() {
    const g = new T.Group(); add(g, box(2.7, 0.12, 1.75, 0.05), M.steel(), 0, 0.06, 0.55); add(g, box(2.36, 0.012, 0.86, 0.004), mat('#23282a'), 0, 0.122, 0.3); add(g, box(0.8, 0.008, 0.45, 0.003), mat('#aeb6ba'), 0, 0.122, 1.07);
    const keys = []; for (let r = 0; r < 4; r++) for (let i = 0; i < 12; i++) keys.push(add(g, box(0.155, 0.035, 0.16, 0.01), mat('#3a4246'), -1.04 + i * 0.189, 0.142, 0 + r * 0.2));
    const lid = group(g, 0, 0.1, -0.33); lid.rotation.x = -0.2; add(lid, box(2.7, 1.76, 0.07, 0.04), M.steel(), 0, 0.9, 0); add(lid, box(2.6, 1.66, 0.02, 0.01), M.plastic(), 0, 0.9, 0.03);
    const s = screen(2.48, 1.54, 1024); s.mesh.position.set(0, 0.9, 0.052); lid.add(s.mesh);
    const tiles = [['Python', '#1a56d6', -1.75, 1.45, 0.1], ['C/C++', '#0f1f38', 1.8, 1.65, 0], ['MATLAB', '#f28a1e', 1.75, 0.75, 0.55]].map(([n, c, x, y, z]) => { const b = group(g, x, y, z); add(b, box(0.98, 0.42, 0.14, 0.06), mat(c)); const l = M.text(n, 0.84, 0.3, '#ffffff'); l.position.z = 0.072; b.add(l); return b; });
    g.userData.tick = t => {
      const loop = t % 11, n = Math.min(TOTAL, Math.floor(loop * 19)), done = n >= TOTAL, on = Math.floor(t * 2) % 2;
      keys.forEach((k, i) => { k.position.y = !done && i === n * 17 % 48 ? 0.128 : 0.142; });
      s.paint(n + '-' + on, (c, W, H) => {
        c.fillStyle = '#0f1f38'; c.fillRect(0, 0, W, H); c.fillStyle = '#1b3153'; c.fillRect(0, 0, W, H * 0.1); ['#e23b32', '#f2c53b', '#3fae5a'].forEach((k, i) => { c.fillStyle = k; c.beginPath(); c.arc(W * (0.03 + i * 0.03), H * 0.05, H * 0.017, 0, 7); c.fill(); });
        c.font = `600 ${H * 0.07}px Consolas, Menlo, monospace`; const cw = c.measureText('m').width; let left = n;
        CODE.forEach(([l, key], i) => { if (left < 0) return; const shown = l.slice(0, left), y = H * (0.2 + i * 0.088); c.fillStyle = '#5f7aa3'; c.fillText(i + 1, W * 0.03, y); c.fillStyle = l[0] === '#' ? '#7fae8b' : key ? '#ffb14a' : '#e8f0ff'; c.fillText(shown, W * 0.1, y); if (left <= l.length && on) { c.fillStyle = '#fff'; c.fillRect(W * 0.1 + shown.length * cw, y - H * 0.058, cw * 0.18, H * 0.075); } left -= l.length + 1; });
        if (done) { c.fillStyle = '#3fae5a'; c.fillRect(0, H * 0.89, W, H * 0.11); c.fillStyle = '#fff'; c.font = `700 ${H * 0.065}px Saira, sans-serif`; c.fillText('Running: robot is following the line', W * 0.03, H * 0.968); }
      });
      tiles.forEach((b, i) => { b.position.y = [1.45, 1.65, 0.75][i] + Math.sin(t * 1.3 + i * 2) * 0.06; b.rotation.y = Math.sin(t * 0.8 + i) * 0.18; });
    };
    return g;
  }

  /* 5. PCB design: copper traces draw themselves, then the parts drop into place */
  function pcb() {
    const g = new T.Group(); add(g, box(3.4, 0.09, 2.4, 0.04), mat('#1c3d70', { roughness: 0.35 }), 0, 0.3, 0);
    const top = 0.352, paths = [], pads = [];
    const route = (...p) => { paths.push(p); pads.push(p[0], p[p.length - 1]); };
    for (let i = 0; i < 5; i++) { route([-0.52, -0.36 + i * 0.18], [-0.85 - i * 0.05, -0.36 + i * 0.18], [-1.1, -0.66 + i * 0.24 + (i - 2) * 0.03], [-1.42, -0.66 + i * 0.24 + (i - 2) * 0.03]); route([0.52, -0.36 + i * 0.18], [0.72 + (4 - i) * 0.07, -0.36 + i * 0.18], [0.95 + (4 - i) * 0.07, -0.13 + i * 0.18 - 0.46], [1.4, -0.59 + i * 0.18]); }
    for (let i = 0; i < 4; i++) { route([-0.3 + i * 0.2, 0.56], [-0.3 + i * 0.2, 0.72], [-0.45 + i * 0.3, 0.9], [-0.45 + i * 0.3, 1.04]); route([-0.3 + i * 0.2, -0.56], [-0.3 + i * 0.2, -0.7], [-0.6 + i * 0.4, -0.95]); }
    const copper = mat('#e0a94e', { metalness: 0.7, roughness: 0.3 }), traces = paths.map(p => {
      const fine = [], c = new T.CurvePath(); for (let i = 1; i < p.length; i++) c.add(new T.LineCurve(new T.Vector2(...p[i - 1]), new T.Vector2(...p[i]))); for (let i = 0; i <= 40; i++) { const q = c.getPoint(i / 40); fine.push([q.x, q.y]); }
      const m = add(g, M.ribbon(fine, 0.045, top, false), copper); m.castShadow = false; return m;
    });
    for (const [x, z] of [[-1.55, -1.05], [1.55, -1.05], [-1.55, 1.05], [1.55, 1.05]]) add(g, new T.TorusGeometry(0.075, 0.025, 8, 28), M.gold(), x, top, z, PI / 2);
    for (const [x, z] of pads) add(g, new T.RingGeometry(0.025, 0.06, 18), M.gold(), x, top + 0.003, z, -PI / 2).castShadow = false;
    const name = M.flat(M.text('NAEEM v1.0', 0.7, 0.14, C.silk)); name.position.set(0.95, top + 0.004, 0.98); g.add(name);
    const parts = [], part = (o, x, z) => { o.position.set(x, 0, z); g.add(o); parts.push(o); };
    part(M.chip(0.95, 1, 0.16, 8, 'STM32'), 0, 0);
    { const j = new T.Group(); add(j, box(0.24, 0.26, 1.3, 0.02), mat('#3fae5a'), 0, 0.14, 0); for (let i = 0; i < 5; i++) add(j, cyl(0.06, 0.02, 16), M.steel(), 0, 0.275, -0.48 + i * 0.24); part(j, -1.48, 0); }
    for (const z of [-0.72, 0.62]) { const k = new T.Group(); add(k, cyl(0.15, 0.36), mat('#22333d', { roughness: 0.3 }), 0, 0.19, 0); add(k, cyl(0.14, 0.015), M.steel(), 0, 0.375, 0); part(k, z < 0 ? 1.0 : -0.98, z < 0 ? -0.93 : 0.86); }
    { const j = new T.Group(); add(j, box(0.36, 0.2, 0.4, 0.04), M.steel(), 0, 0.11, 0); part(j, 1.52, -0.2); }
    const led = M.glow('#4fe07d', 0.1); { const j = new T.Group(); add(j, box(0.16, 0.09, 0.12, 0.02), led, 0, 0.05, 0); part(j, 0.72, 0.75); }
    for (let i = 0; i < 4; i++) { const r = new T.Group(); add(r, box(0.13, 0.07, 0.1, 0.01), i % 2 ? mat('#b98a55') : M.plastic(), 0, 0.045, 0); for (const s of [-1, 1]) add(r, box(0.04, 0.075, 0.105, 0.01), M.steel(), s * 0.075, 0.045, 0); part(r, -0.45 + i * 0.3, 1.06); }
    g.userData.tick = t => {
      const loop = t % 10, end = 1 - smooth((loop - 9.2) / 0.7);
      traces.forEach((m, i) => { const k = smooth((loop - 0.15 - i * 0.09) / 0.8) * end, n = m.geometry.index.count; m.geometry.setDrawRange(0, Math.floor(n * k / 6) * 6); });
      parts.forEach((p, i) => { const k = clamp((loop - 2.1 - i * 0.2) / 0.55, 0, 1); p.visible = k > 0 && end > 0; p.position.y = top - 0.005 + (1 - k * k * (3 - 2 * k)) * 1.3; p.scale.setScalar(Math.max(0.001, Math.min(1, k * 2.5) * end)); });
      led.emissiveIntensity = loop > 5 ? 1.2 + Math.sin(t * 6) * 1.1 : 0.05;
    };
    return g;
  }

  /* 6. Mentorship: students put a robot back together with their teacher */
  function mentorship() {
    const g = new T.Group(); add(g, cyl(2.15, 0.06, 72), mat('#e9edcf', { roughness: 0.9 }), 0, 0.03, 0);
    add(g, box(2, 0.07, 1.05, 0.02), mat(C.wood, { roughness: 0.7 }), 0, 0.66, 0.25); for (const x of [-0.92, 0.92]) for (const z of [-0.18, 0.68]) add(g, box(0.07, 0.62, 0.07, 0), mat('#8a5f39'), x, 0.34, z);
    const bot = M.robot(), u = bot.userData; bot.scale.setScalar(0.42); bot.position.set(0, 0.7, 0.25); bot.rotation.y = 0.7; g.add(bot);
    const wood = mat('#8a5f39'); add(g, box(2.3, 1.12, 0.06, 0.01), wood, 0, 1.75, -1.1); for (const x of [-0.95, 0.95]) add(g, box(0.07, 1.3, 0.07, 0), wood, x, 0.65, -1.13);
    const s = screen(2.18, 1, 768); s.mesh.position.set(0, 1.75, -1.066); g.add(s.mesh);
    s.paint(1, (c, W, H) => { c.fillStyle = '#1b2f4d'; c.fillRect(0, 0, W, H); c.fillStyle = '#f2f7f2'; c.textAlign = 'center'; c.font = `700 ${H * 0.23}px Saira, sans-serif`; c.fillText('Build your own robot', W / 2, H * 0.36, W * 0.9); c.font = `600 ${H * 0.16}px Saira, sans-serif`; c.fillStyle = '#ffcf7a'; c.fillText('Sense  →  Think  →  Move', W / 2, H * 0.72, W * 0.9); });
    const teach = M.person(5, 1.35); teach.position.set(-1.35, 0.06, -0.4); teach.rotation.y = 0.9; g.add(teach);
    const kids = [[-1.3, 0.75, 2], [-0.55, 1.35, 2.8], [0.45, 1.4, 3.4], [1.35, 0.65, -1.9]].map(([x, z, a], i) => { const p = M.person(i, 0.95); p.position.set(x, 0.06, z); p.rotation.y = a; g.add(p); return p; });
    g.userData.tick = t => {
      const loop = t % 9, k = loop < 1 ? 1 : loop < 3.4 ? 1 - smooth((loop - 1) / 2.4) : smooth((loop - 7.6) / 1.2);
      u.explode(k); bot.position.y = 0.7 + 0.16 * k; bot.rotation.y = 0.7 + t * 0.25; const happy = loop > 3.4 && loop < 6;
      u.spin.forEach(w => { w.rotation.x = t * (happy ? 6 : 1); }); u.sense([0, 1, 2, 3, 4, 5, 6, 7].map(n => k > 0.05 ? 0 : Math.max(0, 1 - Math.abs(n - 3.5 - Math.sin(t * 4) * 3) / 1.3)));
      kids.forEach((p, i) => { p.position.y = 0.06 + (happy ? Math.abs(Math.sin(t * 5 + i)) * 0.16 : 0); p.rotation.z = Math.sin(t * 1.3 + i * 1.7) * 0.04; }); teach.rotation.z = Math.sin(t * 1.1) * 0.03;
    };
    return g;
  }

  // Camera for each scene, in the same order
  const SCENES = [
    { make: embedded, at: [0, 0.3, 0], size: 1.75, turn: 0.42, tilt: 0.62 },
    { make: iot, at: [0, 1.22, 0], size: 1.85, turn: 0.12, tilt: 0.2 },
    { make: robotics, at: [0, 0.15, 0], size: 2.15, turn: 0.45, tilt: 0.66 },
    { make: programming, at: [0.02, 0.92, 0.1], size: 1.95, turn: -0.22, tilt: 0.24 },
    { make: pcb, at: [0, 0.35, 0], size: 1.85, turn: 0.4, tilt: 0.78 },
    { make: mentorship, at: [0, 1.05, 0], size: 2.05, turn: 0.28, tilt: 0.34 }
  ];

  Stages.skills = function (stage, labels) {
    const { scene } = stage, target = new T.Vector3(), v = new T.Vector3(), models = [];
    const floor = new T.Mesh(new T.PlaneGeometry(60, 60), new T.ShadowMaterial({ opacity: 0.2, color: '#4a3714' })); floor.rotation.x = -PI / 2; floor.receiveShadow = true; scene.add(floor); stage.light(-3.5, 10, 6, 5);
    const get = i => { if (!models[i]) { const g = SCENES[i].make(); g.visible = false; scene.add(g); models[i] = g; } return models[i]; };
    let now = -1, size = 0, local = 0;
    return (t, dt) => {
      const want = clamp(Math.floor(stage.progress * SCENES.length), 0, SCENES.length - 1);
      if (!dt) { if (now >= 0) get(now).visible = false; now = want; size = 1; local = 6; }   // reduced motion: one still picture per skill
      else if (want !== now) { size -= dt * 5; if (size <= 0 || now < 0) { if (now >= 0) get(now).visible = false; now = want; size = 0; local = 0; } }
      else { size = Math.min(1, size + dt * 2.2); local += dt; }
      const s = SCENES[now], g = get(now), k = want === now ? pop(size) : clamp(size, 0, 1); g.visible = true; g.scale.setScalar(Math.max(0.001, k)); g.userData.tick(local);
      stage.aim(target.set(...s.at), s.size, s.turn + (dt ? Math.sin(t * 0.4) * 0.12 : 0), s.tilt, stage.wide ? [0.7, 0.54, 0.54, 0.74] : stage.tall ? [0.5, 0.36, 0.94, 0.48] : [0.5, 0.31, 0.92, 0.42]);
      stage.camera.updateMatrixWorld(); scene.updateMatrixWorld();
      for (const l of labels) {
        const on = l.skill === now && want === now; if (on) { v.set(...l.at); (l.follow ? g.userData.follow : g).localToWorld(v); v.project(stage.camera); }
        l.place((v.x + 1) / 2 * stage.w, (1 - v.y) / 2 * stage.h, on ? clamp(size * 2 - 1, 0, 1) : 0);
      }
    };
  };
})();
