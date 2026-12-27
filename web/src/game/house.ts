/** The whole house in world units: the shell, the garden, the weather outside and who lives there. */
import { box, type Env, drawRoom, drawTrouble, grain, type Look, mix, oval, type Pen, poly, RH, ring, RW, skyColours, weather, wire } from "./art";
import { HOUSES, KINDS, type RoomId, ROOMS, type Season, type StyleId } from "./data";
import { type House, hour, inRoom, isDark, isOpen, newHouse, season } from "./sim";

export const PLACE: Record<RoomId, [number, number, number, number]> = {
  attic: [178, 0, RW, RH],
  bedroom: [12, 242, RW, RH],
  bathroom: [344, 242, RW, RH],
  living: [12, 484, RW, RH],
  kitchen: [344, 484, RW, RH],
  garden: [0, 728, 676, 178],
};
export const GROUND = 728;
export const WORLD = { x: -30, y: -66, w: 736, h: 978 };

export interface Walker { room: RoomId; x: number; to: number; dir: 1 | -1; walk: boolean; wait: number; next: RoomId | null }

/** 0 in the day, 1 deep in the night. */
export function nightOf(h: House) {
  const t = hour(h);
  const k = t > 12 ? (t - 17.8) / 2.4 : (7.6 - t) / 1.8;
  return Math.max(0, Math.min(1, k));
}

const LAWN: Record<Season, [string, string]> = { spring: ["#7dbb5b", "#69a64b"], summer: ["#83b651", "#6f9f42"], autumn: ["#a5a34d", "#8f8b3e"], winter: ["#b9cbb4", "#9fb39c"] };
const LEAF: Record<Season, [string, string]> = { spring: ["#7fbf62", "#f3b9cd"], summer: ["#4f9a4a", "#62ad55"], autumn: ["#d98a35", "#b9542f"], winter: ["#dfe8ee", "#c5d3dc"] };

function tree(g: Pen, x: number, y: number, s: number, se: Season, t: number, n: number) {
  const sway = Math.sin(t * 0.8 + n) * 2;
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  box(g, -6, -60, 12, 62, 3, "#76533a");
  wire(g, [0, -40, -18, -66], "#76533a", 5);
  wire(g, [0, -44, 17, -72], "#76533a", 5);
  const [a, b] = LEAF[se];
  if (se === "winter") { for (const k of [-24, -8, 10, 24]) wire(g, [0, -52, k + sway, -98 + Math.abs(k) * 0.6], "#76533a", 3); }
  else for (const [dx, dy, r, c] of [[-22, -76, 24, a], [20, -80, 26, a], [0, -102, 28, a], [-8, -84, 15, b], [16, -100, 13, b], [-20, -66, 8, b]] as const) oval(g, dx + sway, dy, r, r * 0.92, c);
  g.restore();
}

