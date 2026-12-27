/** The rooms and everything in them, drawn in room units: 320 wide, 230 high, floor from 178 down. */
import { floorOf, type Pattern, type RoomId, type Season, type Sky, type StyleId, wallOf } from "./data";

export type Pen = CanvasRenderingContext2D;
export const RW = 320;
export const RH = 230;
export const FLOOR = 178;

export interface Pal { main: string; dark: string; light: string; fabric: string; fabric2: string; accent: string; metal: string; r: number }
export const PALS: Record<StyleId, Pal> = {
  old: { main: "#94826b", dark: "#6b5c4b", light: "#c4b79c", fabric: "#8f8872", fabric2: "#7b745f", accent: "#a89467", metal: "#9a978e", r: 3 },
  cosy: { main: "#b8804d", dark: "#8a5a34", light: "#f6e7cf", fabric: "#c8684a", fabric2: "#b05538", accent: "#e9c46a", metal: "#c9a45c", r: 7 },
  modern: { main: "#eef1f4", dark: "#3b4250", light: "#ffffff", fabric: "#5d7c93", fabric2: "#4a6679", accent: "#2fb39a", metal: "#aab4bf", r: 2 },
  bright: { main: "#ffd166", dark: "#e08a2c", light: "#fff6dc", fabric: "#7b5cd6", fabric2: "#6545c0", accent: "#ef476f", metal: "#06b8a5", r: 11 },
};

export interface Env {
  t: number;
  night: number;
  sky: Sky;
  season: Season;
  /** Kinds of problem in this room. */
  bad: Set<string>;
  power: boolean;
  water: boolean;
}

export const box = (g: Pen, x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient) => {
  g.fillStyle = fill;
  g.beginPath();
  g.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  g.fill();
};
export const oval = (g: Pen, x: number, y: number, rx: number, ry: number, fill: string, turn = 0) => {
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), turn, 0, 7);
  g.fill();
};
export const poly = (g: Pen, pts: number[], fill: string) => {
  g.fillStyle = fill;
  g.beginPath();
  for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i]!, pts[i + 1]!);
  g.closePath();
  g.fill();
};
export const wire = (g: Pen, pts: number[], stroke: string, w: number) => {
  g.strokeStyle = stroke;
  g.lineWidth = w;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.beginPath();
  for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i]!, pts[i + 1]!);
  g.stroke();
};
export const ring = (g: Pen, x: number, y: number, r: number, stroke: string, w: number, a = 0, b = 7) => {
  g.strokeStyle = stroke;
  g.lineWidth = w;
  g.lineCap = "round";
  g.beginPath();
  g.arc(x, y, Math.max(0, r), a, b);
  g.stroke();
};
/** A steady random number from 0 to 1 for a place in a pattern. */
export const grain = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5; return s - Math.floor(s); };
export const mix = (a: string, b: string, k: number) => {
  const at = (s: string, i: number) => parseInt(s.slice(i, i + 2), 16);
  return `rgb(${[1, 3, 5].map((i) => Math.round(at(a, i) + (at(b, i) - at(a, i)) * k)).join(",")})`;
};
const shadow = (g: Pen, x: number, y: number, w: number) => oval(g, x, y, w, 4.5, "rgba(20,14,8,.18)");

// ---- walls and floors ---------------------------------------------------

export function pattern(g: Pen, x: number, y: number, w: number, h: number, colour: string, second: string, p: Pattern) {
  g.fillStyle = colour;
  g.fillRect(x, y, w, h);
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = second;
  if (p === "stripe") for (let i = 0; i < w; i += 24) g.fillRect(x + i + 6, y, 11, h);
  if (p === "dots") for (let j = 0, r = 0; j < h + 9; j += 17, r++) for (let i = r % 2 ? 11 : 0; i < w + 9; i += 22) oval(g, x + i, y + j + 5, 3.4, 3.4, second);
  if (p === "tile") {
    for (let j = 0; j < h; j += 18) g.fillRect(x, y + j, w, 1.6);
    for (let i = 0; i < w; i += 18) g.fillRect(x + i, y, 1.6, h);
  }
  if (p === "brick") for (let j = 0, r = 0; j < h; j += 12, r++) {
    g.fillRect(x, y + j, w, 1.8);
    for (let i = r % 2 ? 14 : 0; i < w; i += 28) g.fillRect(x + i, y + j, 1.8, 12);
  }
  if (p === "leaf") for (let j = 0, r = 0; j < h + 20; j += 25, r++) for (let i = r % 2 ? 17 : 0; i < w + 20; i += 34) {
    oval(g, x + i - 4, y + j + 8, 6, 2.7, second, 0.8);
    oval(g, x + i + 4, y + j + 8, 6, 2.7, second, -0.8);
    g.fillRect(x + i - 0.7, y + j + 5, 1.4, 13);
  }
  if (p === "star") for (let j = 0, r = 0; j < h + 20; j += 25, r++) for (let i = r % 2 ? 18 : 2; i < w + 20; i += 36) {
    const n = 2.5 + grain(i * 3 + j) * 3;
    poly(g, [x + i, y + j - n, x + i + n * 0.3, y + j - n * 0.3, x + i + n, y + j, x + i + n * 0.3, y + j + n * 0.3, x + i, y + j + n, x + i - n * 0.3, y + j + n * 0.3, x + i - n, y + j, x + i - n * 0.3, y + j - n * 0.3], second);
  }
  g.restore();
}
export function floorTiles(g: Pen, x: number, y: number, w: number, h: number, colour: string, second: string, p: "board" | "check" | "carpet") {
  g.fillStyle = colour;
  g.fillRect(x, y, w, h);
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  const mid = x + w / 2;
  if (p === "board") {
    g.strokeStyle = second;
    g.lineWidth = 1.5;
    for (let j = 0, k = 7; j < h; j += k, k += 3.4) {
      g.beginPath();
      g.moveTo(x, y + j);
      g.lineTo(x + w, y + j);
      for (let i = 0; i < 5; i++) {
        const bx = x + ((i + grain(j * 7.3 + i)) / 5) * w;
        g.moveTo(bx, y + j);
        g.lineTo(bx + (bx - mid) * 0.03, y + j + k);
      }
      g.stroke();
    }
  }
  if (p === "check") for (let j = 0, r = 0, k = 9; j < h; r++, j += k, k += 4) for (let i = -9; i < 9; i++) {
    if ((i + r) % 2) continue;
    const a = 26 + j * 0.26;
    const b = 26 + (j + k) * 0.26;
    poly(g, [mid + i * a, y + j, mid + (i + 1) * a, y + j, mid + (i + 1) * b, y + j + k, mid + i * b, y + j + k], second);
  }
  if (p === "carpet") for (let i = 0; i < w * 1.1; i++) {
    g.fillStyle = second;
    g.fillRect(x + grain(i) * w, y + grain(i + 0.37) * h, 2.6, 1.3);
  }
  const shade = g.createLinearGradient(0, y, 0, y + h);
  shade.addColorStop(0, "rgba(20,14,8,.22)");
  shade.addColorStop(0.4, "rgba(20,14,8,0)");
  g.fillStyle = shade;
  g.fillRect(x, y, w, h);
  g.restore();
}

