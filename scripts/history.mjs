import { _electron as electron } from "@playwright/test";
import { cp, mkdtemp } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const dir = await mkdtemp(resolve(".local/history-"));
await cp(
  resolve(process.argv[2], "reader.sqlite"),
  resolve(dir, "reader.sqlite"),
);
let app;
async function start() {
  app = await electron.launch({
    args: [".", "--user-data-dir=" + dir, "--safe-mode"],
  });
  const p = await app.firstWindow();
  p.setDefaultTimeout(6500);
  await p.getByText("メモ", { exact: true }).click();
  return p;
}
try {
  let p = await start();
  await p.getByText("回答を保存", { exact: true }).first().click();
  const body = () => p.getByLabel("メモ", { exact: true });
  const original = await body().inputValue();
  assert.ok(original.trim());
  await body().fill("編集した回答");
  await body().blur();
  await p.getByText("保存済み").waitFor();
  await app.close();
  p = await start();
  await p.getByText("編集した回答", { exact: true }).first().click();
  await p.getByText("編集履歴").click();
  assert.equal(await p.locator(".revision p").first().textContent(), original);
  await p.locator("aside").screenshot({ path: "docs/evidence/history.png" });
  await p.getByText("この内容に戻す").first().click();
  assert.equal(await body().inputValue(), original);
  assert.equal(
    await p.locator(".revision p").first().textContent(),
    "編集した回答",
  );
  console.log("history PASS");
} finally {
  await app?.close();
}
