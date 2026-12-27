import { beforeEach, describe, expect, it } from "vitest";
import { KINDS, ROOMS, TOOL_IDS, UP_IDS, UPS } from "./data";
import * as S from "./sim";

const seeded = (n: number) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
const wait = (h: S.House, s: number, rnd = seeded(3), say?: S.Say) => { for (let i = 0; i < s; i++) S.tick(h, 1, say, rnd); };
beforeEach(() => localStorage.clear());

describe("the house", () => {
  it("starts with a drip, a bill and work to do", () => {
    const h = S.newHouse();
    expect(h.problems.map((p) => p.kind)).toEqual(["tap", "lawn"]);
    expect(h.bills).toHaveLength(1);
    expect(h.jobs).toHaveLength(3);
    expect(S.stars(h)).toBeLessThan(1);
  });
  it("is saved and comes back the same", () => {
    const h = S.newHouse();
    h.money = 432; h.works.kitchen = 1; h.rooms.living.wall = "sage";
    S.save(h);
    const b = S.load();
    expect(b).toEqual(h);
  });
  it("survives a broken save", () => {
    localStorage.setItem("my-house:v1", "{nonsense");
    expect(S.load().day).toBe(1);
    localStorage.setItem("my-house:v1", JSON.stringify({ v: 1, rooms: {}, problems: [{ kind: "gone" }] }));
    expect(S.load().problems).toHaveLength(0);
    expect(S.load().rooms.attic.items).toBeTruthy();
  });
  it("puts leaks on the water bill", () => {
    const h = S.newHouse();
    wait(h, 60);
    expect(h.use.water).toBeGreaterThan(1);
    S.solve(h, h.problems[0]!.id, 3);
    const was = h.use.water;
    h.next = 1e9;
    wait(h, 20);
    expect(h.use.water).toBe(was);
  });
  it("adds a fee to a late bill, then cuts it off, then puts it back", () => {
    const h = S.newHouse();
    const said: string[] = [];
    h.started = false;
    const b = h.bills[0]!;
    const first = b.amount;
    wait(h, S.DAY * 5, seeded(1), (t) => said.push(t));
    expect(b.amount).toBeGreaterThan(first);
    expect(h.cut).toContain(b.type);
    expect(said.join()).toContain("late fee");
    h.money = 5000;
    S.payBill(h, b.id);
    expect(h.cut).not.toContain(b.type);
  });
  it("won't spend money that isn't there", () => {
    const h = S.newHouse();
    h.money = 0;
    expect(S.payBill(h, h.bills[0]!.id)).toBe(false);
    expect(S.callPro(h, h.problems[0]!.id)).toBe(false);
    expect(S.startReno(h, "kitchen")).toBe(false);
    expect(S.buyUp(h, UP_IDS[0]!)).toBe(false);
    expect(S.buyTool(h, TOOL_IDS[0]!)).toBe(false);
    expect(S.buy(h, { room: "living", part: "wall", id: "sage" })).toBe(false);
    expect(h.money).toBe(0);
  });
  it("charges once for something and lets you change back for free", () => {
    const h = S.newHouse();
    h.money = 1000;
    const p = { room: "living", part: "wall", id: "sage" } as const;
    S.buy(h, p);
    const left = h.money;
    expect(left).toBeLessThan(1000);
    S.buy(h, { ...p, id: "cream" });
    const after = h.money;
    S.buy(h, p);
    expect(h.money).toBe(after);
    expect(h.rooms.living.wall).toBe("sage");
  });
  it("ruins things when a fire is ignored, and insurance pays", () => {
    const h = S.newHouse();
    h.rooms.kitchen.items.cooker = "modern";
    h.next = 1e9; h.covered = 99;
    const money = h.money;
    S.addProblem(h, "fire", "kitchen");
    wait(h, KINDS.fire.urgent! + 2);
    expect(h.problems.some((p) => p.kind === "fire")).toBe(false);
    expect(h.rooms.kitchen.items.cooker).toBe("old");
    expect(h.money).toBeGreaterThan(money);
  });
  it("stops the things an upgrade is meant to stop", () => {
    const h = S.newHouse();
    h.day = 12;
    const weigh = (k: string) => S.odds(h).filter(([[x]]) => x === k).reduce((n, [, w]) => n + w, 0);
    for (const u of UP_IDS) for (const k of UPS[u].stops) { h.ups = []; const a = weigh(k); h.ups = [u]; expect(weigh(k)).toBeLessThanOrEqual(a); }
  });
  it("keeps tools and skill when you move", () => {
    const h = S.newHouse();
    h.tools = ["brush"]; h.xp = 300; h.money = 900;
    const n = S.moveHouse(h);
    expect(n.tools).toEqual(["brush"]);
    expect(S.level(n)).toBe(S.level(h));
    expect(n.look).toBe(1);
    expect(n.money).toBeGreaterThan(300);
  });
});

