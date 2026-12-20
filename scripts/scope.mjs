import { createScope } from "../packages/agent/scope.mjs";
import { connectAgent } from "../packages/agent/client.mjs";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { resolve } from "node:path";
const id = randomUUID(),
  target = {
    id,
    exact: "projection",
    headings: ["Optics"],
    prefix: "Test word: cyan. ",
    suffix: "; f = 800",
  };
const scope = await createScope([target]);
const client = new Client({ name: "acceptance", version: "1" });
try {
  const url = new URL(scope.server.url);
  assert.equal((await fetch(url)).status, 403);
  const headers = { authorization: scope.server.headers[0].value };
  await client.connect(
    new StreamableHTTPClientTransport(url, { requestInit: { headers } }),
  );
  const call = (name, args) => client.callTool({ name, arguments: args });
  const data = (r) => JSON.parse(r.content[0].text);
  const { turnId } = data(await call("context_get", {}));
  assert.equal(
    (await call("document_read", { turnId: randomUUID(), id })).isError,
    true,
  );
  assert.equal(
    (await call("note_save", { turnId, id: randomUUID(), body: "denied" }))
      .isError,
    true,
  );
  assert.equal(scope.proposals.length, 0);
  assert.equal(
    data(await call("document_read", { turnId, id })).data.suffix,
    target.suffix,
  );
  assert.deepEqual(
    data(await call("document_outline", { turnId, id })).data,
    target.headings,
  );
  assert.deepEqual(
    data(await call("document_search", { turnId, id, query: "800" })).data,
    [target.prefix.length + target.exact.length + 6],
  );
  await call("note_save", { turnId, id, body: "draft" });
  await call("reader_reveal", { turnId, id });
  assert.equal(scope.proposals.length, 2);
  console.log("MCP scope PASS");
  if (process.argv.includes("--live")) {
    scope.calls.length = 0;
    const agent = await connectAgent(resolve(".local/mcp-probe"), undefined, [
      scope.server,
    ]);
    try {
      const answer = await agent.prompt(
        "Use only the supplied Intarsia MCP context_get then document_read. What is the test word in the prefix of the excerpt? Reply with just that one word. Do not use other tools.",
      );
      console.log(answer.slice(0, 140));
      assert.ok(scope.calls.some((c) => c.name === "document_read"));
      assert.match(answer, /cyan/i);
      console.log("ACP to MCP PASS");
    } finally {
      agent.close();
    }
  }
} finally {
  await client.close();
  scope.close();
}
