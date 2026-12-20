import React, { useLayoutEffect, useRef } from "react";
import {
  Languages,
  ListMinus,
  Lightbulb,
  SquarePen,
  ChartSpline,
  MessageCircleQuestion,
  Ellipsis,
} from "lucide-react";

const icons = {
  訳す: Languages,
  短く: ListMinus,
  補足: Lightbulb,
  メモ: SquarePen,
  図解: ChartSpline,
  質問: MessageCircleQuestion,
  その他: Ellipsis,
};
type Action = keyof typeof icons;
export function SelectionTools({
  image,
  hidden,
  run,
}: {
  image: boolean;
  hidden: string[];
  run: (key: Action) => void;
}) {
  const tools = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const bar = tools.current!;
    const surface = bar.parentElement!;
    const hide = () => {
      bar.hidden = true;
    };
    const outside = (e: PointerEvent) => {
      if (!bar.contains(e.target as Node)) hide();
    };
    const place = () => {
      const ranges = Array.from(
        surface.querySelectorAll("[data-anchor]"),
        (el) => el.getBoundingClientRect(),
      );
      if (!ranges.length) return hide();
      const box = surface.getBoundingClientRect();
      const top = Math.min(...ranges.map((r) => r.top));
      const bottom = Math.max(...ranges.map((r) => r.bottom));
      bar.hidden = false;
      const { offsetWidth: w, offsetHeight: h } = bar;
      const y = top >= box.top + h + 8 ? top - h - 8 : bottom + 8;
      if (
        y < box.top ||
        y + h > box.bottom ||
        bottom < box.top ||
        top > box.bottom ||
        box.width < w + 16
      )
        return hide();
      bar.style.left =
        Math.max(8, Math.min(box.width - w - 8, ranges[0].left - box.left)) +
        "px";
      bar.style.top = y - box.top + "px";
    };
    const frame = requestAnimationFrame(place);
    document.addEventListener("pointerdown", outside, true);
    surface.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown", outside, true);
      surface.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, []);
  const keys: Action[] = image
    ? ["図解", "質問", "メモ", "その他"]
    : ["訳す", "短く", "補足", "メモ", "その他"];
  return (
    <div
      className="selectionTools"
      role="toolbar"
      aria-label="選択操作"
      ref={tools}
      hidden
    >
      {keys
        .filter((key) => !hidden.includes(key))
        .map((key) => {
          const Icon = icons[key];
          return (
            <button
              key={key}
              title={key}
              aria-label={"選択範囲の操作 " + key}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                tools.current!.hidden = true;
                run(key);
              }}
            >
              <Icon />
            </button>
          );
        })}
    </div>
  );
}