export function drawSky(g: Pen, w: number, hh: number, h: House, t: number) {
  const n = nightOf(h);
  const [a, b] = skyColours(n, h.sky);
  const s = g.createLinearGradient(0, 0, 0, hh);
  s.addColorStop(0, a);
  s.addColorStop(1, b);
  g.fillStyle = s;
  g.fillRect(0, 0, w, hh);
  if (n > 0.4) for (let i = 0; i < 50; i++) { g.globalAlpha = (n - 0.4) * (0.5 + Math.sin(t * 2 + i) * 0.4) * (h.sky === "sun" ? 1.4 : 0.4); oval(g, grain(i) * w, grain(i + 60) * hh * 0.7, 1.2, 1.2, "#ffffff"); }
  g.globalAlpha = 1;
  const hr = hour(h);
  const k = n > 0.5 ? ((hr + 24 - 19) % 24) / 12 : (hr - 6) / 13;
  const sx = w * (0.08 + 0.84 * k);
  const sy = hh * (0.3 - Math.sin(Math.max(0, Math.min(1, k)) * Math.PI) * 0.2);
  if (h.sky === "sun" || h.sky === "cloud" || h.sky === "snow") {
    if (n > 0.5) { oval(g, sx, sy, 15, 15, "#f6f1d6"); oval(g, sx + 5, sy - 3, 3, 3, "#ddd7b8"); }
    else { oval(g, sx, sy, 30, 30, "rgba(255,240,180,.35)"); oval(g, sx, sy, 19, 19, "#ffdf7a"); }
  }
  const many = h.sky === "sun" ? 3 : h.sky === "cloud" ? 7 : 9;
  const tone = mix(h.sky === "storm" ? "#5f707d" : h.sky === "rain" ? "#94a5b0" : "#ffffff", "#2b3558", n * 0.8);
  for (let i = 0; i < many; i++) {
    const cx = ((grain(i + 5) * (w + 160) + t * (3 + grain(i) * 4)) % (w + 160)) - 80;
    const cy = hh * (0.04 + grain(i + 9) * 0.24);
    const r = 13 + grain(i + 2) * 13;
    g.globalAlpha = 0.85;
    oval(g, cx, cy, r * 1.7, r * 0.62, tone); oval(g, cx - r * 0.5, cy - r * 0.4, r * 0.75, r * 0.62, tone); oval(g, cx + r * 0.45, cy - r * 0.55, r * 0.9, r * 0.75, tone);
  }
  g.globalAlpha = 1;
}

export interface Scene {
  t: number;
  focus: RoomId | null;
  /** 0 when the whole house shows, 1 when one room fills the view. */
  zoom: number;
  walker: Walker;
  cat: Walker;
  looks: (r: RoomId) => Look;
  /** World rectangle that is on the screen. */
  view: { x: number; y: number; w: number; h: number };
}

