import assert from "node:assert/strict";
import { _electron as electron } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { readFile, writeFile, mkdtemp } from "node:fs/promises";
import { resolve } from "node:path";
const dir = await mkdtemp(resolve(".local/perf-"));
const pdf = await PDFDocument.create();
const input = resolve("tests/fixtures/projection.pdf");
const large = resolve(dir, "100.pdf");
const source = await PDFDocument.load(await readFile(input));
for (let i = 0; i < 100; i++)
  pdf.addPage((await pdf.copyPages(source, [0]))[0]);
await writeFile(large, await pdf.save());
const app = await electron.launch({ args: [".", "--user-data-dir=" + dir] });
try {
  const p = await app.firstWindow();
  const rounds = Number(process.env.INTARSIA_ROUNDS || 20);
  const cdp = await p.context().newCDPSession(p);
  p.setDefaultTimeout(10000);
  const metrics = async () => ({
    subscriptions: await p.evaluate(() => window.host.subscriptions()),
    ...(await (async () =>
      app.evaluate(({ app, ipcMain }) => {
        const procs = app.getAppMetrics();
        return {
          processes: procs.length,
          kib: procs.reduce((sum, p) => sum + p.memory.workingSetSize, 0),
          listeners: ipcMain
            .eventNames()
            .reduce((sum, k) => sum + ipcMain.listenerCount(k), 0),
        };
      }))()),
  });
  const code = await readFile("docs/evidence/t07-0.js.txt", "utf8");
  for (const file of [input, large]) {
    await app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [file],
      });
    }, file);
    const series = { open: [], selection: [], pane: [], figure: [] };
    for (let i = 0; i <= rounds; i++) {
      let time = performance.now();
      function mark(name) {
        if (i) series[name].push(Math.round(performance.now() - time));
        time = performance.now();
      }
      await p.getByText("PDFを開く").click();
      const img = p.locator('[data-page="1"] img').first();
      await img.waitFor();
      await img.evaluate((el) => el.decode());
      mark("open");
      await p.waitForTimeout(180);
      const b = await img.boundingBox();
      await p.mouse.move(b.x + 51, b.y + 132);
      await p.mouse.down();
      await p.mouse.move(b.x + 55, b.y + 132, { steps: 4 });
      time = performance.now();
      await p.mouse.up();
      await p.locator("blockquote").waitFor();
      mark("selection");
      await p.getByText("ペインを閉じる").click();
      await p.locator("aside").waitFor({ state: "detached" });
      mark("pane");
      const event = app.waitForEvent("window", { timeout: 8000 });
      await p.evaluate((js) => window.host.preview(js, ""), code);
      const w = await event;
      await w.frameLocator("iframe").locator("#sx").waitFor({ timeout: 8000 });
      mark("figure");
      await p.evaluate(() => window.host.destroy());
      await p.getByText("＋", { exact: true }).click();
      await p.waitForTimeout(150);
      if (i % 10 === 0 || i === rounds) {
        if (process.env.INTARSIA_ROUNDS) {
          if (!process.argv.includes("--natural-gc"))
            await cdp.send("HeapProfiler.collectGarbage");
          const { usedSize, backingStorageSize } = await cdp.send(
            "Runtime.getHeapUsage",
          );
          console.log(
            "heap",
            i,
            usedSize,
            backingStorageSize,
            await cdp.send("Memory.getDOMCounters"),
          );
        }
        const m = await metrics();
        assert.ok(m.subscriptions.every((n) => n === 1));
        console.log(i, m);
      }
    }
    for (const [name, values] of Object.entries(series)) {
      values.sort((a, b) => a - b);
      const mid = Math.floor(values.length / 2);
      console.log(
        name,
        (values[mid] + values[Math.floor((values.length - 1) / 2)]) / 2,
        values[Math.ceil(values.length * 0.95) - 1],
      );
    }
  }
} finally {
  await app.close();
}
