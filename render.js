// Everything the player sees on the canvas: the circuit, the cars, the
// skid marks and the particles. The static circuit (grass, asphalt,
// curbs, grandstand, trees) is painted once onto an offscreen layer;
// each frame only the moving things are drawn on top of it.

import { TRACK, WORLD, CAR } from './config.js';

const ASPHALT = '#3d4148';
const ASPHALT_EDGE = '#2b2e34';
const GRASS_A = '#4d8a3f';
const GRASS_B = '#47853a';

export class Renderer {
  constructor(canvas, track) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.track = track;
    this.layer = document.createElement('canvas');
    this.layer.width = WORLD.width;
    this.layer.height = WORLD.height;
    this.paintStaticLayer();
  }

  paintStaticLayer() {
    const ctx = this.layer.getContext('2d');
    const { width, height } = WORLD;
    // Grass, mown in alternating bands so the infield reads at a glance.
    ctx.fillStyle = GRASS_A;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = GRASS_B;
    for (let x = 0; x < width; x += 160) ctx.fillRect(x, 0, 80, height);
    // Asphalt: one thick stroke along the centreline, round joins.
    const pts = this.track.points;
    const trace = (lineWidth, style) => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i <= pts.length; i++) ctx.lineTo(pts[i % pts.length][0], pts[i % pts.length][1]);
      ctx.closePath();
      ctx.lineWidth = lineWidth;
      ctx.strokeStyle = style;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
    };
    trace(TRACK.halfWidth * 2 + 10, '#e8e4d8'); // outer curb base
    trace(TRACK.halfWidth * 2 + 4, '#c23b2e'); // red curb ring
    trace(TRACK.halfWidth * 2, ASPHALT);
    trace(TRACK.halfWidth * 2 - 4, ASPHALT_EDGE);
    // Centre dashes down the middle of the road.
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i <= pts.length; i++) ctx.lineTo(pts[i % pts.length][0], pts[i % pts.length][1]);
    ctx.closePath();
    ctx.setLineDash([26, 34]);
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.stroke();
    ctx.restore();
    // White edge lines.
    const edge = (side) => {
      ctx.beginPath();
      for (let i = 0; i <= pts.length; i++) {
        const p = pts[i % pts.length];
        const a = this.track.angleAt(i % pts.length) + Math.PI / 2 * side;
        const x = p[0] + Math.cos(a) * (TRACK.halfWidth - 5);
        const y = p[1] + Math.sin(a) * (TRACK.halfWidth - 5);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.stroke();
    };
    edge(1);
    edge(-1);
    this.paintStartLine(ctx);
    this.paintPadsAndOil(ctx);
    this.paintDecorations(ctx);
  }

  paintStartLine(ctx) {
    const p = this.track.startPoint;
    const a = this.track.startAngle;
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.rotate(a);
    const w = TRACK.halfWidth * 2;
    const sq = 9;
    for (let row = -2; row < 2; row++) {
      for (let col = 0; col < Math.ceil(w / sq); col++) {
        ctx.fillStyle = (row + col) % 2 === 0 ? '#111' : '#fff';
        ctx.fillRect(row * sq, -w / 2 + col * sq, sq, sq);
      }
    }
    ctx.restore();
  }

  paintPadsAndOil(ctx) {
    for (const pad of this.track.boostPads) {
      ctx.save();
      ctx.translate(pad.point[0], pad.point[1]);
      ctx.rotate(pad.angle);
      ctx.fillStyle = 'rgba(255,194,51,0.85)';
      ctx.fillRect(-26, -TRACK.halfWidth + 6, 52, TRACK.halfWidth * 2 - 12);
      ctx.fillStyle = '#7a5200';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 16 - 8, -18);
        ctx.lineTo(i * 16 + 8, 0);
        ctx.lineTo(i * 16 - 8, 18);
        ctx.lineTo(i * 16 - 2, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    for (const oil of this.track.oilPatches) {
      ctx.save();
      ctx.translate(oil.point[0], oil.point[1]);
      ctx.rotate(oil.angle);
      ctx.fillStyle = 'rgba(12,10,18,0.55)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 19, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(150,110,255,0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 19, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(120,90,200,0.45)';
      ctx.beginPath();
      ctx.ellipse(-5, -6, 8, 9, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  paintDecorations(ctx) {
    const { trees, stacks, grandstand } = this.track.decorations;
    for (const t of trees) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.ellipse(t.x + 4, t.y + 5, t.r, t.r * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = t.shade > 0.5 ? '#2f6b2a' : '#3a7d33';
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5da24e';
      ctx.beginPath();
      ctx.arc(t.x - t.r * 0.25, t.y - t.r * 0.25, t.r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of stacks) {
      ctx.fillStyle = '#1d1d22';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3a3a42';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Grandstand above the top straight, with a little crowd.
    const g = grandstand;
    ctx.fillStyle = '#5b6068';
    ctx.fillRect(g.x - g.w / 2, g.y - g.h / 2, g.w, g.h);
    ctx.fillStyle = '#7d838d';
    ctx.fillRect(g.x - g.w / 2, g.y - g.h / 2, g.w, 10);
    const crowd = ['#ffc233', '#2fd4c4', '#ff5a5a', '#b678ff', '#fff'];
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = crowd[i % crowd.length];
      ctx.fillRect(g.x - g.w / 2 + 10 + i * 9, g.y - 2, 6, 7);
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('COMET CIRCUIT', g.x, g.y + g.h / 2 + 16);
  }

  draw(state) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, WORLD.width, WORLD.height);
    ctx.drawImage(this.layer, 0, 0);
    this.drawSkids(ctx, state.skids);
    this.drawParticles(ctx, state.particles);
    // Cars behind first, so the leader overlaps the chasers.
    const sorted = [...state.cars].sort((a, b) => a.totalProgress - b.totalProgress);
    for (const car of sorted) this.drawCar(ctx, car, state);
  }

  drawSkids(ctx, skids) {
    for (const s of skids) {
      ctx.strokeStyle = `rgba(20,20,24,${0.5 * s.life})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
  }

  drawParticles(ctx, particles) {
    for (const p of particles) {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawCar(ctx, car, state) {
    const { length, width } = CAR;
    const d = car.driver;
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    // Boost flame when the meter is spent.
    if (car.boostTimer > 0.2) {
      ctx.fillStyle = 'rgba(255,170,40,0.9)';
      ctx.beginPath();
      ctx.moveTo(-length / 2, -5);
      ctx.lineTo(-length / 2 - 16 - Math.random() * 10, 0);
      ctx.lineTo(-length / 2, 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = car.collisionFlash > 0 ? '#ffffff' : d.dark;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 2;
    this.carBody(ctx, d.shape, length, width);
    ctx.fillStyle = d.color;
    this.carBody(ctx, d.shape, length - 3, width - 3);
    // Cockpit and nose stripe, so each car reads at a glance.
    ctx.fillStyle = '#101418';
    ctx.beginPath();
    ctx.ellipse(2, 0, 6, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(length / 2 - 6, -width / 2 + 2, 3, width - 4);
    // Wheels.
    ctx.fillStyle = '#141414';
    const wy = width / 2 - 1;
    ctx.fillRect(-length / 2 + 4, -wy - 3, 9, 4);
    ctx.fillRect(-length / 2 + 4, wy - 1, 9, 4);
    ctx.fillRect(length / 2 - 12, -wy - 3, 9, 4);
    ctx.fillRect(length / 2 - 12, wy - 1, 9, 4);
    ctx.restore();
    // Name tag above the car; the player gets a gold marker.
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    if (car === state.player) {
      ctx.fillStyle = '#ffc233';
      ctx.beginPath();
      ctx.moveTo(car.x, car.y - 24);
      ctx.lineTo(car.x - 6, car.y - 32);
      ctx.lineTo(car.x + 6, car.y - 32);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillText(d.name, car.x, car.y - 34);
  }

  // Four silhouettes, one per driver: wedge, round, long-nose, box.
  carBody(ctx, shape, length, width) {
    const l = length / 2;
    const w = width / 2;
    ctx.beginPath();
    if (shape === 'wedge') {
      ctx.moveTo(l, 0);
      ctx.lineTo(l * 0.25, -w);
      ctx.lineTo(-l, -w * 0.8);
      ctx.lineTo(-l, w * 0.8);
      ctx.lineTo(l * 0.25, w);
    } else if (shape === 'round') {
      ctx.ellipse(0, 0, l, w, 0, 0, Math.PI * 2);
    } else if (shape === 'long') {
      ctx.moveTo(l, -w * 0.45);
      ctx.lineTo(l * 0.55, -w);
      ctx.lineTo(-l * 0.6, -w);
      ctx.lineTo(-l, -w * 0.55);
      ctx.lineTo(-l, w * 0.55);
      ctx.lineTo(-l * 0.6, w);
      ctx.lineTo(l * 0.55, w);
      ctx.lineTo(l, w * 0.45);
    } else {
      ctx.rect(-l, -w, length, width);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}
