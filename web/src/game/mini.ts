/** The repair games. Each one plays in a box 360 wide and 360 high. */
import { box, drawFire, drawMouse, drawWasp, drop, floorTiles, grain, mix, oval, pattern, type Pen, poly, ring, wire } from "./art";
import { KINDS, type KindId, type MiniKind, type Skin, TOOLS, type ToolId, wallOf } from "./data";

export const SIZE = 360;
export type Fx = "tick" | "good" | "bad" | "scrub" | "knock" | "splash" | "spray" | "snap" | "zap" | "squeak" | "buzz" | "rip" | "roll" | "mow" | "plunge";
export interface Setup { skin: Skin; tool: boolean; wall?: string; to?: string; hard?: number; rnd?: () => number }

const HELP: Record<Skin, string> = {
  tap: "Drag round each nut, the way the arrow goes, until it's tight.",
  burst: "Drag round each nut, the way the arrow goes. Shut the water off!",
  plunger: "Tap when the marker is in the green.",
  hammer: "Tap when the marker is in the green to hit the nail.",
  roof: "Drag each tile to the gap it fits.",
  glass: "Drag each piece of glass to its place.",
  fence: "Drag each board to the gap it fits.",
  mouse: "Tap each mouse to catch it.",
  wasp: "Tap each wasp to shoo it away.",
  mess: "Rub the floor until it shines.",
  mould: "Scrub all the mould off.",
  crack: "Rub filler all along the crack.",
  lawn: "Drag the mower over all the long grass.",
  gutter: "Rub the leaves out of the gutter.",
  paint: "Roll the new paint over the whole wall.",
  strip: "Rub to scrape off all the old wallpaper.",
  wires: "Drag each wire to the socket with the same shape.",
  boiler: "Tap the pipes to turn them. Join the water to the boiler.",
  fire: "Hold your finger on the flames until they go out.",
  parts: "Tap a part to test it. Tap a red one to take it out.",
};
/** Seconds for three stars. */
const PAR: Record<MiniKind, number> = { turn: 16, wires: 14, timing: 14, pipes: 30, place: 17, catch: 15, rub: 19, fire: 13, parts: 20 };

export abstract class Mini {
  abstract readonly kind: MiniKind;
  /** The colour round the box. */
  bg = "#2d4650";
  progress = 0;
  errors = 0;
  time = 0;
  done = false;
  help: string;
  fx: (f: Fx) => void = () => {};
  protected shake = 0;
  protected rnd: () => number;
  protected px = 180;
  protected py = 180;
  protected held = false;
  constructor(readonly set: Setup) {
    this.help = HELP[set.skin];
    this.rnd = set.rnd ?? Math.random;
  }
  get stars() {
    const par = PAR[this.kind] * (this.set.hard ?? 1);
    const slow = this.time > par * 2.2 ? 2 : this.time > par ? 1 : 0;
    return Math.max(1, 3 - slow - (this.errors > 5 ? 2 : this.errors > 2 ? 1 : 0));
  }
  down(x: number, y: number) { this.held = true; this.px = x; this.py = y; this.press(x, y); }
  move(x: number, y: number) { const [a, b] = [this.px, this.py]; this.px = x; this.py = y; if (this.held) this.drag(x, y, a, b); }
  up() { if (this.held) { this.held = false; this.drop(); } }
  tick(dt: number) { if (!this.done) { this.time += dt; this.step(dt); } this.shake = Math.max(0, this.shake - dt * 3); }
  protected press(_x: number, _y: number) {}
  protected drag(_x: number, _y: number, _fx: number, _fy: number) {}
  protected drop() {}
  protected step(_dt: number) {}
  /** Space on a keyboard. */
  key() { this.down(this.px, this.py); this.up(); }
  protected wrong(f: Fx = "bad") { this.errors++; this.shake = 1; this.fx(f); }
  protected finish() { if (!this.done) { this.done = true; this.progress = 1; this.held = false; this.fx("good"); } }
  protected jog(g: Pen) { if (this.shake) g.translate(Math.sin(this.shake * 40) * 5 * this.shake, 0); }
  abstract draw(g: Pen, t: number): void;
}

// ---- tighten the nuts -----------------------------------------------------

class Turn extends Mini {
  readonly kind = "turn";
  nuts: { x: number; y: number; a: number }[];
  private on = 0;
  private need: number;
  private tick0 = 0;
  constructor(s: Setup) {
    super(s);
    this.bg = "#37616b";
    this.nuts = s.skin === "burst" ? [{ x: 84, y: 200, a: 0 }, { x: 180, y: 200, a: 0 }, { x: 276, y: 200, a: 0 }] : [{ x: 116, y: 210, a: 0 }, { x: 244, y: 210, a: 0 }];
    this.need = (s.skin === "burst" ? 2 : 2.4) * (s.tool ? 0.5 : 1) * 6.283;
  }
  private near(x: number, y: number) {
    let best = this.on;
    let d = 1e9;
    this.nuts.forEach((n, i) => { const e = Math.hypot(n.x - x, n.y - y) + (n.a >= 1 ? 200 : 0); if (e < d) { d = e; best = i; } });
    return best;
  }
  private add(rad: number) {
    const n = this.nuts[this.on]!;
    if (n.a >= 1 || rad <= 0) return;
    n.a = Math.min(1, n.a + rad / this.need);
    this.tick0 += rad;
    if (this.tick0 > 0.7) { this.tick0 = 0; this.fx("tick"); }
    if (n.a >= 1) this.fx("snap");
    this.progress = this.nuts.reduce((k, m) => k + m.a, 0) / this.nuts.length;
    if (this.nuts.every((m) => m.a >= 1)) this.finish();
  }
  protected override press(x: number, y: number) { this.on = this.near(x, y); this.add(0.35); }
  protected override drag(x: number, y: number, fx: number, fy: number) {
    const n = this.nuts[this.on]!;
    let d = Math.atan2(y - n.y, x - n.x) - Math.atan2(fy - n.y, fx - n.x);
    if (d > Math.PI) d -= 6.283;
    if (d < -Math.PI) d += 6.283;
    if (Math.hypot(x - n.x, y - n.y) > 9) this.add(Math.min(d, 1));
  }
  draw(g: Pen, t: number) {
    pattern(g, 0, 0, SIZE, SIZE, "#d3e6e8", "#a9c9cf", "tile");
    const left = 1 - this.progress;
    const burst = this.set.skin === "burst";
    if (burst) {
      box(g, -10, 176, 380, 48, 6, "#b9783f"); box(g, -10, 182, 380, 9, 4, "#d9a066");
      if (left > 0) for (let i = 0; i < 46; i++) { const n = this.nuts[i % 3]!; if (n.a >= 1) continue; const k = (grain(i) + t * 1.7) % 1; const a = -2.6 + grain(i + 5) * 2.1; const v = (110 + grain(i + 9) * 90) * (1 - n.a * 0.7); drop(g, n.x + Math.cos(a) * v * k, 196 + Math.sin(a) * v * k + 260 * k * k, 4.500); }
      box(g, 0, 360 - 60 * left, 360, 70, 0, "rgba(80,160,205,.55)");
    } else {
      box(g, 0, 286, 360, 74, 0, "#f7f4ec"); box(g, 60, 292, 240, 74, 30, "#c9d5da"); box(g, 74, 300, 212, 70, 24, "#a7b8c0");
      wire(g, [116, 280, 116, 210, 244, 210, 244, 280], "#8d9ba4", 30); wire(g, [116, 206, 244, 206], "#c3ced5", 8);
      wire(g, [180, 200, 180, 92], "#8d9ba4", 28); g.strokeStyle = "#8d9ba4"; g.lineWidth = 28; g.beginPath(); g.arc(206, 92, 26, Math.PI, 0.1); g.stroke(); box(g, 217, 88, 30, 30, 4, "#7d8b94");
      if (left > 0) { const n = left > 0.5 ? 2 : 1; for (let i = 0; i < n; i++) { const k = ((t * 1.2 + i / n) % 1) ** 2; drop(g, 232, 124 + k * 190, 6); } }
    }
    this.nuts.forEach((n, i) => {
      const r = 27;
      const turn = n.a * this.need;
      g.save(); g.translate(n.x, n.y); g.rotate(turn);
      if (i === this.on && !this.done) { box(g, 18, -11, 84, 22, 8, "#c23a2e"); box(g, 22, -5, 74, 6, 3, "#e57466"); ring(g, 0, 0, 31, "#5a666f", 11, -0.8, 0.8 + 4); }
      const pts: number[] = []; for (let k = 0; k < 6; k++) pts.push(Math.cos(k * 1.047) * r, Math.sin(k * 1.047) * r);
      poly(g, pts, n.a >= 1 ? "#5fb86f" : "#dfb35a"); oval(g, 0, 0, 13, 13, n.a >= 1 ? "#3f8f50" : "#a87c2e");
      g.restore();
      ring(g, n.x, n.y, 46, "rgba(28,43,48,.25)", 6, -1.57, 4.72);
      if (n.a > 0) ring(g, n.x, n.y, 46, n.a >= 1 ? "#2f8a4c" : "#17687a", 6, -1.57, -1.57 + n.a * 6.283);
      if (n.a < 1 && (i !== this.on || !this.held)) { const a = t * 2.4; ring(g, n.x, n.y, 60, "#ffffff", 5, a, a + 1.2); const e = a + 1.35; g.save(); g.translate(n.x + Math.cos(e) * 60, n.y + Math.sin(e) * 60); g.rotate(e + 1.57); poly(g, [-10, 3, 0, -13, 10, 3], "#ffffff"); g.restore(); }
    });
  }
}

