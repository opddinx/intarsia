import { _electron as electron } from "@playwright/test";
import { readFile, mkdtemp } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer } from "node:http";
import assert from "node:assert/strict";
const article = await readFile("tests/fixtures/article.html");
const server = createServer((q, r) => {
  r.setHeader("Content-Type", "text/html");
  r.end(article);
}).listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const app = await electron.launch({
  args: [".", "--user-data-dir=" + (await mkdtemp(resolve(".local/dock-")))],
});
try {
  const page = await app.firstWindow();
  page.setDefaultTimeout(5000);
  await page.getByText("PDFを開く").waitFor();
  await page.evaluate(
    (await readFile(
      "node_modules/dockview-core/dist/dockview-core.min.js",
      "utf8",
    )) + "\n;void 0",
  );
  await page.evaluate(async (url) => {
    const root = document.createElement("div");
    root.className = "dockview-theme-light";
    root.style = "position:fixed;inset:0";
    document.body.replaceChildren(root);
    const modal = document.createElement("dialog");
    modal.innerHTML = "<input aria-label='検索'>";
    document.body.append(modal);
    const reader = document.createElement("div");
    reader.style = "width:100%;height:100%";
    const dock = window["dockview-core"].createDockview(root, {
      createComponent({ name }) {
        return {
          element: name === "web" ? reader : document.createElement("textarea"),
          init() {},
        };
      },
    });
    const web = dock.addPanel({
      id: "web",
      component: "web",
      title: "Projection",
    });
    const notes = dock.addPanel({
      id: "notes",
      component: "notes",
      title: "メモ",
      position: { direction: "right", referencePanel: web },
    });
    const other = dock.addPanel({
      id: "other",
      component: "other",
      title: "別タブ",
      position: { direction: "within", referencePanel: web },
    });
    window.hits = [];
    window.host.onSelection((s) => hits.push(s));
    await window.host.openWeb(url, "web");
    const sync = () => {
      const { x, y, width, height } = reader.getBoundingClientRect();
      window.host.bounds(
        !modal.open && width && height && web.api.isVisible
          ? { id: "web", x, y, width, height }
          : null,
      );
    };
    new ResizeObserver(sync).observe(reader);
    window.step = (key) => {
      if (key === "modal") modal.showModal();
      else if (key === "other") {
        modal.close();
        other.api.setActive();
      } else web.api.setActive();
      requestAnimationFrame(sync);
    };
    step("web");
  }, "http://127.0.0.1:" + server.address().port);
  for (const key of ["web", "resize", "modal", "other", "web", "spa"]) {
    if (key === "resize")
      await (
        await app.browserWindow(page)
      ).evaluate((w) => w.setContentSize(1024, 740));
    await page.evaluate((k) => step(k), key);
    await page.waitForTimeout(320);
    const hidden = ["modal", "other"].includes(key);
    const state = await app.evaluate(async ({ BrowserWindow }, key) => {
      const v = BrowserWindow.getAllWindows()[0].contentView.children.at(-1),
        w = v.webContents;
      if (v.getVisible()) {
        w.focus();
        if (key === "spa")
          await w.executeJavaScript("history.pushState({},'', '/spa')");
        await w.executeJavaScript(
          "getSelection().setBaseAndExtent(document.querySelector('p').firstChild,2,document.querySelector('p').firstChild,3);dispatchEvent(new MouseEvent('mouseup'))",
        );
      }
      return [v.getVisible(), w.isFocused(), v.getBounds().width];
    }, key);
    console.log(key, state);
    assert.deepEqual(state.slice(0, 2), [!hidden, !hidden]);
    if (hidden) {
      if (key === "modal")
        assert.ok(
          await page
            .locator("dialog input")
            .evaluate((el) => document.activeElement === el),
        );
      continue;
    }
    await page.waitForFunction(() => hits.length);
    const hit = await page.evaluate(() => hits.shift());
    assert.equal(hit.exact, "J");
    if (key === "spa") assert.ok(hit.url.endsWith("/spa"));
  }
  console.log("Dockview PASS");
} finally {
  await app.close();
  server.close();
}
