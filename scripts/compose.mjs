import "./setup.mjs";
import { spawn } from "node:child_process";
const child = spawn("docker", ["compose", ...process.argv.slice(2)], {
  stdio: "inherit",
  env: process.env,
});
child.on("error", (e) => {
  console.error(e.message);
  process.exitCode = 1;
});
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
