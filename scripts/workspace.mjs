import { _electron as electron } from "@playwright/test";
import { mkdtemp, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const profile = await mkdtemp(resolve(".local/workspace-"));
const html = await readFile("tests/fixtures/article.html");
const server = createServer((req, res) => {
  res.setHeader("Content-Type", "text/html");
  res.end(html);
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const url = "http://127.0.0.1:" + server.address().port + "/";
let app, p;
const click = (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
async function start() {
  app = await electron.launch({ args: [".", "--user-data-dir=" + profile] });
  p = await app.firstWindow();
  p.on("pageerror", (err) => console.log(err.message));
  p.on("console", (msg) => {
    if (msg.text().includes("配置を復元")) console.log(msg.text());
  });
  p.setDefaultTimeout(6500);
}
const views = () =>
  app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0]
      .contentView.children.filter((v) => v.getVisible())
      .map((v) => [
        v.webContents.getURL(),
        v.getBounds(),
        v.webContents.isFocused(),
      ]),
  );
async function visible(n) {
  for (let i = 0; i < 50; i++) {
    const list = await views();
    if (
      list.length === n &&
      list.every(([, r]) => r.width > 50 && r.height > 40)
    )
      return list;
    await p.waitForTimeout(100);
  }
  throw Error(JSON.stringify(await views()));
}
async function select(index) {
  await app.evaluate(async ({ BrowserWindow }, i) => {
    const w = BrowserWindow.getAllWindows()[0].contentView.children.filter(
      (v) => v.getVisible(),
    )[i].webContents;
    await w.executeJavaScript(
      "(()=>{const t=document.querySelector('p').firstChild;const r=document.createRange();r.setStart(t,2);r.setEnd(t,3);getSelection().removeAllRanges();getSelection().addRange(r);dispatchEvent(new MouseEvent('mouseup'))})()",
    );
  }, index);
  await p.locator("blockquote").filter({ hasText: "J" }).first().waitFor();
}
try {
  await start();
  await p.getByLabel("URL", { exact: true }).fill(url);
  await click("開く");
  await visible(1);
  await click("分割");
  const [[, a], [, b]] = await visible(2);
  assert.ok(a.x + a.width <= b.x + 1 || b.x + b.width <= a.x + 1);
  const address = p.getByLabel("パネルのURL");
  await address.fill(url + "second");
  await address.press("Enter");
  await p.waitForFunction(() =>
    document
      .querySelector('[aria-label="パネルのURL"]')
      .title.endsWith("/second"),
  );
  await visible(2);
  await p.waitForTimeout(350);
  assert.deepEqual(
    (await views()).map(([href]) => href),
    [url, url + "second"],
  );
  await select(1);
  await p.getByRole("toolbar",{name:"Web選択操作"}).waitFor();
  await click("新規メモ");
  await p.getByLabel("メモ", { exact: true }).fill("副画面の引用");
  await p.getByText("保存済み").waitFor();
  const note = (await p.evaluate(() => window.host.read("notes")))[0];
  assert.equal(note.refs[0].url, url + "second");
  assert.ok(note.refs[0].tab.startsWith("pane:"));
  await click("ペインを閉じる");
  const code = await readFile("docs/evidence/t07-0.js.txt", "utf8");
  await p.evaluate(
    (js) =>
      window.host.write("widgets", [
        { id: "projection", input: "", versions: [js], index: 0 },
      ]),
    code,
  );
  await click("分割解除");
  await visible(1);
  await p.reload();
  await p.locator("header").getByText("Projection notes").waitFor();
  await click("＋");
  await app.evaluate(({ dialog }, file) => {
    dialog.showOpenDialog = async () => ({
      canceled: false,
      filePaths: [file],
    });
  }, resolve("tests/fixtures/projection.pdf"));
  await click("PDFを開く");
  await p.locator("[data-page] img").first().waitFor();
  await click("分割");
  await p
    .getByLabel("分割する資料")
    .selectOption({ label: "Projection notes" });
  await visible(1);
  await click("自由配置");
  assert.equal(await p.locator("#placement").isVisible(), false);
  await click("配置");
  const add = async (name, dir) => {
    await p.getByLabel("追加するパネル").selectOption({ label: name });
    await p.getByLabel("配置先", { exact: true }).selectOption(dir);
    await click("追加");
  };
  await add("Projection notes", "right");
  await visible(1);
  await add("メモ · 副画面の引用", "below");
  await p.getByLabel("パネルのメモ").fill("配置後のメモ");
  await add("projection.pdf", "within");
  await p.locator(".dv-tab").nth(3).waitFor();
  await p.getByLabel("配置先", { exact: true }).selectOption("above");
  await p.getByRole("button", { name: "移動", exact: true }).press("Enter");
  await p.waitForTimeout(750);
  assert.equal(await p.locator(".dv-groupview:visible").count(), 4);
  await p.getByLabel("配置の基準").selectOption({ index: 1 });
  await add("図 1", "below");
  await click("配置");
  await visible(2);
  const graph = await app.evaluate(
    ({ BrowserWindow }) => BrowserWindow.getAllWindows().length,
  );
  assert.equal(graph, 1);
  const checkFigure = async () => {
    for (let i = 0; i < 60; i++) {
      const sigma = await app.evaluate(async ({ BrowserWindow }) => {
        const frame =
          BrowserWindow.getAllWindows()[0].contentView.children.find((v) =>
            v.webContents.getURL().startsWith("data:"),
          )?.webContents.mainFrame.frames[0];
        return frame?.executeJavaScript(
          'document.querySelector("#sx")?.textContent',
        );
      });
      if (Number(sigma) === 40) return;
      await p.waitForTimeout(100);
    }
    throw Error("docked figure missing");
  };
  await checkFigure();
  const shot = async (name) => {
    if (process.env.CI) return;
    const bytes = await app.evaluate(
      async ({ BrowserWindow, desktopCapturer }) => {
        const win = BrowserWindow.getAllWindows()[0];
        const [width, height] = win.getSize();
        const source = (
          await desktopCapturer.getSources({
            types: ["window"],
            thumbnailSize: { width, height },
          })
        ).find((v) => v.id === win.getMediaSourceId());
        return source?.thumbnail.toPNG().toString("base64");
      },
    );
    if (bytes)
      await (
        await import("node:fs/promises")
      ).writeFile(
        "docs/evidence/" + name + ".png",
        Buffer.from(bytes, "base64"),
      );
  };
  await p.waitForTimeout(500);
  await shot("workspace-full");
  await p.emulateMedia({ colorScheme: "dark" });
  await p.waitForTimeout(450);
  await shot("workspace-dark");
  await p.emulateMedia({ colorScheme: "light" });
  await p.waitForTimeout(250);
  const resize = (w, h) =>
    app.evaluate(
      ({ BrowserWindow }, size) =>
        BrowserWindow.getAllWindows()[0].setContentSize(...size),
      [w, h],
    );
  for (const [w, h] of [
    [1024, 768],
    [1440, 900],
  ]) {
    await resize(w, h);
    await p.waitForTimeout(500);
    const [[, web], [, figure]] = await visible(2);
    for (const r of [web, figure]) {
      assert.ok(
        r.x >= 0 &&
          r.y >= 0 &&
          r.x + r.width <= w + 1 &&
          r.y + r.height <= h + 1,
      );
    }
    assert.ok(
      web.y + web.height <= figure.y + 1 ||
        figure.y + figure.height <= web.y + 1,
    );
    if (w === 1024) await shot("workspace-compact");
  }
  await click("コマンド");
  await visible(0);
  await p.keyboard.press("Escape");
  await visible(2);
  await app.close();
  await start();
  await p.locator(".dv-tab").nth(4).waitFor();
  await visible(2);
  await checkFigure();
  await p.locator(".dv-tab").filter({ hasText: "主画面" }).dblclick();
  await visible(0);
  await click("配置");
  await click("最大化・復帰");
  await visible(2);
  assert.equal(await p.getByLabel("パネルのメモ").inputValue(), "配置後のメモ");
  const tab = p.locator(".dv-tab").filter({ hasText: "projection.pdf" });
  const main = p.locator(".dv-tab").filter({ hasText: "主画面" });
  await tab.dragTo(main);
  await p.waitForTimeout(400);
  assert.equal(await p.locator(".dv-groupview:visible").count(), 4);
  await main.click();
  await click("配置をリセット");
  await visible(0);
  await p.waitForTimeout(300);
  assert.equal(await p.locator(".dv-tab").count(), 1);
  assert.equal(
    await app.evaluate(
      ({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()[0].contentView.children.length,
    ),
    0,
  );
  if (process.argv.includes("--soak")) {
    for (let i = 0; i < 12; i++) await add("メモ · 配置後のメモ", "within");
    let tree;
    for (let i = 0; i < 50; i++) {
      const layout = await p.evaluate(() => window.host.read("layout"));
      tree = layout.workspace?.tree;
      if (tree?.grid.root.data[0].data.views?.length === 13) break;
      await p.waitForTimeout(50);
    }
    assert.equal(Object.keys(tree.panels).length, 13);
    assert.equal(tree.grid.root.data[0].data.views.length, 13);
    await app.close();
    await start();
    await p.getByLabel("パネルのメモ").first().waitFor();
    assert.equal(
      await p.getByLabel("配置の基準").locator("option").count(),
      13,
    );
    await click("配置をリセット");
    await p.locator(".dv-tab").nth(1).waitFor({ state: "detached" });
    console.log("13 tabs persisted and cleared");
    const cdp = await p.context().newCDPSession(p);
    for (let i = 0; i <= 50; i++) {
      if (i) {
        await add("Projection notes", "right");
        await visible(1);
        await click("配置をリセット");
        await visible(0);
      }
      if (i % 10 === 0) {
        await p.waitForTimeout(500);
        await cdp.send("HeapProfiler.collectGarbage");
        const counts = await cdp.send("Memory.getDOMCounters");
        const ipc = await p.evaluate(() => window.host.subscriptions());
        assert.ok(ipc.every((n) => n === 1));
        const memory = await app.evaluate(({ BrowserWindow, app }) => ({
          views: BrowserWindow.getAllWindows()[0].contentView.children.length,
          processes: app.getAppMetrics().length,
          kib: app
            .getAppMetrics()
            .reduce((s, v) => s + v.memory.workingSetSize, 0),
        }));
        assert.equal(memory.views, 0);
        console.log(i, JSON.stringify({ counts, ipc, memory }));
      }
    }
  }
  console.log(
    "Web pair, scoped selection, 5 panels with isolated figure, restart and reset PASS",
  );
} catch (e) {
  await p.screenshot({ path: ".local/workspace-error.png" }).catch(() => {});
  throw e;
} finally {
  await app?.close();
  server.close();
}