// ---- match the wires -------------------------------------------------------

const WIRE = ["#e2574c", "#3f86c6", "#e9b13b", "#4aa564", "#8a5bc0"];
const sign = (g: Pen, i: number, x: number, y: number, r: number, c: string) => {
  if (i === 0) oval(g, x, y, r, r, c);
  if (i === 1) box(g, x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8, 1, c);
  if (i === 2) poly(g, [x, y - r * 1.1, x + r * 1.1, y + r * 0.8, x - r * 1.1, y + r * 0.8], c);
  if (i === 3) poly(g, [x, y - r * 1.2, x + r * 1.2, y, x, y + r * 1.2, x - r * 1.2, y], c);
  if (i === 4) { box(g, x - r, y - r * 0.36, r * 2, r * 0.72, 0, c); box(g, x - r * 0.36, y - r, r * 0.72, r * 2, 0, c); }
};
const shuffle = <T,>(a: T[], rnd: () => number) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; } return a; };

class Wires extends Mini {
  readonly kind = "wires";
  left: number[];
  right: number[];
  joined = new Set<number>();
  private pick = -1;
  constructor(s: Setup) {
    super(s);
    this.bg = "#4a4f57";
    this.left = shuffle([0, 1, 2, 3, 4], this.rnd);
    do this.right = shuffle([0, 1, 2, 3, 4], this.rnd); while (this.right.every((v, i) => v === this.left[i]));
  }
  row = (i: number) => 66 + i * 58;
  protected override press(x: number, y: number) {
    const i = this.left.findIndex((_, k) => Math.abs(this.row(k) - y) < 29);
    if (x < 170 && i >= 0 && !this.joined.has(this.left[i]!)) { this.pick = this.left[i]!; this.fx("tick"); }
  }
  protected override drop() {
    if (this.pick < 0) return;
    const i = this.right.findIndex((_, k) => Math.abs(this.row(k) - this.py) < 32);
    if (this.px > 215 && i >= 0) {
      if (this.right[i] === this.pick) { this.joined.add(this.pick); this.fx("snap"); this.progress = this.joined.size / 5; if (this.joined.size === 5) this.finish(); }
      else if (!this.joined.has(this.right[i]!)) this.wrong("zap");
    }
    this.pick = -1;
  }
  override key() {}
  draw(g: Pen, t: number) {
    box(g, 0, 0, SIZE, SIZE, 18, "#5d646d");
    box(g, 14, 14, 332, 332, 12, "#2c3138");
    for (const [x, y] of [[26, 26], [334, 26], [26, 334], [334, 334]] as const) { oval(g, x, y, 6, 6, "#8d96a0"); wire(g, [x - 3, y - 3, x + 3, y + 3], "#4a4f57", 2); }
    this.jog(g);
    this.left.forEach((v, i) => { const y = this.row(i); box(g, 24, y - 20, 58, 40, 6, "#eceff1"); sign(g, v, 44, y, 9, WIRE[v]!); box(g, 66, y - 7, 22, 14, 3, WIRE[v]!); if (!this.joined.has(v) && this.pick !== v) { wire(g, [86, y, 104, y + 4, 116, y - 3], WIRE[v]!, 9); wire(g, [116, y - 3, 126, y - 5], "#f0b36a", 4); } });
    this.right.forEach((v, i) => { const y = this.row(i); box(g, 278, y - 20, 58, 40, 6, "#eceff1"); sign(g, v, 316, y, 9, WIRE[v]!); oval(g, 286, y, 9, 9, "#20242a"); if (this.set.tool && this.pick === v) ring(g, 286, y, 17 + Math.sin(t * 8) * 2, "#7df08f", 4); });
    const line = (v: number, x: number, y: number) => { const y0 = this.row(this.left.indexOf(v)); g.strokeStyle = WIRE[v]!; g.lineWidth = 10; g.lineCap = "round"; g.beginPath(); g.moveTo(86, y0); g.bezierCurveTo(170, y0 + 18, x - 80, y + 18, x, y); g.stroke(); g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 2.5; g.stroke(); };
    for (const v of this.joined) line(v, 284, this.row(this.right.indexOf(v)));
    if (this.pick >= 0) line(this.pick, this.px, this.py);
    if (this.done) { oval(g, 180, 30, 16, 16, "#ffe27a"); ring(g, 180, 30, 23, "rgba(255,226,122,.5)", 6); }
    if (this.shake > 0.3) for (let i = 0; i < 6; i++) { const a = i + t * 20; wire(g, [this.px + Math.cos(a) * 8, this.py + Math.sin(a) * 8, this.px + Math.cos(a) * 26, this.py + Math.sin(a) * 26], "#ffe45c", 3); }
  }
}

// ---- hit the green --------------------------------------------------------

