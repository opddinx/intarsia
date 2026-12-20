import { _electron as electron } from "@playwright/test";
import { mkdtemp, readFile, readdir } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const dir = await mkdtemp(resolve(".local/portable-"));
const legacy = new DatabaseSync(resolve(dir, "reader.sqlite"));
legacy.exec("CREATE TABLE records(id TEXT PRIMARY KEY,value TEXT);PRAGMA user_version=1");
legacy.close();
const original = await readFile("tests/fixtures/projection.pdf");
const app = await electron.launch({ args: [".", "--user-data-dir=" + dir] });
try {
  const p = await app.firstWindow();
  p.setDefaultTimeout(6500);
  const js = await readFile("docs/evidence/t07-0.js.txt", "utf8");
  await app.evaluate(({ dialog }, dir) => {
    dialog.showOpenDialog = async (w, opts) => ({
      canceled: false,
      filePaths: [
        opts.properties.includes("openDirectory")
          ? dir
          : process.cwd() + "/tests/fixtures/projection.pdf",
      ],
    });
  }, dir);
  await p.getByText("PDFを開く").click();
  await p.locator('[data-page="1"] img').first().waitFor();
  await p.evaluate(
    (js) =>
      window.host.write("widgets", [
        { id: "figure", input: "web", versions: [js], index: 0 },
      ]),
    js,
  );
  await p.getByText("資料", { exact: true }).click();
  await p.getByText("バックアップと書き出し").click();
  await p.getByText("書き出しました").waitFor();
  const backup = resolve(
    dir,
    (await readdir(dir)).find((x) => x.startsWith("Intarsia-")),
  );
  const {
    figures: [item],
  } = JSON.parse(await readFile(resolve(backup, "figures.json"), "utf8"));
  assert.equal(item.input, "web");
  assert.equal(item.versions[0], js);
  assert.ok(item.artifacts[0].length);
  // Exercise both TeX delimiters through a restored turn without ACP credentials.
  await p.evaluate(() => window.host.write("turns", [{
    id: "math-example", refs: [], prompt: "導出",
    answer: "焦点距離 \\(f\\)\n\\[\nu=\\frac{fx}{z}\n\\]",
  }]));
  await p.reload();
  await p.getByText("メモ", { exact: true }).click();
  const math = p.locator("#math-example .answer");
  await math.locator(".katex-display").waitFor();
  assert.equal(await math.locator(".katex").count(), 2);
  assert.equal(await math.locator(".katex-error").count(), 0);
  await app.evaluate(({ dialog, app }, dir) => {
    if (app.getPath("userData") !== dir) throw Error("unexpected profile");
    let response = 0;
    dialog.showMessageBox = async () => ({ response: response++ });
  }, dir);
  assert.equal(await p.evaluate(() => window.host.purge()), false);
  assert.ok((await readdir(dir)).some(n => n.startsWith("before-v3-")));
  await p.getByText("資料", { exact: true }).click();
  const closed = p.waitForEvent("close");
  await p.getByText("ライブラリを削除…").click();
  await closed;
  const db = new DatabaseSync(resolve(dir, "reader.sqlite"), {
    readOnly: true,
  });
  assert.equal(db.prepare("SELECT count(*) AS n FROM records").get().n, 0);
  db.close();
  assert.ok(!(await readdir(dir)).some((n) => n.endsWith(".pdf")));
  assert.ok(!(await readdir(dir)).some(n => n.startsWith("before-v3-")));
  assert.deepEqual(await readFile("tests/fixtures/projection.pdf"), original);
  assert.ok((await readdir(backup)).some((n) => n.endsWith(".pdf")));
  console.log("portable PASS");
} finally {
  await app.close().catch(() => {});
}
