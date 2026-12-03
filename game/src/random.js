// Seeded random numbers (mulberry32). The track decorations, the AI
// jitter and the screenshot scenes all draw from one seed, so the same
// seed always builds the same race — and a screenshot can be replayed.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick `count` items out of `list` without replacement, using `random`.
export function pickSome(random, list, count) {
  const pool = [...list];
  const out = [];
  while (pool.length > 0 && out.length < count) {
    out.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  }
  return out;
}