class Timing extends Mini {
  readonly kind = "timing";
  hits = 0;
  need: number;
  at = 0;
  private go = 0;
  green = 0.5;
  private act = 0;
  constructor(s: Setup) {
    super(s);
    this.bg = s.skin === "hammer" ? "#6d4a30" : "#37616b";
    this.need = s.skin === "hammer" ? 6 : 5;
  }
  get width() { return (this.set.tool ? 0.34 : 0.22) - this.hits * 0.012; }
  protected override step(dt: number) { this.go += dt * (1.15 + this.hits * 0.13); this.at = 0.5 - Math.cos(this.go * 2.1) * 0.5; this.act = Math.max(0, this.act - dt * 4); }
  protected override press() {
    this.act = 1;
    if (Math.abs(this.at - this.green) < this.width / 2 + 0.015) {
      this.hits++;
      this.fx(this.set.skin === "hammer" ? "knock" : "plunge");
      this.progress = this.hits / this.need;
      this.green = 0.2 + this.rnd() * 0.6;
      if (this.hits >= this.need) this.finish();
    } else this.wrong();
  }
  draw(g: Pen, t: number) {
    const push = Math.sin(this.act * Math.PI);
    g.save();
    this.jog(g);
    if (this.set.skin === "hammer") {
      floorTiles(g, 0, 0, SIZE, SIZE, "#b98549", "#8a5a34", "board");
      const lift = (1 - this.progress) * 26;
      poly(g, [20, 206, 340, 206 - lift, 340, 244 - lift, 20, 246], "#d5a066"); poly(g, [20, 246, 340, 244 - lift, 340, 254, 20, 254], "#3b2617");
      for (let i = 0; i < 3; i++) { const n = Math.max(0, Math.min(2, this.hits - i * 2)); const x = 90 + i * 90; const y = 214 - (i * lift) / 3 - lift / 4; const out = (2 - n) * 19 + 3; box(g, x - 3, y - out, 6, out, 1, "#aab4bd"); oval(g, x, y - out, 10, 4, "#cfd7dd"); }
      const x = 90 + Math.min(2, Math.floor(this.hits / 2)) * 90;
      g.save(); g.translate(x + 96, 176); g.rotate(-0.12 - (1 - push) * 0.6 + push * 0.14); box(g, -78, -8, 118, 16, 6, "#c8684a"); box(g, -108, -34, 36, 62, 6, "#5a666f"); box(g, -108, 14, 36, 15, 4, "#8d9ba4"); g.restore();
    } else {
      pattern(g, 0, 0, SIZE, SIZE, "#d3e6e8", "#a9c9cf", "tile");
      box(g, 28, 176, 304, 90, 44, "#ffffff"); oval(g, 180, 200, 128, 42, "#dbe5e9");
      const k = 1 - this.progress; oval(g, 180, 206 + this.progress * 6, 112 - this.progress * 22, 33 - this.progress * 9, mix("#6fbfe0", "#76754a", k));
      for (let i = 0; i < 5; i++) if (k > 0) oval(g, 100 + i * 38, 204 + Math.sin(t * 2 + i) * 5, 7 * k, 5 * k, "#8f8d5b");
      const y = 128 + push * 40;
      box(g, 172, y - 110, 16, 120, 6, "#c08a4e"); g.fillStyle = "#c23a2e"; g.beginPath(); g.moveTo(148, y + 48 - push * 16); g.quadraticCurveTo(148 - push * 14, y + 4, 180, y + 2); g.quadraticCurveTo(212 + push * 14, y + 4, 212, y + 48 - push * 16); g.fill(); oval(g, 180, y + 48 - push * 16, 32 + push * 8, 8, "#8f2a21");
      if (push > 0.4) for (let i = 0; i < 8; i++) drop(g, 180 + (i - 3.5) * 24, 180 - push * 34 - grain(i) * 20, 5);
    }
    g.restore();
    box(g, 24, 300, 312, 40, 20, "#1c2b30");
    box(g, 30, 306, 300, 28, 14, "#e8a193");
    const w = this.width * 284;
    box(g, 38 + this.green * 284 - w / 2, 306, w, 28, 6, "#3fae62");
    box(g, 34 + this.at * 284, 298, 8, 44, 4, "#ffffff");
  }
}

// ---- turn the pipes --------------------------------------------------------

/** Each tile is a set of open sides: 1 up, 2 right, 4 down, 8 left. */
const spin = (s: number) => ((s << 1) & 15) | (s >> 3);
class Pipes extends Mini {
  readonly kind = "pipes";
  n = 4;
  tiles: number[] = [];
  way: number[] = [];
  private turn: number[] = [];
  constructor(s: Setup) {
    super(s);
    this.bg = "#4b4440";
    this.build();
  }
  private build() {
    const n = this.n;
    // A wandering path from the top left to the bottom right that can always be joined up.
    let path: number[] = [];
    const seen = new Set<number>();
    const walk = (c: number): boolean => {
      seen.add(c);
      path.push(c);
      if (c === n * n - 1) return true;
      const [x, y] = [c % n, Math.floor(c / n)];
      const next = shuffle([y > 0 ? c - n : -1, x < n - 1 ? c + 1 : -1, y < n - 1 ? c + n : -1, x > 0 ? c - 1 : -1].filter((k) => k >= 0 && !seen.has(k)), this.rnd);
      for (const k of next) if (walk(k)) return true;
      path.pop();
      return false;
    };
    do { path = []; seen.clear(); walk(0); } while (path.length > 11);
    this.way = path;
    this.tiles = Array.from({ length: n * n }, () => (this.rnd() < 0.5 ? 5 : 3));
    path.forEach((c, i) => {
      const side = (a: number, b: number) => (b === a - n ? 1 : b === a + 1 ? 2 : b === a + n ? 4 : 8);
      this.tiles[c] = (i ? side(c, path[i - 1]!) : 8) | (i < path.length - 1 ? side(c, path[i + 1]!) : 2);
    });
    this.turn = this.tiles.map(() => 0);
    do this.tiles = this.tiles.map((v) => { for (let k = Math.floor(this.rnd() * 4); k > 0; k--) v = spin(v); return v; }); while (this.flow().end);
  }
  flow() {
    const got: number[] = [];
    let c = 0;
    let from = 8;
    while (true) {
      const t = this.tiles[c]!;
      if (!(t & from) || got.includes(c)) return { got, end: false };
      got.push(c);
      const out = t & ~from;
      const [x, y] = [c % this.n, Math.floor(c / this.n)];
      if (c === this.n * this.n - 1 && out === 2) return { got, end: true };
      if (out === 1 && y > 0) { c -= this.n; from = 4; } else if (out === 2 && x < this.n - 1) { c++; from = 8; } else if (out === 4 && y < this.n - 1) { c += this.n; from = 1; } else if (out === 8 && x > 0) { c--; from = 2; } else return { got, end: false };
    }
  }
  protected override step(dt: number) { this.turn = this.turn.map((v) => Math.max(0, v - dt * 7)); }
  protected override press(x: number, y: number) {
    const i = Math.floor((x - 40) / 70);
    const j = Math.floor((y - 40) / 70);
    if (i < 0 || j < 0 || i >= this.n || j >= this.n) return;
    const c = j * this.n + i;
    this.tiles[c] = spin(this.tiles[c]!);
    this.turn[c] = 1;
    this.fx("tick");
    const f = this.flow();
    this.progress = Math.min(0.95, f.got.length / this.way.length);
    if (f.end) this.finish();
  }
  override key() {}
  draw(g: Pen, t: number) {
    box(g, 0, 0, SIZE, SIZE, 16, "#6b605a");
    box(g, 32, 32, 296, 296, 8, "#3a3431");
    const { got } = this.flow();
    box(g, 0, 62, 42, 26, 4, "#5fb2e0"); drop(g, 16, 78, 7, "#ffffff");
    box(g, 318, 272, 42, 26, 4, this.done ? "#5fb2e0" : "#8a7f78"); drawFire(g, 343, 262, 18, this.done ? t : 0);
    for (let c = 0; c < 16; c++) {
      const x = 40 + (c % 4) * 70;
      const y = 40 + Math.floor(c / 4) * 70;
      box(g, x + 2, y + 2, 66, 66, 6, this.set.tool && this.way.includes(c) ? "#6f6a4d" : "#544b46");
      g.save(); g.translate(x + 35, y + 35); g.rotate(-this.turn[c]! * 1.5708);
      const s = this.tiles[c]!;
      const on = got.includes(c);
      for (const [w, col] of [[26, on ? "#2f7fa8" : "#a56a35"], [17, on ? "#6fc3ea" : "#d69a5c"]] as const) {
        g.strokeStyle = col; g.lineWidth = w; g.lineCap = "butt"; g.lineJoin = "round";
        const d = [[0, -34], [34, 0], [0, 34], [-34, 0]].filter((_, k) => s & (1 << k));
        g.beginPath(); g.moveTo(d[0]![0]!, d[0]![1]!); g.lineTo(0, 0); g.lineTo(d[1]![0]!, d[1]![1]!); g.stroke();
      }
      g.restore();
    }
  }
}