// ---- windows -------------------------------------------------------------

export const skyColours = (night: number, sky: Sky): [string, string] => {
  const day: [string, string] = sky === "sun" ? ["#6fb9e6", "#cdeaf5"] : sky === "snow" ? ["#a9bfcf", "#e6eef3"] : sky === "cloud" ? ["#93b4c8", "#d5e2e8"] : ["#6d8496", "#a9b9c2"];
  return [mix(day[0], "#101a3a", night), mix(day[1], "#3a4170", night)];
};
function glass(g: Pen, x: number, y: number, w: number, h: number, e: Env, p: Pal) {
  const [a, b] = skyColours(e.night, e.sky);
  const s = g.createLinearGradient(0, y, 0, y + h);
  s.addColorStop(0, a);
  s.addColorStop(1, b);
  box(g, x - 5, y - 5, w + 10, h + 10, 3, p.light);
  box(g, x, y, w, h, 1, s);
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  const hill = e.season === "winter" ? "#dde8ee" : e.season === "autumn" ? "#b98a4a" : "#78a85c";
  oval(g, x + w * 0.3, y + h + 8, w * 0.7, 20, mix(hill, "#141d33", e.night * 0.7));
  if (e.sky === "sun" && e.night < 0.5) oval(g, x + w * 0.76, y + h * 0.24, 7, 7, "#ffe08a");
  if (e.night > 0.5) oval(g, x + w * 0.74, y + h * 0.26, 6, 6, "#f4f0d8");
  weather(g, x, y, w, h, e, 14);
  poly(g, [x + w * 0.1, y, x + w * 0.35, y, x - w * 0.05, y + h, x - w * 0.3, y + h], "rgba(255,255,255,.16)");
  g.restore();
  g.fillStyle = p.light;
  g.fillRect(x + w / 2 - 2, y, 4, h);
  g.fillRect(x, y + h / 2 - 2, w, 4);
  box(g, x - 9, y + h + 4, w + 18, 6, 2, p.main);
  if (e.bad.has("window")) {
    const cx = x + w * 0.26;
    const cy = y + h * 0.27;
    poly(g, [cx - 9, cy - 5, cx - 2, cy - 12, cx + 4, cy - 6, cx + 12, cy - 4, cx + 6, cy + 3, cx + 7, cy + 12, cx - 2, cy + 7, cx - 10, cy + 8], "#1d2a38");
    for (let i = 0; i < 7; i++) wire(g, [cx, cy, cx + Math.cos(i * 0.9) * 19, cy + Math.sin(i * 0.9) * 19], "rgba(255,255,255,.8)", 1);
  }
}
/** Rain, snow or falling leaves inside a box. */
export function weather(g: Pen, x: number, y: number, w: number, h: number, e: Pick<Env, "t" | "sky" | "season">, n: number) {
  const wet = e.sky === "rain" || e.sky === "storm";
  if (wet) {
    g.strokeStyle = "rgba(214,232,244,.6)";
    g.lineWidth = 1.4;
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const k = (grain(i + 3) + e.t * (e.sky === "storm" ? 2.1 : 1.4)) % 1;
      const px = x + grain(i) * (w + 30);
      g.moveTo(px - k * 20, y + k * h);
      g.lineTo(px - k * 20 - 3, y + k * h + 9);
    }
    g.stroke();
  } else if (e.sky === "snow" || (e.season === "autumn" && n > 20)) for (let i = 0; i < n; i++) {
    const k = (grain(i + 3) + e.t * 0.09 * (0.7 + grain(i + 9))) % 1;
    const px = x + grain(i) * w + Math.sin(e.t + i) * 9;
    if (e.sky === "snow") oval(g, px, y + k * h, 2.2, 2.2, "#ffffff");
    else if (i % 4 === 0) oval(g, px, y + k * h, 4, 2, i % 8 ? "#d98a35" : "#b9542f", e.t + i);
  }
}

// ---- furniture -----------------------------------------------------------

type Draw = (g: Pen, p: Pal, s: StyleId, e: Env) => void;
const worn = (g: Pen, s: StyleId, x: number, y: number, w: number, h: number) => {
  if (s !== "old") return;
  for (let i = 0; i < 4; i++) oval(g, x + grain(x + i) * w, y + grain(y + i * 3) * h, 3 + grain(i) * 6, 2 + grain(i + 5) * 3, "rgba(60,44,28,.2)", grain(i) * 3);
};
const door = (g: Pen, x: number, y: number, w: number, h: number, p: Pal, s: StyleId, fill = p.main) => {
  box(g, x, y, w, h, p.r / 2, fill);
  if (s === "cosy" || s === "old") {
    g.strokeStyle = p.dark;
    g.lineWidth = 1.2;
    g.strokeRect(x + 4, y + 4, w - 8, h - 8);
  }
  if (s === "modern") box(g, x + w - 6, y + h * 0.3, 2, h * 0.4, 1, p.dark);
  else oval(g, x + w - 6, y + h / 2, 2.2, 2.2, s === "bright" ? p.accent : p.metal);
};

