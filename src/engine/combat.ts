import type { GameState, Position, Signal } from "../types";

export interface CombatResult {
  state: GameState;
  cost: number;
}

const SIGNAL_COMMANDS = ["sigint", "sigkill", "sigstop", "sigterm", "sighup"] as const;
type SignalCommand = (typeof SIGNAL_COMMANDS)[number];

export function isSignalCommand(cmd: string): cmd is SignalCommand {
  return (SIGNAL_COMMANDS as readonly string[]).includes(cmd);
}

export function commandToSignal(cmd: SignalCommand): Signal {
  return cmd.toUpperCase() as Signal;
}

export function applySignalWithPid(
  state: GameState,
  tiles: string[][],
  signal: Signal,
  pid?: number
): CombatResult {
  if (pid !== undefined && Number.isNaN(pid)) {
    return { state: { ...state, log: [...state.log, "> invalid pid"] }, cost: 0 };
  }
  if (pid !== undefined) {
    const target = state.entities.find((entity) => entity.pid === pid);
    if (!target) {
      return { state: { ...state, log: [...state.log, `> pid ${pid} not found`] }, cost: 0 };
    }
    if (!hasLineOfSight(tiles, state.player.pos, target.pos)) {
      return {
        state: { ...state, log: [...state.log, `> pid ${pid} not in line-of-sight`] },
        cost: 0,
      };
    }
    const forced = { ...state, targetPid: pid };
    return applySignalAction(forced, tiles, signal);
  }
  return applySignalAction(state, tiles, signal);
}

export function applySignalAction(state: GameState, tiles: string[][], signal: Signal): CombatResult {
  if (signal === "SIGTERM") return applySigterm(state, tiles);
  if (signal === "SIGHUP") return applySighup(state, tiles);
  return applyCoreSignal(state, tiles, signal);
}

function applyCoreSignal(
  state: GameState,
  tiles: string[][],
  signal: "SIGINT" | "SIGKILL" | "SIGSTOP"
): CombatResult {
  const target = findSignalTarget(state, tiles);
  if (!target) {
    return { state: { ...state, log: [...state.log, `> ${signal} failed: no target`] }, cost: 1 };
  }

  if (signal === "SIGSTOP") {
    if (target.state === "R" || target.state === "S") {
      const nextEntities = state.entities.map((entity) =>
        entity.pid === target.pid ? { ...entity, state: "T" as const, stoppedUntil: state.tick + 3 } : entity
      );
      return {
        state: {
          ...state,
          entities: nextEntities,
          log: [...state.log, `> ${signal} -> ${target.pid}`],
        },
        cost: 1,
      };
    }
    return {
      state: { ...state, log: [...state.log, `> ${signal} no effect on ${target.command}`] },
      cost: 1,
    };
  }

  if (signal === "SIGKILL") {
    if (state.player.cooldowns.sigkill > 0) {
      return {
        state: {
          ...state,
          log: [...state.log, `> ${signal} on cooldown (${state.player.cooldowns.sigkill})`],
        },
        cost: 1,
      };
    }
    if (target.state === "R" || target.state === "S") {
      const nextEntities = state.entities.filter((entity) => entity.pid !== target.pid);
      return {
        state: {
          ...state,
          entities: nextEntities,
          player: { ...state.player, cooldowns: { sigkill: 6 } },
          log: [...state.log, `> ${signal} delivered to ${target.pid}`],
        },
        cost: 1,
      };
    }
    return {
      state: { ...state, log: [...state.log, `> ${signal} no effect on ${target.command}`] },
      cost: 1,
    };
  }

  if (target.state === "R" || target.state === "S") {
    const dmg = 12;
    const nextEntities = state.entities
      .map((entity) => (entity.pid === target.pid ? { ...entity, hp: Math.max(0, entity.hp - dmg) } : entity))
      .filter((entity) => entity.hp > 0);
    const killed = nextEntities.length !== state.entities.length;
    return {
      state: {
        ...state,
        entities: nextEntities,
        log: [
          ...state.log,
          `> ${signal} -> ${target.pid} (${dmg} dmg)`,
          ...(killed ? [`> ${target.command} terminated`] : []),
        ],
      },
      cost: 1,
    };
  }

  return {
    state: { ...state, log: [...state.log, `> ${signal} no effect on ${target.command}`] },
    cost: 1,
  };
}

