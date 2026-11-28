/**
 * Son entièrement synthétisé (aucun fichier) : bruitages et musique
 * à pas programmés, un thème par niveau.
 */

interface Theme {
  bpm: number;
  root: number;
  scale: number[];
  bass: number[];
  lead: number[];
  swing: number;
}

const MINOR = [0, 3, 5, 7, 10, 12, 15];
const DORIAN = [0, 2, 3, 7, 9, 10, 12];

const THEMES: Record<string, Theme> = {
  titre: { bpm: 96, root: 45, scale: MINOR, bass: [0, -1, 0, 3, -1, 0, 5, 3], lead: [4, -1, 3, 2, -1, 1, 0, -1, 4, -1, 5, 4, 3, -1, 2, -1], swing: 0.1 },
  marche: { bpm: 118, root: 43, scale: DORIAN, bass: [0, 0, 3, 0, 5, 0, 3, 2], lead: [0, 2, 4, 2, 5, 4, 2, -1, 0, 2, 4, 5, 6, 5, 4, 2], swing: 0.16 },
  port: { bpm: 112, root: 40, scale: MINOR, bass: [0, -1, 0, 0, 3, -1, 2, 1], lead: [4, -1, 4, 3, 2, -1, 1, -1, 4, -1, 5, 4, 2, -1, 1, 0], swing: 0.08 },
  metro: { bpm: 132, root: 45, scale: MINOR, bass: [0, 0, 0, 3, 0, 0, 5, 4], lead: [6, 5, 4, 5, 4, 3, 2, 3, 6, 5, 4, 5, 6, -1, 4, -1], swing: 0 },
  chantier: { bpm: 124, root: 38, scale: MINOR, bass: [0, -1, 0, 3, 0, -1, 2, 1], lead: [0, -1, 2, -1, 3, 2, 0, -1, 4, -1, 3, -1, 2, 1, 0, -1], swing: 0.05 },
  club: { bpm: 126, root: 41, scale: DORIAN, bass: [0, 0, 0, 0, 3, 3, 4, 4], lead: [4, 4, -1, 4, 5, -1, 4, 2, 4, 4, -1, 4, 6, -1, 5, 4], swing: 0 },
  toit: { bpm: 138, root: 40, scale: MINOR, bass: [0, 0, 5, 0, 3, 0, 2, 1], lead: [4, 5, 6, 5, 4, 3, 4, -1, 6, 5, 4, 3, 2, 3, 4, -1], swing: 0 },
  boss: { bpm: 144, root: 39, scale: MINOR, bass: [0, 0, 1, 0, 0, 0, 1, 3], lead: [6, -1, 5, -1, 4, -1, 5, 6, 6, -1, 5, -1, 4, 3, 2, 1], swing: 0 },
  fin: { bpm: 90, root: 48, scale: [0, 2, 4, 7, 9, 12, 14], bass: [0, -1, 3, -1, 4, -1, 3, -1], lead: [4, 3, 2, -1, 4, 5, 4, -1, 2, 3, 4, 5, 6, -1, 5, -1], swing: 0.12 },
};

const midi = (n: number): number => 440 * Math.pow(2, (n - 69) / 12);