const ITEMS: Record<RoomId, Record<string, Draw>> = {
  kitchen: {
    units: (g, p, s, e) => {
      shadow(g, 74, 207, 66);
      box(g, 12, 146, 124, 60, 2, p.dark);
      if (s !== "old") box(g, 12, 112, 124, 28, 0, s === "cosy" ? "#e7efe6" : s === "modern" ? "#cfd8de" : "#ffb3c4");
      if (s !== "old") for (let i = 0; i < 12; i++) box(g, 13 + i * 10.3, 113, 9.2, 12.4, 1, "rgba(255,255,255,.5)");
      for (let i = 0; i < 3; i++) door(g, 14 + i * 40.7, 150, 39, 50, p, s, s === "bright" && i === 1 ? p.metal : p.main);
      box(g, 8, 138, 132, 9, p.r / 2, s === "modern" ? p.dark : s === "bright" ? p.fabric : p.light);
      box(g, 46, 138, 42, 5, 2, "#7f8b93");
      const tap = s === "cosy" ? "#c9a45c" : "#9aa7b0";
      wire(g, [76, 138, 76, 118, 66, 118, 66, 123], tap, 4);
      oval(g, 81, 134, 3.4, 2.4, tap);
      if (s === "cosy") { box(g, 106, 122, 14, 16, 3, "#c8684a"); oval(g, 113, 116, 9, 8, "#6d9b56"); oval(g, 108, 112, 5, 6, "#7fae63"); }
      if (s === "modern") { box(g, 104, 122, 18, 16, 2, "#2b313b"); box(g, 107, 126, 12, 6, 1, p.accent); }
      if (s === "bright") { oval(g, 112, 134, 12, 5, p.accent); oval(g, 107, 129, 4.5, 4.5, "#f79c34"); oval(g, 115, 129, 4.5, 4.5, "#69b94c"); }
      worn(g, s, 14, 150, 118, 48);
      if (e.bad.has("sink")) { oval(g, 67, 139, 20, 3.5, "#7a8258"); for (let i = 0; i < 4; i++) oval(g, 55 + i * 8, 136 - Math.abs(Math.sin(e.t * 2 + i)) * 3, 2.6, 2.6, "#a7ad82"); }
    },
    cooker: (g, p, s) => {
      shadow(g, 164, 207, 28);
      const body = s === "modern" ? "#2f3642" : s === "bright" ? "#06b8a5" : s === "cosy" ? "#7d9a86" : p.light;
      box(g, 140, 140, 48, 66, p.r / 2, body);
      box(g, 138, 137, 52, 6, 2, "#39404a");
      box(g, 146, 162, 36, 28, 3, "#22272e");
      box(g, 149, 165, 30, 14, 2, s === "old" ? "#4a443a" : "#6b4a2e");
      box(g, 146, 156, 36, 2.6, 1, p.metal);
      for (let i = 0; i < 4; i++) oval(g, 149 + i * 10, 150, 2.6, 2.6, p.light === body ? p.dark : "#f3f3ee");
      poly(g, [142, 66, 186, 66, 176, 48, 152, 48], s === "modern" ? "#aab4bf" : s === "bright" ? p.accent : p.main);
      box(g, 155, 0, 18, 49, 0, s === "modern" ? "#97a2ae" : p.dark);
      box(g, 151, 126, 24, 11, 3, s === "old" ? "#6e6a62" : p.fabric);
      wire(g, [175, 129, 185, 128], "#39404a", 3);
      worn(g, s, 142, 144, 44, 56);
    },
    fridge: (g, p, s, e) => {
      shadow(g, 286, 207, 28);
      const c = s === "cosy" ? "#a9c9b5" : s === "bright" ? "#ef6f8f" : s === "modern" ? "#c5cdd5" : p.light;
      box(g, 262, 84, 48, 122, Math.max(3, p.r), c);
      box(g, 262, 122, 48, 2.5, 0, "rgba(0,0,0,.25)");
      box(g, 267, 98, 3.5, 18, 2, s === "modern" ? p.dark : "#f7f7f2");
      box(g, 267, 130, 3.5, 26, 2, s === "modern" ? p.dark : "#f7f7f2");
      if (s === "modern") box(g, 284, 134, 16, 20, 2, "#39404a");
      else { box(g, 284, 96, 10, 12, 1, "#fff8d6"); box(g, 292, 104, 9, 10, 1, p.accent); }
      worn(g, s, 264, 90, 42, 110);
      if (e.bad.has("fridge")) {
        poly(g, [262, 124, 250, 129, 250, 211, 262, 204], c);
        box(g, 264, 127, 43, 75, 2, "#fdf6d8");
        box(g, 264, 152, 43, 2, 0, "#c9c4a8");
        box(g, 270, 140, 9, 12, 2, "#6aa84f");
        oval(g, 292, 147, 6, 5, "#d9534f");
        oval(g, 280, 212, 34, 5, "rgba(120,180,214,.75)");
      }
    },
    table: (g, p, s) => {
      shadow(g, 226, 210, 34);
      const top = s === "modern" ? "#ffffff" : s === "bright" ? p.metal : p.main;
      if (s === "modern") { wire(g, [206, 168, 198, 208], p.dark, 3); wire(g, [246, 168, 254, 208], p.dark, 3); }
      else for (const x of [201, 249]) box(g, x, 166, 5, 42, 1, p.dark);
      box(g, 193, 160, 66, 8, p.r / 2, top);
      if (s !== "old") { box(g, 215, 148, 22, 12, 6, s === "cosy" ? "#f6e7cf" : p.accent); for (const [x, c] of [[220, "#d9534f"], [227, "#e9a13b"], [233, "#7cae4c"]] as const) oval(g, x, 148, 4.6, 4.6, c); }
      else { oval(g, 224, 158, 8, 2.5, "#c4b79c"); box(g, 238, 150, 8, 10, 1, "#8f8872"); }
      worn(g, s, 196, 161, 58, 5);
    },
    light: (g, p, s, e) => hang(g, p, s, 172, e),
  },
  living: {
    sofa: (g, p, s) => {
      shadow(g, 90, 209, 66);
      for (const x of [36, 138]) box(g, x, 200, 5, 9, 1, p.dark);
      box(g, 34, 138, 112, 48, p.r + 4, p.fabric2);
      box(g, 40, 168, 100, 32, p.r, p.fabric);
      wire(g, [90, 142, 90, 192], "rgba(0,0,0,.16)", 1.6);
      wire(g, [42, 184, 138, 184], "rgba(0,0,0,.14)", 1.6);
      box(g, 27, 160, 19, 42, p.r + 3, p.fabric);
      box(g, 134, 160, 19, 42, p.r + 3, p.fabric);
      if (s !== "old") {
        g.save(); g.translate(62, 158); g.rotate(-0.2); box(g, -11, -10, 23, 22, 5, p.accent); g.restore();
        g.save(); g.translate(121, 160); g.rotate(0.24); box(g, -11, -10, 23, 22, 5, s === "cosy" ? p.light : s === "modern" ? "#dfe7ec" : p.main); g.restore();
      } else { poly(g, [104, 172, 114, 170, 118, 180, 106, 181], "#b3a77f"); }
      worn(g, s, 36, 144, 104, 50);
    },
    tv: (g, p, s, e) => {
      shadow(g, 256, 208, 52);
      box(g, 206, 176, 100, 30, p.r / 2, s === "modern" ? p.dark : p.main);
      door(g, 209, 180, 46, 23, p, s, s === "modern" ? "#59616f" : s === "bright" ? p.metal : p.main);
      door(g, 257, 180, 46, 23, p, s, s === "modern" ? "#59616f" : s === "bright" ? p.accent : p.main);
      const old = s === "old";
      const [x, y, w, h] = old ? [226, 122, 60, 52] : [210, 104, 92, 60];
      if (old) { wire(g, [250, 122, 240, 102], "#5b544a", 2); wire(g, [258, 122, 270, 104], "#5b544a", 2); box(g, x, y, w, h, 6, "#6b5c4b"); }
      else { box(g, 250, 162, 12, 14, 0, "#2a2f37"); box(g, x, y, w, h, 3, "#22262d"); }
      const [sx, sy, sw, sh] = old ? [x + 5, y + 6, w - 20, h - 12] : [x + 3, y + 3, w - 6, h - 6];
      const on = e.power && !e.bad.has("fuse");
      if (!on) box(g, sx, sy, sw, sh, 2, "#171b20");
      else if (e.bad.has("tv")) {
        box(g, sx, sy, sw, sh, 2, "#6c7479");
        const f = Math.floor(e.t * 12);
        for (let i = 0; i < 90; i++) { g.fillStyle = grain(i + f) > 0.5 ? "#e8ecee" : "#2d3337"; g.fillRect(sx + grain(i * 2 + f) * (sw - 3), sy + grain(i * 3 + f) * (sh - 2), 3, 2); }
      } else {
        box(g, sx, sy, sw, sh, 2, "#7ec7e6");
        g.save(); g.beginPath(); g.rect(sx, sy, sw, sh); g.clip();
        oval(g, sx + sw * 0.4, sy + sh * 1.15, sw * 0.7, sh * 0.5, "#6cae58");
        oval(g, sx + ((e.t * 9) % (sw + 30)) - 15, sy + sh * 0.28, 11, 5, "#ffffff");
        oval(g, sx + sw * 0.62, sy + sh * 0.68, 4, 4, "#f2f2f2");
        g.restore();
      }
      if (old) { oval(g, x + w - 8, y + 14, 3, 3, "#c4b79c"); oval(g, x + w - 8, y + 26, 3, 3, "#c4b79c"); }
      worn(g, s, 208, 180, 90, 20);
    },
    lamp: (g, p, s, e) => {
      shadow(g, 174, 208, 13);
      wire(g, [174, 206, 174, 112], s === "modern" ? p.dark : p.main, 3.4);
      oval(g, 174, 206, 11, 3, p.dark);
      if (s === "modern") { ring(g, 162, 116, 12, p.dark, 3, 3.4, 6.2); oval(g, 151, 122, 10, 8, "#f4f1df"); }
      else poly(g, [162, 116, 186, 116, 181, 92, 167, 92], s === "bright" ? p.accent : s === "cosy" ? p.accent : p.light);
      if (e.night > 0.3) glow(g, 174, 112, 34, 0.25);
    },
    rug: (g, p, s) => rug(g, 152, 216, 84, p, s),
    picture: (g, p, s) => frame(g, 112, 44, 58, 46, p, s),
  },
  bedroom: {
    bed: (g, p, s) => {
      shadow(g, 86, 209, 70);
      box(g, 16, s === "bright" ? 104 : 114, 11, 94, p.r, s === "modern" ? p.dark : p.dark);
      if (s === "cosy") oval(g, 21, 113, 8, 8, p.dark);
      box(g, 144, 158, 8, 50, p.r / 2, p.dark);
      box(g, 22, 182, 126, 16, 2, p.main);
      box(g, 24, 164, 122, 22, 6, "#f7f4ec");
      box(g, 28, 152, 34, 17, 8, s === "old" ? "#d6cdb4" : "#ffffff");
      box(g, 58, 158, 89, 32, p.r, p.fabric);
      box(g, 58, 158, 12, 32, 3, s === "old" ? p.fabric2 : p.accent);
      if (s === "bright") for (let i = 0; i < 7; i++) oval(g, 80 + i * 10, 168 + (i % 2) * 12, 3, 3, p.main);
      if (s === "cosy") for (let i = 0; i < 4; i++) { box(g, 78 + i * 18, 159, 6, 30, 0, p.fabric2); }
      if (s === "modern") box(g, 120, 158, 20, 32, 0, p.fabric2);
      worn(g, s, 60, 160, 80, 24);
    },
    wardrobe: (g, p, s) => {
      shadow(g, 280, 208, 33);
      box(g, 249, 74, 62, 132, p.r / 1.5, p.dark);
      if (s === "cosy") poly(g, [249, 78, 311, 78, 280, 62], p.dark);
      door(g, 252, 78, 27.5, 122, p, s, s === "bright" ? p.fabric : p.main);
      door(g, 280.5, 78, 27.5, 122, p, s, s === "bright" ? p.metal : s === "modern" ? "#d5dde3" : p.main);
      worn(g, s, 252, 84, 54, 110);
    },
    side: (g, p, s, e) => {
      shadow(g, 173, 208, 19);
      box(g, 157, 166, 33, 40, p.r / 2, s === "bright" ? p.accent : p.main);
      box(g, 160, 170, 27, 14, 2, s === "modern" ? "#dbe2e8" : p.light);
      oval(g, 173.500, 177, 2, 2, p.dark);
      box(g, 171, 152, 5, 14, 1, p.metal);
      poly(g, [162, 154, 185, 154, 180, 138, 167, 138], s === "old" ? "#c9bd9a" : p.accent);
      if (e.night > 0.3) glow(g, 173, 150, 26, 0.25);
      worn(g, s, 158, 186, 28, 16);
    },
    rug: (g, p, s) => rug(g, 200, 217, 54, p, s),
    picture: (g, p, s) => frame(g, 38, 44, 48, 40, p, s),
  },
  bathroom: {
    bath: (g, p, s, e) => {
      shadow(g, 77, 209, 66);
      const c = s === "old" ? "#d5cbb2" : s === "bright" ? "#ff9fb5" : "#ffffff";
      if (s === "cosy") for (const x of [34, 116]) oval(g, x, 204, 6, 6, p.metal);
      if (s === "modern") box(g, 16, 156, 122, 50, 2, c);
      else { g.fillStyle = c; g.beginPath(); g.moveTo(14, 154); g.lineTo(140, 154); g.bezierCurveTo(138, 192, 128, 202, 112, 202); g.lineTo(42, 202); g.bezierCurveTo(26, 202, 16, 192, 14, 154); g.fill(); }
      box(g, 9, 149, 136, 8, 4, s === "modern" ? "#dfe5ea" : s === "bright" ? "#ffc4d1" : c);
      wire(g, [130, 149, 130, 124, 118, 124, 118, 130], s === "cosy" ? "#c9a45c" : "#9aa7b0", 4);
      if (s !== "old" && e.water) for (let i = 0; i < 8; i++) oval(g, 26 + i * 11, 148 - grain(i) * 4, 7, 6, "rgba(255,255,255,.95)");
      if (s === "bright") { oval(g, 60, 140, 8, 6, "#ffd23f"); oval(g, 66, 133, 5, 5, "#ffd23f"); poly(g, [70, 132, 76, 134, 70, 136], "#f0802a"); }
      if (s !== "old") { wire(g, [12, 34, 60, 34], p.metal, 3); g.fillStyle = s === "cosy" ? p.light : p.accent; g.beginPath(); g.moveTo(12, 36); g.lineTo(44, 36); g.quadraticCurveTo(36, 96, 42, 150); g.lineTo(12, 150); g.fill(); for (let i = 0; i < 3; i++) wire(g, [18 + i * 9, 40, 17 + i * 8, 148], "rgba(0,0,0,.1)", 2); }
      worn(g, s, 24, 160, 100, 36);
    },
    basin: (g, p, s) => {
      shadow(g, 180, 208, 18);
      const c = s === "old" ? "#d5cbb2" : s === "bright" ? "#ffe08a" : "#ffffff";
      if (s === "modern" || s === "cosy") { box(g, 158, 154, 44, 52, p.r / 2, p.main); door(g, 160, 158, 20, 44, p, s, s === "modern" ? "#d5dde3" : p.main); door(g, 181, 158, 19, 44, p, s, s === "modern" ? "#d5dde3" : p.main); }
      else box(g, 173, 156, 14, 50, 3, c);
      box(g, 155, 144, 50, 13, 6, c);
      wire(g, [180, 144, 180, 133, 173, 133, 173, 136], s === "cosy" ? "#c9a45c" : "#9aa7b0", 3.4);
      if (s === "cosy") { oval(g, 180, 86, 22, 27, p.dark); oval(g, 180, 86, 18, 23, "#cfe4ea"); }
      else { box(g, 158, 58, 44, 56, p.r, s === "modern" ? p.dark : s === "bright" ? p.accent : p.dark); box(g, 162, 62, 36, 48, Math.max(1, p.r - 3), s === "old" ? "#b8bfb5" : "#cfe4ea"); }
      poly(g, [168, 78, 176, 70, 178, 72, 170, 82], "rgba(255,255,255,.75)");
      worn(g, s, 160, 146, 40, 10);
    },
    toilet: (g, p, s, e) => {
      shadow(g, 236, 208, 20);
      const c = s === "old" ? "#d5cbb2" : "#ffffff";
      box(g, 218, 130, 34, 34, p.r / 2 + 1, c);
      box(g, 216, 127, 38, 6, 3, s === "bright" ? p.metal : c);
      oval(g, 226, 140, 3, 2, p.metal);
      g.fillStyle = c; g.beginPath(); g.moveTo(214, 168); g.lineTo(257, 168); g.quadraticCurveTo(254, 188, 245, 190); g.lineTo(247, 206); g.lineTo(224, 206); g.lineTo(226, 190); g.quadraticCurveTo(216, 186, 214, 168); g.fill();
      box(g, 212, 163, 47, 7, 3.5, s === "cosy" ? p.main : s === "bright" ? p.accent : s === "modern" ? "#dfe5ea" : "#a89467");
      if (e.bad.has("toilet")) { oval(g, 235, 162, 19, 4, "#8fb7c6"); oval(g, 236, 211, 30, 5, "rgba(120,170,190,.75)"); }
      worn(g, s, 218, 134, 30, 60);
    },
    washer: (g, p, s, e) => {
      const j = e.bad.has("washer") ? Math.sin(e.t * 34) * 1.6 : 0;
      shadow(g, 287, 208, 26);
      g.save(); g.translate(j, 0);
      box(g, 264, 146, 46, 60, Math.max(3, p.r / 2), s === "modern" ? "#454d5b" : s === "bright" ? "#7fd8cd" : s === "cosy" ? "#f1e6cd" : p.light);
      box(g, 268, 150, 14, 6, 2, "rgba(0,0,0,.16)");
      oval(g, 299, 153, 3, 3, e.bad.has("washer") ? "#e23d32" : p.accent);
      oval(g, 287, 180, 17, 17, p.metal);
      oval(g, 287, 180, 13, 13, "#3d5566");
      g.save(); g.translate(287, 180); g.rotate(e.bad.has("washer") || !e.power ? 0 : e.t * 1.4); oval(g, -4, 3, 6, 5, "#d98a8a"); oval(g, 5, -2, 5, 5, "#e9c46a"); oval(g, 0, -6, 4, 4, "#8fb7dd"); g.restore();
      worn(g, s, 266, 150, 40, 52);
      g.restore();
      if (e.bad.has("washer")) for (let i = 0; i < 8; i++) oval(g, 262 + i * 7, 208 + Math.sin(e.t + i) * 2, 7, 5, "rgba(240,248,252,.95)");
    },
  },
  attic: {
    desk: (g, p, s) => {
      shadow(g, 80, 209, 42);
      for (const x of [42, 113]) box(g, x, 164, 5, 43, 1, p.dark);
      box(g, 38, 158, 84, 8, p.r / 2, s === "bright" ? p.metal : p.main);
      box(g, 88, 166, 26, 22, 2, p.dark); oval(g, 101, 177, 2, 2, p.metal);
      if (s === "old") { box(g, 52, 146, 30, 12, 1, "#7b745f"); }
      else { box(g, 54, 132, 32, 22, 2, "#2a2f37"); box(g, 56, 134, 28, 18, 1, s === "modern" ? p.accent : "#8fc7e8"); box(g, 67, 154, 6, 4, 0, "#2a2f37"); wire(g, [104, 158, 108, 140, 99, 132], p.accent, 3); poly(g, [92, 134, 102, 126, 104, 136], p.accent); }
      worn(g, s, 40, 159, 78, 6);
    },
    seat: (g, p, s) => {
      shadow(g, 157, 210, 24);
      if (s === "modern") { box(g, 138, 178, 38, 10, 4, p.fabric); box(g, 170, 146, 9, 40, 4, p.fabric); wire(g, [144, 188, 140, 208], p.dark, 3); wire(g, [170, 188, 176, 208], p.dark, 3); }
      else if (s === "bright") { oval(g, 157, 192, 25, 17, p.fabric); oval(g, 153, 181, 17, 9, p.fabric2); }
      else { box(g, 136, 176, 42, 30, p.r + 3, p.fabric); box(g, 164, 144, 16, 62, p.r + 3, p.fabric2); box(g, 132, 178, 11, 28, 5, p.fabric2); }
      worn(g, s, 140, 178, 34, 22);
    },
    shelves: (g, p, s) => {
      shadow(g, 220, 208, 32);
      box(g, 190, 112, 60, 94, 2, p.dark);
      const books = s === "old" ? ["#8c7b67", "#a08c6d", "#7b745f"] : ["#d9534f", "#3f86c6", "#e9b13b", "#4aa564", "#8a5bc0"];
      for (let j = 0; j < 3; j++) {
        box(g, 193, 115 + j * 30, 54, 26, 0, "rgba(0,0,0,.25)");
        for (let i = 0; i < 6; i++) if (s !== "old" || grain(i + j * 9) > 0.45) { const h = 15 + grain(i * 3 + j) * 8; box(g, 195 + i * 7, 141 + j * 30 - h, 6, h, 1, books[(i * 2 + j) % books.length]!); }
        box(g, 190, 141 + j * 30, 60, 4, 0, p.main);
      }
      if (s !== "old") { box(g, 236, 128, 9, 13, 2, p.accent); oval(g, 240, 124, 7, 6, "#6d9b56"); }
    },
    scope: (g, p, s) => {
      shadow(g, 282, 209, 20);
      wire(g, [282, 170, 268, 208], p.dark, 3); wire(g, [282, 170, 296, 208], p.dark, 3); wire(g, [282, 170, 283, 208], p.dark, 3);
      g.save(); g.translate(282, 164); g.rotate(-0.55);
      box(g, -24, -6, 40, 12, 3, s === "old" ? p.main : s === "cosy" ? "#c9a45c" : s === "modern" ? "#ffffff" : p.accent); box(g, 14, -8, 13, 16, 3, p.dark); box(g, -31, -3, 9, 6, 1, p.dark);
      g.restore();
    },
  },
  garden: {},
};

