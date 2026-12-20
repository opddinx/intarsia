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
  function key(el, index) {
    const id = el.id || el.name;
    return el.type + ":" + (id && id.length <= 110 ? "id:" + id : "index:" + index);
  }
  let pending;
  function publish() {
    clearTimeout(pending);
    pending = setTimeout(
      () =>
        app.updateModelContext({
          structuredContent: {
            keys: elements().map(key),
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
        const state = input.controls;
        const value = Array.isArray(state) ? state[i] :
          state?.version === 1 ? state.values[state.keys.indexOf(key(el, i))] : undefined;
        if (el.type === "range" && Number.isFinite(value)) el.value = value;
        else if (el.type === "checkbox" && typeof value === "boolean") el.checked = value;
        else return;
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
