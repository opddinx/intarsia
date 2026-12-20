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
  const keys = params.structuredContent?.keys;
  if (
    Array.isArray(values) &&
    Array.isArray(keys) && keys.length === values.length &&
    keys.every(key => typeof key === "string" && key.length <= 128) &&
    values.length <= 64 &&
    values.every((x) => typeof x === "boolean" || Number.isFinite(x))
  ) {
    window.figureState = values;
    window.figureKeys = keys;
  }
  return {};
};
const peer = frame.contentWindow;
bridge.connect(new PostMessageTransport(peer, peer)).then(() => {
  frame.srcdoc = window.figureHtml;
});
addEventListener("pagehide", () => bridge.close(), { once: true });
