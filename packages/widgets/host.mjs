import {
  AppBridge,
  PostMessageTransport,
} from "@modelcontextprotocol/ext-apps/app-bridge";
const frame = document.querySelector("iframe");
const bridge = new AppBridge(null, { name: "Intarsia", version: "0.1.0" }, {});
bridge.oninitialized = () =>
  bridge.sendToolInput({ arguments: window.figureInput });
bridge.onupdatemodelcontext = async (params) => {
  const values = params.structuredContent?.values;
  if (
    Array.isArray(values) &&
    values.length <= 64 &&
    values.every((x) => typeof x === "boolean" || Number.isFinite(x))
  )
    window.figureState = values;
  return {};
};
const peer = frame.contentWindow;
bridge.connect(new PostMessageTransport(peer, peer)).then(() => {
  frame.srcdoc = window.figureHtml;
});
addEventListener("pagehide", () => bridge.close(), { once: true });
