import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.resolve(here, "../../chess-bet/web");
const npm = process.platform === "win32" ? "npm.cmd" : "npm";

function run(args, extraEnv = {}) {
  const result = spawnSync(npm, args, {
    cwd: webDir,
    stdio: "inherit",
    env: { ...process.env, ...extraEnv }
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run(["ci"]);
run(["run", "typecheck"]);
run(["run", "build"], { GITHUB_PAGES: "1" });
