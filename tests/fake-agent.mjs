import { createInterface } from "node:readline";
const send = (message) =>
  console.log(JSON.stringify({ jsonrpc: "2.0", ...message }));
const sessionId = "test";
const update = (update) =>
  send({ method: "session/update", params: { sessionId, update } });
let prompt;
const outcomes = [];
function reply(text) {
  update({
    sessionUpdate: "agent_message_chunk",
    content: { type: "text", text },
  });
  send({ id: prompt, result: { stopReason: "end_turn" } });
}
for await (const line of createInterface({ input: process.stdin })) {
  const { id, method, params, result } = JSON.parse(line);
  if (method === "initialize")
    send({
      id,
      result: {
        protocolVersion: 1,
        agentCapabilities: { promptCapabilities: { image: true } },
      },
    });
  if (method === "session/new") send({ id, result: { sessionId } });
  if (method === "session/prompt") {
    prompt = id;
    if (params.prompt[0].text === "stop") continue;
    if (params.prompt[1]?.data !== "YQ==") throw Error("image");
    const toolCall = {
      toolCallId: "one",
      title: "read",
      status: "pending",
      _meta: { is_mcp_tool_call: true },
      rawInput: { server: "reader", tool: "document_read" },
    };
    update({ ...toolCall, sessionUpdate: "tool_call" });
    for (const [i, s] of ["foreign", sessionId, sessionId].entries())
      send({
        id: 101 + i,
        method: "session/request_permission",
        params: {
          sessionId: s,
          toolCall,
          options: [{ optionId: "once", kind: "allow_once", name: "once" }],
        },
      });
  }
  if (!method && result) {
    outcomes.push(result.outcome.outcome);
    if (outcomes.length === 3) reply(outcomes.join(" "));
  }
  if (method === "session/cancel") reply("stopped");
}
