# System Monitor Dungeon — Project Context

Last updated: 2026-02-24

## What This Is
Web-based terminal roguelite. You are a sysadmin process inside a corrupted server, navigating filesystem rooms and fighting rogue processes with Unix signals.

## Current State (Playable Prototype)
- Stack: Vite + React + TypeScript.
- UI: terminal layout with map, process list, log, and stats.
- Movement: arrows / hjkl, wait with `.`.
- Targeting: cycle with `Tab` or `n`.
- Signals:
  - `1` SIGINT
  - `2` SIGSTOP
  - `3` SIGKILL (cooldown shown as `KILL`)
  - `4` SIGTERM
  - `5` SIGHUP
- Command palette: `:` then `sigint [pid]`, `sigkill [pid]`, `sigstop [pid]`, `sigterm [pid]`, `sighup [pid]`.
- Signal targeting: line-of-sight (same row/column; walls block). Explicit target PID is preferred when valid.
- Enemy states in prototype: `R/S/T/Z/D` with current signal interactions implemented.

## Architecture (Refactored)
Game logic is now split from React presentation.

- `src/engine/initialState.ts`
  - Initial game state bootstrap.
- `src/engine/state.ts`
  - Input reducer, tick progression, enemy turn updates, command routing.
- `src/engine/combat.ts`
  - Signal resolution, LOS targeting, PID-targeted signal commands.
- `src/ui/InputHandler.tsx`
  - Keyboard input and command-mode handling.
- `src/ui/render.ts`
  - Map and stats string rendering helpers.
- `src/App.tsx`
  - Thin container wiring state + engine + UI.

## Run / Build
- `npm install`
- `npm run dev`
- `npm run build`

## Recent Git
- Latest pushed commit: `b1907ac`
- Summary: split game into engine and ui modules; extracted combat logic to `engine/combat.ts`.

## Known Gaps / Next Steps
- Add game modes (`MainMenu`, `Exploring`, `Combat`, `Dead`, `Victory`) similar to Rust version.
- Port tree-based procedural floor generation from Rust reference.
- Add help overlay (`?`) with control + signal/state table.
- Expand signal/state mechanics (zombie parent dependency, D-state special handling).
- Add tool system and FD resource gameplay.
- Add death report/tombstone screen.
