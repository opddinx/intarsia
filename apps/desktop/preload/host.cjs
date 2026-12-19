const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("host", {
  backup: () => ipcRenderer.invoke("backup"),
  headings: (url, index) => ipcRenderer.invoke("headings", url, index),
  capture: (url) => ipcRenderer.invoke("capture", url),
  reveal: (a) => ipcRenderer.invoke("reveal", a),
  controls: () => ipcRenderer.invoke("controls"),
  preview: (s, i, c) => ipcRenderer.invoke("preview", s, i, c || []),
  destroy: () => ipcRenderer.send("destroy"),
  ask: (text, images) => ipcRenderer.invoke("ask", text, images),
  stop: () => ipcRenderer.send("stop"),
  read: (id) => ipcRenderer.invoke("read", id),
  write: (id, v) => ipcRenderer.invoke("write", id, JSON.stringify(v)),
  location: (fn) => ipcRenderer.on("location", (_, url) => fn(url)),
  openPdf: () => ipcRenderer.invoke("pdf:open"),
  openWeb: (url) => ipcRenderer.invoke("web:open", url),
  bounds: (b) => ipcRenderer.send("web:bounds", b),
  navigate: (action) => ipcRenderer.invoke("web:navigate", action),
  onSelection: (callback) => {
    const handler = (_e, s) => callback(s);
    ipcRenderer.on("selection", handler);
    return () => ipcRenderer.removeListener("selection", handler);
  },
});
