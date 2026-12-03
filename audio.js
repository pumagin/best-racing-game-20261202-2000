// Sound, synthesised live with WebAudio — no audio files, no network.
// An engine hum that follows the player's speed, beeps for the start
// lights, a whoosh for boost, a thud for a scrape and a little fanfare
// at the finish. Everything is guarded: if the browser has no audio,
// the game plays silent.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineOsc2 = null;
    this.engineGain = null;
    this.engineFilter = null;
  }

  // Call from a user gesture (a key press or a click): browsers only
  // let audio start after one.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'square';
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 700;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(this.engineFilter);
      this.engineOsc2.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);
      this.engineOsc.start();
      this.engineOsc2.start();
    } catch {
      this.ctx = null;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.engineGain) this.engineGain.gain.value = 0;
  }

  // The engine follows the player's speed: pitch and loudness rise
  // with it, and drift adds a rasp.
  engine(speed, topSpeed, drifting, racing) {
    if (!this.ctx || this.muted || !racing) {
      if (this.engineGain) this.engineGain.gain.value = 0;
      return;
    }
    const ratio = Math.max(0, Math.min(1, speed / topSpeed));
    const freq = 52 + ratio * 165 + (drifting ? 22 : 0);
    const t = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
    this.engineOsc2.frequency.setTargetAtTime(freq * 1.5 + 3, t, 0.06);
    this.engineFilter.frequency.setTargetAtTime(500 + ratio * 1600, t, 0.08);
    this.engineGain.gain.setTargetAtTime(0.035 + ratio * 0.05, t, 0.09);
  }

  beep(freq, seconds, type = 'sine', volume = 0.16) {
    if (!this.ctx || this.muted) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(volume, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + seconds);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + seconds);
    } catch { /* silent */ }
  }

  countdownTick(final) {
    this.beep(final ? 880 : 440, final ? 0.5 : 0.16, final ? 'triangle' : 'sine', final ? 0.22 : 0.16);
  }

  boost() {
    if (!this.ctx || this.muted) return;
    try {
      const dur = 0.5;
      const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(500, this.ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(3200, this.ctx.currentTime + dur);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.22, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start();
    } catch { /* silent */ }
  }

  thud() {
    this.beep(90, 0.18, 'triangle', 0.25);
  }

  fanfare() {
    if (!this.ctx || this.muted) return;
    [523, 659, 784, 1047].forEach((freq, i) => {
      window.setTimeout(() => this.beep(freq, 0.35, 'triangle', 0.2), i * 130);
    });
  }
}
