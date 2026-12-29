import React, { useLayoutEffect, useRef } from "react";

type Ref = {
  id: string;
  doc: { id: string; url?: string };
  exact: string;
  prefix?: string;
  suffix?: string;
  headingPath?: string[];
};
type Item = { id: string; refs: Ref[]; deleted?: boolean; pinned?: boolean };

export function AnnotationRail({
  pane,
  area,
  doc,
  items,
  children,
}: {
  area: React.RefObject<HTMLDivElement | null>;
  pane?: string;
  doc?: { id: string; url?: string };
  items: Item[];
  children: React.ReactNode;
}) {
  const rail = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const surface = pane
        ? document.querySelector<HTMLElement>(
            `[data-web-pane="${CSS.escape(pane)}"]`,
          )
        : area.current,
      list = rail.current;
    if (!surface || !list || !doc) return;
    const cards = Array.from(
      list.querySelectorAll<HTMLElement>("[data-annotation]"),
    );
    const sources = new Map(
      items
        .filter((i) => !i.deleted && !i.pinned)
        .map((i) => [
          i.id,
          i.refs.filter((r) => r.doc.id === doc.id && r.doc.url === doc.url),
        ]),
    );
    const refs = [
      ...new Map([...sources.values()].flat().map((r) => [r.id, r])).values(),
    ];
    const byId = new Map<string, number>();
    let disposed = false,
      frame = 0,
      pending = false,
      again = false;
    function layout() {
      const surfaceRect = surface!.getBoundingClientRect();
      if (!doc!.url) {
        byId.clear();
        for (const el of surface!.querySelectorAll<HTMLElement>(
          "[data-line-ref]",
        )) {
          const key = el.dataset.lineRef!,
            y = el.getBoundingClientRect().top - surfaceRect.top;
          if (!byId.has(key) && y >= 0 && y < surfaceRect.height)
            byId.set(key, y);
        }
      }
      const start =
        list!.getBoundingClientRect().top + list!.parentElement!.scrollTop;
      const entries = cards
        .map((card) => {
          const refs = sources.get(card.dataset.annotation!) || [];
          const y = refs
            .map((r) => byId.get(r.id))
            .find(
              (n) => typeof n === "number" && n >= 0 && n < surfaceRect.height,
            );
          return {
            card,
            top: y === undefined ? Infinity : surfaceRect.top + y,
            height: card.getBoundingClientRect().height,
          };
        })
        .sort((a, b) => a.top - b.top);
      let cursor = start;
      for (const [index, { card, top, height }] of entries.entries()) {
        const space = Number.isFinite(top) ? Math.max(0, top - cursor) : 0;
        card.style.order = String(index);
        card.style.marginTop = space + "px";
        card.toggleAttribute("data-aligned", Number.isFinite(top));
        cursor += space + height + 8;
      }
    }
    async function update() {
      frame = 0;
      if (doc!.url && refs.length) {
        if (pending) {
          again = true;
          return;
        }
        pending = true;
        const rows = await window.host
          .lines(
            pane || doc!.id,
            doc!.url,
            refs.map(({ exact, prefix, suffix, headingPath }) => ({
              exact,
              prefix,
              suffix,
              headingPath,
            })),
          )
          .catch(() => []);
        if (disposed) return;
        pending = false;
        byId.clear();
        refs.forEach((r, i) => {
          if (Number.isFinite(rows[i])) byId.set(r.id, rows[i]);
        });
        if (again) {
          again = false;
          schedule();
        }
      }
      layout();
    }
    function schedule() {
      if (!frame && !disposed) frame = requestAnimationFrame(update);
    }
    const resize = new ResizeObserver(schedule);
    for (const el of [
      surface,
      ...cards,
      ...Array.from(list.parentElement!.children),
    ])
      if (el !== list) resize.observe(el);
    const mutation = new MutationObserver(schedule);
    if (!doc.url) mutation.observe(surface, { childList: true, subtree: true });
    surface.addEventListener("scroll", schedule, true);
    const off = doc.url
      ? window.host.webLayout((id: string, action: string) => {
          if (id === (pane || doc.id) && action === "refresh") schedule();
        })
      : null;
    schedule();
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      mutation.disconnect();
      off?.();
      surface.removeEventListener("scroll", schedule, true);
    };
  }, [doc, items, area, pane]);
  return (
    <div ref={rail} className="annotationRail">
      {children}
    </div>
  );
}