function glow(g: Pen, x: number, y: number, r: number, a: number) {
  const s = g.createRadialGradient(x, y, 0, x, y, r);
  s.addColorStop(0, `rgba(255,226,140,${a * 2})`);
  s.addColorStop(1, "rgba(255,226,140,0)");
  g.fillStyle = s;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}
function hang(g: Pen, p: Pal, s: StyleId, x: number, e: Env) {
  wire(g, [x, 0, x, 20], "#3b3a36", 1.8);
  if (s === "modern") { oval(g, x, 30, 13, 13, "#f7f5ea"); ring(g, x, 30, 13, p.dark, 1.5); }
  else if (s === "bright") { g.fillStyle = p.accent; g.beginPath(); g.arc(x, 38, 18, Math.PI, 0); g.fill(); oval(g, x, 38, 6, 5, "#fff3b8"); }
  else { poly(g, [x - 18, 38, x + 18, 38, x + 8, 18, x - 8, 18], s === "old" ? "#8c7b67" : "#c8684a"); oval(g, x, 39, 6, 4, "#fff3b8"); }
  if (e.night > 0.3) glow(g, x, 40, 34, 0.12);
}
function rug(g: Pen, x: number, y: number, w: number, p: Pal, s: StyleId) {
  if (s === "bright") { oval(g, x, y, w, 10, p.accent); oval(g, x, y, w * 0.72, 7, p.main); oval(g, x, y, w * 0.42, 4, p.fabric); return; }
  poly(g, [x - w, y + 9, x + w, y + 9, x + w * 0.86, y - 8, x - w * 0.86, y - 8], p.fabric2);
  if (s === "old") { worn(g, s, x - w * 0.7, y - 5, w * 1.4, 9); return; }
  poly(g, [x - w * 0.9, y + 6.500, x + w * 0.9, y + 6.500, x + w * 0.8, y - 5.500, x - w * 0.8, y - 5.500], s === "cosy" ? p.light : "#dfe7ec");
  for (let i = -3; i <= 3; i++) poly(g, [x + i * w * 0.23 - 7, y + 0.500, x + i * w * 0.23, y - 4, x + i * w * 0.23 + 7, y + 0.500, x + i * w * 0.23, y + 5], s === "cosy" ? p.fabric : p.accent);
}
function frame(g: Pen, x: number, y: number, w: number, h: number, p: Pal, s: StyleId) {
  box(g, x, y, w, h, 2, s === "cosy" ? "#c9a45c" : p.dark);
  box(g, x + 4, y + 4, w - 8, h - 8, 0, s === "old" ? "#b3a98f" : "#fdf8ea");
  g.save(); g.beginPath(); g.rect(x + 5, y + 5, w - 10, h - 10); g.clip();
  const cx = x + w / 2;
  if (s === "old") oval(g, cx, y + h, w * 0.4, h * 0.4, "#8f876c");
  if (s === "cosy") { box(g, x, y, w, h, 0, "#f5cf95"); oval(g, cx + 8, y + 17, 6, 6, "#f08a4b"); oval(g, cx - 10, y + h + 3, w * 0.5, h * 0.42, "#6d8f63"); oval(g, cx + 16, y + h + 5, w * 0.4, h * 0.38, "#4f7560"); }
  if (s === "modern") { oval(g, cx - 6, y + h * 0.45, 11, 11, p.accent); box(g, cx - 2, y + h * 0.38, 18, 18, 0, p.dark); wire(g, [x + 8, y + h - 10, x + w - 8, y + 12], "#e9b13b", 2.5); }
  if (s === "bright") { box(g, x, y, w, h, 0, p.metal); oval(g, cx, y + h * 0.55, 11, 10, "#ffd23f"); poly(g, [cx - 11, y + h * 0.5, cx - 9, y + h * 0.18, cx - 1, y + h * 0.36], "#ffd23f"); poly(g, [cx + 11, y + h * 0.5, cx + 9, y + h * 0.18, cx + 1, y + h * 0.36], "#ffd23f"); oval(g, cx - 4, y + h * 0.52, 1.7, 2.2, "#22262d"); oval(g, cx + 4, y + h * 0.52, 1.7, 2.2, "#22262d"); }
  g.restore();
}

