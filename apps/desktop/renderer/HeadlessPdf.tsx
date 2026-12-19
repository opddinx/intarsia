import { Rotate, RotatePluginPackage } from "@embedpdf/plugin-rotate/react";
import { transformRect } from "@embedpdf/models";
import {
  PagePointerProvider,
  GlobalPointerProvider,
} from "@embedpdf/plugin-interaction-manager/react";
import React, { useMemo } from "react";
import { createPluginRegistration as plugin } from "@embedpdf/core";
import { EmbedPDF } from "@embedpdf/core/react";
import { usePdfiumEngine } from "@embedpdf/engines/react";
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
  function bounds(e: React.PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(r.width, e.clientX - r.left)),
      y = Math.max(0, Math.min(r.height, e.clientY - r.top));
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
        const r = e.currentTarget.getBoundingClientRect();
        start.current = [e.clientX - r.left, e.clientY - r.top];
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
        c.width = Math.floor(width * sx);
        c.height = Math.floor(height * sy);
        c.getContext("2d")!.drawImage(
          img,
          left * sx,
          top * sy,
          width * sx,
          height * sy,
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
  restoreY,
  outline,
  jump,
  src,
  zoom,
  select,
  crop,
}: {
  outline?: (items: any[]) => void;
  jump?: React.MutableRefObject<any>;
  restoreY?: number;
  rotation: number;
  marks?: Record<number, any[]>;
  crop: boolean;
  src: string;
  zoom: number;
  select: (s: object) => void;
}) {
  React.useEffect(() => {
    if (!restoreY) return;
    const timer = setInterval(() => {
      const node = document.querySelector("[data-viewport]");
      if (node && node.scrollHeight > node.clientHeight) {
        node.scrollTop = restoreY;
        clearInterval(timer);
      }
    }, 100);
    return () => clearInterval(timer);
  }, [restoreY]);
  const alive = React.useRef(true);
  React.useEffect(
    () => () => {
      alive.current = false;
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
  const selection = React.useRef<any>(null);
  const cropping = React.useRef(crop);
  cropping.current = crop;
  const { engine, error } = usePdfiumEngine({
    wasmUrl,
    worker: false,
    fontFallback: null,
  });
  const plugins = useMemo(
    () => [
      plugin(DocumentManagerPluginPackage, {
        initialDocuments: [
          { rotation, scale: zoom, url: src, documentId: "reader" },
        ],
      }),
      plugin(ViewportPluginPackage),
      plugin(ScrollPluginPackage),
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
    <EmbedPDF
      onInitialized={async (registry) => {
        if (jump)
          jump.current = (pageNumber: number) =>
            registry
              .getPlugin("scroll")
              ?.provides?.()
              .forDocument("reader")
              .scrollToPage({ pageNumber, behavior: "instant" });
        if (outline)
          registry
            .getPlugin("document-manager")
            ?.provides?.()
            .onDocumentOpened(async ({ document: d }: any) => {
              if (!d) return;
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
                const { runs } = await engine.getPageTextRuns(d, p).toPromise();
                const title = runs
                  .find((r) => r.fontSize >= 15 && r.text.trim())
                  ?.text.trim();
                if (title)
                  items.push({ title, page: p.index + 1, guess: true });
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
              select({ exact, rects, page: Number(Object.keys(rects)[0]) + 1 });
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
                        onDragStart={(e: React.DragEvent) => e.preventDefault()}
                        data-page={pageIndex + 1}
                        documentId="reader"
                        pageIndex={pageIndex}
                        style={{
                          position: "relative",
                          width,
                          height,
                          background: "white",
                        }}
                      >
                        <RenderLayer
                          documentId="reader"
                          pageIndex={pageIndex}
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
  );
}
