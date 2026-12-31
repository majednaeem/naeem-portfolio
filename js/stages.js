/* The drawing engine, plus the project cards and the volunteering island.
   Scenes only draw while on screen. The hero is in arm.js, the skills in skills.js. */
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
      this.w = w; this.h = h; this.wide = w > 860 || (w > h && h <= 500); this.tall = !this.wide && h >= 780;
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

  function shadowFloor(scene, opacity, y) { const m = new T.Mesh(new T.PlaneGeometry(60, 60), new T.ShadowMaterial({ opacity, color: '#4a3714' })); m.rotation.x = -PI / 2; m.position.y = y || 0; m.receiveShadow = true; scene.add(m); return m; }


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
    M.add(isle, M.cyl(5.1, 0.34, 96), M.mat('#d3dfb8', { roughness: 0.9 }), 0, -0.17, 0); M.add(isle, M.cyl(5.1, 0.28, 96, 4.8), M.mat('#b99b6d', { roughness: 1 }), 0, -0.48, 0);
    const path = new T.RingGeometry(1.75, 2.15, 80); M.add(isle, path, M.mat('#fbf3df', { roughness: 0.95 }), 0, 0.012, 0, -PI / 2).castShadow = false;
    const ticks = M.community.map((make, i) => {
      const a = i / 8 * PI * 2, g = M.group(isle, Math.sin(a) * R, 0, Math.cos(a) * R); g.rotation.y = a;
      M.add(g, M.cyl(1.22, 0.03, 48), M.mat('#e9edcf', { roughness: 0.9 }), 0, 0.012, 0).castShadow = false;
      const tick = make(g); const b = (i + 0.5) / 8 * PI * 2, tr = M.tree(0.62 + (i % 3) * 0.14); tr.position.set(Math.sin(b) * 4.55, 0, Math.cos(b) * 4.55); isle.add(tr);
      return tick;
    });
    const flag = M.flag(); isle.add(flag); let a = 0; const target = new T.Vector3(0, 0.75, 2.5);
    return (t, dt) => {
      const p = clamp(stage.progress * 8 - 0.5, 0, 7), i = Math.round(p), f = p - i, goal = -(i + Math.sign(f) * Math.pow(Math.abs(f) * 2, 3) / 2) / 8 * PI * 2;
      a += (goal - a) * (dt ? 1 - Math.exp(-dt * 7) : 1); isle.rotation.y = a; flag.rotation.y = -a - 0.25; flag.userData.tick(t);
      ticks.forEach(k => k && k(t));
      stage.aim(target, 2.75, -0.1, 0.36, stage.wide ? [0.71, 0.62, 0.56, 0.8] : stage.tall ? [0.5, 0.38, 0.98, 0.54] : [0.5, 0.33, 0.98, 0.48]);
    };
  }

  window.Stages = { Stage, stages, kick, Cards, island, clamp };
})();
