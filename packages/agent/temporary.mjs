// codex-acp 2.16.1 exposes session config but not the thread/start ephemeral
// flag. Scope this compatibility hook to our adapter process and pinned entry.
import { createRequire, registerHooks } from "node:module";
import { pathToFileURL } from "node:url";
const entry = pathToFileURL(
  createRequire(import.meta.url).resolve("@agentclientprotocol/codex-acp"),
).href;
const hook = registerHooks({
  load(url, context, next) {
    const mod = next(url, context);
    if (url !== entry) return mod;
    const source = Buffer.from(mod.source).toString();
    const call = 'this.sendRequest({ method: "thread/start", params })';
    if (source.split(call).length !== 2)
      throw Error("Unsupported ACP adapter. Check ephemeral thread support.");
    return {
      ...mod,
      source: source.replace(
        call,
        'this.sendRequest({ method: "thread/start", params: { ...params, ephemeral: true } })',
      ),
    };
  },
});
await import(entry);
hook.deregister();