// ---- put the pieces in ------------------------------------------------------

interface Piece { shape: number[]; tx: number; ty: number; x: number; y: number; colour: string; in: boolean }
class Place extends Mini {
  readonly kind = "place";
  pieces: Piece[] = [];
  private held0: Piece | null = null;
  private dx = 0;
  private dy = 0;
  constructor(s: Setup) {
    super(s);
    const put = (shape: number[], tx: number, ty: number, colour: string) => this.pieces.push({ shape, tx, ty, x: 0, y: 0, colour, in: false });
    if (s.skin === "roof") {
      this.bg = "#6b3a2d";
      const tile = (w: number, h: number) => [-w / 2, -h / 2, w / 2, -h / 2, w / 2, h / 4, w / 4, h / 2, -w / 4, h / 2, -w / 2, h / 4];
      put(tile(56, 64), 74, 76, "#c8684a"); put(tile(92, 64), 196, 76, "#b9583c"); put(tile(74, 64), 118, 152, "#d17a5c"); put(tile(108, 64), 246, 152, "#c05f44");
    } else if (s.skin === "fence") {
      this.bg = "#5d8a45";
      const board = (h: number, w = 38) => [-w / 2, h / 2, -w / 2, -h / 2 + 16, 0, -h / 2, w / 2, -h / 2 + 16, w / 2, h / 2];
      [128, 92, 146, 110].forEach((h, i) => put(board(h), 84 + i * 64, 196 - h / 2, ["#c9a06a", "#b98b55", "#d5ad78", "#c09560"][i]!));
    } else {
      this.bg = "#5b7f92";
      // One pane, 200 by 160, broken into five pieces round a point.
      const [x, y, w, h] = [80, 26, 200, 160];
      const m = [x + 88, y + 74];
      const rim = [[x, y], [x + 120, y], [x + w, y + 40], [x + w, y + h], [x + 74, y + h], [x, y + 96]];
      const cut = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5, 0]];
      cut.forEach((c, i) => {
        const p = [m, ...c.map((k) => rim[k]!)];
        const cx = p.reduce((a, q) => a + q[0]!, 0) / p.length;
        const cy = p.reduce((a, q) => a + q[1]!, 0) / p.length;
        put(p.flatMap((q) => [q[0]! - cx, q[1]! - cy]), cx, cy, ["#bfe3f0", "#a9d6e8", "#cdeaf4", "#b4dcec", "#c5e6f1"][i]!);
      });
    }
    const n = this.pieces.length;
    shuffle(this.pieces.map((_, i) => i), this.rnd).forEach((slot, i) => { const p = this.pieces[i]!; p.x = 46 + ((slot + 0.5) * 268) / n; p.y = 288 + (slot % 2 ? 12 : -10); });
  }
  protected override press(x: number, y: number) {
    let best: Piece | null = null;
    let d = 62;
    for (const p of this.pieces) if (!p.in) { const e = Math.hypot(p.x - x, p.y - y); if (e < d) { d = e; best = p; } }
    if (!best) return;
    this.held0 = best;
    this.dx = best.x - x;
    this.dy = best.y - y - 14;
    best.y -= 14;
    this.fx("tick");
  }
  protected override drag(x: number, y: number) { if (this.held0) { this.held0.x = Math.max(10, Math.min(350, x + this.dx)); this.held0.y = Math.max(10, Math.min(345, y + this.dy)); } }
  protected override drop() {
    const p = this.held0;
    this.held0 = null;
    if (!p) return;
    if (Math.hypot(p.x - p.tx, p.y - p.ty) < (this.set.tool ? 56 : 32)) {
      p.x = p.tx; p.y = p.ty; p.in = true;
      this.fx("snap");
      this.progress = this.pieces.filter((q) => q.in).length / this.pieces.length;
      if (this.pieces.every((q) => q.in)) this.finish();
    } else if (p.y < 236) this.wrong();
  }
  override key() {}
  draw(g: Pen) {
    const s = this.set.skin;
    if (s === "roof") {
      box(g, 0, 0, SIZE, 236, 0, "#a4553f");
      for (let j = 0; j < 4; j++) for (let i = -1; i < 8; i++) box(g, i * 52 + (j % 2) * 26, j * 58 + 4, 49, 60, 9, (i + j) % 3 ? "#a9573f" : "#994a35");
      box(g, 0, 232, SIZE, 128, 0, "#6b4a30");
    } else if (s === "fence") {
      box(g, 0, 0, SIZE, 150, 0, "#a9d4ea"); oval(g, 90, 150, 170, 44, "#8cc06a"); oval(g, 290, 152, 150, 34, "#7fb45d");
      box(g, 0, 148, SIZE, 212, 0, "#7dbb5b"); box(g, 0, 236, SIZE, 124, 0, "#69a64b");
      for (const y of [104, 160]) box(g, 0, y, SIZE, 13, 2, "#8a6a42");
      for (const x of [20, 340]) poly(g, [x - 19, 196, x - 19, 84, x, 68, x + 19, 84, x + 19, 196], "#c9a06a");
    } else {
      pattern(g, 0, 0, SIZE, 236, "#f3e6cc", "#e6d3ad", "plain"); box(g, 0, 232, SIZE, 128, 0, "#cf9d63");
      box(g, 66, 12, 228, 188, 5, "#ffffff"); box(g, 80, 26, 200, 160, 0, "#6fb9e6"); g.save(); g.beginPath(); g.rect(80, 26, 200, 160); g.clip(); oval(g, 140, 196, 110, 34, "#78a85c"); g.restore(); box(g, 80, 186, 200, 14, 0, "#ffffff"); box(g, 52, 198, 256, 13, 3, "#dfd6c4");
    }
    this.jog(g);
    for (const p of this.pieces) if (!p.in) {
      g.save(); g.translate(p.tx, p.ty);
      if (s !== "glass") poly(g, p.shape, s === "roof" ? "#3b2a20" : "rgba(60,40,20,.3)");
      g.setLineDash([6, 6]);
      wire(g, [...p.shape, p.shape[0]!, p.shape[1]!], s === "glass" ? "#1c2b30" : "#ffffff", 2.500);
      g.setLineDash([]); g.restore();
    }
    for (const p of [...this.pieces].sort((a, b) => Number(b.in) - Number(a.in) || Number(a === this.held0) - Number(b === this.held0))) {
      g.save(); g.translate(p.x, p.y);
      if (!p.in) { g.save(); g.translate(4, 7); poly(g, p.shape, "rgba(0,0,0,.25)"); g.restore(); }
      poly(g, p.shape, p.colour);
      wire(g, [...p.shape, p.shape[0]!, p.shape[1]!], s === "glass" ? "#ffffff" : "rgba(60,30,14,.55)", 2);
      if (s === "glass" && !(this.done)) { const [a, b] = [p.shape[0]! * 0.4, p.shape[1]! * 0.4]; wire(g, [a - 8, b + 8, a + 8, b - 8], "#ffffff", 3); }
      if (s === "fence") { oval(g, 0, p.shape[1]! - 26, 3, 3, "#6b4a30"); }
      g.restore();
    }
  }
}

