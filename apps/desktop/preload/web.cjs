const { ipcRenderer } = require("electron");
addEventListener("mouseup", () => {
  const selection = getSelection();
  if (!selection?.rangeCount || selection.isCollapsed) return;
  const range = selection.getRangeAt(0);
  const exact = range.toString();
  if (exact.length > 16000) return;
  const before = range.cloneRange();
  before.selectNodeContents(document.body);
  before.setEnd(range.startContainer, range.startOffset);
  const after = range.cloneRange();
  after.selectNodeContents(document.body);
  after.setStart(range.endContainer, range.endOffset);
  const headings = [];
  for (const h of document.querySelectorAll("h1,h2,h3,h4,h5,h6")) {
    if (
      !(
        h.compareDocumentPosition(range.startContainer) &
        Node.DOCUMENT_POSITION_FOLLOWING
      )
    )
      continue;
    headings.length = Number(h.tagName[1]) - 1;
    headings.push(h.textContent.trim());
  }
  const links = Array.from(document.links)
    .filter(
      (a) =>
        range.intersectsNode(a) &&
        /^https?:$/.test(a.protocol) &&
        !a.username &&
        !a.password,
    )
    .slice(0, 12)
    .map((a) => ({ title: a.textContent.slice(0, 160), url: a.href }));
  ipcRenderer.send("web:selection", {
    links,
    body: document.body.textContent,
    exact,
    prefix: before.toString().slice(-64),
    suffix: after.toString().slice(0, 64),
    start: before.toString().length,
    end: before.toString().length + exact.length,
    headingPath: headings.filter(Boolean),
    capturedAt: Date.now(),
  });
});
addEventListener(
  "click",
  (event) => {
    if (!event.isTrusted || event.defaultPrevented) return;
    const a = event.target.closest?.("a[href]");
    if (!a || !/^https?:$/.test(a.protocol)) return;
    const pdf = /\.pdf$/i.test(a.pathname);
    if (!pdf && a.target !== "_blank" && !event.ctrlKey && !event.metaKey)
      return;
    event.preventDefault();
    ipcRenderer.send("web:link", a.href, pdf);
  },
  true,
);