export function drawWorld(g: Pen, h: House, s: Scene) {
  const n = nightOf(h);
  const se = season(h).id;
  const { view: v, t } = s;
  const house = HOUSES[h.look % HOUSES.length]!;
  const [l1, l2] = LAWN[h.sky === "snow" ? "winter" : se];
  // Far hills and the street.
  for (let i = -2; i < 7; i++) oval(g, i * 230 + 40, GROUND + 20, 190, 70 + grain(i + 3) * 60, mix(l2, "#8fb6c4", 0.45));
  for (const [x, k, c, r] of [[-250, 0.8, "#d9c7a6", "#8c5a4a"], [800, 0.86, "#c9d3d6", "#5e6b7c"], [1080, 0.75, "#e0b9a0", "#6f4b3f"], [-500, 0.72, "#cfd9c1", "#7b5f4a"]] as const) {
    box(g, x, GROUND - 190 * k, 200 * k, 200 * k, 0, c);
    poly(g, [x - 16, GROUND - 188 * k, x + 200 * k + 16, GROUND - 188 * k, x + 100 * k, GROUND - 290 * k], r);
    for (const [wx, wy] of [[30, 150], [120, 150], [30, 80], [120, 80]] as const) box(g, x + wx * k, GROUND - wy * k, 44 * k, 38 * k, 2, n > 0.4 ? "#ffe29a" : "#a9c9d6");
  }
  tree(g, -70, GROUND + 16, 1.5, se, t, 1);
  tree(g, 748, GROUND + 14, 1.7, se, t, 2);
  tree(g, -330, GROUND + 6, 1.2, se, t, 3);
  tree(g, 1010, GROUND + 6, 1.3, se, t, 4);
  const gr = g.createLinearGradient(0, GROUND, 0, GROUND + 230);
  gr.addColorStop(0, l1);
  gr.addColorStop(1, l2);
  g.fillStyle = gr;
  g.fillRect(v.x - 5, GROUND, v.w + 10, Math.max(400, v.y + v.h - GROUND + 10));
  garden(g, h, s, l2);
  shell(g, h, house, t, se);
  weather(g, v.x, v.y, v.w, v.h, { t, sky: h.sky, season: se }, 70);
  if (n > 0) { g.fillStyle = `rgba(12,18,52,${0.52 * n})`; g.fillRect(v.x - 5, v.y - 5, v.w + 10, v.h + 10); }

  for (const r of ROOMS) {
    if (r.id === "garden") continue;
    const [x, y] = PLACE[r.id];
    if (x > v.x + v.w || x + RW < v.x || y > v.y + v.h || y + RH < v.y) continue;
    const look = s.looks(r.id);
    const e = envOf(h, r.id, t, n);
    g.save();
    g.translate(x, y);
    drawRoom(g, r.id, look, e, h.ups.includes("boiler"));
    g.beginPath();
    if (r.id === "attic") { g.moveTo(0, RH); g.lineTo(0, 87); g.lineTo(119, 0); g.lineTo(201, 0); g.lineTo(RW, 87); g.lineTo(RW, RH); }
    else g.rect(0, 0, RW, RH);
    g.clip();
    for (const p of h.problems) if (p.room === r.id) drawTrouble(g, p.kind, r.id, p.x, p.y, p.age, e);
    if (s.cat.room === r.id) cat(g, s.cat, t);
    if (s.walker.room === r.id) person(g, s.walker, t, isDark(h));
    const lit = look.light && e.power && !e.bad.has("fuse");
    const dark = lit ? 0 : Math.max(0.6 * n, e.bad.has("fuse") ? 0.34 : 0);
    if (dark) { g.fillStyle = `rgba(12,16,44,${dark})`; g.fillRect(0, 0, RW, RH); }
    if (lit) { const w = g.createRadialGradient(160, 20, 10, 160, 60, 230); w.addColorStop(0, `rgba(255,222,130,${0.12 + 0.18 * n})`); w.addColorStop(1, "rgba(255,200,110,0)"); g.fillStyle = w; g.fillRect(0, 0, RW, RH); }
    if (e.bad.has("fire")) { g.fillStyle = `rgba(255,110,30,${0.13 + Math.sin(t * 9) * 0.05})`; g.fillRect(0, 0, RW, RH); }
    if (r.id === "attic" && !isOpen(h, "attic")) { g.fillStyle = "rgba(20,18,30,.28)"; g.fillRect(0, 0, RW, RH); }
    if (s.focus && s.focus !== r.id) { g.fillStyle = `rgba(10,14,26,${0.35 * s.zoom})`; g.fillRect(0, 0, RW, RH); }
    g.restore();
  }
}

function envOf(h: House, r: RoomId, t: number, night: number): Env {
  return { t, night, sky: h.sky, season: season(h).id, bad: new Set(inRoom(h, r).map((p) => p.kind)), power: !h.cut.includes("power"), water: !h.cut.includes("water") };
}

