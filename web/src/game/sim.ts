import {
  BILL_ORDER, BILLS, type BillId, FLOORS, HOUSES, KIND_IDS, KINDS, type KindId, NEIGHBOURS, ROOM, ROOMS,
  type RoomId, SEASONS, type Sky, STYLES, type StyleId, type ToolId, TOOLS, type UpId, UPS, WALLS,
} from "./data";

/** One day in the house, in seconds of play. */
export const DAY = 110;
export const SEASON_DAYS = 5;
const KEY = "my-house:v1";

export interface Room {
  wall: string;
  floor: string;
  items: Record<string, StyleId>;
  /** Styles already bought, so changing back is free. */
  owned: string[];
  cond: number;
  reno: boolean;
  light: boolean;
}
export interface Problem { id: number; kind: KindId; room: RoomId; age: number; x: number; y: number }
export interface Bill { id: number; type: BillId; amount: number; due: number; why: string; late: number }
export interface Job { id: number; kind: KindId; who: string; pay: number }
export interface House {
  v: 1;
  money: number;
  day: number;
  /** Seconds since this day began. */
  clock: number;
  look: number;
  rooms: Record<RoomId, Room>;
  problems: Problem[];
  bills: Bill[];
  cut: BillId[];
  use: { power: number; water: number; heat: number };
  covered: number;
  ups: UpId[];
  tools: ToolId[];
  jobs: Job[];
  xp: number;
  /** Renovations that are paid for and under way, by how many steps are done. */
  works: Partial<Record<RoomId, number>>;
  quests: string[];
  sky: Sky;
  next: number;
  nextBill: number;
  uid: number;
  started: boolean;
  stats: { fixed: number; paid: number; jobs: number; painted: number; bought: number; earned: number; moved: number; dream: boolean };
}

export type Say = (text: string, tone?: "good" | "bad" | "info") => void;
const hush: Say = () => {};

const freshRoom = (id: RoomId): Room => ({
  wall: "old", floor: "old", owned: [], reno: false, light: false, cond: id === "attic" ? 60 : 55,
  items: Object.fromEntries(ROOM[id].slots.map((s) => [s.id, "old" as StyleId])),
});

export function newHouse(): House {
  const h: House = {
    v: 1, money: 150, day: 1, clock: 12, look: 0,
    rooms: Object.fromEntries(ROOMS.map((r) => [r.id, freshRoom(r.id)])) as Record<RoomId, Room>,
    problems: [], bills: [], cut: [], use: { power: 0, water: 0, heat: 0 }, covered: 7,
    ups: [], tools: [], jobs: [], xp: 0, works: {}, quests: [], sky: "sun", next: 45, nextBill: 0, uid: 1, started: false,
    stats: { fixed: 0, paid: 0, jobs: 0, painted: 0, bought: 0, earned: 0, moved: 0, dream: false },
  };
  addProblem(h, "tap", "kitchen");
  addProblem(h, "lawn", "garden");
  addBill(h);
  fillJobs(h);
  return h;
}

export const load = (): House => {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const h = JSON.parse(raw) as Partial<House>;
      if (h.v === 1 && h.rooms && Array.isArray(h.problems)) {
        const base = newHouse();
        const out = { ...base, ...h, stats: { ...base.stats, ...h.stats } } as House;
        for (const r of ROOMS) out.rooms[r.id] = { ...base.rooms[r.id], ...out.rooms[r.id], items: { ...base.rooms[r.id].items, ...out.rooms[r.id]?.items } };
        out.problems = out.problems.filter((p) => KINDS[p.kind]);
        return out;
      }
    }
  } catch {
    // A save that can't be read starts a new house.
  }
  return newHouse();
};
export const save = (h: House) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(h));
  } catch {
    // Private windows can refuse storage. The game still plays.
  }
};

// ---- reading the house -------------------------------------------------

