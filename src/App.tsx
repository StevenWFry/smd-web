import { useMemo, useRef, useState, useEffect } from "react";
import { buildFloor, clamp, formatUptime, renderProcessList } from "./game";
import type { GameState, InputAction } from "./types";

const WIDTH = 34;
const HEIGHT = 18;

const initialState: GameState = {
  tick: 0,
  uptime: 60 * 30,
  entropy: 3,
  targetPid: null,
  player: {
    pid: 4821,
    cpu: 42,
    mem: 100,
    nice: 0,
    euid: 1000,
    fd: 5,
    fdMax: 8,
    pos: { x: 4, y: 3 },
    cooldowns: {
      sigkill: 0,
    },
  },
  entities: [
    {
      pid: 1337,
      user: "root",
      cpu: 98,
      mem: 12,
      state: "R",
      command: "[fork_bomb]",
      pos: { x: 24, y: 10 },
      hp: 38,
      nextAct: 0,
    },
    {
      pid: 291,
      user: "nobody",
      cpu: 20,
      mem: 72,
      state: "D",
      command: "[memory_hog]",
      pos: { x: 8, y: 12 },
      hp: 60,
      nextAct: 0,
    },
  ],
  log: ["> booting /tmp floor", "> uptime counter synced", "> rogue processes detected"],
};

export default function App() {
  const [state, setState] = useState<GameState>(initialState);
  const tiles = useMemo(() => buildFloor(WIDTH, HEIGHT), []);
  const inputRef = useRef<HTMLDivElement | null>(null);
  const [commandMode, setCommandMode] = useState(false);
  const [commandText, setCommandText] = useState("");

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const map = useMemo(() => {
    const grid = tiles.map((row) => row.slice());
    state.entities.forEach((e) => {
      const isTarget = e.pid === state.targetPid;
      if (isTarget) {
        grid[e.pos.y][e.pos.x] = "*";
      } else if (e.state === "D") {
        grid[e.pos.y][e.pos.x] = "M";
      } else {
        grid[e.pos.y][e.pos.x] = "f";
      }
    });
    grid[state.player.pos.y][state.player.pos.x] = "@";
    return grid.map((row) => row.join("")).join("\n");
  }, [state, tiles]);

  function applyInput(action: InputAction) {
    setState((current) => {
      if (current.player.mem === 0) return current;
      let cost = 0;
      let next = current;

      if (action.type === "move") {
        const nx = current.player.pos.x + action.dx;
        const ny = current.player.pos.y + action.dy;
        if (canMove(tiles, nx, ny)) {
          next = {
            ...current,
            player: { ...current.player, pos: { x: nx, y: ny } },
            log: [...current.log, `> moved to (${nx},${ny})`],
          };
          cost = 2;
        } else {
          next = { ...current, log: [...current.log, "> blocked by filesystem boundary"] };
          cost = 1;
        }
      }

      if (action.type === "wait") {
        next = { ...current, log: [...current.log, "> waiting…"] };
        cost = 1;
      }

      if (action.type === "signal") {
        const result = applySignal(current, tiles, action.signal);
        next = result.state;
        cost = result.cost;
      }

      if (action.type === "target-next") {
        next = cycleTarget(current);
        cost = 0;
      }

      return cost > 0 ? advanceTicks(next, tiles, cost) : next;
    });
  }

  return (
    <div id="app">
      <div className="terminal">
        <div className="panel grid">
          <div className="panel map">{map}</div>
          <div className="panel processes">
            <div className="panel-title">PROCESS LIST</div>
            <pre>{renderProcessList(state.entities, state.targetPid)}</pre>
          </div>
          <div className="panel log">
            <div className="panel-title">LOG</div>
            <pre>{state.log.slice(-11).join("\n")}</pre>
            <div className="command-line">{commandMode ? `:${commandText}_` : "_"}</div>
          </div>
          <div className="panel stats">
            <div className="panel-title">STATS</div>
            <pre>{renderStats(state)}</pre>
          </div>
        </div>
      </div>
      <div className="scanlines" />
      <div className="vignette" />
      <InputHandler
        onAction={applyInput}
        inputRef={inputRef}
        commandMode={commandMode}
        commandText={commandText}
        onCommandText={setCommandText}
        onCommandMode={setCommandMode}
        onExecuteCommand={(command) => {
          setState((current) => {
            const result = executeCommand(current, tiles, command);
            if (!result) return current;
            let next = result.state;
            if (result.cost > 0) next = advanceTicks(next, tiles, result.cost);
            return next;
          });
        }}
      />
    </div>
  );
}

