// Comet Circuit — tuning constants for the whole game.
// One place for every number a designer would tweak: world size, car
// physics, race length, drift and boost. Nothing here is read from the
// network or from another file.

export const WORLD = { width: 1280, height: 720 };

export const RACE = {
  laps: 3,
  countdownStepSeconds: 0.8,
  finishGraceSeconds: 25,
};

export const TRACK = {
  halfWidth: 46,
  // Centreline control points of the Comet Circuit: a fast top straight,
  // a hairpin on the right, then an S through the bottom. The shape is
  // the track's signature — you can read it from one screenshot.
  controlPoints: [
    [190, 150], [480, 108], [820, 116], [1060, 170], [1120, 330],
    [1010, 470], [1080, 560], [820, 612], [640, 522], [430, 612],
    [220, 560], [160, 380],
  ],
  samples: 480,
  // Boost pads sit on the two straights; oil sits just past the hairpin
  // and at the exit of the S, where a brave driver brakes late.
  boostPads: [0.10, 0.52],
  oilPatches: [0.30, 0.72],
};

export const CAR = {
  length: 30,
  width: 16,
  radius: 15,
  accel: 390,
  brake: 640,
  reverseMax: 130,
  topSpeed: 305,
  // Steering: radians per second at full lock, scaled by speed.
  steerRate: 2.9,
  // Off the asphalt the car bogs down hard.
  grassTopSpeed: 135,
  grassDrag: 1.6,
  // Drift: hold the drift key while steering. The car turns sharper,
  // slides sideways and charges the boost meter; release for a kick.
  driftTurnBonus: 1.55,
  driftChargeRate: 0.55,
  boostSeconds: 1.25,
  boostMultiplier: 1.38,
  // Crossing a gold pad.
  padKick: 130,
  padCharge: 0.45,
};

export const DRIVERS = [
  { name: 'YOU', color: '#ffc233', dark: '#a86f00', shape: 'wedge', topSpeed: 305, accel: 390, grip: 1.0, aggression: 0.5 },
  { name: 'VEX', color: '#2fd4c4', dark: '#0d6e66', shape: 'round', topSpeed: 312, accel: 375, grip: 0.96, aggression: 0.62 },
  { name: 'JUNO', color: '#b678ff', dark: '#5d2ea6', shape: 'long', topSpeed: 300, accel: 405, grip: 1.04, aggression: 0.45 },
  { name: 'PIP', color: '#ff5a5a', dark: '#a11f1f', shape: 'box', topSpeed: 308, accel: 385, grip: 0.98, aggression: 0.78 },
];

export const HUD = {
  speedKmhFactor: 0.92,
};