export const season = (h: House) => SEASONS[Math.floor((h.day - 1) / SEASON_DAYS) % 4]!;
export const inRoom = (h: House, r: RoomId) => h.problems.filter((p) => p.room === r);
export const isOpen = (h: House, r: RoomId) => r !== "attic" || h.rooms.attic.reno;
/** 0 at midnight, 0.5 at noon. A day begins at 7 in the morning. */
export const hour = (h: House) => (7 + (h.clock / DAY) * 24) % 24;
export const isDark = (h: House) => { const t = hour(h); return t < 6.5 || t > 18.8; };
export const clockText = (h: House) => {
  const t = hour(h);
  const hh = Math.floor(t);
  return `${hh % 12 || 12} ${hh < 12 ? "am" : "pm"}`;
};

/** The style that every piece in a room shares, if there is one. */
export function matching(h: House, id: RoomId): StyleId | null {
  const all = Object.values(h.rooms[id].items);
  const first = all[0]!;
  return first !== "old" && all.every((s) => s === first) ? first : null;
}

export function roomScore(h: House, id: RoomId) {
  if (!isOpen(h, id)) return 0;
  const r = h.rooms[id];
  const slots = Object.values(r.items);
  const done = slots.filter((s) => s !== "old").length / slots.length;
  const surfaces = id === "garden" ? 10 : (r.wall !== "old" ? 5 : 0) + (r.floor !== "old" ? 5 : 0);
  const v = r.cond * 0.25 + done * 45 + (id === "garden" && !r.reno ? 0 : surfaces) + (r.reno ? 15 : 0) + (matching(h, id) ? 5 : 0);
  return Math.max(0, Math.min(100, v - inRoom(h, id).length * 6));
}
export function comfort(h: House) {
  const all = ROOMS.reduce((n, r) => n + roomScore(h, r.id), 0) / ROOMS.length;
  return Math.max(0, Math.min(100, all - h.cut.length * 6));
}
/** Half stars, from 0 to 5. */
export const stars = (h: House) => Math.min(5, Math.floor((comfort(h) + 3) / 10) / 2);
export const value = (h: House) => Math.round((62 + h.look * 12 + comfort(h) * 1.5 + h.ups.reduce((n, u) => n + UPS[u].price / 25, 0)) * 10) * 100;
export const level = (h: House) => 1 + Math.floor(Math.sqrt(h.xp / 40));
export const levelPart = (h: House) => { const l = level(h); const a = 40 * (l - 1) ** 2; return (h.xp - a) / (40 * l * l - a); };
export const wages = (h: House) => Math.round(55 + comfort(h) * 0.7);
export const overdue = (h: House) => h.bills.filter((b) => b.due < h.day).length;
export const has = (h: House, t: ToolId) => h.tools.includes(t);

// ---- things going wrong ------------------------------------------------

export function addProblem(h: House, kind: KindId, room: RoomId): Problem | null {
  if (h.problems.some((p) => p.room === room && (p.kind === kind || (KINDS[p.kind].mini === "turn" && KINDS[kind].mini === "turn")))) return null;
  const at = KINDS[kind].at[room] ?? [160, 120];
  const p: Problem = { id: h.uid++, kind, room, age: 0, x: at[0], y: at[1] };
  h.problems.push(p);
  return p;
}

const SKY_ODDS: Record<string, [Sky, number][]> = {
  spring: [["sun", 4], ["cloud", 3], ["rain", 3]],
  summer: [["sun", 7], ["cloud", 2], ["storm", 1]],
  autumn: [["sun", 2], ["cloud", 3], ["rain", 3], ["storm", 2]],
  winter: [["sun", 2], ["cloud", 3], ["snow", 4], ["rain", 1]],
};
const pick = <T,>(list: [T, number][], rnd: () => number): T => {
  let n = rnd() * list.reduce((a, [, w]) => a + w, 0);
  for (const [v, w] of list) if ((n -= w) <= 0) return v;
  return list[0]![0];
};

