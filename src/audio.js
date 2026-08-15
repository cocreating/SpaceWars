export class AudioSystem {
  constructor() { this.ctx = null; this.enabled = true; this.volume = 0.8; }
  init() {
    if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  tone(freq, duration = 0.06, type = 'sine', volume = 0.035, slide = 0) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), now + duration);
    gain.gain.setValueAtTime(volume * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now); osc.stop(now + duration);
  }
  shot() { this.tone(330, 0.05, 'sawtooth', 0.018, 180); }
  hit() { this.tone(110, 0.08, 'square', 0.025, -55); }
  kill() { this.tone(180, 0.13, 'triangle', 0.04, 280); }
  pickup() { this.tone(520, 0.12, 'sine', 0.035, 520); }
  dash() { this.tone(85, 0.18, 'sawtooth', 0.035, 260); }
  nova() { this.tone(75, 0.7, 'sine', 0.07, 900); }
}
