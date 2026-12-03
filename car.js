// One racing car: position, heading, speed and the drift/boost state.
// Physics are deliberately simple and readable: a scalar speed along the
// heading, a slide velocity while drifting, and the track pushing back
// when the car leaves the asphalt. The same step runs for the player
// and for every AI rival.

import { CAR, TRACK } from './config.js';

export class RaceCar {
  constructor(driver, track, gridSlot) {
    this.driver = driver;
    this.track = track;
    // Grid slots stagger two abreast behind the start line.
    const back = 26 + Math.floor(gridSlot / 2) * 34;
    const side = gridSlot % 2 === 0 ? -22 : 22;
    const start = track.startPoint;
    const a = track.startAngle;
    this.x = start[0] - Math.cos(a) * back + Math.cos(a + Math.PI / 2) * side;
    this.y = start[1] - Math.sin(a) * back + Math.sin(a + Math.PI / 2) * side;
    this.angle = a;
    this.speed = 0;
    this.slide = 0; // sideways velocity while drifting
    this.steer = 0;
    this.drifting = false;
    this.boostMeter = 0.35;
    this.boostTimer = 0;
    this.oilTimer = 0;
    this.offTrack = false;
    this.onPad = false;
    this.lap = 1;
    this.nextCheckpoint = 0;
    this.progress = 0; // distance along the track this lap
    this.totalProgress = 0; // laps * length + progress, for positions
    // Unwrapped position in centreline samples, measured from the start
    // line: it keeps growing past the line so laps and checkpoints are
    // simple crossings, even if the car reverses for a moment.
    this.unwrapped = 0;
    this.lastIndex = track.startIndex;
    this.finished = false;
    this.finishTime = null;
    this.bestLap = null;
    this.lapStartTime = 0;
    this.lastLapTime = null;
    this.skid = 0; // 0..1, how hard the tyres are sliding (for sparks)
    this.collisionFlash = 0;
  }

  // `input` is { throttle, brake, steer (-1..1), drift } — the player
  // builds it from the keyboard, the AI from its own autopilot.
  step(input, dt, raceTime, others) {
    if (this.finished) {
      this.speed = Math.max(0, this.speed - 300 * dt);
      this.move(dt);
      return;
    }
    const near = this.track.nearest(this.x, this.y);
    this.offTrack = near.distance > TRACK.halfWidth - 4;
    this.onPad = this.track.boostPads.some((pad) => {
      const dx = this.x - pad.point[0];
      const dy = this.y - pad.point[1];
      return Math.abs(dx * Math.cos(pad.angle) + dy * Math.sin(pad.angle)) < 26
        && Math.abs(-dx * Math.sin(pad.angle) + dy * Math.cos(pad.angle)) < TRACK.halfWidth - 6;
    });
    if (this.onPad && this.boostTimer <= 0) {
      this.speed = Math.min(this.speed + CAR.padKick, this.topSpeed() * 1.25);
      this.boostMeter = Math.min(1, this.boostMeter + CAR.padCharge);
      this.boostTimer = 0.35;
    }

    // Steering: sharper at middling speed, duller crawling or flat out.
    const speedFactor = Math.min(1, Math.abs(this.speed) / 130) * (1 - Math.min(0.45, Math.abs(this.speed) / CAR.topSpeed * 0.45));
    const oilWobble = this.oilTimer > 0 ? 1.7 : 1;
    this.steer = input.steer;
    this.drifting = input.drift && Math.abs(this.speed) > 90 && Math.abs(input.steer) > 0.25;
    const turnRate = CAR.steerRate * this.driver.grip * speedFactor * oilWobble
      * (this.drifting ? CAR.driftTurnBonus : 1);
    this.angle += input.steer * turnRate * dt * Math.sign(this.speed || 1);

    // Longitudinal: throttle, brake, drag, and the grass penalty.
    const top = this.topSpeed();
    if (input.throttle) this.speed += this.driver.accel * dt * (this.boostTimer > 0 ? 1.15 : 1);
    if (input.brake) {
      this.speed -= (this.speed > 20 ? CAR.brake : CAR.accel * 0.6) * dt;
      if (this.speed < -CAR.reverseMax) this.speed = -CAR.reverseMax;
    }
    if (!input.throttle && !input.brake) this.speed -= this.speed * 0.35 * dt;
    this.speed -= this.speed * (this.offTrack ? CAR.grassDrag : 0.12) * dt;
    if (this.speed > top) this.speed = Math.max(top, this.speed - 260 * dt);
    if (Math.abs(this.speed) < 4 && !input.throttle && !input.brake) this.speed = 0;

    // Drift: the tail steps out, the meter charges, the tyres smoke.
    if (this.drifting) {
      this.slide += -input.steer * 260 * dt;
      this.boostMeter = Math.min(1, this.boostMeter + CAR.driftChargeRate * dt);
      this.skid = Math.min(1, this.skid + dt * 4);
    } else {
      this.slide *= Math.max(0, 1 - 6 * dt);
      this.skid = Math.max(0, this.skid - dt * 3);
    }
    this.slide = Math.max(-140, Math.min(140, this.slide));

    this.move(dt);
    this.bounceOffTrack(near);
    this.bumpCars(others, dt);

    if (this.boostTimer > 0) this.boostTimer -= dt;
    if (this.oilTimer > 0) this.oilTimer -= dt;
    if (this.collisionFlash > 0) this.collisionFlash -= dt;
    this.checkOil();
    this.updateLap(near, raceTime);
  }

