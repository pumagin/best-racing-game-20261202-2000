// The Comet Circuit: centreline, curbs, pads, oil and decorations.
// The track is a closed Catmull-Rom loop through the control points in
// config.js. Everything the car, the AI and the renderer need — the
// nearest point on the line, the lap checkpoints, the boost pads and the
// oil patches — is computed here once, from the samples.

import { TRACK, WORLD } from './config.js';
import { mulberry32 } from './random.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function sampleCentreline(points, count) {
  const n = points.length;
  const out = [];
  for (let i = 0; i < count; i++) {
    const u = (i / count) * n;
    const seg = Math.floor(u) % n;
    const t = u - Math.floor(u);
    const p0 = points[(seg - 1 + n) % n];
    const p1 = points[seg];
    const p2 = points[(seg + 1) % n];
    const p3 = points[(seg + 2) % n];
    out.push(catmullRom(p0, p1, p2, p3, t));
  }
  return out;
}

function cumulativeLengths(points) {
  const cum = [0];
  for (let i = 1; i <= points.length; i++) {
    const a = points[i - 1];
    const b = points[i % points.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  return cum;
}

export class Track {
  constructor(seed = 7) {
    this.points = sampleCentreline(TRACK.controlPoints, TRACK.samples);
    this.cum = cumulativeLengths(this.points);
    this.length = this.cum[this.points.length];
    // Start/finish sits on the top straight, at 4% of the loop.
    this.startIndex = Math.floor(this.points.length * 0.04);
    this.startPoint = this.points[this.startIndex];
    this.startAngle = Math.atan2(
      this.points[(this.startIndex + 1) % this.points.length][1] - this.points[this.startIndex][1],
      this.points[(this.startIndex + 1) % this.points.length][0] - this.points[this.startIndex][0],
    );
    // Lap checkpoints at a quarter, a half and three quarters of the lap.
    this.checkpoints = [0.25, 0.5, 0.75].map((f) => Math.floor(this.points.length * f));
    this.boostPads = TRACK.boostPads.map((f) => ({
      index: Math.floor(this.points.length * f),
      point: this.points[Math.floor(this.points.length * f)],
      angle: this.angleAt(Math.floor(this.points.length * f)),
    }));
    this.oilPatches = TRACK.oilPatches.map((f) => ({
      index: Math.floor(this.points.length * f),
      point: this.points[Math.floor(this.points.length * f)],
      angle: this.angleAt(Math.floor(this.points.length * f)),
    }));
    this.decorations = this.buildDecorations(seed);
  }

  angleAt(index) {
    const a = this.points[index];
    const b = this.points[(index + 1) % this.points.length];
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  }

  pointAt(index) {
    return this.points[((index % this.points.length) + this.points.length) % this.points.length];
  }

  // Curvature ahead of `index`, as a 0..1 tightness: 0 is a straight, 1 a
  // hairpin. The AI brakes for it; the renderer colours the curb by it.
  curvatureAt(index, ahead = 14) {
    const a = this.angleAt(index);
    const b = this.angleAt((index + ahead) % this.points.length);
    let d = b - a;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return Math.min(1, Math.abs(d) / 1.1);
  }

  // Nearest centreline sample to (x, y). The race is short and the loop
  // is small, so a linear scan is fast enough and always correct.
  nearest(x, y) {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < this.points.length; i++) {
      const dx = this.points[i][0] - x;
      const dy = this.points[i][1] - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return { index: best, distance: Math.sqrt(bestD), point: this.points[best] };
  }

  distanceAlong(index) {
    return this.cum[((index % this.points.length) + this.points.length) % this.points.length];
  }

  // Trees, tyre stacks and the grandstand, scattered off the asphalt by
  // seed so the same seed always draws the same circuit.
  buildDecorations(seed) {
    const random = mulberry32(seed);
    const trees = [];
    const stacks = [];
    let guard = 0;
    while (trees.length < 46 && guard < 600) {
      guard += 1;
      const x = 30 + random() * (WORLD.width - 60);
      const y = 30 + random() * (WORLD.height - 60);
      if (this.nearest(x, y).distance < TRACK.halfWidth + 34) continue;
      trees.push({ x, y, r: 9 + random() * 9, shade: random() });
    }
    guard = 0;
    while (stacks.length < 14 && guard < 400) {
      guard += 1;
      const idx = Math.floor(random() * this.points.length);
      const p = this.points[idx];
      const a = this.angleAt(idx) + Math.PI / 2;
      const side = random() < 0.5 ? -1 : 1;
      const off = TRACK.halfWidth + 12 + random() * 10;
      const x = p[0] + Math.cos(a) * off * side;
      const y = p[1] + Math.sin(a) * off * side;
      if (x < 24 || x > WORLD.width - 24 || y < 24 || y > WORLD.height - 24) continue;
      stacks.push({ x, y, r: 7 + random() * 4 });
    }
    // The grandstand watches from the infield, clear of the HUD strip.
    return { trees, stacks, grandstand: { x: 640, y: 300, w: 260, h: 34 } };
  }
}
