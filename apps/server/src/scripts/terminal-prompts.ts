import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";

export interface TerminalPrompts {
  ask: (question: string) => Promise<string>;
  askHidden: (question: string) => Promise<string>;
  log: (line: string) => void;
}

export function createTerminalPrompts(): TerminalPrompts & {
  close: () => void;
} {
  let isMuted = false;
  // readline echoes each keystroke through its output stream, so dropping writes is what hides the password.
  const output = new Writable({
    write(chunk, _encoding, callback) {
      if (!isMuted) process.stdout.write(chunk);
      callback();
    },
  });
  const terminal = createInterface({
    input: process.stdin,
    output,
    terminal: true,
    historySize: 0,
  });
  let isFinished = false;
  // Ctrl+C and Ctrl+D both close the interface, which would leave the pending question unanswered for ever.
  terminal.on("close", () => {
    if (isFinished) return;
    process.stdout.write("\nCancelled.\n");
    process.exit(130);
  });

  return {
    ask: (question) => terminal.question(question),
    askHidden: async (question) => {
      process.stdout.write(question);
      isMuted = true;
      try {
        return await terminal.question("");
      } finally {
        isMuted = false;
        process.stdout.write("\n");
      }
    },
    log: (line) => console.log(line),
    close: () => {
      isFinished = true;
      terminal.close();
    },
  };
}