// ---- catch them ------------------------------------------------------------

class Catch extends Mini {
  readonly kind = "catch";
  bugs: { x: number; y: number; vx: number; vy: number; wait: number; out: number }[];
  private pops: { x: number; y: number; k: number; hit: boolean }[] = [];
  private total: number;
  constructor(s: Setup) {
    super(s);
    const wasp = s.skin === "wasp";
    this.bg = wasp ? "#5d8a45" : "#7a5638";
    this.total = wasp ? 7 : 4;
    this.bugs = Array.from({ length: this.total }, (_, i) => ({ x: 60 + this.rnd() * 240, y: 110 + this.rnd() * 200, vx: 0, vy: 0, wait: i * 0.3, out: 0 }));
  }
  protected override step(dt: number) {
    const wasp = this.set.skin === "wasp";
    for (const b of this.bugs) {
      if (b.out) { b.out += dt; continue; }
      b.wait -= dt;
      if (b.wait <= 0) {
        const a = this.rnd() * 6.283;
        const v = (wasp ? 110 : 145) * (0.7 + this.rnd() * 0.6);
        const rest = !wasp && this.rnd() < 0.42;
        b.vx = rest ? 0 : Math.cos(a) * v;
        b.vy = rest ? 0 : Math.sin(a) * v * (wasp ? 1 : 0.6);
        b.wait = rest ? 0.5 + this.rnd() * 0.6 : 0.4 + this.rnd() * 0.9;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < 30 || b.x > 330) { b.vx *= -1; b.x = Math.max(30, Math.min(330, b.x)); }
      const [lo, hi] = wasp ? [40, 325] : [130, 330];
      if (b.y < lo || b.y > hi) { b.vy *= -1; b.y = Math.max(lo, Math.min(hi, b.y)); }
    }
    for (const p of this.pops) p.k += dt * 2.5;
    this.pops = this.pops.filter((p) => p.k < 1);
  }
  protected override press(x: number, y: number) {
    let best: (typeof this.bugs)[number] | null = null;
    let d = this.set.tool ? 62 : 42;
    for (const b of this.bugs) if (!b.out) { const e = Math.hypot(b.x - x, b.y - 8 - y); if (e < d) { d = e; best = b; } }
    this.pops.push({ x, y, k: 0, hit: !!best });
    if (!best) { this.errors++; this.fx("bad"); return; }
    best.out = 0.01;
    this.fx(this.set.skin === "wasp" ? "buzz" : "squeak");
    const n = this.bugs.filter((b) => b.out).length;
    this.progress = n / this.total;
    if (n === this.total) this.finish();
  }
  override key() {}
  draw(g: Pen, t: number) {
    const wasp = this.set.skin === "wasp";
    if (wasp) { box(g, 0, 0, SIZE, 170, 0, "#a9d4ea"); oval(g, 70, 176, 140, 50, "#8cc06a"); oval(g, 280, 180, 160, 60, "#7fb45d"); box(g, 0, 168, SIZE, 192, 0, "#7dbb5b"); for (let i = 0; i < 9; i++) { const x = 22 + i * 39; wire(g, [x, 356, x + 3, 318 - (i % 3) * 12], "#4f8a42", 4); oval(g, x + 3, 314 - (i % 3) * 12, 13, 12, ["#e2574c", "#ffd23f", "#f2a7b5"][i % 3]!); oval(g, x + 3, 314 - (i % 3) * 12, 5, 5, "#8a5a34"); } }
    else {
      pattern(g, 0, 0, SIZE, 112, "#f6dfa6", "#eccb7b", "stripe"); box(g, 0, 102, SIZE, 12, 0, "#fdfaf2"); floorTiles(g, 0, 112, SIZE, 248, "#cf9d63", "#b98549", "board");
      g.fillStyle = "#2b1e14"; for (const x of [70, 290]) { g.beginPath(); g.arc(x, 114, 24, Math.PI, 0); g.fill(); }
      for (const [x, y] of [[180, 216], [198, 224], [166, 230]] as const) { oval(g, x, y, 9, 7, "#e2b04a"); oval(g, x + 2, y - 1, 2, 2, "#8a5a34"); }
      box(g, 8, 316, 60, 38, 4, "#b48a58"); box(g, 8, 316, 60, 8, 2, "#d3ab78");
    }
    for (const b of this.bugs) {
      if (b.out > 0.7) continue;
      const k = b.out / 0.7;
      const x = b.out ? (wasp ? b.x + k * 60 : b.x + (38 - b.x) * k) : b.x;
      const y = b.out ? (wasp ? b.y - k * 260 : b.y + (310 - b.y) * k - Math.sin(k * 3.14) * 90) : b.y;
      if (wasp) drawWasp(g, x, y - 8, 1.9, t + b.x);
      else { oval(g, x, b.y + 2, 26, 6, "rgba(0,0,0,.18)"); drawMouse(g, x, y, 1.8, b.vx < 0 ? -1 : 1, b.vx || b.out ? t : 0); }
    }
    for (const p of this.pops) ring(g, p.x, p.y, 14 + p.k * 34, p.hit ? `rgba(47,138,76,${1 - p.k})` : `rgba(194,58,46,${1 - p.k})`, 5);
  }
}

// ---- rub it off, or rub it on ------------------------------------------------

