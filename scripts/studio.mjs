import { referenceViewport } from "./screens.mjs";
import { _electron as electron } from "@playwright/test";
import { mkdtemp } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const dir = await mkdtemp(resolve(".local/studio-"));
const app = await electron.launch({ args: [".", "--user-data-dir=" + dir] });
try {
  const p = await app.firstWindow();
  await referenceViewport(p);
  p.setDefaultTimeout(6000);
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await app.evaluate(({ dialog }) => {
    dialog.showOpenDialog = async () => ({
      canceled: false,
      filePaths: [process.cwd() + "/tests/fixtures/projection.pdf"],
    });
  });
  await click("PDFを開く");
  await p.locator('[data-page="1"] img').first().waitFor();
  await click("資料");
  await p.getByLabel("コレクション", { exact: true }).fill("研究");
  await click("資料");
  await click("メモ");
  await p.locator("summary").click();
  const code = p.getByLabel("ソース", { exact: true });
  const first = 'document.body.innerHTML=\'<input id="depth" type="range" value="42"><input id="focus" type="range" value="25">\'';
  await code.fill(first);
  const show = async () => {
    const event = app.waitForEvent("window", { timeout: 6000 });
    await click("仮表示");
    const w = await event;
    const slider = w.frameLocator("iframe").locator("#depth");
    await slider.waitFor();
    return slider;
  };
  const slider = await show();
  await slider.fill("57");
  const figure = app.windows().find((w) => w !== p);
  await figure.waitForFunction(() => window.figureState?.[0] === 57, null, {
    timeout: 3000,
  });
  await slider.fill("42");
  await click("適用");
  await p.getByText("版 1").waitFor();
  await code.fill(first.replace("42", "43"));
  await click("差分");
  const diff = p.locator(".diff");
  await diff.scrollIntoViewIfNeeded();
  assert.match(await diff.innerText(), /42[\s\S]*43/);
  await p.locator("aside").screenshot({ path: "docs/evidence/diff.png" });
  await code.fill('import "forbidden"');
  await click("仮表示");
  await p.getByText("外部モジュールは使用できません").waitFor();
  assert.equal(await slider.inputValue(), "42");
  await slider.fill("61");
  await figure.waitForFunction(() => window.figureState?.[0] === 61);
  await code.fill('document.body.innerHTML=\'<input id="focus" type="range" value="35"><input id="new" type="checkbox"><input id="depth" type="range" value="43">\'');
  const edited = await show();
  assert.equal(await edited.inputValue(), "61");
  assert.equal(await edited.locator("xpath=../input[@id='focus']").inputValue(), "25");
  await click("適用");
  await p.getByText("版 2").waitFor();
  const restored = app.waitForEvent("window");
  await click("版 1");
  const w = await restored;
  await w.frameLocator("iframe").locator("#depth").waitFor();
  assert.equal(await w.frameLocator("iframe").locator("#depth").inputValue(), "61");
  assert.equal(await code.inputValue(), first);
  await click("図を管理");
  for (const scope of ["document", "collection", "global"]) {
    await p.getByLabel("図の保存先 1").selectOption(scope);
    await p.waitForFunction(
      (s) => window.host.read("widgets").then((ws) => ws[0]?.scope === s),
      scope,
    );
    if (scope === "collection") {
      await click("資料");
      const group = p.getByLabel("コレクション", {exact:true});
      const launch = p.getByRole("button", {name:"図 1", exact:true});
      await launch.waitFor();
      await group.fill("別分野");
      await launch.waitFor({state:"detached"});
      await group.fill("研究");
      await launch.waitFor();
      await click("資料");
    }
  }
  await click("無効化");
  await p.getByText("有効化").waitFor();
  assert.equal(
    await p.getByRole("button", { name: "図 1", exact: true }).count(),
    0,
  );
  await click("有効化");
  await p.getByRole("button", { name: "図 1", exact: true }).waitFor();
  p.once("dialog", (d) => d.accept());
  await click("図を削除");
  await p.getByText("図を削除").waitFor({ state: "detached" });
  assert.equal((await p.evaluate(() => window.host.read("widgets"))).length, 0);
  console.log("studio PASS");
} finally {
  await app.close();
}
