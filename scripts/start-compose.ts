import { spawn } from "node:child_process";

function run(command: string, args: string[]) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, { stdio: "inherit" });
    child.on("error", reject);
    child.on("exit", (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} ${args.join(" ")} exited with ${signal ?? code}`));
    });
  });
}

await run("npm", ["run", "db:prepare:ci"]);
await run("npm", ["run", "db:migrate"]);
const port = process.env.PORT;
if (!port) throw new Error("MISSING_PORT");
await run("npm", ["run", "start", "--", "--hostname", "0.0.0.0", "--port", port]);
