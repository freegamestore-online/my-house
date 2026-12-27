import { GameConfirm, GameShell, GameTopbar, useSound } from "@freegamestore/games";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { FLOORS, KINDS, ROOM, ROOMS, type RoomId, STYLES, WALLS } from "./game/data";
import * as S from "./game/sim";
import { type Snap, Stage } from "./game/stage";
import { Bar, Btn, Icon, type IconName, Stars, Swatch } from "./ui/bits";
import { type Open, Price, SHEETS } from "./ui/sheets";

const Rules = () => (
  <div className="grid gap-3 text-[16px] leading-snug">
    <p>This house is yours now. Keep it standing and make it lovely.</p>
    <p><b>Fix:</b> tap a round badge, then fix it yourself for the price of the parts, or call someone and pay more.</p>
    <p><b>Hurry:</b> red badges are fires and floods. The ring shows how long you have.</p>
    <p><b>Bills:</b> pay them before they're late. Drips, draughts and lights left on make them bigger. If you don't pay, you get cut off.</p>
    <p><b>Work:</b> do jobs for neighbours to earn money. You also get paid every morning.</p>
    <p><b>Decorate:</b> pick new walls, floors and furniture. A room where everything matches is worth more.</p>
    <p><b>Build:</b> renovate a room in three steps, open up the attic, or fit upgrades that stop things breaking.</p>
    <p>Time stops while you're repairing, shopping or away. Your house is saved on this device.</p>
    <p>More free games at <a className="font-bold text-accent underline" href="https://freegamestore.online">freegamestore.online</a>.</p>
  </div>
);

export default function App() {
  const [stage] = useState(() => new Stage());
  const s = useSyncExternalStore(stage.subscribe, stage.read);
  const [ask, setAsk] = useState(false);
  const h = s.house;
  return (
    <GameShell
      topbar={
        <GameTopbar
          title="My House"
          stats={[{ label: "Money", value: `$${h.money}`, accent: true }]}
          rules={<Rules />}
          paused={s.paused}
          onPlayPause={() => stage.setPaused(!s.paused)}
          onRestart={() => setAsk(true)}
        />
      }
    >
      <Home stage={stage} s={s} />
      <GameConfirm open={ask} title="Start again?" message="You'll lose this house, your money and your tools, and begin with a new one." confirmLabel="Start again" variant="danger" onConfirm={() => { setAsk(false); stage.restart(); }} onCancel={() => setAsk(false)} />
    </GameShell>
  );
}

const TONE = { good: "border-success", bad: "border-danger text-danger", info: "border-line" };

function Home({ stage, s }: { stage: Stage; s: Snap }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { muted } = useSound();
  const [open, setOpen] = useState<Open | null>(null);
  const h = s.house;
  const Panel = open && !s.mini ? SHEETS[open] : null;

  useEffect(() => { if (import.meta.env.DEV) (window as unknown as { stage: Stage }).stage = stage; return stage.attach(canvas.current!); }, [stage]);
  useEffect(() => stage.audio.setMuted(muted), [stage, muted]);
  useEffect(() => { stage.onMail = () => setOpen("bills"); }, [stage]);
  const covered = Panel !== null;
  useEffect(() => stage.setCovered(covered), [stage, covered]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key !== " " || e.repeat || /INPUT|BUTTON|A/.test((e.target as HTMLElement).tagName)) return;
      e.preventDefault();
      stage.key();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [stage]);

  const u = s.urgent;
  return (
    <div className="relative flex h-full min-h-0 w-full flex-col overflow-hidden bg-paper text-ink landscape:flex-row">
      <div className="relative min-h-0 min-w-0 flex-1">
        <canvas ref={canvas} className="absolute inset-0 h-full w-full touch-none" role="img" aria-label={s.mini ? s.mini.title : s.view ? ROOM[s.view].name : "Your house, with the front wall open"} />
        {!s.mini && (
          <div className="pointer-events-none absolute inset-x-2 top-2 flex flex-col items-center gap-2" aria-live="polite">
            {u && s.target !== u.id ? (
              <Btn look="main" className="pointer-events-auto !bg-danger shadow-lg" onClick={() => { setOpen(null); stage.go(u.room, u.id); }}>
                {KINDS[u.kind].name}! {Math.ceil(u.left)} seconds left
              </Btn>
            ) : s.toast ? (
              <p className={`max-w-[340px] rounded-2xl border-2 bg-paper px-4 py-2 text-center text-[15px] font-semibold leading-tight shadow-lg ${TONE[s.toast.tone]}`}>{s.toast.text}</p>
            ) : null}
          </div>
        )}
      </div>
      <div className="flex h-[176px] shrink-0 flex-col justify-center border-t border-line bg-paper p-2 landscape:h-auto landscape:w-[248px] landscape:border-l landscape:border-t-0">
        {s.mini ? <Repair stage={stage} s={s} /> : s.deco ? <Decorate stage={stage} s={s} /> : s.view ? <RoomPanel stage={stage} s={s} room={s.view} /> : <House h={h} open={setOpen} />}
      </div>
      {Panel && <Panel stage={stage} h={h} onClose={() => setOpen(null)} open={setOpen} />}
    </div>
  );
}

