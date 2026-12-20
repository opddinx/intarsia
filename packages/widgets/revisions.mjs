import { build } from "esbuild";
export class WidgetHistory {
  constructor() {
    this.revisions = [];
    this.current = -1;
    this.preview = null;
    this.state = {};
  }
  async stage(source) {
    this.preview = null;
    if (typeof source !== "string" || source.length > 500000)
      throw Error("UNSUPPORTED_INPUT");
    const result = await build({
      stdin: { contents: source, loader: "js" },
      logLevel: "silent",
      target: "es2022",
      write: false,
      bundle: true,
      define: { require: "undefined" },
      format: "iife",
      plugins: [
        {
          name: "local-only",
          setup(b) {
            b.onResolve({ filter: /.*/ }, () => ({
              errors: [{ text: "External module not allowed" }],
            }));
          },
        },
      ],
    });
    this.preview = { source, artifact: result.outputFiles[0].text };
    return this.preview;
  }
  apply() {
    if (!this.preview) throw Error("NO_PREVIEW");
    this.revisions.push(structuredClone(this.preview));
    this.current = this.revisions.length - 1;
    this.preview = null;
    return this.active;
  }
  get active() {
    return this.revisions[this.current] ?? null;
  }
  revert(index) {
    if (!Number.isInteger(index) || index < 0 || index >= this.revisions.length)
      throw Error("STALE_VERSION");
    this.current = index;
    return this.active;
  }
  clone() {
    const copy = new WidgetHistory();
    copy.revisions = structuredClone(this.revisions);
    copy.current = this.current;
    copy.state = structuredClone(this.state);
    return copy;
  }
}
export function isolatedHtml(source) {
  const escaped = (
    'addEventListener("DOMContentLoaded",()=>{\n' +
    source +
    "\n});"
  ).replace(/<\/script/gi, "<\\/script");
  return `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none';"><style>body{font:13px/20px system-ui;color:#202322;margin:16px}input,button{font:inherit}</style><script>${escaped}</script>`;
}