const CELLS = 18;
class Rub extends Mini {
  readonly kind = "rub";
  /** 1 where it still needs rubbing. */
  grid = new Float32Array(CELLS * CELLS);
  private total = 0;
  private layer: HTMLCanvasElement | null = null;
  private strokes: number[][] = [];
  private drawn = 0;
  private puffs: { x: number; y: number; vx: number; vy: number; k: number }[] = [];
  private noise = 0;
  private dir = 0;
  readonly r: number;
  constructor(s: Setup) {
    super(s);
    const k = s.skin;
    this.bg = k === "lawn" ? "#5d8a45" : k === "gutter" ? "#8c5a48" : k === "mess" ? "#8a6540" : k === "paint" || k === "strip" ? "#5c5348" : "#7a8f94";
    this.r = (k === "paint" || k === "lawn" ? 34 : k === "strip" ? 31 : k === "crack" ? 24 : 28) * (s.tool ? 1.5 : 1);
    for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) if (this.dirty((i + 0.5) * 20, (j + 0.5) * 20)) { this.grid[j * CELLS + i] = 1; this.total++; }
  }
  private blobs(): [number, number, number, number][] {
    return this.set.skin === "mould"
      ? [[60, 52, 58, 54], [130, 38, 48, 30], [44, 128, 36, 50], [308, 66, 44, 52], [270, 32, 40, 24], [180, 210, 56, 40], [236, 236, 34, 26], [92, 300, 52, 34]]
      : [[96, 90, 66, 46], [166, 122, 48, 34], [262, 82, 60, 42], [84, 232, 58, 44], [196, 252, 74, 48], [292, 226, 46, 54], [294, 316, 42, 26]];
  }
  private crackLine = [40, 40, 92, 96, 74, 140, 142, 176, 128, 220, 206, 244, 230, 296, 322, 322];
  private dirty(x: number, y: number) {
    const k = this.set.skin;
    if (k === "mess" || k === "mould") return this.blobs().some(([bx, by, rx, ry]) => ((x - bx) / rx) ** 2 + ((y - by) / ry) ** 2 < 0.94);
    if (k === "gutter") return y > 118 && y < 246;
    if (k === "crack") { const c = this.crackLine; for (let i = 0; i + 3 < c.length; i += 2) for (let m = 0; m <= 1; m += 0.12) if (Math.hypot(c[i]! + (c[i + 2]! - c[i]!) * m - x, c[i + 1]! + (c[i + 3]! - c[i + 1]!) * m - y) < 15) return true; return false; }
    return true;
  }
  private rub(x: number, y: number, fx: number, fy: number) {
    const d = Math.hypot(x - fx, y - fy);
    this.strokes.push([fx, fy, x, y]);
    if (d > 2) this.dir = Math.atan2(y - fy, x - fx);
    let hit = 0;
    for (let m = 0, n = Math.max(1, Math.ceil(d / 10)); m <= n; m++) {
      const [cx, cy] = [fx + ((x - fx) * m) / n, fy + ((y - fy) * m) / n];
      const a = Math.floor((cy - this.r) / 20);
      const b = Math.ceil((cy + this.r) / 20);
      for (let j = Math.max(0, a); j < Math.min(CELLS, b); j++) for (let i = Math.max(0, Math.floor((cx - this.r) / 20)); i < Math.min(CELLS, Math.ceil((cx + this.r) / 20)); i++) {
        const c = j * CELLS + i;
        if (this.grid[c] && Math.hypot((i + 0.5) * 20 - cx, (j + 0.5) * 20 - cy) < this.r + 2) { this.grid[c] = 0; hit++; }
      }
    }
    if (hit) for (let i = 0; i < Math.min(5, hit + 1); i++) this.puffs.push({ x, y, vx: (this.rnd() - 0.5) * 170, vy: -this.rnd() * 150, k: 0 });
    this.noise += d;
    if (this.noise > 44) { this.noise = 0; const k = this.set.skin; this.fx(k === "strip" ? "rip" : k === "paint" ? "roll" : k === "lawn" ? "mow" : "scrub"); }
    if (!hit) return;
    let left = 0;
    for (const v of this.grid) left += v;
    this.progress = 1 - left / this.total;
    if (this.progress > 0.965) this.finish();
  }
  protected override press(x: number, y: number) { this.rub(x, y, x, y); }
  protected override drag(x: number, y: number, fx: number, fy: number) { this.rub(x, y, fx, fy); }
  protected override step(dt: number) { this.fly(dt); }
  private fly(dt: number) { for (const p of this.puffs) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt; p.k += dt * 1.8; } this.puffs = this.puffs.filter((p) => p.k < 1); }
  override key() {}

  private under(g: Pen) {
    const k = this.set.skin;
    if (k === "mess") { floorTiles(g, 0, 0, SIZE, SIZE, "#dcab6f", "#bf8a50", "board"); poly(g, [60, 0, 150, 0, 40, 360, -50, 360], "rgba(255,255,255,.14)"); }
    else if (k === "mould") pattern(g, 0, 0, SIZE, SIZE, "#e3f0f1", "#b9d6d9", "tile");
    else if (k === "crack") pattern(g, 0, 0, SIZE, SIZE, "#e9dcc2", "#dccba9", "plain");
    else if (k === "paint") { const w = wallOf(this.set.to ?? "cream"); g.save(); g.scale(1.7, 1.7); pattern(g, 0, 0, SIZE / 1.7, SIZE / 1.7, w.colour, w.second, w.pattern); g.restore(); }
    else if (k === "strip") { box(g, 0, 0, SIZE, SIZE, 0, "#dcd2c0"); for (let i = 0; i < 26; i++) oval(g, grain(i) * SIZE, grain(i + 40) * SIZE, 10 + grain(i + 3) * 26, 5 + grain(i + 8) * 12, i % 2 ? "rgba(255,255,255,.3)" : "rgba(130,112,86,.14)", grain(i) * 3); }
    else if (k === "lawn") for (let i = 0; i < 9; i++) box(g, i * 40, 0, 41, SIZE, 0, i % 2 ? "#8ac765" : "#7dbb5b");
    else {
      box(g, 0, 0, SIZE, 104, 0, "#a4553f"); for (let i = -1; i < 9; i++) for (let j = 0; j < 2; j++) box(g, i * 48 + (j % 2) * 24, j * 52, 45, 54, 9, (i + j) % 3 ? "#a9573f" : "#994a35");
      box(g, 0, 246, SIZE, 114, 0, "#c98a63"); for (let j = 0; j < 5; j++) for (let i = -1; i < 7; i++) box(g, i * 60 + (j % 2) * 30, 262 + j * 22, 56, 18, 2, "#d59a72");
      box(g, 0, 102, SIZE, 154, 8, "#e6e3da"); box(g, 0, 118, SIZE, 122, 4, "#b9c2c7"); box(g, 0, 196, SIZE, 40, 0, "#8fc3dc");
    }
  }
  private over(g: Pen) {
    const k = this.set.skin;
    if (k === "mess") for (const [x, y, rx, ry] of this.blobs()) { oval(g, x, y, rx, ry, "#7a5630"); oval(g, x - rx * 0.2, y - ry * 0.2, rx * 0.6, ry * 0.5, "#936a3d"); for (let i = 0; i < 5; i++) oval(g, x + (grain(i + x) - 0.5) * rx * 1.6, y + (grain(i + y) - 0.5) * ry * 1.6, 5, 4, "#5c3f22"); }
    else if (k === "mould") for (const [x, y, rx, ry] of this.blobs()) for (let i = 0; i < 26; i++) { const a = grain(i + x) * 6.283; const d = Math.sqrt(grain(i * 3 + y)); oval(g, x + Math.cos(a) * d * rx * 0.9, y + Math.sin(a) * d * ry * 0.9, 7 + grain(i) * 11, 6 + grain(i + 2) * 9, ["#4d6a48", "#3a5139", "#66805c"][i % 3]!); }
    else if (k === "crack") { wire(g, this.crackLine, "#8f7f66", 17); wire(g, this.crackLine, "#4a3a28", 10); wire(g, [142, 176, 206, 160, 236, 176], "#4a3a28", 5); wire(g, [92, 96, 128, 86], "#4a3a28", 5); wire(g, [206, 244, 172, 276], "#4a3a28", 5); }
    else if (k === "paint" || k === "strip") { const w = wallOf(this.set.wall ?? "old"); g.save(); g.scale(1.7, 1.7); pattern(g, 0, 0, SIZE / 1.7, SIZE / 1.7, w.colour, w.second, w.pattern); g.restore(); if (w.id === "old") for (let i = 0; i < 7; i++) oval(g, grain(i + 4) * SIZE, grain(i + 9) * SIZE, 34, 22, "rgba(110,84,48,.2)"); }
    else if (k === "lawn") { box(g, 0, 0, SIZE, SIZE, 0, "#4f8a3c"); for (let i = 0; i < 900; i++) { const x = grain(i) * SIZE; const y = grain(i + 0.5) * 380; wire(g, [x, y, x + (grain(i + 2) - 0.5) * 12, y - 14 - grain(i + 1) * 14], ["#6aa84a", "#3f7430", "#7dbb5b"][i % 3]!, 3); } for (let i = 0; i < 22; i++) { const x = grain(i + 70) * SIZE; const y = grain(i + 90) * SIZE; oval(g, x, y, 5, 5, i % 2 ? "#ffd23f" : "#ffffff"); } }
    else { box(g, 0, 124, SIZE, 116, 0, "#6d5a2c"); for (let i = 0; i < 150; i++) oval(g, grain(i) * SIZE, 124 + grain(i + 0.5) * 114, 13, 7, ["#b9672e", "#8f7a34", "#d28f3c", "#7a4b24"][i % 4]!, grain(i + 3) * 6); }
  }
  draw(g: Pen, t: number) {
    this.under(g);
    if (!this.layer) {
      this.layer = document.createElement("canvas");
      this.layer.width = this.layer.height = SIZE * 2;
      const c = this.layer.getContext("2d");
      if (c) { c.scale(2, 2); this.over(c); }
    }
    const c = this.layer.getContext("2d");
    if (c) {
      c.globalCompositeOperation = "destination-out";
      c.lineCap = "round";
      c.lineWidth = this.r * 2;
      for (; this.drawn < this.strokes.length; this.drawn++) { const [a, b, x, y] = this.strokes[this.drawn]!; c.beginPath(); c.moveTo(a!, b!); c.lineTo(x! + 0.01, y!); c.stroke(); }
    }
    if (this.set.skin === "crack") { // What has been rubbed is smooth filler.
      g.save(); g.lineCap = "round"; g.lineWidth = this.r * 1.5; g.strokeStyle = this.done ? "#e9dcc2" : "#f6eedd"; g.beginPath(); for (const [a, b, x, y] of this.strokes) { g.moveTo(a!, b!); g.lineTo(x! + 0.01, y!); } g.stroke(); g.restore();
    }
    if (!this.done) g.drawImage(this.layer, 0, 0, SIZE, SIZE);
    // Show the last bits, so nobody has to hunt for them.
    if (!this.done && this.progress > 0.8) for (let i = 0; i < this.grid.length; i++) if (this.grid[i]) ring(g, ((i % CELLS) + 0.5) * 20, (Math.floor(i / CELLS) + 0.5) * 20, 9 + Math.sin(t * 6) * 3, "#ffe27a", 3);
    const k = this.set.skin;
    const pc = { mess: "#ffffff", mould: "#ffffff", crack: "#ffffff", lawn: "#4f8a3c", gutter: "#b9672e", paint: wallOf(this.set.to ?? "cream").colour, strip: wallOf(this.set.wall ?? "old").colour }[k as "mess"] ?? "#ffffff";
    for (const p of this.puffs) { g.globalAlpha = 1 - p.k; if (k === "mess" || k === "mould") { ring(g, p.x, p.y, 7, "#ffffff", 2.500); } else oval(g, p.x, p.y, 6, 4, pc, p.k * 9); g.globalAlpha = 1; }
    if (this.done) return;
    g.save();
    g.translate(this.px, this.py);
    const z = this.r / 28;
    g.scale(z, z);
    if (k === "lawn") { g.rotate(this.dir + 1.57); wire(g, [-12, 20, -14, 78], "#39404a", 5); wire(g, [12, 20, 14, 78], "#39404a", 5); wire(g, [-14, 78, 14, 78], "#39404a", 6); box(g, -27, -24, 54, 48, 10, "#d8432f"); box(g, -15, -13, 30, 26, 6, "#39404a"); for (const [x, y] of [[-29, -18], [29, -18], [-29, 18], [29, 18]] as const) box(g, x - 5, y - 9, 10, 18, 3, "#22262d"); }
    else if (k === "paint") { box(g, -31, -12, 62, 24, 8, wallOf(this.set.to ?? "cream").second); box(g, -31, -12, 62, 9, 5, "rgba(255,255,255,.4)"); wire(g, [32, 0, 41, 0, 41, 28, 0, 28, 0, 44], "#8d9ba4", 5); box(g, -7, 42, 14, 48, 6, "#c8684a"); }
    else if (k === "strip" || k === "crack") { g.rotate(-0.25); poly(g, [-28, -10, 28, -10, 17, 26, -17, 26], "#b9c4cb"); box(g, -28, -14, 56, 6, 1, "#8d9ba4"); box(g, -9, 24, 18, 50, 6, k === "crack" ? "#17687a" : "#c8684a"); }
    else if (k === "gutter") { box(g, -24, -22, 48, 44, 18, "#3f8f50"); for (let i = 0; i < 3; i++) box(g, -23 + i * 16, -44, 13, 30, 6, "#4aa564"); box(g, 20, -12, 24, 13, 6, "#4aa564"); }
    else { box(g, -31, -20, 62, 40, 9, "#ffd166"); box(g, -31, 7, 62, 13, 6, "#4aa564"); for (let i = 0; i < 5; i++) oval(g, -20 + grain(i) * 40, -12 + grain(i + 2) * 14, 3, 2.500, "#e0ac3a"); }
    g.restore();
  }
}

