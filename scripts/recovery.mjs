import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { once } from "node:events";
import assert from "node:assert/strict";
import { _electron as electron } from "@playwright/test";
await mkdir(".local", { recursive: true });
const profile = await mkdtemp(resolve(".local/recovery-"));
const path = resolve(profile, "reader.sqlite");
const pdf = resolve("tests/fixtures/projection.pdf");
const hash = async (file) =>
  createHash("sha256")
    .update(await readFile(file))
    .digest("hex");
const original = await hash(pdf);
const db = new DatabaseSync(path);
db.exec(
  "CREATE TABLE records(id TEXT PRIMARY KEY,value TEXT);PRAGMA user_version=1;INSERT INTO records VALUES('layout','{broken'),('edges','[]')",
);
db.prepare("INSERT INTO records VALUES('turns',?)").run(
  JSON.stringify([
    {
      id:"turn",prompt:"prompt",answer:"answer",refs: [
        {
          id: "a",
          doc: { id: original },
          rects: { 0: [{ x: 2, y: 4, width: 3, height: 5 }] },
          exact: "J",
        },
        {
          id: "b",
          doc: { id: "article", url: "https://example.org/" },
          exact: "quote",
          prefix: "p",
        },
      ],
    },
  ]),
);
db.close();
let app;
async function start(...args) {
  app = await electron.launch({
    args: [".", "--user-data-dir=" + profile, ...args],
  });
  const page = await app.firstWindow();
  page.setDefaultTimeout(15000);
  return page;
}
try {
  const p = await start();
  await p.getByText("PDFを開く").first().waitFor();
  const copies = (await readdir(profile)).filter(n => n.startsWith("before-v3-"));
  assert.equal(copies.length, 1);
  const before = new DatabaseSync(resolve(profile, copies[0]), {readOnly:true});
  assert.equal(before.prepare("PRAGMA user_version").get().user_version, 1);
  assert.equal(before.prepare("SELECT value FROM records WHERE id='layout'").get().value, "{broken");
  assert.equal(before.prepare("PRAGMA integrity_check").get().integrity_check, "ok");
  before.close();
  await app.evaluate(({ dialog }, file) => {
    dialog.showOpenDialog = async () => ({
      canceled: false,
      filePaths: [file],
    });
  }, pdf);
  await p.getByText("PDFを開く").click();
  await p.locator('[data-page="1"] img').first().waitFor();
  await p.getByText("メモ", { exact: true }).click();
  await p.getByText("新規メモ").click();
  await p.locator("[aria-label=メモ]").fill("確定済み");
  await p.getByText("保存済み").waitFor();
  const child = app.process();
  // On Windows the Playwright child may be the Electron launcher. Killing
  // that wrapper leaves the actual database writer running during recovery.
  const mainPid = await app.evaluate(() => process.pid);
  const exited = once(child, "exit");
  process.kill(mainPid, "SIGKILL");
  await exited;
  assert.throws(() => process.kill(mainPid, 0), { code: "ESRCH" });
  const q = await start("--reset-layout", "--safe-mode");
  await q.getByText("PDFを開く").waitFor();
  await q.locator("header").getByText("projection.pdf").waitFor();
  assert.equal(
    (await q.evaluate(() => window.host.read("layout"))).docs.length,
    1,
  );
  await q.getByText("メモ", { exact: true }).click();
  await q.getByText("確定済み", { exact: true }).click();
  assert.equal(await q.locator("[aria-label=メモ]").inputValue(), "確定済み");
  await assert.rejects(
    q.evaluate(() => window.host.preview("void 0", "")),
    /拡張停止/,
  );
  assert.equal(await hash(pdf), original);
  assert.equal(await hash(resolve(profile, original + ".pdf")), original);
  const check = new DatabaseSync(path, { readOnly: true });
  const refs = check
    .prepare("SELECT reference FROM anchors WHERE owner='turns' ORDER BY id")
    .all()
    .map((r) => JSON.parse(r.reference));
  assert.equal(refs[0].versionId, original);
  assert.deepEqual(refs[0].targets[0].rects, [[2, 4, 5, 9]]);
  assert.equal(refs[1].targets[0].quote.exact, "quote");
  assert.equal(check.prepare("PRAGMA user_version").get().user_version, 3);
  assert.equal(
    check.prepare("SELECT count(*) AS n FROM invalid_layout").get().n,
    2,
  );
  assert.equal(
    check.prepare("SELECT value FROM records WHERE id='edges'").get().value,
    "[]",
  );
  check.close();
  console.log("T12 recovery PASS", process.platform);
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await app?.close();
  process.exit(process.exitCode || 0);
}
