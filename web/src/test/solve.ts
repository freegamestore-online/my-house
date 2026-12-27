import type { Catch, Fire, Mini, Parts, Pipes, Place, Rub, Timing, Turn, Wires } from "../game/mini";

/** A finger that plays a repair game the way a person would. Null means wait for a frame. */
export type Act = ["down" | "move" | "up", number, number] | null;

export function* solve(m: Mini): Generator<Act, void> {
  function* line(x0: number, y0: number, x1: number, y1: number, step = 14): Generator<Act> {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let i = 1; i <= n; i++) yield ["move", x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n];
  }
  function* drag(x0: number, y0: number, x1: number, y1: number): Generator<Act> {
    yield ["down", x0, y0];
    yield* line(x0, y0, x1, y1);
    yield ["up", x1, y1];
  }
  if (m.kind === "turn") {
    const q = m as Turn;
    for (const n of q.nuts) {
      yield ["down", n.x + 40, n.y];
      for (let a = 0; n.a < 1 && a < 60; a += 0.25) yield ["move", n.x + Math.cos(a) * 40, n.y + Math.sin(a) * 40];
      yield ["up", n.x, n.y];
    }
  } else if (m.kind === "wires") {
    const q = m as Wires;
    for (const v of q.left) yield* drag(60, q.row(q.left.indexOf(v)), 300, q.row(q.right.indexOf(v)));
  } else if (m.kind === "timing") {
    const q = m as Timing;
    for (let i = 0; i < 6000 && !m.done; i++) {
      if (Math.abs(q.at - q.green) < 0.05) { yield ["down", 180, 180]; yield ["up", 180, 180]; for (let k = 0; k < 12; k++) yield null; }
      yield null;
    }
  } else if (m.kind === "pipes") {
    const q = m as Pipes;
    // Turn each tile of the known way until water gets past it.
    for (let i = 0; i < q.way.length; i++) {
      const c = q.way[i]!;
      for (let k = 0; k < 4; k++) {
        const f = q.flow();
        if (f.end || (i + 1 < q.way.length && f.got[i] === c && f.got[i + 1] === q.way[i + 1]) || (f.got[i] === c && leads(q, i))) break;
        yield ["down", 75 + (c % 4) * 70, 75 + Math.floor(c / 4) * 70];
        yield ["up", 0, 0];
        for (let w = 0; w < 10; w++) yield null;
      }
    }
  } else if (m.kind === "place") {
    for (const p of [...(m as Place).pieces]) yield* drag(p.x, p.y, p.tx, p.ty + 14);
  } else if (m.kind === "catch") {
    const q = m as Catch;
    for (let i = 0; i < 6000 && !m.done; i++) {
      const b = q.bugs.find((k) => !k.out);
      if (b && i % 30 === 0) { yield ["down", b.x, b.y - 8]; yield ["up", b.x, b.y - 8]; }
      yield null;
    }
  } else if (m.kind === "rub") {
    const q = m as Rub;
    const left = () => { const i = q.grid.findIndex((v) => v > 0); return i < 0 ? null : [((i % 18) + 0.5) * 20, (Math.floor(i / 18) + 0.5) * 20]; };
    let [x, y] = left() ?? [0, 0];
    yield ["down", x!, y!];
    for (let k = 0; k < 400 && !m.done; k++) {
      // Go to the nearest dirty spot, then on.
      const best: number[] = [];
      let d = 1e9;
      q.grid.forEach((v, i) => { if (!v) return; const [a, b] = [((i % 18) + 0.5) * 20, (Math.floor(i / 18) + 0.5) * 20]; const e = Math.hypot(a - x!, b - y!); if (e < d) { d = e; best[0] = a; best[1] = b; } });
      if (!best.length) break;
      yield* line(x!, y!, best[0]!, best[1]!, 12);
      [x, y] = [best[0]!, best[1]!];
    }
    yield ["up", x!, y!];
  } else if (m.kind === "fire") {
    for (const f of (m as Fire).flames) { yield ["down", f.x, f.y - 26]; for (let i = 0; f.hp > 0 && i < 400; i++) yield null; yield ["up", f.x, f.y]; }
  } else {
    const q = m as Parts;
    for (const s of q.slots) {
      if (m.done) return;
      if (!s.seen) { yield ["down", s.x, s.y]; yield ["up", s.x, s.y]; for (let k = 0; k < 20; k++) yield null; }
      if (!s.burnt) continue;
      yield ["down", s.x, s.y]; yield ["up", s.x, s.y];
      for (let k = 0; k < 20; k++) yield null;
      yield ["down", 80 + s.k * 100, 305]; yield ["up", 80 + s.k * 100, 305];
    }
  }
}
/** Does the water that reaches tile i leave it toward the next one? */
function leads(q: Pipes, i: number) {
  const a = q.way[i]!;
  const b = q.way[i + 1];
  const out = b === undefined ? 2 : b === a - 4 ? 1 : b === a + 1 ? 2 : b === a + 4 ? 4 : 8;
  return (q.tiles[a]! & out) > 0;
}
