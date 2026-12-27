/** Joins the rules, the drawing and the fingers together. React only reads snapshots of this. */
import { box, type Look, oval, type Pen, poly, ring, SPOT as SPOTS } from "./art";
import { Audio } from "./audio";
import { KINDS, type KindId, type MiniKind, ROOM, type RoomId, type Skin, TOOLS, type ToolId, type UpId, UPS } from "./data";
import { drawSky, drawWorld, newWalker, PLACE, roomAt, type Scene, spotOf, stroll, type Walker, WORLD } from "./house";
import { makeMini, type Mini, miniFor, SIZE } from "./mini";
import * as S from "./sim";

export type Task =
  | { is: "problem"; id: number; kind: KindId; room: RoomId }
  | { is: "job"; id: number; kind: KindId; who: string }
  | { is: "reno"; room: RoomId; step: number }
  | { is: "paint"; room: RoomId };
export interface Result { stars: number; title: string; text: string; next: string }
export interface Snap {
  house: S.House;
  view: RoomId | null;
  /** The problem that was tapped, shown first in the room panel. */
  target: number | null;
  task: Task | null;
  mini: { title: string; help: string; progress: number; stars: number; touched: boolean } | null;
  result: Result | null;
  deco: { room: RoomId; part: string; pick: string } | null;
  toast: { text: string; tone: "good" | "bad" | "info" } | null;
  urgent: { id: number; kind: KindId; room: RoomId; left: number } | null;
  paused: boolean;
}

/** The three jobs in each renovation. */
const STEPS: Record<"room" | "attic" | "garden", { skin: Skin; mini: MiniKind; title: string }[]> = {
  room: [{ skin: "strip", mini: "rub", title: "Strip the old wallpaper" }, { skin: "crack", mini: "rub", title: "Fill the cracks" }, { skin: "hammer", mini: "timing", title: "Nail down the floor" }],
  attic: [{ skin: "roof", mini: "place", title: "Mend the roof" }, { skin: "wires", mini: "wires", title: "Wire up the lights" }, { skin: "hammer", mini: "timing", title: "Lay the floorboards" }],
  garden: [{ skin: "lawn", mini: "rub", title: "Cut everything back" }, { skin: "fence", mini: "place", title: "Mend the fence" }, { skin: "hammer", mini: "timing", title: "Build the edging" }],
};
export const stepsOf = (r: RoomId) => STEPS[r === "attic" || r === "garden" ? r : "room"];

const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2);
const COLOURS = ["#e2574c", "#3f86c6", "#e9b13b", "#4aa564", "#8a5bc0", "#ffffff"];
interface View { x: number; y: number; w: number; h: number }

export class Stage {
  readonly audio = new Audio();
  house: S.House;
  private snap: Snap;
  private subs = new Set<() => void>();
  private view: RoomId | null = null;
  private target: number | null = null;
  private task: Task | null = null;
  private mini: Mini | null = null;
  private touched = false;
  private result: Result | null = null;
  private deco: Snap["deco"] = null;
  private toasts: { text: string; tone: "good" | "bad" | "info" }[] = [];
  private toastLeft = 0;
  private paused = false;
  /** True while a sheet covers the house. */
  private covered = false;
  private t = 0;
  private from: View | null = null;
  private to: View | null = null;
  private slide = 1;
  private zoom = 0;
  private walker: Walker = newWalker("living", 190);
  private cat: Walker = newWalker("kitchen", 250);
  private reveal: { room: RoomId; old: Look; k: number } | null = null;
  private bits: { x: number; y: number; vx: number; vy: number; k: number; c: string; r: number }[] = [];
  private floats: { x: number; y: number; k: number; text: string; c: string }[] = [];
  private size = { w: 0, h: 0, dpr: 1 };
  private sinceEmit = 0;
  private sinceSave = 0;
  private alarmed = 0;
  private doneFor = 0;

