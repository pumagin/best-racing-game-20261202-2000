// Comet Circuit — the game itself: states, the loop, the HUD and the
// race rules. Title → countdown → racing → finished, with pause and
// restart. The world step is one function so the screenshot scenes in
// shots.js can play the real race forward instead of faking a frame.

import { WORLD, RACE, DRIVERS, CAR, HUD } from './config.js';
import { Track } from './track.js';
import { RaceCar } from './car.js';
import { RivalBrain } from './ai.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { mulberry32 } from './random.js';
import { buildShotScene } from './shots.js';

const $ = (id) => document.getElementById(id);

function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !isFinite(seconds)) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}

export class Game {
  constructor(canvas) {
    const params = new URLSearchParams(location.search);
    this.seed = Number(params.get('seed') || 7);
    this.shotName = params.get('shot') || null;
    this.track = new Track(this.seed);
    this.renderer = new Renderer(canvas, this.track);
    this.input = new Input();
    this.sound = new SoundBank();
    this.random = mulberry32(this.seed);
    this.screen = 'title';
    this.raceTime = 0;
    this.countdown = 0;
    this.countdownStep = -1;
    this.finishDelay = 0;
    this.particles = [];
    this.skids = [];
    this.bannerText = '';
    this.bannerTimer = 0;
    this.cars = [];
    this.brains = [];
    this.player = null;
    this.positions = [];
    this.buildRace();
    this.bindUi();
    if (this.shotName) {
      buildShotScene(this, this.shotName);
    } else {
      this.showTitle();
    }
    // Test hook: the play-test drives the game through this handle.
    window.__game = this;
  }

  buildRace() {
    this.cars = DRIVERS.map((driver, i) => new RaceCar(driver, this.track, i));
    this.player = this.cars[0];
    this.brains = this.cars.slice(1).map((car) => new RivalBrain(car.driver, this.track, this.random));
    this.playerBrain = new RivalBrain(this.player.driver, this.track, this.random);
    this.raceTime = 0;
    this.countdown = 0;
    this.countdownStep = -1;
    this.finishDelay = 0;
    this.particles = [];
    this.skids = [];
    this.bannerText = '';
    this.bannerTimer = 0;
    for (const car of this.cars) {
      car.lapStartTime = 0;
    }
    this.updatePositions();
  }

  bindUi() {
    this.input.onKey = (code) => {
      this.sound.unlock();
      if (code === 'Enter' || code === 'Space') {
        if (this.screen === 'title') this.startCountdown();
        else if (this.screen === 'finished') this.restart();
      }
      if (code === 'KeyP' || code === 'Escape') {
        if (this.screen === 'racing') this.pause();
        else if (this.screen === 'paused') this.resume();
      }
      if (code === 'KeyM') this.toggleMute();
      if (code === 'KeyR' && (this.screen === 'racing' || this.screen === 'paused' || this.screen === 'finished' || this.screen === 'countdown')) {
        this.restart();
      }
    };
    $('start-button').addEventListener('click', () => {
      this.sound.unlock();
      this.startCountdown();
    });
    $('again-button').addEventListener('click', () => this.restart());
    $('resume-button').addEventListener('click', () => this.resume());
    $('mute-button').addEventListener('click', () => this.toggleMute());
    for (const name of ['left', 'right', 'up', 'down', 'drift']) {
      const el = $(`touch-${name}`);
      if (el) this.input.bindTouchButton(el, name);
    }
  }

  showTitle() {
    this.screen = 'title';
    $('title-screen').classList.remove('hidden');
    $('results-screen').classList.add('hidden');
    $('pause-screen').classList.add('hidden');
    $('lights').classList.add('hidden');
  }

  startCountdown() {
    this.buildRace();
    this.screen = 'countdown';
    this.countdown = 0;
    this.countdownStep = -1;
    $('title-screen').classList.add('hidden');
    $('results-screen').classList.add('hidden');
    $('pause-screen').classList.add('hidden');
    $('lights').classList.remove('hidden');
    this.setLights(0);
  }

  setLights(lit) {
    const dots = $('lights').querySelectorAll('.light');
    dots.forEach((dot, i) => {
      dot.classList.toggle('lit', i < lit);
      dot.classList.toggle('go', lit >= 3 && i === 2);
    });
    $('lights-label').textContent = lit >= 3 ? 'GO!' : lit === 0 ? 'READY' : `${3 - lit}…`;
  }

  pause() {
    this.screen = 'paused';
    $('pause-screen').classList.remove('hidden');
  }

  resume() {
    this.screen = 'racing';
    $('pause-screen').classList.add('hidden');
  }

  toggleMute() {
    this.sound.setMuted(!this.sound.muted);
    $('mute-button').textContent = this.sound.muted ? 'SOUND: OFF (M)' : 'SOUND: ON (M)';
  }

