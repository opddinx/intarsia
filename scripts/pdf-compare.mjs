import { _electron as electron } from "@playwright/test";
import { mkdtemp, readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { resolve } from "node:path";
const file = resolve("tests/fixtures/projection.pdf");
const bytes = await readFile(file);
const viewer = await readFile(
  ".local/ext-apps/examples/pdf-server/dist/mcp-app.html",
  "utf8",
);
for (const official of [true, false]) {
  const dir = await mkdtemp(resolve(".local/compare-"));
  const app = await electron.launch({ args: [".", "--user-data-dir=" + dir] });
  try {
    const p = await app.firstWindow();
    p.setDefaultTimeout(8000);
    await p.getByText("PDFを開く", { exact: true }).waitFor();
    let start = Date.now(),
      latency;
    if (official) {
      await p.route("http://127.0.0.1:18889/**", (r) =>
        r.fulfill({
          contentType: "text/html",
          body: r.request().url().endsWith("/viewer")
            ? viewer
            : "<body></body>",
        }),
      );
      await p.goto("http://127.0.0.1:18889/");
      start = Date.now();
      await p.evaluate((base) => {
        const view = document.createElement("iframe");
        view.style = "width:100%;height:700px";
        window.requests = [];
        onmessage = ({ data: m, source }) => {
          if (source !== view.contentWindow || !m.method) return;
          window.requests.push(m);
          const send = (x) => source.postMessage({ jsonrpc: "2.0", ...x }, "*");
          const totalBytes = atob(base).length,
            url = "file:///projection.pdf";
          if (m.method === "ui/initialize")
            send({
              id: m.id,
              result: {
                protocolVersion: m.params.protocolVersion,
                hostInfo: { name: "probe", version: "1" },
                hostCapabilities: { serverTools: {} },
                hostContext: {},
              },
            });
          else if (m.method === "ui/notifications/initialized")
            send({
              method: "ui/notifications/tool-result",
              params: {
                content: [],
                structuredContent: {
                  url,
                  title: "Projection",
                  initialPage: 1,
                  totalBytes,
                  viewUUID: crypto.randomUUID(),
                },
              },
            });
          else if (m.id !== undefined) {
            const { offset = 0, byteCount = totalBytes } =
              m.params?.arguments || {};
            send({
              id: m.id,
              result:
                m.method === "tools/call"
                  ? {
                      content: [],
                      structuredContent: {
                        url,
                        bytes: btoa(
                          atob(base).slice(offset, offset + byteCount),
                        ),
                        offset,
                        totalBytes,
                        byteCount,
                        hasMore: false,
                      },
                    }
                  : {},
            });
          }
        };
        view.src = "/viewer";
        document.body.append(view);
      }, bytes.toString("base64"));
      const f = p.frameLocator("iframe");
      const rows = f.locator("#text-layer span").filter({ hasText: /J.*J/ });
      let row = rows.first();
      try {
        await row.waitFor();
      } catch (e) {
        console.log(
          await p.evaluate(() => requests.map((x) => x.method)),
          await f.locator("body").innerText(),
        );
        throw e;
      }
      console.log("official ms", Date.now() - start);
      const positions = await rows.evaluateAll((nodes) =>
        nodes.map((n) => n.getBoundingClientRect().x),
      );
      row = rows.nth(positions.indexOf(Math.min(...positions)));
      console.log(positions);
      await p.waitForTimeout(350);
      start = Date.now();
      const rect = await row.evaluate((el) => {
        const node = el.firstChild,
          i = node.data.indexOf("J", node.data.indexOf("J") + 1);
        if (i < 1) throw Error("second J missing");
        getSelection().setBaseAndExtent(node, i, node, i + 1);
        return getSelection().getRangeAt(0).getBoundingClientRect().toJSON();
      });
      console.log("DOM ms", Date.now() - start);
      assert.equal(await row.evaluate(() => getSelection().toString()), "J");
      await p
        .waitForFunction(
          () =>
            requests.some(
              (x) =>
                x.method === "ui/update-model-context" &&
                /select.*J/i.test(x.params.content[0].text),
            ),
          null,
          { timeout: 2500 },
        )
        .catch(() => console.log("timeout"));
      latency = Date.now() - start;
      console.log(
        "selection",
        rect,
        await p.evaluate(() =>
          requests
            .filter((x) => x.method === "ui/update-model-context")
            .at(-1)
            .params.content[0].text.slice(-280),
        ),
      );
      await p.screenshot({ path: ".local/official.png" });
      console.log(
        "controls",
        await f.locator('[title*="rotat" i],[title*="crop" i]').count(),
      );
      await f.locator("#next-btn").click();
      await f.getByText("Projection study - 2").waitFor();
      console.log("pages", await f.locator("#text-layer").count());
      await f.locator("#next-btn").click();
      await f.getByText("Projection study - 3").waitFor();
      await p.waitForTimeout(350);
      console.log("rotated", await f.locator("#text-layer").boundingBox());
      for (const n of [2, 1]) {
        await f.locator("#prev-btn").click();
        await f.getByText("Projection study - " + n).waitFor();
      }
      console.log(
        "restored",
        await row.evaluate(() => getSelection().toString()),
      );
    } else {
      await app.evaluate(
        ({ dialog }, file) =>
          (dialog.showOpenDialog = async () => ({
            filePaths: [file],
            canceled: false,
          })),
        file,
      );
      start = Date.now();
      await p.getByText("PDFを開く").click();
      const img = p.locator('[data-page="1"] img').first();
      await img.evaluate((el) => el.decode());
      console.log("headless ms", Date.now() - start);
      const b = await img.boundingBox();
      await p.mouse.move(b.x + 51, b.y + 132);
      await p.mouse.down();
      await p.mouse.move(b.x + 55, b.y + 132, { steps: 8 });
      start = Date.now();
      await p.mouse.up();
      await p.locator("blockquote").waitFor();
      latency = Date.now() - start;
      assert.equal((await p.locator("blockquote").innerText()).trim(), "J");
    }
    console.log({
      latency,
      kib: await app.evaluate(({ app }) =>
        app
          .getAppMetrics()
          .reduce((sum, p) => sum + p.memory.workingSetSize, 0),
      ),
    });
  } finally {
    await app.close();
  }
}
