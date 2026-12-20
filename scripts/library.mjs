import { _electron as electron } from "@playwright/test";
import { mkdtemp } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const dir = await mkdtemp(resolve(".local/library-"));
const app = await electron.launch({ args: [".", "--user-data-dir=" + dir] });
try {
  const p = await app.firstWindow();
  p.on("pageerror", (e) => console.log(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 150));
  });
  p.setDefaultTimeout(7000);
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await click("資料");
  await click("文献登録");
  await p.getByPlaceholder("登録先コレクション").fill("幾何");
  let i = 0;
  for (const data of [
    "https://example.org/paper",
    "10.1234/demo",
    "@article{abc,title={Projection {Study}},author={Doe, Jane},year={2024}}",
    JSON.stringify([
      { title: "Zotero test", id: "https://zotero.org/users/1/items/ABCD1234" },
    ]),
  ]) {
    await p.getByLabel("書誌情報").fill(data);
    await click("登録");
    await p.waitForFunction(
      () =>
        document.querySelector(".catalog textarea").value === "" ||
        document
          .querySelector(".catalog small")
          .textContent.includes("読み込めません"),
    );
    console.log(await p.locator(".catalog small").innerText());
    assert.equal(
      (await p.evaluate(() => window.host.read("catalog"))).length,
      ++i,
    );
  }
  await p.getByPlaceholder("資料・メモ検索").fill("幾何");
  const list = await p.evaluate(() => window.host.read("catalog"));
  assert.equal(list[3].zotero, "zotero://select/library/items/ABCD1234");
  assert.match(list[2].title, /Projection/);
  assert.equal(list[1].url, "https://doi.org/10.1234/demo");
  await p.screenshot({ path: "docs/evidence/library.png" });
  await p.getByPlaceholder("資料・メモ検索").fill("")
  await app.evaluate(({dialog})=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[process.cwd()+"/.local/numbered.pdf"]})})
  await click("PDFを開く")
  const child=p.getByLabel("章節 2",{exact:true})
  await child.waitFor()
  assert.match(await child.inputValue(),/Perspective/)
  await click("章節の開閉 1")
  assert.equal(await child.isVisible(),false)
  assert.equal(await p.getByLabel("章節 3",{exact:true}).isVisible(),true)
  await click("章節の開閉 1")
  await child.fill("1.1 投影")
  await p.screenshot({path:"docs/evidence/tree.png"})
  console.log("library PASS");
} finally {
  await app.close();
}
