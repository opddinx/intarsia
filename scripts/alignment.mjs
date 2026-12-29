import { _electron as electron } from "@playwright/test";
import { mkdtemp } from "node:fs/promises";
import { createServer } from "node:http";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { screens } from "./screens.mjs";

const profile = await mkdtemp(resolve(".local/lines-"));
const server = createServer((q, r) => {
  r.setHeader("content-type", "text/html; charset=utf-8");
  r.write("<!doctype html>");
  r.end(`<title>光と距離</title><style>body{font:18px/2 system-ui;margin:40px auto;width:min(620px,90%);min-height:2000px}h1{font-size:28px}main{padding-top:38px}section{margin:24px 0}p{margin-top:28px;background:#8881}</style>
 <main><h1>光と距離</h1><section>小さな光源から出た光は、空間をどのように広がっていくのでしょうか。</section>
<section>光源を中心とした球を考えます。半径を r とすると、球の表面積は 4πr² です。光源がどの方向にも同じ強さで光を放つとき、光はこの球面に均等に届きます。</section>
<h2>逆二乗の法則</h2><p>光源からの距離が二倍になると、単位面積あたりの光の量は四分の一になります。</p><section>例えば、光源から1メートルの位置に置いたセンサーを2メートルの位置に移して、値を比較してみましょう。センサーの向きは光源に正対させたままにします。</section><h3 style="margin-top:550px">測定例</h3><h2 id="next">反射</h2><h3>反射率</h3></main>`);
}).listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const url = "http://127.0.0.1:" + server.address().port + "/";
let app, p;
async function launch() {
  app = await electron.launch({ args: [".", "--user-data-dir=" + profile] });
  p = await app.firstWindow();
  p.setDefaultTimeout(7000);
  p.on("pageerror", (e) => console.error(e.message));
}
const click = (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const web = (code) =>
  app.evaluate(
    ({ webContents }, [url, code]) =>
      webContents
        .getAllWebContents()
        .find((w) => w.getURL() === url)
        .executeJavaScript(code),
    [url, code],
  );
async function note(text) {
  await p.getByLabel("メモ", { exact: true }).fill(text);
  await p.getByText("保存済み").waitFor();
}
async function check(target, count) {
  console.log("target", target, count);
  await p.waitForFunction(
    ([y, n]) => {
      const rects = Array.from(
        document.querySelectorAll("[data-aligned]"),
        (e) => e.getBoundingClientRect(),
      ).sort((a, b) => a.top - b.top);
      return (
        rects.length === n &&
        Math.abs(rects[0].top - y) <= 2 &&
        rects.every((r, i) => !i || r.top >= rects[i - 1].bottom + 7)
      );
    },
    [target, count],
    { timeout: 5000 },
  );
  console.log("aligned", target, count);
}
try {
  await launch();
  await p.getByLabel("URL", { exact: true }).fill(url);
  await click("開く");
  await p.locator("header").getByText("光と距離").waitFor();
  await click("資料");
  await p.getByRole("tab", { name: "目次" }).click();
  const branch = (n, expanded) =>
    p.locator('[aria-label="章節の開閉 ' + n + '"][aria-expanded="' + expanded + '"]').waitFor();
  await branch(4, false);
  await web("document.querySelector('#next').scrollIntoView()");
  await branch(4, true);
  await branch(2, false);
  await web("scrollTo(0,0)");
  await branch(4, false);
  await click("資料");
  await p.waitForTimeout(350);
  const select = () =>
    web(
      "getSelection().selectAllChildren(document.querySelector('p'));dispatchEvent(new MouseEvent('mouseup'));true",
    );
  // Use Chromium's native mouse path for the first selection. Later selections
  // use a deterministic whole paragraph to exercise quote restoration.
  await app.evaluate(async ({ webContents }, href) => {
    const wc = webContents.getAllWebContents().find((w) => w.getURL() === href);
    const box = await wc.executeJavaScript(
      "document.querySelector('p').getBoundingClientRect().toJSON()",
    );
    wc.focus();
    const x = Math.round(box.left + 1),
      y = Math.round(box.top + 16);
    wc.sendInputEvent({
      type: "mouseDown",
      button: "left",
      x,
      y,
      clickCount: 1,
    });
    for (let dx = 10; dx <= 180; dx += 10)
      wc.sendInputEvent({
        type: "mouseMove",
        x: x + dx,
        y,
        modifiers: ["leftButtonDown"],
      });
    wc.sendInputEvent({
      type: "mouseUp",
      button: "left",
      x: x + 180,
      y,
      clickCount: 1,
    });
  }, url);
  const bar = p.getByRole("toolbar", { name: "Web選択操作" });
  await bar.waitFor();
  assert.match(await p.locator("blockquote").innerText(), /光源から/);
  assert.equal(await p.getByLabel("URL", { exact: true }).count(), 0);
  await click("その他の読解操作");
  await bar.getByText("導出").waitFor();
  await p.keyboard.press("Escape");
  await bar.getByText("導出").waitFor({ state: "detached" });
  await bar.getByText("短く").click();
  await p.getByLabel("URL", { exact: true }).waitFor();
  assert.match(
    await p.getByLabel("指示", { exact: true }).inputValue(),
    /100字/,
  );
  await select();
  await bar.getByText("メモ", { exact: true }).click();
  await note("距離と明るさの関係");
  await click("新規メモ");
  await note("面積は距離の二乗に比例");
  await click("新規メモ");
  await note("長い注釈の独立スクロール。".repeat(160));
  await app.close();
  await launch();
  await p.locator("header").getByText("光と距離").click();
  await p.waitForTimeout(700);
  await click("メモ");
  const row = async () =>
    (await p.locator(".primaryReader").boundingBox()).y +
    (await web(
      "(()=>{const r=new Range();r.selectNodeContents(document.querySelector('p'));return r.getClientRects()[0].top})()",
    ));
  const long = p
    .locator("[data-aligned] > button")
    .filter({ hasText: "長い注釈" });
  await long.waitFor();
  assert.ok(
    await long.evaluate((el) => {
      el.scrollTop = 48;
      return el.scrollTop === 48 && el.scrollHeight > el.clientHeight;
    }),
  );
  await long.click();
  await p.locator(".annotationRail").evaluate((rail) => {
    rail.parentElement.scrollTop = 100;
  });
  await click("削除");
  await p.locator("[aria-label=メモ]").waitFor({ state: "hidden" });
  // Opening the long note scrolls its source into view. Start both position
  // measurements from the same article offset on short and tall displays.
  await web("scrollTo({top:0,behavior:'instant'})");
  await p.waitForTimeout(250);
  await check(await row(), 2);
  await web("scrollTo(0,90)");
  await p.waitForTimeout(250);
  await check(await row(), 2);
  await select();
  await p.getByRole("toolbar", { name: "Web選択操作" }).waitFor();
  await check(await row(), 2);
  await screens(app, p, "alignment");
  await click("文書操作に戻る");
  await p.getByLabel("URL", { exact: true }).waitFor();
  await web("document.querySelector('h1').textContent='別の章'");
  await p.locator("[data-aligned]").first().waitFor({ state: "detached" });
  await web("document.querySelector('h1').textContent='光と距離'");
  await check(await row(), 2);
  await web("document.querySelector('p').remove()");
  await p.waitForTimeout(200);

  await p.locator("[data-aligned]").first().waitFor({ state: "detached" });
  await click("＋");
  await app.evaluate(({ dialog }, file) => {
    dialog.showOpenDialog = async () => ({
      canceled: false,
      filePaths: [file],
    });
  }, resolve("tests/fixtures/projection.pdf"));
  await click("PDFを開く");
  const img = p.locator('[data-page="1"] img').first();
  await img.waitFor();
  await img.evaluate((e) => e.decode());
  await p.waitForTimeout(500);
  const b = await img.boundingBox();
  await p.mouse.move(b.x + 42, b.y + 483);
  await p.mouse.down();
  await p.mouse.move(b.x + 138, b.y + 483, { steps: 12 });
  await p.mouse.up();
  await click("新規メモ");
  await note("この行を参照");
  await app.close();
  await launch();
  await p.locator('[data-page="1"] img').first().waitFor();
  await click("メモ");
  const pdfY = async () =>
    (await p.locator('[data-page="1"] img').first().boundingBox()).y + 478;
  await check(await pdfY(), 1);
  await p
    .locator(".primaryReader [data-viewport]")
    .first()
    .evaluate((e) => (e.scrollTop = 100));
  await p.waitForTimeout(250);
  await check(await pdfY(), 1);
  await screens(app, p, "aligned-pdf");
  console.log("Web toolbar, collision, scrolling and PDF restoration PASS");
} catch (error) {
  await p.screenshot({ path: ".local/alignment-error.png" }).catch(() => {});
  console.error(
    await p
      .locator("[data-annotation]")
      .evaluateAll((nodes) =>
        nodes.map((n) => [
          n.hasAttribute("data-aligned"),
          n.getBoundingClientRect().top,
          n.style.marginTop,
        ]),
      ),
  );
  throw error;
} finally {
  await app?.close();
  server.close();
}
