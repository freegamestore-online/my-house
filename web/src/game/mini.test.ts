import { describe, expect, it } from "vitest";
import { solve } from "../test/solve";
import { KIND_IDS, KINDS, type MiniKind, type Skin, TOOL_IDS } from "./data";
import { makeMini, miniFor, type Mini } from "./mini";

const seeded = (n: number) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
function play(m: Mini) {
  let i = 0;
  for (const a of solve(m)) {
    if (a) { if (a[0] === "up") m.up(); else m[a[0]](a[1], a[2]); }
    m.tick(1 / 60);
    if (++i > 20000) break;
  }
  return m;
}

describe("repair games", () => {
  for (const k of KIND_IDS) {
    it(`${KINDS[k].name} can be finished with three stars`, () => {
      for (let n = 1; n < 25; n++) {
        const m = play(miniFor(k, [], seeded(n * 977)));
        expect(m.done, `${k} ${n}`).toBe(true);
        expect(m.progress).toBe(1);
        expect(m.stars, `${k} ${n} ${m.time} ${m.errors}`).toBe(3);
      }
    });
    it(`${KINDS[k].name} is no slower with every tool`, () => {
      const slow = play(miniFor(k, [], seeded(5)));
      const fast = play(miniFor(k, TOOL_IDS, seeded(5)));
      expect(fast.done).toBe(true);
      expect(fast.time).toBeLessThanOrEqual(slow.time + 1.5);
    });
  }
  it("covers the renovation and painting games", () => {
    for (const [mini, skin] of [["rub", "strip"], ["rub", "crack"], ["rub", "paint"], ["timing", "hammer"], ["place", "roof"], ["wires", "wires"], ["rub", "lawn"], ["place", "fence"]] as [MiniKind, Skin][])
      expect(play(makeMini(mini, { skin, tool: false, rnd: seeded(9) })).done).toBe(true);
  });
  it("takes stars away for mistakes and for time", () => {
    const m = makeMini("timing", { skin: "hammer", tool: false, rnd: seeded(2) });
    expect(m.stars).toBe(3);
    m.time = 20;
    expect(m.stars).toBe(2);
    m.errors = 9;
    expect(m.stars).toBe(1);
  });
});
