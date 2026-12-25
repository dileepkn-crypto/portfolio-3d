// Fully synthesised sound design (WebAudio) — no audio files to ship. Starts only after a user gesture.
export class Sound {
  constructor() { this.ctx = null; this.master = null; this.enabled = false; this.last = 0; }

  start() {
    if (this.ctx) { this.setEnabled(true); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = (this.ctx = new AC());
    this.master = c.createGain(); this.master.gain.value = 0; this.master.connect(c.destination);

    // warm drone: two detuned oscillators through a slowly breathing low-pass
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; lp.Q.value = 0.7; lp.connect(this.master);
    const lfo = c.createOscillator(); lfo.frequency.value = 0.07;
    const lfoG = c.createGain(); lfoG.gain.value = 110; lfo.connect(lfoG); lfoG.connect(lp.frequency); lfo.start();
    [[55, 'sine', 0.5], [82.6, 'sawtooth', 0.14], [110.3, 'triangle', 0.18], [164.8, 'sine', 0.05]].forEach(([f, type, gain]) => {
      const o = c.createOscillator(); o.type = type; o.frequency.value = f;
      const g = c.createGain(); g.gain.value = gain; o.connect(g); g.connect(lp); o.start();
    });
    // room tone
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const n = c.createBufferSource(); n.buffer = buf; n.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 0.5;
    const ng = c.createGain(); ng.gain.value = 0.018; n.connect(bp); bp.connect(ng); ng.connect(this.master); n.start();
    this._noise = buf;
    this.setEnabled(true);
  }

  setEnabled(on) {
    this.enabled = on;
    if (!this.ctx) return;
    if (on && this.ctx.state === 'suspended') this.ctx.resume();
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.linearRampToValueAtTime(on ? 0.55 : 0, this.ctx.currentTime + 0.8);
  }

  _env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  doorOpen() {
    if (!this.enabled || !this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    // creak
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(130, t); o.frequency.linearRampToValueAtTime(190, t + 1.2);
    const vib = c.createOscillator(); vib.frequency.value = 9; const vg = c.createGain(); vg.gain.value = 9; vib.connect(vg); vg.connect(o.frequency);
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 720; bp.Q.value = 4;
    const g = c.createGain(); this._env(g, t, 0.25, 0.05, 1.1);
    o.connect(bp); bp.connect(g); g.connect(this.master); o.start(t); vib.start(t); o.stop(t + 1.5); vib.stop(t + 1.5);
    // whoosh
    const s = c.createBufferSource(); s.buffer = this._noise;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(180, t); f.frequency.exponentialRampToValueAtTime(1500, t + 1.3);
    const wg = c.createGain(); this._env(wg, t, 0.5, 0.22, 1.3);
    s.connect(f); f.connect(wg); wg.connect(this.master); s.start(t); s.stop(t + 2);
    this._thud(0.32);
  }

  doorClose() { if (this.enabled && this.ctx) this._thud(0.18); }

  _thud(v) {
    const c = this.ctx, t = c.currentTime + 0.05;
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(34, t + 0.5);
    const g = c.createGain(); this._env(g, t, 0.02, v, 0.6); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.8);
  }

  chime(i) {
    if (!this.enabled || !this.ctx) return;
    const c = this.ctx, now = c.currentTime;
    if (now - this.last < 0.4) return; this.last = now;
    const scale = [0, 2, 4, 7, 9, 12, 14, 16];
    const f = 261.63 * Math.pow(2, scale[i % scale.length] / 12);
    [[1, 0.06], [2.01, 0.025], [3.02, 0.012]].forEach(([m, v]) => {
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f * m;
      const g = c.createGain(); this._env(g, now + 0.2, 0.01, v, 1.8); o.connect(g); g.connect(this.master); o.start(now + 0.2); o.stop(now + 2.4);
    });
  }
}
