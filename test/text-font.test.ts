import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  checkEditedCopy,
  createDrawing,
  dxfEditor,
  editDrawing,
  layoutMtext,
  layoutParagraph,
  lintEdit,
  measureMtext,
  measureParagraph,
  measureText,
  notePlacement,
  pdfFace,
  pictureDrawing,
  readTextFont,
  textFontOf,
  textStartOffset,
  toDXF,
  toSVG,
  withTextFonts,
} from "../src/index.ts";
import { paragraphMeasurer } from "../src/paragraphs.ts";
import { isString } from "../src/guards.ts";

const file = "JetBrainsMono-Regular.ttf";
const bytes = readFileSync(new URL(`../cli/assets/fonts/${file}`, import.meta.url));
const font = readTextFont(file, bytes);

test("TrueType placement uses the top of A, the ink of each word and the Windows descent", () => {
  assert.equal(font.family, "JetBrains Mono");
  assert.equal(font.capHeight, 0.73);
  const label = { value: "Dog", height: 730, fileFont: font, align: "center" } as const;
  assert.deepEqual(textStartOffset({ ...label, valign: "bottom" }), [-900, 300]);
  assert.deepEqual(textStartOffset({ ...label, align: "right", widthFactor: 0.5 }), [-900, 0]);
  const offset = textStartOffset({ ...label, value: "go", align: "middle" });
  assert.ok(offset);
  assert.ok(Math.abs(offset[0] + 600) < 1e-8 && Math.abs(offset[1] + 190) < 1e-8);
  assert.equal(measureText(label).approximate, false);

  for (const value of ["🙂", "%%d", " end", "end "])
    assert.equal(textStartOffset({ ...label, value }), undefined);
  const middle = (value: string) => textStartOffset({ ...label, value, align: "middle" });
  assert.ok(Math.abs(middle("-")![1] + 40) < 1e-8);
  assert.ok(Math.abs(middle("_")![1] - 50) < 1e-8);
  assert.ok(Math.abs(middle("'")![1] + 150) < 1e-8);
  assert.equal(middle("¨"), undefined);
  assert.match(pdfFace(font.family, bytes), /JetBrainsMono/);
  assert.equal(pdfFace("Other Family", bytes), "Courier");
  assert.throws(() => readTextFont(file, bytes.subarray(0, 64)), /Cannot measure/);
  assert.throws(() => readTextFont("../face.ttf", bytes), /name alone/);
  assert.throws(() => readTextFont("faces\\face.ttf", bytes), /name alone/);
  assert.throws(() => readTextFont("face.ttc", bytes), /name alone/);
  assert.throws(() => readTextFont("face.woff", bytes), /name alone/);
});

const sample = () => {
  const d = createDrawing({ units: "in" });
  d.textStyle({ name: "LABEL", font: "Arial" });
  d.layer("NOTES", { color: 7 }, () => d.line([0, 0], [25, 0]));

  return new TextEncoder().encode(
    toDXF(d.build()).replace("arial.ttf", file).replace("Arial", font.family),
  );
};

test("a file and a family must agree and another set of faces replaces the first", async () => {
  const before = await dxfEditor.read(sample());
  const base = before.textStyles.find((s) => s.name === "LABEL")!;
  const { family, font: name, ...plain } = base;
  assert.equal(family, font.family);
  assert.equal(name, file);

  const sheets = {
    ...before,
    textStyles: [
      { ...base, font: "other-bold.ttf" },
      { ...base, family: "Unknown" },
      { ...base, bigFont: "extra.shx" },
      { ...base, glyphFile: true },
      { ...base, font: "other.shx" },
      { ...plain, font: "Arial" },
      { ...plain, font: "X:\\fonts\\" + file.toUpperCase() },
      { ...plain, family: font.family.toLowerCase() },
      { ...base, font: "/files/" + file },
    ],
  };

  const other = readTextFont("other.ttf", bytes);
  const first = withTextFonts(sheets, [font, other]);
  assert.deepEqual(first.textStyles.map(textFontOf), [
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    font,
    font,
    font,
  ]);
  assert.equal(withTextFonts(first, [font, other]), first);
  assert.equal(withTextFonts(first, [other]).textStyles.filter(textFontOf).length, 1);
  assert.deepEqual(withTextFonts(first, []).textStyles.filter(textFontOf), []);
  assert.equal(first.textStyles.filter(textFontOf).length, 3);
  assert.throws(() => withTextFonts(sheets, [{ ...font }]), /readTextFont/);

  // A read style that names a face's .otf file of TrueType outlines takes it as it takes a .ttf.
  const otf = readTextFont("JetBrainsMono-Regular.otf", bytes);

  const opentype = withTextFonts(
    { ...before, textStyles: [{ ...plain, font: "C:\\fonts\\JetBrainsMono-Regular.OTF" }] },
    [otf],
  );

  assert.deepEqual(opentype.textStyles.map(textFontOf), [otf]);
});