  constructor(house: S.House = S.load()) {
    this.house = house;
    // A renovation whose last step was done just before the game was closed.
    for (const [r, n] of Object.entries(house.works) as [RoomId, number][]) if (n >= stepsOf(r).length) S.finishReno(house, r);
    if (!house.started) this.say("Welcome home! Tap the drip in the kitchen to fix it.");
    this.snap = this.make();
  }

  // ---- for React ----------------------------------------------------------
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  read = () => this.snap;
  private make(): Snap {
    const u = this.house.problems.filter((p) => KINDS[p.kind].urgent).sort((a, b) => b.age - a.age)[0];
    return {
      house: this.house, view: this.view, target: this.target, task: this.task, result: this.result, deco: this.deco, paused: this.paused,
      mini: this.mini && { title: this.title(), help: this.mini.help, progress: this.mini.progress, stars: this.mini.stars, touched: this.touched },
      toast: this.toasts[0] ?? null,
      urgent: u ? { id: u.id, kind: u.kind, room: u.room, left: Math.max(0, KINDS[u.kind].urgent! * (u.kind === "fire" && this.house.ups.includes("alarm") ? 2 : 1) - u.age) } : null,
    };
  }
  private emit() { this.sinceEmit = 0; this.snap = this.make(); for (const f of this.subs) f(); }
  private commit() { S.claimQuests(this.house, this.say); S.save(this.house); this.sinceSave = 0; this.emit(); }

  say = (text: string, tone: "good" | "bad" | "info" = "info") => {
    if (this.toasts.some((x) => x.text === text)) return;
    // Bad news goes ahead of the rest of the queue.
    if (tone === "bad" && this.toasts.length > 1) this.toasts.splice(1, 0, { text, tone });
    else this.toasts.push({ text, tone });
    if (this.toasts.length > 5) this.toasts.splice(3, 1);
    if (this.toasts.length === 1) this.toastLeft = 3.4;
    if (tone === "bad") this.audio.notice();
    else if (tone === "good") this.audio.coins();
  };

  private title() {
    const t = this.task;
    if (!t) return "";
    if (t.is === "reno") return stepsOf(t.room)[t.step]!.title;
    if (t.is === "paint") return `Paint ${ROOM[t.room].the}`;
    return KINDS[t.kind].name;
  }

  setPaused(p: boolean) { this.paused = p; this.emit(); }
  setCovered(c: boolean) { this.covered = c; }

  // ---- moving about ---------------------------------------------------------
  go(room: RoomId | null, target: number | null = null) {
    this.audio.tap();
    this.view = room;
    this.target = target;
    this.deco = null;
    this.aim();
    this.emit();
  }
  private aim(now = false) {
    this.from = this.camera();
    this.to = this.fit(this.view);
    this.slide = now || !this.from ? 1 : 0;
  }
  private fit(room: RoomId | null): View {
    const { w, h } = this.size;
    if (!w || !h) return { ...WORLD };
    const r = room ? PLACE[room] : [WORLD.x, WORLD.y, WORLD.w, WORLD.h];
    const pad = room ? 12 : 0;
    let [x, y, rw, rh] = [r[0]! - pad, r[1]! - pad, r[2]! + pad * 2, r[3]! + pad * 2];
    // The garden is long and thin, so stand further back.
    if (room === "garden") { y -= 60; rh += 74; }
    // Leave room for the message at the top.
    const top = Math.min(room ? 30 : 0, h * 0.08);
    const k = Math.min(w / rw, (h - top) / rh);
    const vw = w / k;
    const vh = h / k;
    x -= (vw - rw) / 2;
    y -= (vh - rh) * (room === "garden" ? 0.95 : room ? 0.55 : 0.8) + (top / k) * 0.45;
    return { x, y, w: vw, h: vh };
  }
  private camera(): View | null {
    const { from: a, to: b } = this;
    if (!b) return null;
    if (!a || this.slide >= 1) return b;
    const k = ease(this.slide);
    const m = (p: number, q: number) => p + (q - p) * k;
    return { x: m(a.x, b.x), y: m(a.y, b.y), w: m(a.w, b.w), h: m(a.h, b.h) };
  }

