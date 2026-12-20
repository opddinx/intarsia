import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { connectAgent } from "../packages/agent/client.mjs";
import { mkdir, mkdtemp } from "node:fs/promises";
import { resolve } from "node:path";
test(
  "ACP client accepts scoped tools once, declines unrelated and stale calls, cancels",
  { timeout: 10000 },
  async () => {
    await mkdir(".local", { recursive: true });
    const dir = await mkdtemp(resolve(".local/agent-"));
    const client = await connectAgent(
      dir,
      () => {},
      [{ type: "http", name: "reader", url: "http://localhost/" }],
      (exe) => spawn(exe, ["tests/fake-agent.mjs"], { windowsHide: true }),
    );
    try {
      const result = await client.prompt("inspect", ["YQ=="]);
      assert.equal(result, "cancelled selected cancelled");
      const pending = client.prompt("stop");
      await client.cancel();
      assert.equal(await pending, "stopped");
    } finally {
      client.close();
    }
  },
);