/** How likely each thing is just now: weather, season, upgrades and renovation all count. */
export function odds(h: House): [[KindId, RoomId], number][] {
  const out: [[KindId, RoomId], number][] = [];
  const s = season(h).id;
  const wet = h.sky === "rain" || h.sky === "storm";
  for (const k of KIND_IDS) {
    const kind = KINDS[k];
    if (h.day < kind.from && h.stats.moved === 0) continue;
    let w = kind.weight;
    if (k === "roof") w *= wet ? 4 : 0.3;
    if (k === "gutter") w *= s === "autumn" ? 3 : 0.5;
    if (k === "window" || k === "fence") w *= h.sky === "storm" ? 6 : 0.7;
    if (k === "lawn") w *= s === "winter" ? 0 : s === "autumn" ? 0.5 : 1.3;
    if (k === "wasps") w *= s === "summer" ? 2.5 : s === "winter" ? 0 : 0.6;
    if (k === "boiler" || k === "burst") w *= s === "winter" ? 2.5 : 0.7;
    if (k === "roof" && h.problems.some((p) => p.kind === "gutter")) w *= 2;
    for (const u of h.ups) if (UPS[u].stops.includes(k)) w *= u === "boiler" ? 0 : 0.2;
    for (const r of kind.rooms) {
      if (!isOpen(h, r) || inRoom(h, r).length >= 2) continue;
      if (k === "fire" && h.problems.some((p) => KINDS[p.kind].urgent)) continue;
      if (h.problems.some((p) => p.room === r && p.kind === k)) continue;
      out.push([[k, r], (w / kind.rooms.length) * (h.rooms[r].reno ? 0.5 : 1)]);
    }
  }
  return out;
}
export const mostAtOnce = (h: House) => Math.min(5, 2 + Math.floor(h.day / 3));

// ---- bills --------------------------------------------------------------

export function addBill(h: House): Bill {
  const type = BILL_ORDER[h.nextBill++ % BILL_ORDER.length]!;
  const info = BILLS[type];
  const s = season(h).id;
  let n = info.base;
  let why = "";
  const tough = 1 + h.stats.moved * 0.15;
  if (type === "power") {
    n += h.use.power;
    why = h.use.power > 8 ? `Lights and broken machines added $${Math.round(h.use.power)}.` : "Nice and low. You turn the lights off.";
    if (h.ups.includes("solar")) { n *= 0.3; why = "Your solar panels made most of it."; }
    h.use.power = 0;
  } else if (type === "water") {
    n += h.use.water;
    why = h.use.water > 4 ? `Leaks added $${Math.round(h.use.water)}.` : "No leaks, so it's as low as it gets.";
    h.use.water = 0;
  } else if (type === "heat") {
    n = n * (s === "winter" ? 2 : s === "autumn" ? 1.4 : s === "summer" ? 0.6 : 1) + h.use.heat;
    why = s === "winter" ? "It's winter, so the heating is on all day." : h.use.heat > 5 ? `Draughts and faults added $${Math.round(h.use.heat)}.` : "A normal bill for the season.";
    if (h.ups.includes("glass")) n *= 0.75;
    if (h.ups.includes("insul")) n *= 0.67;
    if (h.ups.includes("boiler")) n *= 0.5;
    h.use.heat = 0;
  } else if (type === "rates") {
    n += comfort(h) * 0.3;
    why = "It goes up as your house gets nicer.";
  } else if (type === "cover") why = "Pays you back after a fire, flood or storm.";
  else why = "The same every time.";
  const b: Bill = { id: h.uid++, type, amount: Math.max(5, Math.round(n * tough)), due: h.day + 2, why, late: 0 };
  h.bills.push(b);
  return b;
}

export function payBill(h: House, id: number): boolean {
  const b = h.bills.find((x) => x.id === id);
  if (!b || h.money < b.amount) return false;
  h.money -= b.amount;
  h.bills = h.bills.filter((x) => x.id !== id);
  h.stats.paid++;
  if (b.type === "cover") h.covered = h.day + 8;
  if (!h.bills.some((x) => x.type === b.type && x.late > 1)) h.cut = h.cut.filter((c) => c !== b.type);
  return true;
}
export const covered = (h: House) => h.covered >= h.day && !h.cut.includes("cover");

function lateBills(h: House, say: Say) {
  for (const b of h.bills) {
    if (h.day <= b.due) continue;
    b.late++;
    if (b.late === 1) {
      const fee = Math.max(3, Math.round(b.amount * 0.2));
      b.amount += fee;
      say(`${BILLS[b.type].name} is overdue. A $${fee} late fee was added.`, "bad");
    } else if (b.late === 2 && !h.cut.includes(b.type)) {
      h.cut.push(b.type);
      say(BILLS[b.type].cut, "bad");
    }
  }
}

