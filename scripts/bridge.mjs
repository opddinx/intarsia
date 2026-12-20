import { build } from "esbuild";
await build({
  entryPoints: ["packages/widgets/client.mjs", "packages/widgets/host.mjs"],
  outdir: "dist/bridge",
  bundle: true,
  format: "iife",
  minify: true,
  platform: "browser",
  target: "es2022",
});
