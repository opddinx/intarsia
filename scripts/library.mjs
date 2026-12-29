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
  await p.getByPlaceholder("資料・メモ検索").fill("");
  await app.evaluate(({ dialog }) => {
    dialog.showOpenDialog = async () => ({
      canceled: false,
      filePaths: [process.cwd() + "/.local/numbered.pdf"],
    });
  });
  await click("PDFを開く");
  await p.getByRole("tab", { name: "目次" }).click();
  const child = p.getByLabel("章節 2", { exact: true });
  await child.waitFor();
  assert.match(await child.inputValue(), /Perspective/);
  await click("章節の開閉 1");
  assert.equal(await child.isVisible(), false);
  assert.equal(await p.getByLabel("章節 3", { exact: true }).isVisible(), true);
  await click("章節の開閉 1");
  await child.fill("1.1 投影");
  await p.screenshot({ path: "docs/evidence/tree.png" });
  for (const path of ["/tests/fixtures/projection.pdf", "/.local/citing.pdf"]) {
    await app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [process.cwd() + file],
      });
    }, path);
    await click("＋");
    await click("PDFを開く");
    await p.locator('[data-page="1"] img').first().waitFor();
    await click("参照候補を抽出");
    await p.locator(".references button").first().waitFor();
    if (path.includes("projection"))
      await p
        .locator(".references")
        .getByText(/Fig. 1/)
        .waitFor();
  }
  await click("候補を結ぶ · projection.pdf p.1");
  await p.getByRole("tab", { name: "関係図" }).click();
  await p.getByText("未確認", { exact: true }).waitFor();
  const edge = (await p.evaluate(() => window.host.read("edges")))[0];
  assert.match(edge.a.exact, /Eq/);
  assert.match(edge.b.exact, /Covariance/);
  assert.equal(edge.confirmed, false);
  await p.getByText("未確認", { exact: true }).scrollIntoViewIfNeeded();
  await p.locator(".library").screenshot({ path: "docs/evidence/refs.png" });
  if (process.argv.includes("--live")) {
    await click("根拠を見る");
    await click("2件をCodexに送信して提案");
    await p.getByText("提案を採用").waitFor({ timeout: 90000 });
    const proposed = (await p.evaluate(() => window.host.read("edges")))[0];
    assert.equal(proposed.confirmed, false);
    assert.ok(proposed.proposal.reason);
    await p.getByText("提案を採用").scrollIntoViewIfNeeded();
    await p
      .locator(".library")
      .screenshot({ path: "docs/evidence/proposal.png" });
    await click("提案を採用");
    await p.locator(".suggestion").waitFor({ state: "detached" });
    assert.equal(
      await p.getByLabel("関係を変更").inputValue(),
      proposed.proposal.label,
    );
    await click("未確認");
    await p.getByText("確認済み").waitFor();
    console.log("proposal PASS");
  }
  await p.getByRole("tab", { name: "目次" }).click();
  await p.locator(".references button").first().click();
  await click("新規メモ");
  await p.getByLabel("メモ", { exact: true }).fill("図1と式の対応");
  await p.getByText("保存済み").waitFor();
  await p.getByRole("tab", { name: "関係図" }).click();
  const mode = p.getByLabel("関係図の範囲");
  await mode.selectOption("文献内");
  assert.ok(await p.getByText("比較表").isDisabled());
  await mode.selectOption("文献間");
  await click("比較表");
  const table = p.locator(".comparison");
  await table.waitFor();
  assert.match(await table.innerText(), /Covariance/);
  assert.match(await table.innerText(), /図1と式の対応/);
  await p.screenshot({ path: "docs/evidence/comparison.png" });
  await table.getByText(/projection.pdf p.1/).click();
  await p.locator(".panes [data-anchor]").first().waitFor();
  await p.locator(".library [data-related=true]").first().waitFor();
  console.log("library PASS");
} finally {
  await app.close();
}
