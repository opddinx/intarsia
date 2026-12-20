import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { Readable, Writable } from "node:stream";
import { client, ndJsonStream } from "@agentclientprotocol/sdk";
import { mkdir } from "node:fs/promises";
export async function connectAgent(cwd, onText = () => {}) {
  await mkdir(cwd, { recursive: true });
  const child = spawn(
    process.execPath,
    [createRequire(import.meta.url).resolve("@agentclientprotocol/codex-acp")],
    {
      env: {
        ...process.env,
        ELECTRON_RUN_AS_NODE: "1",
        CODEX_CONFIG: JSON.stringify({
          sandbox_mode: "read-only",
          approval_policy: "never",
          features: { shell_tool: false },
          web_search: "disabled",
        }),
        INITIAL_AGENT_MODE: "read-only",
        NO_BROWSER: "1",
      },
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
    },
  );
  child.stderr.resume();
  let output = "";
  const api = client({ name: "intarsia", version: "0.1.0" })
    .onRequest("session/request_permission", () => ({
      outcome: { outcome: "cancelled" },
    }))
    .onNotification("session/update", ({ params }) => {
      const u = params.update;
      if (
        u.sessionUpdate === "agent_message_chunk" &&
        u.content.type === "text"
      ) {
        output += u.content.text;
        onText(u.content.text);
      }
    });
  const connection = api.connect(
    ndJsonStream(Writable.toWeb(child.stdin), Readable.toWeb(child.stdout)),
  );
  const timeout = setTimeout(() => {
    connection.close();
    child.kill();
  }, 180000);
  try {
    const capabilities = await connection.agent.request("initialize", {
      protocolVersion: 1,
      clientCapabilities: {},
      clientInfo: { name: "Intarsia", version: "0.1.0" },
    });
    const session = await connection.agent.request("session/new", {
      cwd,
      mcpServers: [],
    });
    return {
      capabilities,
      async prompt(text, images = [], onSend=()=>{}) {
        output = "";
        const payload={
          sessionId: session.sessionId,
          prompt: [
            { type: "text", text },
            ...images.map((data) => ({
              type: "image",
              mimeType: "image/png",
              data,
            })),
          ],
        };
        onSend(payload.prompt);
        await connection.agent.request("session/prompt",payload);
        if (!output.trim()) throw Error("応答なし");
        return output;
      },
      cancel: () =>
        connection.agent.notify("session/cancel", {
          sessionId: session.sessionId,
        }),
      close() {
        clearTimeout(timeout);
        connection.close();
        child.kill();
      },
    };
  } catch (e) {
    clearTimeout(timeout);
    connection.close();
    child.kill();
    throw e;
  }
}
