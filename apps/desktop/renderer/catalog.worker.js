import { Cite } from "@citation-js/core";
import "@citation-js/plugin-bibtex";
onmessage = ({ data: raw }) => {
  try {
    const text = raw.trim();
    let list;
    if (/^@/.test(text)) list = new Cite(text).data;
    else if (/^[\[{]/.test(text)) {
      const obj = JSON.parse(text);
      list = Array.isArray(obj) ? obj : obj.items || [obj];
    } else list = [/^10\.\d{4,9}\//.test(text) ? { DOI: text } : { URL: text }];
    const records = list.map((r) => {
      let url = r.URL || r.url,
        doi = r.DOI || r.doi;
      if (doi) {
        doi = doi.replace(/^https?:\/\/doi.org\//, "");
        if (!/^10\.\d{4,9}\/\S+$/.test(doi)) throw Error();
      }
      if (url) {
        const u = new URL(url);
        if (!/^https?:$/.test(u.protocol) || u.username || u.password)
          throw Error();
        url = u.href;
      }
      if (!url && doi) url = "https://doi.org/" + doi;
      const key = String(
        r.key ||
          r.itemKey ||
          String(r.id || r.uri || "").match(/\/items\/([A-Z0-9]{8})$/)?.[1] ||
          "",
      );
      const group = String(r.uri || r.id || "").match(
        /\/groups\/(\d+)\/items\//,
      )?.[1];
      const zotero = /^[A-Z0-9]{8}$/.test(key)
        ? "zotero://select/" +
          (group ? "groups/" + group : "library") +
          "/items/" +
          key
        : undefined;
      const title = String(r.title || doi || url || "").trim();
      if (!title) throw Error();
      return {
        title,
        doi,
        url,
        zotero,
        key: String(doi || zotero || url || r.id || title),
      };
    });
    if (!records.length) throw Error();
    postMessage(records);
  } catch {
    postMessage(null);
  }
};
