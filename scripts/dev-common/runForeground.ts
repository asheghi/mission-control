import { spawn } from "node:child_process";
import { BUN } from "./BUN";

export function runForeground(args: readonly string[]): Promise<void> {
  const child = spawn(BUN, args, { stdio: "inherit" });
  return new Promise((resolve) => {
    child.on("close", (value) => {
      process.exitCode = value ?? 0;
      resolve();
    });
  });
}