/** Someone who plays steadily: fixes what breaks, pays bills, does two jobs a day and spends the rest. */
function life(seed: number, jobs: number, skill: number, max = 90) {
  const rnd = seeded(seed);
  const h = S.newHouse();
  h.started = true;
  const first: Record<string, number> = {};
  let low = h.money;
  for (let s = 0; s < max * S.DAY; s++) {
    S.tick(h, 1, undefined, rnd);
    if (s % 20 === 0) for (const p of [...h.problems].slice(0, 1)) { const k = KINDS[p.kind]; if (h.money >= k.parts) { h.money -= k.parts; S.solve(h, p.id, skill); } }
    if (s % S.DAY === 40) {
      for (const b of [...h.bills]) S.payBill(h, b.id);
      for (let i = 0; i < jobs; i++) if (h.jobs[0]) S.finishJob(h, h.jobs[0].id, skill);
      for (const r of ROOMS) h.rooms[r.id].light = false;
    }
    if (s % S.DAY === 60) {
      const keep = 90;
      if (!h.tools.length) S.buyTool(h, TOOL_IDS[0]!);
      for (const r of ROOMS) if (S.isOpen(h, r.id)) {
        for (const sl of r.slots) { const id = "cosy"; const p = { room: r.id, part: sl.id, id }; if (h.rooms[r.id].items[sl.id] === "old" && h.money - S.priceOf(h, p) > keep) S.buy(h, p); }
        if (r.id !== "garden") { if (h.rooms[r.id].wall === "old" && h.money > keep + 60) S.buy(h, { room: r.id, part: "wall", id: "cream" }); if (h.rooms[r.id].floor === "old" && h.money > keep + 90) S.buy(h, { room: r.id, part: "floor", id: "oak" }); }
      }
      for (const r of ROOMS) if (!h.rooms[r.id].reno && h.money - r.reno.price > keep && S.startReno(h, r.id)) S.finishReno(h, r.id);
      for (const u of UP_IDS) if (S.stars(h) > 2 && h.money - UPS[u].price > keep) S.buyUp(h, u);
    }
    S.claimQuests(h, () => {});
    low = Math.min(low, h.money);
    for (const n of [1, 2, 3, 4, 4.5, 5]) if (S.stars(h) >= n) first[n] ??= h.day;
    if (first[5]) break;
  }
  return { first, low, day: h.day, money: h.money, cut: h.cut.length };
}
describe("a whole life in the house", () => {
  it("lets steady players reach five stars in a fair time", () => {
    const got = [1, 2, 3, 4].map((n) => life(n * 991, 2, 2));
    console.info(JSON.stringify(got));
    for (const g of got) { expect(g.first[2]).toBeLessThan(14); expect(g.first[5]).toBeGreaterThan(9); expect(g.first[5]).toBeLessThan(45); }
  });
  it("doesn't crush someone who plays slowly", () => {
    const got = [5, 6, 7].map((n) => life(n * 991, 1, 1));
    console.info(JSON.stringify(got));
    for (const g of got) { expect(g.low).toBeGreaterThanOrEqual(0); expect(g.first[3]).toBeTruthy(); }
  });
});
