import type { RefObject } from "react";
import type { InputAction } from "../types";

interface InputHandlerProps {
  onAction: (action: InputAction) => void;
  inputRef: RefObject<HTMLDivElement>;
  commandMode: boolean;
  commandText: string;
  onCommandText: (value: string) => void;
  onCommandMode: (value: boolean) => void;
  onExecuteCommand: (command: string) => void;
}

export function InputHandler({
  onAction,
  inputRef,
  commandMode,
  commandText,
  onCommandText,
  onCommandMode,
  onExecuteCommand,
}: InputHandlerProps) {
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