function shell(g: Pen, h: House, c: (typeof HOUSES)[number], t: number, se: Season) {
  const apex = -46;
  const eave = 246;
  // Chimney and its smoke.
  box(g, 520, 20, 52, 130, 0, mix(c.wall, "#5a3020", 0.4));
  box(g, 514, 12, 64, 13, 2, c.trim);
  if (!h.cut.includes("heat") && !h.problems.some((p) => p.kind === "boiler") && se !== "summer") for (let i = 0; i < 5; i++) { const k = (t * 0.14 + i / 5) % 1; oval(g, 546 + Math.sin(t + i) * 7 + k * 34, 8 - k * 74, 9 + k * 17, 7 + k * 12, `rgba(236,240,243,${0.55 * (1 - k)})`); }
  // Roof: rows of tiles on each side, clipped to the two slopes.
  const roof = h.ups.includes("roof") ? mix(c.roof, "#22303c", 0.25) : c.roof;
  g.save();
  g.beginPath();
  g.moveTo(-40, eave); g.lineTo(338, apex); g.lineTo(716, eave); g.closePath();
  g.clip();
  g.fillStyle = roof;
  g.fillRect(-50, apex, 780, 300);
  for (let j = 0, y = apex; y < eave; j++, y += 17) for (let x = -50 + (j % 2) * 13; x < 730; x += 26) {
    const k = grain(j * 31 + x);
    const gone = !h.ups.includes("roof") && h.problems.some((p) => p.kind === "roof") && Math.hypot(x - 200, y - 150) < 34;
    g.fillStyle = gone ? "#3b2a20" : k > 0.75 ? mix(c.roof, "#ffffff", 0.12) : k < 0.2 ? mix(c.roof, "#000000", 0.14) : roof;
    g.beginPath();
    g.roundRect(x, y, 24.500, 16, [0, 0, 7, 7]);
    g.fill();
  }
  if (h.ups.includes("solar")) for (let i = 0; i < 3; i++) {
    const x = 500 + i * 52;
    const y = 246 - ((716 - x) / 378) * 292;
    poly(g, [x, y + 14, x + 46, y + 14 + 35.500, x + 28, y + 14 + 72, x - 18, y + 14 + 36.500], "#223a63");
    wire(g, [x + 23, y + 32, x + 5, y + 68], "#7fa4d8", 1.4);
    wire(g, [x - 9, y + 32, x + 37, y + 67], "#7fa4d8", 1.4);
  }
  if (h.sky === "snow") { poly(g, [-40, eave, 338, apex, 716, eave, 690, eave, 338, apex + 34, -14, eave], "#ffffff"); }
  g.restore();
  // Attic room sits in the gable, so frame it.
  poly(g, [170, 234, 170, 84, 292, -8, 384, -8, 506, 84, 506, 234], c.trim);
  // Walls round the rooms.
  box(g, 0, 230, 676, 498, 0, c.wall);
  for (let j = 0; j < 42; j++) for (const x of [0, 664]) box(g, x + (j % 2) * 5, 232 + j * 12, 7, 10, 1, mix(c.wall, "#3b2010", 0.12 + grain(j + x) * 0.12));
  box(g, 0, 230, 676, 12, 0, c.trim);
  box(g, 0, 472, 676, 12, 0, c.trim);
  box(g, 332, 242, 12, 486, 0, c.trim);
  box(g, -6, 714, 688, 15, 2, mix(c.wall, "#4a4a4a", 0.5));
  // Gutter and downpipe.
  box(g, -44, eave - 5, 46, 10, 4, "#e6e3da");
  box(g, 674, eave - 5, 46, 10, 4, "#e6e3da");
  wire(g, [-10, eave + 2, -10, eave + 16, -6, eave + 30, -6, 722], "#e6e3da", 7);
  if (h.problems.some((p) => p.kind === "gutter")) {
    for (let i = 0; i < 9; i++) oval(g, -42 + i * 5, eave - 7 - grain(i) * 6, 6, 3.4, i % 2 ? "#a3672e" : "#6f7d34", grain(i) * 3);
    if (h.sky === "rain" || h.sky === "storm") for (let i = 0; i < 5; i++) { const k = (t * 1.3 + i / 5) % 1; oval(g, -40 + i * 4, eave + k * k * 470, 2, 5, "#9fd0ea"); }
  }
}

