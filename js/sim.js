/* Line follower simulation: no graphics here, just the track, the eight
   infrared sensors and the PD controller that steers the robot. */
(function (root) {
  const TRACK = [
    [-9, -5], [-4, -7.5], [1, -5.5], [5, -7.5], [10, -5.5], [10.5, -0.5], [6, 1],
    [1.5, -1], [-1.5, 1.5], [2, 4.5], [7.5, 5], [8, 9], [2, 9.5], [-4, 7], [-8.5, 8],
    [-11, 4], [-7, 1], [-11, -1.5]
  ];
  const LINE_HALF = 0.15, SENSOR_AHEAD = 1.12, SENSORS = 8, PITCH = 0.15;

  // Closed Catmull-Rom spline through the points above.
  function samplePath(pts, per) {
    const out = [], n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n], d = pts[(i + 2) % n];
      for (let k = 0; k < per; k++) {
        const t = k / per, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t +
          (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)));
      }
    }
    return out;
  }

  function create() {
    const path = samplePath(TRACK, 48), N = path.length;
    const s = {
      path, x: 0, z: 0, heading: 0, omega: 0, v: 0, error: 0, lastError: 0, lost: 0,
      sensors: new Array(SENSORS).fill(0), kp: 9, kd: 0.6, speed: 3.2, near: 0
    };

    s.reset = function (at) {
      const i = at === undefined ? s.near : at, p = path[i % N], q = path[(i + 4) % N];
      s.x = p[0]; s.z = p[1]; s.near = i % N;
      s.heading = Math.atan2(q[0] - p[0], q[1] - p[1]);
      s.omega = s.error = s.lastError = s.lost = 0; s.v = 0;
      read();
    };

    function distToLine(x, z) {
      let best = 1e9, at = s.near;
      for (let k = -40; k <= 40; k++) {
        const i = (s.near + k + N) % N, p = path[i], q = path[(i + 1) % N];
        const dx = q[0] - p[0], dz = q[1] - p[1];
        const t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz)));
        const d = Math.hypot(x - p[0] - dx * t, z - p[1] - dz * t);
        if (d < best) { best = d; at = i; }
      }
      return [best, at];
    }

    function read() {
      const sin = Math.sin(s.heading), cos = Math.cos(s.heading);
      const fx = s.x + sin * SENSOR_AHEAD, fz = s.z + cos * SENSOR_AHEAD;
      s.near = distToLine(fx, fz)[1];
      let sum = 0, weighted = 0;
      for (let i = 0; i < SENSORS; i++) {
        const off = (i - (SENSORS - 1) / 2) * PITCH;            // positive = robot's left
        const d = distToLine(fx + cos * off, fz - sin * off)[0];
        const value = Math.max(0, Math.min(1, 1 - (d - LINE_HALF * 0.55) / (LINE_HALF * 0.9)));
        s.sensors[i] = value; sum += value; weighted += value * off;
      }
      if (sum > 0.05) { s.error = weighted / sum; return true; }
      s.error = s.lastError < 0 ? -0.6 : 0.6;                    // line lost: turn to where it was last seen
      return false;
    }

    s.step = function (dt) {
      const h = 1 / 120;
      for (let left = Math.min(dt, 0.1); left > 1e-6; left -= h) {
        const d = Math.min(h, left), seen = read();
        s.lost = seen ? 0 : s.lost + d;
        if (s.lost > 2.5) { s.reset(); return; }
        const slope = (s.error - s.lastError) / d;
        const want = Math.max(-9, Math.min(9, s.kp * s.error + s.kd * slope));
        s.lastError = s.error;
        s.omega += (want - s.omega) * Math.min(1, d / 0.07);     // motors take time to respond
        const target = seen ? s.speed / (1 + Math.abs(s.error) * 0.8) : s.speed * 0.25;
        s.v += (target - s.v) * Math.min(1, d / 0.15);
        s.heading += s.omega * d;
        s.x += Math.sin(s.heading) * s.v * d;
        s.z += Math.cos(s.heading) * s.v * d;
      }
    };
    s.reset(0);
    return s;
  }

  root.LineFollower = { create, LINE_HALF };
  if (typeof module !== 'undefined') module.exports = root.LineFollower;
})(typeof window !== 'undefined' ? window : globalThis);
