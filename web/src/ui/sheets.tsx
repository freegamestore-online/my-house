import { useState } from "react";
import { BILLS, HOUSES, KINDS, ROOM, ROOMS, TOOL_IDS, TOOLS, UP_IDS, UPS } from "../game/data";
import * as S from "../game/sim";
import { type Stage, stepsOf } from "../game/stage";
import { Bar, Btn, Icon, Row, Sheet, Stars } from "./bits";

export type Open = "todo" | "bills" | "work" | "decorate" | "build" | "tools" | "house";
export interface SheetProps { stage: Stage; h: S.House; onClose: () => void; open: (o: Open | null) => void }

const Need = ({ n }: { n: number }) => <span className="block text-[12px] font-semibold opacity-80">${n} more</span>;
/** A button with a price. It says how much is missing when it can't be pressed. */
export function Price({ cost, money, word, onClick, look = "main", className = "" }: { cost: number; money: number; word: string; onClick: () => void; look?: "main" | "plain"; className?: string }) {
  const short = cost - money;
  return (
    <Btn look={look} disabled={short > 0} onClick={onClick} className={`shrink-0 ${className}`}>
      {word}{cost > 0 && ` $${cost}`}{short > 0 && <Need n={short} />}
    </Btn>
  );
}

const go: Record<S.Quest["go"], Open | null> = { home: null, bills: "bills", work: "work", decorate: "decorate", build: "build", tools: "tools" };