  restart() {
    this.buildRace();
    this.startCountdown();
  }

  // One fixed world step, shared by the live loop and the screenshot
  // scenes: every car moves, particles age, the clock runs.
  stepWorld(dt) {
    // Screenshot scenes autopilot the player through this override;
    // a human player always drives through the keyboard.
    const playerInput = this.playerInputOverride
      ? this.playerInputOverride()
      : this.input.carInput();
    // A full boost meter fires itself on a straight — the reward for a
    // clean drift, with no extra key to remember.
    if (this.player.boostMeter >= 0.99 && !this.player.drifting && Math.abs(this.player.speed) > 180) {
      if (this.player.spendBoost()) {
        this.sound.boost();
        this.showBanner('BOOST!');
      }
    }
    this.player.step(playerInput, dt, this.raceTime, this.cars);
    for (let i = 1; i < this.cars.length; i++) {
      const input = this.brains[i - 1].drive(this.cars[i], this.player, this.raceTime);
      this.cars[i].step(input, dt, this.raceTime, this.cars);
    }
    this.spawnEffects(dt);
    this.updateParticles(dt);
    this.updatePositions();
    this.checkRaceEnd(dt);
  }

  // The player drives with the keyboard; every other car gets its brain.
  // In shot scenes the player is autopiloted instead (see shots.js).
  step(dt) {
    if (this.screen === 'countdown') {
      this.countdown += dt;
      const step = Math.floor(this.countdown / RACE.countdownStepSeconds);
      if (step !== this.countdownStep && step <= 3) {
        this.countdownStep = step;
        this.setLights(step);
        this.sound.countdownTick(step >= 3);
        if (step >= 3) {
          this.screen = 'racing';
          this.raceTime = 0;
          for (const car of this.cars) car.lapStartTime = 0;
          this.showBanner('GO!');
          window.setTimeout(() => $('lights').classList.add('hidden'), 700);
        }
      }
      return;
    }
    if (this.screen !== 'racing') return;
    this.raceTime += dt;
    this.stepWorld(dt);
    if (this.bannerTimer > 0) this.bannerTimer -= dt;
    this.sound.engine(this.player.speed, this.player.topSpeed(), this.player.drifting, true);
  }

  spawnEffects(dt) {
    for (const car of this.cars) {
      // Drift smoke from the rear wheels, dust off the grass, sparks
      // off a scrape — the speed you can see without sound.
      if (car.drifting && Math.abs(car.speed) > 60) {
        this.addSmoke(car, 'rgba(220,220,225,0.7)');
        this.addSkid(car);
      }
      if (car.offTrack && Math.abs(car.speed) > 80 && Math.random() < 0.5) {
        this.addSmoke(car, 'rgba(150,120,70,0.6)');
      }
      if (car.collisionFlash > 0.15 && Math.random() < 0.6) {
        this.particles.push({
          x: car.x + (Math.random() - 0.5) * 30,
          y: car.y + (Math.random() - 0.5) * 30,
          vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 160,
          r: 2 + Math.random() * 2, life: 0.5, color: '#ffd34d',
        });
      }
      if (car.boostTimer > 0.2) {
        this.particles.push({
          x: car.x - Math.cos(car.angle) * 20,
          y: car.y - Math.sin(car.angle) * 20,
          vx: -Math.cos(car.angle) * 120, vy: -Math.sin(car.angle) * 120,
          r: 3 + Math.random() * 3, life: 0.4, color: '#ff9a2e',
        });
      }
    }
    void dt;
  }

  addSmoke(car, color) {
    const a = car.angle + Math.PI;
    const bx = car.x + Math.cos(a) * 12 + (Math.random() - 0.5) * 10;
    const by = car.y + Math.sin(a) * 12 + (Math.random() - 0.5) * 10;
    this.particles.push({
      x: bx, y: by,
      vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30 - 12,
      r: 4 + Math.random() * 5, life: 0.8, color,
    });
    if (this.particles.length > 320) this.particles.splice(0, this.particles.length - 320);
  }

