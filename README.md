# Comet Circuit

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/pumagin/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/pumagin/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A complete, original top-down racing game that runs offline in desktop Chrome from static files — no install, no network.

## The game

**Comet Circuit** — three laps around a comet-shaped circuit, four cars, one twist: **drift to charge boost**. Hold Space through a corner and the car slides, the tyres smoke, the boost meter fills; a full meter fires itself on the next straight. Gold pads on the straights kick you forward; purple oil just past the hairpin spins you out. Brake early for the hairpin, hold a long drift through the S-bends.

- **You** (gold wedge) vs **VEX** (teal), **JUNO** (purple) and **PIP** (red) — each with its own top speed, grip and temper, and a rubber band that keeps the pack close to the flag.
- **Complete race**: grid start with 3-2-1 lights, lap counter, live positions with gaps, speed readout, race timer, best lap, final lap call, results table with projected times.
- **Feel**: drift smoke and skid marks, grass dust off the racing line, scrape sparks, a boost flame, and a synthesised engine that follows your speed (WebAudio, no audio files).
- **Controls**: arrows/WASD to drive, Space to drift, P pause, M mute, R restart. Touch buttons on coarse pointers.

## Play it

```sh
node serve.ts   # then open http://localhost:8080
```

## Files

- `game/` — the game: `index.html`, `css/style.css`, and `src/` split by job: `config.js` (tuning), `track.js` (circuit), `car.js` (physics + laps), `ai.js` (rival drivers), `audio.js` (synth), `input.js` (keyboard + touch), `render.js` (canvas), `shots.js` (screenshot scenes), `main.js` (loop + HUD + race rules).
- `screenshots/` — 4 real renders of the game (cover first): mid-race, grid start, drift, finish.
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json` with the vendored `vendor/makefun-game.ts`.

## Screenshots

The scenes are staged by `game/src/shots.js`, which plays the real race forward with the autopilot and freezes it — `?shot=start|play|drift|finish` in the URL. The same seed always gives the same frame.

<sub>Entered on [make.fun](https://make.fun/?ref=z9221bm1&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