  // ---- lights, bills, shopping ------------------------------------------------
  light(room: RoomId) {
    const r = this.house.rooms[room];
    r.light = !r.light;
    this.audio.light();
    this.commit();
  }
  lightsOff() {
    for (const r of Object.values(this.house.rooms)) r.light = false;
    this.audio.light();
    this.commit();
  }
  pay(id: number) {
    if (S.payBill(this.house, id)) this.audio.spend();
    else this.audio.fx("bad");
    this.commit();
  }
  up(u: UpId) {
    if (!S.buyUp(this.house, u)) return this.audio.fx("bad");
    this.audio.cheer();
    this.say(`${UPS[u].name}: fitted.`, "good");
    this.commit();
  }
  tool(t: ToolId) {
    if (!S.buyTool(this.house, t)) return this.audio.fx("bad");
    this.audio.cheer();
    this.say(`${TOOLS[t].name}: it's yours.`, "good");
    this.commit();
  }
  pro(id: number) {
    const p = this.house.problems.find((x) => x.id === id);
    if (!p || !S.callPro(this.house, id)) return this.audio.fx("bad");
    this.house.started = true;
    this.target = null;
    this.say(`The ${KINDS[p.kind].who.toLowerCase()} has sorted it out.`, "good");
    this.burst(12);
    this.commit();
  }

  // ---- decorating ---------------------------------------------------------------
  decorate(room: RoomId, part?: string) {
    this.audio.tap();
    this.view = room;
    this.target = null;
    const first = part ?? (room === "garden" ? "flowers" : ROOM[room].slots.find((s) => this.house.rooms[room].items[s.id] === "old")?.id ?? "wall");
    this.deco = { room, part: first, pick: S.current(this.house, room, first) };
    this.aim();
    this.emit();
  }
  part(part: string) {
    if (!this.deco) return;
    this.audio.tap();
    this.deco = { room: this.deco.room, part, pick: S.current(this.house, this.deco.room, part) };
    this.emit();
  }
  choose(pick: string) {
    if (!this.deco) return;
    this.audio.tap();
    this.deco = { ...this.deco, pick };
    // Something already paid for goes straight in.
    const p = { room: this.deco.room, part: this.deco.part, id: pick };
    if (pick !== S.current(this.house, p.room, p.part) && S.priceOf(this.house, p) === 0) { S.setPart(this.house, p); this.commit(); }
    this.emit();
  }
  buy() {
    const d = this.deco;
    if (!d) return;
    const old = { ...this.look(d.room), wall: this.house.rooms[d.room].wall };
    const p = { room: d.room, part: d.part, id: d.pick };
    const was = S.matching(this.house, d.room);
    if (!S.buy(this.house, p)) return this.audio.fx("bad");
    this.audio.spend();
    if (d.part === "wall") {
      this.start({ is: "paint", room: d.room }, makeMini("rub", { skin: "paint", tool: S.has(this.house, "brush"), wall: old.wall, to: d.pick }));
      this.reveal = { room: d.room, old, k: 0 };
      this.commit();
      return;
    }
    const m = S.matching(this.house, d.room);
    if (m && !was) this.say(`${ROOM[d.room].name} all matches. That's worth extra!`, "good");
    this.burst(16);
    this.commit();
  }

