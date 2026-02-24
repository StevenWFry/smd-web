# System Monitor Dungeon — Project Context

Last updated: 2026-02-24

## What This Is
Web-based terminal-roguelite. You are a sysadmin inside a server, hunting rogue processes. Terminal UI, box-drawing map, ps/top process list, signal-based combat.

## Current State (Playable Prototype)
- Stack: Vite + React + TypeScript.
- UI: terminal layout with map, process list, log, stats.
- Movement: arrows / hjkl, wait with `.`.
- Targeting: cycle with `Tab` or `n`, target marked in process list and on map.
- Signals:
  - `1` SIGINT
  - `2` SIGSTOP
  - `3` SIGKILL (cooldown shown as `KILL`)
  - `4` SIGTERM
  - `5` SIGHUP
- Command palette: `:` then type `sigint [pid]`, `sigkill [pid]`, `sigstop [pid]`, `sigterm [pid]`, `sighup [pid]`.
- Signal targeting: line-of-sight (same row/column, walls block). If a target is set, signals prefer it.
- Enemy states: R/S/T/Z/D. R/S respond to signals; T/Z/D ignore in current prototype.
- Basic AI: enemies approach player, attack if adjacent.

## Key Files
- `src/App.tsx`: main UI + input + tick loop + signal logic.
- `src/game.ts`: map generation + process list rendering.
- `src/types.ts`: shared types.
- `src/styles.css`: terminal aesthetic.

## How To Run
- `npm install`
- `npm run dev`

## Known Gaps / Next Steps
- Add help overlay (`?`) and signal/state table.
- Implement full signal/state interactions (Z parent kill, D requires tools, etc.).
- Add tool system (strace, kill, pkill, ulimit) and FD inventory.
- Add real floor generation for `/tmp`.
- Replace random AI with deterministic tick scheduling.
- Add death screen + tombstone.