test("a supplied face sets the wrap, bearings, advances and underline of a paragraph", () => {
  const value = "\\LDog\\l II";
  const input = { value, height: 730, width: 3000, font: "Arial" };
  assert.equal(layoutParagraph(input).lines.length, 1);
  const layout = layoutParagraph({ ...input, fileFont: font });
  assert.equal(layout.approximate, false);
  assert.deepEqual(
    layout.lines.map((l) => l.value),
    ["Dog", "II"],
  );
  assert.deepEqual(
    layout.lines.map((l) => l.runs[0]!.advance),
    [1800, 1200],
  );
  assert.deepEqual(
    layout.lines.map((l) => [l.start, l.end]),
    [
      [92, 1707],
      [0, 990],
    ],
  );
  assert.deepEqual(layout.strokes, [{ kind: "underline", from: [0, -1030], to: [1800, -1030] }]);

  for (const value of ["Ж", "\\S1/2;", "🙂"]) {
    assert.equal(measureParagraph({ value, height: 1, fileFont: font }).approximate, true);
  }

  assert.equal(measureParagraph({ value, height: 1, fileFont: { ...font } }).approximate, true);
});

test("an inline font selects its own runs and leaves the surrounding face intact", () => {
  const layout = layoutParagraph({ value: "A{\\fArial|b1;X}B", height: 730, fileFont: font });
  const runs = layout.lines[0]!.runs;
  assert.deepEqual(
    runs.map((r) => [r.font, r.bold]),
    [
      [font.family, false],
      ["Arial", true],
      [font.family, false],
    ],
  );
  assert.deepEqual(
    runs.map((r) => r.fileFont),
    [font, undefined, font],
  );
});

test("a long paragraph cached with one supplied file never gives that face to another", () => {
  const cache = paragraphMeasurer();
  const input = { value: "Pipe ".repeat(400), height: 1, width: 15, fileFont: font };
  const other = readTextFont(file, bytes);
  assert.equal(cache.layout(input).lines[0]!.runs[0]!.fileFont, font);
  assert.equal(cache.again(input), 0);
  const next = { ...input, fileFont: other };
  assert.equal(cache.again(next), input.value.length);
  assert.equal(cache.layout(next).lines[0]!.runs[0]!.fileFont, other);
  assert.equal(cache.boxAgain(input), input.value.length);
});

test("a read paragraph measures, wraps and draws in its supplied regular face", async () => {
  const d = createDrawing({ units: "in" });
  d.textStyle({ name: "LABEL", font: "Arial" });
  d.layer("NOTES", { color: 7 }, () =>
    d.paragraph("Dog II", { at: [0, 1], height: 730, width: 3000, style: "LABEL" }),
  );
  const text = toDXF(d.build()).replace("arial.ttf", file).replace("Arial", font.family);
  const read = await dxfEditor.read(new TextEncoder().encode(text));
  const changed = withTextFonts(read, [font]);
  const style = changed.textStyles.find((s) => s.name === "LABEL");
  const mtext = changed.model.entities?.find((e) => e.kind === "mtext");
  assert.ok(mtext?.kind === "mtext");
  assert.equal(
    measureMtext(
      mtext,
      read.textStyles.find((s) => s.name === "LABEL"),
    ).approximate,
    true,
  );
  assert.equal(measureMtext(mtext, style).approximate, false);
  assert.deepEqual(
    layoutMtext(mtext, style).lines.map((l) => l.value),
    ["Dog", "II"],
  );
  const shown = pictureDrawing(changed);
  assert.equal(shown.notes.approximate["a paragraph measured from a supplied TrueType file"], 1);
  assert.deepEqual(shown.notes.fonts, []);
  const svg = toSVG(shown.drawing);
  assert.equal(svg.match(/data-font="JetBrains Mono"/g)?.length, 2);
  assert.match(svg, /textLength="1800"[^>]*>Dog</);
  assert.match(svg, /textLength="1200"[^>]*>II</);
});

