import type { Fx } from "./mini";

/** Every sound is made here, so there are no files to load. */
export class Audio {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private muted = true;
  private noise: AudioBuffer | null = null;

  setMuted(m: boolean) {
    this.muted = m;
    if (!m) this.wake();
  }

  wake() {
    if (this.muted) return;
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext();
        this.out = this.ctx.createGain();
        this.out.gain.value = 0.5;
        this.out.connect(this.ctx.destination);
        const b = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
        const d = b.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        this.noise = b;
      }
      if (this.ctx.state === "suspended") void this.ctx.resume();
    } catch {
      this.ctx = null;
    }
  }

  private tone(from: number, to: number, at: number, len: number, vol: number, type: OscillatorType = "sine") {
    const c = this.ctx;
    if (this.muted || !c || !this.out) return;
    const t = c.currentTime + at;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.012, len / 3));
    g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + len + 0.02);
  }

  private hiss(freq: number, at: number, len: number, vol: number, q = 1) {
    const c = this.ctx;
    if (this.muted || !c || !this.out || !this.noise) return;
    const t = c.currentTime + at;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    s.connect(f).connect(g).connect(this.out);
    s.start(t, Math.random() * 0.5);
    s.stop(t + len + 0.02);
  }

  private chord(notes: number[], gap: number, len: number, vol: number) {
    notes.forEach((f, i) => this.tone(f, f, i * gap, len, vol, "triangle"));
  }

  fx(f: Fx) {
    if (f === "tick") { this.hiss(3600, 0, 0.03, 0.4, 3); this.tone(900, 700, 0, 0.03, 0.05, "square"); }
    else if (f === "good") this.chord([523, 659, 784, 1047], 0.08, 0.3, 0.12);
    else if (f === "bad") this.tone(260, 180, 0, 0.22, 0.13, "triangle");
    else if (f === "scrub") this.hiss(4200, 0, 0.09, 0.13, 1.4);
    else if (f === "knock") { this.tone(180, 90, 0, 0.09, 0.4, "triangle"); this.hiss(2400, 0, 0.04, 0.4, 2); }
    else if (f === "splash") this.hiss(1800, 0, 0.35, 0.3, 0.6);
    else if (f === "spray") this.hiss(6000, 0, 0.18, 0.14, 0.6);
    else if (f === "snap") { this.tone(700, 1100, 0, 0.07, 0.13, "triangle"); this.hiss(3000, 0, 0.02, 0.4, 3); }
    else if (f === "zap") for (let i = 0; i < 4; i++) this.tone(110 + i * 23, 90, i * 0.04, 0.04, 0.09, "sawtooth");
    else if (f === "squeak") { this.tone(2600, 3400, 0, 0.07, 0.09); this.tone(3200, 2500, 0.09, 0.08, 0.08); }
    else if (f === "buzz") this.tone(240, 420, 0, 0.24, 0.05, "sawtooth");
    else if (f === "rip") this.hiss(2400, 0, 0.14, 0.24, 0.7);
    else if (f === "roll") this.hiss(1100, 0, 0.16, 0.14, 0.9);
    else if (f === "mow") { this.tone(95, 105, 0, 0.17, 0.09, "sawtooth"); this.hiss(1500, 0, 0.14, 0.1, 0.8); }
    else if (f === "plunge") { this.tone(140, 330, 0, 0.16, 0.3); this.hiss(900, 0.05, 0.2, 0.25, 0.8); }
  }
  tap() { this.tone(560, 760, 0, 0.05, 0.08, "triangle"); }
  coins() { this.tone(1320, 1320, 0, 0.09, 0.09, "triangle"); this.tone(1760, 1760, 0.08, 0.22, 0.09, "triangle"); }
  spend() { this.tone(880, 660, 0, 0.12, 0.09, "triangle"); }
  notice() { this.tone(587, 587, 0, 0.14, 0.1, "triangle"); this.tone(440, 440, 0.14, 0.2, 0.1, "triangle"); }
  alarm() { for (let i = 0; i < 3; i++) this.tone(1900, 1900, i * 0.2, 0.12, 0.08, "square"); }
  cheer() { this.chord([523, 659, 784, 1047, 1319, 1568], 0.09, 0.5, 0.12); }
  purr() { for (let i = 0; i < 12; i++) this.tone(58, 44, i * 0.07, 0.06, 0.24, "triangle"); }
  light() { this.hiss(4800, 0, 0.02, 0.6, 3); }
}
