import type { GameState } from "../types";

export const initialState: GameState = {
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
