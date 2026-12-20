import React, { useState } from "react";
type Entry = {
  title: string;
  doi?: string;
  url?: string;
  zotero?: string;
  key: string;
  collection?: string;
};
let initial: Entry[] = (await window.host.read("catalog")) || [];
export function Catalog({
  query,
  open,
}: {
  query: string;
  open: (doc: any) => void;
}) {
  const [list, set] = useState(initial),
    [input, type] = useState(""),
    [group, assign] = useState(""),
    [expanded, show] = useState(false),
    [status, report] = useState("");
  async function register(text: string) {
    try {
      report("読込中");
      if (text.length > 2000000) throw Error();
      const worker = new Worker(
        new URL("./catalog.worker.js", import.meta.url),
        { type: "module" },
      );
      const rows = await new Promise<Entry[]>((resolve, reject) => {
        const timer = setTimeout(() => reject(Error()), 6000);
        worker.onmessage = (e) => {
          clearTimeout(timer);
          e.data ? resolve(e.data) : reject(Error());
        };
        worker.onerror = reject;
        worker.postMessage(text);
      }).finally(() => worker.terminate());
      const next = new Map(initial.map((x) => [x.key, x]));
      for (const r of rows)
        next.set(r.key, {
          ...r,
          collection: group || next.get(r.key)?.collection,
        });
      const items = Array.from(next.values());
      await window.host.write("catalog", items);
      initial = items;
      set(items);
      type("");
      report(rows.length + "件を登録");
    } catch {
      report("書誌情報を読み込めません");
    }
  }
  return (
    <div className="catalog">
      <button aria-expanded={expanded} onClick={() => show(!expanded)}>
        文献登録
      </button>
      {expanded && (
        <div>
          <textarea
            style={{ minHeight: 76 }}
            aria-label="書誌情報"
            placeholder="URL・DOI・BibTeX・Zotero JSON"
            value={input}
            onChange={(e) => type(e.target.value)}
          />
          <input
            placeholder="登録先コレクション"
            value={group}
            onChange={(e) => assign(e.target.value)}
          />
          <input
            disabled={status === "読込中"}
            type="file"
            aria-label="書誌ファイル"
            accept=".bib,.json"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (file && file.size <= 2000000)
                await register(await file.text());
              else report("2MBまで");
            }}
          />
          <button
            disabled={status === "読込中"}
            onClick={() => register(input)}
          >
            登録
          </button>
          <small>{status}</small>
        </div>
      )}
      {list
        .filter((r) =>
          [r.title, r.doi, r.collection]
            .join(" ")
            .toLowerCase()
            .includes(query.toLowerCase()),
        )
        .map((r) => (
          <div key={r.key}>
            <button
              disabled={!r.url}
              onClick={() =>
                open({
                  id: crypto.randomUUID(),
                  url: r.url,
                  name: r.title,
                  sourceUrl: r.url,
                  collection: r.collection,
                  zoom: 1,
                  page: 1,
                })
              }
            >
              {r.title}
            </button>
            {r.zotero && (
              <button
                title={r.zotero}
                onClick={() => navigator.clipboard.writeText(r.zotero!)}
              >
                Zoteroリンクをコピー
              </button>
            )}
          </div>
        ))}
    </div>
  );
}
