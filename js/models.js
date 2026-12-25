/* Every 3D object on the site, built in code from simple shapes. +z is "forward". */
(function () {
  const T = THREE, PI = Math.PI;
  const C = {
    silk: '#f2f6fc', gold: '#dcb066', blue: '#1d5fe0', orange: '#f28a1e', sos: '#e23b32',
    black: '#15181a', grey: '#5b6367', steel: '#c9d0d3', white: '#f6f8f5', leaf: '#3f9a4f', wood: '#b98352'
  };
  const cache = {};
  function mat(color, o) {
    const key = color + JSON.stringify(o || {});
    return cache[key] || (cache[key] = new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.55, metalness: 0 }, o)));
  }
  const gold = () => mat(C.gold, { metalness: 0.9, roughness: 0.28 });
  const steel = () => mat(C.steel, { metalness: 0.9, roughness: 0.3 });
  const plastic = () => mat(C.black, { roughness: 0.45 });
  const glow = (color, k) => new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k === undefined ? 1.5 : k, roughness: 0.4 });

  function add(parent, geo, material, x, y, z, rx, ry, rz) {
    const m = new T.Mesh(geo, material);
    m.position.set(x || 0, y || 0, z || 0); m.rotation.set(rx || 0, ry || 0, rz || 0);
    m.castShadow = m.receiveShadow = true;
    parent.add(m); return m;
  }
  const box = (w, h, d, r) => r === 0 ? new T.BoxGeometry(w, h, d) : new T.RoundedBoxGeometry(w, h, d, 2, r || Math.min(w, h, d) * 0.12);
  const cyl = (r, h, s, r2) => new T.CylinderGeometry(r, r2 === undefined ? r : r2, h, s || 28);
  const ball = (r, s) => new T.SphereGeometry(r, s || 20, Math.round((s || 20) * 0.7));
  const group = (parent, x, y, z) => { const g = new T.Group(); g.position.set(x || 0, y || 0, z || 0); if (parent) parent.add(g); return g; };
  function tube(parent, pts, r, material) {
    const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], p[2])));
    return add(parent, new T.TubeGeometry(c, 28, r, 8), material);
  }

  // Text or drawings on a flat plane.
  function decal(w, h, draw, opts) {
    const c = document.createElement('canvas'), k = 512 / Math.max(w, h);
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    draw(c.getContext('2d'), c.width, c.height);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial(Object.assign({ map: t, transparent: true, roughness: 0.6 }, opts)));
    m.receiveShadow = true;
    return m;
  }
  function text(str, w, h, color, bg, weight) {
    return decal(w, h, (g, W, H) => {
      if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); }
      let size = H * 0.8; g.textAlign = 'center'; g.textBaseline = 'middle';
      const font = () => { g.font = (weight || 700) + ' ' + size + 'px Saira, sans-serif'; };
      font(); const wide = g.measureText(str).width; if (wide > W * 0.92) { size *= W * 0.92 / wide; font(); }
      g.fillStyle = color; g.fillText(str, W / 2, H * 0.54);
    });
  }
  const flat = m => { m.rotation.x = -PI / 2; return m; };

  function wheel(r, w, hub) {
    const g = new T.Group();
    const tyre = add(g, new T.TorusGeometry(r - w * 0.34, w * 0.36, 14, 40), mat('#1d2022', { roughness: 0.9 }), 0, 0, 0, 0, PI / 2);
    tyre.scale.z = 1.35;
    add(g, cyl(r * 0.76, w * 0.62, 36), hub || mat(C.blue, { roughness: 0.4 }), 0, 0, 0, 0, 0, PI / 2);
    add(g, cyl(r * 0.16, w * 0.8, 16), steel(), 0, 0, 0, 0, 0, PI / 2);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * PI * 2;
      add(g, cyl(r * 0.15, w * 0.66, 12), mat('#123c91'), 0, Math.cos(a) * r * 0.47, Math.sin(a) * r * 0.47, 0, 0, PI / 2);
    }
    return g;
  }

  function chip(w, d, h, pins, label) {
    const g = new T.Group();
    add(g, box(w, h, d, 0.02), plastic(), 0, h / 2 + 0.02, 0);
    const pin = box(0.06, 0.03, 0.045, 0), n = pins * 2, im = new T.InstancedMesh(pin, steel(), n), o = new T.Object3D();
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 1 : -1, k = Math.floor(i / 2);
      o.position.set(s * (w / 2 + 0.02), 0.03, ((k + 0.5) / pins - 0.5) * d * 0.92); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    }
    g.add(im);
    if (label) { const t = flat(text(label, w * 0.86, d * 0.3, '#aeb8b4')); t.position.y = h + 0.023; g.add(t); }
    return g;
  }

  function esp32(s) {
    const g = new T.Group();
    add(g, box(0.52, 0.04, 0.86, 0.012), mat('#121a22'), 0, 0, 0);
    add(g, box(0.4, 0.07, 0.46, 0.015), steel(), 0, 0.05, 0.06);
    const t = flat(text('ESP32', 0.34, 0.13, '#3a4145')); t.position.set(0, 0.087, 0.06); g.add(t);
    const z = 0.34, pts = [];
    for (let i = 0; i <= 6; i++) { const x = -0.18 + i * 0.06; pts.push([x, i % 2 ? z : z + 0.07], [x, i % 2 ? z + 0.07 : z]); }
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      add(g, box(Math.abs(b[0] - a[0]) + 0.014, 0.008, Math.abs(b[1] - a[1]) + 0.014, 0), gold(), (a[0] + b[0]) / 2, 0.025, (a[1] + b[1]) / 2);
    }
    for (const x of [-0.235, 0.235]) for (let i = 0; i < 10; i++) add(g, box(0.025, 0.2, 0.025, 0), gold(), x, -0.07, -0.36 + i * 0.066);
    add(g, box(0.17, 0.06, 0.12, 0.015), steel(), 0, 0.04, -0.39);
    if (s) g.scale.setScalar(s);
    return g;
  }

  // The competition line follower. Parts keep their own group so they can be pulled apart.
  function robot() {
    const g = new T.Group(), parts = {}, spin = [], leds = [];
    const part = (name, x, y, z, away) => { const p = group(g, x, y, z); p.userData = { home: p.position.clone(), away: new T.Vector3(...away) }; return (parts[name] = p); };

    const chassis = part('chassis', 0, 0.3, 0, [0, 0, 0]);
    const sh = new T.Shape();
    sh.moveTo(-0.5, -0.86); sh.lineTo(0.5, -0.86); sh.quadraticCurveTo(0.58, -0.86, 0.58, -0.76); sh.lineTo(0.58, -0.7);
    sh.lineTo(0.46, -0.62); sh.lineTo(0.46, -0.18); sh.lineTo(0.58, -0.08); sh.lineTo(0.58, 0.42); sh.lineTo(0.24, 0.8);
    sh.lineTo(-0.24, 0.8); sh.lineTo(-0.58, 0.42); sh.lineTo(-0.58, -0.08); sh.lineTo(-0.46, -0.18); sh.lineTo(-0.46, -0.62);
    sh.lineTo(-0.58, -0.7); sh.lineTo(-0.58, -0.76); sh.quadraticCurveTo(-0.58, -0.86, -0.5, -0.86);
    for (const [x, y] of [[0.46, 0.34], [-0.46, 0.34], [0.44, -0.77], [-0.44, -0.77]]) { const h = new T.Path(); h.absarc(x, y, 0.04, 0, PI * 2, true); sh.holes.push(h); }
    const board = new T.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false, curveSegments: 10 });
    add(chassis, board, mat('#1c3d70', { roughness: 0.35 }), 0, 0.025, 0, PI / 2);
    for (const [x, y] of [[0.46, 0.34], [-0.46, 0.34], [0.44, -0.77], [-0.44, -0.77]]) add(chassis, new T.TorusGeometry(0.055, 0.014, 8, 24), gold(), x, 0.027, y, PI / 2);
    const name = flat(text('NAEEM LFR', 0.62, 0.12, C.silk)); name.position.set(0, 0.03, 0.66); chassis.add(name);
    for (const x of [-0.5, 0.5]) for (let i = 0; i < 4; i++) add(chassis, box(0.05, 0.035, 0.09, 0.01), i % 2 ? mat('#b98a55') : plastic(), x, 0.045, -0.02 + i * 0.1 - 0.02);
    for (const x of [-0.34, 0.34]) { add(chassis, cyl(0.075, 0.17), mat('#22333d', { roughness: 0.3 }), x, 0.11, -0.72); add(chassis, cyl(0.07, 0.01), steel(), x, 0.2, -0.72); }

    const sensors = part('sensors', 0, 0.2, 1.12, [0, 0.12, 0.75]);
    add(sensors, box(1.42, 0.045, 0.26, 0.015), mat('#1c3d70', { roughness: 0.35 }));
    for (let i = 0; i < 8; i++) {
      const x = (i - 3.5) * 0.16;
      add(sensors, box(0.085, 0.09, 0.12, 0.012), plastic(), x, -0.06, 0.02);
      const l = add(sensors, box(0.075, 0.035, 0.06, 0.012), glow('#ff9a2e', 0.2), x, 0.04, 0.05); l.castShadow = false; leds.push(l);
      add(sensors, box(0.06, 0.025, 0.035, 0), mat('#b98a55'), x, 0.034, -0.07);
    }
    for (const x of [-0.2, 0.2]) add(sensors, box(0.09, 0.03, 0.62, 0.01), mat('#23282a', { roughness: 0.4 }), x, 0.03, -0.32);

    const motors = part('motors', 0, 0.23, -0.4, [0, -0.1, -0.1]);
    for (const s of [-1, 1]) {
      const m = group(motors, 0, 0, 0); m.userData.side = s;
      add(m, box(0.14, 0.2, 0.24, 0.015), gold(), s * 0.42, 0, 0);
      add(m, cyl(0.105, 0.28), steel(), s * 0.22, 0, 0, 0, 0, PI / 2);
      add(m, cyl(0.028, 0.24, 12), steel(), s * 0.58, 0, 0, 0, 0, PI / 2);
      const w = wheel(0.3, 0.2); w.position.set(s * 0.72, 0.07, 0); m.add(w); spin.push(w);
    }

    const driver = part('driver', 0, 0.38, -0.05, [0, 0.62, 0]);
    add(driver, box(0.5, 0.04, 0.34, 0.012), mat('#274b82', { roughness: 0.4 }));
    for (let i = 0; i < 6; i++) add(driver, box(0.018, 0.1, 0.2, 0), mat('#2a2f33', { metalness: 0.6, roughness: 0.4 }), -0.1 + i * 0.04, 0.07, 0);
    for (const x of [-0.2, 0.2]) add(driver, box(0.08, 0.08, 0.24, 0.01), mat('#2f7dbb'), x, 0.05, 0);

    const mcu = part('mcu', 0, 0.55, 0.3, [0, 1.2, 0.12]);
    mcu.add(esp32());

    const battery = part('battery', 0, 0.55, -0.48, [0, 1.5, -0.35]);
    add(battery, box(0.5, 0.24, 0.62, 0.05), mat('#dfe4e4', { metalness: 0.35, roughness: 0.38 }));
    add(battery, box(0.515, 0.252, 0.36, 0.05), mat(C.blue, { roughness: 0.45 }));
    const bt = flat(text('7.4V LiPo', 0.44, 0.13, C.white)); bt.position.set(0, 0.128, 0); battery.add(bt);
    tube(battery, [[0.12, 0.02, 0.3], [0.2, 0.06, 0.4], [0.3, -0.06, 0.42], [0.34, -0.16, 0.36]], 0.018, mat('#c9403a'));
    tube(battery, [[0.06, 0.02, 0.3], [0.14, 0.1, 0.42], [0.26, 0, 0.46], [0.3, -0.16, 0.4]], 0.018, plastic());

    const caster = part('caster', 0, 0.14, 0.62, [0, -0.35, 0.1]);
    add(caster, cyl(0.1, 0.12), plastic(), 0, 0.06, 0); add(caster, ball(0.08), steel(), 0, -0.05, 0);

    g.userData = {
      parts, spin, leds,
      explode(k) {
        for (const n in parts) { const u = parts[n].userData; parts[n].position.copy(u.home).addScaledVector(u.away, k); }
        for (const m of motors.children) m.position.x = m.userData.side * 0.55 * k;
      },
      sense(values) { for (let i = 0; i < 8; i++) leds[i].material.emissiveIntensity = 0.12 + values[i] * 3; }
    };
    return g;
  }

  /* ---- Project models ---- */
  function lineFollower() {
    const g = new T.Group();
    add(g, box(2.9, 0.06, 3.1, 0.02), mat(C.white), 0, 0.03, 0);
    add(g, box(0.26, 0.012, 3.1, 0), mat('#101312'), 0, 0.066, 0);
    const r = robot(); r.position.set(0, 0.07, -0.1); g.add(r);
    g.userData.tick = t => {
      r.position.x = Math.sin(t * 2.2) * 0.07; r.rotation.y = Math.cos(t * 2.2) * 0.07;
      r.userData.spin.forEach(w => { w.rotation.x = t * 5; });
      r.userData.sense([0, 1, 2, 3, 4, 5, 6, 7].map(i => Math.max(0, 1 - Math.abs((i - 3.5) * 0.16 + r.position.x * 2) / 0.2)));
    };
    return g;
  }

  function selfDriving() {
    const g = new T.Group(), car = group(g, 0, 0, 0), wheels = [];
    add(g, box(3, 0.06, 3.6, 0.02), mat('#4a5361', { roughness: 0.9 }), 0, 0.03, 0);
    for (const x of [-1.38, 1.38]) add(g, box(0.06, 0.012, 3.6, 0), mat('#ffffff'), x, 0.066, 0);
    for (let i = 0; i < 4; i++) add(g, box(0.09, 0.012, 0.45, 0), mat('#ffffff'), 0, 0.066, -1.35 + i * 0.9);
    for (const [x, z] of [[-0.85, 1.4], [1.05, 0.9], [1, -1.3]]) {
      add(g, box(0.4, 0.04, 0.4, 0.01), mat(C.orange), x, 0.08, z); add(g, cyl(0.03, 0.56, 24, 0.15), mat(C.orange), x, 0.37, z); add(g, cyl(0.075, 0.13, 24, 0.103), mat('#ffffff'), x, 0.36, z);
    }
    car.position.set(0, 0.06, -0.1);
    add(car, box(0.86, 0.07, 1.7, 0.03), mat('#23282a'), 0, 0.33, 0);
    add(car, box(0.7, 0.05, 1.05, 0.02), mat('#1c3d70', { roughness: 0.35 }), 0, 0.62, -0.18);
    for (const [x, z] of [[-0.29, -0.62], [0.29, -0.62], [-0.29, 0.26], [0.29, 0.26]]) add(car, cyl(0.03, 0.27, 10), gold(), x, 0.48, z);
    add(car, box(0.42, 0.18, 0.7, 0.04), mat('#2f6fae'), 0, 0.46, -0.2);
    for (const [x, z] of [[-0.52, 0.55], [0.52, 0.55], [-0.52, -0.55], [0.52, -0.55]]) {
      const pivot = group(car, x, 0.28, z), w = wheel(0.28, 0.2, mat('#eceff0', { roughness: 0.4 })); pivot.add(w); wheels.push([pivot, w, z > 0]);
    }
    const e = esp32(0.8); e.position.set(0, 0.72, -0.42); car.add(e);
    add(car, box(0.62, 0.24, 0.06, 0.02), mat('#1f6fb2'), 0, 0.5, 0.82);
    for (const x of [-0.16, 0.16]) { add(car, cyl(0.095, 0.1), steel(), x, 0.5, 0.88, PI / 2); add(car, cyl(0.07, 0.104), plastic(), x, 0.5, 0.885, PI / 2); }
    add(car, box(0.07, 0.55, 0.07, 0.01), mat('#23282a'), 0, 0.88, 0.2);
    const cam = group(car, 0, 1.18, 0.24);
    add(cam, box(0.32, 0.22, 0.12, 0.03), plastic()); add(cam, cyl(0.075, 0.08), steel(), 0, 0, 0.09, PI / 2); add(cam, ball(0.055), mat('#0d1b2a', { roughness: 0.05 }), 0, 0, 0.115);
    const lidar = group(car, 0, 0.72, -0.05);
    add(lidar, cyl(0.17, 0.1), plastic()); const head = add(lidar, cyl(0.14, 0.12), mat('#3a4246'), 0, 0.1, 0);
    add(head, box(0.12, 0.05, 0.02, 0), glow('#ff9a2e'), 0, 0, 0.135);
    const beam = add(g, new T.CircleGeometry(1.5, 32, PI / 2 - 0.45, 0.9), new T.MeshBasicMaterial({ color: '#8fb6ff', transparent: true, opacity: 0.4, side: T.DoubleSide, depthWrite: false }), 0, 0.08, 0.1, -PI / 2, 0, PI);
    beam.castShadow = false;
    g.userData.tick = t => {
      const steer = Math.sin(t * 0.9) * 0.4;
      wheels.forEach(([p, w, front]) => { if (front) p.rotation.y = steer; w.rotation.x = t * 4; });
      cam.rotation.y = steer * 0.8; beam.rotation.z = PI + steer; head.rotation.y = t * 7; car.rotation.y = steer * 0.12;
    };
    return g;
  }

  function solar() {
    const g = new T.Group();
    add(g, box(3, 0.1, 2.6, 0.03), mat('#d5dfec'), 0, 0.05, 0);
    add(g, cyl(0.07, 1.25, 16), steel(), -0.35, 0.7, -0.2); add(g, cyl(0.3, 0.08), mat(C.grey), -0.35, 0.14, -0.2);
    const head = group(g, -0.35, 1.38, -0.2), panel = group(head, 0, 0, 0);
    add(panel, box(1.95, 0.07, 1.25, 0.02), steel());
    add(panel, box(1.85, 0.02, 1.15, 0), mat('#10295a', { roughness: 0.12, metalness: 0.4 }), 0, 0.036, 0);
    for (let i = 1; i < 6; i++) add(panel, box(0.012, 0.006, 1.15, 0), steel(), -0.925 + i * 0.3083, 0.049, 0);
    for (let i = 1; i < 4; i++) add(panel, box(1.85, 0.006, 0.012, 0), steel(), 0, 0.049, -0.575 + i * 0.2875);
    add(g, box(0.62, 0.46, 0.42, 0.04), mat('#dfe4e4'), 0.95, 0.33, -0.55); add(g, box(0.64, 0.1, 0.44, 0.03), mat(C.blue), 0.95, 0.52, -0.55);
    for (const x of [0.78, 1.12]) add(g, cyl(0.045, 0.08), gold(), x, 0.6, -0.55);
    const screen = group(g, 0.72, 0.1, 0.62); screen.rotation.y = 0.15;
    add(screen, box(1.12, 0.74, 0.09, 0.04), plastic(), 0, 0.42, 0, -0.18);
    const graph = decal(1, 0.62, (c, W, H) => {
      c.fillStyle = '#eef4ee'; c.fillRect(0, 0, W, H); c.fillStyle = '#101c2e'; c.font = '700 ' + H * 0.15 + 'px Saira, sans-serif'; c.fillText('Solar output', W * 0.06, H * 0.2);
      c.beginPath(); c.moveTo(W * 0.06, H * 0.9);
      for (let i = 0; i <= 40; i++) { const u = i / 40; c.lineTo(W * (0.06 + 0.88 * u), H * (0.9 - 0.56 * Math.pow(Math.sin(u * PI), 1.6) * (1 - 0.12 * Math.sin(u * 31)))); }
      c.lineTo(W * 0.94, H * 0.9); c.fillStyle = '#1d5fe0'; c.fill();
    }, { roughness: 0.3 });
    graph.position.set(0, 0.427, 0.047); graph.rotation.x = -0.18; screen.add(graph);
    tube(g, [[-0.3, 0.3, -0.2], [0.1, 0.14, -0.4], [0.5, 0.13, -0.6], [0.66, 0.3, -0.55]], 0.022, plastic());
    tube(g, [[0.95, 0.14, -0.35], [1, 0.12, 0.1], [0.85, 0.14, 0.45], [0.78, 0.3, 0.56]], 0.022, mat(C.blue));
    const sun = add(g, ball(0.2, 28), glow('#ffc64a', 1.2), 0, 2.4, 0); sun.castShadow = false;
    g.userData.tick = t => {
      const a = Math.sin(t * 0.5) * 0.75;
      sun.position.set(-0.35 + Math.sin(a) * 1.35, 1.35 + Math.cos(a) * 1.02, -0.35);
      panel.rotation.set(0.42, 0, -a * 0.6);
    };
    return g;
  }

  function glove() {
    const g = new T.Group(), turn = group(g, -0.45, 0.35, 0.35), hand = group(turn), fabric = mat('#2b3f63', { roughness: 0.92 }), cuff = mat('#1d2b45', { roughness: 0.95 });
    turn.rotation.y = PI; turn.scale.setScalar(1.12); hand.position.y = 1.05; hand.rotation.x = -PI / 2;
    const palm = add(hand, box(1.02, 0.36, 1.05, 0.17), fabric, 0, 0.42, 0);
    palm.scale.set(1, 1, 1);
    const finger = (x, z, len, r, ry) => {
      const f = group(hand, x, 0.43, z); f.rotation.y = ry;
      add(f, new T.CapsuleGeometry(r, len * 0.55, 8, 18), fabric, 0, 0, len * 0.26, PI / 2 + 0.06);
      add(f, new T.CapsuleGeometry(r * 0.94, len * 0.42, 8, 18), fabric, 0, -0.05, len * 0.76, PI / 2 + 0.2);
      tube(f, [[0, 0.1, -0.35], [0, r + 0.015, 0], [0, r + 0.02, len * 0.35], [0, r - 0.02, len * 0.7]], 0.014, gold());
      add(f, box(0.1, 0.03, 0.12, 0.01), mat('#1c3d70'), 0, r - 0.015, len * 0.72, 0.15);
    };
    finger(-0.38, 0.46, 0.74, 0.125, -0.13); finger(-0.13, 0.52, 0.92, 0.135, -0.04); finger(0.13, 0.52, 0.86, 0.135, 0.04); finger(0.38, 0.46, 0.64, 0.115, 0.14);
    const th = group(hand, 0.46, 0.38, -0.12); th.rotation.y = 0.85;
    add(th, new T.CapsuleGeometry(0.15, 0.42, 8, 18), fabric, 0, 0, 0.26, PI / 2); add(th, new T.CapsuleGeometry(0.135, 0.22, 8, 18), fabric, -0.05, -0.02, 0.6, PI / 2, 0, 0.3);
    add(hand, cyl(0.4, 0.55, 32, 0.45), cuff, 0, 0.42, -0.74, PI / 2).scale.x = 1.1;
    const mod = group(hand, 0, 0.66, -0.12);
    add(mod, box(0.66, 0.13, 0.62, 0.05), mat('#e9edeb'), 0, 0, 0);
    const btn = add(mod, cyl(0.13, 0.07), glow(C.sos, 0.5), 0.13, 0.09, 0.1);
    add(mod, box(0.2, 0.04, 0.2, 0.01), mat('#d8c9a6'), -0.17, 0.08, 0.12); add(mod, cyl(0.022, 0.42, 10), plastic(), -0.24, 0.24, -0.2);
    const sos = flat(text('SOS', 0.3, 0.13, C.sos)); sos.rotation.z = PI; sos.position.set(0.05, 0.067, -0.18); mod.add(sos);
    const phone = group(g, 1.05, 0.95, 0.3); phone.rotation.y = -0.22;
    add(phone, box(0.84, 1.6, 0.09, 0.04), plastic());
    const face = decal(0.76, 1.5, (c, W, H) => {
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); c.fillStyle = '#e23b32'; c.fillRect(0, 0, W, H * 0.3);
      c.textAlign = 'center'; c.fillStyle = '#ffffff'; c.font = '800 ' + H * 0.13 + 'px Saira, sans-serif'; c.fillText('SOS', W / 2, H * 0.2);
      c.fillStyle = '#dfe8f4'; c.fillRect(0, H * 0.3, W, H * 0.44); c.strokeStyle = '#ffffff'; c.lineWidth = W * 0.05;
      for (const [a, b, d, e] of [[0, 0.42, 1, 0.56], [0.25, 0.3, 0.45, 0.74], [0, 0.7, 1, 0.62], [0.8, 0.3, 0.7, 0.74]]) { c.beginPath(); c.moveTo(a * W, b * H); c.lineTo(d * W, e * H); c.stroke(); }
      c.fillStyle = '#e23b32'; c.beginPath(); c.arc(W / 2, H * 0.47, W * 0.11, PI, 0); c.lineTo(W / 2, H * 0.6); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(W / 2, H * 0.465, W * 0.04, 0, PI * 2); c.fill();
      c.fillStyle = '#101c2e'; c.font = '700 ' + H * 0.062 + 'px Saira, sans-serif'; c.fillText('Location sent', W / 2, H * 0.87);
    }, { roughness: 0.4 });
    face.position.z = 0.047; phone.add(face); add(g, box(0.9, 0.12, 0.4, 0.03), mat('#c3d0e2'), 1.05, 0.08, 0.3); add(g, cyl(0.5, 0.1, 40), mat('#c3d0e2'), -0.45, 0.05, 0.35);
    const waves = [0, 1, 2].map(() => { const r = add(g, new T.TorusGeometry(0.1, 0.018, 8, 24, PI * 0.6), new T.MeshBasicMaterial({ color: C.sos, transparent: true }), 0, 0, 0); r.castShadow = false; return r; });
    g.userData.tick = t => {
      const k = (t * 0.6) % 1;
      waves.forEach((r, i) => { r.position.set(-0.12 + i * 0.01, 1.98, 0.62); r.rotation.z = -PI * 0.3; r.scale.setScalar(1.6 + i * 1.5); r.material.opacity = 0.25 + 0.75 * Math.max(0, 1 - Math.abs(k * 3.5 - i - 0.4)); });
      btn.material.emissiveIntensity = 0.3 + Math.max(0, Math.sin(t * 5)) * 0.9;
    };
    return g;
  }

  function leaf(len, wide, material) {
    const geo = new T.PlaneGeometry(wide, len, 8, 14), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getY(i) / len + 0.5, x = p.getX(i) * Math.pow(Math.sin(PI * Math.min(1, u * 0.93 + 0.07)), 0.7);
      p.setXYZ(i, x, Math.abs(x) * 0.35 + Math.sin(u * PI * 0.8) * len * 0.3, u * len);
    }
    geo.computeVertexNormals();
    return new T.Mesh(geo, material);
  }

  function pest() {
    const g = new T.Group(), green = mat(C.leaf, { side: T.DoubleSide, roughness: 0.6 }), dark = mat('#2f7f45', { side: T.DoubleSide, roughness: 0.6 });
    add(g, cyl(1.45, 0.16, 48), mat('#5d3d28', { roughness: 1 }), 0, 0.08, 0);
    const plant = group(g, -0.35, 0.14, -0.15);
    add(plant, cyl(0.045, 1.7, 12, 0.07), green, 0, 0.85, 0);
    let target;
    for (let i = 0; i < 8; i++) {
      const l = leaf(1.15 - i * 0.07, 0.36, i % 2 ? green : dark); l.castShadow = l.receiveShadow = true;
      l.position.y = 0.3 + i * 0.19; l.rotation.y = i * 2.4 + 0.95; plant.add(l); if (i === 5) target = l;
    }
    const bug = group(plant, 0, 0, 0); target.updateMatrix(); bug.position.set(0.02, 0.27, 0.5).applyMatrix4(target.matrix);
    bug.scale.setScalar(1.45); add(bug, ball(0.1), mat('#c8452c', { roughness: 0.3 })).scale.set(0.85, 0.65, 1.1); add(bug, ball(0.055), plastic(), 0, 0, 0.11);
    for (const [x, z] of [[0.045, 0.02], [-0.045, 0.02], [0.04, -0.05], [-0.04, -0.05]]) add(bug, ball(0.018, 8), plastic(), x, 0.055, z);
    g.userData.spot = bug; const frame = group(plant); frame.position.copy(bug.position);
    const white = new T.MeshBasicMaterial({ color: C.orange }), s = 0.27, k = 0.15;
    for (const x of [-1, 1]) for (const y of [-1, 1]) {
      add(frame, box(k, 0.028, 0.028, 0), white, x * (s - k / 2), y * s, 0).castShadow = false; add(frame, box(0.028, k, 0.028, 0), white, x * s, y * (s - k / 2), 0).castShadow = false;
    }
    add(g, cyl(0.05, 1.9, 12), steel(), 1.05, 1.05, -0.35); add(g, box(0.62, 0.06, 0.06, 0.01), steel(), 0.8, 1.98, -0.3);
    const cam = group(g, 0.5, 1.92, -0.25); add(cam, box(0.26, 0.2, 0.32, 0.03), mat(C.white)); add(cam, cyl(0.08, 0.1), plastic(), 0, 0, 0.2, PI / 2);
    const mod = group(g, 1.05, 0.85, -0.22); add(mod, box(0.4, 0.5, 0.18, 0.03), mat(C.white)); add(mod, ball(0.03, 10), glow('#4fe07d', 2), 0.1, 0.17, 0.09);
    const bugW = new T.Vector3(), cone = add(g, new T.ConeGeometry(0.24, 1, 4, 1, true), new T.MeshBasicMaterial({ color: C.orange, transparent: true, opacity: 0.2, side: T.DoubleSide, depthWrite: false }));
    cone.castShadow = false;
    g.userData.tick = (t, camera) => {
      plant.rotation.z = Math.sin(t * 1.1) * 0.03;
      g.updateWorldMatrix(true, true); bug.getWorldPosition(bugW); cam.lookAt(bugW);
      g.worldToLocal(bugW); const from = cam.position, d = bugW.distanceTo(from);
      cone.position.copy(from).lerp(bugW, 0.5); cone.scale.y = d; cone.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), from.clone().sub(bugW).normalize());
      if (camera) { const q = plant.getWorldQuaternion(new T.Quaternion()).invert(); frame.quaternion.copy(q.multiply(camera.quaternion)); }
      frame.scale.setScalar(1 + Math.max(0, Math.sin(t * 3)) * 0.12);
    };
    return g;
  }

  function recycler() {
    const g = new T.Group(), body = mat('#e9edeb', { roughness: 0.4 }), green = mat(C.blue, { roughness: 0.45 });
    add(g, box(3.1, 0.08, 1.9, 0.03), mat('#aebdd1'), 0, 0.04, 0);
    add(g, box(1.15, 1, 1.05, 0.05), body, -0.75, 0.6, 0); add(g, box(1.17, 0.2, 1.07, 0.04), green, -0.75, 0.3, 0);
    const hop = add(g, new T.CylinderGeometry(0.78, 0.4, 0.55, 4, 1, true), mat(C.blue, { side: T.DoubleSide }), -0.75, 1.36, 0, 0, PI / 4); hop.castShadow = true;
    const win = add(g, cyl(0.3, 0.04, 36), mat('#1a2226', { roughness: 0.15 }), -0.75, 0.68, 0.52, PI / 2);
    const cutter = group(g, -0.75, 0.68, 0.55);
    for (let i = 0; i < 6; i++) add(cutter, box(0.09, 0.24, 0.03, 0.01), steel(), Math.sin(i * PI / 3) * 0.13, Math.cos(i * PI / 3) * 0.13, 0, 0, 0, -i * PI / 3);
    add(cutter, cyl(0.07, 0.06), gold(), 0, 0, 0, PI / 2); win.castShadow = false;
    add(g, box(1.5, 0.1, 0.6, 0.05), mat('#1d2022', { roughness: 0.9 }), 0.55, 0.52, 0);
    for (const x of [-0.08, 1.22]) { add(g, cyl(0.09, 0.66), steel(), x, 0.52, 0, PI / 2); for (const z of [-0.26, 0.26]) add(g, box(0.06, 0.45, 0.06, 0), mat(C.grey), x + (x > 1 ? -0.1 : 0.1), 0.28, z); }
    const bin = group(g, 1.28, 0.08, 0); add(bin, box(0.5, 0.3, 0.8, 0.04), green, 0.02, 0.15, 0);
    const lamp = add(g, cyl(0.05, 0.08), glow('#4fe07d', 2), -0.35, 1.14, 0.42);
    const pads = [0, 1, 2].map(i => add(g, new T.CapsuleGeometry(0.1, 0.22, 6, 12), mat('#ffffff'), 0, 0, 0, PI / 2, 0, 0.6 * i)); pads.forEach(p => { p.scale.set(1.15, 1.15, 0.4); add(p, box(0.36, 0.13, 0.12, 0.04), mat('#d9e6fb')); });
    const cubes = [0, 1, 2, 3].map(i => add(g, box(0.2, 0.18, 0.2, 0.03), mat(i % 2 ? '#7fa9ee' : '#b4cdf6')));
    g.userData.tick = t => {
      cutter.rotation.z = -t * 3;
      pads.forEach((p, i) => { const k = (t * 0.35 + i / 3) % 1; p.position.set(-0.75 + Math.sin(i * 2) * 0.12, 2.35 - k * k * 1.2, Math.cos(i * 2) * 0.12); p.rotation.y = t + i; });
      cubes.forEach((c, i) => { const k = (t * 0.16 + i / 4) % 1; c.position.set(-0.12 + k * 1.42, 0.66 - Math.max(0, k - 0.93) * 4, 0); });
      lamp.material.emissiveIntensity = 1 + Math.sin(t * 4);
    };
    return g;
  }

  /* ---- Community models ---- */
  const SHIRTS = ['#f2b93b', '#2f7dbb', '#ffffff', '#f28a1e', '#6fb7d6', '#1c3d70'], SKIN = ['#8d5a3b', '#a56b46', '#7a4b31'];
  function person(i, h) {
    const g = new T.Group(); h = h || 0.55;
    add(g, new T.CapsuleGeometry(h * 0.2, h * 0.36, 6, 16), mat(SHIRTS[i % 6], { roughness: 0.7 }), 0, h * 0.42, 0);
    add(g, ball(h * 0.17), mat(SKIN[i % 3], { roughness: 0.7 }), 0, h * 0.94, 0);
    const hair = add(g, new T.SphereGeometry(h * 0.18, 18, 10, 0, PI * 2, 0, PI * 0.5), mat('#1b1614', { roughness: 0.9 }), 0, h * 0.96, -h * 0.015); hair.rotation.x = -0.25;
    return g;
  }
  const put = (parent, o, x, z, ry, y) => { o.position.set(x, y || 0, z); o.rotation.y = ry || 0; parent.add(o); return o; };
  const table = (parent, w, d, h, x, z) => { add(parent, box(w, 0.05, d, 0.015), mat(C.wood, { roughness: 0.7 }), x, h, z); for (const a of [-1, 1]) for (const b of [-1, 1]) add(parent, box(0.045, h, 0.045, 0), mat('#8a5f39'), x + a * (w / 2 - 0.05), h / 2, z + b * (d / 2 - 0.05)); };
  function books(parent, n, x, y, z, stack) {
    const cols = ['#f28a1e', '#2f7dbb', '#e3b25a', '#1c3d70', '#ffffff', '#7fa9ee'];
    for (let i = 0; i < n; i++) stack ? add(parent, box(0.26, 0.05, 0.19, 0.008), mat(cols[(i + n) % 6]), x, y + i * 0.052 + 0.025, z, 0, (i * 1.7 % 1 - 0.5) * 0.5)
      : add(parent, box(0.045, 0.17 + (i * 7 % 4) * 0.015, 0.14, 0.006), mat(cols[i * 5 % 6]), x + i * 0.052, y + 0.09, z);
  }
  function tree(s, nest) {
    const g = new T.Group();
    add(g, cyl(0.05, 0.6, 10, 0.075), mat('#7a5233', { roughness: 0.9 }), 0, 0.3, 0);
    for (const [x, y, z, r] of [[0, 0.82, 0, 0.34], [0.2, 0.68, 0.08, 0.23], [-0.2, 0.7, -0.04, 0.24], [0.02, 1.08, -0.03, 0.22]]) add(g, new T.IcosahedronGeometry(r, 2), mat(r > 0.3 ? '#3f9a4f' : '#58b060', { roughness: 0.85, flatShading: true }), x, y, z);
    if (nest) { add(g, box(0.2, 0.22, 0.16, 0.01), mat('#d9a05f'), 0.13, 0.48, 0.17); add(g, cyl(0.035, 0.02), plastic(), 0.13, 0.5, 0.252, PI / 2); add(g, new T.ConeGeometry(0.17, 0.1, 4), mat(C.blue), 0.13, 0.64, 0.17, 0, PI / 4); }
    g.scale.setScalar(s || 1); return g;
  }
  const board = (parent, w, h, x, y, z, draw) => { add(parent, box(w + 0.08, h + 0.08, 0.05, 0.01), mat('#8a5f39'), x, y, z); const d = decal(w, h, draw); d.position.set(x, y, z + 0.028); parent.add(d); for (const s of [-1, 1]) add(parent, box(0.05, y, 0.05, 0), mat('#8a5f39'), x + s * w * 0.42, y / 2, z - 0.03); };
  const chalk = lines => (c, W, H) => { c.fillStyle = '#1b2f4d'; c.fillRect(0, 0, W, H); c.fillStyle = '#f2f7f2'; c.textAlign = 'center'; let z = H * (0.6 / lines.length + 0.06); const f = () => { c.font = '600 ' + z + 'px Saira, sans-serif'; }; f(); z *= Math.min(1, W * 0.88 / Math.max(...lines.map(l => c.measureText(l).width))); f(); lines.forEach((l, i) => c.fillText(l, W / 2, H * (i + 0.78) / (lines.length + 0.2))); };

  const community = [
    g => { // STEM and robotics mentoring
      table(g, 1.3, 0.6, 0.42, 0, 0); const r = robot(); r.scale.setScalar(0.32); put(g, r, -0.1, 0.02, 0.9, 0.45);
      put(g, person(5, 0.82), 0.05, -0.6); [[-0.62, 0.55, 2.6], [0, 0.66, 3.1], [0.62, 0.55, 3.7]].forEach(([x, z, a], i) => put(g, person(i, 0.58), x, z, a));
      return t => { r.rotation.y = 0.9 + Math.sin(t) * 0.35; r.userData.spin.forEach(w => { w.rotation.x = t * 5; }); };
    },
    g => { // Math olympiad
      board(g, 1.35, 0.72, 0, 0.78, -0.45, chalk(['a² + b² = c²', '∑ n = n(n+1)/2']));
      const solids = [add(g, new T.TetrahedronGeometry(0.24), mat('#f2b93b'), -0.7, 0.75, 0.25), add(g, new T.IcosahedronGeometry(0.22), mat('#2f7dbb', { flatShading: true }), 0.72, 0.8, 0.2), add(g, new T.OctahedronGeometry(0.21), mat('#ffffff', { flatShading: true }), 0, 1.55, -0.3)];
      put(g, person(2, 0.6), -0.32, 0.45, PI); put(g, person(1, 0.6), 0.3, 0.5, PI);
      return t => solids.forEach((s, i) => { s.rotation.set(t * 0.6, t * 0.8 + i, 0); });
    },
    g => { // Physics olympiad: pendulum cradle and an atom
      for (const z of [-0.2, 0.2]) { add(g, box(1.15, 0.04, 0.04, 0), steel(), 0, 0.92, z); for (const x of [-0.56, 0.56]) add(g, box(0.04, 0.92, 0.04, 0), steel(), x, 0.46, z); }
      add(g, box(1.3, 0.07, 0.6, 0.02), mat(C.wood), 0, 0.035, 0);
      const pend = [-2, -1, 0, 1, 2].map(i => { const p = group(g, i * 0.17, 0.92, 0); add(p, ball(0.084, 24), steel(), 0, -0.6, 0); for (const s of [-1, 1]) tube(p, [[0, -0.55, 0], [0, -0.28, s * 0.1], [0, 0, s * 0.2]], 0.006, mat(C.white)); return p; });
      const atom = group(g, 0, 1.5, 0), rings = [0, 1, 2].map(i => { const o = group(atom); o.rotation.set(PI / 2.6, 0, i * PI / 3); add(o, new T.TorusGeometry(0.36, 0.01, 6, 48), mat(C.white)); add(o, ball(0.045, 12), mat('#f2b93b'), 0.36, 0, 0); return o; });
      add(atom, ball(0.1), mat('#2f7dbb')); put(g, person(3, 0.6), 0.85, 0.35, -2.2);
      return t => { const s = Math.sin(t * 3.4) * 0.65; pend[0].rotation.z = Math.min(0, s); pend[4].rotation.z = Math.max(0, s); rings.forEach((r, i) => { r.children[1].position.set(Math.cos(t * 2 + i * 2) * 0.36, Math.sin(t * 2 + i * 2) * 0.36, 0); }); };
    },
    g => { // Book fair stall
      table(g, 1.4, 0.55, 0.45, 0, 0.1);
      for (const x of [-0.72, 0.72]) for (const z of [-0.35, 0.42]) add(g, box(0.05, 1.25, 0.05, 0), mat('#8a5f39'), x, 0.62, z);
      for (let i = 0; i < 8; i++) add(g, box(0.2, 0.03, 0.98, 0), mat(i % 2 ? C.white : '#2f7dbb'), -0.7 + i * 0.2, 1.3, 0.05, 0.2);
      add(g, box(1.4, 0.05, 0.2, 0), mat(C.wood), 0, 0.85, -0.32); books(g, 24, -0.6, 0.87, -0.32);
      books(g, 5, -0.48, 0.475, 0.1, true); books(g, 3, -0.1, 0.475, 0.16, true); books(g, 6, 0.26, 0.475, 0.08, true); books(g, 2, 0.55, 0.475, 0.16, true);
      put(g, person(3, 0.8), 0.1, -0.12); put(g, person(4, 0.68), -0.45, 0.75, PI); put(g, person(0, 0.5), 0.3, 0.78, PI);
    },
    g => { // Teaching children
      add(g, cyl(0.98, 0.03, 40), mat('#f2b93b', { roughness: 0.9 }), 0, 0.015, 0.1);
      board(g, 0.95, 0.56, 0, 0.72, -0.55, chalk(['A B C', '1 2 3'])); put(g, person(5, 0.82), 0.72, -0.4, -0.5);
      for (let i = 0; i < 5; i++) { const a = PI * (0.1 + i * 0.2); put(g, person(i, 0.42), Math.cos(a) * 0.68, Math.sin(a) * 0.62 + 0.1, -a - PI / 2); }
      const lap = group(g, 0, 0.03, 0.12); add(lap, box(0.36, 0.02, 0.24, 0.006), mat(C.steel), 0, 0.01, 0); add(lap, box(0.36, 0.24, 0.02, 0.006), mat('#6fb7d6', { emissive: '#6fb7d6', emissiveIntensity: 0.4 }), 0, 0.13, -0.13, -0.25);
    },
    g => { // Trees, nests, relief boxes
      put(g, tree(1.15, true), -0.55, -0.25, 0.3); put(g, tree(0.9), 0.55, -0.4); put(g, tree(0.42), 0.12, 0.4);
      for (const [x, y, z] of [[0.62, 0.11, 0.35], [0.88, 0.11, 0.28], [0.73, 0.33, 0.32]]) { add(g, box(0.23, 0.21, 0.23, 0.01), mat('#d9a05f'), x, y, z); add(g, box(0.05, 0.215, 0.235, 0), mat(C.blue), x, y, z); }
      put(g, person(1, 0.7), -0.22, 0.55, 1.5); const can = add(g, cyl(0.06, 0.12), mat('#2f7dbb'), -0.03, 0.4, 0.55);
      return t => { can.rotation.z = -0.5 + Math.sin(t * 2) * 0.2; };
    },
    g => { // Community library
      add(g, box(1.7, 0.1, 1.05, 0.01), mat('#d9dedb'), 0, 0.05, 0); add(g, box(1.4, 0.85, 0.7, 0.01), mat('#f3e3c3'), 0, 0.52, -0.1);
      for (const x of [-0.62, -0.22, 0.22, 0.62]) add(g, cyl(0.05, 0.8, 16), mat(C.white), x, 0.5, 0.38);
      add(g, box(1.6, 0.08, 1, 0.01), mat(C.white), 0, 0.96, 0);
      const s = new T.Shape(); s.moveTo(-0.8, 0); s.lineTo(0.8, 0); s.lineTo(0, 0.42); add(g, new T.ExtrudeGeometry(s, { depth: 0.95, bevelEnabled: false }), mat('#2f5fae'), 0, 1, -0.47);
      const n = text('LIBRARY', 0.72, 0.17, '#ffffff'); n.position.set(0, 1.14, 0.49); g.add(n);
      add(g, box(0.26, 0.5, 0.03, 0), mat('#6d4526'), 0, 0.35, 0.26); for (const x of [-0.42, 0.42]) add(g, box(0.24, 0.3, 0.03, 0), mat('#6fb7d6', { roughness: 0.15 }), x, 0.52, 0.26);
      put(g, person(4, 0.55), -0.4, 0.75, 0.3); put(g, person(2, 0.5), 0.45, 0.78, -0.3); books(g, 5, 0.72, 0, 0.72, true);
    },
    g => { // Science fair
      const rocket = group(g, 0, 0.12, -0.15);
      add(rocket, cyl(0.17, 0.72, 28), mat(C.white), 0, 0.52, 0); add(rocket, new T.ConeGeometry(0.17, 0.34, 28), mat(C.blue), 0, 1.05, 0); add(rocket, cyl(0.075, 0.03), mat('#2f7dbb', { roughness: 0.1 }), 0, 0.68, 0.16, PI / 2);
      for (let i = 0; i < 3; i++) { const f = group(rocket, 0, 0.24, 0); f.rotation.y = i * PI * 2 / 3; add(f, box(0.03, 0.3, 0.2, 0.01), mat(C.blue), 0, 0, 0.24); }
      add(g, cyl(0.4, 0.1), mat(C.grey), 0, 0.05, -0.15);
      for (let i = 0; i < 11; i++) { const u = i / 10; const f = add(g, new T.ConeGeometry(0.07, 0.15, 3), mat(SHIRTS[i % 5]), -1 + u * 2, 1.35 - Math.sin(u * PI) * 0.28, 0.12, PI, 0, 0); f.scale.z = 0.2; }
      for (const x of [-1, 1]) add(g, cyl(0.025, 1.42, 10), mat(C.white), x, 0.71, 0.12);
      table(g, 0.55, 0.35, 0.36, -0.68, 0.32); add(g, new T.ConeGeometry(0.1, 0.2, 20), mat('#6fb7d6', { roughness: 0.1 }), -0.68, 0.49, 0.32); add(g, cyl(0.05, 0.16), mat(C.blue, { roughness: 0.1 }), -0.5, 0.46, 0.32);
      put(g, person(0, 0.6), 0.4, 0.55, 3.5); put(g, person(1, 0.6), 0.75, 0.4, 3.9); put(g, person(3, 0.6), -0.2, 0.7, 2.9);
      return t => { rocket.position.y = 0.12 + Math.max(0, Math.sin(t * 1.4)) * 0.16; };
    }
  ];

  function flag() {
    const g = new T.Group(); add(g, cyl(0.035, 3.1, 14), steel(), 0, 1.55, 0); add(g, ball(0.07), gold(), 0, 3.12, 0); add(g, cyl(0.3, 0.12, 32), mat(C.white), 0, 0.06, 0);
    const w = 1.6, h = 0.96, cloth = decal(w, h, (c, W, H) => { c.fillStyle = '#006a4e'; c.fillRect(0, 0, W, H); c.fillStyle = '#f42a41'; c.beginPath(); c.arc(W * 0.45, H / 2, W * 0.2, 0, PI * 2); c.fill(); }, { side: T.DoubleSide, transparent: false });
    cloth.geometry = new T.PlaneGeometry(w, h, 24, 8); cloth.position.set(w / 2 + 0.03, 2.52, 0); cloth.castShadow = true; g.add(cloth);
    const p = cloth.geometry.attributes.position;
    g.userData.tick = t => {
      for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w + 0.5; p.setZ(i, Math.sin(u * 7 - t * 4) * 0.12 * u + Math.sin(u * 3 + p.getY(i) * 2 - t * 2.3) * 0.06 * u); }
      p.needsUpdate = true; cloth.geometry.computeVertexNormals();
    };
    return g;
  }

  // Flat ribbon along a polyline, with mitred corners.
  function ribbon(pts, width, y, closed, offset) {
    const pos = [], idx = [], n = pts.length, o = offset || 0;
    for (let i = 0; i < n; i++) {
      const a = pts[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = pts[i], c = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      let d1 = [b[0] - a[0], b[1] - a[1]], d2 = [c[0] - b[0], c[1] - b[1]];
      if (!d1[0] && !d1[1]) d1 = d2; if (!d2[0] && !d2[1]) d2 = d1;
      const l1 = Math.hypot(...d1), l2 = Math.hypot(...d2), n1 = [d1[1] / l1, -d1[0] / l1], n2 = [d2[1] / l2, -d2[0] / l2];
      let m = [n1[0] + n2[0], n1[1] + n2[1]]; const lm = Math.hypot(...m) || 1; m = [m[0] / lm, m[1] / lm];
      const k = 1 / Math.max(0.4, m[0] * n1[0] + m[1] * n1[1]);
      for (const s of [o + width / 2, o - width / 2]) pos.push(b[0] + m[0] * s * k, y, b[1] + m[1] * s * k);
      if (i < n - 1 || closed) { const p = i * 2, q = ((i + 1) % n) * 2; idx.push(p, q, p + 1, p + 1, q, q + 1); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; g.setIndex(idx); g.computeVertexNormals(); }
    return g;
  }

  window.Models = { C, mat, gold, steel, plastic, glow, add, box, cyl, ball, group, text, flat, chip, robot, ribbon, person, tree, flag, community,
    projects: [lineFollower, selfDriving, solar, glove, pest, recycler] };
})();
