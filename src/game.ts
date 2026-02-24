import type { Entity } from "./types";

export function buildFloor(width: number, height: number) {
  const grid = Array.from({ length: height }, () => Array.from({ length: width }, () => " "));

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (y === 0 || y === height - 1) grid[y][x] = "─";
      if (x === 0 || x === width - 1) grid[y][x] = "│";
    }
  }
  grid[0][0] = "┌";
  grid[0][width - 1] = "┐";
  grid[height - 1][0] = "└";
  grid[height - 1][width - 1] = "┘";

  addRoom(grid, 2, 2, 12, 6);
  addRoom(grid, 17, 2, 14, 6);
  addRoom(grid, 4, 10, 12, 6);
  addRoom(grid, 20, 9, 10, 7);
  addHall(grid, 13, 5, 17, 5);
  addHall(grid, 9, 8, 9, 10);
  addHall(grid, 20, 6, 20, 9);

  return grid;
}

export function renderProcessList(entities: Entity[], targetPid: number | null) {
  const header = "T USER     PID  %CPU %MEM STAT COMMAND";
  const rows = entities.map(
    (e) =>
      `${e.pid === targetPid ? ">" : " "} ${pad(e.user, 8)} ${pad(e.pid, 4)} ${pad(
        e.cpu,
        4
      )} ${pad(e.mem, 4)} ${pad(
        e.state,
        4
      )} ${e.command}`
  );
  return [header, ...rows].join("\n");
}

export function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export function formatUptime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function pad(value: number | string, len: number) {
  return String(value).padEnd(len, " ");
}

function addRoom(grid: string[][], x: number, y: number, w: number, h: number) {
  for (let iy = y; iy < y + h; iy += 1) {
    for (let ix = x; ix < x + w; ix += 1) {
      if (iy === y || iy === y + h - 1) grid[iy][ix] = "─";
      if (ix === x || ix === x + w - 1) grid[iy][ix] = "│";
      if (ix > x && ix < x + w - 1 && iy > y && iy < y + h - 1) grid[iy][ix] = "·";
    }
  }
  grid[y][x] = "┌";
  grid[y][x + w - 1] = "┐";
  grid[y + h - 1][x] = "└";
  grid[y + h - 1][x + w - 1] = "┘";
}

function addHall(grid: string[][], x1: number, y1: number, x2: number, y2: number) {
  if (x1 === x2) {
    const [from, to] = y1 < y2 ? [y1, y2] : [y2, y1];
    for (let y = from; y <= to; y += 1) grid[y][x1] = "·";
  } else if (y1 === y2) {
    const [from, to] = x1 < x2 ? [x1, x2] : [x2, x1];
    for (let x = from; x <= to; x += 1) grid[y1][x] = "·";
  }
}
