import { _electron as electron } from "@playwright/test";
import { mkdtemp } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const dir = await mkdtemp(resolve(".local/studio-"));
const app = await electron.launch({ args: [".", "--user-data-dir=" + dir] });
try {
  const p = await app.firstWindow();
  p.setDefaultTimeout(6000);
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await click("メモ");
  await p.locator("summary").click();
  const code = p.getByLabel("ソース", { exact: true });
  const first = 'document.body.innerHTML=\'<input type="range" value="42">\'';
  await code.fill(first);
  const show = async () => {
    const event = app.waitForEvent("window", { timeout: 6000 });
    await click("仮表示");
    const w = await event;
    const slider = w.frameLocator("iframe").locator("input");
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
  await slider.fill("61")
  await figure.waitForFunction(()=>window.figureState?.[0]===61)
  await code.fill(first.replace("42","43"))
  const edited=await show()
  assert.equal(await edited.inputValue(),"61")
  await click("適用")
  await p.getByText("版 2").waitFor()
  const restored=app.waitForEvent("window")
  await click("版 1")
  const w=await restored
  await w.frameLocator("iframe").locator("input").waitFor()
  assert.equal(await code.inputValue(),first)
  console.log("studio PASS");
} finally {
  await app.close();
}
