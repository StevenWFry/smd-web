import { formatUptime } from "../game";
import type { GameState } from "../types";

export function renderMap(state: GameState, tiles: string[][]) {
  const grid = tiles.map((row) => row.slice());
  state.entities.forEach((entity) => {
    const isTarget = entity.pid === state.targetPid;
    if (isTarget) {
      grid[entity.pos.y][entity.pos.x] = "*";
    } else if (entity.state === "D") {
      grid[entity.pos.y][entity.pos.x] = "M";
    } else {
      grid[entity.pos.y][entity.pos.x] = "f";
    }
  });
  grid[state.player.pos.y][state.player.pos.x] = "@";
  return grid.map((row) => row.join("")).join("\n");
}

export function renderStats(state: GameState) {
  const { player } = state;
  const target = state.targetPid
    ? state.entities.find((entity) => entity.pid === state.targetPid)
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
