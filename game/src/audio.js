// AURORA RESCUE sound: a fully synthesized WebAudio bank — radial
// engine tied to throttle, slipstream with speed, parachute whoosh,
// delivery chime, stall horn and the thump of skis on ice.

export class RescueAudio {
  constructor() {
    this.ctx = null; this.muted = false;
    this.engineOsc = null; this.engineGain = null;
    this.windGain = null; this.windFilter = null;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;
    this.master = ctx.createGain(); this.master.gain.value = 0.55;
    this.master.connect(ctx.destination);
    // Radial engine: two detuned saws through a lowpass, puttering LFO.
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    this.engineOsc = ctx.createOscillator(); this.engineOsc.type = 'sawtooth';
    this.engineOsc2 = ctx.createOscillator(); this.engineOsc2.type = 'square';
    const lfo = ctx.createOscillator(); lfo.frequency.value = 11;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.35;
    lfo.connect(lfoGain); lfoGain.connect(this.engineGain.gain);
    this.engineOsc.connect(lp); this.engineOsc2.connect(lp);
    lp.connect(this.engineGain); this.engineGain.connect(this.master);
    this.engineOsc.start(); this.engineOsc2.start(); lfo.start();
    // Slipstream: looped filtered noise.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass'; this.windFilter.frequency.value = 700; this.windFilter.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    src.connect(this.windFilter); this.windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    src.start();
  }

  update(s) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const rpm = 38 + s.throttle * 62;
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
    this.engineOsc2.frequency.setTargetAtTime(rpm * 0.5 + 2, t, 0.08);
    this.engineGain.gain.setTargetAtTime(0.05 + s.throttle * 0.16, t, 0.1);
    this.windGain.gain.setTargetAtTime(Math.min(0.22, s.speedKt / 700), t, 0.15);
    this.windFilter.frequency.setTargetAtTime(420 + s.speedKt * 6, t, 0.15);
  }

  tone(freq, dur, type = 'sine', gain = 0.18, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  noiseBurst(dur, freq, gain = 0.25) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(); src.stop(ctx.currentTime + dur + 0.05);
  }

  drop() { this.noiseBurst(0.5, 900, 0.16); this.tone(520, 0.35, 'sine', 0.08, 240); }
  delivered() { [660, 880, 1320].forEach((f, i) => this.tone(f, 0.4, 'sine', 0.16, null, i * 0.11)); }
  missed() { this.tone(220, 0.4, 'triangle', 0.14, 150); }
  touchdown(hard) { this.noiseBurst(hard ? 0.7 : 0.4, hard ? 500 : 300, hard ? 0.4 : 0.22); }
  crash() { this.noiseBurst(1.1, 380, 0.5); this.tone(90, 0.9, 'sawtooth', 0.2, 40); }
  stallHorn() { this.tone(740, 0.16, 'square', 0.05); }
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.55;
    return this.muted;
  }
}