function House({ h, open }: { h: S.House; open: (o: Open) => void }) {
  const late = S.overdue(h);
  const list: [IconName, string, Open, number, boolean][] = [
    ["list", "To do", "todo", h.problems.length, h.problems.length > 2],
    ["bill", "Bills", "bills", h.bills.length, late > 0],
    ["work", "Work", "work", 0, false],
    ["roller", "Decorate", "decorate", 0, false],
    ["build", "Build", "build", Object.keys(h.works).length, false],
    ["tool", "Tools", "tools", 0, false],
  ];
  return (
    <div className="flex h-full min-h-0 flex-col gap-1.5 landscape:max-h-[380px]">
      <button type="button" onClick={() => open("house")} className="flex min-h-[44px] items-center justify-between gap-2 rounded-xl px-1 text-left landscape:flex-wrap landscape:gap-y-0" aria-label="About your house">
        <Stars n={S.stars(h)} size={21} />
        <span className="text-[14px] font-semibold text-muted">Day {h.day}, {S.season(h).name.toLowerCase()}, {S.clockText(h)}</span>
      </button>
      <div className="grid min-h-0 flex-1 grid-cols-3 grid-rows-2 gap-1.5 landscape:grid-cols-2 landscape:grid-rows-3">
        {list.map(([icon, label, to, n, hot]) => (
          <button key={to} type="button" aria-label={n ? `${label}, ${n}` : label} onClick={() => open(to)} className="relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl border border-line bg-panel px-1 transition-transform active:scale-[.97]">
            <Icon name={icon} size={23} />
            <span className="text-[14px] font-bold leading-tight">{label}</span>
            {n > 0 && <span className={`absolute right-1.5 top-1.5 grid h-[21px] min-w-[21px] place-items-center rounded-full px-1 text-[13px] font-bold text-paper ${hot ? "bg-danger" : "bg-accent"}`}>{n}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

function RoomPanel({ stage, s, room }: { stage: Stage; s: Snap; room: RoomId }) {
  const h = s.house;
  const r = h.rooms[room];
  const here = S.inRoom(h, room);
  const p = here.find((x) => x.id === s.target) ?? here[0];
  const i = ROOMS.findIndex((x) => x.id === room);
  const step = (d: number) => stage.go(ROOMS[(i + d + ROOMS.length) % ROOMS.length]!.id);
  const open = S.isOpen(h, room);
  const k = p && KINDS[p.kind];
  const works = h.works[room] !== undefined;
  const cost = works ? 0 : ROOM[room].reno.price;
  return (
    <div className="flex h-full min-h-0 flex-col gap-1.5 landscape:max-h-[400px]">
      <header className="flex shrink-0 items-center landscape:flex-wrap landscape:justify-between">
        <Btn look="quiet" aria-label="Back to the whole house" className="grid place-items-center !px-0" onClick={() => stage.go(null)}><Icon name="home" /></Btn>
        <Btn look="quiet" aria-label="Room before" className="grid place-items-center !px-0" onClick={() => step(-1)}><Icon name="left" size={20} /></Btn>
        <span className="min-w-0 flex-1 text-center landscape:order-first landscape:mb-1 landscape:basis-full">
          <span className="block truncate font-display text-[17px] font-bold leading-tight">{ROOM[room].name}</span>
          {open && <span className="mx-auto mt-0.5 block max-w-[110px]"><Bar value={S.roomScore(h, room)} label="Room score" /></span>}
        </span>
        <Btn look="quiet" aria-label="Next room" className="grid place-items-center !px-0" onClick={() => step(1)}><Icon name="right" size={20} /></Btn>
        {room !== "garden" && open ? <Btn look="quiet" aria-label={r.light ? "Turn the light off" : "Turn the light on"} aria-pressed={r.light} className={`grid place-items-center !px-0 ${r.light ? "!text-warning" : ""}`} onClick={() => stage.light(room)}><Icon name="light" /></Btn> : <span className="w-[44px]" />}
      </header>
      {p && k ? (
        <>
          <div className="min-h-0 flex-1 overflow-hidden px-1">
            <h2 className={`text-[16px] font-bold leading-tight ${k.urgent ? "text-danger" : ""}`}>{k.name}{here.length > 1 && <span className="font-semibold text-muted"> and {here.length - 1} more</span>}</h2>
            <p className="text-[14px] leading-tight text-muted">{k.why}</p>
          </div>
          <div className="flex shrink-0 gap-2 landscape:flex-col">
            <Price cost={k.parts} money={h.money} word="Fix it" onClick={() => stage.fix(p.id)} className="flex-1" />
            <Price look="plain" cost={k.pro} money={h.money} word={k.who} onClick={() => stage.pro(p.id)} className="flex-1" />
          </div>
        </>
      ) : (
        <>
          <p className="min-h-0 flex-1 px-1 text-[15px] leading-snug">{!open ? "Dusty, dark and full of boxes. It could be a lovely room." : r.reno ? "Nothing is broken in here." : "Nothing is broken, but it could do with some work."}</p>
          <div className="flex shrink-0 gap-2 landscape:flex-col">
            {open && <Btn look="main" className="flex-1" onClick={() => stage.decorate(room)}>Decorate</Btn>}
            {!r.reno && <Price look={open ? "plain" : "main"} cost={cost} money={h.money} word={works ? "Carry on renovating" : "Renovate"} onClick={() => stage.renovate(room)} className="flex-1" />}
          </div>
        </>
      )}
    </div>
  );
}

function Decorate({ stage, s }: { stage: Stage; s: Snap }) {
  const h = s.house;
  const d = s.deco!;
  const parts = [...(d.room === "garden" ? [] : [["wall", "Walls"], ["floor", "Floor"]]), ...ROOM[d.room].slots.map((x) => [x.id, x.name])] as [string, string][];
  const list = d.part === "wall" ? WALLS : d.part === "floor" ? FLOORS : STYLES;
  const now = S.current(h, d.room, d.part);
  const cost = S.priceOf(h, { room: d.room, part: d.part, id: d.pick });
  const same = d.pick === now;
  const name = list.find((x) => x.id === d.pick)?.name;
  return (
    <div className="flex h-full min-h-0 flex-col gap-1.5 landscape:max-h-[460px]">
      <div className="flex shrink-0 gap-1 overflow-x-auto overscroll-contain landscape:flex-wrap" role="tablist" aria-label="What to change">
        {parts.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={d.part === id} onClick={() => stage.part(id)} className={`min-h-[44px] min-w-[44px] shrink-0 rounded-xl px-3 text-[14px] font-bold landscape:px-2 ${d.part === id ? "bg-accent text-paper" : "bg-panel"}`}>{label}</button>
        ))}
      </div>
      <div className="flex min-h-0 flex-1 items-center gap-2 overflow-x-auto overscroll-contain landscape:flex-wrap landscape:content-start landscape:overflow-y-auto">
        {list.map((x) => (
          <button key={`${d.part}-${x.id}`} type="button" aria-label={x.name} aria-pressed={d.pick === x.id} onClick={() => stage.choose(x.id)} className={`relative shrink-0 rounded-xl border-[3px] p-0 ${d.pick === x.id ? "border-accent" : "border-line"}`}>
            <Swatch room={d.room} part={d.part} id={x.id} wall={h.rooms[d.room].wall} />
            {(now === x.id || h.rooms[d.room].owned.includes(`${d.part}:${x.id}`)) && <span className="absolute bottom-0.5 right-0.5 grid h-[18px] w-[18px] place-items-center rounded-full bg-success text-paper"><Icon name="tick" size={14} /></span>}
          </button>
        ))}
      </div>
      <div className="flex shrink-0 gap-2">
        {same ? <p className="flex min-h-[44px] flex-1 items-center px-1 text-[15px] font-semibold leading-tight">{name ? `${name}, and it's yours.` : "Pick one to see it in the room."}</p> : <Price cost={cost} money={h.money} word={`Buy ${name}`} onClick={() => stage.buy()} className="flex-1" />}
        <Btn onClick={() => stage.go(d.room)}>Done</Btn>
      </div>
    </div>
  );
}

function Repair({ stage, s }: { stage: Stage; s: Snap }) {
  const m = s.mini!;
  const r = s.result;
  if (r) return (
    <div className="mx-auto grid w-full max-w-[420px] justify-items-center gap-1 text-center" aria-live="polite">
      <Stars n={r.stars} of={3} size={34} />
      <h2 className="font-display text-[20px] font-bold leading-tight">{r.title}</h2>
      <p className="text-[15px] leading-snug">{r.text}</p>
      <Btn look="main" className="mt-1 w-full" onClick={() => stage.next()}>{r.next}</Btn>
    </div>
  );
  return (
    <div className="mx-auto flex w-full max-w-[420px] flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="min-w-0 truncate font-display text-[19px] font-bold leading-tight">{m.title}</h2>
        <Stars n={m.stars} of={3} size={20} />
      </div>
      <Bar value={m.progress * 100} label="Done so far" tone="bg-success" />
      <p className="min-h-[40px] text-[15px] leading-snug">{m.help}</p>
      <Btn onClick={() => stage.leave()}>{s.task?.is === "paint" ? "Let a painter finish it" : s.task?.is === "reno" ? "Take a break" : "Stop"}</Btn>
    </div>
  );
}
