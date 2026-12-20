import "electron";
import { cp, mkdir, mkdtemp, readFile, access } from "node:fs/promises";
import { join, resolve, dirname } from "node:path";
import { spawnSync } from "node:child_process";
await mkdir(".local", { recursive: true });
const out = await mkdtemp(resolve(".local/Intarsia-"));
await cp("node_modules/electron/dist", out, {
  recursive: true,
  verbatimSymlinks: true,
});
const mac = process.platform === "darwin";
const dest = join(
  out,
  mac ? "Electron.app/Contents/Resources/app" : "resources/app",
);
for (const file of [
  "apps/desktop/main",
  "apps/desktop/preload",
  "dist",
  "package.json",
  "packages/agent/client.mjs",
  "packages/agent/temporary.mjs",
  "packages/agent/scope.mjs",
  "packages/widgets/revisions.mjs",
  "packages/reader-web/quote.mjs",
  "THIRD_PARTY_NOTICES.md",
]) {
  await cp(file, join(dest, file), { recursive: true });
}
const seen = new Set();
async function include(name, base = "", optional = false) {
  let p;
  for (;;) {
    p = join(base, "node_modules", name);
    try {
      await access(join(p, "package.json"));
      break;
    } catch {
      if (!base || base === ".") {
        if (optional) return;
        throw Error(name);
      }
      base = dirname(base);
    }
  }
  if (seen.has(p)) return;
  seen.add(p);
  await cp(p, join(dest, p), { recursive: true });
  const pkg = JSON.parse(await readFile(join(p, "package.json")));
  for (const key of Object.keys(pkg.dependencies || {})) await include(key, p);
  for (const key of Object.keys(pkg.optionalDependencies || {}))
    await include(key, p, true);
}
for (const name of [
  "@agentclientprotocol/codex-acp",
  "@agentclientprotocol/sdk",
  "esbuild",
  "zod",
  "@modelcontextprotocol/sdk",
])
  await include(name);
const exe = join(
  out,
  mac ? "Electron.app/Contents/MacOS/Electron" : "electron.exe",
);
console.log(exe);
if (process.argv.includes("--test"))
  process.exitCode =
    spawnSync(process.execPath, ["scripts/smoke.mjs", "--outline"], {
      stdio: "inherit",
      timeout: 120000,
      killSignal: "SIGKILL",
      env: { ...process.env, INTARSIA_EXE: exe },
    }).status ?? 1;