  topSpeed() {
    let top = this.driver.topSpeed;
    if (this.boostTimer > 0) top *= CAR.boostMultiplier;
    if (this.offTrack) top = Math.min(top, CAR.grassTopSpeed);
    return top;
  }

  // Spend a full meter for a burst of speed.
  spendBoost() {
    if (this.boostMeter >= 0.98 && this.boostTimer <= 0) {
      this.boostMeter = 0;
      this.boostTimer = CAR.boostSeconds;
      return true;
    }
    return false;
  }

  move(dt) {
    const boost = this.boostTimer > 0 ? CAR.boostMultiplier : 1;
    const vx = Math.cos(this.angle) * this.speed * boost + Math.cos(this.angle + Math.PI / 2) * this.slide;
    const vy = Math.sin(this.angle) * this.speed * boost + Math.sin(this.angle + Math.PI / 2) * this.slide;
    this.x += vx * dt;
    this.y += vy * dt;
  }

  // The verge is soft: the track shoves the car back and scrubs speed,
  // with a scrape instead of a hard wall. Pinned against it, the wall
  // also guides the nose back toward the road, so a car can never sit
  // stuck against the verge forever.
  bounceOffTrack(near) {
    const maxOff = TRACK.halfWidth + 26;
    if (near.distance > maxOff) {
      const dx = near.point[0] - this.x;
      const dy = near.point[1] - this.y;
      const d = Math.hypot(dx, dy) || 1;
      this.x = near.point[0] - (dx / d) * maxOff;
      this.y = near.point[1] - (dy / d) * maxOff;
      this.speed *= 0.55;
      this.slide *= 0.4;
      this.skid = 1;
      this.collisionFlash = 0.25;
      const trackAngle = this.track.angleAt(near.index);
      let diff = trackAngle - this.angle;
      while (diff > Math.PI) diff -= 2 * Math.PI;
      while (diff < -Math.PI) diff += 2 * Math.PI;
      this.angle += diff * 0.08;
    }
  }

  bumpCars(others, dt) {
    for (const other of others) {
      if (other === this) continue;
      const dx = this.x - other.x;
      const dy = this.y - other.y;
      const d = Math.hypot(dx, dy);
      const min = CAR.radius * 2 - 4;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        this.x += nx * push;
        this.y += ny * push;
        other.x -= nx * push;
        other.y -= ny * push;
        const exchange = (this.speed - other.speed) * 0.25;
        this.speed -= exchange;
        other.speed += exchange;
        this.collisionFlash = 0.2;
        other.collisionFlash = 0.2;
      }
    }
    void dt;
  }

  checkOil() {
    if (this.oilTimer > 0) return;
    for (const oil of this.track.oilPatches) {
      const dx = this.x - oil.point[0];
      const dy = this.y - oil.point[1];
      const along = dx * Math.cos(oil.angle) + dy * Math.sin(oil.angle);
      const across = -dx * Math.sin(oil.angle) + dy * Math.cos(oil.angle);
      if (Math.abs(along) < 22 && Math.abs(across) < 30) {
        this.oilTimer = 0.7;
        this.slide += (Math.random() - 0.5) * 120;
        break;
      }
    }
  }

  updateLap(near, raceTime) {
    // Advance the unwrapped position by the samples the car moved along
    // the centreline since last step (wrap-aware, so reversing subtracts).
    const n = this.track.points.length;
    let delta = near.index - this.lastIndex;
    if (delta > n / 2) delta -= n;
    if (delta < -n / 2) delta += n;
    this.lastIndex = near.index;
    this.unwrapped += delta;
    const sampleLen = this.track.length / n;
    // Lap counting is checkpoint-gated: the start line only counts after
    // the car has passed the quarter, half and three-quarter marks, so
    // cutting across the infield can never steal a lap.
    const cpIndex = this.track.checkpoints[this.nextCheckpoint];
    const cpUnwrapped = cpIndex - this.track.startIndex + (cpIndex < this.track.startIndex ? n : 0);
    if (this.unwrapped >= cpUnwrapped) this.nextCheckpoint += 1;
    // Progress along the lap, for positions: distance from the start line.
    this.progress = Math.max(0, Math.min(this.track.length, this.unwrapped * sampleLen));
    this.totalProgress = (this.lap - 1) * this.track.length + this.progress;
    if (this.unwrapped >= n && this.nextCheckpoint >= this.track.checkpoints.length) {
      this.unwrapped -= n;
      // finishLap runs last: it overwrites totalProgress with the full
      // race distance when the car takes the flag.
      this.finishLap(raceTime);
    }
  }

  finishLap(raceTime) {
    const lapTime = raceTime - this.lapStartTime;
    this.lastLapTime = lapTime;
    if (this.bestLap === null || lapTime < this.bestLap) this.bestLap = lapTime;
    this.lapStartTime = raceTime;
    this.nextCheckpoint = 0;
    this.lap += 1;
    if (this.lap > 3) {
      this.lap = 3;
      this.finished = true;
      this.finishTime = raceTime;
      // A finished car has covered the whole race distance.
      this.progress = this.track.length;
      this.totalProgress = 3 * this.track.length;
    }
  }
}