// ---- work ---------------------------------------------------------------

const JOB_KINDS: KindId[] = ["tap", "sink", "fuse", "tv", "washer", "window", "crack", "mess", "mouse", "wasps", "lawn", "shelf", "boiler", "roof", "gutter", "fence", "mould"];
export function fillJobs(h: House, rnd: () => number = Math.random) {
  while (h.jobs.length < 3) {
    const free = JOB_KINDS.filter((k) => !h.jobs.some((j) => j.kind === k) && (h.day > 2 || KINDS[k].from < 2));
    const kind = free[Math.floor(rnd() * free.length)]!;
    const names = NEIGHBOURS.filter((n) => !h.jobs.some((j) => j.who === n));
    const pay = Math.round((24 + KINDS[kind].pro * 0.22) * (1 + (level(h) - 1) * 0.1));
    h.jobs.push({ id: h.uid++, kind, who: names[Math.floor(rnd() * names.length)]!, pay });
  }
}
export const jobPay = (j: Job, s: number) => Math.round(j.pay * [0.5, 0.7, 0.85, 1.1][s]!);
export function finishJob(h: House, id: number, s: number) {
  const j = h.jobs.find((x) => x.id === id);
  if (!j) return 0;
  const pay = jobPay(j, s);
  h.money += pay;
  h.stats.earned += pay;
  h.stats.jobs++;
  h.xp += s * 6;
  h.jobs = h.jobs.filter((x) => x.id !== id);
  return pay;
}

// ---- fixing, buying, renovating ----------------------------------------

export function solve(h: House, id: number, s: number) {
  const p = h.problems.find((x) => x.id === id);
  if (!p) return;
  h.problems = h.problems.filter((x) => x.id !== id);
  const r = h.rooms[p.room];
  r.cond = Math.min(100, r.cond + 6 + s * 4);
  h.stats.fixed++;
  h.xp += s * 6;
  h.next = Math.max(h.next, 10);
}
export function callPro(h: House, id: number) {
  const p = h.problems.find((x) => x.id === id);
  if (!p || h.money < KINDS[p.kind].pro) return false;
  h.money -= KINDS[p.kind].pro;
  h.problems = h.problems.filter((x) => x.id !== id);
  h.rooms[p.room].cond = Math.min(100, h.rooms[p.room].cond + 10);
  h.stats.fixed++;
  return true;
}

export type Pick = { room: RoomId; part: string; id: string };
export function priceOf(h: House, { room, part, id }: Pick) {
  const r = h.rooms[room];
  if (r.owned.includes(`${part}:${id}`)) return 0;
  if (part === "wall") return WALLS.find((w) => w.id === id)?.price ?? 0;
  if (part === "floor") return FLOORS.find((f) => f.id === id)?.price ?? 0;
  const base = ROOM[room].slots.find((s) => s.id === part)?.price ?? 0;
  return Math.round((base * (STYLES.find((s) => s.id === id)?.mult ?? 1)) / 5) * 5;
}
export const current = (h: House, room: RoomId, part: string) =>
  part === "wall" ? h.rooms[room].wall : part === "floor" ? h.rooms[room].floor : h.rooms[room].items[part]!;
export function setPart(h: House, { room, part, id }: Pick) {
  const r = h.rooms[room];
  if (part === "wall") r.wall = id;
  else if (part === "floor") r.floor = id;
  else r.items[part] = id as StyleId;
}
export function buy(h: House, p: Pick) {
  const cost = priceOf(h, p);
  if (h.money < cost) return false;
  h.money -= cost;
  setPart(h, p);
  if (cost) {
    h.rooms[p.room].owned.push(`${p.part}:${p.id}`);
    h.stats.bought++;
    if (p.part === "wall") h.stats.painted++;
  }
  return true;
}
export function finishReno(h: House, room: RoomId) {
  const r = h.rooms[room];
  r.reno = true;
  delete h.works[room];
  r.cond = 100;
  if (r.wall === "old") { r.wall = "cream"; r.owned.push("wall:cream"); }
  if (r.floor === "old") { r.floor = "oak"; r.owned.push("floor:oak"); }
  h.problems = h.problems.filter((p) => p.room !== room || p.kind === "gutter");
}