/** Where each piece sits, for small pictures of it: x, y, width, height. */
export const SPOT: Record<RoomId, Record<string, [number, number, number, number]>> = {
  kitchen: { units: [4, 106, 140, 106], cooker: [132, 44, 64, 168], fridge: [254, 78, 62, 134], table: [188, 138, 76, 76], light: [148, 8, 48, 50] },
  living: { sofa: [22, 130, 136, 84], tv: [200, 98, 112, 114], lamp: [146, 86, 48, 126], rug: [64, 200, 176, 30], picture: [106, 38, 70, 58] },
  bedroom: { bed: [10, 98, 148, 114], wardrobe: [244, 58, 72, 154], side: [152, 132, 44, 80], rug: [142, 202, 116, 30], picture: [32, 38, 60, 52] },
  bathroom: { bath: [4, 110, 146, 102], basin: [150, 52, 60, 160], toilet: [206, 122, 60, 90], washer: [258, 140, 58, 72] },
  attic: { desk: [32, 122, 96, 90], seat: [126, 138, 60, 76], shelves: [184, 106, 72, 106], scope: [248, 138, 66, 76] },
  garden: { fence: [396, 96, 150, 80], flowers: [416, -8, 120, 60], path: [270, 0, 140, 190], feature: [510, 14, 100, 90] },
};
const CALM: Env = { t: 0, night: 0, sky: "sun", season: "spring", bad: new Set(), power: true, water: true };
export const drawItem = (g: Pen, room: RoomId, slot: string, s: StyleId, e: Env = CALM) => ITEMS[room][slot]?.(g, PALS[s], s, e);
const ORDER: Record<RoomId, string[]> = {
  kitchen: ["units", "cooker", "fridge", "table", "light"],
  living: ["picture", "rug", "tv", "lamp", "sofa"],
  bedroom: ["picture", "rug", "wardrobe", "side", "bed"],
  bathroom: ["basin", "toilet", "washer", "bath"],
  attic: ["shelves", "scope", "desk", "seat"],
  garden: [],
};

