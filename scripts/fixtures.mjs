import {
  PDFName,
  PDFString,
  PDFDocument,
  StandardFonts,
  degrees,
} from "pdf-lib";
import { writeFile, mkdir, readFile } from "node:fs/promises";
await mkdir("tests/fixtures", { recursive: true });
const pdf = await PDFDocument.create();
pdf.setCreationDate(new Date("2026-01-01Z"));
pdf.setModificationDate(new Date("2026-01-01Z"));
const font = await pdf.embedFont(StandardFonts.Helvetica);
for (let p = 0; p < 3; p++) {
  const page = pdf.addPage([612, 792]);
  page.drawText("Projection (fx/z, fy/z)    Covariance J S J^T   (1)", {
    x: 40,
    y: 724,
    size: 11,
    font,
  });
  if (p === 2) page.setRotation(degrees(90));
  page.drawText(`Projection study - ${p + 1}`, {
    x: 40,
    y: 750,
    size: 18,
    font,
  });
  for (let col = 0; col < 2; col++)
    for (let line = 0; line < 25; line++)
      page.drawText(
        line === 2
          ? "J  J   repeated symbol"
          : `Column ${col + 1}, line ${line + 1}. Projection.`,
        { x: 40 + col * 285, y: 700 - line * 22, size: 11, font },
      );
}
const first = pdf.getPage(0);
first.drawEllipse({ x: 95, y: 95, xScale: 42, yScale: 21 });
first.drawText("Fig. 1 - next page", { x: 42, y: 47, size: 11, font });
first.node.set(
  PDFName.of("Annots"),
  pdf.context.obj([
    pdf.context.register(
      pdf.context.obj({
        Type: "Annot",
        Subtype: "Link",
        Rect: [40, 40, 145, 64],
        Dest: [pdf.getPage(1).ref, "Fit"],
      }),
    ),
  ]),
);
await writeFile("tests/fixtures/projection.pdf", await pdf.save());
await writeFile(
  "tests/fixtures/article.html",
  '<!doctype html><html><meta charset="utf-8"><title>Projection notes</title><style>body{max-width:760px;margin:48px auto;font:18px/1.8 Georgia}h1{font-size:30px}</style><h1>Projection notes</h1><h2>Perspective</h2><p>J J. A point projects as (fx/z, fy/z).</p><h2>Approximation</h2><p>J J. A point projects as (fx/z, fy/z).</p><p>The approximation is local.</p><code>(600x/z, 600y/z)</code></html>',
);
await mkdir(".local", { recursive: true });
const raster = await PDFDocument.create();
const shot = await raster.embedPng(
  await readFile("docs/evidence/p0-initial.png"),
);
raster
  .addPage([612, 792])
  .drawImage(shot, { x: 0, y: 0, width: 612, height: 792 });
await writeFile(".local/raster.pdf", await raster.save());
const cited = await PDFDocument.create();
const page = cited.addPage([612, 792]);
page.drawText("Figure 1. See projection.pdf, Eq. (1)", { x: 40, y: 720 });
page.drawEllipse({ x: 160, y: 580, xScale: 90, yScale: 50 });
const ctx = cited.context;
const root = ctx.nextRef(),
  entry = ctx.nextRef();
ctx.assign(
  root,
  ctx.obj({ Type: "Outlines", First: entry, Last: entry, Count: 1 }),
);
ctx.assign(
  entry,
  ctx.obj({
    Title: PDFString.of("References"),
    Parent: root,
    Dest: [page.ref, "Fit"],
  }),
);
cited.catalog.set(PDFName.of("Outlines"), root);
await writeFile(".local/citing.pdf", await cited.save());
const numbered = await PDFDocument.create();
const chapter = numbered.addPage([612, 792]);
chapter.drawText("1 Geometry", { x: 40, y: 730, size: 17 });
chapter.drawText("1.1 Perspective", { x: 40, y: 670, size: 12 });
chapter.drawText("2 Discussion", { x: 40, y: 440, size: 17 });
await writeFile(".local/numbered.pdf", await numbered.save());
