import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { z } from "zod";

// Each turn has a separate listener and a bounded snapshot. No filesystem or database handle.
export async function createScope(snapshot) {
  const refs = z
    .array(
      z.object({
        id: z.string().uuid(),
        exact: z.string().max(16000),
        prefix: z.string().max(64),
        suffix: z.string().max(64),
        headings: z.array(z.string().max(256)).max(6),
      }),
    )
    .min(1)
    .max(16)
    .parse(snapshot);
  const token = randomUUID(),
    turnId = randomUUID(),
    calls = [],
    proposals = [];
  const info = refs.map(({ id, headings }) => ({ id, headings }));
  const gateway = createServer(async (req, res) => {
    if (
      req.headers.host !== "127.0.0.1:" + gateway.address()?.port ||
      req.url !== "/mcp" ||
      req.headers.origin ||
      req.headers.authorization !== "Bearer " + token
    )
      return res.writeHead(403).end();
    if (req.method !== "POST") return res.writeHead(405).end();
    const server = new McpServer({ name: "intarsia", version: "1.0.0" });
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    const result = (data, isError = false) => ({
      isError,
      content: [{ type: "text", text: JSON.stringify(data) }],
    });
    server.registerTool(
      "context_get",
      {
        description: "Get the active turnId and allowed excerpt IDs",
        inputSchema: {},
      },
      () => result({ turnId, anchors: info }),
    );
    function register(name, description, args, handler) {
      server.registerTool(
        name,
        {
          description,
          inputSchema: { turnId: z.string(), id: z.string(), ...args },
        },
        (input) => {
          const ref = refs.find((r) => r.id === input.id);
          if (input.turnId !== turnId || !ref)
            return result("権限外のセッションまたは引用", true);
          if (calls.length >= 32) return result("取得上限", true);
          const requestId = randomUUID();
          calls.push({ name, id: ref.id, requestId });
          return result({
            requestId,
            anchorId: ref.id,
            data: handler(ref, input),
          });
        },
      );
    }
    register(
      "document_read",
      "Read the selected quote and its allowed surrounding text",
      {},
      ({ prefix, exact, suffix }) => ({ prefix, exact, suffix }),
    );
    register(
      "document_outline",
      "Heading path of one approved excerpt",
      {},
      (r) => r.headings,
    );
    register(
      "document_search",
      "Find a phrase in the approved excerpt",
      { query: z.string().min(1).max(160) },
      (r, { query }) => {
        const text = r.prefix + r.exact + r.suffix,
          positions = [];
        for (
          let i = text.indexOf(query);
          i >= 0 && positions.length < 25;
          i = text.indexOf(query, i + query.length)
        )
          positions.push(i);
        return positions;
      },
    );
    for (const name of ["reader_reveal", "note_save"])
      register(
        name,
        "Propose an action. Only a user click can apply it.",
        name === "note_save" ? { body: z.string().min(1).max(4000) } : {},
        (ref, { body }) => {
          proposals.push({ id: ref.id, name, body });
          return "承認待ち。未実行";
        },
      );
    res.on("close", () => {
      void transport.close();
      void server.close();
    });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res);
    } catch {
      if (!res.headersSent) res.writeHead(400);
      res.end();
    }
  }).listen(0, "127.0.0.1");
  await once(gateway, "listening");
  return {
    calls,
    proposals,
    server: {
      type: "http",
      name: "intarsia_" + turnId.slice(0, 8),
      url: "http://127.0.0.1:" + gateway.address().port + "/mcp",
      headers: [{ name: "Authorization", value: "Bearer " + token }],
    },
    close() {
      gateway.close();
      gateway.closeAllConnections();
    },
  };
}
