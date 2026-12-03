// Rival drivers: each one chases a point ahead on the centreline,
// brakes for the corner it can see coming, and races the player, not
// a ghost. A rubber band keeps the field close for a whole race: a
// rival behind the player runs a touch faster, one ahead a touch
// slower, so no one ever disappears up the road.

import { CAR } from './config.js';

// Steer the car at (x, y, angle) toward a target point. Returns
// -1..1, with a dead zone so the wheel sits straight on a straight.
export function steerToward(x, y, angle, tx, ty) {
  let want = Math.atan2(ty - y, tx - x) - angle;
  while (want > Math.PI) want -= 2 * Math.PI;
  while (want < -Math.PI) want += 2 * Math.PI;
  if (Math.abs(want) < 0.03) return 0;
  return Math.max(-1, Math.min(1, want * 2.2));
}

export class RivalBrain {
  constructor(driver, track, random) {
    this.driver = driver;
    this.track = track;
    this.random = random;
    // Each driver reads the road a little differently: a longer lookahead
    // is calmer, a shorter one is twitchier but faster out of corners.
    this.lookaheadBase = 46 + random() * 26;
    this.wobble = random() * Math.PI * 2;
  }

  // `car` is the rival's RaceCar, `player` the player's, `raceTime` the
  // clock. Returns the same input shape the player's keyboard builds.
  drive(car, player, raceTime) {
    const near = this.track.nearest(car.x, car.y);
    const speed = Math.abs(car.speed);
    const lookahead = this.lookaheadBase + speed * 0.16;
    const sampleLen = this.track.length / this.track.points.length;
    const aheadSamples = Math.max(4, Math.round(lookahead / sampleLen));
    const targetIndex = (near.index + aheadSamples) % this.track.points.length;
    const target = this.track.pointAt(targetIndex);
    // A little weave keeps rivals from looking glued to the line.
    const wobble = Math.sin(raceTime * 0.9 + this.wobble) * 5 * this.driver.aggression;
    const tx = target[0] + Math.cos(this.track.angleAt(targetIndex) + Math.PI / 2) * wobble;
    const ty = target[1] + Math.sin(this.track.angleAt(targetIndex) + Math.PI / 2) * wobble;
    const steer = steerToward(car.x, car.y, car.angle, tx, ty);

    // Brake for the corner ahead: the tighter it is, the earlier — but
    // a racer brakes late, so the slowdown stays modest.
    const tight = this.track.curvatureAt(near.index, 26);
    let targetSpeed = this.driver.topSpeed * (1 - tight * 0.38);
    // Rubber band: behind the player, push; ahead, ease off. Strong
    // enough that the pack stays within a quarter of a lap all race.
    const gap = player.totalProgress - car.totalProgress;
    const band = Math.max(-0.12, Math.min(0.15, gap / this.track.length * 0.8));
    targetSpeed *= 1 + band;
    // The tail of the field gets a small helping hand after a mistake.
    if (car.offTrack) targetSpeed *= 0.85;

    const throttle = speed < targetSpeed;
    const brake = speed > targetSpeed + 26;
    // Drift the hairpin and the S: hold it while turning hard.
    const drift = tight > 0.55 && Math.abs(steer) > 0.55 && speed > 150;
    if (car.boostMeter >= 0.99 && tight < 0.2 && speed > 200) car.spendBoost();
    return { throttle, brake, steer, drift };
  }
}