export function TodoSheet({ stage, h, onClose, open }: SheetProps) {
  const list = [...h.problems].sort((a, b) => Number(!!KINDS[b.kind].urgent) - Number(!!KINDS[a.kind].urgent) || b.age - a.age);
  return (
    <Sheet title="To do" onClose={onClose}>
      {list.length === 0 && <p className="py-2 text-[16px]">Nothing is broken. Enjoy it while it lasts!</p>}
      <ul>
        {list.map((p) => (
          <Row key={p.id} title={KINDS[p.kind].name} tone={KINDS[p.kind].urgent ? "text-danger" : ""} text={`${ROOM[p.room].name}. ${KINDS[p.kind].why}`} side={<Btn look="main" onClick={() => { onClose(); stage.go(p.room, p.id); }}>Go</Btn>} />
        ))}
      </ul>
      <h3 className="mt-3 font-display text-[17px] font-bold">Goals</h3>
      <ul>
        {S.openQuests(h).map((q) => (
          <Row key={q.id} title={q.text} text={`Reward: $${q.reward}`} side={go[q.go] ? <Btn onClick={() => open(go[q.go])}>Show me</Btn> : null} />
        ))}
        {S.openQuests(h).length === 0 && <li className="py-2 text-[16px]">You've done every goal. What a home!</li>}
      </ul>
    </Sheet>
  );
}

export function BillsSheet({ stage, h, onClose }: SheetProps) {
  const lit = ROOMS.filter((r) => h.rooms[r.id].light).length;
  const total = h.bills.reduce((n, b) => n + b.amount, 0);
  return (
    <Sheet title="Bills" onClose={onClose} extra={h.bills.length > 1 && total <= h.money ? <Btn onClick={() => { for (const b of [...h.bills]) stage.pay(b.id); }}>Pay all ${total}</Btn> : null}>
      {h.bills.length === 0 && <p className="py-2 text-[16px]">All paid. The next one usually comes in the morning.</p>}
      <ul>
        {[...h.bills].sort((a, b) => a.due - b.due).map((b) => {
          const left = b.due - h.day;
          return (
            <Row key={b.id} title={<>{BILLS[b.type].name} <span className={`ml-1 text-[14px] ${left < 1 ? "text-danger" : "text-muted"}`}>{left < 0 ? "Overdue" : left === 0 ? "Due today" : left === 1 ? "Due tomorrow" : `Due in ${left} days`}</span></>} text={`${BILLS[b.type].from}. ${b.why}`} side={<Price cost={b.amount} money={h.money} word="Pay" onClick={() => stage.pay(b.id)} />} />
          );
        })}
      </ul>
      <h3 className="mt-3 font-display text-[17px] font-bold">Keep them low</h3>
      <ul>
        <Row title={lit ? `${lit} ${lit === 1 ? "light is" : "lights are"} on` : "All the lights are off"} text={`Waste so far: $${Math.round(h.use.power)} of electricity, $${Math.round(h.use.water)} of water, $${Math.round(h.use.heat)} of gas.`} side={lit ? <Btn onClick={() => stage.lightsOff()}>All off</Btn> : null} />
        <Row title={S.covered(h) ? "You're insured" : "You're not insured"} text={S.covered(h) ? `Until day ${h.covered}. It pays you back after a fire or a flood.` : "A fire or a flood would cost you everything it ruins."} side={null} />
        {h.cut.length > 0 && <Row title="Cut off" tone="text-danger" text={h.cut.map((c) => BILLS[c].cut).join(" ")} side={null} />}
      </ul>
    </Sheet>
  );
}

export function WorkSheet({ stage, h, onClose }: SheetProps) {
  return (
    <Sheet title="Work" onClose={onClose} extra={<span className="text-[14px] font-semibold text-muted">Skill {S.level(h)}</span>}>
      <Bar value={S.levelPart(h) * 100} label="Skill" tone="bg-accent" />
      <p className="mt-2 text-[15px] leading-snug">Your neighbours need help too. Quick, tidy work pays more. You also earn ${S.wages(h)} from your own job every morning, and more as your home gets nicer.</p>
      <ul>
        {h.jobs.map((j) => <Row key={j.id} title={KINDS[j.kind].name} text={`For ${j.who}. Up to $${S.jobPay(j, 3)}.`} side={<Btn look="main" onClick={() => { onClose(); stage.work(j.id); }}>Do it</Btn>} />)}
      </ul>
    </Sheet>
  );
}

export function DecorateSheet({ stage, h, onClose }: SheetProps) {
  return (
    <Sheet title="Decorate" onClose={onClose}>
      <ul>
        {ROOMS.map((r) => {
          const open = S.isOpen(h, r.id);
          const old = r.slots.filter((s) => h.rooms[r.id].items[s.id] === "old").length;
          return <Row key={r.id} title={r.name} text={open ? <><span className="mb-1 block">{old ? `${old} old ${old === 1 ? "thing" : "things"} to replace` : S.matching(h, r.id) ? "Everything matches" : "All new"}</span><Bar value={S.roomScore(h, r.id)} label={`${r.name} score`} /></> : "Turn it into a room first, under Build."} side={<Btn look="main" disabled={!open} onClick={() => { onClose(); stage.decorate(r.id); }}>Decorate</Btn>} />;
        })}
      </ul>
    </Sheet>
  );
}

export function BuildSheet({ stage, h, onClose }: SheetProps) {
  return (
    <Sheet title="Build" onClose={onClose}>
      <h3 className="font-display text-[17px] font-bold">Renovate</h3>
      <ul>
        {ROOMS.map((r) => {
          const step = h.works[r.id];
          const done = h.rooms[r.id].reno;
          return (
            <Row key={r.id} title={r.reno.name} text={step !== undefined ? `Paid. Next: ${stepsOf(r.id)[step]!.title.toLowerCase()}.` : r.reno.after} side={done ? <span className="flex shrink-0 items-center gap-1 text-[15px] font-bold text-success"><Icon name="tick" size={20} />Done</span> : step !== undefined ? <Btn look="main" onClick={() => { onClose(); stage.renovate(r.id); }}>Carry on</Btn> : <Price cost={r.reno.price} money={h.money} word="Start" onClick={() => { onClose(); stage.renovate(r.id); }} />} />
          );
        })}
      </ul>
      <h3 className="mt-3 font-display text-[17px] font-bold">Upgrade the house</h3>
      <ul>
        {UP_IDS.map((u) => <Row key={u} title={UPS[u].name} text={UPS[u].text} side={h.ups.includes(u) ? <span className="flex shrink-0 items-center gap-1 text-[15px] font-bold text-success"><Icon name="tick" size={20} />Fitted</span> : <Price cost={UPS[u].price} money={h.money} word="Fit" onClick={() => stage.up(u)} />} />)}
      </ul>
    </Sheet>
  );
}

export function ToolsSheet({ stage, h, onClose }: SheetProps) {
  return (
    <Sheet title="Tools" onClose={onClose}>
      <ul>
        {TOOL_IDS.map((t) => <Row key={t} title={TOOLS[t].name} text={TOOLS[t].text} side={h.tools.includes(t) ? <span className="flex shrink-0 items-center gap-1 text-[15px] font-bold text-success"><Icon name="tick" size={20} />Yours</span> : <Price cost={TOOLS[t].price} money={h.money} word="Buy" onClick={() => stage.tool(t)} />} />)}
      </ul>
    </Sheet>
  );
}

export function HouseSheet({ stage, h, onClose }: SheetProps) {
  const [sure, setSure] = useState(false);
  const n = S.stars(h);
  const facts: [string, string | number][] = [["Things fixed", h.stats.fixed], ["Bills paid", h.stats.paid], ["Jobs for neighbours", h.stats.jobs], ["Money earned", `$${h.stats.earned}`]];
  return (
    <Sheet title={HOUSES[h.look % HOUSES.length]!.name} onClose={onClose}>
      <p className="flex items-center gap-2 text-[16px] font-bold"><Stars n={n} size={24} />Worth ${S.value(h).toLocaleString("en-US")}</p>
      <p className="mt-1 text-[15px] leading-snug">Stars come from new things, fresh walls and floors, renovated rooms and rooms that match. Anything broken takes them away.</p>
      <ul>
        {ROOMS.map((r) => <li key={r.id} className="flex min-h-[44px] items-center gap-3"><span className="w-[104px] shrink-0 text-[15px] font-bold">{r.name}</span><Bar value={S.roomScore(h, r.id)} label={`${r.name} score`} /></li>)}
      </ul>
      <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[15px]">
        {facts.map(([k, v]) => <div key={k} className="flex justify-between gap-2"><dt className="text-muted">{k}</dt><dd className="font-bold">{v}</dd></div>)}
      </dl>
      <div className="mt-3">
        {n < 4.5 ? <p className="text-[15px] leading-snug text-muted">At 4 and a half stars you can sell this house and start on another. Your tools and skill come with you.</p>
          : sure ? <div className="grid gap-2"><p className="text-[15px] leading-snug">Sell it and move? This house will be gone for good.</p><div className="flex gap-2"><Btn look="main" className="flex-1" onClick={() => { onClose(); stage.move(); }}>Sell and move</Btn><Btn className="flex-1" onClick={() => setSure(false)}>Stay here</Btn></div></div>
          : <Btn look="main" className="w-full" onClick={() => setSure(true)}>Sell it and buy {HOUSES[(h.look + 1) % HOUSES.length]!.name.toLowerCase()}</Btn>}
      </div>
    </Sheet>
  );
}

export const SHEETS: Record<Open, (p: SheetProps) => React.JSX.Element> = { todo: TodoSheet, bills: BillsSheet, work: WorkSheet, decorate: DecorateSheet, build: BuildSheet, tools: ToolsSheet, house: HouseSheet };