function garden(g: Pen, h: House, s: Scene, dark: string) {
  const { t } = s;
  const r = s.looks("garden");
  const y0 = GROUND;
  const st = (slot: string) => r.items[slot] as StyleId;
  const bad = (k: string) => h.problems.some((p) => p.room === "garden" && p.kind === k);
  if (!r.reno) for (let i = 0; i < 12; i++) oval(g, grain(i + 3) * 676, y0 + 22 + grain(i + 13) * 140, 16 + grain(i) * 18, 5, "rgba(122,92,54,.4)");
  else for (let i = 0; i < 9; i++) if (i % 2) poly(g, [i * 75, y0 + 12, i * 75 + 75, y0 + 12, i * 80 + 60, y0 + 178, i * 80 - 20, y0 + 178], "rgba(255,255,255,.09)");
  // Path.
  const path = st("path");
  if (path === "old") poly(g, [318, y0, 358, y0, 376, y0 + 200, 300, y0 + 200], "#a98e67");
  else for (let i = 0; i < 9; i++) {
    const y = y0 + 4 + i * 20 + i * i * 0.35;
    const w = 25 + i * 2.2;
    if (path === "modern") box(g, 338 - w, y, w * 2, 15, 2, i % 2 ? "#cfd5da" : "#dfe4e8");
    else if (path === "bright") oval(g, 338 + (i % 2 ? 9 : -9), y + 8, w * 0.72, 8, ["#ef476f", "#ffd166", "#06b8a5", "#7b5cd6"][i % 4]!);
    else for (let k = 0; k < 3; k++) box(g, 338 - w + k * w * 0.68 + (i % 2) * 5, y, w * 0.6, 15, 4, ["#c98a63", "#b8785a", "#d59a72"][(i + k) % 3]!);
  }
  if (bad("lawn")) for (let i = 0; i < 260; i++) {
    const x = grain(i) * 676;
    const y = y0 + 24 + grain(i + 0.5) * 150;
    if (x > 296 && x < 380) continue;
    const hh = 14 + grain(i + 0.3) * 17;
    wire(g, [x, y, x + Math.sin(t * 1.5 + x * 0.05) * 3, y - hh], i % 3 ? dark : "#a5c96a", 2.4);
  }
  // Flower beds along the wall.
  const fl = st("flowers");
  for (const [x0, w] of [[50, 210], [416, 214]] as const) {
    oval(g, x0 + w / 2, y0 + 40, w / 2 + 9, 11, "#6b4a30");
    const winter = season(h).id === "winter";
    for (let i = 0; i < 13; i++) {
      const x = x0 + 8 + i * (w - 14) / 12;
      const y = y0 + 40 + (i % 3) * 3;
      if (fl === "old") { if (i % 3 === 0) wire(g, [x, y, x + 3, y - 12], "#8c8450", 2); continue; }
      wire(g, [x, y, x + Math.sin(t + i) * 1.5, y - 19 - (i % 3) * 5], "#4f8a42", 2.4);
      const fy = y - 21 - (i % 3) * 5;
      const fx = x + Math.sin(t + i) * 1.5;
      if (winter) { oval(g, fx, fy, 3.5, 3.5, "#d6e4ea"); continue; }
      if (fl === "modern") { for (let k = 0; k < 4; k++) oval(g, fx, fy - 4 + k * 4, 3.2, 3, "#9a86d8"); }
      else if (fl === "bright") { for (let k = 0; k < 6; k++) oval(g, fx + Math.cos(k * 1.05) * 5.500, fy + Math.sin(k * 1.05) * 5.500, 4, 4, ["#ffd23f", "#ef476f", "#ff8c42"][i % 3]!); oval(g, fx, fy, 3.6, 3.6, "#6b3f1d"); }
      else { oval(g, fx, fy, 7, 6, ["#e2574c", "#f2a7b5", "#ffffff"][i % 3]!); oval(g, fx, fy, 3, 3, ["#b83a32", "#e07f93", "#f3d77a"][i % 3]!); }
    }
  }
  feature(g, 562, y0 + 100, st("feature"), t, season(h).id === "winter");
  // Fence at the front, with a gap for the gate.
  const fs = st("fence");
  const col = fs === "old" ? "#8c7b67" : fs === "cosy" ? "#ffffff" : fs === "modern" ? "#4a5361" : "#ffd166";
  for (const [a, b] of [[-26, 290], [388, 704]] as const) {
    for (const yy of [118, 144]) box(g, a, y0 + yy, b - a, 6, 1, mix(col, "#000000", 0.18));
    for (let x = a, i = 0; x < b - 6; x += 19, i++) {
      if (bad("fence") && x > 430 && x < 512) { if (i % 2) { g.save(); g.translate(x, y0 + 158); g.rotate(1.2 + grain(i) * 0.6); box(g, 0, -40, 13, 52, 2, col); g.restore(); } continue; }
      const lean = fs === "old" ? (grain(i + a) - 0.5) * 0.16 : 0;
      g.save();
      g.translate(x + 6, y0 + 164);
      g.rotate(lean);
      if (fs === "modern") box(g, -7, -58, 15, 58, 0, i % 2 ? col : mix(col, "#ffffff", 0.12));
      else { const c = fs === "bright" ? ["#ffd166", "#06b8a5", "#ef476f"][i % 3]! : col; box(g, -6.500, -50, 13, 50, 1, c); if (fs === "bright") oval(g, 0, -50, 6.500, 6.500, c); else poly(g, [-6.500, -49, 0, -59, 6.500, -49], c); }
      g.restore();
    }
  }
  // Letterbox. The flag goes up when a bill is waiting.
  box(g, 378, y0 + 112, 5, 54, 1, "#6b4a30");
  box(g, 364, y0 + 90, 34, 24, 8, HOUSES[h.look % HOUSES.length]!.door);
  box(g, 364, y0 + 104, 34, 10, 1, HOUSES[h.look % HOUSES.length]!.door);
  box(g, 370, y0 + 98, 17, 3, 1, "rgba(0,0,0,.4)");
  const up = h.bills.length > 0;
  wire(g, up ? [399, y0 + 106, 399, y0 + 82] : [399, y0 + 106, 414, y0 + 106], "#f2efe6", 3);
  if (up) { poly(g, [399, y0 + 80, 413, y0 + 85, 399, y0 + 91], "#e23d32"); box(g, 368, y0 + 80, 20, 13, 1, "#ffffff"); wire(g, [369, y0 + 81, 378, y0 + 87, 387, y0 + 81], "#9aa7b0", 1.4); }
  const e = envOf(h, "garden", t, 0);
  for (const p of h.problems) if (p.room === "garden") {
    if (p.kind === "gutter") { oval(g, p.x - 26, y0 + 12, 40, 7, "rgba(95,150,180,.75)"); for (let i = 0; i < 6; i++) oval(g, p.x - 52 + i * 10, y0 + 10 + (i % 2) * 5, 6, 3, i % 2 ? "#a3672e" : "#6f7d34", i); }
    else { g.save(); g.translate(0, y0); drawTrouble(g, p.kind, "garden", p.x, p.y, p.age, e); g.restore(); }
  }
}