  // ---- the repair games --------------------------------------------------------------
  private start(task: Task, mini: Mini) {
    this.task = task;
    this.mini = mini;
    this.toasts = this.toasts.filter((x) => !x.text.startsWith("Welcome"));
    this.mini.fx = (f) => this.audio.fx(f);
    this.touched = false;
    this.result = null;
    this.doneFor = 0;
    this.emit();
  }
  fix(id: number) {
    const p = this.house.problems.find((x) => x.id === id);
    if (!p) return;
    const parts = KINDS[p.kind].parts;
    if (this.house.money < parts) return this.audio.fx("bad");
    this.house.money -= parts;
    this.view = p.room;
    this.aim();
    this.start({ is: "problem", id, kind: p.kind, room: p.room }, miniFor(p.kind, this.house.tools));
  }
  work(id: number) {
    const j = this.house.jobs.find((x) => x.id === id);
    if (j) this.start({ is: "job", id, kind: j.kind, who: j.who }, miniFor(j.kind, this.house.tools));
  }
  renovate(room: RoomId) {
    const fresh = this.house.works[room] === undefined;
    if (!S.startReno(this.house, room)) return this.audio.fx("bad");
    if (fresh) this.audio.spend();
    this.view = room;
    this.deco = null;
    this.aim();
    const step = this.house.works[room] ?? 0;
    const s = stepsOf(room)[step]!;
    this.start({ is: "reno", room, step }, makeMini(s.mini, { skin: s.skin, wall: this.house.rooms[room].wall, tool: this.house.tools.some((t) => TOOLS[t].minis.includes(s.mini)) }));
    S.save(this.house);
  }
  /** Leave a repair before it's done. Parts that weren't used go back. */
  leave() {
    const t = this.task;
    if (t?.is === "problem" && !this.result) this.house.money += KINDS[t.kind].parts;
    if (t?.is === "paint" && !this.result) return this.endPaint();
    this.audio.tap();
    this.close();
  }
  private close() {
    this.mini = null;
    this.task = null;
    this.result = null;
    this.commit();
  }
  private endPaint() {
    this.close();
    if (this.reveal) this.reveal.k = 0.001;
    this.audio.cheer();
    this.burst(30);
  }
  private finished() {
    const t = this.task!;
    const m = this.mini!;
    const h = this.house;
    const n = m.stars;
    const well = ["", "Fixed!", "Nice work!", "Perfect!"][n]!;
    if (t.is === "problem") {
      S.solve(h, t.id, n);
      h.started = true;
      this.target = null;
      const saved = KINDS[t.kind].pro - KINDS[t.kind].parts;
      this.result = { stars: n, title: well, text: `You saved $${saved} by doing it yourself.`, next: "Done" };
    } else if (t.is === "job") {
      const pay = S.finishJob(h, t.id, n);
      this.audio.coins();
      this.result = { stars: n, title: well, text: `${t.who} paid you $${pay}.${n < 3 ? " Quicker work earns more." : " That includes a tip!"}`, next: "Done" };
    } else if (t.is === "reno") {
      h.works[t.room] = t.step + 1;
      h.xp += n * 5;
      const all = stepsOf(t.room).length;
      const last = t.step + 1 >= all;
      this.result = { stars: n, title: well, text: last ? "That was the last step. Come and see!" : `Step ${t.step + 1} of ${all} is done.`, next: last ? "Show me" : "Next step" };
    } else { this.endPaint(); return; }
    this.confetti(40);
    S.claimQuests(h, this.say);
    S.save(h);
    this.emit();
  }
  next() {
    const t = this.task;
    if (t?.is !== "reno") { this.audio.tap(); this.close(); return; }
    if (t.step + 1 < stepsOf(t.room).length) { this.renovate(t.room); return; }
    const old = this.look(t.room);
    S.finishReno(this.house, t.room);
    this.close();
    this.view = t.room;
    this.aim(true);
    this.reveal = { room: t.room, old, k: 0.001 };
    this.audio.cheer();
    this.burst(60);
    this.say(ROOM[t.room].reno.after, "good");
    this.emit();
  }

  move() { this.house = S.moveHouse(this.house); this.fresh("Welcome to your new house! There's plenty to do."); }
  restart() { this.house = S.newHouse(); this.fresh("Welcome home! Tap the drip in the kitchen to fix it."); }
  private fresh(words: string) {
    this.toasts = [];
    this.view = null; this.deco = null; this.target = null; this.mini = null; this.task = null; this.result = null; this.reveal = null; this.paused = false;
    this.walker = newWalker("living", 190);
    this.cat = newWalker("kitchen", 250);
    this.say(words);
    this.aim();
    this.commit();
  }

  // ---- little rewards ------------------------------------------------------------------
  private confetti(n: number) {
    const { w, h } = this.size;
    for (let i = 0; i < n; i++) this.bits.push({ x: w / 2 + (Math.random() - 0.5) * w * 0.5, y: h * 0.45, vx: (Math.random() - 0.5) * 340, vy: -120 - Math.random() * 330, k: 0, c: COLOURS[i % 6]!, r: Math.random() * 6 });
  }
  private burst(n: number) { this.confetti(n); }

