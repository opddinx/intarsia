import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight, RotateCw } from "lucide-react";
import {
  createDockview,
  themeDark,
  themeLight,
  type DockviewApi,
} from "dockview";
import "dockview/dist/styles/dockview.css";
import { HeadlessPdf } from "./HeadlessPdf";

type Source = { id: string; name: string; url?: string; rotation?: number };
type Pick = (key: string, doc: Source, value: any) => void;
const host = window.host;
type Figure = {
  id: string;
  versions: string[];
  index: number;
  input: string;
  ref?: { image?: string };
};

// Native views are siblings of Chromium, not DOM descendants. Hide them while
// dragging and when tabs are detached, including moves without a resize.
export function WebPane({
  doc,
  pane,
  hidden,
  pick,
  save,
  figure,
}: {
  doc: Source;
  pane: string;
  hidden: boolean;
  pick: Pick;
  save?: (url: string) => void;
  figure?: Figure;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState(doc.url!);
  const [address, edit] = useState(doc.url || "");
  const [search, find] = useState(false);
  const [retry, reload] = useState(0);
  const [failed, fail] = useState(false);
  const latest = useRef({ pick, doc, save, hidden });
  latest.current = { pick, doc, save, hidden };
  useEffect(() => {
    let alive = true,
      ready = false,
      previous = "";
    const off = host.onSelection((s: any) => {
      if (s.tab === pane)
        latest.current.pick(pane, { ...latest.current.doc, url: s.url }, s);
    });
    const location = host.location((href: string, id: string) => {
      if (id === pane && /^https?:/.test(href)) {
        setUrl(href);
        edit(href);
        latest.current.save?.(href);
      }
    });
    const sync = () => {
      const el = frame.current;
      if (!el || !ready) return;
      const { x, y, width, height } = el.getBoundingClientRect();
      const b =
        !latest.current.hidden &&
        width &&
        height &&
        el.isConnected &&
        !document.querySelector("dialog[open]") &&
        !document.body.hasAttribute("data-moving")
          ? { id: pane, x, y, width, height }
          : null;
      const key = JSON.stringify(b);
      if (key !== previous) {
        previous = key;
        host.bounds(b, pane);
      }
    };
    const timer = setInterval(sync, 100);
    const observer = new ResizeObserver(sync);
    observer.observe(frame.current!);
    window.addEventListener("dragstart", sync);
    fail(false);
    const opening = figure
      ? host.dockFigure(
          figure.versions[figure.index],
          figure.input,
          figure.ref?.image,
          pane,
        )
      : host.openWeb(url, pane, true);
    opening
      .then(() => {
        if (alive) {
          ready = true;
          sync();
        }
      })
      .catch(() => {
        if (alive) fail(true);
      });
    return () => {
      alive = false;
      off();
      location();
      clearInterval(timer);
      observer.disconnect();
      window.removeEventListener("dragstart", sync);
      host.closeWeb(pane);
    };
  }, [pane, retry, figure?.index]);
  return (
    <div className="webPane">
      {!figure && (
        <div className="paneTools">
          {["back", "forward", "reload"].map((a, i) => (
            <button
              key={a}
              aria-label={["前へ", "次へ", "再読み込み"][i]}
              onClick={() => host.navigate(a, pane)}
            >
              {i === 0 ? (
                <ArrowLeft />
              ) : i === 1 ? (
                <ArrowRight />
              ) : (
                <RotateCw />
              )}
            </button>
          ))}
          <input
            aria-label="パネルのURL"
            type="url"
            value={address}
            title={url}
            onChange={(e) => edit(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") edit(url);
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                try {
                  const next = new URL(address);
                  if (
                    !/^https?:$/.test(next.protocol) ||
                    next.username ||
                    next.password
                  )
                    throw Error();
                  setUrl(next.href);
                  reload((n) => n + 1);
                } catch {
                  edit(url);
                }
              }
            }}
          />
          <button aria-pressed={search} onClick={() => find(!search)}>
            検索
          </button>
        </div>
      )}
      {search && (
        <input
          aria-label="パネル内検索"
          autoFocus
          onKeyDown={(e) => {
            if (e.key === "Escape") find(false);
            if (e.key === "Enter" && !e.nativeEvent.isComposing)
              host.navigate("find:" + e.currentTarget.value, pane);
          }}
        />
      )}
      <div ref={frame} data-web-pane={pane} className="webFrame">
        {failed && <button onClick={() => reload(retry + 1)}>再試行</button>}
      </div>
    </div>
  );
}

