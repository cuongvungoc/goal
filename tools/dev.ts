import { spawn } from "node:child_process";
const api = spawn(
  process.execPath,
  ["--watch", "--import", "tsx", "server/main.ts"],
  {
    stdio: "inherit",
  },
);
const vite = spawn(
  process.execPath,
  ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1"],
  { stdio: "inherit" },
);
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  api.kill("SIGTERM");
  vite.kill("SIGTERM");
  setTimeout(() => process.exit(code), 500).unref();
}
api.on("exit", (code) => stop(code ?? 1));
vite.on("exit", (code) => stop(code ?? 1));
process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());
