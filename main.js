const mapEl = document.getElementById("map");
const processEl = document.getElementById("processes");
const logEl = document.getElementById("log");
const statsEl = document.getElementById("stats");

const WIDTH = 34;
const HEIGHT = 18;

const state = {
  tick: 0,
  uptime: 60 * 30,
  entropy: 3,
  player: {
    pid: 4821,
    cpu: 42,
    mem: 100,
    nice: 0,
    euid: 1000,
    fd: 5,
    fdMax: 8,
    pos: { x: 4, y: 3 },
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
  log: [
    "> booting /tmp floor",
    "> uptime counter synced",
    "> rogue processes detected",
  ],
};

const tiles = buildMap();

function buildMap() {
  const grid = Array.from({ length: HEIGHT }, () => Array.from({ length: WIDTH }, () => " "));

  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      if (y === 0 || y === HEIGHT - 1) grid[y][x] = "─";
      if (x === 0 || x === WIDTH - 1) grid[y][x] = "│";
    }
  }
  grid[0][0] = "┌";
  grid[0][WIDTH - 1] = "┐";
  grid[HEIGHT - 1][0] = "└";
  grid[HEIGHT - 1][WIDTH - 1] = "┘";

  addRoom(grid, 2, 2, 12, 6);
  addRoom(grid, 17, 2, 14, 6);
  addRoom(grid, 4, 10, 12, 6);
  addRoom(grid, 20, 9, 10, 7);
  addHall(grid, 13, 5, 17, 5);
  addHall(grid, 9, 8, 9, 10);
  addHall(grid, 20, 6, 20, 9);

  return grid;
}

function addRoom(grid, x, y, w, h) {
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

function addHall(grid, x1, y1, x2, y2) {
  if (x1 === x2) {
    const [from, to] = y1 < y2 ? [y1, y2] : [y2, y1];
    for (let y = from; y <= to; y += 1) grid[y][x1] = "·";
  } else if (y1 === y2) {
    const [from, to] = x1 < x2 ? [x1, x2] : [x2, x1];
    for (let x = from; x <= to; x += 1) grid[y1][x] = "·";
  }
}

function render() {
  const grid = tiles.map((row) => row.slice());

  state.entities.forEach((e) => {
    grid[e.pos.y][e.pos.x] = e.state === "D" ? "M" : "f";
  });
  grid[state.player.pos.y][state.player.pos.x] = "@";

  mapEl.textContent = grid.map((row) => row.join("")).join("\n");
  processEl.textContent = renderProcessList();
  logEl.textContent = state.log.slice(-12).join("\n");
  statsEl.textContent = renderStats();
}

function renderProcessList() {
  const header = "USER     PID  %CPU %MEM STAT COMMAND";
  const rows = state.entities.map(
    (e) =>
      `${pad(e.user, 8)} ${pad(e.pid, 4)} ${pad(e.cpu, 4)} ${pad(e.mem, 4)} ${pad(
        e.state,
        4
      )} ${e.command}`
  );
  return [header, ...rows].join("\n");
}

function renderStats() {
  const { player } = state;
  return [
    `PID   ${player.pid}`,
    `CPU%  ${bar(player.cpu, 100, 10)} ${player.cpu}%`,
    `MEM%  ${bar(player.mem, 100, 10)} ${player.mem}%`,
    `NICE  ${player.nice >= 0 ? "+" : ""}${player.nice}`,
    `EUID  ${player.euid}`,
    `FD    ${player.fd}/${player.fdMax}`,
    `TICK  ${state.tick}`,
    `UP    ${formatUptime(state.uptime)}`,
    `ENT   ${state.entropy}`,
  ].join("\n");
}

function pad(value, len) {
  return String(value).padEnd(len, " ");
}

function bar(value, max, size) {
  const filled = Math.round((value / max) * size);
  return "█".repeat(filled) + "░".repeat(size - filled);
}

function formatUptime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function log(message) {
  state.log.push(`> ${message}`);
}

function canMove(x, y) {
  if (x < 1 || x >= WIDTH - 1 || y < 1 || y >= HEIGHT - 1) return false;
  const tile = tiles[y][x];
  return tile === "·" || tile === " ";
}

function movePlayer(dx, dy) {
  const nx = state.player.pos.x + dx;
  const ny = state.player.pos.y + dy;
  if (!canMove(nx, ny)) {
    log("blocked by filesystem boundary");
    return 1;
  }
  state.player.pos.x = nx;
  state.player.pos.y = ny;
  log(`moved to (${nx},${ny})`);
  return 2;
}

function waitTick() {
  log("waiting…");
  return 1;
}

function enemySpeed(cpu) {
  return Math.max(1, Math.floor(100 / cpu));
}

function stepEnemies() {
  state.entities.forEach((e) => {
    if (e.nextAct === 0) e.nextAct = state.tick + enemySpeed(e.cpu);
  });

  let acted = true;
  while (acted) {
    acted = false;
    for (const enemy of state.entities) {
      if (enemy.nextAct <= state.tick) {
        actEnemy(enemy);
        enemy.nextAct = state.tick + enemySpeed(enemy.cpu);
        acted = true;
      }
    }
  }
}

function actEnemy(enemy) {
  const dx = state.player.pos.x - enemy.pos.x;
  const dy = state.player.pos.y - enemy.pos.y;
  if (Math.abs(dx) + Math.abs(dy) === 1) {
    const dmg = Math.max(3, Math.round(enemy.cpu / 20));
    state.player.mem = Math.max(0, state.player.mem - dmg);
    log(`${enemy.command} hits for ${dmg} mem`);
    if (state.player.mem === 0) {
      log("signal SIGKILL delivered. process terminated.");
    }
    return;
  }

  const options = [
    { x: enemy.pos.x + Math.sign(dx), y: enemy.pos.y },
    { x: enemy.pos.x, y: enemy.pos.y + Math.sign(dy) },
    { x: enemy.pos.x + (Math.random() > 0.5 ? 1 : -1), y: enemy.pos.y },
    { x: enemy.pos.x, y: enemy.pos.y + (Math.random() > 0.5 ? 1 : -1) },
  ];

  for (const opt of options) {
    if (canMove(opt.x, opt.y) && !isOccupied(opt.x, opt.y)) {
      enemy.pos = { x: opt.x, y: opt.y };
      return;
    }
  }
}

function isOccupied(x, y) {
  if (state.player.pos.x === x && state.player.pos.y === y) return true;
  return state.entities.some((e) => e.pos.x === x && e.pos.y === y);
}

function advanceTicks(cost) {
  for (let i = 0; i < cost; i += 1) {
    state.tick += 1;
    state.uptime = Math.max(0, state.uptime - 1);
    state.entropy = Math.min(999, state.entropy + 1);
    stepEnemies();
  }
}

function handleInput(event) {
  const key = event.key;
  if (state.player.mem === 0) return;

  let cost = 0;
  if (key === "ArrowUp" || key === "k") cost = movePlayer(0, -1);
  if (key === "ArrowDown" || key === "j") cost = movePlayer(0, 1);
  if (key === "ArrowLeft" || key === "h") cost = movePlayer(-1, 0);
  if (key === "ArrowRight" || key === "l") cost = movePlayer(1, 0);
  if (key === ".") cost = waitTick();

  if (cost > 0) {
    advanceTicks(cost);
    render();
  }
}

window.addEventListener("keydown", handleInput);
render();