// ---- the to-do list -----------------------------------------------------

export interface Quest { id: string; text: string; reward: number; done: (h: House) => boolean; go: "home" | "bills" | "work" | "decorate" | "build" | "tools" }
const newBits = (h: House) => ROOMS.reduce((n, r) => n + Object.values(h.rooms[r.id].items).filter((s) => s !== "old").length, 0);
const renos = (h: House) => ROOMS.filter((r) => h.rooms[r.id].reno).length;
export const QUESTS: Quest[] = [
  { id: "tap", text: "Fix the dripping kitchen tap", reward: 20, done: (h) => h.stats.fixed >= 1, go: "home" },
  { id: "bill", text: "Pay your first bill", reward: 20, done: (h) => h.stats.paid >= 1, go: "bills" },
  { id: "job", text: "Do a job for a neighbour", reward: 20, done: (h) => h.stats.jobs >= 1, go: "work" },
  { id: "buy", text: "Buy one new thing for a room", reward: 25, done: (h) => newBits(h) >= 1, go: "decorate" },
  { id: "paint", text: "Paint a room", reward: 25, done: (h) => h.stats.painted >= 1, go: "decorate" },
  { id: "tool", text: "Get a better tool", reward: 25, done: (h) => h.tools.length >= 1, go: "tools" },
  { id: "fix8", text: "Fix 8 things around the house", reward: 50, done: (h) => h.stats.fixed >= 8, go: "home" },
  { id: "reno1", text: "Renovate a room", reward: 90, done: (h) => renos(h) >= 1, go: "build" },
  { id: "match", text: "Make a whole room match in one style", reward: 80, done: (h) => ROOMS.some((r) => matching(h, r.id)), go: "decorate" },
  { id: "up1", text: "Fit a house upgrade", reward: 60, done: (h) => h.ups.length >= 1, go: "build" },
  { id: "star2", text: "Reach a 2 star home", reward: 100, done: (h) => stars(h) >= 2, go: "decorate" },
  { id: "job10", text: "Do 10 jobs for neighbours", reward: 100, done: (h) => h.stats.jobs >= 10, go: "work" },
  { id: "attic", text: "Turn the attic into a room", reward: 150, done: (h) => h.rooms.attic.reno, go: "build" },
  { id: "bills12", text: "Pay 12 bills", reward: 80, done: (h) => h.stats.paid >= 12, go: "bills" },
  { id: "star3", text: "Reach a 3 star home", reward: 150, done: (h) => stars(h) >= 3, go: "decorate" },
  { id: "reno4", text: "Renovate 4 rooms", reward: 200, done: (h) => renos(h) >= 4, go: "build" },
  { id: "up4", text: "Fit 4 house upgrades", reward: 200, done: (h) => h.ups.length >= 4, go: "build" },
  { id: "star4", text: "Reach a 4 star home", reward: 250, done: (h) => stars(h) >= 4, go: "decorate" },
  { id: "dream", text: "Make it a 5 star dream home", reward: 500, done: (h) => stars(h) >= 5, go: "decorate" },
];
export const openQuests = (h: House) => QUESTS.filter((q) => !h.quests.includes(q.id)).slice(0, 3);
export function claimQuests(h: House, say: Say) {
  let won = false;
  for (const q of openQuests(h)) {
    if (!q.done(h)) continue;
    h.quests.push(q.id);
    h.money += q.reward;
    say(`Done: ${q.text}. +$${q.reward}`, "good");
    won = true;
  }
  return won;
}

/** A 5 star home can be sold. Tools and skill come along, and so does some of the money. */
export function moveHouse(h: House): House {
  const n = newHouse();
  n.look = (h.look + 1) % HOUSES.length;
  n.money = Math.min(600, 250 + Math.round(h.money * 0.25));
  n.tools = [...h.tools];
  n.xp = h.xp;
  n.quests = ["tap", "bill", "job", "buy", "paint", "tool"];
  n.stats = { ...n.stats, moved: h.stats.moved + 1 };
  n.started = true;
  return n;
}

// ---- time ---------------------------------------------------------------

