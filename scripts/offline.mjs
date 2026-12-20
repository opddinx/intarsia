import { screens } from "./screens.mjs";
import { _electron as electron } from "@playwright/test";
import { cp, mkdtemp, readdir, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const source = resolve(process.argv[2]);
const profile = await mkdtemp(resolve(".local/offline-"));
for (const name of await readdir(source))
  if (/^(reader\.sqlite|[0-9a-f]{64}\.pdf)$/.test(name))
    await cp(resolve(source, name), resolve(profile, name));
const launch = () =>
  electron.launch({
    args: [
      ".",
      "--user-data-dir=" + profile,
      "--host-resolver-rules=MAP * ~NOTFOUND",
    ],
  });
let app = await launch();
try {
  const p = await app.firstWindow();
  p.setDefaultTimeout(7000);
  await p.getByText("メモ", { exact: true }).click();
  await p.getByText("検証用メモ", { exact: true }).first().click();
  const read = (id) => p.evaluate((id) => window.host.read(id), id);
  const [clone, original] = await read("widgets");
  assert.equal(clone.input, "(600x/z, 600y/z)");
  assert.notEqual(clone.id, original.id);
  assert.notEqual(clone.input, original.input);
  assert.equal(original.index, 0);
  assert.equal(new Set(original.versions).size, 3);
  await p.locator("summary").click();
  const show = async (name) => {
    const event = app.waitForEvent("window", { timeout: 8000 });
    await p.getByText(name, { exact: true }).click();
    const w = await event;
    const frame = w.frameLocator("iframe");
    await frame.locator("#z").waitFor({ timeout: 4000 });
    return frame;
  };
  const f = await show("図 1");
  await f.locator("#z").evaluate((el) => {
    el.value = "8";
    el.dispatchEvent(new Event("input"));
  });
  assert.equal(Number(await f.locator("#sx").textContent()), 15);
  assert.ok(clone.ref.doc.url);
  assert.ok(original.ref.image.startsWith("data:image/png"));
  const old = await show("図 2");
  assert.equal(Number(await old.locator("#sx").textContent()), 40);
  console.log("T07 offline PASS");
  await old.locator("#z").evaluate((el) => {
    el.value = "8";
    el.dispatchEvent(new Event("input"));
  });
  await p.getByText("図をメモに固定").click();
  await p.getByText("図の固定解除").waitFor();
  await p.getByText("図を管理", {exact:true}).click();
  assert.equal(await p.getByText("図を削除", {exact:true}).nth(1).isDisabled(), true);
  assert.equal(await p.getByText("図を削除", {exact:true}).first().isEnabled(), true);
  await p.getByText("図を管理", {exact:true}).click();
  await p.locator("[aria-label=メモ]").fill("保存後のメモ");
  await p.getByText("保存済み").waitFor();
  await p.locator("header").getByText("projection.pdf").click();
  await p.locator('[data-page="1"] img').first().waitFor();
  await p.locator('[data-page="2"]').first().scrollIntoViewIfNeeded();
  assert.equal(
    await p.locator("[aria-label=メモ]").inputValue(),
    "保存後のメモ",
  );
  await p.waitForTimeout(400);
  const offset = (await read("layout")).offset;
  assert.ok(offset > 0);
  await app.close();
  app = await launch();
  const host = await app.firstWindow();
  host.setDefaultTimeout(6000);
  await host.getByText("図の固定解除").waitFor();
  assert.equal(
    await host.locator("[aria-label=メモ]").inputValue(),
    "保存後のメモ",
  );
  const notes = await host.evaluate(() => window.host.read("notes"));
  assert.ok(
    notes[0].refs.some((a) => a.image) &&
      notes[0].refs.some(
        (a) => a.doc.url && a.exact === "A point projects as (fx/z, fy/z).",
      ),
  );
  for (let n = 0; n < 50 && app.windows().length < 2; n++)
    await host.waitForTimeout(100);
  const figure = app.windows().find((w) => w !== host);
  const live = figure.frameLocator("iframe");
  await live.locator("#sx").waitFor({ timeout: 5000 });
  assert.equal(Number(await live.locator("#sx").textContent()), 20);
  assert.equal(
    await live.locator("body").evaluate(() => window.selectionImage),
    original.ref.image,
  );
  assert.equal(notes[0].figure.id, original.id);
  assert.equal(notes[0].figure.index, original.index);
  const state = notes[0].figure.controls;
  assert.equal(state.version, 1);
  assert.equal(state.values[state.keys.indexOf("range:id:z")], 8);
  await host
    .getByText("A point projects as (fx/z, fy/z).", { exact: true })
    .first()
    .waitFor();
  await host.waitForFunction(
    (y) =>
      Math.abs(document.querySelector("[data-viewport]")?.scrollTop - y) < 2,
    offset,
  );
  await screens(app, host, "pinned");
  const go = async (page) => {
    const field = host.locator('input[aria-label="ページ"]');
    await field.fill(String(page));
    await field.press("Enter");
    await host.waitForFunction(
      (n) =>
        document
          .querySelector('[data-page="' + n + '"]')
          .getBoundingClientRect().y < 110,
      page,
    );
  };
  for (const page of [2, 1]) {
    await go(page);
    await host.locator('[data-page="' + page + '"]').focus();
    await host.keyboard.press("ArrowRight");
    await host.keyboard.press("Shift+ArrowRight");
    await host.locator("blockquote").waitFor();
    await host.getByText("新規メモ").click();
    await host.locator("[aria-label=メモ]").fill("page" + page);
    await host.getByText("保存済み").waitFor();
  }
  await go(2);
  await host.waitForFunction(
    () => document.querySelector("[aria-label=メモ]").value === "page2",
  );
  await host.getByText("固定 · 保存後のメモ").click();
  await go(1);
  assert.equal(
    await host.locator("[aria-label=メモ]").inputValue(),
    "保存後のメモ",
  );
  console.log("T08 PASS", offset);
} finally {
  await app.close();
}