function feature(g: Pen, x: number, y: number, s: StyleId, t: number, ice: boolean) {
  oval(g, x, y + 3, 40, 7, "rgba(20,30,10,.2)");
  if (s === "old") { poly(g, [x - 30, y - 24, x + 22, y - 24, x + 12, y - 5, x - 20, y - 5], "#8f6d52"); oval(g, x + 26, y - 6, 9, 9, "#4b453d"); wire(g, [x - 30, y - 24, x - 48, y - 32], "#7a6a55", 4); wire(g, [x - 16, y - 5, x - 20, y + 3], "#7a6a55", 4); return; }
  if (s === "cosy") { poly(g, [x - 9, y, x + 9, y, x + 5, y - 38, x - 5, y - 38], "#c9c2b2"); oval(g, x, y, 17, 5, "#b8b09e"); oval(g, x, y - 40, 30, 9, "#d8d1c0"); oval(g, x, y - 42, 24, 5, ice ? "#e9f4f8" : "#7fc4df"); oval(g, x + 9, y - 51, 8, 6, "#c8684a"); oval(g, x + 15, y - 56, 4.500, 4.500, "#8a5a34"); poly(g, [x + 19, y - 56, x + 24, y - 55, x + 19, y - 53], "#e9a13b"); poly(g, [x + 3, y - 52, x - 6, y - 57, x + 3, y - 48], "#8a5a34"); return; }
  if (s === "modern") { oval(g, x, y - 4, 44, 13, "#b9c2ca"); oval(g, x, y - 7, 39, 10, ice ? "#e9f4f8" : "#6dbbd8"); box(g, x - 4, y - 46, 8, 40, 3, "#aab4bf"); if (!ice) for (let i = 0; i < 16; i++) { const k = (t * 0.9 + i / 16) % 1; const d = i % 2 ? 1 : -1; oval(g, x + d * k * 28, y - 48 - Math.sin(k * 3.14) * 18 + k * k * 42, 2.4, 2.8, "#d3eefa"); } return; }
  for (const k of [-34, 34]) wire(g, [x + k, y - 18, x + k * 1.05, y + 3], "#59616f", 4);
  oval(g, x, y - 20, 46, 13, "#7b5cd6"); oval(g, x, y - 21, 37, 9, "#22262d");
  const b = Math.abs(Math.sin(t * 2.2)) * 32;
  oval(g, x, y - 32 - b, 10, 10, "#ffd23f"); g.fillStyle = "#ef476f"; g.beginPath(); g.arc(x, y - 32 - b, 10, 0.2, 1.8); g.fill();
}

