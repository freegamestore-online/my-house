# My House

A free game on [FreeGameStore](https://freegamestore.online). Look after your own house: fix leaks and breakdowns, pay the bills, do odd jobs for neighbours, decorate every room and renovate the whole place.

- `web/src/game/data.ts`: rooms, prices, problems, bills, upgrades and tools
- `web/src/game/sim.ts`: the rules, with no drawing in it
- `web/src/game/mini.ts`: the repair games
- `web/src/game/art.ts`, `house.ts`: the drawing
- `web/src/game/stage.ts`: joins the rules, the canvas and the buttons

`pnpm install && pnpm dev` runs it. `pnpm test` checks the rules.

MIT licence. No ads, no accounts, no tracking of its own.
