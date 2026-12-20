import { App } from "@modelcontextprotocol/ext-apps";
window.mountFigure = (render) => {
  const app = new App(
    { name: "figure", version: "1.0.0" },
    {},
    { autoResize: false },
  );
  function elements() {
    return Array.from(
      document.querySelectorAll("input[type=range],input[type=checkbox]"),
    ).slice(0, 64);
  }
  let pending;
  function publish() {
    clearTimeout(pending);
    pending = setTimeout(
      () =>
        app.updateModelContext({
          structuredContent: {
            values: elements().map((el) =>
              el.type === "range" ? Number(el.value) : el.checked,
            ),
          },
        }),
      16,
    );
  }
  app.ontoolinput = ({ arguments: input }) => {
    window.selectionText = input.text;
    window.selectionImage = input.image;
    document.body.replaceChildren();
    render();
    queueMicrotask(() => {
      elements().forEach((el, i) => {
        if (i >= input.controls.length) return;
        if (el.type === "range") el.value = input.controls[i];
        else el.checked = input.controls[i];
        for (const type of ["input", "change"])
          el.dispatchEvent(new Event(type, { bubbles: true }));
      });
      publish();
    });
  };
  document.addEventListener("input", publish, true);
  document.addEventListener("change", publish, true);
  addEventListener(
    "pagehide",
    () => {
      clearTimeout(pending);
      app.close();
    },
    { once: true },
  );
  app.connect();
};