export function tick(h: House, dt: number, say: Say = hush, rnd: () => number = Math.random) {
  h.clock += dt;
  const dark = isDark(h);
  for (const r of ROOMS) {
    const room = h.rooms[r.id];
    if (room.light) h.use.power += dt * (dark ? 0.03 : 0.09);
    room.cond = Math.max(5, room.cond - dt * 0.006);
  }
  for (const p of [...h.problems]) {
    const k = KINDS[p.kind];
    p.age += dt;
    const worse = p.age > 60 ? 1.6 : 1;
    h.rooms[p.room].cond = Math.max(5, h.rooms[p.room].cond - k.harm * worse * dt);
    h.use.water += (k.water ?? 0) * dt;
    h.use.power += (k.power ?? 0) * dt;
    h.use.heat += (k.heat ?? 0) * dt;
    const limit = k.urgent ? k.urgent * (p.kind === "fire" && h.ups.includes("alarm") ? 2 : 1) : 0;
    if (limit && p.age > limit) disaster(h, p, say);
  }
  h.next -= dt;
  if (h.next <= 0) {
    h.next = Math.max(16, 34 - h.day * 0.8) * (0.8 + rnd() * 0.5);
    const list = odds(h);
    if (h.started && h.problems.length < mostAtOnce(h) && list.length) {
      const [kind, room] = pick(list, rnd);
      const p = addProblem(h, kind, room);
      if (p) say(`${KINDS[kind].name} in ${ROOM[room].the}`, KINDS[kind].urgent ? "bad" : "info");
    }
  }
  if (h.clock >= DAY) {
    h.clock -= DAY;
    newDay(h, say, rnd);
  }
}

/** An urgent problem that nobody dealt with. */
function disaster(h: House, p: Problem, say: Say) {
  h.problems = h.problems.filter((x) => x.id !== p.id);
  const r = h.rooms[p.room];
  r.cond = Math.max(5, r.cond - 25);
  const part = p.kind === "fire" ? "cooker" : p.room === "kitchen" ? "units" : "bath";
  const lost = r.items[part] !== "old";
  if (lost) {
    r.owned = r.owned.filter((o) => o !== `${part}:${r.items[part]}`);
    r.items[part] = "old";
  }
  addProblem(h, "mess", p.room);
  const what = p.kind === "fire" ? "The fire burned itself out" : "The pipe flooded the room";
  if (covered(h)) {
    const back = lost ? 140 : 40;
    h.money += back;
    say(`${what}. Your insurance paid you $${back}.`, "bad");
  } else say(`${what}${lost ? " and ruined your new things" : ""}. You had no insurance.`, "bad");
}

function newDay(h: House, say: Say, rnd: () => number) {
  h.day++;
  h.sky = pick(SKY_ODDS[season(h).id]!, rnd);
  const pay = wages(h);
  h.money += pay;
  h.stats.earned += pay;
  say(`Day ${h.day}. Pay day: +$${pay}`, "good");
  lateBills(h, say);
  if (!h.bills.some((b) => b.type === BILL_ORDER[h.nextBill % BILL_ORDER.length])) addBill(h);
  else h.nextBill++;
  // One job goes to someone else and a new one comes in.
  if (h.jobs.length >= 3) h.jobs.shift();
  fillJobs(h, rnd);
  for (const r of ROOMS) if (h.rooms[r.id].light && rnd() < 0.3) h.rooms[r.id].light = false;
}

// ---- spending on the house itself ----------------------------------------

export function startReno(h: House, room: RoomId) {
  if (h.rooms[room].reno) return false;
  if (h.works[room] !== undefined) return true;
  const cost = ROOM[room].reno.price;
  if (h.money < cost) return false;
  h.money -= cost;
  h.works[room] = 0;
  return true;
}
export function buyUp(h: House, u: UpId) {
  if (h.ups.includes(u) || h.money < UPS[u].price) return false;
  h.money -= UPS[u].price;
  h.ups.push(u);
  // Fitting something new clears the old faults it prevents.
  h.problems = h.problems.filter((p) => !UPS[u].stops.includes(p.kind) || KINDS[p.kind].urgent);
  return true;
}
export function buyTool(h: House, t: ToolId) {
  if (h.tools.includes(t) || h.money < TOOLS[t].price) return false;
  h.money -= TOOLS[t].price;
  h.tools.push(t);
  return true;
}