function PdfPane({
  doc,
  pick,
  pane,
  offset,
  save,
}: {
  doc: Source;
  pick: Pick;
  pane: string;
  offset: number;
  save: (y: number) => void;
}) {
  const [src, set] = useState("");
  useEffect(() => {
    let alive = true,
      url = "";
    host
      .read(doc.id)
      .then((bytes: Uint8Array<ArrayBuffer>) => {
        if (alive)
          set(
            (url = URL.createObjectURL(
              new Blob([bytes], { type: "application/pdf" }),
            )),
          );
      })
      .catch(() => {
        if (alive) set("error");
      });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [doc.id]);
  if (src === "error") return <p>PDFを開けません</p>;
  return (
    <div
      className="reader"
      onScrollCapture={(e) => {
        const el = e.target as HTMLElement;
        if (el.matches("[data-viewport]")) save(el.scrollTop);
      }}
    >
      {src && (
        <HeadlessPdf
          src={src}
          restoreY={offset}
          zoom={0.85}
          rotation={doc.rotation || 0}
          crop={false}
          select={(s) => pick(pane, doc, s)}
        />
      )}
    </div>
  );
}

type Props = {
  enabled: boolean;
  docs: Source[];
  figures: Figure[];
  current?: Source;
  children: React.ReactNode;
  hidden: boolean;
  pick: Pick;
  onExit: () => void;
  initial: any;
  save: (value: any) => void;
  notes: { id: string; body: string }[];
  edit: (id: string, text: string) => void;
  onLayout: () => void;
};
type Slot = { el: HTMLDivElement; id: string; source: string };
export function Workspace(props: Props) {
  if (!props.enabled) return <>{props.children}</>;
  return <Dock {...props} />;
}
function Dock(props: Props) {
  const root = useRef<HTMLDivElement>(null);
  const api = useRef<DockviewApi | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const [primary] = useState(() => document.createElement("div"));
  const [slots, setSlots] = useState<Slot[]>([]);
  const [source, choose] = useState(props.current?.id || "");
  const [dest, target] = useState("primary");
  const [direction, place] = useState("right");
  const [dark, theme] = useState(
    matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const offsets = useRef({ ...props.initial?.offsets });
  const urls = useRef({ ...props.initial?.urls });
  const timer = useRef(0);
  function persist() {
    const dock = api.current;
    if (!dock || !dock.getPanel("primary")) return;
    // Dockview may reuse its panels map while the grid is a snapshot.
    // Keep membership and geometry from the same layout event.
    latest.current.save(
      structuredClone({
        tree: dock.toJSON(),
        offsets: offsets.current,
        urls: urls.current,
      }),
    );
  }
  function changed() {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(persist, 120);
    latest.current.onLayout();
  }
  function maximize() {
    const panel = api.current?.activePanel?.api;
    if (panel?.isMaximized()) panel.exitMaximized();
    else panel?.maximize();
    changed();
  }
  useLayoutEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const update = () => {
      theme(media.matches);
      api.current?.updateOptions({
        theme: media.matches ? themeDark : themeLight,
      });
    };
    media.addEventListener("change", update);
    primary.className = "dockSlot";
    let disposed = false;
    const dock = (api.current = createDockview(root.current!, {
      theme: media.matches ? themeDark : themeLight,
      createComponent({ id }) {
        const el = id === "primary" ? primary : document.createElement("div");
        el.className = "dockSlot";
        return {
          element: el,
          init({ params }) {
            if (el !== primary)
              setSlots((old) => [
                ...old.filter((x) => x.id !== id),
                { id, el, source: params.source },
              ]);
          },
          dispose() {
            if (!disposed) setSlots((old) => old.filter((x) => x.el !== el));
          },
        };
      },
    }));
    const reset = () => {
      dock.clear();
      dock.addPanel({ id: "primary", component: "reader", title: "主画面" });
    };
    try {
      if (props.initial?.tree) dock.fromJSON(props.initial.tree);
      if (!dock.getPanel("primary")) reset();
    } catch (error) {
      console.warn("配置を復元できません", error);
      reset();
    }
    dock.onDidLayoutChange(({ reasons }) => {
      changed();
      if (!disposed && reasons.has("structure")) persist();
    });
    dock.onDidRemovePanel((p) => {
      if (p.id === "primary" && !disposed) latest.current.onExit();
      delete offsets.current[p.id];
      delete urls.current[p.id];
    });
    const moving = () => {
      document.body.setAttribute("data-moving", "");
      latest.current.onLayout();
    };
    const done = () => {
      document.body.removeAttribute("data-moving");
      changed();
    };
    dock.onWillDragPanel(moving);
    dock.onWillDragGroup(moving);
    window.addEventListener("dragend", done, true);
    window.addEventListener("drop", done, true);
    changed();
    return () => {
      disposed = true;
      persist();
      clearTimeout(timer.current);
      window.removeEventListener("dragend", done, true);
      window.removeEventListener("drop", done, true);
      document.body.removeAttribute("data-moving");
      media.removeEventListener("change", update);
      api.current = null;
      dock.dispose();
    };
  }, []);
  const label = (id: string) =>
    props.docs.find((d) => d.id === id)?.name ||
    props.notes.find((n) => "note:" + n.id === id)?.body.slice(0, 22) ||
    (id.startsWith("figure:")
      ? "図 " + (1 + props.figures.findIndex((f) => "figure:" + f.id === id))
      : "メモ");
  function arrange(move: boolean) {
    const dock = api.current!;
    const ref = dock.getPanel(dest) || dock.getPanel("primary")!;
    if (move) {
      const active = dock.activePanel;
      const positions = {
        within: "center",
        above: "top",
        below: "bottom",
        left: "left",
        right: "right",
      } as const;
      if (active && active !== ref)
        active.api.moveTo({
          group: ref.group,
          position: positions[direction as keyof typeof positions],
        });
    } else if (source)
      dock.addPanel({
        id: crypto.randomUUID(),
        component: "reader",
        title: label(source),
        params: { source },
        position: { referencePanel: ref, direction: direction as any },
      });
    changed();
    persist();
  }
  return (
    <div className="workspace">
      <div
        id="placement"
        className="paneTools"
        role="group"
        aria-label="パネル配置"
      >
        <span>対象</span>
        <select
          aria-label="追加するパネル"
          value={source}
          onChange={(e) => choose(e.target.value)}
        >
          {props.docs.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
          {props.notes.map((n) => (
            <option key={n.id} value={"note:" + n.id}>
              メモ · {label("note:" + n.id)}
            </option>
          ))}
          {props.figures.map((f, i) => (
            <option key={f.id} value={"figure:" + f.id}>
              図 {i + 1}
            </option>
          ))}
        </select>
        <span>基準</span>
        <select
          aria-label="配置の基準"
          value={dest}
          onChange={(e) => target(e.target.value)}
        >
          <option value="primary">主画面</option>
          {slots.map((s, i) => (
            <option value={s.id} key={s.id}>
              {i + 1} · {label(s.source)}
            </option>
          ))}
        </select>
        <select
          aria-label="配置先"
          value={direction}
          onChange={(e) => place(e.target.value)}
        >
          {Object.entries({
            left: "左",
            right: "右",
            above: "上",
            below: "下",
            within: "タブ",
          }).map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </select>
        <button onClick={() => arrange(false)}>追加</button>
        <button onClick={() => arrange(true)}>移動</button>
        <button onClick={maximize}>最大化・復帰</button>
        <button
          onClick={() => {
            const dock = api.current!;
            for (const panel of [...dock.panels])
              if (panel.id !== "primary") panel.api.close();
            dock.getPanel("primary")?.api.exitMaximized();
            target("primary");
            persist();
            changed();
          }}
        >
          配置をリセット
        </button>
      </div>
      <div
        className={"dockRoot dockview-theme-" + (dark ? "dark" : "light")}
        ref={root}
        onDoubleClick={(e) => {
          if ((e.target as Element).closest(".dv-tab")) maximize();
        }}
      />
      {createPortal(props.children, primary)}
      {slots.map(({ id, el, source }) => {
        const doc = props.docs.find((d) => d.id === source);
        const note = props.notes.find((n) => "note:" + n.id === source);
        const figure = props.figures.find((f) => "figure:" + f.id === source);
        const pane = "pane:" + id;
        return createPortal(
          note ? (
            <textarea
              aria-label="パネルのメモ"
              value={note.body}
              onChange={(e) => props.edit(note.id, e.target.value)}
            />
          ) : figure ? (
            <WebPane
              doc={{ id: figure.id, name: "図" }}
              pane={"figure:" + id}
              hidden={props.hidden}
              pick={props.pick}
              figure={figure}
            />
          ) : !doc ? (
            <p>資料がありません</p>
          ) : doc.url ? (
            <WebPane
              doc={{ ...doc, url: urls.current[id] || doc.url }}
              pane={pane}
              hidden={props.hidden}
              pick={props.pick}
              save={(url) => {
                urls.current[id] = url;
                changed();
              }}
            />
          ) : (
            <PdfPane
              doc={doc}
              pane={pane}
              pick={props.pick}
              offset={offsets.current[id]}
              save={(y) => {
                offsets.current[id] = y;
                changed();
              }}
            />
          ),
          el,
          id,
        );
      })}
    </div>
  );
}