export interface Look { wall: string; floor: string; items: Record<string, StyleId>; cond: number; reno: boolean; light: boolean }

export function drawRoom(g: Pen, id: Exclude<RoomId, "garden">, r: Look, e: Env, boilerNew = false) {
  g.save();
  g.beginPath();
  if (id === "attic") { g.moveTo(0, RH); g.lineTo(0, 87); g.lineTo(119, 0); g.lineTo(201, 0); g.lineTo(RW, 87); g.lineTo(RW, RH); g.closePath(); }
  else g.rect(0, 0, RW, RH);
  g.clip();
  const w = wallOf(r.wall);
  const f = floorOf(r.floor);
  pattern(g, 0, 0, RW, FLOOR, w.colour, w.second, w.pattern);
  const s = g.createLinearGradient(0, 0, RW, 0);
  s.addColorStop(0, "rgba(30,20,10,.16)");
  s.addColorStop(0.16, "rgba(30,20,10,0)");
  s.addColorStop(0.84, "rgba(30,20,10,0)");
  s.addColorStop(1, "rgba(30,20,10,.16)");
  g.fillStyle = s;
  g.fillRect(0, 0, RW, FLOOR);
  if (id === "attic") {
    for (const m of [1, -1]) { g.save(); if (m < 0) { g.translate(RW, 0); g.scale(-1, 1); } poly(g, [0, 87, 119, 0, 130, 0, 0, 97], r.reno ? "#f3e6cc" : "#7b5b3d"); g.restore(); }
  }
  if (!r.reno) shabby(g, id, r);
  floorTiles(g, 0, FLOOR, RW, RH - FLOOR, f.colour, f.second, f.pattern);
  box(g, 0, FLOOR - 8, RW, 9, 0, r.reno ? "#fdfaf2" : mix(w.second, "#5b4a35", 0.35));
  g.fillStyle = "rgba(0,0,0,.16)";
  g.fillRect(0, FLOOR, RW, 1.5);

  const p = PALS[r.reno ? "modern" : "old"];
  if (id === "kitchen") glass(g, 38, 42, 56, 58, e, p);
  if (id === "living") glass(g, 22, 38, 68, 74, e, p);
  if (id === "bedroom") glass(g, 188, 42, 50, 62, e, p);
  if (id === "bathroom") glass(g, 220, 46, 34, 38, e, p);
  if (id === "attic") { ring(g, 160, 52, 24, r.reno ? "#fdfaf2" : "#6b5c4b", 7); g.save(); g.beginPath(); g.arc(160, 52, 22, 0, 7); g.clip(); glass(g, 136, 28, 48, 48, e, p); g.restore(); }
  if (id === "kitchen") boiler(g, e, boilerNew);
  if (id !== "kitchen" && id !== "attic") {
    const x = 160;
    wire(g, [x, 0, x, 12], "#3b3a36", 1.6);
    oval(g, x, 17, 8, 6, r.light && e.night > 0.2 ? "#fff3b8" : "#f5f1e2");
  }
  for (const slot of ORDER[id]) drawItem(g, id, slot, r.items[slot]!, e);
  if (id === "attic" && !r.reno) junk(g);
  if (r.cond < 60) {
    const a = (60 - r.cond) / 60;
    for (let i = 0; i < 9; i++) oval(g, grain(i + 20) * RW, 188 + grain(i + 30) * 38, 9 + grain(i) * 15, 2.5 + grain(i + 2) * 3, `rgba(74,56,34,${0.24 * a})`);
  }
  g.restore();
}

