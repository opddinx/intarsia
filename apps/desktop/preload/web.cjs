const { ipcRenderer } = require("electron");
addEventListener("mouseup", () => {
  const selection = getSelection();
  if (!selection?.rangeCount || selection.isCollapsed) {
    ipcRenderer.send("web:layout", "dismiss");
    return;
  }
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
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !e.isComposing)
    ipcRenderer.send("web:layout", "dismiss");
});
let queued = false;
let anchor, width = innerWidth;
function readingPosition() {
  if (width !== innerWidth && anchor?.range.startContainer.isConnected) {
    const rect = anchor.range.getClientRects()[0];
    if (rect && scrollY > 0 && Math.abs(rect.top - anchor.top) > 1)
      window.scrollBy({ top: rect.top - anchor.top, behavior: "instant" });
  }
  width = innerWidth;
  anchor = null;
  if (!scrollY) return;
  const range = document.caretRangeFromPoint(width / 2, 24);
  const rect = range?.getClientRects()[0];
  if (rect && rect.top > -32 && rect.top < 80)
    anchor = { range, top: rect.top };
}
function moved() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    readingPosition();
    let chapter = 1;
    const headings = document.querySelectorAll("h1,h2,h3,h4,h5,h6");
    for (let i = 0; i < Math.min(headings.length, 200); i++) {
      const box = headings[i].getBoundingClientRect();
      if (box.height && box.top <= 48) chapter = i + 1;
    }
    ipcRenderer.send("web:layout", "refresh", chapter);
  });
}
addEventListener("scroll", moved, true);
addEventListener("resize", moved);
addEventListener("DOMContentLoaded", () => {
  if (document.body) new ResizeObserver(moved).observe(document.body);
  if (document.body)
    new MutationObserver(moved).observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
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
