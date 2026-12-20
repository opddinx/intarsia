import { _electron as electron } from "@playwright/test";
import { cp, mkdtemp } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const dir = await mkdtemp(resolve(".local/answers-"));
await cp(
  resolve(process.argv[2], "reader.sqlite"),
  resolve(dir, "reader.sqlite"),
);
const app = await electron.launch({
  args: [".", "--user-data-dir=" + dir, "--safe-mode"],
});
try {
  const p = await app.firstWindow();
  p.setDefaultTimeout(6000);
  await p.getByText("メモ", { exact: true }).click();
  const answer = p
    .locator("article")
    .filter({ hasText: "仮定と途中式" })
    .first();
  await answer.locator(".katex-display").first().waitFor();
  assert.equal(await answer.locator(".katex-error").count(), 0);
  await p.evaluate(() => document.fonts.ready.then(() => true));
  await answer.locator(".katex-display").first().scrollIntoViewIfNeeded();
  await answer
    .locator(".katex-display")
    .first()
    .evaluate((el) => el.scrollIntoView({ block: "center" }));
  await p.locator("aside").screenshot({ path: "docs/evidence/derivation.png" });
  const history = await p.evaluate(() => window.host.read("turns"));
  assert.ok(history.length >= 9);
  assert.equal(
    await p.locator("article .answer a,article .answer img").count(),
    0,
  );
  console.log("stored ACP answers PASS");
} finally {
  await app.close();
}