  addSkid(car) {
    const a = car.angle;
    const px = car.x - Math.cos(a) * 10;
    const py = car.y - Math.sin(a) * 10;
    if (car._lastSkid) {
      // A stale anchor (the car stopped drifting a while ago) would draw
      // one long line across the infield: only join nearby points.
      const dx = px - car._lastSkid[0];
      const dy = py - car._lastSkid[1];
      if (dx * dx + dy * dy < 40 * 40) {
        this.skids.push({ x1: car._lastSkid[0], y1: car._lastSkid[1], x2: px, y2: py, life: 1 });
        if (this.skids.length > 500) this.skids.splice(0, this.skids.length - 500);
      }
    }
    car._lastSkid = [px, py];
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt * 1.4;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const s of this.skids) s.life -= dt * 0.06;
    this.skids = this.skids.filter((s) => s.life > 0);
  }

  updatePositions() {
    const finished = this.cars.filter((c) => c.finished).sort((a, b) => a.finishTime - b.finishTime);
    const racing = this.cars.filter((c) => !c.finished).sort((a, b) => b.totalProgress - a.totalProgress);
    this.positions = [...finished, ...racing];
  }

  checkRaceEnd(dt) {
    if (this.player.finished && this.finishDelay <= 0) {
      this.finishDelay = 1.4;
      this.sound.fanfare();
    }
    if (this.finishDelay > 0) {
      this.finishDelay -= dt;
      if (this.finishDelay <= 0) this.showResults();
    }
    // A rival that finished long ago stops counting; the race ends on
    // the player, never on a rival.
  }

  showBanner(text) {
    this.bannerText = text;
    this.bannerTimer = 1.1;
    const el = $('banner');
    el.textContent = text;
    el.classList.remove('hidden');
    window.setTimeout(() => {
      if (this.bannerText === text) el.classList.add('hidden');
    }, 1100);
  }

  showResults() {
    this.screen = 'finished';
    this.sound.engine(0, 1, false, false);
    const rows = this.positions.map((car, i) => {
      const time = car.finished ? car.finishTime : this.projectedFinish(car);
      return { pos: i + 1, name: car.driver.name, color: car.driver.color, time, best: car.bestLap, finished: car.finished };
    });
    $('results-body').innerHTML = rows.map((r) => (
      `<tr class="${r.name === 'YOU' ? 'you' : ''}"><td>${ordinal(r.pos)}</td>` +
      `<td><span class="dot" style="background:${r.color}"></span>${r.name}</td>` +
      `<td>${formatTime(r.time)}${r.finished ? '' : ' <span class="proj">(projected)</span>'}</td>` +
      `<td>${formatTime(r.best)}</td></tr>`
    )).join('');
    const playerRow = rows.find((r) => r.name === 'YOU');
    $('results-title').textContent = playerRow && playerRow.pos === 1
      ? 'YOU WIN THE COMET CIRCUIT!'
      : `Finished ${ordinal(playerRow ? playerRow.pos : 4)} — ${formatTime(playerRow ? playerRow.time : null)}`;
    $('results-screen').classList.remove('hidden');
    $('lights').classList.add('hidden');
  }

  projectedFinish(car) {
    const remaining = (RACE.laps - car.lap) * this.track.length + (this.track.length - car.progress);
    const speed = Math.max(120, Math.abs(car.speed));
    return this.raceTime + remaining / speed;
  }

  updateHud() {
    const p = this.player;
    $('hud-lap').textContent = `LAP ${Math.min(p.lap, RACE.laps)}/${RACE.laps}`;
    const pos = this.positions.indexOf(p) + 1;
    $('hud-pos').textContent = `${ordinal(pos)} / 4`;
    $('hud-speed').textContent = `${Math.round(Math.abs(p.speed) * HUD.speedKmhFactor)}`;
    $('hud-time').textContent = formatTime(this.raceTime);
    $('hud-best').textContent = formatTime(p.bestLap);
    $('boost-fill').style.width = `${Math.round(p.boostMeter * 100)}%`;
    $('boost-fill').classList.toggle('full', p.boostMeter >= 0.99);
    $('boost-label').textContent = p.boostMeter >= 0.99 ? 'BOOST READY — fires on the straight!' : 'BOOST — drift to charge';
    const tower = $('tower');
    tower.innerHTML = this.positions.map((car, i) => {
      const gap = i === 0 ? '' : `+${((this.positions[0].totalProgress - car.totalProgress) / 10).toFixed(0)}m`;
      return `<div class="tower-row ${car === p ? 'you' : ''}"><span class="tower-pos">${ordinal(i + 1)}</span>` +
        `<span class="dot" style="background:${car.driver.color}"></span><span>${car.driver.name}</span>` +
        `<span class="tower-gap">${gap}</span></div>`;
    }).join('');
    if (p.lap === RACE.laps && !p.finished && p.nextCheckpoint > 0) {
      $('hud-lap').textContent = `FINAL LAP ${p.lap}/${RACE.laps}`;
    }
  }

  frame(now) {
    const dt = Math.min(1 / 30, (now - (this._last || now)) / 1000 || 1 / 60);
    this._last = now;
    this.step(dt);
    this.renderer.draw({ cars: this.cars, particles: this.particles, skids: this.skids, player: this.player });
    this.updateHud();
    this.input.endFrame();
  }

  run() {
    if (this.shotName) {
      // Screenshot mode: one frozen frame, no loop, no audio.
      this.renderer.draw({ cars: this.cars, particles: this.particles, skids: this.skids, player: this.player });
      this.updateHud();
      return;
    }
    const loop = (now) => {
      this.frame(now);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}