function boiler(g: Pen, e: Env, isNew: boolean) {
  const bad = e.bad.has("boiler");
  const j = bad ? Math.sin(e.t * 40) * 0.8 : 0;
  g.save();
  g.translate(j, 0);
  wire(g, [214, 96, 214, 112, 194, 112], "#b98549", 3);
  wire(g, [236, 96, 236, 120], "#b98549", 3);
  box(g, 206, 46, 40, 52, 4, isNew ? "#dff0ea" : "#eeeae0");
  box(g, 206, 84, 40, 14, 3, isNew ? "#2fb39a" : "#c9c3b4");
  oval(g, 226, 64, 9, 9, "#ffffff");
  ring(g, 226, 64, 9, "#87909a", 2);
  wire(g, [226, 64, 226 + Math.cos(bad ? e.t * 9 : -2) * 6, 64 + Math.sin(bad ? e.t * 9 : -2) * 6], "#c23a2e", 2);
  oval(g, 226, 91, 2.6, 2.6, bad ? (Math.sin(e.t * 8) > 0 ? "#ff4d3d" : "#7a2a22") : "#5fd07d");
  g.restore();
  if (bad) for (let i = 0; i < 4; i++) { const k = (e.t * 0.7 + i / 4) % 1; oval(g, 236 + k * 12, 46 - k * 30, 5 + k * 9, 4 + k * 7, `rgba(235,240,242,${0.6 * (1 - k)})`); }
}
/** Peeling paper, stains and hairline cracks in a room nobody has renovated. */
function shabby(g: Pen, id: RoomId, r: Look) {
  const n = { kitchen: 1, living: 2, bedroom: 3, bathroom: 4, attic: 5, garden: 6 }[id];
  const a = 0.45 + (100 - r.cond) / 180;
  g.globalAlpha = Math.min(1, a);
  for (let i = 0; i < 3; i++) {
    const x = 20 + grain(n * 7 + i) * 270;
    const y = i === 0 ? 0 : 18 + grain(n * 5 + i) * 110;
    const w = 13 + grain(n + i) * 17;
    poly(g, [x, y, x + w, y + 2, x + w * 0.8, y + w * 0.7, x + w * 0.4, y + w * 0.95, x - 2, y + w * 0.6], "#a99a80");
    poly(g, [x + w * 0.4, y + w * 0.95, x + w * 0.8, y + w * 0.7, x + w * 0.74, y + w * 1.15], "#efe6d0");
    oval(g, 20 + grain(n * 11 + i) * 280, 10 + grain(n * 3 + i) * 130, 18 + grain(i) * 14, 11 + grain(i + n) * 9, "rgba(120,92,52,.16)");
  }
  const cx = 30 + grain(n * 13) * 250;
  wire(g, [cx, 0, cx + 6, 12, cx - 1, 22, cx + 8, 36, cx + 5, 47], "rgba(70,54,36,.6)", 1.4);
  g.globalAlpha = 1;
}
function junk(g: Pen) {
  for (const [x, y, w, h, c] of [[30, 158, 52, 48, "#b48a58"], [44, 126, 38, 32, "#c49a66"], [92, 176, 40, 30, "#a87e4e"], [206, 150, 60, 56, "#b48a58"], [216, 122, 36, 28, "#a87e4e"], [150, 186, 40, 22, "#c49a66"]] as const) {
    box(g, x, y, w, h, 1, c);
    box(g, x + w / 2 - 4, y, 8, h, 0, "rgba(240,224,180,.45)");
    box(g, x, y, w, 2, 0, "rgba(0,0,0,.18)");
  }
  g.strokeStyle = "rgba(255,255,255,.45)";
  g.lineWidth = 1;
  g.beginPath();
  for (let i = 0; i < 5; i++) { g.moveTo(8, 88); g.lineTo(8 + i * 11, 150 - i * 13); }
  for (let i = 1; i < 4; i++) { g.moveTo(8, 88 + i * 15); g.quadraticCurveTo(24, 92 + i * 8, 8 + i * 13, 88); }
  g.stroke();
}

// ---- trouble ---------------------------------------------------------------

