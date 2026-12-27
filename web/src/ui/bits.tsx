import { type ReactNode, useEffect, useRef } from "react";
import { drawItem, floorTiles, pattern, SPOT } from "../game/art";
import { floorOf, type RoomId, type StyleId, wallOf } from "../game/data";
import { drawGardenPart } from "../game/house";

const LINES = {
  list: "M9 6h11M9 12h11M9 18h11M3.5 6l1.2 1.2L7 4.800M3.5 12l1.2 1.2L7 10.800M3.5 18l1.2 1.2L7 16.800",
  bill: "M6 3h12v18l-3-2-3 2-3-2-3 2V3ZM9.500 8h5M9.500 12h5",
  work: "M4 8h16v11H4V8ZM9 8V5h6v3M4 13h16M12 12v2.500",
  roller: "M5 4h12v5H5V4ZM17 6.500h3v5h-8V14M10.500 14h3v7h-3v-7Z",
  build: "M3 20h18M5 20V10l7-6 7 6v10M10 20v-6h4v6",
  tool: "M14.500 6.500a4 4 0 0 1 5-3.800L17 5.200l1.800 1.800 2.500-2.500a4 4 0 0 1-5.300 5L8 17.500 5.500 20 3 17.500l8.500-8a4 4 0 0 1 3-3Z",
  light: "M9 18h6M10 21h4M8.500 15C6.500 13.700 5.500 11.800 5.500 9.500a6.500 6.500 0 0 1 13 0c0 2.300-1 4.200-3 5.500v1h-7v-1Z",
  home: "M3 11l9-8 9 8M6 9v11h12V9M10 20v-5h4v5",
  left: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  close: "M6 6l12 12M18 6L6 18",
  phone: "M6 3h4l1.500 5-2.500 1.500a12 12 0 0 0 5.500 5.500L16 12.500l5 1.500v4a2 2 0 0 1-2 2A16 16 0 0 1 4 5a2 2 0 0 1 2-2Z",
  tick: "M5 13l4.500 4.500L19 7",
} as const;
export type IconName = keyof typeof LINES;

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={LINES[name]} />
    </svg>
  );
}

const LOOK = {
  main: "bg-accent text-paper",
  plain: "bg-panel text-ink border border-line",
  quiet: "text-ink",
};
export function Btn({ look = "plain", className = "", ...rest }: { look?: keyof typeof LOOK } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={`min-h-[44px] min-w-[44px] rounded-xl px-3 text-[15px] font-bold leading-tight transition-transform active:scale-[.97] disabled:opacity-45 ${LOOK[look]} ${className}`} {...rest} />;
}

export function Bar({ value, label, tone }: { value: number; label: string; tone?: string }) {
  const v = Math.round(Math.max(0, Math.min(100, value)));
  const colour = tone ?? (v < 25 ? "bg-danger" : v < 50 ? "bg-warning" : "bg-success");
  return (
    <span className="block h-[7px] w-full overflow-hidden rounded-full bg-line" role="meter" aria-label={label} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
      {/* dynamic: the width is the value */}
      <span className={`block h-full rounded-full ${colour}`} style={{ width: `${v}%` }} />
    </span>
  );
}

const STAR = "M12 2.500l2.900 6 6.600.9-4.800 4.600 1.200 6.500L12 17.300l-5.900 3.200 1.200-6.500L2.500 9.400l6.600-.9L12 2.500Z";
/** Counts in halves. */
export function Stars({ n, of = 5, size = 18 }: { n: number; of?: number; size?: number }) {
  return (
    <span className="inline-flex shrink-0 text-warning" role="img" aria-label={`${n} of ${of} stars`}>
      {Array.from({ length: of }, (_, i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path d={STAR} fill="none" stroke="currentColor" strokeWidth="1.600" strokeLinejoin="round" />
          {n > i && <path d={STAR} fill="currentColor" clipPath={n >= i + 1 ? undefined : "inset(0 50% 0 0)"} />}
        </svg>
      ))}
    </span>
  );
}

/** Slides over the buttons, so the house stays in view above it. */
export function Sheet({ title, onClose, extra, children }: { title: string; onClose: () => void; extra?: ReactNode; children: ReactNode }) {
  return (
    <section role="dialog" aria-label={title} className="absolute inset-x-0 bottom-0 z-20 flex max-h-[86%] min-h-[172px] flex-col rounded-t-2xl border-t border-line bg-paper px-3 pb-3 shadow-[0_-8px_30px_rgba(0,0,0,.22)] landscape:inset-y-0 landscape:left-auto landscape:max-h-none landscape:w-[348px] landscape:rounded-none landscape:border-l landscape:border-t-0">
      <header className="flex h-[50px] shrink-0 items-center gap-2">
        <h2 className="min-w-0 flex-1 truncate font-display text-[20px] font-bold">{title}</h2>
        {extra}
        <Btn look="quiet" className="-mr-2 grid place-items-center !px-0" aria-label="Close" onClick={onClose}>
          <Icon name="close" />
        </Btn>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
    </section>
  );
}

export function Row({ title, text, side, tone = "" }: { title: ReactNode; text: ReactNode; side: ReactNode; tone?: string }) {
  return (
    <li className="flex min-h-[60px] items-center gap-3 border-b border-line py-2 last:border-b-0">
      <span className="min-w-0 flex-1">
        <span className={`block text-[16px] font-bold leading-tight ${tone}`}>{title}</span>
        <span className="mt-0.5 block text-[14px] leading-snug text-muted">{text}</span>
      </span>
      {side}
    </li>
  );
}

/** A small picture of one wallpaper, floor or piece of furniture. */
export function Swatch({ room, part, id, wall }: { room: RoomId; part: string; id: string; wall: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const g = c?.getContext("2d");
    if (!c || !g) return;
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.clearRect(0, 0, 64, 50);
    if (part === "wall") { const w = wallOf(id); pattern(g, 0, 0, 64, 50, w.colour, w.second, w.pattern); }
    else if (part === "floor") { const f = floorOf(id); floorTiles(g, 0, 0, 64, 50, f.colour, f.second, f.pattern); }
    else {
      const w = wallOf(room === "garden" ? "sage" : wall);
      g.fillStyle = w.colour;
      g.fillRect(0, 0, 64, 50);
      const s = SPOT[room][part];
      if (s) {
        const k = Math.min(58 / s[2], 45 / s[3]);
        g.translate(32, 25);
        g.scale(k, k);
        g.translate(-s[0] - s[2] / 2, -s[1] - s[3] / 2);
        g.save();
        if (room === "garden") drawGardenPart(g, part, id as StyleId);
        else drawItem(g, room, part, id as StyleId);
        g.restore();
      }
    }
  }, [room, part, id, wall]);
  return <canvas ref={ref} width={128} height={100} className="h-[50px] w-[64px] rounded-lg" aria-hidden="true" />;
}