test("change a leader in the file's face and keep its landing and arrow in place", async () => {
  const d = createDrawing({ units: "in" });
  d.textStyle({ name: "LABEL", font: "Arial" });
  d.leaderStyle({
    name: "TAG",
    textStyle: "LABEL",
    textHeight: 0.73,
    arrowSize: 0.1,
    gap: 0.2,
    landing: 0.4,
  });
  d.leader("II", { style: "TAG", at: [5, 5], to: [0, 0], side: "above", width: 5 });

  const original = new TextEncoder().encode(
    toDXF(d.build()).replace("arial.ttf", file).replace("Arial", font.family),
  );

  const plain = await dxfEditor.read(original);
  const read = withTextFonts(plain, [font]);
  const note = read.model.entities!.find((e) => e.kind === "multileader");
  assert.ok(note?.kind === "multileader");

  const change = (text: string) =>
    editDrawing({ file: "plan.dxf", sha256: read.sha256, name: "notes" }, (e) =>
      e.change(note.handle!, { text }),
    ).build(read);

  const edit = change("IIII");
  assert.ok(lintEdit(edit, plain).some((x) => x.rule === "edit-multileader"));
  assert.ok(lintEdit(change("🙂"), read).some((x) => x.rule === "edit-multileader"));
  assert.deepEqual(lintEdit(edit, read), []);
  const moved = notePlacement(note, { ...note, text: "IIII" }, read);
  assert.ok(!isString(moved));
  assert.ok(Math.abs(moved.shift[0] + 0.6) < 1e-9, JSON.stringify([note.textAttachment, moved]));
  const copy = dxfEditor.edit(original, edit, read);

  for (const check of await checkEditedCopy(dxfEditor, original, read, edit, copy))
    assert.ok(check.passed, check.problems.join("\n"));
  const after = withTextFonts(await dxfEditor.read(copy), [font]);
  const result = after.model.entities!.find((e) => e.kind === "multileader");
  assert.ok(result?.kind === "multileader");
  assert.deepEqual(result.roots, note.roots);
  assert.ok(Math.abs(result.textAt[0] - note.textAt[0] + 0.6) < 1e-9);
  const shown = pictureDrawing(after);
  assert.equal(shown.notes.approximate["a multileader measured from a supplied TrueType file"], 1);
  const svg = toSVG(shown.drawing);
  assert.match(svg, /data-font="JetBrains Mono"/);
  assert.match(svg, /textLength="2.4"[^>]*>IIII</);
});

test("a supplied style places a new callout and a column break but refuses an unmeasured glyph", async () => {
  const original = sample();
  const plain = await dxfEditor.read(original);
  const read = withTextFonts(plain, [font]);

  const add = (value: string) =>
    editDrawing({ file: "plan.dxf", sha256: read.sha256, name: "notes" }, (e) =>
      e.model((d) => {
        d.leaderStyle({
          name: "TAG",
          textStyle: "LABEL",
          textHeight: 0.73,
          arrowSize: 0.1,
          gap: 0.2,
          landing: 0.4,
        });
        d.layer("NOTES", () => {
          d.leader(value, {
            style: "TAG",
            at: [5, 5],
            to: [0, 0],
            side: "above",
            width: 5,
            id: "callout",
          });
          d.paragraph(value + "\\NII", {
            at: [10, 0],
            height: 0.73,
            width: 5,
            style: "LABEL",
            id: "columns",
            columns: { count: 2, height: 2 },
          });
        });
      }),
    ).build(read);

  const edit = add("IIII");
  assert.equal(lintEdit(edit, plain).filter((x) => x.rule === "edit-addition").length, 2);
  assert.equal(
    lintEdit(add("Ж"), read).filter((x) => x.message.includes("supplied face")).length,
    2,
  );
  assert.deepEqual(lintEdit(edit, read), []);
  const copy = dxfEditor.edit(original, edit, read);

  for (const check of await checkEditedCopy(dxfEditor, original, read, edit, copy))
    assert.ok(check.passed, check.problems.join("\n"));
  const after = withTextFonts(await dxfEditor.read(copy), [font]);
  const note = after.model.entities!.find((e) => e.kind === "multileader");
  assert.ok(note?.kind === "multileader");
  assert.equal(note.textStyle, "LABEL");
  // Four I's advance 2.4, with 0.105 blank at each end.
  assert.ok(Math.abs(note.textAt[0] - (5 - 2.19 / 2)) < 1e-9, JSON.stringify(note.textAt));
  const paragraph = after.model.entities!.find((e) => e.kind === "mtext");
  assert.ok(paragraph?.kind === "mtext");
  const style = after.textStyles.find((s) => s.name === "LABEL");
  assert.deepEqual(
    layoutMtext(paragraph, style).lines.map((l) => [l.column, l.value]),
    [
      [0, "IIII"],
      [1, "II"],
    ],
  );

  const shorten = editDrawing({ file: "plan.dxf", sha256: after.sha256, name: "shorter" }, (e) =>
    e.change(note.handle!, { text: "II" }),
  ).build(after);

  const amended = dxfEditor.edit(copy, shorten, after);

  for (const check of await checkEditedCopy(dxfEditor, copy, after, shorten, amended))
    assert.ok(check.passed, check.problems.join("\n"));

  const changed = (await dxfEditor.read(amended)).model.entities!.find(
    (e) => e.kind === "multileader",
  );

  assert.ok(changed?.kind === "multileader");
  assert.deepEqual(changed.roots, note.roots);
  assert.ok(Math.abs(changed.textAt[0] - note.textAt[0] - 0.6) < 1e-9);
});