// ---- put the fire out --------------------------------------------------------

class Fire extends Mini {
  readonly kind = "fire";
  flames: { x: number; y: number; hp: number }[];
  private puff = 0;
  constructor(s: Setup) {
    super(s);
    this.bg = "#5a2f22";
    this.flames = [[74, 250], [140, 196], [206, 250], [272, 198], [308, 262], [176, 300]].map(([x, y]) => ({ x: x!, y: y!, hp: 1 }));
  }
  protected override step(dt: number) {

    for (const f of this.flames) {
      if (f.hp <= 0) continue;
      if (this.held && Math.hypot(f.x - this.px, f.y - 26 - this.py) < 56) { f.hp -= dt * (this.set.tool ? 1.5 : 0.75); if (f.hp <= 0) this.fx("snap"); }
      else f.hp = Math.min(1, f.hp + dt * 0.03);
    }
    if (this.held) { this.puff -= dt; if (this.puff < 0) { this.puff = 0.14; this.fx("spray"); } }
    this.progress = 1 - this.flames.reduce((n, f) => n + Math.max(0, f.hp), 0) / this.flames.length;
    if (this.flames.every((f) => f.hp <= 0)) this.finish();
  }
  override key() {}
  draw(g: Pen, t: number) {
    pattern(g, 0, 0, SIZE, 212, "#8a5a44", "#744a37", "tile");
    box(g, 0, 210, SIZE, 150, 0, "#4b3b34"); box(g, 40, 206, 280, 160, 8, "#d9d3c4"); box(g, 32, 198, 296, 16, 4, "#39404a"); box(g, 66, 250, 228, 92, 8, "#22272e"); for (let i = 0; i < 5; i++) oval(g, 76 + i * 52, 230, 8, 8, "#39404a");
    box(g, 120, 172, 86, 28, 7, "#59616f"); wire(g, [206, 182, 250, 178], "#39404a", 9);
    for (const f of this.flames) if (f.hp > 0) drawFire(g, f.x, f.y, 34 + f.hp * 58, t + f.x); else for (let i = 0; i < 3; i++) { const k = (t * 0.5 + i / 3) % 1; oval(g, f.x + Math.sin(i * 2 + t) * 8, f.y - k * 70, 8 + k * 12, 7 + k * 10, `rgba(210,206,200,${0.4 * (1 - k)})`); }
    if (this.held) for (let i = 0; i < 22; i++) { const k = (grain(i) + t * 2.6) % 1; const [sx, sy] = [330, 340]; const sp = (grain(i + 5) - 0.5) * 84 * k; oval(g, sx + (this.px - sx) * k + sp, sy + (this.py - sy) * k + sp * 0.7, 6 + k * 16, 5 + k * 14, `rgba(246,250,252,${0.85 - k * 0.45})`); }
    box(g, 300, 296, 40, 74, 12, "#d8332a"); box(g, 306, 282, 28, 18, 4, "#22262d"); wire(g, [310, 286, 292, 276], "#22262d", 7); box(g, 304, 322, 32, 22, 2, "#ffffff");
  }
}