// ---- who lives here --------------------------------------------------------

function person(g: Pen, w: Walker, t: number, sleepy: boolean) {
  const step = w.walk ? Math.sin(t * 8) : 0;
  g.save();
  g.translate(w.x, 220 - Math.abs(step) * 2);
  oval(g, 0, 2, 19, 4, "rgba(20,14,8,.2)");
  g.scale(w.dir, 1);
  wire(g, [-3, -34, -3 - step * 10, -3], "#39506b", 9);
  wire(g, [4, -34, 4 + step * 10, -3], "#456080", 9);
  oval(g, 0 - step * 10, -1, 7, 4, "#5b3b28");
  oval(g, 7 + step * 10, -1, 7, 4, "#5b3b28");
  wire(g, [-6, -62, -11 + step * 9, -38], "#d18e3a", 7);
  box(g, -12, -70, 25, 40, 9, "#eda944");
  box(g, -12, -40, 25, 9, 2, "#456080");
  wire(g, [8, -62, 13 - step * 9, -38], "#f0b558", 7);
  oval(g, 13 - step * 9, -36, 4, 4, "#c98d68");
  oval(g, 1, -83, 14, 15, "#c98d68");
  g.fillStyle = "#3a2618"; g.beginPath(); g.arc(-1, -87, 15, 2.7, 6.1); g.quadraticCurveTo(4, -90, -4, -86); g.quadraticCurveTo(-9, -80, -13, -76); g.fill();
  oval(g, -12, -93, 7, 7, "#3a2618");
  const blink = sleepy ? 0.5 : (t % 4 < 0.12 ? 0.3 : 2.1);
  oval(g, 6, -83, 1.7, blink, "#241812");
  oval(g, 12, -83, 1.5, blink, "#241812");
  ring(g, 8, -78, 3.500, "#8a4a35", 1.4, 0.3, 2.6);
  g.restore();
}
function cat(g: Pen, w: Walker, t: number) {
  const step = w.walk ? Math.sin(t * 11) : 0;
  const c = "#4b4f58";
  g.save();
  g.translate(w.x, 224);
  oval(g, 0, 1, 17, 3, "rgba(20,14,8,.2)");
  g.scale(w.dir, 1);
  g.strokeStyle = c; g.lineWidth = 5; g.lineCap = "round";
  g.beginPath();
  if (w.walk) { g.moveTo(-14, -14); g.quadraticCurveTo(-25, -22, -22 + Math.sin(t * 3) * 3, -35); g.stroke(); for (const [k, m] of [[-11, 1], [-6, -1], [7, 1], [12, -1]] as const) wire(g, [k, -9, k + step * m * 4, -1], c, 4.500); oval(g, 0, -14, 17, 8, c); oval(g, 17, -21, 9, 8, c); poly(g, [10, -26, 12, -36, 17, -28], c); poly(g, [17, -28, 23, -35, 24, -25], c); oval(g, 20, -22, 1.6, 2, "#e9d36a"); }
  else { g.moveTo(-10, -3); g.quadraticCurveTo(-26, -2, -22, -12 + Math.sin(t * 2) * 3); g.stroke(); oval(g, -1, -11, 12, 12, c); oval(g, 4, -9, 5, 8, "#d9dbe0"); oval(g, 6, -27, 9.500, 8.500, c); poly(g, [-2, -30, -1, -41, 5, -34], c); poly(g, [7, -34, 13, -41, 14, -29], c); oval(g, 4, -27, 1.6, 2.1, "#e9d36a"); oval(g, 10, -27, 1.6, 2.1, "#e9d36a"); oval(g, 7, -23.500, 1.4, 1, "#d98a8a"); }
  g.restore();
}

