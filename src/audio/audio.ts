/**
 * Sons générés (Web Audio) : clochettes pentatoniques, déclic de verre,
 * nappe d'ambiance et clapotis d'eau. Aucun fichier audio à charger.
 */

/** Gamme pentatonique majeure (ré) sur deux octaves. */
const SCALE = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0, 987.77];

export class Sound {
  private ctx: AudioContext | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private reverb: ConvolverNode | null = null;
  private ambientOn = false;
  private sfxVol = 0.8;
  private musicVol = 0.6;

  /** À appeler dans un geste utilisateur (exigence des navigateurs). */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor = globalThis.AudioContext ?? (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;
    const master = ctx.createDynamicsCompressor();
    master.connect(ctx.destination);
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.impulse(3.2);
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    this.reverb.connect(wet).connect(master);
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = this.sfxVol;
    this.sfxBus.connect(master);
    this.sfxBus.connect(this.reverb);
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = this.musicVol * 0.5;
    this.musicBus.connect(master);
    this.musicBus.connect(this.reverb);
    this.startAmbient();
  }

  setVolumes(sfx: number, music: number) {
    this.sfxVol = sfx;
    this.musicVol = music;
    if (this.ctx && this.sfxBus && this.musicBus) {
      this.sfxBus.gain.setTargetAtTime(sfx, this.ctx.currentTime, 0.05);
      this.musicBus.gain.setTargetAtTime(music * 0.5, this.ctx.currentTime, 0.3);
    }
  }

  suspend(on: boolean) {
    if (!this.ctx) return;
    if (on) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  private impulse(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    return buf;
  }

  /** Déclic de verre quand une tuile tourne ; la hauteur suit la position. */
  tap(index: number) {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || this.sfxVol <= 0) return;
    const t = ctx.currentTime;
    const f = SCALE[index % 5] * 2;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.98, t + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.09, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g).connect(this.sfxBus);
    o.start(t);
    o.stop(t + 0.2);
    // Petit souffle filtré : le frottement du verre sur la pierre.
    const n = ctx.createBufferSource();
    const nb = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.05), ctx.sampleRate);
    const d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    n.buffer = nb;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2400;
    bp.Q.value = 1.4;
    const ng = ctx.createGain();
    ng.gain.value = 0.05;
    n.connect(bp).connect(ng).connect(this.sfxBus);
    n.start(t);
  }

  /** Clochette : un lotus éclot. */
  chime(step: number, delay = 0, gain = 0.16) {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || this.sfxVol <= 0) return;
    const t = ctx.currentTime + delay;
    const f = SCALE[((step % SCALE.length) + SCALE.length) % SCALE.length];
    for (const [ratio, amp, dec] of [[1, 1, 2.6], [2.76, 0.35, 1.2], [5.4, 0.12, 0.6], [2, 0.25, 1.8]] as const) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f * ratio;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain * amp, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      o.connect(g).connect(this.sfxBus);
      o.start(t);
      o.stop(t + dec + 0.05);
    }
  }

  /** Arpège de victoire. */
  win() {
    [0, 2, 4, 5, 7, 9].forEach((s, k) => this.chime(s, k * 0.14, 0.13));
  }

  /** Note grave et douce pour les menus. */
  soft() {
    this.chime(0, 0, 0.07);
  }

  private startAmbient() {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus || this.ambientOn) return;
    this.ambientOn = true;
    // Nappe : deux triangles désaccordés, filtrés, respirant lentement.
    const pad = ctx.createGain();
    pad.gain.value = 0.05;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    pad.connect(lp).connect(this.musicBus);
    for (const f of [73.42, 110.0, 146.83, 220.5]) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      o.detune.value = (Math.random() - 0.5) * 12;
      o.connect(pad);
      o.start();
    }
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.06;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.025;
    lfo.connect(lfoGain).connect(pad.gain);
    lfo.start();
    // Clapotis : bruit rose très filtré.
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.03;
      b1 = 0.96 * b1 + w * 0.2;
      d[i] = (b0 + b1) * 0.5;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 900;
    bp.Q.value = 0.6;
    const wg = ctx.createGain();
    wg.gain.value = 0.05;
    src.connect(bp).connect(wg).connect(this.musicBus);
    src.start();
    // Une clochette lointaine de temps en temps.
    const bell = () => {
      if (this.musicVol > 0) this.chime(Math.floor(Math.random() * 6), 0, 0.03 * this.musicVol);
      setTimeout(bell, 7000 + Math.random() * 9000);
    };
    setTimeout(bell, 5000);
  }
}
