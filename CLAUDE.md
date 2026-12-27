# My House

A free game on FreeGameStore.

- Live: https://my-house.freegamestore.online
- Dev: `pnpm install && pnpm dev`
- Build: `pnpm build`
- Deploy: push to `main`

Free, MIT-licensed. For platform conventions, read
https://raw.githubusercontent.com/freegamestore-online/platform/main/sites/freegamestore/SKILLS.md
before writing or changing anything.

## Code
- `game/sim.ts` holds the rules and draws nothing. Prices and odds are in `game/data.ts`.
- Saves live in `localStorage` under `my-house:v1`. Add fields with a default in `newHouse()`.

## Styling
- Tailwind 4 on tokens: `bg-panel`, `bg-paper`, `text-ink`, `text-muted`, `border-line`, `text-accent`, `text-danger`.
- `index.css` holds tokens, `@source`, `@theme inline` and base rules only.
- No inline `style={{}}` unless the value is computed at runtime; comment it `dynamic`.
- Floating UI is opaque: `bg-panel` or `bg-paper`.
- `pnpm build` runs `scripts/check-styling.mjs` and fails on a regression.
