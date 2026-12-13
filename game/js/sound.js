// Embermere sound: every noise is synthesised with WebAudio, so the game ships no audio files.
// The context wakes on the first gesture, as browsers require; M mutes.
'use strict';

const Sfx = {
  ctx: null,
  master: null,
  muted: false,
  ambientOn: false,

  wake() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    this.startAmbient();
  },

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  },

  tone(freq, dur, type, gain, slideTo, delay) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + (delay || 0);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain || 0.2, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  },

  noise(dur, filterFreq, gain, type, delay, slideTo) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type || 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, t0);
    if (slideTo) filter.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    filter.Q.value = 0.9;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain || 0.2, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
  },

  // The tarn itself: slow filtered noise breathing under everything, plus dawn birds.
  startAmbient() {
    if (!this.ctx || this.ambientOn) return;
    this.ambientOn = true;
    const len = this.ctx.sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = last * 0.98 + (Math.random() * 2 - 1) * 0.02;
      data[i] = last * 3.2;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const g = this.ctx.createGain();
    g.gain.value = 0.16;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.07;
    lfo.connect(lfoGain).connect(g.gain);
    src.connect(filter).connect(g).connect(this.master);
    src.start();
    lfo.start();
  },

  bird() {
    const base = 2400 + Math.random() * 900;
    this.tone(base, 0.14, 'sine', 0.045, base * 1.35);
    this.tone(base * 1.2, 0.11, 'sine', 0.04, base * 0.9, 0.16);
  },

  castWhoosh() { this.noise(0.42, 700, 0.16, 'bandpass', 0, 2400); },
  plop() {
    this.tone(320, 0.16, 'sine', 0.22, 90);
    this.noise(0.18, 900, 0.1, 'lowpass');
  },
  nibble() { this.tone(520, 0.07, 'sine', 0.06, 380); },
  bite() {
    this.tone(880, 0.1, 'triangle', 0.2, 660);
    this.noise(0.25, 1400, 0.14, 'bandpass');
  },
  hookSet() {
    this.noise(0.3, 500, 0.22, 'bandpass', 0, 1800);
    this.tone(190, 0.2, 'triangle', 0.18, 120);
  },
  reelClick() { this.noise(0.03, 3200, 0.07, 'highpass'); },
  creak() { this.tone(95 + Math.random() * 40, 0.22, 'sawtooth', 0.05, 70); },
  splash(big) {
    this.noise(big ? 0.55 : 0.3, big ? 800 : 1100, big ? 0.3 : 0.16, 'bandpass', 0, 300);
    this.tone(210, 0.25, 'sine', 0.12, 70);
  },
  snap() {
    this.noise(0.12, 2600, 0.3, 'highpass');
    this.tone(1400, 0.3, 'triangle', 0.12, 300, 0.02);
  },
  coin() {
    this.tone(1320, 0.09, 'triangle', 0.14);
    this.tone(1760, 0.16, 'triangle', 0.14, null, 0.07);
  },
  catchChime(legendary) {
    const notes = legendary ? [523, 659, 784, 1046, 1318] : [523, 659, 784];
    notes.forEach((n, i) => this.tone(n, 0.34, 'triangle', 0.16, null, i * 0.1));
  },
  uiClick() { this.tone(740, 0.06, 'triangle', 0.08); },
  deny() { this.tone(180, 0.16, 'square', 0.06, 140); },
};
