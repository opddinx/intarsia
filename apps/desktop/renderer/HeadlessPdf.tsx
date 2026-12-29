import { Rotate, RotatePluginPackage } from "@embedpdf/plugin-rotate/react";
import { transformRect } from "@embedpdf/models";
import {
  PagePointerProvider,
  GlobalPointerProvider,
} from "@embedpdf/plugin-interaction-manager/react";
import React, { useMemo } from "react";
import { createPluginRegistration as plugin } from "@embedpdf/core";
import { EmbedPDF } from "@embedpdf/core/react";
import type { createPdfiumEngine } from "@embedpdf/engines/pdfium-direct-engine";
import {
  DocumentManagerPluginPackage,
  DocumentContent,
} from "@embedpdf/plugin-document-manager/react";
import {
  ViewportPluginPackage,
  Viewport,
} from "@embedpdf/plugin-viewport/react";
import { ScrollPluginPackage, Scroller } from "@embedpdf/plugin-scroll/react";
import {
  RenderPluginPackage,
  RenderLayer,
} from "@embedpdf/plugin-render/react";
import { InteractionManagerPluginPackage } from "@embedpdf/plugin-interaction-manager/react";
import {
  SelectionPluginPackage,
  SelectionLayer,
} from "@embedpdf/plugin-selection/react";
import wasmUrl from "@embedpdf/pdfium/pdfium.wasm?url";
function Crop({
  select,
  page,
  zoom,
}: {
  select: (s: object) => void;
  page: number;
  zoom: number;
}) {
  const start = React.useRef([0, 0]);
  const box = React.useRef<HTMLDivElement>(null);
  function localPoint(e: React.PointerEvent<HTMLDivElement>) {
    const node = e.currentTarget;
    const r = node.getBoundingClientRect();
    const layer = node.closest("[data-page]")!.parentElement!;
    const matrix = new DOMMatrixReadOnly(getComputedStyle(layer).transform);
    const x = Math.max(0, Math.min(r.width, e.clientX - r.left));
    const y = Math.max(0, Math.min(r.height, e.clientY - r.top));
    const point = matrix.inverse().transformPoint(new DOMPoint(x, y));
    return [point.x, point.y];
  }
  function bounds(e: React.PointerEvent<HTMLDivElement>) {
    const [x, y] = localPoint(e);
    const [a, b] = start.current;
    return {
      left: Math.min(a, x),
      top: Math.min(b, y),
      width: Math.abs(x - a),
      height: Math.abs(y - b),
    };
  }
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 10,
        cursor: "crosshair",
        touchAction: "none",
      }}
      onPointerDown={(e) => {
        e.stopPropagation();
        start.current = localPoint(e);
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const { left, top, width, height } = bounds(e);
        Object.assign(box.current!.style, {
          left: left + "px",
          top: top + "px",
          width: width + "px",
          height: height + "px",
          display: "block",
        });
      }}
      onPointerUp={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        box.current!.style.display = "none";
        const img = e.currentTarget.parentElement?.querySelector("img");
        const { left, top, width, height } = bounds(e);
        if (!img?.naturalWidth || width < 3 || height < 3) return;
        const c = document.createElement("canvas");
        const sx = img.naturalWidth / e.currentTarget.clientWidth,
          sy = img.naturalHeight / e.currentTarget.clientHeight;
        const x0 = Math.ceil(left * sx),
          y0 = Math.ceil(top * sy);
        c.width = Math.max(0, Math.floor((left + width) * sx) - x0);
        c.height = Math.max(0, Math.floor((top + height) * sy) - y0);
        if (!c.width || !c.height) return;
        c.getContext("2d")!.drawImage(
          img,
          x0,
          y0,
          c.width,
          c.height,
          0,
          0,
          c.width,
          c.height,
        );
        select({
          page,
          exact: "",
          image: c.toDataURL(),
          rects: {
            [page - 1]: [
              {
                x: left / zoom,
                y: top / zoom,
                width: width / zoom,
                height: height / zoom,
              },
            ],
          },
        });
      }}
    >
      <div
        ref={box}
        style={{
          display: "none",
          position: "absolute",
          pointerEvents: "none",
          background: "#17665e22",
          outline: "1px solid #17665e",
        }}
      />
    </div>
  );
}
export function HeadlessPdf({
  rotation,
  marks,
  annotations = [],
  lineRefs = [],
  tools,
  go,
  hit,
  onPage,
  restoreY,
  outline,
  jump,
  src,
  zoom,
  select,
  crop,
}: {
  tools?: React.MutableRefObject<any>;
  go?: (page: number) => void;
  hit?: any;
  onPage?: (page: number, total: number) => void;
  outline?: (items: any[]) => void;
  jump?: React.MutableRefObject<any>;
  restoreY?: number;
  rotation: number;
  lineRefs?: { id: string; rects?: Record<number, any[]> }[];
  annotations?: {
    page: number;
    y: number;
    selected?: boolean;
    label: string;
    open: () => void;
  }[];
  marks?: Record<number, any[]>;
  crop: boolean;
  src: string;
  zoom: number;
  select: (s: object) => void;
}) {
  const slot = React.useId();
  // A tab can close before WASM finishes loading. The SDK 2.15.1 hook
  // only tears down an engine already assigned at unmount.
  type Engine = Awaited<ReturnType<typeof createPdfiumEngine>>;
  const [engine, setEngine] = React.useState<Engine>();
  const [error, setError] = React.useState<Error>();
  React.useEffect(() => {
    let closed = false,
      owned: Engine | undefined;
    const dispose = async (value: Engine) => {
      try {
        await value.closeAllDocuments().toPromise();
      } finally {
        value.destroy();
      }
    };
    import("@embedpdf/engines/pdfium-direct-engine")
      .then(async (sdk) => {
        if (closed) return;
        const value = await sdk.createPdfiumEngine(wasmUrl, {
          fontFallback: null,
          encoderPoolSize: 1,
        });
        if (closed) return dispose(value);
        owned = value;
        setEngine(value);
      })
      .catch((e) => {
        if (!closed) setError(e);
      });
    return () => {
      closed = true;
      if (owned) void dispose(owned).catch(console.warn);
    };
  }, []);
  const initialY = React.useRef(restoreY);
  React.useEffect(() => {
    const target = initialY.current;
    if (!engine || !target) return;
    const root = document.getElementById(slot);
    let tries = 0,
      stable = 0;
    const stop = () => {
      clearInterval(timer);
      for (const event of ["pointerdown", "wheel", "keydown"])
        root?.removeEventListener(event, stop, true);
    };
    const timer = setInterval(() => {
      if (++tries > 100) return stop();
      const node = root?.querySelector("[data-viewport]");
      if (!node || !root?.querySelector("[data-page]") || !node.clientHeight)
        return;
      const y = Math.min(target, node.scrollHeight - node.clientHeight);
      if (y <= 0) return;
      if (Math.abs(node.scrollTop - y) >= 1) {
        stable = 0;
        node.scrollTop = y;
      } else if (++stable >= 4) stop();
    }, 50);
    for (const event of ["pointerdown", "wheel", "keydown"])
      root?.addEventListener(event, stop, true);
    return stop;
  }, [slot, engine]);
  const alive = React.useRef(true);
  React.useEffect(
    () => () => {
      alive.current = false;
      if (jump) jump.current = null;
      if (tools) tools.current = null;
    },
    [],
  );
  const dragging = React.useRef(false),
    pending = React.useRef<null | (() => void)>(null);
  React.useEffect(() => {
    function finish() {
      dragging.current = false;
      pending.current?.();
      pending.current = null;
    }
    function cancel() {
      pending.current = null;
      dragging.current = false;
    }
    window.addEventListener("pointerup", finish, true);
    window.addEventListener("pointercancel", cancel, true);
    return () => {
      window.removeEventListener("pointerup", finish, true);
      window.removeEventListener("pointercancel", cancel, true);
    };
  }, []);
  const [pages, setPages] = React.useState<any>(null);
  const selection = React.useRef<any>(null);
  const cropping = React.useRef(crop);
  cropping.current = crop;
  const plugins = useMemo(
    () => [
      plugin(DocumentManagerPluginPackage, {
        initialDocuments: [
          { rotation, scale: zoom, url: src, documentId: "reader" },
        ],
      }),
      plugin(ViewportPluginPackage, { viewportGap: 24 }),
      plugin(ScrollPluginPackage, { defaultPageGap: 16 / zoom }),
      plugin(RotatePluginPackage, { defaultRotation: rotation }),
      plugin(RenderPluginPackage),
      plugin(InteractionManagerPluginPackage),
      plugin(SelectionPluginPackage),
    ],
    [src, zoom, rotation],
  );
  if (error) return <p role="alert">{error.message}</p>;
  if (!engine) return null;
  return (
    <div id={slot} style={{ height: "100%" }}>
      <EmbedPDF
        onInitialized={async (registry) => {
          if (onPage)
            registry
              .getPlugin("scroll")
              ?.provides?.()
              .onPageChange(({ pageNumber, totalPages }: any) => {
                if (alive.current) onPage(pageNumber, totalPages);
              });
          if (jump)
            jump.current = (pageNumber: number) =>
              registry
                .getPlugin("scroll")
                ?.provides?.()
                .forDocument("reader")
                .scrollToPage({ pageNumber, behavior: "instant" });
          if (outline || tools)
            registry
              .getPlugin("document-manager")
              ?.provides?.()
              .onDocumentOpened(async ({ document: d }: any) => {
                if (!d) return;
                if (tools) {
                  setPages(d);
                  tools.current = {
                    pages: d.pages,
                    scan: async () => {
                      const items = [];
                      for (const p of d.pages) {
                        if (!alive.current) throw Error("closed");
                        const { runs } = await engine
                          .getPageTextRuns(d, p)
                          .toPromise();
                        for (const r of runs)
                          if (
                            /(?:\.pdf|\b(?:eq|fig|figure|table)\.?\s*\(?\d|[図表式]\s*\d|\(\d+\)|\[\d+\]|10\.\d{4,9}\/)/i.test(
                              r.text,
                            )
                          )
                            items.push({
                              exact: r.text.trim(),
                              page: p.index + 1,
                              rects: { [p.index]: [r.rect] },
                            });
                        if (p.index % 5 === 0)
                          await new Promise((r) => setTimeout(r, 8));
                      }
                      return items;
                    },
                    search: (q: string) =>
                      engine.searchAllPages(d, q).toPromise(),
                  };
                }
                if (!outline) return;
                const { bookmarks } = await engine.getBookmarks(d).toPromise();
                const flatten = (list: any[], level = 0): any[] =>
                  list.flatMap((b) => [
                    {
                      title: b.title,
                      page:
                        1 +
                        (b.target?.destination?.pageIndex ??
                          b.target?.action?.destination?.pageIndex ??
                          0),
                      level,
                    },
                    ...flatten(b.children || [], level + 1),
                  ]);
                if (bookmarks?.length) return outline(flatten(bookmarks));
                const items = [];
                for (const p of d.pages) {
                  if (p.index % 4 === 0)
                    await new Promise((r) => setTimeout(r, 16));
                  if (!alive.current) return;
                  const { runs } = await engine
                    .getPageTextRuns(d, p)
                    .toPromise();
                  for (const run of runs) {
                    const title = run.text.trim();
                    const number = title.match(
                      /^(\d{1,2}(?:\.\d{1,2}){0,4})[.)]?\s+\S/,
                    );
                    if (
                      !title ||
                      title.length > 140 ||
                      (run.fontSize < 15 && (!number || run.fontSize < 11))
                    )
                      continue;
                    items.push({
                      title,
                      page: p.index + 1,
                      level: number ? number[1].split(".").length - 1 : 0,
                      guess: true,
                    });
                  }
                }
                if (alive.current) outline(items);
              });
          let seq = 0;
          const cap = registry.getPlugin("selection")?.provides?.();
          selection.current = cap.forDocument("reader");
          cap.enableForMode("pointerMode", { enableSelection: true });
          cap.onSelectionChange(async ({ selection }: any) => {
            const token = ++seq;
            if (!selection) {
              pending.current = null;
              return;
            }
            const deliver = async () => {
              if (cropping.current) return;
              const scope = cap.forDocument("reader");
              const rects = scope.getHighlightRects();
              const exact = (
                await cap.getSelectedText("reader").toPromise()
              ).join("\n");
              if (alive.current && token === seq && exact && !cropping.current)
                select({
                  exact,
                  rects,
                  page: Number(Object.keys(rects)[0]) + 1,
                });
            };
            if (dragging.current) pending.current = deliver;
            else await deliver();
          });
        }}
        engine={engine}
        plugins={plugins}
      >
        <DocumentContent documentId="reader">
          {({ isLoaded, isError }) =>
            isError ? (
              <p role="alert">PDFを開けません</p>
            ) : isLoaded ? (
              <GlobalPointerProvider
                documentId="reader"
                style={{ height: "100%" }}
              >
                <Viewport
                  data-viewport="pdf"
                  documentId="reader"
                  style={{ height: "100%", overflow: "auto" }}
                >
                  <Scroller
                    documentId="reader"
                    renderPage={({ pageIndex, width, height }) => (
                      <Rotate documentId="reader" pageIndex={pageIndex}>
                        <PagePointerProvider
                          onPointerDownCapture={() => {
                            dragging.current = true;
                          }}
                          tabIndex={0}
                          aria-label={
                            "ページ " +
                            (pageIndex + 1) +
                            " 左右キーで移動、Shift併用で選択"
                          }
                          onKeyDown={(e: React.KeyboardEvent) => {
                            if (
                              !["ArrowLeft", "ArrowRight"].includes(e.key) ||
                              !selection.current
                            )
                              return;
                            e.preventDefault();
                            const scope = selection.current,
                              range = scope.getState().selection;
                            const previous =
                              range?.end.page === pageIndex
                                ? range.end.index
                                : -1;
                            const end = {
                              page: pageIndex,
                              index: Math.max(
                                0,
                                previous + (e.key === "ArrowLeft" ? -1 : 1),
                              ),
                            };
                            scope.setSelection({
                              start: e.shiftKey && range ? range.start : end,
                              end,
                            });
                          }}
                          onDragStart={(e: React.DragEvent) =>
                            e.preventDefault()
                          }
                          data-page={pageIndex + 1}
                          documentId="reader"
                          pageIndex={pageIndex}
                          style={{
                            position: "relative",
                            width,
                            height,
                            boxShadow: "0 1px 4px #00000012",
                            background: "white",
                          }}
                        >
                          <RenderLayer
                            documentId="reader"
                            pageIndex={pageIndex}
                          />
                          {!crop && pages && go && (
                            <Links
                              {...{ engine, pages, pageIndex, zoom, go }}
                            />
                          )}
                          {hit?.pageIndex === pageIndex &&
                            hit.rects.map((r: any, i: number) => (
                              <span
                                data-match
                                key={i}
                                style={{
                                  position: "absolute",
                                  left: r.origin.x * zoom,
                                  top: r.origin.y * zoom,
                                  width: r.size.width * zoom,
                                  height: r.size.height * zoom,
                                  pointerEvents: "none",
                                  background: "#ffc50088",
                                  zIndex: 6,
                                }}
                              />
                            ))}
                          {lineRefs.map(({ id, rects }, index) => {
                            const r = rects?.[pageIndex]?.[0];
                            if (!r) return null;
                            return (
                              <span
                                key={id + index}
                                data-line-ref={id}
                                style={{
                                  position: "absolute",
                                  pointerEvents: "none",
                                  left: (r.origin?.x ?? r.x) * zoom,
                                  top: (r.origin?.y ?? r.y) * zoom,
                                }}
                              />
                            );
                          })}
                          <NoteMarks
                            items={annotations.filter(
                              (item) => item.page === pageIndex + 1,
                            )}
                            zoom={zoom}
                            height={rotation % 2 ? width : height}
                          />
                          {marks?.[pageIndex]?.map((r, i) => {
                            const size = {
                              width: (rotation % 2 ? height : width) / zoom,
                              height: (rotation % 2 ? width : height) / zoom,
                            };
                            const box = transformRect(
                              size,
                              r.origin
                                ? r
                                : { origin: { x: r.x, y: r.y }, size: r },
                              0,
                              zoom,
                            );
                            return (
                              <span
                                key={i}
                                data-anchor={i}
                                style={{
                                  position: "absolute",
                                  pointerEvents: "none",
                                  zIndex: 5,
                                  left: box.origin.x,
                                  top: box.origin.y,
                                  width: box.size.width,
                                  height: box.size.height,
                                  background: "#e9b02e55",
                                  outline: "1px solid #996600",
                                }}
                              />
                            );
                          })}
                          {!crop && (
                            <SelectionLayer
                              documentId="reader"
                              pageIndex={pageIndex}
                            />
                          )}
                          {crop && (
                            <Crop
                              page={pageIndex + 1}
                              zoom={zoom}
                              select={select}
                            />
                          )}
                        </PagePointerProvider>
                      </Rotate>
                    )}
                  />
                </Viewport>
              </GlobalPointerProvider>
            ) : null
          }
        </DocumentContent>
      </EmbedPDF>
    </div>
  );
}
function Links({ engine, pages, pageIndex, zoom, go }: any) {
  const [links, set] = React.useState<any[]>([]);
  React.useEffect(() => {
    let valid = true;
    engine
      .getPageAnnotations(pages, pages.pages[pageIndex])
      .toPromise()
      .then((list: any[]) => {
        if (valid) set(list.filter((a) => a.type === 2));
      })
      .catch(() => {});
    return () => {
      valid = false;
    };
  }, [engine, pages, pageIndex]);
  return links.map(({ rect, target }, i) => {
    const n =
      target?.destination?.pageIndex ?? target?.action?.destination?.pageIndex;
    if (!Number.isInteger(n) || n < 0 || n >= pages.pages.length) return null;
    return (
      <button
        className="internal"
        aria-label={"内部リンク " + (n + 1)}
        key={i}
        style={{
          position: "absolute",
          left: rect.origin.x * zoom,
          top: rect.origin.y * zoom,
          width: rect.size.width * zoom,
          height: rect.size.height * zoom,
          zIndex: 8,
          minHeight: 0,
          padding: 0,
          border: 0,
        }}
        onClick={() => go(n + 1)}
      />
    );
  });
}
function NoteMarks({ items, zoom, height }: any) {
  const groups: { top: number; items: any[] }[] = [];
  for (const item of items.sort((a: any, b: any) => a.y - b.y)) {
    const top = Math.max(0, Math.min(height - 24, item.y * zoom));
    const last = groups.at(-1);
    if (last && top - last.top < 26) last.items.push(item);
    else groups.push({ top, items: [item] });
  }
  const [index, choose] = React.useState(0);
  return (
    <>
      {groups.map(({ top, items }, i) => (
        <button
          type="button"
          key={i}
          className="note-mark"
          data-current={items.some((n: any) => n.selected)}
          aria-label={
            "注釈 " +
            items.length +
            "件 " +
            items.map((n: any) => n.label).join(" / ")
          }
          title={items.map((n: any) => n.label).join("\n")}
          style={{ top }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            items[index % items.length].open();
            choose(index + 1);
          }}
        >
          {items.length > 1 ? items.length : "●"}
        </button>
      ))}
    </>
  );
}
