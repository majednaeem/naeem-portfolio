/* The four animated scenes. They only draw while on screen. */
(function () {
  const T = THREE, M = Models, PI = Math.PI;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
  const stages = [];

  class Stage {
    constructor(canvas, build) {
      this.canvas = canvas; this.build = build; this.progress = 0; this.time = 0; this.visible = false;
      if (build) new IntersectionObserver(e => { this.visible = e[0].isIntersecting; if (this.visible) { this.start(); this.dirty = true; kick(); } }, { rootMargin: '25% 0px' }).observe(canvas);
      if (build) new ResizeObserver(() => { this.resize(); this.dirty = true; kick(); }).observe(canvas);
      stages.push(this);
    }
    start() {
      if (this.renderer) return;
      const r = this.renderer = new T.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
      r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.toneMapping = T.NeutralToneMapping;
      this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(32, 1, 0.3, 90);
      const pm = new T.PMREMGenerator(r); this.scene.environment = pm.fromScene(new T.RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.55; pm.dispose();
      const sun = this.sun = new T.DirectionalLight('#fff6e6', 2.6); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
      this.scene.add(sun, sun.target);
      this.update = this.build(this); this.resize();
    }
    light(x, y, z, span) { const s = this.sun, c = s.shadow.camera; s.position.set(x, y, z); c.left = c.bottom = -span; c.right = c.top = span; c.near = 1; c.far = 40; c.updateProjectionMatrix(); }
    resize() {
      if (!this.renderer) return;
      const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w || !h) return;
      this.w = w; this.h = h; this.wide = w > 860;
      this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    }
    // Aim at a point so that a sphere of the given radius fills a chosen part of the screen.
    aim(target, radius, azimuth, elevation, area) {
      const { camera, w, h } = this, [cx, cy, fw, fh] = area;
      const d = radius * h / (Math.tan(camera.fov * PI / 360) * Math.min(w * fw, h * fh));
      camera.position.set(target.x + Math.sin(azimuth) * Math.cos(elevation) * d, target.y + Math.sin(elevation) * d, target.z + Math.cos(azimuth) * Math.cos(elevation) * d);
      camera.lookAt(target); camera.setViewOffset(w, h, w * (0.5 - cx), h * (0.5 - cy), w, h);
    }
    draw(dt) { if (!this.w) this.resize(); if (!this.w) return; this.time += dt; this.update(this.time, dt); this.renderer.render(this.scene, this.camera); if (!this.shown) { this.shown = true; this.canvas.classList.add('on'); } }
  }

  let last = 0, queued = false;
  function frame(now) {
    queued = false;
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; let live = false;
    for (const s of stages) if (s.visible && s.renderer) {
      if (still.matches) { if (s.dirty) { s.dirty = false; s.draw(0); } } else { s.draw(dt); live = true; }
    }
    if (live && !document.hidden) kick();
  }
  function kick() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
  document.addEventListener('visibilitychange', () => { last = performance.now(); kick(); });
  still.addEventListener('change', () => { stages.forEach(s => { s.dirty = true; }); kick(); });

  function shadowFloor(scene, opacity, y) { const m = new T.Mesh(new T.PlaneGeometry(60, 60), new T.ShadowMaterial({ opacity, color: '#1b2c47' })); m.rotation.x = -PI / 2; m.position.y = y || 0; m.receiveShadow = true; scene.add(m); return m; }
  function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

  /* ---- Hero: the robot really follows the line, on a giant circuit board ---- */
  function hero(stage, sim, onSense) {
    const { scene } = stage, bg = new T.Color('#e6edf6'); scene.background = bg; scene.fog = new T.Fog(bg, 13, 34);
    const ground = new T.Mesh(new T.PlaneGeometry(120, 120), M.mat('#e3ebf5', { roughness: 0.75 })); ground.rotation.x = -PI / 2; ground.receiveShadow = true; scene.add(ground);
    const put = (geo, m) => { const o = new T.Mesh(geo, m); o.receiveShadow = true; scene.add(o); return o; };
    const rand = rng(77), clear = (x, z) => { let d = 1e9; for (let i = 0; i < sim.path.length; i += 6) d = Math.min(d, Math.hypot(sim.path[i][0] - x, sim.path[i][1] - z)); return d; };

    const traces = [], vias = [];
    for (let b = 0; b < 40; b++) {
      let x = (rand() - 0.5) * 40, z = (rand() - 0.5) * 36, dir = Math.floor(rand() * 4) * 2; const pts = [[x, z]], count = 2 + Math.floor(rand() * 5);
      for (let k = 0; k < 4; k++) { const len = 1.5 + rand() * 4.5, a = dir * PI / 4; x += Math.cos(a) * len; z += Math.sin(a) * len; pts.push([x, z]); dir += rand() < 0.5 ? 1 : -1; }
      for (let i = 0; i < count; i++) {
        const g = M.ribbon(pts, 0.07, 0.008, false, i * 0.17); traces.push(g);
        const p = g.attributes.position, e = p.count - 1; vias.push([(p.getX(0) + p.getX(1)) / 2, (p.getZ(0) + p.getZ(1)) / 2], [(p.getX(e) + p.getX(e - 1)) / 2, (p.getZ(e) + p.getZ(e - 1)) / 2]);
      }
    }
    put(T.mergeGeometries(traces), M.mat('#c6d5e8', { roughness: 0.6 }));
    const ring = new T.RingGeometry(0.035, 0.085, 18); ring.rotateX(-PI / 2); const im = new T.InstancedMesh(ring, M.gold(), vias.length), o = new T.Object3D();
    vias.forEach((v, i) => { o.position.set(v[0], 0.014, v[1]); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.receiveShadow = true; scene.add(im);
    put(M.ribbon(sim.path, LineFollower.LINE_HALF * 2, 0.02, true), M.mat('#12161d', { roughness: 0.8 }));

    const placed = [], spots = (r, n, make) => { for (let i = 0, tries = 0; i < n && tries < 900; tries++) {
      const x = (rand() - 0.5) * 34, z = (rand() - 0.5) * 30; if (clear(x, z) < r + 0.95 || placed.some(p => Math.hypot(p[0] - x, p[1] - z) < p[2] + r + 0.15)) continue;
      placed.push([x, z, r]); const g = make(i); g.position.set(x, 0, z); g.rotation.y = Math.floor(rand() * 4) * PI / 2; scene.add(g); i++; } };
    spots(1.25, 4, i => M.chip(1.7, 1.7, 0.22, 14, ['ESP32', 'STM32', 'ATMEGA', 'L298N', 'NE555'][i]));
    spots(0.75, 9, i => M.chip(0.72, 1.1, 0.16, 7, ['TB6612', 'LM358', '74HC595'][i % 3]));
    spots(0.5, 9, () => { const g = new T.Group(); M.add(g, M.cyl(0.36, 0.08), M.plastic(), 0, 0.04, 0); M.add(g, M.cyl(0.32, 0.72, 36), M.mat('#1c3f5e', { roughness: 0.32 }), 0, 0.44, 0); M.add(g, M.cyl(0.3, 0.02, 36), M.steel(), 0, 0.805, 0); M.add(g, M.box(0.12, 0.6, 0.02, 0), M.mat('#cfd8dc'), 0, 0.45, 0.316); return g; });
    spots(0.42, 18, i => { const g = new T.Group(); M.add(g, M.box(0.36, 0.12, 0.26, 0.015), i % 3 ? M.mat('#b98a55') : M.plastic(), 0, 0.075, 0); for (const s of [-1, 1]) M.add(g, M.box(0.12, 0.13, 0.27, 0.015), M.steel(), s * 0.2, 0.075, 0); const t = M.flat(M.text((i % 3 ? 'C' : 'R') + (i + 1), 0.4, 0.17, '#5b6f8c')); t.position.set(0, 0.012, 0.3); g.add(t); return g; });
    spots(0.5, 6, () => { const g = new T.Group(); M.add(g, M.box(0.5, 0.2, 0.22, 0.09), M.steel(), 0, 0.12, 0); return g; });
    const blink = []; spots(0.4, 12, i => { const g = new T.Group(), c = i % 2 ? '#3f82ff' : '#ffb14a'; M.add(g, M.box(0.3, 0.08, 0.2, 0.01), M.mat('#f4f6f2'), 0, 0.05, 0); const l = M.add(g, M.box(0.16, 0.07, 0.14, 0.03), M.glow(c, 2), 0, 0.1, 0); blink.push(l.material); return g; });
    for (const [s, x, z, w] of [['LINE FOLLOWER TRACK', 3.8, -3.2, 4.2], ['MADE IN SYLHET', -5.6, 4.6, 3.2]]) { const t = M.flat(M.text(s, w, w * 0.13, '#5b6f8c')); t.position.set(x, 0.024, z); scene.add(t); }

    const bot = M.robot(); scene.add(bot); const u = bot.userData, look = new T.Vector3(sim.x, 0.3, sim.z), want = new T.Vector3(); let az = 0.6, px = 0, first = true;
    addEventListener('pointermove', e => { px = e.clientX / innerWidth - 0.5; }, { passive: true });
    if (still.matches) sim.reset(60);
    return (t, dt) => {
      if (dt) sim.step(dt);
      bot.position.set(sim.x, 0, sim.z); bot.rotation.y = sim.heading;
      u.spin.forEach((w, i) => { w.rotation.x += (sim.v + (i ? 1 : -1) * sim.omega * 0.7) * dt / 0.3; }); u.sense(sim.sensors); onSense(sim);
      blink.forEach((m, i) => { m.emissiveIntensity = 0.5 + 2 * Math.max(0, Math.sin(t * 2.4 + i * 1.9)); });
      want.set(sim.x + Math.sin(sim.heading) * 0.35, 0.3, sim.z + Math.cos(sim.heading) * 0.35); if (first) { look.copy(want); first = false; } look.lerp(want, 1 - Math.exp(-dt * 4));
      az += ((0.62 + Math.sin(t * 0.12) * 0.5 + px * 0.5) - az) * (1 - Math.exp(-dt * 2));
      stage.sun.target.position.copy(look); stage.light(look.x - 6, 11, look.z + 3, 9);
      const out = stage.progress; stage.aim(look, 1.5 + out * 1.6, az, 0.55 + out * 0.35, stage.wide ? [0.69, 0.47, 0.42, 0.62] : [0.5, 0.59, 0.86, 0.38]);
    };
  }

  /* ---- Electronics: the same robot, taken apart ---- */
  function anatomy(stage, labels) {
    const { scene } = stage, bot = M.robot(), u = bot.userData, v = new T.Vector3(), target = new T.Vector3(); scene.add(bot); shadowFloor(scene, 0.22); stage.light(-3, 11, 5, 6);
    const anchor = { mcu: ['mcu', 0.2, 0.08, 0.05], radio: ['mcu', 0.1, 0.03, 0.4], motors: ['motors', 1.3, 0.1, 0], sensors: ['sensors', 0.62, 0.05, 0.05], chassis: ['chassis', 0.5, 0.03, 0.2], battery: ['battery', -0.2, 0.1, 0], driver: ['driver', -0.22, 0.05, 0] };
    const az = [0.75, 0.35, 1.15, 0.5, 0.95, 0.7]; let k = 0, a = az[0];
    u.sense([0, 0, 0.4, 1, 1, 0.4, 0, 0]);
    return (t, dt) => {
      const p = stage.progress * 6, i = clamp(Math.floor(p), 0, 5), goal = smooth(p / 0.7) * (1 - smooth((p - 4.9) / 0.7)), ease = dt ? 1 - Math.exp(-dt * 6) : 1;
      k += (goal - k) * ease; a += (az[i] + (dt ? Math.sin(t * 0.4) * 0.08 : 0) - a) * ease * 0.6; u.explode(k);
      u.spin.forEach(w => { w.rotation.x += dt * (i === 2 ? 6 : 0.8); });
      if (dt) u.sense([0, 1, 2, 3, 4, 5, 6, 7].map(n => Math.max(0, 1 - Math.abs(n - 3.5 - Math.sin(t * 1.6) * 2.6) / 1.3)));
      bot.position.y = 0.42 * k; target.set(0, 0.45 + 0.75 * k, 0.15 + 0.2 * k);
      stage.aim(target, 1.25 + 0.62 * k, a, 0.42, stage.wide ? [0.69, 0.54, 0.52, 0.8] : [0.5, 0.31, 0.92, 0.46]);
      stage.camera.updateMatrixWorld(); scene.updateMatrixWorld();
      for (const l of labels) {
        const [part, x, y, z] = anchor[l.part]; v.set(x, y, z); if (part === 'motors') v.x = 0.72 + 0.55 * k; u.parts[part].localToWorld(v); v.project(stage.camera);
        l.place((v.x + 1) / 2 * stage.w, (1 - v.y) / 2 * stage.h, k, i);
      }
    };
  }

  /* ---- Projects: one renderer paints every project card that is on screen ---- */
  class Cards extends Stage {
    constructor(cards) {
      super(document.createElement('canvas'), null);
      this.cards = cards.map((c, i) => ({ canvas: c.canvas, pen: c.canvas.getContext('2d'), labels: c.labels, i, on: false }));
      const seen = new IntersectionObserver(es => {
        es.forEach(e => { this.cards.find(c => c.canvas === e.target).on = e.isIntersecting; });
        this.visible = this.cards.some(c => c.on); if (this.visible) { this.start(); this.dirty = true; kick(); }
      }, { rootMargin: '10% 0px' });
      const sized = new ResizeObserver(() => { this.dirty = true; kick(); });
      this.cards.forEach(c => { seen.observe(c.canvas); sized.observe(c.canvas); });
      this.build = () => {
        this.light(-3.5, 9, 6, 4.5); shadowFloor(this.scene, 0.2); this.point = new T.Vector3();
        this.models = M.projects.map(make => { const g = make(); g.visible = false; this.scene.add(g); return g; });
        return () => {};
      };
    }
    resize() {}
    draw(dt) {
      this.time += dt; const r = this.renderer, t = this.time;
      for (const c of this.cards) if (c.on) {
        const w = c.canvas.clientWidth, h = c.canvas.clientHeight; if (!w || !h) continue;
        if (w !== this.w || h !== this.h) { this.w = w; this.h = h; r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); r.setSize(w, h, false); this.camera.aspect = w / h; }
        const view = VIEWS[c.i]; this.models.forEach((m, i) => { m.visible = i === c.i; }); const m = this.models[c.i];
        this.aim(new T.Vector3(...view.at), view.size, view.turn + Math.sin(t * 0.45 + c.i) * 0.13, 0.34, [0.5, 0.52, 0.94, 0.9]);
        this.camera.updateMatrixWorld(); m.userData.tick(t, this.camera); r.render(this.scene, this.camera);
        if (c.canvas.width !== r.domElement.width || c.canvas.height !== r.domElement.height) { c.canvas.width = r.domElement.width; c.canvas.height = r.domElement.height; }
        c.pen.clearRect(0, 0, c.canvas.width, c.canvas.height); c.pen.drawImage(r.domElement, 0, 0); c.canvas.classList.add('on');
        c.labels.forEach((l, i) => { const p = view.points[i], v = (p ? this.point.set(...p) : m.userData.spot.getWorldPosition(this.point)).project(this.camera); l((v.x + 1) / 2 * w, (1 - v.y) / 2 * h, w, h); });
      }
    }
  }
  // Camera and label points, in the same order as the cards on the page
  const VIEWS = [
    { at: [0, 0.35, 0.1], size: 1.42, turn: 0.65, points: [[0.45, 0.32, 1.02], [0.1, 0.72, 0.2], [0.8, 0.4, -0.5]] },
    { at: [0, 0.6, 0], size: 1.6, turn: 0.6, points: [[0, 1.3, 0.16], [-0.16, 0.5, 0.9], [-0.85, 0.5, 1.4]] },
    { at: [0.1, 1.05, 0], size: 1.62, turn: 0.35, points: [[-1, 1.45, -0.2], [1.1, 0.6, -0.4], [0.9, 0.5, 0.7]] },
    { at: [0.2, 1.52, 0.3], size: 1.72, turn: 0.05, points: [[-0.55, 1.35, 1.22], [-0.2, 1.0, 1.15], [1.2, 0.75, 0.36]] },
    { at: [0.1, 1.05, 0], size: 1.42, turn: 0.3, points: [[0.5, 1.95, -0.05], null, [-0.7, 0.75, 0.1]] },
    { at: [0, 1.0, 0], size: 1.62, turn: 0.3, points: [[-0.75, 2.05, 0], [-0.75, 0.68, 0.56], [0.75, 0.68, 0.1]] }
  ];

  /* ---- Volunteering: eight places on one round island ---- */
  function island(stage) {
    const { scene } = stage; stage.light(-6, 12, 9, 8); shadowFloor(scene, 0.25, -0.62); const isle = M.group(scene), R = 3.7;
    M.add(isle, M.cyl(5.1, 0.34, 96), M.mat('#cfe3d3', { roughness: 0.9 }), 0, -0.17, 0); M.add(isle, M.cyl(5.1, 0.28, 96, 4.8), M.mat('#a9b8cc', { roughness: 1 }), 0, -0.48, 0);
    const path = new T.RingGeometry(1.75, 2.15, 80); M.add(isle, path, M.mat('#ffffff', { roughness: 0.95 }), 0, 0.012, 0, -PI / 2).castShadow = false;
    const ticks = M.community.map((make, i) => {
      const a = i / 8 * PI * 2, g = M.group(isle, Math.sin(a) * R, 0, Math.cos(a) * R); g.rotation.y = a;
      M.add(g, M.cyl(1.22, 0.03, 48), M.mat('#e6f1e8', { roughness: 0.9 }), 0, 0.012, 0).castShadow = false;
      const tick = make(g); const b = (i + 0.5) / 8 * PI * 2, tr = M.tree(0.62 + (i % 3) * 0.14); tr.position.set(Math.sin(b) * 4.55, 0, Math.cos(b) * 4.55); isle.add(tr);
      return tick;
    });
    const flag = M.flag(); isle.add(flag); let a = 0; const target = new T.Vector3(0, 0.75, 2.5);
    return (t, dt) => {
      const p = clamp(stage.progress * 8 - 0.5, 0, 7), i = Math.round(p), f = p - i, goal = -(i + Math.sign(f) * Math.pow(Math.abs(f) * 2, 3) / 2) / 8 * PI * 2;
      a += (goal - a) * (dt ? 1 - Math.exp(-dt * 7) : 1); isle.rotation.y = a; flag.rotation.y = -a - 0.25; flag.userData.tick(t);
      ticks.forEach(k => k && k(t));
      stage.aim(target, 2.75, -0.1, 0.36, stage.wide ? [0.71, 0.62, 0.56, 0.8] : [0.5, 0.33, 0.98, 0.48]);
    };
  }

  window.Stages = { Stage, stages, kick, hero, anatomy, Cards, island, clamp };
})();