function renderStats(state: GameState) {
  const { player } = state;
  const target = state.targetPid
    ? state.entities.find((e) => e.pid === state.targetPid)
    : undefined;
  return [
    `PID   ${player.pid}`,
    `CPU%  ${bar(player.cpu, 100, 10)} ${player.cpu}%`,
    `MEM%  ${bar(player.mem, 100, 10)} ${player.mem}%`,
    `NICE  ${player.nice >= 0 ? "+" : ""}${player.nice}`,
    `EUID  ${player.euid}`,
    `FD    ${player.fd}/${player.fdMax}`,
    `KILL  ${player.cooldowns.sigkill}`,
    `TGT   ${target ? `${target.pid} ${target.command}` : "-"}`,
    `TICK  ${state.tick}`,
    `UP    ${formatUptime(state.uptime)}`,
    `ENT   ${state.entropy}`,
  ].join("\n");
}

function bar(value: number, max: number, size: number) {
  const filled = Math.round((value / max) * size);
  return "█".repeat(filled) + "░".repeat(size - filled);
}

function InputHandler({
  onAction,
  inputRef,
  commandMode,
  commandText,
  onCommandText,
  onCommandMode,
  onExecuteCommand,
}: {
  onAction: (action: InputAction) => void;
  inputRef: React.RefObject<HTMLDivElement>;
  commandMode: boolean;
  commandText: string;
  onCommandText: (value: string) => void;
  onCommandMode: (value: boolean) => void;
  onExecuteCommand: (command: string) => void;
}) {
  return (
    <div
      tabIndex={0}
      className="input-capture"
      ref={inputRef}
      onKeyDown={(event) => {
        const key = event.key;
        if (commandMode) {
          event.preventDefault();
          if (key === "Escape") {
            onCommandMode(false);
            onCommandText("");
            return;
          }
          if (key === "Backspace") {
            onCommandText(commandText.slice(0, -1));
            return;
          }
          if (key === "Enter") {
            onCommandMode(false);
            onExecuteCommand(commandText.trim());
            onCommandText("");
            return;
          }
          if (key.length === 1) {
            onCommandText(commandText + key);
          }
          return;
        }
        if (key === "ArrowUp" || key === "k") onAction({ type: "move", dx: 0, dy: -1 });
        if (key === "ArrowDown" || key === "j") onAction({ type: "move", dx: 0, dy: 1 });
        if (key === "ArrowLeft" || key === "h") onAction({ type: "move", dx: -1, dy: 0 });
        if (key === "ArrowRight" || key === "l") onAction({ type: "move", dx: 1, dy: 0 });
        if (key === ".") onAction({ type: "wait" });
        if (key === "1") onAction({ type: "signal", signal: "SIGINT" });
        if (key === "2") onAction({ type: "signal", signal: "SIGSTOP" });
        if (key === "3") onAction({ type: "signal", signal: "SIGKILL" });
        if (key === "4") onAction({ type: "signal", signal: "SIGTERM" });
        if (key === "5") onAction({ type: "signal", signal: "SIGHUP" });
        if (key === "Tab" || key === "n") {
          event.preventDefault();
          onAction({ type: "target-next" });
        }
        if (key === ":") {
          event.preventDefault();
          onCommandMode(true);
        }
      }}
    />
  );
}

