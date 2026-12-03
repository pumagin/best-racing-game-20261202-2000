// Staged scenes for the screenshots: each one plays the real race
// forward from a fresh grid with the autopilot driving every car, then
// freezes at a fixed moment, so the frame is what a short game really
// looks like — never a posed mock-up. The same seed always gives the
// same frame.

import { RACE } from './config.js';

// Play the world forward `seconds` at a fixed step, every car driven by
// its rival brain (the player included), so the scene is deterministic.
export function simulateRace(game, seconds) {
  const dt = 1 / 60;
  const steps = Math.round(seconds / dt);
  game.playerInputOverride = () => game.playerBrain.drive(game.player, game.player, game.raceTime);
  for (let i = 0; i < steps; i++) {
    game.raceTime += dt;
    game.stepWorld(dt);
    if (game.player.finished && game.finishDelay <= 0) break;
  }
}

function hideOverlays(game) {
  for (const id of ['title-screen', 'pause-screen', 'results-screen']) {
    document.getElementById(id).classList.add('hidden');
  }
}

export function buildShotScene(game, shot) {
  const $ = (id) => document.getElementById(id);
  hideOverlays(game);
  if (shot === 'start') {
    // The grid, two lights lit, engines about to go.
    game.screen = 'countdown';
    game.countdown = RACE.countdownStepSeconds * 2 + 0.1;
    game.countdownStep = 2;
    game.setLights(2);
    $('lights').classList.remove('hidden');
    return;
  }
  if (shot === 'play') {
    // Lap 2, mid-pack, racing for real.
    game.screen = 'racing';
    simulateRace(game, 32);
    game.playerInputOverride = null;
    $('lights').classList.add('hidden');
    return;
  }
  if (shot === 'drift') {
    // Deep into the race, the player holds a drift through a real
    // corner: simulate until the road bends hard, then slide.
    game.screen = 'racing';
    const dt = 1 / 60;
    game.playerInputOverride = () => game.playerBrain.drive(game.player, game.player, game.raceTime);
    let drifted = false;
    for (let i = 0; i < 40 * 60 && !drifted; i++) {
      game.raceTime += dt;
      game.stepWorld(dt);
      const near = game.track.nearest(game.player.x, game.player.y);
      if (game.raceTime > 12 && game.track.curvatureAt(near.index, 20) > 0.5 && Math.abs(game.player.speed) > 150) {
        game.playerInputOverride = () => ({ throttle: true, brake: false, steer: 0.55, drift: true });
        for (let j = 0; j < 48; j++) {
          game.raceTime += dt;
          game.stepWorld(dt);
        }
        drifted = true;
      }
      if (game.player.finished) break;
    }
    game.playerInputOverride = null;
    $('lights').classList.add('hidden');
    return;
  }
  if (shot === 'finish') {
    // The player has just taken the flag; the results are up.
    game.screen = 'racing';
    simulateRace(game, 200);
    game.playerInputOverride = null;
    // Confetti over the finish line.
    for (let i = 0; i < 90; i++) {
      game.particles.push({
        x: game.track.startPoint[0] + (Math.random() - 0.5) * 420,
        y: game.track.startPoint[1] - 40 - Math.random() * 160,
        vx: (Math.random() - 0.5) * 40, vy: 20 + Math.random() * 40,
        r: 3 + Math.random() * 3, life: 1,
        color: ['#ffc233', '#2fd4c4', '#ff5a5a', '#b678ff'][i % 4],
      });
    }
    game.showResults();
    $('lights').classList.add('hidden');
    return;
  }
  // Unknown shot name: fall back to the title screen.
  game.showTitle();
}