  // ---- the canvas ----------------------------------------------------------------------
  attach(canvas: HTMLCanvasElement) {
    const g = canvas.getContext("2d");
    if (!g) return () => {};
    let raf = 0;
    let last = performance.now();
    let skip = 0;
    const size = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (!r.width || !r.height) return;
      this.size = { w: r.width, h: r.height, dpr };
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      this.aim(true);
      this.paint(g);
    };
    const watch = new ResizeObserver(size);
    watch.observe(canvas);
    size();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      skip += Math.min(0.1, (now - last) / 1000);
      last = now;
      // A repair or a moving camera gets every frame. The quiet house gets thirty a second.
      if (!this.mini && this.slide >= 1 && !this.reveal && !this.bits.length && skip < 0.03) return;
      this.step(skip);
      skip = 0;
      this.paint(g);
    };
    raf = requestAnimationFrame(frame);
    const at = (e: PointerEvent): [number, number] => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    let held = -1;
    const down = (e: PointerEvent) => {
      this.audio.wake();
      if (held !== -1) return;
      held = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch { /* the finger has already gone */ }
      this.press(...at(e));
    };
    const move = (e: PointerEvent) => { if (this.mini && !this.result && (held === e.pointerId || e.pointerType === "mouse")) {
      // Some browsers give an empty list here.
      const all = held === e.pointerId ? (e.getCoalescedEvents?.() ?? []) : [];
      for (const c of all.length ? all : [e]) this.mini.move(...this.toMini(...at(c)));
    } };
    const up = (e: PointerEvent) => { if (held !== e.pointerId) return; held = -1; this.mini?.up(); };
    const hide = () => { if (document.hidden) { S.save(this.house); this.mini?.up(); held = -1; } last = performance.now(); };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", hide);
    return () => {
      cancelAnimationFrame(raf);
      watch.disconnect();
      S.save(this.house);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", hide);
    };
  }

  /** Where the 360 box of a repair sits on the canvas. */
  private frameBox() {
    const { w, h } = this.size;
    const s = Math.min(w - 16, h - 16, 760);
    return { x: (w - s) / 2, y: (h - s) / 2, k: s / SIZE };
  }
  private toMini(x: number, y: number): [number, number] { const b = this.frameBox(); return [(x - b.x) / b.k, (y - b.y) / b.k]; }

  key() { if (this.mini && !this.result) { this.touched = true; this.mini.key(); this.emit(); } }

  private marks() {
    const v = this.camera();
    if (!v || this.deco) return [];
    const k = this.size.w / v.w;
    return this.house.problems.filter((p) => !this.view || p.room === this.view).map((p) => {
      const [x, y] = spotOf(p.room, p.x, p.y);
      return { p, x: (x - v.x) * k, y: (y - v.y) * k - (this.view ? 6 : 0) };
    });
  }

  private press(x: number, y: number) {
    if (this.mini) { if (!this.result) { if (!this.touched) { this.touched = true; this.emit(); } this.mini.down(...this.toMini(x, y)); } return; }
    const v = this.camera();
    if (!v || this.covered) return;
    let best: { p: S.Problem; d: number } | null = null;
    for (const m of this.marks()) { const d = Math.hypot(m.x - x, m.y - y); if (d < 30 && (!best || d < best.d)) best = { p: m.p, d }; }
    if (best) return this.go(best.p.room, best.p.id);
    const k = v.w / this.size.w;
    const wx = v.x + x * k;
    const wy = v.y + y * k;
    // The cat likes a stroke.
    if (this.view === this.cat.room && !this.deco) {
      const [cx, cy] = PLACE[this.cat.room];
      if (Math.hypot(cx + this.cat.x - wx, cy + 206 - wy) < 30) { this.cat.walk = false; this.cat.wait = 3; this.audio.purr(); this.floats.push({ x: cx + this.cat.x, y: cy + 180, k: 0, text: "♥", c: "#e2574c" }); return; }
    }
    const room = roomAt(wx, wy);
    if (this.deco) {
      if (room !== this.deco.room) return;
      const [rx, ry] = PLACE[room];
      const hit = this.spotAt(room, wx - rx, wy - ry);
      if (hit) this.part(hit);
      return;
    }
    if (room && Math.hypot(wx - 384, wy - 832) < 34) { this.audio.tap(); this.onMail(); return; }
    if (room !== this.view) this.go(room);
  }
  onMail: () => void = () => {};
  spotAt(room: RoomId, x: number, y: number): string | null {
    let hit: string | null = null;
    let small = 1e9;
    for (const [slot, [a, b, w, h]] of Object.entries(SPOTS[room])) if (x >= a && x <= a + w && y >= b && y <= b + h && w * h < small) { small = w * h; hit = slot; }
    return hit ?? (room === "garden" ? null : y > 178 ? "floor" : "wall");
  }

  private step(dt: number) {
    this.t += dt;
    const h = this.house;
    if (this.slide < 1) this.slide = Math.min(1, this.slide + dt * 2.4);
    this.zoom += ((this.view ? 1 : 0) - this.zoom) * Math.min(1, dt * 7);
    if (this.toasts.length && !this.mini) {
      this.toastLeft -= dt;
      if (this.toastLeft <= 0) { this.toasts.shift(); this.toastLeft = 3.2; this.emit(); }
    }
    for (const b of this.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 520 * dt; b.k += dt * 0.55; b.r += dt * 5; }
    this.bits = this.bits.filter((b) => b.k < 1);
    for (const f of this.floats) { f.k += dt * 0.8; f.y -= dt * 26; }
    this.floats = this.floats.filter((f) => f.k < 1);
    if (this.reveal && !this.mini) { this.reveal.k += dt * 0.62; if (this.reveal.k >= 1) this.reveal = null; }
    if (this.mini) {
      this.mini.tick(dt);
      if (this.mini.done && !this.result) { this.doneFor += dt; if (this.doneFor > 0.55) this.finished(); }
    } else if (!this.paused && !this.covered && !this.deco) {
      const day = h.day;
      const bills = h.bills.length;
      const n = h.problems.length;
      S.tick(h, dt, this.say);
      const rooms = (Object.keys(PLACE) as RoomId[]).filter((r) => r !== "garden" && S.isOpen(h, r));
      stroll(this.walker, dt, 46, rooms, (r) => { if (Math.random() < (S.isDark(h) ? 0.9 : 0.35)) h.rooms[r].light = true; });
      stroll(this.cat, dt, 62, rooms);
      if (h.day !== day || h.bills.length !== bills) this.commit();
      else if (h.problems.length !== n) this.emit();
      if (h.problems.some((p) => p.kind === "fire")) { this.alarmed -= dt; if (this.alarmed <= 0) { this.alarmed = h.ups.includes("alarm") ? 3 : 7; this.audio.alarm(); } }
      this.sinceSave += dt;
      if (this.sinceSave > 8) { this.sinceSave = 0; S.save(h); }
    }
    this.sinceEmit += dt;
    if (this.sinceEmit > 0.25) this.emit();
  }

  private look(r: RoomId): Look {
    const room = this.house.rooms[r];
    const look: Look = { wall: room.wall, floor: room.floor, items: { ...room.items }, cond: room.cond, reno: room.reno, light: room.light };
    const d = this.deco;
    if (d && d.room === r) { if (d.part === "wall") look.wall = d.pick; else if (d.part === "floor") look.floor = d.pick; else look.items[d.part] = d.pick as never; look.light = true; }
    return look;
  }

  private paint(g: Pen) {
    const { w, h, dpr } = this.size;
    if (!w) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.mini) this.paintMini(g, w, h);
    else this.paintHouse(g, w, h);
    for (const b of this.bits) { g.globalAlpha = 1 - b.k; g.save(); g.translate(b.x, b.y); g.rotate(b.r); box(g, -4, -3, 9, 6, 1, b.c); g.restore(); }
    g.globalAlpha = 1;
  }

  private paintMini(g: Pen, w: number, h: number) {
    const m = this.mini!;
    const b = this.frameBox();
    g.fillStyle = m.bg;
    g.fillRect(0, 0, w, h);
    g.save();
    g.translate(b.x, b.y);
    g.scale(b.k, b.k);
    g.beginPath();
    g.roundRect(0, 0, SIZE, SIZE, 16);
    g.clip();
    m.draw(g, this.t);
    g.restore();
  }

  private paintHouse(g: Pen, w: number, h: number) {
    const v = this.camera();
    if (!v) return;
    const k = w / v.w;
    const scene: Scene = { t: this.t, focus: this.view, zoom: this.zoom, walker: this.walker, cat: this.cat, looks: (r) => this.look(r), view: v };
    const world = () => { g.save(); g.scale(k, k); g.translate(-v.x, -v.y); drawWorld(g, this.house, scene); g.restore(); };
    drawSky(g, w, h, this.house, this.t);
    world();
    const r = this.reveal;
    if (r) {
      const [rx, ry, rw, rh] = PLACE[r.room];
      const e = ease(Math.max(0, Math.min(1, r.k * 1.5 - 0.4)));
      const x = (rx + rw * e - v.x) * k;
      g.save();
      g.beginPath();
      g.rect(x, (ry - v.y) * k, (rx + rw - v.x) * k - x, (rh + (r.room === "garden" ? 60 : 0)) * k);
      g.clip();
      const reno = this.house.rooms[r.room];
      const keep = { wall: reno.wall, floor: reno.floor, items: reno.items, reno: reno.reno };
      Object.assign(reno, { wall: r.old.wall, floor: r.old.floor, items: r.old.items, reno: r.old.reno });
      world();
      Object.assign(reno, keep);
      g.restore();
      if (e < 1) { box(g, x - 3, (ry - v.y) * k, 6, rh * k, 3, "#ffffff"); }
    }
    for (const f of this.floats) { g.globalAlpha = 1 - f.k; g.font = "700 26px Manrope, system-ui, sans-serif"; g.textAlign = "center"; g.fillStyle = f.c; g.fillText(f.text, (f.x - v.x) * k, (f.y - v.y) * k); g.globalAlpha = 1; }
    for (const m of this.marks()) this.mark(g, m.p, m.x, m.y);
    if (this.deco && this.deco.part !== "wall" && this.deco.part !== "floor") {
      const s = SPOTS[this.deco.room][this.deco.part];
      if (s) { const [rx, ry] = PLACE[this.deco.room]; g.setLineDash([7, 6]); g.lineDashOffset = -this.t * 14; g.strokeStyle = "#ffffff"; g.lineWidth = 2.500; g.beginPath(); g.roundRect((rx + s[0] - v.x) * k - 3, (ry + s[1] - v.y) * k - 3, s[2] * k + 6, s[3] * k + 6, 10); g.stroke(); g.setLineDash([]); }
    }
    if (this.paused) { g.fillStyle = "rgba(16,24,28,.55)"; g.fillRect(0, 0, w, h); g.font = "700 26px Fraunces, Manrope, serif"; g.textAlign = "center"; g.fillStyle = "#ffffff"; g.fillText("Paused", w / 2, h / 2); }
  }

  /** A round badge over something that needs fixing. The ring runs down when it's urgent. */
  private mark(g: Pen, p: S.Problem, x: number, y: number) {
    const k = KINDS[p.kind];
    const limit = (k.urgent ?? 0) * (p.kind === "fire" && this.house.ups.includes("alarm") ? 2 : 1);
    const on = this.target === p.id;
    const b = Math.sin(this.t * (limit ? 8 : 3) + p.id) * (limit ? 2 : 1.4);
    const r = (on ? 21 : 18) + b * 0.5;
    const c = limit ? "#d8332a" : p.age > 60 ? "#e0661f" : "#f0a52e";
    if (!this.house.started && p.kind === "tap") { const q = (this.t * 0.9) % 1; g.globalAlpha = 1 - q; ring(g, x, y, r + 4 + q * 24, "#ffffff", 5); g.globalAlpha = 1; }
    oval(g, x, y + 3, r + 2, r + 2, "rgba(0,0,0,.28)");
    oval(g, x, y, r + 2.500, r + 2.500, "#ffffff");
    oval(g, x, y, r, r, c);
    if (limit) ring(g, x, y, r + 5, "#ffdf5a", 4, -1.57, -1.57 + 6.283 * Math.max(0, 1 - p.age / limit));
    g.save();
    g.translate(x, y);
    icon(g, k.skin);
    g.restore();
  }
}