test("a supplied face places a changed Middle cell when copying a row", async () => {
  const d = createDrawing({ units: "in" });
  d.textStyle({ name: "LABEL", font: "Arial" });

  for (const x of [0, 10]) d.line([x, 0], [x, 20]);

  for (const y of [0, 10, 20]) d.line([0, y], [10, y]);
  d.text([5, 15], "Dog", { height: 1, align: "middle", style: "LABEL" });
  d.text([5, 5], "Lot", { height: 1, align: "middle", style: "LABEL" });
  const text = toDXF(d.build()).replace("arial.ttf", file).replace("Arial", font.family);
  const bytes = new TextEncoder().encode(text);
  const read = withTextFonts(await dxfEditor.read(bytes), [font]);
  const picture = pictureDrawing(read);
  assert.equal(
    picture.notes.approximate["a justified label placed from a supplied TrueType file"],
    2,
  );

  const edit = editDrawing({ file: "grid.dxf", sha256: read.sha256, name: "row" }, (e) =>
    e.row(
      {
        window: [
          [-1, -1],
          [11, 21],
        ],
      },
      { after: 0, cells: ["go"] },
    ),
  ).build(read);

  const copy = dxfEditor.edit(bytes, edit, read);
  const checks = await checkEditedCopy(dxfEditor, bytes, read, edit, copy);

  for (const check of checks) assert.ok(check.passed, check.problems.join("\n"));
  const back = await dxfEditor.read(copy);
  const label = back.model.entities?.find((e) => e.kind === "text" && e.value === "go");
  assert.ok(label?.kind === "text" && label.align === "middle");
  assert.deepEqual(label.alignAt, [5, 5]);
  assert.ok(Math.abs(label.at[1] - (5 - 190 / 730)) < 1e-8);
});

test("a supplied face belongs to one read, and a justified addition keeps its anchor on disk", async () => {
  const original = sample();
  const before = await dxfEditor.read(original);
  const read = withTextFonts(before, [font]);
  assert.equal(textFontOf(before.textStyles.find((s) => s.name === "LABEL")), undefined);
  assert.equal(textFontOf(read.textStyles.find((s) => s.name === "LABEL")), font);
  assert.equal(JSON.stringify(read), JSON.stringify(before));

  const draw = (value: string) =>
    editDrawing({ file: "firm.dxf", sha256: read.sha256, name: "review" }, (e) =>
      e.model((d) =>
        d.layer("NOTES", () =>
          d.text([10, 5], value, {
            height: 1,
            align: "center",
            valign: "bottom",
            style: "LABEL",
            id: "label",
          }),
        ),
      ),
    );

  const edit = draw("Dog").build(read);
  assert.ok(
    lintEdit(draw("Dog").build(before), before).some(
      (d) => d.severity === "error" && d.message.includes("justify it left"),
    ),
  );
  assert.ok(lintEdit(draw("Ж").build(read), read).some((d) => d.severity === "error"));
  assert.deepEqual(lintEdit(edit, read), []);
  const copy = dxfEditor.edit(original, edit, read);
  const checks = await checkEditedCopy(dxfEditor, original, read, edit, copy);

  for (const c of checks) assert.ok(c.passed, c.problems.join("\n"));
  const after = withTextFonts(await dxfEditor.read(copy), [font]);
  const label = after.model.entities?.find((e) => e.kind === "text");
  assert.ok(label?.kind === "text");
  assert.deepEqual(label.alignAt, [10, 5]);
  assert.ok(Math.abs(label.at[0] - (10 - 900 / 730)) < 1e-9);
  assert.ok(Math.abs(label.at[1] - (5 + 300 / 730)) < 1e-9);
  const picture = pictureDrawing(after);
  assert.deepEqual(picture.notes.fonts, []);
  const svg = toSVG(picture.drawing);
  assert.match(svg, /data-font="JetBrains Mono"/);
  assert.match(svg, /textLength="2.465753"/);
});