export const newWalker = (room: RoomId, x: number): Walker => ({ room, x, to: x, dir: 1, walk: false, wait: 2, next: null });
/** Strolls about, and leaves lights on, which is why the power bill grows. */
export function stroll(w: Walker, dt: number, speed: number, rooms: RoomId[], onEnter?: (r: RoomId) => void) {
  if (w.walk) {
    const d = w.to - w.x;
    w.dir = d > 0 ? 1 : -1;
    if (Math.abs(d) < speed * dt) {
      w.x = w.to;
      w.walk = false;
      if (w.next) {
        w.room = w.next;
        w.next = null;
        const left = Math.random() < 0.5;
        w.x = left ? 14 : RW - 14;
        w.to = 50 + Math.random() * 220;
        w.walk = true;
        onEnter?.(w.room);
      } else w.wait = 2 + Math.random() * 6;
    } else w.x += w.dir * speed * dt;
    return;
  }
  w.wait -= dt;
  if (w.wait > 0) return;
  w.walk = true;
  if (Math.random() < 0.4 && rooms.length > 1) {
    const other = rooms.filter((r) => r !== w.room);
    w.next = other[Math.floor(Math.random() * other.length)]!;
    w.to = w.x < RW / 2 ? 12 : RW - 12;
  } else w.to = 34 + Math.random() * 250;
}

/** World point of a problem's marker. */
export const spotOf = (room: RoomId, x: number, y: number): [number, number] => [PLACE[room][0] + x, PLACE[room][1] + y];
export const roomAt = (x: number, y: number): RoomId | null => {
  for (const r of ROOMS) {
    const [rx, ry, w, h] = PLACE[r.id];
    if (x >= rx - 6 && x <= rx + w + 6 && y >= ry - 6 && y <= ry + h + 6) {
      if (r.id === "attic" && y < 87 - Math.min(x - rx, rx + w - x) * 0.73 - 16) return null;
      return r.id;
    }
  }
  return null;
};
export const isUrgent = (k: string) => !!KINDS[k as keyof typeof KINDS]?.urgent;

let bare: House | null = null;
/** One garden thing in one style, for the small pictures. */
export function drawGardenPart(g: Pen, slot: string, style: StyleId) {
  bare ??= { ...newHouse(), problems: [], bills: [] };
  const look: Look = { wall: "old", floor: "old", items: { fence: "old", flowers: "old", path: "old", feature: "old", [slot]: style }, cond: 100, reno: true, light: false };
  g.save();
  g.translate(0, -GROUND);
  box(g, -40, GROUND - 60, 760, 60, 0, HOUSES[0]!.wall);
  box(g, -40, GROUND, 760, 260, 0, LAWN.spring[0]);
  garden(g, bare, { t: 1.2, looks: () => look } as unknown as Scene, LAWN.spring[1]);
  g.restore();
}
