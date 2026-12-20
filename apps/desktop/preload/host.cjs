const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("host", {
  command(fn) {
    const listener = (_, name) => fn(name);
    ipcRenderer.on("command", listener);
    return () => ipcRenderer.removeListener("command", listener);
  },
  purge: () => ipcRenderer.invoke("purge"),
  subscriptions: () =>
    ["location", "selection", "link", "command", "agent-event"].map((name) =>
      ipcRenderer.listenerCount(name),
    ),
  backup: () => ipcRenderer.invoke("backup"),
  headings: (url, index) => ipcRenderer.invoke("headings", url, index),
  capture: (url) => ipcRenderer.invoke("capture", url),
  reveal: (a) => ipcRenderer.invoke("reveal", a),
  controls: (s, i, image) => ipcRenderer.invoke("controls", s, i, image),
  preview: (s, i, c, image) =>
    ipcRenderer.invoke("preview", s, i, c || [], image),
  destroy: () => ipcRenderer.send("destroy"),
  ask: (text, images, receipt = false, scope) =>
    ipcRenderer.invoke("ask", text, images, receipt, scope),
  events(fn) {
    const receive = (_, label) => fn(label);
    ipcRenderer.on("agent-event", receive);
    return () => ipcRenderer.removeListener("agent-event", receive);
  },
  stop: () => ipcRenderer.send("stop"),
  read: (id) => ipcRenderer.invoke("read", id),
  write: (id, v) => ipcRenderer.invoke("write", id, JSON.stringify(v)),
  location: (fn) => ipcRenderer.on("location", (_, url, id) => fn(url, id)),
  importPdf: (name, bytes) => ipcRenderer.invoke("pdf:import", name, bytes),
  link: (fn) => ipcRenderer.on("link", (_, url, pdf) => fn(url, pdf)),
  fetchPdf: (url) => ipcRenderer.invoke("pdf:fetch", url),
  openPdf: () => ipcRenderer.invoke("pdf:open"),
  closeWeb: (id) => ipcRenderer.send("web:close", id),
  openWeb: (url, id) => ipcRenderer.invoke("web:open", url, id),
  bounds: (b) => ipcRenderer.send("web:bounds", b),
  navigate: (action) => ipcRenderer.invoke("web:navigate", action),
  onSelection: (callback) => {
    const handler = (_e, s) => callback(s);
    ipcRenderer.on("selection", handler);
    return () => ipcRenderer.removeListener("selection", handler);
  },
});
