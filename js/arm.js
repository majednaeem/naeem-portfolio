/* Hero: a robot arm that builds circuit boards on a conveyor belt.
   The first half decides where the arm goes, the second half draws it. */
(function () {
  const T = THREE, M = Models, PI = Math.PI, { C, mat, add, box, cyl, ball, group } = M;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = v => { v = clamp(v, 0, 1); return v * v * v * (v * (v * 6 - 15) + 10); };

  // Sizes. "Tip" is the point between the ends of the gripper's fingers.
  const SHOULDER = 1.1, UPPER = 1.6, FORE = 1.5, TOOL = 0.78, TRAY = 0.46, BOARD = 0.5, BELT_Z = 2, HOVER = 1.3;
  // Every part: name, size, place on the tray, place on the board (from its centre)
  const PARTS = [
    { name: 'the ESP32', w: 0.5, h: 0.17, tray: [1.95, -0.3], spot: [0, 0] },
    { name: 'the motor driver', w: 0.36, h: 0.16, tray: [2.62, -0.35], spot: [-0.7, -0.28] },
    { name: 'the capacitor', w: 0.3, h: 0.42, tray: [2.65, 0.17], spot: [0.7, -0.3] },
    { name: 'the connector', w: 0.5, h: 0.26, tray: [1.95, 0.45], spot: [-0.68, 0.38] },
    { name: 'the light', w: 0.26, h: 0.26, tray: [2.62, 0.6], spot: [0.7, 0.35] }
  ];
  const LIMITS = { turn: [-75, 110], reach: [1.3, 2.8], height: [0.65, 2.2] };
  const polar = (x, y, z) => ({ a: Math.atan2(x, z), r: Math.hypot(x, z), y });

  function create() {
    const s = { tip: polar(1.2, 1.7, 1.3), goal: null, grip: 0.3, manual: false, set: 0, part: 0, step: 0, placed: 0, held: false, belt: 0, fresh: 1, lit: 0, phase: 'build', wait: 0 };
    let from = null, time = 0, span = 1;
    const grab = p => p.h - Math.min(0.13, p.h * 0.7);          // height of the fingers above the part's underside
    function target() {
      const p = PARTS[s.part], put = s.step > 3, x = put ? p.spot[0] : p.tray[0], z = put ? BELT_Z + p.spot[1] : p.tray[1], low = (put ? BOARD : TRAY) + grab(p);
      return polar(x, [1, 2, 5, 6].includes(s.step) ? low : HOVER, z);   // over, down, close, up, over, down, open, up
    }
    function begin(goal) { from = { ...s.tip }; s.goal = goal; time = 0; span = Math.max(0.3, Math.hypot((goal.a - from.a) * 1.5, goal.r - from.r, goal.y - from.y) / 2.1); }
    s.resume = () => { s.manual = false; if (s.held) s.step = 4; else if (s.step < 4) s.step = 0; from = null; };
    s.take = v => { s.manual = true; s.goal = { a: v.turn * PI / 180, r: v.reach, y: v.height }; };
    s.advance = dt => {
      const p = PARTS[s.part], ease = 1 - Math.exp(-dt * 14); s.fresh = Math.min(1, s.fresh + dt * 1.6);
      if (s.phase === 'done') { s.lit = Math.min(1, s.lit + dt * 2.5); s.wait -= dt; if (s.wait <= 0) s.phase = 'move'; }
      if (s.phase === 'move') {
        s.belt += dt / 2.4;
        if (s.belt >= 1) { s.belt = 0; s.set = 1 - s.set; s.part = s.placed = s.step = s.lit = 0; s.fresh = 0; s.phase = 'build'; from = null; }
      }
      if (s.manual) { const k = dt ? 1 - Math.exp(-dt * 7) : 1; for (const i of ['a', 'r', 'y']) s.tip[i] += (s.goal[i] - s.tip[i]) * k; return; }
      if (s.phase !== 'build') {
        if (!from) begin(polar(0.9, 1.75, 1.35));
        time += dt; const k = smooth(time / span); for (const i of ['a', 'r', 'y']) s.tip[i] = from[i] + (s.goal[i] - from[i]) * k; s.grip += (0.24 - s.grip) * ease; return;
      }
      if (!from) begin(target());
      time += dt; const k = smooth(time / span); for (const i of ['a', 'r', 'y']) s.tip[i] = from[i] + (s.goal[i] - from[i]) * k;
      const shut = s.held ? p.w / 2 : p.w / 2 + 0.09; s.grip += (shut - s.grip) * ease;
      if (time < span) return;
      if (s.step === 2) s.held = true;
      if (s.step === 6) { s.held = false; s.placed++; }
      from = null;
      if (++s.step > 7) { s.step = 0; if (++s.part >= PARTS.length) { s.part = PARTS.length - 1; s.phase = 'done'; s.wait = 1.1; } }
    };
    s.word = () => s.manual ? 'You are in control' : s.phase !== 'build' ? 'Board finished' : (s.step < 4 ? 'Picking up ' : 'Placing ') + PARTS[s.part].name;
    for (let i = 0; i < 270; i++) s.advance(1 / 30);              // the page opens with the work under way
    return s;
  }

  /* ---- Models ---- */
  const white = () => mat('#f4f6f8', { roughness: 0.32 }), blue = () => mat(C.blue, { roughness: 0.32 }), dark = () => mat('#1b2430', { roughness: 0.45 });

  // A bar with round ends, going up from one joint to the next
  function link(parent, length, r0, r1, thick, x, material) {
    const s = new T.Shape(), k = Math.asin((r0 - r1) / length);
    s.absarc(0, 0, r0, PI - k, 2 * PI + k, false); s.absarc(0, length, r1, k, PI - k, false); s.closePath();
    const g = new T.ExtrudeGeometry(s, { depth: thick - 0.05, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 3, curveSegments: 28 });
    g.translate(0, 0, -(thick - 0.05) / 2); g.rotateY(PI / 2); return add(parent, g, material, x, 0, 0);
  }
  const axle = (g, r, w, m, y) => add(g, cyl(r, w, 40), m, 0, y || 0, 0, 0, 0, PI / 2);

  function armModel(scene) {
    const g = group(scene), turret = group(g, 0, 0.42, 0);
    add(g, cyl(0.86, 0.1, 64), dark(), 0, 0.05, 0); add(g, cyl(0.56, 0.32, 64, 0.7), white(), 0, 0.26, 0);
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; add(g, cyl(0.045, 0.04, 6), M.steel(), Math.sin(a) * 0.78, 0.115, Math.cos(a) * 0.78); }
    const ring = M.glow('#3f82ff', 1.3); add(g, new T.TorusGeometry(0.565, 0.022, 10, 72), ring, 0, 0.415, 0, PI / 2).castShadow = false;
    add(turret, cyl(0.52, 0.16, 64), blue(), 0, 0.09, 0); for (const x of [-0.36, 0.36]) link(turret, SHOULDER - 0.42, 0.3, 0.3, 0.14, x, blue());
    const shoulder = group(turret, 0, SHOULDER - 0.42, 0); axle(shoulder, 0.2, 0.96, dark()); axle(shoulder, 0.12, 1, M.steel());
    for (const x of [-0.2, 0.2]) link(shoulder, UPPER, 0.29, 0.22, 0.12, x, white()); add(shoulder, box(0.3, 0.62, 0.2, 0.05), dark(), 0, UPPER * 0.48, 0);
    for (const s of [-1, 1]) { const t = M.text('NAEEM', 0.86, 0.24, C.blue); t.position.set(s * 0.263, UPPER * 0.5, 0); t.rotation.set(0, s * PI / 2, s * PI / 2, 'YXZ'); shoulder.add(t); }
    const elbow = group(shoulder, 0, UPPER, 0); axle(elbow, 0.15, 0.62, dark()); axle(elbow, 0.09, 0.66, mat(C.orange));
    link(elbow, FORE, 0.23, 0.15, 0.24, 0, blue()); add(elbow, box(0.25, 0.3, 0.3, 0.05), dark(), 0, 0.02, -0.2);
    const hose = new T.CatmullRomCurve3([[0, 0.02, -0.33], [0, 0.45, -0.42], [0, 1, -0.32], [0, FORE - 0.05, -0.14]].map(p => new T.Vector3(...p))); add(elbow, new T.TubeGeometry(hose, 40, 0.035, 10), dark());
    const wrist = group(elbow, 0, FORE, 0); axle(wrist, 0.12, 0.36, dark()); axle(wrist, 0.075, 0.4, mat(C.orange));
    const tool = group(wrist); add(tool, cyl(0.11, 0.2), white(), 0, 0.17, 0); add(tool, cyl(0.15, 0.05, 40), M.steel(), 0, 0.29, 0); add(tool, box(0.62, 0.16, 0.26, 0.04), dark(), 0, 0.39, 0);
    const eye = M.glow('#ffb14a', 1.6); for (const z of [-0.135, 0.135]) add(tool, cyl(0.035, 0.02, 20), eye, 0, 0.39, z, PI / 2).castShadow = false;
    const fingers = [-1, 1].map(s => { const f = group(tool, 0, 0.47, 0); add(f, box(0.09, 0.09, 0.2, 0.02), M.steel(), s * 0.045, 0.03, 0); add(f, box(0.06, 0.27, 0.16, 0.02), mat(C.orange), s * 0.03, TOOL - 0.47 - 0.135, 0); return [f, s]; });
    return (tip, grip) => {
      const y = tip.y + TOOL - SHOULDER, r = Math.min(tip.r, Math.sqrt(Math.max(0.5, 3.04 * 3.04 - y * y))), d = Math.hypot(r, y), lean = Math.atan2(r, y);
      const one = lean - Math.acos(clamp((UPPER * UPPER + d * d - FORE * FORE) / (2 * UPPER * d), -1, 1)), two = lean + Math.acos(clamp((FORE * FORE + d * d - UPPER * UPPER) / (2 * FORE * d), -1, 1));
      turret.rotation.y = tip.a; shoulder.rotation.x = one; elbow.rotation.x = two - one; wrist.rotation.x = PI - two; tool.rotation.y = tip.a;   // the gripper always points down and keeps its heading
      fingers.forEach(([f, s]) => { f.position.x = s * grip; });
      return r;
    };
  }

  function partModel(i) {
    const g = new T.Group(), p = PARTS[i];
    if (i === 0) { add(g, box(0.5, 0.06, 0.7, 0.012), mat('#121a22'), 0, 0.03, 0); add(g, box(0.4, 0.11, 0.44, 0.02), M.steel(), 0, 0.115, 0.08); const t = M.flat(M.text('ESP32', 0.36, 0.15, '#3a4145')); t.position.set(0, 0.174, 0.08); g.add(t); for (let k = 0; k < 5; k++) add(g, box(0.05, 0.012, 0.13, 0), M.gold(), -0.16 + k * 0.08, 0.064, -0.25); }
    if (i === 1) g.add(M.chip(0.3, 0.46, 0.13, 6, 'L298N'));
    if (i === 2) { add(g, cyl(0.15, p.h - 0.02, 40), mat('#1c3f5e', { roughness: 0.3 }), 0, p.h / 2, 0); add(g, cyl(0.14, 0.015, 40), M.steel(), 0, p.h - 0.008, 0); add(g, box(0.07, 0.34, 0.015, 0), mat('#cfd8dc'), 0, p.h / 2, 0.146); }
    if (i === 3) { add(g, box(0.5, p.h, 0.26, 0.02), mat('#3fae5a'), 0, p.h / 2, 0); for (const x of [-0.16, 0, 0.16]) { add(g, cyl(0.052, 0.02, 20), M.steel(), x, p.h, 0); add(g, box(0.09, 0.1, 0.02, 0), mat('#1f5c30'), x, 0.09, 0.126); } }
    if (i === 4) { const m = g.userData.glow = M.glow('#ff8a2a', 0.15); add(g, cyl(0.13, 0.12, 32), m, 0, 0.07, 0); add(g, ball(0.13, 32), m, 0, 0.13, 0); }
    return g;
  }

  function boardModel(scene) {
    const g = group(scene), top = 0.032; add(g, box(2.2, 0.06, 1.4, 0.025), mat('#1c3d70', { roughness: 0.35 }));
    const copper = g.userData.copper = new T.MeshStandardMaterial({ color: '#e0a94e', metalness: 0.6, roughness: 0.3, emissive: '#ffb14a', emissiveIntensity: 0 });
    const flat = (geo, m) => { const o = add(g, geo, m); o.castShadow = false; return o; };
    for (const pts of [[[-0.25, -0.2], [-0.42, -0.2], [-0.5, -0.28], [-0.7, -0.28]], [[0.25, -0.2], [0.42, -0.2], [0.52, -0.3], [0.7, -0.3]], [[-0.25, 0.18], [-0.38, 0.18], [-0.58, 0.38], [-0.68, 0.38]], [[0.25, 0.2], [0.45, 0.2], [0.6, 0.35], [0.7, 0.35]], [[0, 0.3], [0, 0.55], [0.12, 0.62], [0.95, 0.62]], [[0, -0.3], [0, -0.52], [-0.1, -0.62], [-0.95, -0.62]], [[0.7, 0.35], [0.95, 0.1], [0.95, -0.2], [0.85, -0.3], [0.7, -0.3]], [[-0.7, -0.28], [-0.97, -0.1], [-0.97, 0.3], [-0.89, 0.38], [-0.68, 0.38]]])
      for (const off of [-0.035, 0.035]) flat(M.ribbon(pts, 0.03, top, false, off), copper);
    const line = mat('#dfe8f5', { roughness: 0.6 });
    PARTS.forEach((p, i) => { const w = p.w + 0.08, d = [0.78, 0.54, 0.38, 0.34, 0.34][i]; for (const s of [-1, 1]) { flat(box(w, 0.004, 0.014, 0), line).position.set(p.spot[0], top, p.spot[1] + s * d / 2); flat(box(0.014, 0.004, d, 0), line).position.set(p.spot[0] + s * w / 2, top, p.spot[1]); } });
    for (const x of [-1.01, 1.01]) for (const z of [-0.61, 0.61]) flat(new T.TorusGeometry(0.045, 0.016, 8, 24), M.gold()).position.set(x, top, z), g.children[g.children.length - 1].rotation.x = PI / 2;
    return g;
  }

  Stages.hero = function (stage, arm, onChange) {
    const { scene } = stage, bg = new T.Color('#f3ead6'); scene.background = bg; scene.fog = new T.Fog(bg, 13, 30);
    const ground = new T.Mesh(new T.PlaneGeometry(120, 120), mat('#f1e7d2', { roughness: 0.75 })); ground.rotation.x = -PI / 2; ground.receiveShadow = true; scene.add(ground);

    // Pale copper lines on the floor
    let seed = 77; const rand = () => { seed = seed * 16807 % 2147483647; return (seed - 1) / 2147483646; }, traces = [], ends = [];
    for (let b = 0; b < 34; b++) {
      let x = (rand() - 0.5) * 36, z = (rand() - 0.5) * 32, dir = Math.floor(rand() * 4) * 2; const pts = [[x, z]], n = 2 + Math.floor(rand() * 5);
      for (let k = 0; k < 4; k++) { const l = 1.5 + rand() * 4.5, a = dir * PI / 4; x += Math.cos(a) * l; z += Math.sin(a) * l; pts.push([x, z]); dir += rand() < 0.5 ? 1 : -1; }
      for (let i = 0; i < n; i++) { const g = M.ribbon(pts, 0.07, 0.008, false, i * 0.17), p = g.attributes.position, e = p.count - 1; traces.push(g); ends.push([(p.getX(0) + p.getX(1)) / 2, (p.getZ(0) + p.getZ(1)) / 2], [(p.getX(e) + p.getX(e - 1)) / 2, (p.getZ(e) + p.getZ(e - 1)) / 2]); }
    }
    const lines = new T.Mesh(T.mergeGeometries(traces), mat('#e0d2b2', { roughness: 0.6 })); lines.receiveShadow = true; scene.add(lines);
    const ring = new T.RingGeometry(0.035, 0.085, 18); ring.rotateX(-PI / 2); const o = new T.Object3D(), dots = new T.InstancedMesh(ring, M.gold(), ends.length); ends.forEach((v, i) => { o.position.set(v[0], 0.014, v[1]); o.updateMatrix(); dots.setMatrixAt(i, o.matrix); }); scene.add(dots);

    // Conveyor belt
    add(scene, box(40, 0.1, 1.66, 0.03), mat('#2a323d', { roughness: 0.85 }), 0, BOARD - 0.11, BELT_Z);
    for (const z of [-0.88, 0.88]) { add(scene, box(40, 0.2, 0.1, 0.03), white(), 0, BOARD - 0.12, BELT_Z + z); add(scene, box(40, 0.035, 0.012, 0), mat(C.orange), 0, BOARD - 0.12, BELT_Z + z + Math.sign(z) * 0.052); }
    for (let x = -18; x <= 18; x += 3) for (const z of [-0.8, 0.8]) add(scene, box(0.12, 0.34, 0.12, 0.02), dark(), x + 1.5, 0.17, BELT_Z + z);
    const GAP = 0.6, ribs = new T.InstancedMesh(box(0.05, 0.012, 1.6, 0), mat('#3c4754', { roughness: 0.8 }), 66); ribs.receiveShadow = true; ribs.frustumCulled = false; scene.add(ribs);

    // Tray
    add(scene, box(1.34, 0.08, 1.46, 0.04), white(), 2.28, TRAY - 0.045, 0.13); add(scene, box(0.9, TRAY - 0.08, 1, 0.04), dark(), 2.28, (TRAY - 0.08) / 2, 0.13);
    for (const p of PARTS) add(scene, box(p.w + 0.06, 0.006, 0.06, 0), mat('#c5d3ea'), p.tray[0], TRAY - 0.004, p.tray[1]).castShadow = false;

    const boards = [0, 1].map(() => boardModel(scene)), sets = [0, 1].map(() => PARTS.map((p, i) => { const g = partModel(i); scene.add(g); return g; })), pose = armModel(scene);
    const look = new T.Vector3(), TRAVEL = 9; let az = 0.42, px = 0, moved = 0, lastBelt = arm.belt;
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse') px = e.clientX / innerWidth - 0.5; }, { passive: true });
    stage.light(-4.5, 11, 7.5, 6.5); stage.sun.target.position.set(0.6, 0, 1);

    return (t, dt) => {
      arm.advance(dt); onChange(arm); const r = pose(arm.tip, arm.grip), k = smooth(arm.belt);
      moved += ((arm.belt >= lastBelt ? k - smooth(lastBelt) : 1 - smooth(lastBelt)) * TRAVEL); lastBelt = arm.belt;
      for (let i = 0; i < 66; i++) { o.position.set(19.5 - i * GAP - moved % GAP, BOARD - 0.056, BELT_Z); o.updateMatrix(); ribs.setMatrixAt(i, o.matrix); } ribs.instanceMatrix.needsUpdate = true;
      sets.forEach((set, n) => {
        const now = n === arm.set, x = now ? -k * TRAVEL : (1 - k) * TRAVEL; boards[n].position.set(x, BOARD - 0.02, BELT_Z);
        boards[n].userData.copper.emissiveIntensity = now ? arm.lit * (0.75 + 0.35 * Math.sin(t * 7)) : 0;
        set.forEach((g, i) => {
          const p = PARTS[i]; g.visible = now; if (!now) return;
          if (i < arm.placed) g.position.set(x + p.spot[0], BOARD + 0.012, BELT_Z + p.spot[1]);
          else if (i === arm.part && arm.held) g.position.set(Math.sin(arm.tip.a) * r, arm.tip.y - (p.h - Math.min(0.13, p.h * 0.7)), Math.cos(arm.tip.a) * r);
          else g.position.set(p.tray[0], TRAY, p.tray[1]);
          g.scale.setScalar(i < arm.placed ? 1 : Math.max(0.001, clamp(arm.fresh * 2 - i * 0.2, 0, 1)));
          if (g.userData.glow) g.userData.glow.emissiveIntensity = 0.15 + arm.lit * (1.8 + Math.sin(t * 7));
        });
      });
      az += (0.36 + Math.sin(t * 0.2) * 0.1 + px * 0.4 - az) * (1 - Math.exp(-dt * 2));
      const out = stage.progress; look.set(0.75, 1.2, 0.85); stage.aim(look, 2.3 + out * 1.4, az, 0.36 + out * 0.3, stage.wide ? [0.7, 0.45, 0.52, 0.72] : stage.tall ? [0.5, 0.605, 0.96, 0.33] : [0.5, 0.67, 0.96, 0.28]);
      const far = stage.camera.position.distanceTo(look); scene.fog.near = far + 3; scene.fog.far = far + 20;   // phones view from further away, so the haze moves with the camera
    };
  };
  window.RobotArm = { create, LIMITS };
})();
