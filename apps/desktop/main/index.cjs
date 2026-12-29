const {
  app,
  BrowserWindow,
  WebContentsView,
  ipcMain,
  dialog,
  session,
} = require("electron");
const path = require("node:path");
const fs = require("node:fs/promises");
let win, browser;
const root = path.join(__dirname, "../../../");
app.whenReady().then(() => {
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    // Exercise the full reference layout even on smaller virtual CI displays.
    enableLargerThanScreen: process.env.GITHUB_ACTIONS === "true",
    title: "Intarsia",
    webPreferences: {
      preload: path.join(__dirname, "../preload/host.cjs"),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.setMenu(null);
  function bindCommands(wc) {
    wc.on("before-input-event", (event, key) => {
      if (
        key.type !== "keyDown" ||
        key.isComposing ||
        key.alt ||
        key.shift ||
        !(key.control || key.meta)
      )
        return;
      const name = key.key.toLowerCase();
      if (!["o", "l", "k"].includes(name)) return;
      event.preventDefault();
      win.webContents.focus();
      win.webContents.send("command", name);
    });
  }
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  const { DatabaseSync } = require("node:sqlite");
  const db = new DatabaseSync(
    path.join(app.getPath("userData"), "reader.sqlite"),
  );
  const version = db.prepare("PRAGMA user_version").get().user_version;
  if (version > 3) throw Error("新しいバージョンで開いてください");
  if (
    version < 3 &&
    db.prepare("SELECT 1 FROM sqlite_master WHERE name='records'").get()
  ) {
    const copy = "before-v3-" + require("node:crypto").randomUUID() + ".sqlite";
    db.prepare("VACUUM INTO ?").run(path.join(app.getPath("userData"), copy));
  }
  if (version < 2)
    db.exec(
      "BEGIN IMMEDIATE;CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY,value TEXT);CREATE TABLE IF NOT EXISTS invalid_layout(value TEXT);PRAGMA user_version=2;COMMIT",
    );
  const layout = db
    .prepare("SELECT value FROM records WHERE id='layout'")
    .get();
  if (layout) {
    let library = [];
    try {
      const state = JSON.parse(layout.value);
      if (Array.isArray(state?.docs))
        library = state.docs
          .filter(
            (d) =>
              d &&
              typeof d.name === "string" &&
              typeof d.id === "string" &&
              (!d.url
                ? /^[a-f0-9]{64}$/.test(d.id)
                : typeof d.url === "string" && /^https?:/.test(d.url)),
          )
          .map((d) => ({
            id: d.id,
            name: d.name,
            url: d.url,
            outline: Array.isArray(d.outline)
              ? d.outline.filter(
                  (o) =>
                    typeof o?.title === "string" && Number.isInteger(o.page),
                )
              : undefined,
            page: 1,
            zoom: 1,
          }));
      if (
        process.argv.includes("--reset-layout") ||
        library.length !== state.docs.length ||
        !Array.isArray(state.docs) ||
        state.docs.some(
          (d) =>
            !d ||
            typeof d.id !== "string" ||
            typeof d.name !== "string" ||
            !(d.zoom > 0) ||
            (d.outline &&
              (!Array.isArray(d.outline) ||
                d.outline.some(
                  (o) =>
                    typeof o?.title !== "string" || !Number.isInteger(o.page),
                ))),
        ) ||
        (state.selection &&
          (!state.selection.doc ||
            typeof state.selection.exact !== "string" ||
            (state.selection.rects &&
              Object.values(state.selection.rects).some(
                (list) => !Array.isArray(list),
              ))))
      )
        throw Error("layout");
    } catch {
      db.exec(
        "BEGIN;INSERT INTO invalid_layout SELECT value FROM records WHERE id='layout';DELETE FROM records WHERE id='layout';",
      );
      db.prepare("INSERT INTO records VALUES ('layout',?)").run(
        JSON.stringify({ docs: library, id: "", offset: 0 }),
      );
      db.exec("COMMIT");
    }
  }
  const anchors = require("./anchors.cjs");
  if (version < 3) anchors.migrate(db);
  db.exec("CREATE TABLE IF NOT EXISTS imported_pdfs(id TEXT PRIMARY KEY)");
  const dir = app.getPath("userData");
  ipcMain.handle("read", async (e, id) => {
    trusted(e);
    if (typeof id !== "string") throw Error("DENIED");
    if (/^[a-f0-9]{64}$/.test(id))
      return new Uint8Array(await fs.readFile(path.join(dir, id + ".pdf")));
    if (
      ![
        "layout",
        "notes",
        "turns",
        "widgets",
        "edges",
        "preferences",
        "catalog",
      ].includes(id)
    )
      throw Error("権限外の資料またはセッション");
    return JSON.parse(
      db.prepare("SELECT value FROM records WHERE id=?").get(id)?.value ??
        "null",
    );
  });
  let purging = false;
  ipcMain.handle("write", (e, id, value) => {
    if (purging) throw Error("削除中");
    trusted(e);
    if (
      ![
        "layout",
        "notes",
        "turns",
        "widgets",
        "edges",
        "preferences",
        "catalog",
      ].includes(id) ||
      typeof value !== "string" ||
      value.length > 32000000
    )
      throw Error("保存サイズ超過");
    anchors.write(db, id, value);
  });
  ipcMain.handle("backup", async (e) => {
    trusted(e);
    const result = await dialog.showOpenDialog(win, {
      properties: ["openDirectory", "createDirectory"],
    });
    if (result.canceled) return false;
    const dest = await fs.mkdtemp(path.join(result.filePaths[0], "Intarsia-"));
    db.prepare("VACUUM INTO ?").run(path.join(dest, "reader.sqlite"));
    const records = Object.fromEntries(
      db
        .prepare("SELECT * FROM records")
        .all()
        .map(({ id, value }) => [id, JSON.parse(value)]),
    );
    await fs.writeFile(
      path.join(dest, "records.json"),
      JSON.stringify(records, null, 2),
    );
    const { WidgetHistory } = await import(
      "../../../packages/widgets/revisions.mjs"
    );
    const figures = [];
    for (const widget of records.widgets || []) {
      const artifacts = [];
      for (const source of widget.versions) {
        try {
          artifacts.push((await new WidgetHistory().stage(source)).artifact);
        } catch {
          artifacts.push(null);
        }
      }
      figures.push({
        ...widget,
        artifacts,
        instances: (records.notes || [])
          .filter((n) => n.figure?.id === widget.id)
          .map((n) => n.figure),
      });
    }
    await fs.writeFile(
      path.join(dest, "figures.json"),
      JSON.stringify({ format: "intarsia-figures-v1", figures }),
    );
    const markdown = (records.notes || [])
      .filter((n) => !n.deleted)
      .map((n) =>
        [
          n.body,
          ...n.refs.map(
            (a) =>
              "> " +
              (a.excerpt || a.exact).replaceAll("\n", "\n> ") +
              "\n\n" +
              (a.url || a.doc.name) +
              (a.page ? " p." + a.page : ""),
          ),
        ].join("\n\n"),
      )
      .join("\n\n---\n\n");
    await fs.writeFile(path.join(dest, "notes.md"), markdown);
    for (const name of await fs.readdir(dir))
      if (/^[a-f0-9]{64}\.pdf$/.test(name))
        await fs.copyFile(path.join(dir, name), path.join(dest, name));
    return true;
  });
  ipcMain.handle("purge", async (e) => {
    trusted(e);
    if (task || purging) return false;
    const answer = await dialog.showMessageBox(win, {
      type: "warning",
      message: "このライブラリを完全に削除しますか？",
      detail:
        "資料の保存コピー、移行前の自動バックアップ、メモ、回答、図、設定を削除して終了します。原本、別のバックアップとWebサイトのデータは残ります。",
      buttons: ["取消", "完全に削除"],
      defaultId: 0,
      cancelId: 0,
    });
    if (answer.response !== 1 || task || purging) return false;
    purging = true;
    try {
      destroy();
      const ids = new Set(
        db
          .prepare(
            "SELECT id FROM imported_pdfs UNION SELECT documentId AS id FROM anchors",
          )
          .all()
          .map((r) => r.id),
      );
      for (const doc of JSON.parse(
        db.prepare("SELECT value FROM records WHERE id='layout'").get()
          ?.value || "{}",
      ).docs || [])
        ids.add(doc.id);
      const files = (await fs.readdir(dir)).filter(
        (n) => /^[a-f0-9]{64}\.pdf$/.test(n) && ids.has(n.slice(0, 64)),
      );
      for (const file of files) {
        const data = await fs.readFile(path.join(dir, file));
        if (
          require("node:crypto")
            .createHash("sha256")
            .update(data)
            .digest("hex") +
            ".pdf" ===
          file
        )
          await fs.unlink(path.join(dir, file));
      }
      for (const name of await fs.readdir(dir))
        if (/^before-v3-[a-f0-9-]{36}\.sqlite$/.test(name))
          await fs.unlink(path.join(dir, name));
      db.exec(
        "PRAGMA secure_delete=ON;BEGIN IMMEDIATE;DELETE FROM imported_pdfs;DELETE FROM anchors;DELETE FROM assets;DELETE FROM records;DELETE FROM invalid_layout;COMMIT;VACUUM",
      );
      win.destroy();
      return true;
    } catch (e) {
      purging = false;
      throw e;
    }
  });
  let preview, rendered, bridgeBundle, compiled;
  win.on("closed", () => {
    compiled = undefined;
    rendered = undefined;
    bridgeBundle = undefined;
    destroy();
  });
  function destroy() {
    if (preview && !preview.isDestroyed()) preview.destroy();
  }
  ipcMain.on("destroy", (e) => {
    trusted(e);
    destroy();
  });
  ipcMain.handle("controls", async (e, source, input, image) => {
    trusted(e);
    const frame =
      preview &&
      !preview.isDestroyed() &&
      preview.webContents.mainFrame.frames[0];
    if (
      !frame ||
      rendered?.source !== source ||
      rendered?.input !== input ||
      rendered?.image !== image
    )
      return null;
    const { values, keys } = await preview.webContents.executeJavaScript(
      "({values:window.figureState, keys:window.figureKeys})",
    );
    return Array.isArray(values) &&
      Array.isArray(keys) &&
      keys.length === values.length &&
      keys.every((key) => typeof key === "string" && key.length <= 128) &&
      values.length <= 64 &&
      values.every((v) => typeof v === "boolean" || Number.isFinite(v))
      ? { version: 1, values, keys }
      : null;
  });
  const figurePanes = new Map();
  const pendingPanes = new Map();
  ipcMain.handle(
    "preview",
    async (e, source, input, controls = [], image, pane) => {
      trusted(e);
      if (process.argv.includes("--safe-mode")) throw Error("拡張停止中");
      const ticket = Symbol();
      if (pane) {
        if (!/^figure:[0-9a-f-]{36}$/.test(pane)) throw Error("Invalid pane");
        pendingPanes.set(pane, ticket);
      }
      const { WidgetHistory, isolatedHtml } = await import(
        "../../../packages/widgets/revisions.mjs"
      );
      if (!compiled || compiled.source !== source)
        compiled = await new WidgetHistory().stage(source);
      const { artifact } = compiled;
      const partition = session.fromPartition("isolated-figure");
      partition.setPermissionRequestHandler((_w, _p, cb) => cb(false));
      partition.setPermissionCheckHandler(() => false);
      partition.webRequest.onBeforeRequest((d, cb) =>
        cb({ cancel: !d.url.startsWith("data:") }),
      );
      partition.removeAllListeners("will-download");
      partition.on("will-download", (e) => e.preventDefault());
      const webPreferences = {
        session: partition,
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        disableDialogs: true,
      };
      let w;
      if (pane) {
        if (pendingPanes.get(pane) !== ticket || win.isDestroyed()) return;
        pendingPanes.delete(pane);
        const old = figurePanes.get(pane);
        if (old) {
          win.contentView.removeChildView(old);
          old.webContents.close();
        }
        w = new WebContentsView({ webPreferences });
        w.setVisible(false);
        win.contentView.addChildView(w);
        figurePanes.set(pane, w);
      } else {
        destroy();
        w = preview = new BrowserWindow({
          parent: win,
          width: 900,
          height: 800,
          title: "図",
          webPreferences,
        });
        w.setMenu(null);
        rendered = { source, input, image };
      }
      const wc = w.webContents;
      wc.setWindowOpenHandler(() => ({ action: "deny" }));
      wc.on("will-navigate", (e) => e.preventDefault());
      wc.on("will-frame-navigate", (e) => e.preventDefault());
      wc.on("unresponsive", () => {
        if (!wc.isDestroyed()) wc.close();
      });
      const [client, host] = await (bridgeBundle ??= Promise.all(
        ["client", "host"].map((name) =>
          fs.readFile(path.join(root, "dist", "bridge", name + ".js"), "utf8"),
        ),
      ));
      const html = isolatedHtml(
        client + "\n;window.mountFigure(()=>{\n" + artifact + "\n});",
      );
      const script =
        "window.figureInput=" +
        JSON.stringify({ text: input, image: image ?? null, controls }) +
        ";window.figureHtml=" +
        JSON.stringify(html) +
        ";" +
        host;
      const wrapper =
        '<style>body{margin:0}iframe{border:none;width:100%;height:100%}</style><iframe sandbox="allow-scripts"></iframe><script>' +
        script.replace(/<\/script/gi, "<\\/script") +
        "</script>";
      if (wc.isDestroyed()) return;
      void wc
        .loadURL("data:text/html;charset=utf-8," + encodeURIComponent(wrapper))
        .catch(() => {});
    },
  );
  let task;
  ipcMain.handle("ask", async (e, text, images, receipt = false, scopeRefs) => {
    trusted(e);
    if (
      task ||
      typeof text !== "string" ||
      text.length > 150000 ||
      !Array.isArray(images) ||
      images.length > 4 ||
      images.some((x) => typeof x !== "string" || x.length > 4000000)
    )
      throw Error("送信できません");
    const ticket = (task = { cancelled: false, abort: new AbortController() });
    const event = (label) => {
      if (!win.isDestroyed() && task === ticket)
        win.webContents.send("agent-event", label);
    };
    event("接続中");
    let chunks = 0;
    try {
      const { connectAgent } = await import(
        "../../../packages/agent/client.mjs"
      );
      if (receipt && scopeRefs) {
        const { createScope } = await import(
          "../../../packages/agent/scope.mjs"
        );
        ticket.scope = await createScope(scopeRefs);
        if (ticket.cancelled) throw Error("停止しました");
      }
      const agent = (ticket.agent = await connectAgent(
        path.join(dir, "proposals"),
        () => {
          if (!chunks++) event("回答を受信中");
        },
        ticket.scope ? [ticket.scope.server] : [],
        undefined,
        event,
        ticket.abort.signal,
      ));
      if (ticket.cancelled) throw Error("停止しました");
      if (
        images.length &&
        !agent.capabilities.agentCapabilities.promptCapabilities.image
      )
        throw Error("画像非対応");
      if (receipt === "probe") return true;
      event("送信中");
      let digest;
      const answer = await agent.prompt(text, images, (blocks) => {
        if (receipt)
          digest = require("node:crypto")
            .createHash("sha256")
            .update(JSON.stringify(blocks))
            .digest("hex");
      });
      if (ticket.cancelled) throw Error("停止しました");
      return receipt
        ? {
            answer,
            digest,
            calls: ticket.scope?.calls,
            proposals: ticket.scope?.proposals,
          }
        : answer;
    } finally {
      event(ticket.cancelled ? "停止" : "接続終了");
      ticket.agent?.close();
      ticket.scope?.close();
      task = null;
    }
  });
  function stop() {
    if (task) {
      task.cancelled = true;
      if (!task.agent) task.abort.abort();
      task.scope?.close();
      task.scope = null;
      task.agent?.cancel().catch(() => {});
      task.agent?.close();
    }
  }
  ipcMain.on("stop", (e) => {
    trusted(e);
    stop();
  });
  const views = new Map();
  win.on("closed", () => {
    stop();
    for (const v of figurePanes.values())
      if (!v.webContents.isDestroyed()) v.webContents.close();
    figurePanes.clear();
    pendingPanes.clear();
    for (const view of views.values()) view.webContents.close();
    views.clear();
  });
  win.loadFile(path.join(root, "dist/index.html"), {
    hash: process.argv.includes("--headless-pdf") ? "headless" : "",
  });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  const trusted = (e) => {
    if (
      e.sender !== win.webContents ||
      e.senderFrame !== win.webContents.mainFrame
    )
      throw Error("DENIED");
  };
  ipcMain.handle("pdf:open", async (e) => {
    trusted(e);
    const result = await dialog.showOpenDialog(win, {
      filters: [{ name: "PDF", extensions: ["pdf"] }],
      properties: ["openFile"],
    });
    if (result.canceled) return null;
    const file = result.filePaths[0];
    if ((await fs.stat(file)).size > 100 * 1024 * 1024)
      throw Error("PDF exceeds 100 MB");
    const data = await fs.readFile(file);
    if (data.length > 100 * 1024 * 1024) throw Error("PDF exceeds 100 MB");
    return importPdf(path.basename(file), data);
  });
  ipcMain.handle("pdf:import", (e, name, bytes) => {
    trusted(e);
    if (
      typeof name !== "string" ||
      !(bytes instanceof Uint8Array) ||
      bytes.length > 100 * 1024 * 1024
    )
      throw Error("Invalid input");
    return importPdf(path.basename(name), Buffer.from(bytes));
  });
  async function importPdf(name, data) {
    if (!data.subarray(0, 1024).includes(Buffer.from("%PDF-")))
      throw Error("Invalid PDF");
    const id = require("node:crypto")
      .createHash("sha256")
      .update(data)
      .digest("hex");
    await fs.writeFile(path.join(dir, id + ".tmp"), data);
    await fs.rename(path.join(dir, id + ".tmp"), path.join(dir, id + ".pdf"));
    db.prepare("INSERT OR IGNORE INTO imported_pdfs VALUES(?)").run(id);
    return { id, name };
  }
  ipcMain.on("web:layout", (e, action, chapter) => {
    const browser = senderView(e.sender);
    if (
      !browser?.getVisible() ||
      e.sender !== browser.webContents ||
      e.senderFrame !== e.sender.mainFrame ||
      !["dismiss", "refresh"].includes(action)
    )
      return;
    win.webContents.send(
      "web-layout",
      [...views].find(([, v]) => v === browser)?.[0],
      action,
      Number.isInteger(chapter) && chapter > 0 && chapter <= 200 ? chapter : 1,
    );
  });
  ipcMain.handle("web:lines", async (e, id, url, refs) => {
    trusted(e);
    const browser = views.get(id);
    const wc = browser?.webContents;
    const current = () =>
      wc &&
      !wc.isDestroyed() &&
      browser?.getVisible() &&
      views.get(id) === browser &&
      browser.webContents === wc &&
      wc.getURL() === url;
    if (!current()) return [];
    const { resolveQuote } = await import(
      "../../../packages/reader-web/quote.mjs"
    );
    const body = await wc.executeJavaScriptInIsolatedWorld(1001, [
      { code: "document.body.textContent" },
    ]);
    if (!current()) return [];
    // Only numeric offsets enter the page. Do not send notes or saved excerpts.
    const offsets = refs
      .map((ref, index) => {
        const pos = resolveQuote(body, ref, ref);
        return pos.status === "resolved" ? [pos.start, index] : null;
      })
      .filter(Boolean)
      .sort((a, b) => a[0] - b[0]);
    if (!offsets.length) return [];
    const rows = await wc.executeJavaScriptInIsolatedWorld(1001, [
      {
        code: `(()=>{
      const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
      const result=[], range=new Range(), headings=Array.from(document.querySelectorAll("h1,h2,h3,h4,h5,h6"));
      if(document.body.textContent.length!==${body.length})return [];
      let n=walker.nextNode(),base=0;
      for(const [start,index] of ${JSON.stringify(offsets)}){
        while(n && base+n.length<=start){base+=n.length;n=walker.nextNode()}
        if(!n)break;
        range.setStart(n,start-base);range.setEnd(n,start-base+1);
        const box=range.getClientRects()[0];
        if(box?.height){
          const path=[];
          for(const h of headings){
            if(!(h.compareDocumentPosition(n)&Node.DOCUMENT_POSITION_FOLLOWING))continue;
            path.length=Number(h.tagName[1])-1;
            path.push(h.textContent.trim());
          }
          result[index]=[box.top,path.filter(Boolean)];
        }
      }
      return result;
    })()`,
      },
    ]);
    return current()
      ? rows.map((row, index) => {
          const path = refs[index].headingPath;
          return row &&
            (!path?.length || JSON.stringify(path) === JSON.stringify(row[1]))
            ? row[0]
            : null;
        })
      : [];
  });
  ipcMain.handle("web:scroll", async (e, url, y) => {
    trusted(e);
    const wc = browser?.webContents;
    if (!wc || wc.getURL() !== url) return 0;
    return wc.executeJavaScriptInIsolatedWorld(1001, [
      { code: Number.isFinite(y) ? `scrollTo(0,${y})` : "scrollY" },
    ]);
  });
  ipcMain.handle("reveal", async (e, a, focusOnly = false) => {
    trusted(e);
    if (!browser || browser.webContents.getURL() !== a.url) return false;
    const wc = browser.webContents;
    const body = await wc.executeJavaScript("document.body.textContent");
    const { resolveQuote } = await import(
      "../../../packages/reader-web/quote.mjs"
    );
    const pos = resolveQuote(body, a, a);
    if (
      pos.status !== "resolved" ||
      wc !== browser?.webContents ||
      wc.getURL() !== a.url
    )
      return false;
    return wc.executeJavaScript(`(()=>{
      const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),r=new Range()
      let n,k=0
      while(n=w.nextNode()){
        let stop=k+n.length
        if(k<=${pos.start}&&stop>${pos.start})r.setStart(n,${pos.start}-k)
        if(stop>=${pos.end}){r.setEnd(n,${pos.end}-k);
        if(r.toString()!==${JSON.stringify(a.exact)})return false
        const headings=${JSON.stringify(a.headingPath || [])}
        if(headings.length){
          const actual=[]
          for(const h of document.querySelectorAll('h1,h2,h3,h4,h5,h6')){
            if(!(h.compareDocumentPosition(r.startContainer)&Node.DOCUMENT_POSITION_FOLLOWING))continue
            actual.length=Number(h.tagName[1])-1;actual.push(h.textContent.trim())
          }
          if(JSON.stringify(actual.filter(Boolean))!==JSON.stringify(headings))return false
        }
        getSelection().removeAllRanges();getSelection().addRange(r);if(!${!!focusOnly})n.parentElement.scrollIntoView({block:'center'});return true}
        k=stop
      }
    })()`);
  });
  ipcMain.handle("headings", async (e, url, index) => {
    trusted(e);
    if (browser?.webContents.getURL() !== url) return [];
    if (Number.isInteger(index))
      return browser.webContents.executeJavaScript(
        "document.querySelectorAll('h1,h2,h3,h4,h5,h6')[" +
          index +
          "]?.scrollIntoView()",
      );
    return browser.webContents.executeJavaScript(
      "Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,h6')).slice(0,200).map((el,i)=>({title:el.innerText.slice(0,256),level:Number(el.tagName[1])-1,page:i+1}))",
    );
  });
  ipcMain.handle("capture", async (e, url) => {
    trusted(e);
    if (!browser?.getVisible() || browser.webContents.getURL() !== url)
      throw Error("hidden");
    const image = await browser.webContents.capturePage();
    if (browser.webContents.getURL() !== url) throw Error("changed");
    return image.toDataURL();
  });
  ipcMain.on("web:close", (e, id) => {
    trusted(e);
    pendingPanes.delete(id);
    const view = views.get(id) || figurePanes.get(id);
    if (!view) return;
    if (browser === view) browser = null;
    views.delete(id);
    figurePanes.delete(id);
    win.contentView.removeChildView(view);
    if (!view.webContents.isDestroyed()) view.webContents.close();
  });
  ipcMain.handle("web:open", async (e, url, id, auxiliary = false) => {
    trusted(e);
    const parsed = new URL(url);
    if (
      !["https:", "http:"].includes(parsed.protocol) ||
      parsed.username ||
      parsed.password
    )
      throw Error("DENIED");
    if (typeof id !== "string") throw Error("Invalid tab");
    if (auxiliary && !id.startsWith("pane:")) throw Error("Invalid pane");
    if (!auxiliary && browser && browser !== views.get(id)) {
      if (browser.webContents.isFocused()) win.webContents.focus();
      browser.setVisible(false);
    }
    let target = views.get(id);
    if (!target) {
      const partition = session.fromPartition("persist:reading");
      partition.setPermissionRequestHandler((_w, _p, cb) => cb(false));
      partition.setPermissionCheckHandler(() => false);
      if (!partition.listenerCount("will-download"))
        partition.on("will-download", (e) => e.preventDefault());
      const browser = (target = new WebContentsView({
        webPreferences: {
          session: partition,
          preload: path.join(__dirname, "../preload/web.cjs"),
          nodeIntegration: false,
          contextIsolation: true,
          sandbox: true,
        },
      }));
      bindCommands(browser.webContents);
      browser.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
      browser.webContents.on("will-navigate", (e, u) => {
        if (!/^https?:/.test(u)) e.preventDefault();
      });
      browser.setVisible(false);
      views.set(id, browser);
      const view = browser;
      for (const event of ["did-navigate", "did-navigate-in-page"])
        browser.webContents.on(
          event,
          () =>
            !win.isDestroyed() &&
            win.webContents.send("location", view.webContents.getURL(), id),
        );
      win.contentView.addChildView(browser);
    }
    if (!auxiliary) browser = target;
    const wc = target.webContents;
    if (
      wc.getURL() !== parsed.href ||
      wc.isCrashed() ||
      wc.getURL().startsWith("chrome-error:")
    )
      await wc.loadURL(parsed.href);
    return wc.getTitle();
  });
  ipcMain.on("web:bounds", (e, b, pane) => {
    trusted(e);
    const browser = pane
      ? views.get(pane) || figurePanes.get(pane)
      : globalView();
    if (!browser || browser.webContents.isDestroyed()) return;
    if (b && (pane ? b.id !== pane : views.get(b.id) !== browser)) return;
    if (!b) {
      if (browser.webContents.isFocused()) win.webContents.focus();
      browser.setVisible(false);
      return;
    }
    const { width, height } = win.getContentBounds();
    if (![b.x, b.y, b.width, b.height].every(Number.isFinite)) return;
    browser.setBounds({
      x: Math.max(0, Math.round(b.x)),
      y: Math.max(0, Math.round(b.y)),
      width: Math.max(0, Math.min(width, Math.round(b.width))),
      height: Math.max(0, Math.min(height, Math.round(b.height))),
    });
    browser.setVisible(true);
  });
  function globalView() {
    return browser;
  }
  function senderView(sender) {
    return [...views.values()].find((v) => v.webContents === sender);
  }
  ipcMain.on("web:link", (event, url, pdf) => {
    const browser = senderView(event.sender);
    if (
      !browser?.getVisible() ||
      browser.webContents !== event.sender ||
      event.senderFrame !== event.sender.mainFrame
    )
      return;
    const u = URL.parse(url);
    if (
      u &&
      ["http:", "https:"].includes(u.protocol) &&
      !u.username &&
      !u.password
    )
      win.webContents.send("link", u.href, pdf);
  });
  ipcMain.handle("pdf:fetch", async (event, url) => {
    trusted(event);
    const u = new URL(url);
    if (!["http:", "https:"].includes(u.protocol) || u.username || u.password)
      throw Error("DENIED");
    const response = await fetch(u, {
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw Error("HTTP " + response.status);
    let size = 0;
    const chunks = [];
    for await (const chunk of response.body) {
      if ((size += chunk.length) > 100 * 1024 * 1024)
        throw Error("PDF exceeds 100 MB");
      chunks.push(chunk);
    }
    return importPdf(
      path.basename(decodeURIComponent(u.pathname)) || "document.pdf",
      Buffer.concat(chunks),
    );
  });
  ipcMain.on("web:selection", (e, s) => {
    const browser = senderView(e.sender);
    if (
      !browser?.getVisible() ||
      e.sender !== browser?.webContents ||
      e.senderFrame !== browser.webContents.mainFrame
    )
      return;
    if (typeof s?.exact !== "string" || s.exact.length > 16000) return;
    win.webContents.send("selection", {
      ...s,
      bodyHash: require("node:crypto")
        .createHash("sha256")
        .update(s.body || "")
        .digest("hex"),
      body: undefined,
      tab: [...views].find(([, v]) => v === browser)?.[0],
      url: e.sender.getURL(),
      kind: "web",
    });
  });
  ipcMain.handle("web:navigate", (e, action, pane) => {
    trusted(e);
    const browser = pane ? views.get(pane) : globalView();
    if (!browser) return;
    if (action.startsWith("find:") && action.length > 5)
      browser.webContents.findInPage(action.slice(5));
    if (action === "reload") browser.webContents.reload();
    if (action === "back" && browser.webContents.navigationHistory.canGoBack())
      browser.webContents.navigationHistory.goBack();
    if (
      action === "forward" &&
      browser.webContents.navigationHistory.canGoForward()
    )
      browser.webContents.navigationHistory.goForward();
  });
});
app.on("window-all-closed", () => app.quit());