// ---- test and swap parts -------------------------------------------------------

class Parts extends Mini {
  readonly kind = "parts";
  /** kind of part, burnt, tested, out */
  slots: { x: number; y: number; k: number; burnt: boolean; seen: boolean; out: boolean }[];
  open = -1;
  constructor(s: Setup) {
    super(s);
    this.bg = "#2b5a48";
    const bad = new Set(shuffle([0, 1, 2, 3, 4, 5], this.rnd).slice(0, 2));
    const kinds = shuffle([0, 1, 2, 0, 1, 2], this.rnd);
    this.slots = kinds.map((k, i) => ({ x: 78 + (i % 3) * 102, y: 84 + Math.floor(i / 3) * 104, k, burnt: bad.has(i), seen: s.tool && bad.has(i), out: false }));
  }
  protected override press(x: number, y: number) {
    if (this.open >= 0 && y > 258) {
      const i = Math.floor((x - 30) / 100);
      if (i < 0 || i > 2) return;
      const s = this.slots[this.open]!;
      if (i === s.k) { s.out = false; s.burnt = false; s.seen = true; this.open = -1; this.fx("snap"); this.progress = 1 - this.slots.filter((q) => q.burnt).length / 2; if (this.slots.every((q) => !q.burnt)) this.finish(); else this.help = HELP.parts; }
      else this.wrong("zap");
      return;
    }
    const i = this.slots.findIndex((s) => Math.abs(s.x - x) < 46 && Math.abs(s.y - y) < 46);
    const s = this.slots[i];
    if (!s || this.open >= 0) return;
    if (!s.seen) { s.seen = true; this.fx(s.burnt ? "zap" : "tick"); }
    else if (s.burnt) { s.out = true; this.open = i; this.fx("knock"); this.help = "Now tap the new part with the same shape."; }
  }
  override key() {}
  private part(g: Pen, x: number, y: number, k: number, burnt: boolean) {
    const c = burnt ? "#4a3d36" : ["#e2574c", "#3f86c6", "#e9b13b"][k]!;
    if (k === 0) { box(g, x - 27, y - 14, 54, 28, 13, c); for (const [d, q] of [[-13, "#ffe9c9"], [-1, "#4a2f22"], [11, "#e9b13b"]] as const) box(g, x + d - 2, y - 14, 6, 28, 0, burnt ? "#2e2622" : q); }
    if (k === 1) { box(g, x - 18, y - 26, 36, 52, 9, c); box(g, x + 6, y - 26, 8, 52, 2, burnt ? "#2e2622" : "#9cc5e6"); }
    if (k === 2) { oval(g, x, y, 25, 25, c); oval(g, x, y, 12, 12, burnt ? "#2e2622" : "#a87c2e"); }
    if (burnt) { oval(g, x - 7, y + 3, 10, 8, "#1b1512"); oval(g, x + 9, y - 6, 7, 6, "#1b1512"); }
  }
  draw(g: Pen, t: number) {
    box(g, 0, 0, SIZE, SIZE, 14, "#1f4a3a"); box(g, 10, 10, 340, 240, 10, "#3f8a69");
    for (const p of [[78, 84, 180, 84, 282, 84], [78, 188, 180, 188, 282, 188], [78, 84, 78, 188], [180, 84, 180, 188], [282, 84, 282, 188], [22, 136, 78, 136], [282, 136, 338, 136]]) wire(g, p, "#e0c56a", 5);
    this.jog(g);
    this.slots.forEach((s, i) => {
      box(g, s.x - 40, s.y - 40, 80, 80, 8, "#2f6e54");
      if (s.out) { g.setLineDash([6, 6]); g.strokeStyle = "#ffffff"; g.lineWidth = 3; g.strokeRect(s.x - 32, s.y - 32, 64, 64); g.setLineDash([]); if (i === this.open) { g.globalAlpha = 0.35; this.part(g, s.x, s.y, s.k, false); g.globalAlpha = 1; } }
      else this.part(g, s.x, s.y, s.k, s.burnt && s.seen);
      if (s.seen && !s.out) { oval(g, s.x + 30, s.y - 30, 11, 11, s.burnt ? "#ff5a48" : "#7df08f"); if (s.burnt) { wire(g, [s.x + 26, s.y - 34, s.x + 34, s.y - 26], "#ffffff", 3); wire(g, [s.x + 34, s.y - 34, s.x + 26, s.y - 26], "#ffffff", 3); } else wire(g, [s.x + 25, s.y - 30, s.x + 29, s.y - 26, s.x + 36, s.y - 34], "#1f4a3a", 3); }
      if (s.seen && s.burnt && !s.out) for (let k = 0; k < 2; k++) { const m = (t * 0.7 + k / 2) % 1; oval(g, s.x + Math.sin(t + k) * 5, s.y - 24 - m * 26, 5 + m * 7, 4 + m * 6, `rgba(230,230,230,${0.5 * (1 - m)})`); }
    });
    for (let i = 0; i < 3; i++) { box(g, 34 + i * 100, 262, 92, 86, 8, this.open >= 0 ? "#f3e6cc" : "#8fa79c"); this.part(g, 80 + i * 100, 305, i, false); }
  }
}

const MAKE: Record<MiniKind, new (s: Setup) => Mini> = { turn: Turn, wires: Wires, timing: Timing, pipes: Pipes, place: Place, catch: Catch, rub: Rub, fire: Fire, parts: Parts };
export const makeMini = (kind: MiniKind, set: Setup): Mini => new MAKE[kind](set);
export const miniFor = (k: KindId, tools: ToolId[], rnd?: () => number) => {
  const { mini, skin } = KINDS[k];
  return makeMini(mini, { skin, tool: tools.some((t) => TOOLS[t].minis.includes(mini)), rnd });
};
export type { Catch, Fire, Parts, Pipes, Place, Rub, Timing, Turn, Wires };
