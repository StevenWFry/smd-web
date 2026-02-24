export type ProcessState = "R" | "S" | "D" | "Z" | "T";

export interface Position {
  x: number;
  y: number;
}

export interface Process {
  pid: number;
  cpu: number;
  mem: number;
  nice: number;
  euid: number;
  fd: number;
  fdMax: number;
  pos: Position;
  cooldowns: {
    sigkill: number;
  };
}

export interface Entity {
  pid: number;
  user: string;
  cpu: number;
  mem: number;
  state: ProcessState;
  command: string;
  pos: Position;
  hp: number;
  nextAct: number;
  stoppedUntil?: number;
  sleepUntil?: number;
}

export interface GameState {
  tick: number;
  uptime: number;
  entropy: number;
  targetPid: number | null;
  player: Process;
  entities: Entity[];
  log: string[];
}

export type InputAction =
  | { type: "move"; dx: number; dy: number }
  | { type: "wait" }
  | { type: "signal"; signal: "SIGINT" | "SIGKILL" | "SIGSTOP" | "SIGTERM" | "SIGHUP" }
  | { type: "target-next" };

export type Signal = Extract<InputAction, { type: "signal" }>["signal"];
