import { clamp } from "../game";
import type { GameState, InputAction } from "../types";
import { applySignalAction, applySignalWithPid, commandToSignal, isSignalCommand } from "./combat";

export interface EngineResult {
  state: GameState;
  cost: number;
}

export function reduceInput(state: GameState, tiles: string[][], action: InputAction): GameState {
  if (state.player.mem === 0) return state;

  switch (action.type) {
    case "move": {
      const nx = state.player.pos.x + action.dx;
      const ny = state.player.pos.y + action.dy;
      if (canMove(tiles, nx, ny)) {
        const moved = {
          ...state,
          player: { ...state.player, pos: { x: nx, y: ny } },
          log: [...state.log, `> moved to (${nx},${ny})`],
        };
        return advanceTicks(moved, tiles, 2);
      }
      const blocked = { ...state, log: [...state.log, "> blocked by filesystem boundary"] };
      return advanceTicks(blocked, tiles, 1);
    }
    case "wait": {
      const waited = { ...state, log: [...state.log, "> waiting..."] };
      return advanceTicks(waited, tiles, 1);
    }
    case "signal": {
      const result = applySignalAction(state, tiles, action.signal);
      return result.cost > 0 ? advanceTicks(result.state, tiles, result.cost) : result.state;
    }
    case "target-next":
      return cycleTarget(state);
  }
}

export function applyCost(state: GameState, tiles: string[][], cost: number): GameState {
  if (cost <= 0) return state;
  return advanceTicks(state, tiles, cost);
}

export function executeCommand(state: GameState, tiles: string[][], raw: string): EngineResult {
  if (!raw) return { state: { ...state, log: [...state.log, "> :"] }, cost: 0 };

  const parts = raw.split(/\s+/);
  const cmd = parts[0]?.toLowerCase();
  const pid = parts[1] ? Number(parts[1]) : undefined;
  const withEcho = { ...state, log: [...state.log, `> :${raw}`] };

  if (cmd && isSignalCommand(cmd)) {
    const signal = commandToSignal(cmd);
    return applySignalWithPid(withEcho, tiles, signal, pid);
  }

  return {
    state: { ...withEcho, log: [...withEcho.log, `> unknown command: ${raw}`] },
    cost: 0,
  };
}

function advanceTicks(state: GameState, tiles: string[][], cost: number): GameState {
  let next = { ...state };
  for (let i = 0; i < cost; i += 1) {
    next = tickOnce(next, tiles);
  }
  return next;
}

function tickOnce(state: GameState, tiles: string[][]): GameState {
  let next = {
    ...state,
    tick: state.tick + 1,
    uptime: clamp(state.uptime - 1, 0, 9999),
    entropy: clamp(state.entropy + 1, 0, 999),
    player: {
      ...state.player,
      cooldowns: {
        sigkill: Math.max(0, state.player.cooldowns.sigkill - 1),
      },
    },
  };

  const entities = next.entities.map((entity) => ({ ...entity }));
  if (next.targetPid !== null && !entities.some((entity) => entity.pid === next.targetPid)) {
    next = { ...next, targetPid: null };
  }

  for (const enemy of entities) {
    if (enemy.state === "T" && enemy.stoppedUntil !== undefined && enemy.stoppedUntil <= next.tick) {
      enemy.state = "R";
      enemy.stoppedUntil = undefined;
      next = { ...next, log: [...next.log, `> ${enemy.command} resumes (SIGCONT)`] };
    }
    if (enemy.state === "S" && enemy.sleepUntil !== undefined && enemy.sleepUntil <= next.tick) {
      enemy.state = "R";
      enemy.sleepUntil = undefined;
      next = { ...next, log: [...next.log, `> ${enemy.command} wakes up`] };
    }
  }

  entities.forEach((enemy) => {
    if (enemy.nextAct === 0) enemy.nextAct = next.tick + enemyInterval(enemy);
  });

  let acted = true;
  while (acted) {
    acted = false;
    for (const enemy of entities) {
      if (enemy.nextAct <= next.tick && enemy.state !== "T") {
        const result = actEnemy(next, tiles, enemy);
        next = result.state;
        enemy.nextAct = next.tick + enemyInterval(enemy);
        acted = true;
      }
    }
  }

  return { ...next, entities };
}

function canMove(tiles: string[][], x: number, y: number) {
  if (x < 1 || x >= tiles[0].length - 1 || y < 1 || y >= tiles.length - 1) return false;
  const tile = tiles[y][x];
  return tile === "\u00b7" || tile === " ";
}

function isOccupied(state: GameState, x: number, y: number) {
  if (state.player.pos.x === x && state.player.pos.y === y) return true;
  return state.entities.some((entity) => entity.pos.x === x && entity.pos.y === y);
}

function actEnemy(state: GameState, tiles: string[][], enemy: GameState["entities"][number]) {
  if (enemy.state === "S" && Math.random() < 0.5) return { state };

  const dx = state.player.pos.x - enemy.pos.x;
  const dy = state.player.pos.y - enemy.pos.y;
  const distance = Math.abs(dx) + Math.abs(dy);

  if (distance === 1) {
    const dmg = Math.max(3, Math.round(enemy.cpu / 20));
    const nextMem = clamp(state.player.mem - dmg, 0, 100);
    const log = [...state.log, `> ${enemy.command} hits for ${dmg} mem`];
    if (nextMem === 0) log.push("> signal SIGKILL delivered. process terminated.");
    return {
      state: {
        ...state,
        player: { ...state.player, mem: nextMem },
        log,
      },
    };
  }

  const options = [
    { x: enemy.pos.x + Math.sign(dx), y: enemy.pos.y },
    { x: enemy.pos.x, y: enemy.pos.y + Math.sign(dy) },
    { x: enemy.pos.x + (Math.random() > 0.5 ? 1 : -1), y: enemy.pos.y },
    { x: enemy.pos.x, y: enemy.pos.y + (Math.random() > 0.5 ? 1 : -1) },
  ];

  for (const option of options) {
    if (canMove(tiles, option.x, option.y) && !isOccupied(state, option.x, option.y)) {
      enemy.pos = { x: option.x, y: option.y };
      break;
    }
  }

  return { state };
}

function cycleTarget(state: GameState): GameState {
  if (state.entities.length === 0) return state;
  const sorted = [...state.entities].sort((a, b) => a.pid - b.pid);
  const currentIndex = state.targetPid ? sorted.findIndex((entity) => entity.pid === state.targetPid) : -1;
  const nextIndex = (currentIndex + 1) % sorted.length;
  const nextTarget = sorted[nextIndex];

  return {
    ...state,
    targetPid: nextTarget.pid,
    log: [...state.log, `> target locked: ${nextTarget.pid}`],
  };
}

function enemyInterval(enemy: GameState["entities"][number]) {
  const base = Math.max(1, Math.floor(100 / enemy.cpu));
  if (enemy.state === "S") return base * 2;
  return base;
}