function applySigterm(state: GameState, tiles: string[][]): CombatResult {
  const target = findSignalTarget(state, tiles);
  if (!target) return { state: { ...state, log: [...state.log, "> SIGTERM failed: no target"] }, cost: 1 };

  if (target.state !== "R" && target.state !== "S") {
    return {
      state: { ...state, log: [...state.log, `> SIGTERM no effect on ${target.command}`] },
      cost: 1,
    };
  }

  if (Math.random() < 0.5) {
    return { state: { ...state, log: [...state.log, `> SIGTERM resisted by ${target.pid}`] }, cost: 1 };
  }

  const dmg = 6;
  const nextEntities = state.entities
    .map((entity) => (entity.pid === target.pid ? { ...entity, hp: Math.max(0, entity.hp - dmg) } : entity))
    .filter((entity) => entity.hp > 0);
  const killed = nextEntities.length !== state.entities.length;
  return {
    state: {
      ...state,
      entities: nextEntities,
      log: [
        ...state.log,
        `> SIGTERM -> ${target.pid} (${dmg} dmg)`,
        ...(killed ? [`> ${target.command} terminated`] : []),
      ],
    },
    cost: 1,
  };
}

function applySighup(state: GameState, tiles: string[][]): CombatResult {
  const target = findSignalTarget(state, tiles);
  if (!target) return { state: { ...state, log: [...state.log, "> SIGHUP failed: no target"] }, cost: 1 };

  if (target.state !== "R" && target.state !== "S") {
    return {
      state: { ...state, log: [...state.log, `> SIGHUP no effect on ${target.command}`] },
      cost: 1,
    };
  }

  if (Math.random() < 0.4) {
    const nextEntities = state.entities.filter((entity) => entity.pid !== target.pid);
    return {
      state: {
        ...state,
        entities: nextEntities,
        log: [...state.log, `> SIGHUP -> ${target.pid} (now friendly)`],
      },
      cost: 1,
    };
  }

  const nextEntities = state.entities.map((entity) =>
    entity.pid === target.pid ? { ...entity, state: "S" as const, sleepUntil: state.tick + 5 } : entity
  );
  return {
    state: {
      ...state,
      entities: nextEntities,
      log: [...state.log, `> SIGHUP -> ${target.pid} (confused)`],
    },
    cost: 1,
  };
}

function findSignalTarget(state: GameState, tiles: string[][]) {
  if (state.targetPid !== null) {
    const targeted = state.entities.find((entity) => entity.pid === state.targetPid);
    if (targeted && hasLineOfSight(tiles, state.player.pos, targeted.pos)) {
      return targeted;
    }
  }

  const losEnemies = state.entities
    .filter((entity) => hasLineOfSight(tiles, state.player.pos, entity.pos))
    .sort((a, b) => distance(state.player.pos, a.pos) - distance(state.player.pos, b.pos));
  if (losEnemies.length > 0) return losEnemies[0];

  const { x, y } = state.player.pos;
  return state.entities.find((entity) => Math.abs(entity.pos.x - x) + Math.abs(entity.pos.y - y) === 1);
}

function hasLineOfSight(tiles: string[][], from: Position, to: Position) {
  if (from.x === to.x) {
    const [start, end] = from.y < to.y ? [from.y + 1, to.y] : [to.y, from.y - 1];
    for (let y = start; y <= end; y += 1) {
      if (!isTransparent(tiles[y][from.x])) return false;
    }
    return true;
  }

  if (from.y === to.y) {
    const [start, end] = from.x < to.x ? [from.x + 1, to.x] : [to.x, from.x - 1];
    for (let x = start; x <= end; x += 1) {
      if (!isTransparent(tiles[from.y][x])) return false;
    }
    return true;
  }

  return false;
}

function isTransparent(tile: string) {
  return tile === "\u00b7" || tile === " ";
}

function distance(a: Position, b: Position) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}