/** White pictures on the badges. */
function icon(g: Pen, s: Skin) {
  const w = "#ffffff";
  const line = (pts: number[], n = 3) => { g.strokeStyle = w; g.lineWidth = n; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); g.moveTo(pts[0]!, pts[1]!); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i]!, pts[i + 1]!); g.stroke(); };
  if (s === "tap" || s === "burst") { g.fillStyle = w; g.beginPath(); g.moveTo(0, -11); g.quadraticCurveTo(9, 1, 6, 6); g.arc(0, 4, 7, 0.3, 2.84); g.quadraticCurveTo(-9, 1, 0, -11); g.fill(); }
  else if (s === "plunger") { line([0, -11, 0, 0]); poly(g, [-8, 9, -5, 0, 5, 0, 8, 9], w); }
  else if (s === "roof") { line([-10, 1, 0, -8, 10, 1]); line([-6, 1, -6, 8, 6, 8, 6, 1]); }
  else if (s === "wires" || s === "parts") poly(g, [2, -11, -7, 2, -1, 2, -3, 11, 7, -3, 1, -3], w);
  else if (s === "boiler") { line([0, -10, 0, 3]); oval(g, 0, 7, 4.500, 4.500, w); line([5, -8, 8, -8], 2); line([5, -3, 8, -3], 2); }
  else if (s === "fire") { g.fillStyle = w; g.beginPath(); g.moveTo(-1, -12); g.quadraticCurveTo(10, -2, 7, 5); g.quadraticCurveTo(3, 12, -3, 9); g.quadraticCurveTo(-11, 5, -5, -3); g.quadraticCurveTo(-3, 0, -2, -1); g.quadraticCurveTo(-4, -6, -1, -12); g.fill(); }
  else if (s === "mouse") { oval(g, 0, 3, 9, 6, w); oval(g, -6, -4, 4, 4, w); oval(g, 6, -4, 4, 4, w); oval(g, -3, 2, 1.3, 1.3, "#8a5a10"); oval(g, 3, 2, 1.3, 1.3, "#8a5a10"); }
  else if (s === "wasp") { oval(g, 0, 3, 8, 5, w); oval(g, -3, -5, 5, 3, w, 0.6); oval(g, 4, -5, 5, 3, w, -0.6); box(g, -2, -2, 2.500, 10, 0, "#8a5a10"); box(g, 3, -1, 2.500, 8, 0, "#8a5a10"); }
  else if (s === "lawn") { for (const [a, b] of [[-7, -7], [-2, -10], [3, -8], [8, -6]] as const) line([a * 0.7, 9, a, b]); }
  else if (s === "glass") { line([-8, -9, 8, -9, 8, 9, -8, 9, -8, -9], 2.500); line([-3, -4, 1, 0, -1, 3, 4, 8], 2); }
  else if (s === "fence") for (const a of [-7, 0, 7]) line([a, -8, a, 9], 4);
  else if (s === "crack") line([3, -11, -3, -3, 3, 2, -2, 10]);
  else if (s === "hammer") { line([-2, -3, 7, 9], 4); line([-8, -2, 3, -9], 6); }
  else if (s === "gutter") { oval(g, -3, 1, 8, 4.500, w, -0.7); line([-9, 9, 6, -8], 1.500); }
  else { line([5, -11, 0, -1]); poly(g, [-7, 10, -3, -1, 4, -1, 7, 10], w); }
}
