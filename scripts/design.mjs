import { _electron as electron } from "@playwright/test";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { screens, referenceViewport, targets } from "./screens.mjs";
const dir = await mkdtemp(resolve(".local/design-"));
const retina = process.argv.includes("--scale2");
const app = await electron.launch({ args: [".", "--user-data-dir=" + dir,
  ...(retina ? ["--force-device-scale-factor=2"] : [])] });
const p = await app.firstWindow();
p.setDefaultTimeout(7500);
const click = (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const resize = async (w, h) => {
  await app.evaluate(
    ({ BrowserWindow }, size) =>
      BrowserWindow.getAllWindows()[0].setContentSize(...size),
    [w, h],
  );
  await p.waitForTimeout(320);
  await referenceViewport(p, w, h);
  await p.waitForTimeout(180);
};
async function dimensions(expected) {
  const sizes = await p.evaluate(() =>
    [".library", ".primaryReader", "aside"].map(
      (s) => document.querySelector(s)?.offsetWidth || 0,
    ),
  );
  console.log("widths", sizes);
  assert.deepEqual(sizes, expected);
  await targets(p, "widths " + sizes);
  if (retina) {
    assert.equal(await p.evaluate(() => devicePixelRatio), 2);
    const png = await p.screenshot({path: ".local/dpi-" + sizes.join("-") + ".png", scale:"device"});
    assert.equal(png.readUInt32BE(16), expected.reduce((a,b)=>a+b)*2);
    assert.equal(png.readUInt32BE(20), ({1440:900,1024:768,900:720})[expected.reduce((a,b)=>a+b)]*2);
  }
}
try {
  await resize(1440, 900);
  const js = await readFile("docs/evidence/t07-0.js.txt", "utf8");
  await p.evaluate(
    (js) =>
      window.host.write("widgets", [
        { id: "figure-test", index: 0, versions: [js], input: "" },
      ]),
    js,
  );
  await p.reload();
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
  await dimensions([0, 1440, 0]);
  for (const s of ["header", "nav"])
    assert.equal((await p.locator(s).boundingBox()).height, 36);
  const b = await img.boundingBox();
  assert.equal(b.y, 96);
  const next = await p.locator('[data-page="2"]').first().boundingBox();
  assert.equal(next.y - b.y - b.height, 16);
  await p.mouse.move(b.x + 51, b.y + 132);
  await p.mouse.down();
  await p.mouse.move(b.x + 55, b.y + 132, { steps: 8 });
  await p.mouse.up();
  const bar = p.getByRole("toolbar", { name: "選択操作" });
  await bar.waitFor();
  await dimensions([0, 1040, 400]);
  await bar.getByTitle("その他").click();
  await bar.getByText("選択を固定").click();
  await p.getByText("添付固定を解除").waitFor();
  await bar.getByText("導出").click();
  assert.match(
    await p.getByLabel("指示", { exact: true }).inputValue(),
    /仮定/,
  );
  await click("資料");
  await dimensions([224, 816, 400]);
  await resize(1024, 768);
  await dimensions([0, 640, 384]);
  await resize(900, 720);
  await dimensions([0, 0, 900]);
  await p.getByRole("tab", { name: "本文" }).click();
  await img.waitFor();
  await p.getByRole("tab", { name: "補助" }).click();
  await resize(1440, 900);
  await click("資料");
  await click("新規メモ");
  await p.getByLabel("メモ", { exact: true }).fill("焦点距離と投影の関係");
  await p.getByText("保存済み").waitFor();
  const prompt = p.getByLabel("指示", {exact:true});
  await prompt.fill("");
  const session = await p.context().newCDPSession(p);
  await prompt.evaluate(el => el.addEventListener("keydown", e => {
    if (e.key === "Enter") el.dataset.composing = String(e.isComposing && e.isTrusted);
  }));
  await session.send("Input.imeSetComposition", {text:"変換中",selectionStart:0,selectionEnd:3});
  await p.keyboard.press(process.platform === "darwin" ? "Meta+Enter" : "Control+Enter");
  assert.equal(await prompt.getAttribute("data-composing"), "true");
  assert.equal(await prompt.inputValue(), "変換中");
  assert.equal(await p.locator(".stop").count(), 0);
  await session.send("Input.insertText",{text:"変換中"});
  await session.detach();
  await prompt.fill("");
  await click("図とメモを上下に分割");
  await dimensions([0, 880, 560]);
  await p.waitForTimeout(900);
  assert.ok(
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].contentView.children.some(
        (view) =>
          view.getVisible() && view.webContents.getURL().startsWith("data:"),
      ),
    ),
  );
  await screens(app, p, "stacked");
  await click("図とメモを上下に分割");
  await click("読解操作の設定");
  await p.getByLabel("優先操作 1").selectOption("導出");
  await click("設定を保存");
  await p.waitForFunction(
    () => document.querySelector(".actions button")?.textContent === "導出",
  );
  await click("添付");
  await p.getByLabel("指示", { exact: true }).fill("これを説明して");
  await click("Codexに送信");
  const candidates = p.getByRole("group", { name: "参照先を選択" });
  await candidates.waitFor();
  await candidates.getByRole("button").first().click();
  assert.equal(await p.locator(".attachment").count(), 1);
  await click("接続情報");
  // Force the real launch path to fail before contacting an agent.
  await writeFile(resolve(dir, "proposals"), "blocked", { flag: "wx" });
  await click("再接続を確認");
  await p.getByRole("alert").waitFor();
  assert.match(await p.getByRole("alert").innerText(), /保存先と書込権限/);
  await screens(app, p, "reconnect");
  console.log("DESIGN PASS");
} catch (e) {
  await p.screenshot({ path: ".local/design-error.png" });
  throw e;
} finally {
  await app.close();
}