export function drawFire(g: Pen, x: number, y: number, s: number, t: number) {
  for (let i = 0; i < 6; i++) {
    const h = s * (0.75 + Math.sin(t * 9 + i * 2) * 0.2) * (1 - Math.abs(i - 2.5) * 0.16);
    const fx = x + (i - 2.5) * s * 0.24;
    for (const [c, k] of [["#f2622e", 1], ["#ffab2e", 0.66], ["#fff0a3", 0.34]] as const) {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(fx - s * 0.2 * k, y);
      g.quadraticCurveTo(fx - s * 0.24 * k, y - h * 0.5 * k, fx + Math.sin(t * 7 + i) * s * 0.1, y - h * k);
      g.quadraticCurveTo(fx + s * 0.26 * k, y - h * 0.45 * k, fx + s * 0.2 * k, y);
      g.fill();
    }
  }
}
export function drop(g: Pen, x: number, y: number, r: number, fill = "#5fb2e0") {
  g.fillStyle = fill;
  g.beginPath();
  g.moveTo(x, y - r * 2);
  g.quadraticCurveTo(x + r * 1.5, y, x, y + r);
  g.quadraticCurveTo(x - r * 1.5, y, x, y - r * 2);
  g.fill();
}
export function drawMouse(g: Pen, x: number, y: number, s: number, dir: number, t: number) {
  g.save();
  g.translate(x, y);
  g.scale(s * dir, s);
  g.strokeStyle = "#c99a9a"; g.lineWidth = 2; g.lineCap = "round";
  g.beginPath(); g.moveTo(-12, -4); g.quadraticCurveTo(-22, -10 + Math.sin(t * 9) * 3, -29, -4); g.stroke();
  oval(g, 0, -7, 14, 8, "#8d8a86");
  oval(g, 11, -9, 8, 6.500, "#8d8a86");
  oval(g, 7, -16, 5, 5, "#a5a19c"); oval(g, 7, -16, 3, 3, "#dba9a9");
  oval(g, 14, -11, 1.5, 1.7, "#1d1a18"); oval(g, 19, -8, 1.6, 1.4, "#d98a8a");
  for (const k of [-6, 6]) oval(g, k + Math.sin(t * 20 + k) * 2, 0, 3, 1.8, "#c99a9a");
  g.restore();
}
export function drawWasp(g: Pen, x: number, y: number, s: number, t: number) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  const f = Math.sin(t * 60) * 0.5;
  oval(g, -1, -9, 4, 9, "rgba(225,240,250,.85)", -0.4 + f);
  oval(g, 4, -9, 4, 9, "rgba(225,240,250,.85)", 0.4 - f);
  oval(g, 0, 0, 10, 6, "#f4c430");
  g.fillStyle = "#2b2418"; for (const k of [-5, 0, 5]) g.fillRect(k - 1.2, -5.500, 2.4, 11);
  poly(g, [-10, -2, -16, 0, -10, 2], "#2b2418");
  oval(g, 10, -1, 5, 5, "#2b2418"); oval(g, 12, -2, 1.4, 1.4, "#ffffff");
  g.restore();
}

/** What a problem looks like in the room, before anyone fixes it. */
export function drawTrouble(g: Pen, kind: string, room: RoomId, x: number, y: number, age: number, e: Env) {
  const t = e.t;
  if (kind === "tap" || (kind === "roof")) {
    const from = kind === "tap" ? y + 4 : y - 4;
    const to = kind === "tap" ? (room === "kitchen" ? 138 : 146) : 196;
    if (kind === "roof") {
      oval(g, x, from, 24, 8, "rgba(90,70,40,.5)"); oval(g, x, from, 14, 5, "rgba(60,46,28,.5)");
      poly(g, [x - 14, 192, x + 14, 192, x + 10, 212, x - 10, 212], "#7a8c99"); oval(g, x, 192, 14, 3.4, "#5fb2e0"); ring(g, x, 192, 13, "#5d6c77", 1.5);
    }
    for (let i = 0; i < (kind === "roof" ? 3 : 1); i++) { const k = ((t * (kind === "tap" ? 1.1 : 0.9) + i / 3) % 1) ** 2; drop(g, x + (i - (kind === "roof" ? 1 : 0)) * 7, from + (to - from) * k, 3); }
  }
  if (kind === "burst") {
    oval(g, x + 24, 216, 48 + Math.min(70, age * 1.6), 9, "rgba(95,178,224,.7)");
    for (let i = 0; i < 26; i++) { const k = (grain(i) + t * 1.5) % 1; const a = -2.5 + grain(i + 4) * 1.9; const v = 60 + grain(i + 8) * 50; const py = y + Math.sin(a) * v * k + 130 * k * k; if (py < 220) drop(g, x + Math.cos(a) * v * k, py, 2.8); }
    wire(g, [x - 12, y, x + 12, y], "#b98549", 7); wire(g, [x, y - 4, x + 2, y + 4], "#2b1e10", 2);
  }
  if (kind === "fuse") for (let i = 0; i < 5; i++) if (Math.sin(t * 13 + i * 7) > 0.5) { const a = grain(i + Math.floor(t * 9)) * 6.3; wire(g, [x + Math.cos(a) * 5, y + Math.sin(a) * 5, x + Math.cos(a) * 14, y + Math.sin(a) * 14], "#ffe45c", 2); }
  if (kind === "crack") { const n = Math.min(1.5, 0.8 + age / 200); wire(g, [x - 22 * n, y - 28 * n, x - 10 * n, y - 13 * n, x - 13 * n, y - 3 * n, x + 2 * n, y + 6 * n, x, y + 17 * n, x + 15 * n, y + 30 * n], "#4a3a28", 3); wire(g, [x - 13 * n, y - 3 * n, x - 26 * n, y + 5 * n], "#4a3a28", 2); wire(g, [x + 2 * n, y + 6 * n, x + 18 * n, y + n], "#4a3a28", 2); }
  if (kind === "mess") { for (const [dx, dy, r] of [[0, 0, 18], [24, 5, 10], [-22, 4, 12], [8, -9, 7]] as const) oval(g, x + dx, y + dy, r, r * 0.35, "#7d5a33"); for (let i = 0; i < 3; i++) { const k = (t * 0.4 + i / 3) % 1; g.globalAlpha = 1 - k; wire(g, [x - 14 + i * 14, y - 8 - k * 20, x - 11 + i * 14, y - 14 - k * 20, x - 15 + i * 14, y - 20 - k * 20], "#93a24a", 2); g.globalAlpha = 1; } }
  if (kind === "mould") for (let i = 0; i < 17; i++) oval(g, x + (grain(i) - 0.5) * 48, y + (grain(i + 7) - 0.5) * 54, 3 + grain(i + 3) * 6, 3 + grain(i + 5) * 5, i % 3 ? "rgba(62,84,58,.8)" : "rgba(36,50,38,.8)");
  if (kind === "fire") { drawFire(g, x, y + 16, 38 + Math.min(44, age), t); for (let i = 0; i < 6; i++) { const k = (t * 0.5 + i / 6) % 1; oval(g, x + Math.sin(i * 3 + t) * 14, y - 30 - k * 80, 8 + k * 16, 7 + k * 13, `rgba(70,66,62,${0.5 * (1 - k)})`); } }
  if (kind === "mouse") { const k = Math.sin(t * 0.8); drawMouse(g, x - 40 + k * 50, y + 6, 1, Math.cos(t * 0.8) > 0 ? 1 : -1, t); }
  if (kind === "wasps") for (let i = 0; i < 5; i++) drawWasp(g, x + Math.sin(t * 1.7 + i * 2) * 34, y - 20 + Math.cos(t * 2.3 + i * 1.3) * 22, 0.8, t + i);
  if (kind === "shelf") { poly(g, [x - 32, y + 2, x + 30, y - 11, x + 32, y - 6, x - 30, y + 7], "#8a5a34"); poly(g, [x - 32, y + 7, x + 32, y + 7, x + 30, y - 5], "rgba(20,12,6,.7)"); wire(g, [x + 24, y - 12, x + 24, y - 20], "#8f9aa3", 2.5); oval(g, x + 24, y - 21, 4, 1.8, "#a9b4bd"); }
}
