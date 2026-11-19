// Efeitos sonoros da Entrega 5, sintetizados com Web Audio (sem arquivos de áudio).
export class Sfx {
  constructor() { this.ctx = null; this.on = true; }

  _ctx() {
    if (!this.on) return null;
    try {
      if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    } catch { return null; }
  }

  // tom simples com envelope e glissando opcional
  tone(freq, dur, { type = 'sine', gain = 0.15, to = null, delay = 0 } = {}) {
    const ctx = this._ctx();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  // rajada de ruído filtrado (flash, impacto)
  noise(dur, { gain = 0.2, freq = 2000, delay = 0 } = {}) {
    const ctx = this._ctx();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = buf;
    f.type = 'bandpass';
    f.frequency.value = freq;
    g.gain.value = gain;
    src.connect(f).connect(g).connect(ctx.destination);
    src.start(t0);
  }

  pegarGarrafa() { this.tone(660, 0.18, { type: 'triangle' }); this.tone(990, 0.3, { type: 'triangle', delay: 0.1 }); }
  pegarPilha() { this.tone(420, 0.08, { type: 'square', gain: 0.06 }); this.tone(840, 0.14, { type: 'square', gain: 0.06, delay: 0.07 }); }
  flash() { this.noise(0.35, { gain: 0.35, freq: 3200 }); this.tone(1800, 0.25, { type: 'sine', gain: 0.05, to: 300 }); }
  falhou() { this.tone(140, 0.18, { type: 'square', gain: 0.06 }); }
  atordoou() { this.tone(300, 0.4, { type: 'sawtooth', gain: 0.06, to: 90 }); }
  dano() { this.noise(0.4, { gain: 0.4, freq: 400 }); this.tone(180, 0.6, { type: 'sawtooth', gain: 0.12, to: 50 }); }
  pulo() { this.tone(220, 0.12, { type: 'sine', gain: 0.05, to: 330 }); }
  trancada() { this.tone(110, 0.12, { type: 'square', gain: 0.07 }); this.tone(110, 0.12, { type: 'square', gain: 0.07, delay: 0.16 }); }
  destrancou() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.25, { type: 'triangle', delay: i * 0.09 })); }
  despertar() { this.tone(70, 2.2, { type: 'sawtooth', gain: 0.12, to: 40 }); this.noise(1.5, { gain: 0.15, freq: 180 }); }
  vitoria() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.5, { type: 'triangle', gain: 0.12, delay: i * 0.14 })); }
  derrota() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.55, { type: 'sawtooth', gain: 0.06, delay: i * 0.22 })); }
}
