/* The drawing engine, plus the project and volunteering cards.
   Scenes only draw while on screen. The skills are in skills.js. */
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


  /* ---- Cards: one renderer paints every card of a section that is on screen ---- */
  class Cards extends Stage {
    constructor(cards, models, views) {
      super(document.createElement('canvas'), null); this.views = views;
      this.cards = cards.map((c, i) => ({ canvas: c.canvas, pen: c.canvas.getContext('2d'), labels: c.labels, i, on: false }));
      const seen = new IntersectionObserver(es => {
        es.forEach(e => { this.cards.find(c => c.canvas === e.target).on = e.isIntersecting; });
        this.visible = this.cards.some(c => c.on); if (this.visible) { this.start(); this.dirty = true; kick(); }
      }, { rootMargin: '10% 0px' });
      const sized = new ResizeObserver(() => { this.dirty = true; kick(); });
      this.cards.forEach(c => { seen.observe(c.canvas); sized.observe(c.canvas); });
      this.build = () => {
        this.light(-3.5, 9, 6, 4.5); shadowFloor(this.scene, 0.2); this.point = new T.Vector3();
        this.models = models.map(make => { const g = make(); g.visible = false; this.scene.add(g); return g; });
        return () => {};
      };
    }
    resize() {}
    draw(dt) {
      this.time += dt; const r = this.renderer, t = this.time;
      for (const c of this.cards) if (c.on) {
        const w = c.canvas.clientWidth, h = c.canvas.clientHeight; if (!w || !h) continue;
        if (w !== this.w || h !== this.h) { this.w = w; this.h = h; r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); r.setSize(w, h, false); this.camera.aspect = w / h; }
        const view = this.views[c.i]; this.models.forEach((m, i) => { m.visible = i === c.i; }); const m = this.models[c.i];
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

  const DEEDS = [
    { at: [0, 0.42, 0.05], size: 1.2, turn: 0.35 },
    { at: [0, 0.46, 0], size: 1.27, turn: 0.12 },
    { at: [0.05, 0.56, 0], size: 1.32, turn: 0.3 },
    { at: [0.05, 0.6, 0], size: 1.27, turn: 0.2 }
  ];

  window.Stages = { Stage, stages, kick, Cards, VIEWS, DEEDS, clamp };
})();