export class Audio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private theme: Theme | null = null;
  private step = 0;
  private nextT = 0;
  private timer: number | null = null;
  music = 0.6;
  sfx = 0.8;

  /** À appeler sur un geste de l'utilisateur (règle des navigateurs). */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.connect(this.ctx.destination);
    const comp = this.ctx.createDynamicsCompressor();
    comp.connect(this.master);
    this.musicBus = this.ctx.createGain();
    this.sfxBus = this.ctx.createGain();
    this.musicBus.connect(comp);
    this.sfxBus.connect(comp);
    this.setVolumes(this.music, this.sfx);
    const len = this.ctx.sampleRate;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  setVolumes(music: number, sfx: number): void {
    this.music = music;
    this.sfx = sfx;
    if (this.musicBus) this.musicBus.gain.value = music * 0.32;
    if (this.sfxBus) this.sfxBus.gain.value = sfx * 0.7;
  }

  suspend(on: boolean): void {
    if (!this.ctx) return;
    if (on) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, bus: GainNode | null, at?: number, slide?: number): void {
    if (!this.ctx || !bus) return;
    const t = at ?? this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(bus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private burst(dur: number, vol: number, freq: number, bus: GainNode | null, at?: number, q = 1, type: BiquadFilterType = 'bandpass'): void {
    if (!this.ctx || !bus || !this.noise) return;
    const t = at ?? this.ctx.currentTime;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(bus);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
  }

  play(name: string): void {
    if (!this.ctx) return;
    const b = this.sfxBus;
    switch (name) {
      case 'coup': this.burst(0.08, 0.7, 1800, b); this.tone(140, 0.08, 'sine', 0.6, b, undefined, 60); break;
      case 'coupLourd': this.burst(0.1, 0.8, 1200, b); this.tone(110, 0.12, 'sine', 0.8, b, undefined, 45); break;
      case 'lourd': this.burst(0.14, 0.9, 900, b); this.tone(90, 0.18, 'sine', 1, b, undefined, 35); break;
      case 'lame': this.burst(0.12, 0.6, 5000, b, undefined, 3); break;
      case 'metal': this.tone(880, 0.25, 'triangle', 0.3, b); this.tone(1320, 0.18, 'triangle', 0.2, b); this.burst(0.08, 0.5, 3000, b); break;
      case 'bois': this.tone(320, 0.06, 'square', 0.25, b, undefined, 160); this.burst(0.06, 0.4, 1500, b); break;
      case 'baton': this.tone(520, 0.05, 'triangle', 0.35, b, undefined, 300); this.burst(0.05, 0.5, 2500, b); break;
      case 'lancer': this.burst(0.18, 0.35, 800, b, undefined, 0.7, 'highpass'); break;
      case 'saut': this.tone(220, 0.12, 'sine', 0.2, b, undefined, 420); break;
      case 'saisie': this.tone(180, 0.08, 'square', 0.2, b); break;
      case 'special': this.tone(200, 0.35, 'sawtooth', 0.25, b, undefined, 900); this.burst(0.3, 0.3, 2000, b, undefined, 0.5); break;
      case 'rage': this.tone(60, 0.9, 'sawtooth', 0.6, b, undefined, 30); this.tone(120, 0.8, 'square', 0.25, b, undefined, 480); this.burst(0.8, 0.6, 400, b, undefined, 0.5, 'lowpass'); break;
      case 'seisme': this.tone(55, 0.5, 'sine', 1, b, undefined, 30); this.burst(0.5, 0.7, 200, b, undefined, 0.5, 'lowpass'); break;
      case 'zap': this.tone(900, 0.12, 'sawtooth', 0.2, b, undefined, 300); this.burst(0.1, 0.3, 6000, b, undefined, 4); break;
      case 'onde': this.tone(300, 0.4, 'sine', 0.4, b, undefined, 80); break;
      case 'foudre': this.burst(0.6, 1, 2500, b, undefined, 0.3, 'highpass'); this.tone(50, 0.6, 'sine', 0.8, b, undefined, 30); break;
      case 'pickup': this.tone(880, 0.08, 'square', 0.18, b); this.tone(1320, 0.12, 'square', 0.18, b, (this.ctx.currentTime + 0.07)); break;
      case 'break': this.burst(0.2, 0.7, 700, b); this.tone(160, 0.1, 'square', 0.2, b, undefined, 80); break;
      case 'verre': this.burst(0.25, 0.5, 6000, b, undefined, 2); this.tone(2400, 0.15, 'triangle', 0.1, b); break;
      case 'ko': this.tone(160, 0.5, 'sawtooth', 0.4, b, undefined, 40); break;
      case 'menu': this.tone(660, 0.05, 'square', 0.15, b); break;
      case 'valider': this.tone(660, 0.06, 'square', 0.18, b); this.tone(990, 0.1, 'square', 0.18, b, this.ctx.currentTime + 0.06); break;
      case 'go': this.tone(523, 0.1, 'square', 0.2, b); this.tone(784, 0.18, 'square', 0.2, b, this.ctx.currentTime + 0.1); break;
      default: break;
    }
  }

  /** Lance (ou change) le thème musical. */
  playMusic(key: string): void {
    if (!this.ctx) return;
    const th = THEMES[key] ?? THEMES.marche;
    if (th === this.theme) return;
    this.theme = th;
    this.step = 0;
    this.nextT = this.ctx.currentTime + 0.1;
    if (this.timer === null) this.timer = window.setInterval(() => this.schedule(), 50);
  }

  stopMusic(): void {
    this.theme = null;
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private schedule(): void {
    if (!this.ctx || !this.theme) return;
    const th = this.theme;
    const sixteenth = 60 / th.bpm / 4;
    const bus = this.musicBus;
    while (this.nextT < this.ctx.currentTime + 0.2) {
      const s = this.step % 16;
      const swing = s % 2 === 1 ? sixteenth * th.swing : 0;
      const t = this.nextT + swing;
      // Batterie.
      if (s % 4 === 0) this.tone(120, 0.16, 'sine', 0.9, bus, t, 40);
      if (s === 4 || s === 12) this.burst(0.14, 0.45, 1800, bus, t, 0.6);
      if (s % 2 === 0) this.burst(0.03, 0.18, 8000, bus, t, 1, 'highpass');
      if (s === 7 || s === 15) this.burst(0.03, 0.12, 8000, bus, t, 1, 'highpass');
      // Basse.
      if (s % 2 === 0) {
        const deg = th.bass[(s / 2) % th.bass.length];
        if (deg >= 0) this.tone(midi(th.root + th.scale[deg % th.scale.length] - 12), sixteenth * 1.8, 'sawtooth', 0.35, bus, t);
      }
      // Mélodie (une mesure sur deux pour respirer).
      const bar = Math.floor(this.step / 16);
      if (bar % 4 !== 3) {
        const ld = th.lead[s % th.lead.length];
        if (ld >= 0 && s % 2 === 0) this.tone(midi(th.root + 12 + th.scale[ld % th.scale.length]), sixteenth * 1.6, 'square', 0.09, bus, t);
      }
      // Nappe à chaque mesure.
      if (s === 0) {
        for (const iv of [0, 3, 7]) this.tone(midi(th.root + iv), sixteenth * 15, 'triangle', 0.06, bus, t);
      }
      this.nextT += sixteenth;
      this.step++;
    }
  }
}
