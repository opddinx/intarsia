const { createHash } = require("node:crypto");
const hash = (data) => createHash("sha256").update(data).digest("hex");
function normalizeAnchor(a) {
  const {
    doc,
    exact = "",
    prefix = "",
    suffix = "",
    image,
    url = doc.url,
    start,
    end,
    headingPath = [],
  } = a;
  const quote = { exact, prefix, suffix };
  const assetId = image
    ? hash(Buffer.from(image.split(",")[1] || "", "base64"))
    : undefined;
  const targets = url
    ? [
        image
          ? { kind: "webCapture", url, assetId }
          : { kind: "web", url, quote, start, end, headingPath },
      ]
    : Object.entries(a.rects || {}).map(([page, boxes]) => ({
        kind: "pdf",
        pageIndex: Number(page),
        quote,
        assetId,
        rects: boxes.map((r) => {
          const { x, y } = r.origin || r,
            { width, height } = r.size || r;
          return [x, y, x + width, y + height];
        }),
      }));
  return {
    id: a.id,
    documentId: doc.id,
    versionId: url
      ? a.bodyHash || assetId || "legacy:" + hash(JSON.stringify(targets))
      : doc.id,
    sourceUrl: doc.sourceUrl || url,
    capturedAt: a.capturedAt ?? null,
    targets,
  };
}
function reindex(db, owner, data) {
  db.prepare("DELETE FROM anchors WHERE owner=?").run(owner);
  const insert = db.prepare("INSERT OR REPLACE INTO anchors VALUES(?,?,?,?,?)");
  function visit(value) {
    if (!value || typeof value !== "object") return;
    if (
      value.doc?.id &&
      value.id &&
      (value.rects || value.url || value.doc.url)
    ) {
      const a = normalizeAnchor(value);
      insert.run(owner, a.id, a.documentId, a.versionId, JSON.stringify(a));
      if (value.image && a.targets[0]?.assetId)
        db.prepare("INSERT OR IGNORE INTO assets VALUES(?,?)").run(
          a.targets[0].assetId,
          value.image,
        );
    }
    for (const child of Object.values(value)) visit(child);
  }
  visit(data);
}
function migrate(db) {
  db.exec("BEGIN IMMEDIATE");
  try {
    db.exec(
      "CREATE TABLE anchors(owner TEXT,id TEXT,documentId TEXT,versionId TEXT,reference TEXT NOT NULL,PRIMARY KEY(owner,id));CREATE TABLE assets(id TEXT PRIMARY KEY,uri TEXT NOT NULL);CREATE INDEX anchor_document ON anchors(documentId,versionId)",
    );
    for (const { id, value } of db.prepare("SELECT * FROM records").all())
      reindex(db, id, JSON.parse(value));
    db.exec("PRAGMA user_version=3;COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
function write(db, id, value) {
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare("INSERT OR REPLACE INTO records VALUES(?,?)").run(id, value);
    reindex(db, id, JSON.parse(value));
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
module.exports = { migrate, normalizeAnchor, write };
