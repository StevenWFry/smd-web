# System Monitor Dungeon

Terminal‑aesthetic roguelite where you are a sysadmin process trapped inside your own server. Navigate a filesystem dungeon, hunt rogue processes, and restore system health before uptime hits zero.

## Status
Playable web prototype. Movement, targeting, signal combat, and basic AI are implemented.

## Controls
- Move: `Arrow Keys` or `hjkl`
- Wait: `.`
- Target Next: `Tab` or `n`
- Signals:
  - `1` `SIGINT`
  - `2` `SIGSTOP`
  - `3` `SIGKILL`
  - `4` `SIGTERM`
  - `5` `SIGHUP`
- Command Palette: `:` then type `sigint [pid]`, `sigkill [pid]`, `sigstop [pid]`, `sigterm [pid]`, `sighup [pid]`

## Run Locally
```bash
npm install
npm run dev
```

## Project Context
See `PROJECT_CONTEXT.md` for current feature state and next steps.

## Repo Layout
- `src/App.tsx` — UI + input + tick engine + signal logic
- `src/game.ts` — map generation + process list rendering
- `src/types.ts` — shared types
- `src/styles.css` — terminal aesthetic

## License
TBD
