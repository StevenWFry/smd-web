import { useEffect, useMemo, useRef, useState } from "react";
import { buildFloor, renderProcessList } from "./game";
import { initialState } from "./engine/initialState";
import { applyCost, executeCommand, reduceInput } from "./engine/state";
import { InputHandler } from "./ui/InputHandler";
import { renderMap, renderStats } from "./ui/render";
import type { GameState, InputAction } from "./types";

const WIDTH = 34;
const HEIGHT = 18;

export default function App() {
  const [state, setState] = useState<GameState>(initialState);
  const [commandMode, setCommandMode] = useState(false);
  const [commandText, setCommandText] = useState("");
  const inputRef = useRef<HTMLDivElement>(null);

  const tiles = useMemo(() => buildFloor(WIDTH, HEIGHT), []);
  const map = useMemo(() => renderMap(state, tiles), [state, tiles]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  function applyInput(action: InputAction) {
    setState((current) => reduceInput(current, tiles, action));
  }

  function runCommand(command: string) {
    setState((current) => {
      const result = executeCommand(current, tiles, command);
      return applyCost(result.state, tiles, result.cost);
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
        onExecuteCommand={runCommand}
      />
    </div>
  );
}
