import { spawn } from "child_process";
import { readFileSync } from "fs";
import { createRequire } from "module";
import { dirname, join, resolve as resolvePath } from "path";
/**
 * The app's own vite, run with the current node. `npx` on Windows with
 * Node 24+ resolved the `vite` bin shim against the wrong folder.
 */
function viteBin(appRoot) {
  let require = createRequire(join(appRoot, "package.json"));
  let pkgPath = require.resolve("vite/package.json");
  let pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
  let bin = typeof pkg.bin === "string" ? pkg.bin : pkg.bin.vite;
  return resolvePath(dirname(pkgPath), bin);
}
export function buildOnce(outputPath, emberEnv) {
  return new Promise((resolve, reject) => {
    const appRoot = process.cwd();
    const child = spawn(
      process.execPath,
      [
        viteBin(appRoot),
        "build",
        "--outDir",
        outputPath,
        "--mode",
        emberEnv === "production" ? "production" : "development",
      ],
      {
        cwd: appRoot,
        stdio: "inherit",
        env: { ...process.env },
      }
    );
    child.on("error", reject);
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error("vite build failed"))));
  });
}
