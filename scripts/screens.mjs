import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";

export async function targets(p, state) {
  const result = await p.evaluate(() => {
    // PDF link hit areas follow the source rectangle at the current zoom.
    const nodes = [...document.querySelectorAll("button:not(.internal), input, textarea, select, summary, [role=button]")];
    const small = [];
    let count = 0;
    for (const el of nodes) {
      const target = el.matches("input[type=checkbox]") ? el.closest("label") || el : el;
      if (!target.checkVisibility()) continue;
      const {width, height} = target.getBoundingClientRect();
      if (!width || !height) continue;
      count++;
      if (width < 28 || height < 28)
        small.push([el.tagName, el.title || el.ariaLabel || el.textContent.slice(0, 20), width, height]);
    }
    return {count, small};
  });
  console.log(state, result.count, "targets", result.small);
  assert.deepEqual(result.small, [], state);
}
export async function screens(app, p, state) {
  if (!process.argv.includes("--screens")) return;
  await mkdir(".local/screens", { recursive: true });
  const win = await app.browserWindow(p);
  const original = await win.evaluate((w) => w.getContentSize());
  for (const [width, height] of [
    [1440, 900],
    [1024, 768],
  ]) {
    await win.evaluate((w, [a, b]) => w.setContentSize(a, b), [width, height]);
    for (const colorScheme of ["light", "dark"]) {
      await p.emulateMedia({ colorScheme });
      await p.waitForTimeout(160);
      await targets(p, [state, width, colorScheme].join("-"));
      if (
        ["article", "translation", "missing", "alignment", "stacked"].includes(
          state,
        ) &&
        process.platform === "win32"
      ) {
        // page.screenshot omits Electron's separate WebContentsView.
        const png = await app.evaluate(
          async ({ BrowserWindow, desktopCapturer }) => {
            const host = BrowserWindow.getAllWindows()[0];
            const [width, height] = host.getSize();
            const windows = await desktopCapturer.getSources({
              types: ["window"],
              thumbnailSize: { width, height },
            });
            const source = windows.find(
              (w) => w.id === host.getMediaSourceId(),
            );
            return source?.thumbnail.toPNG().toString("base64");
          },
        );
        if (png)
          await (
            await import("node:fs/promises")
          ).writeFile(
            `.local/screens/full-${state}-${width}-${colorScheme}.png`,
            Buffer.from(png, "base64"),
          );
      }
      if (state === "article") {
        const bytes = await app.evaluate(async ({ webContents }) =>
          (
            await webContents
              .getAllWebContents()
              .find((w) => w.getURL().startsWith("http://127.0.0.1:"))
              .capturePage()
          )
            .toPNG()
            .toString("base64"),
        );
        await (
          await import("node:fs/promises")
        ).writeFile(
          ".local/screens/web-" + width + "-" + colorScheme + ".png",
          Buffer.from(bytes, "base64"),
        );
      }
      await p.screenshot({
        path:
          ".local/screens/" + state + "-" + width + "-" + colorScheme + ".png",
      });
    }
  }
  await p.emulateMedia({ colorScheme: "light" });
  await win.evaluate((w, [a, b]) => w.setContentSize(a, b), original);
}
// Electron can clamp the native window to the runner's physical display.
// Keep the renderer's CSS viewport deterministic for multi-pane tests.
export async function referenceViewport(p, width = 1440, height = 900) {
  if (await p.evaluate(([w,h]) => innerWidth === w && innerHeight === h, [width,height])) return;
  const session = await p.context().newCDPSession(p);
  await session.send("Emulation.setDeviceMetricsOverride", {
    width, height, deviceScaleFactor: await p.evaluate(() => devicePixelRatio), mobile: false,
  });
  await p.waitForFunction(([w,h]) => innerWidth === w && innerHeight === h, [width,height]);
}
