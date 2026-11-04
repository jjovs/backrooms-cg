// Zumbido das lâmpadas fluorescentes, sintetizado com Web Audio (sem arquivos de áudio).
export class Hum {
  constructor() { this.ctx = null; this.on = false; }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const ctx = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    filter.connect(this.master);

    // 60 Hz da rede + harmônico de 120 Hz "chiado" (dente de serra)
    for (const [freq, type, gain] of [[60, 'sine', 0.5], [120, 'sawtooth', 0.12], [240, 'square', 0.02]]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = gain;
      o.connect(g).connect(filter);
      o.start();
    }
    // leve oscilação de volume
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.15;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain).connect(this.master.gain);
    lfo.start();
    this.setOn(true);
  }

  setOn(v) {
    this.on = v;
    if (this.master) this.master.gain.setTargetAtTime(v ? 0.06 : 0, this.ctx.currentTime, 0.3);
  }

  toggle() { if (!this.ctx) this.start(); else this.setOn(!this.on); }
}