function canMove(tiles: string[][], x: number, y: number) {
  if (x < 1 || x >= tiles[0].length - 1 || y < 1 || y >= tiles.length - 1) return false;
  const tile = tiles[y][x];
  return tile === "·" || tile === " ";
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

  const entities = next.entities.map((e) => ({ ...e }));
  if (next.targetPid !== null && !entities.some((e) => e.pid === next.targetPid)) {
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
  entities.forEach((e) => {
    if (e.nextAct === 0) e.nextAct = next.tick + enemyInterval(e);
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

function actEnemy(state: GameState, tiles: string[][], enemy: GameState["entities"][number]) {
  if (enemy.state === "S") {
    if (Math.random() < 0.5) return { state };
  }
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

  for (const opt of options) {
    if (canMove(tiles, opt.x, opt.y) && !isOccupied(state, opt.x, opt.y)) {
      enemy.pos = { x: opt.x, y: opt.y };
      break;
    }
  }

  return { state };
}

function isOccupied(state: GameState, x: number, y: number) {
  if (state.player.pos.x === x && state.player.pos.y === y) return true;
  return state.entities.some((e) => e.pos.x === x && e.pos.y === y);
}

function findSignalTarget(state: GameState, tiles: string[][]) {
  if (state.targetPid !== null) {
    const targeted = state.entities.find((e) => e.pid === state.targetPid);
    if (targeted && hasLineOfSight(tiles, state.player.pos, targeted.pos)) {
      return targeted;
    }
  }
  const losEnemies = state.entities
    .filter((e) => hasLineOfSight(tiles, state.player.pos, e.pos))
    .sort((a, b) => distance(state.player.pos, a.pos) - distance(state.player.pos, b.pos));
  if (losEnemies.length > 0) return losEnemies[0];

  const { x, y } = state.player.pos;
  return state.entities.find((e) => Math.abs(e.pos.x - x) + Math.abs(e.pos.y - y) === 1);
}

function hasLineOfSight(tiles: string[][], from: { x: number; y: number }, to: { x: number; y: number }) {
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
  return tile === "·" || tile === " ";
}

function distance(a: { x: number; y: number }, b: { x: number; y: number }) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function cycleTarget(state: GameState): GameState {
  if (state.entities.length === 0) return state;
  const sorted = [...state.entities].sort((a, b) => a.pid - b.pid);
  const currentIndex = state.targetPid
    ? sorted.findIndex((e) => e.pid === state.targetPid)
    : -1;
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

function executeCommand(state: GameState, tiles: string[][], raw: string) {
  if (!raw) return { state: { ...state, log: [...state.log, "> :"] }, cost: 0 };
  const parts = raw.split(/\s+/);
  const cmd = parts[0].toLowerCase();
  const pid = parts[1] ? Number(parts[1]) : undefined;
  const withEcho = { ...state, log: [...state.log, `> :${raw}`] };

  if (["sigint", "sigkill", "sigstop", "sigterm", "sighup"].includes(cmd)) {
    const signal = cmd.toUpperCase() as InputAction["signal"];
    const result = applySignalWithPid(withEcho, tiles, signal, pid);
    return result;
  }

  return { state: { ...withEcho, log: [...withEcho.log, `> unknown command: ${raw}`] }, cost: 0 };
}

function applySignalWithPid(
  state: GameState,
  tiles: string[][],
  signal: InputAction["signal"],
  pid?: number
) {
  if (pid !== undefined && Number.isNaN(pid)) {
    return { state: { ...state, log: [...state.log, "> invalid pid"] }, cost: 0 };
  }
  if (pid !== undefined) {
    const target = state.entities.find((e) => e.pid === pid);
    if (!target) {
      return { state: { ...state, log: [...state.log, `> pid ${pid} not found`] }, cost: 0 };
    }
    if (!hasLineOfSight(tiles, state.player.pos, target.pos)) {
      return { state: { ...state, log: [...state.log, `> pid ${pid} not in line-of-sight`] }, cost: 0 };
    }
    const forced = { ...state, targetPid: pid };
    return applySignalExtended(forced, tiles, signal);
  }
  return applySignalExtended(state, tiles, signal);
}

function applySignalExtended(
  state: GameState,
  tiles: string[][],
  signal: InputAction["signal"]
) {
  if (signal === "SIGTERM") return applySigterm(state, tiles);
  if (signal === "SIGHUP") return applySighup(state, tiles);
  return applySignal(state, tiles, signal);
}

function applySignal(state: GameState, tiles: string[][], signal: "SIGINT" | "SIGKILL" | "SIGSTOP") {
  const target = findSignalTarget(state, tiles);
  if (!target) {
    return { state: { ...state, log: [...state.log, `> ${signal} failed: no target`] }, cost: 1 };
  }

  if (signal === "SIGSTOP") {
    if (target.state === "R" || target.state === "S") {
      const nextEntities = state.entities.map((e) =>
        e.pid === target.pid ? { ...e, state: "T", stoppedUntil: state.tick + 3 } : e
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
      const nextEntities = state.entities.filter((e) => e.pid !== target.pid);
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
      .map((e) => (e.pid === target.pid ? { ...e, hp: Math.max(0, e.hp - dmg) } : e))
      .filter((e) => e.hp > 0);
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

function applySigterm(state: GameState, tiles: string[][]) {
  const target = findSignalTarget(state, tiles);
  if (!target) return { state: { ...state, log: [...state.log, "> SIGTERM failed: no target"] }, cost: 1 };
  if (target.state !== "R" && target.state !== "S") {
    return { state: { ...state, log: [...state.log, `> SIGTERM no effect on ${target.command}`] }, cost: 1 };
  }
  if (Math.random() < 0.5) {
    return { state: { ...state, log: [...state.log, `> SIGTERM resisted by ${target.pid}`] }, cost: 1 };
  }
  const dmg = 6;
  const nextEntities = state.entities
    .map((e) => (e.pid === target.pid ? { ...e, hp: Math.max(0, e.hp - dmg) } : e))
    .filter((e) => e.hp > 0);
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

function applySighup(state: GameState, tiles: string[][]) {
  const target = findSignalTarget(state, tiles);
  if (!target) return { state: { ...state, log: [...state.log, "> SIGHUP failed: no target"] }, cost: 1 };
  if (target.state !== "R" && target.state !== "S") {
    return { state: { ...state, log: [...state.log, `> SIGHUP no effect on ${target.command}`] }, cost: 1 };
  }
  if (Math.random() < 0.4) {
    const nextEntities = state.entities.filter((e) => e.pid !== target.pid);
    return {
      state: {
        ...state,
        entities: nextEntities,
        log: [...state.log, `> SIGHUP -> ${target.pid} (now friendly)`],
      },
      cost: 1,
    };
  }
  const nextEntities = state.entities.map((e) =>
    e.pid === target.pid ? { ...e, state: "S", sleepUntil: state.tick + 5 } : e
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
