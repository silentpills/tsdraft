// A firm's own CAD standard: TrueType faces of any weight for its text styles, a text style of a
// fixed height, paper of its own size, US survey feet, its own plot style tables, named plot
// styles and layer descriptions, written to DXF and DWG and read back.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { deflateSync } from "node:zlib";
import {
  createDrawing,
  DrawingError,
  fontFaceKey,
  lint,
  lintDWG,
  pdfFace,
  readDWG,
  readDXF,
  readFontFace,
  readTextFont,
  toDWG,
  toDXF,
  toPDF,
  toSVG,
  type Drawing,
} from "../src/index.ts";
import { storedPitchAndFamily } from "../src/text-font.ts";
import { toDXFR2018 } from "../src/dxf-r2018.ts";
import { plotStyleHandle } from "../src/plot-styles.ts";
import { readDWGBytes } from "../src/read/dwg/reader.ts";
import { Records } from "../src/write/dwg/edit-records.ts";
import type { Value } from "../src/read/dwg/schema.ts";
import { isNumber, isRecord, isString } from "../src/guards.ts";
import { pairs, records } from "./dxf-groups.ts";
import { wrong } from "./values.ts";

const file = "JetBrainsMono-Regular.ttf";
const bytes = readFileSync(new URL(`../cli/assets/fonts/${file}`, import.meta.url));

/**
 * The face with its OS/2 selection and its head's style set, as a bold or an italic face of the
 * family has them: the same outlines under the same family name.
 */
function styled(source: Uint8Array, selection: number, macStyle: number): Uint8Array {
  const out = new Uint8Array(source);
  const view = new DataView(out.buffer);

  for (let i = 0; i < view.getUint16(4); i++) {
    const at = 12 + i * 16;
    const tag = String.fromCharCode(...out.subarray(at, at + 4));
    const offset = view.getUint32(at + 8);

    if (tag === "OS/2") view.setUint16(offset + 62, selection);

    if (tag === "head") view.setUint16(offset + 44, macStyle);
  }

  return out;
}

const boldBytes = styled(bytes, 0x20, 1);
const italicBytes = styled(bytes, 0x01, 2);
const regular = readFontFace(file, bytes);
const bold = readFontFace("JetBrainsMono-Bold.ttf", boldBytes);
const italic = readFontFace("JetBrainsMono-Italic.ttf", italicBytes);
const fonts = [regular, bold, italic];

const SCREENS = [10, 20, 30, 40, 50, 60, 70, 80, 90].map((n) => `Screened_${n}`);

/** The groups of the record of this type with this name in group 2. */
function named(dxf: string, type: string, name: string): [number, string][] {
  const found = records(dxf).find(
    (record) =>
      record[0]?.[1] === type && record.some(([code, value]) => code === 2 && value === name),
  );

  assert.ok(found, `${type} ${name}`);

  return found;
}

const valuesOf = (record: [number, string][], code: number): string[] =>
  record.flatMap(([c, value]) => (c === code ? [value] : []));

test("readFontFace measures a face of any weight, and its key names it apart from the regular", () => {
  assert.deepEqual(
    fonts.map((face) => [fontFaceKey(face), face.bold, face.italic]),
    [
      ["JetBrains Mono", false, false],
      ["JetBrains Mono Bold", true, false],
      ["JetBrains Mono Italic", false, true],
    ],
  );
  assert.deepEqual(fonts.map(storedPitchAndFamily), [0x31, 0x2000031, 0x1000031]);
  assert.throws(() => readTextFont("JetBrainsMono-Bold.ttf", boldBytes), RangeError);
  assert.throws(() => readFontFace("../JetBrainsMono-Bold.ttf", boldBytes), /name alone/);
});

test("a text style names a registered face by its file, with its family and a fixed height", () => {
  const d = createDrawing({ units: "ftUS", fonts });
  d.textStyle({ name: "NOTE", font: file, height: 0.0805 });
  d.textStyle({ name: "NOTE-BOLD", font: "JetBrainsMono-Bold.ttf", height: 0.0805 });
  d.text([0, 0], "HT1863", { style: "NOTE" });
  d.text([0, 1], "HT1863", { style: "NOTE-BOLD", height: 0.2 });
  const drawing = d.build();

  assert.deepEqual(lint(drawing), []);
  // A text in a style of a fixed height takes it, unless it gives its own.
  assert.deepEqual(
    drawing.entities.map((e) => (e.kind === "text" ? e.height : undefined)),
    [0.0805, 0.2],
  );

  const dxf = toDXF(drawing);
  const style = named(dxf, "STYLE", "NOTE-BOLD");
  assert.deepEqual(valuesOf(style, 40), ["0.0805"]);
  assert.deepEqual(valuesOf(style, 3), ["JetBrainsMono-Bold.ttf"]);
  assert.deepEqual(valuesOf(style, 1001), ["ACAD"]);
  assert.deepEqual(valuesOf(style, 1000), ["JetBrains Mono"]);
  assert.deepEqual(valuesOf(style, 1071), [String(0x2000031)]);
  assert.deepEqual(valuesOf(named(dxf, "STYLE", "NOTE"), 1071), [String(0x31)]);

  const header = pairs(dxf);
  const insunits = header.findIndex(([, value]) => value === "$INSUNITS");
  assert.deepEqual(header.slice(insunits + 1, insunits + 4), [
    [70, "21"],
    [9, "$MEASUREMENT"],
    [70, "0"],
  ]);

  const svg = toSVG(drawing);
  assert.match(svg, /data-font="JetBrains Mono"/);
  assert.match(svg, /data-font="JetBrains Mono Bold"/);
});

/**
 * An sfnt of the tag and tables given, each table empty: enough for a reader to say what the file
 * holds from its own bytes.
 */
function sfnt(version: number, tags: readonly string[]): Uint8Array {
  const out = new Uint8Array(12 + 16 * tags.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, version);
  view.setUint16(4, tags.length);
  tags.forEach((tag, i) => {
    for (let k = 0; k < 4; k++) out[12 + 16 * i + k] = tag.charCodeAt(k);
    view.setUint32(12 + 16 * i + 8, out.length);
  });

  return out;
}

test("a face's .otf file of TrueType outlines is a face as its .ttf is, in DXF, DWG, lint, SVG and PDF", async () => {
  // An OpenType font of TrueType outlines is the same sfnt as a .ttf, under another name.
  const otfFile = "JetBrainsMono-Regular.otf";
  const otfBytes = new Uint8Array(bytes);
  const otf = readFontFace(otfFile, otfBytes);
  assert.equal(otf.file, otfFile);
  assert.equal(fontFaceKey(otf), "JetBrains Mono");
  assert.equal(readTextFont("JETBRAINSMONO.OTF", otfBytes).family, "JetBrains Mono");

  const d = createDrawing({ units: "ftUS", fonts: [otf] });
  d.textStyle({ name: "NOTE", font: otfFile, height: 0.0805 });
  d.layout("S-1", { paper: "ARCH C" }, () => {
    d.text([1, 1], "HT1863", { style: "NOTE", align: "center" });
    d.paragraph("\\pxqj;THE STATION IS A DISK.", { at: [1, 10], width: 3, style: "NOTE" });
  });
  const drawing = d.build();
  assert.deepEqual(lint(drawing), []);
  assert.deepEqual(lintDWG(drawing), []);

  const dxf = toDXF(drawing);
  const style = named(dxf, "STYLE", "NOTE");
  assert.deepEqual(valuesOf(style, 3), [otfFile]);
  assert.deepEqual(valuesOf(style, 1000), ["JetBrains Mono"]);
  assert.deepEqual(valuesOf(style, 1071), [String(0x31)]);

  for (const read of [await readDXF(dxf), await readDWG(toDWG(drawing))]) {
    const held = read.textStyles.find((s) => s.name === "NOTE");
    assert.equal(held?.font, otfFile);
    assert.equal(held?.family, "JetBrains Mono");
  }

  // The same face from either file measures the same.
  const ttf = createDrawing({ units: "ftUS", fonts: [regular] });
  ttf.textStyle({ name: "NOTE", font: file, height: 0.0805 });
  ttf.layout("S-1", { paper: "ARCH C" }, () => {
    ttf.text([1, 1], "HT1863", { style: "NOTE", align: "center" });
    ttf.paragraph("\\pxqj;THE STATION IS A DISK.", { at: [1, 10], width: 3, style: "NOTE" });
  });
  const svg = toSVG(drawing, { layout: "S-1" });
  assert.match(svg, /data-font="JetBrains Mono"/);
  assert.equal(svg, toSVG(ttf.build(), { layout: "S-1" }));

  const missing: string[] = [];

  const pdf = new TextDecoder("latin1").decode(
    toPDF(drawing, {
      fonts: { [fontFaceKey(otf)]: otfBytes },
      deflate: (data) => deflateSync(data),
      missing: (_layer, character) => missing.push(character),
    }),
  );

  assert.deepEqual(missing, []);
  assert.equal(pdf.match(/\/FontFile2/g)?.length, 1);
  assert.match(pdf, /\/BaseFont \/[A-Z]{6}\+JetBrainsMono-Regular/);
});

test("a face of PostScript outlines, or a collection, is refused from its own bytes", () => {
  // Tagged OTTO, as an OpenType font of CFF outlines is.
  for (const [name, data] of [
    ["Nimbus-Regular.otf", sfnt(0x4f54544f, ["CFF ", "head", "OS/2"])],
    ["Nimbus-Regular.otf", sfnt(0x4f54544f, ["CFF2", "head", "fvar"])],
    // The TrueType tag over CFF outlines, under either name: the bytes decide, not the name.
    ["Nimbus-Regular.ttf", sfnt(0x00010000, ["CFF ", "head", "OS/2"])],
    ["Nimbus-Regular.otf", sfnt(0x00010000, ["CFF2", "head"])],
  ] as const) {
    assert.throws(() => readFontFace(name, data), {
      name: "RangeError",
      message:
        /PostScript \(CFF\) outlines, which the leading CAD app cannot use.*build of the font with TrueType outlines/,
    });
    assert.throws(() => readTextFont(name, data), /PostScript \(CFF\) outlines/);
  }

  // A PDF does not embed one either, whatever its file says it is.
  assert.equal(pdfFace("Nimbus Sans", sfnt(0x00010000, ["CFF ", "head"])), "Courier");

  // A collection holds several faces: refused by its name and by its bytes.
  for (const name of ["Noto.ttc", "Noto.otc", "Noto.TTC"])
    assert.throws(() => readFontFace(name, bytes), /not a collection \(\.ttc or \.otc\)/);
  const collection = sfnt(0x74746366, []);

  for (const name of ["Noto.ttf", "Noto.otf"])
    assert.throws(() => readFontFace(name, collection), {
      name: "RangeError",
      message: /is a font collection, which holds several faces/,
    });

  // The rules that held for a .ttf hold for a .otf.
  for (const name of ["../face.otf", "fonts/face.otf", "c:face.otf", "a\nb.otf", "a\u007fb.otf"])
    assert.throws(() => readFontFace(name, bytes), /name alone/);
  assert.throws(() => readFontFace("a".repeat(252) + ".otf", bytes), /name alone/);
  assert.equal(readFontFace("a".repeat(251) + ".otf", bytes).file.length, 255);
  assert.throws(() => readFontFace("face.woff2", bytes), /name alone/);
});

test("a style's face takes the whole definition: registered, R2018 only, and a file once", () => {
  assert.throws(
    () => createDrawing({ fonts: [{ ...regular }] }),
    /each face must be one readFontFace or readTextFont measured/,
  );
  assert.throws(() => createDrawing({ fonts: [regular, regular] }), /given twice/);
  // An R12 drawing has no TrueType faces of its own.
  assert.throws(() => createDrawing({ dxf: "R12", fonts }), /fonts/);
  const d = createDrawing({ fonts });
  // A face the drawing does not register.
  assert.throws(() => d.textStyle({ name: "X", font: "Other-Bold.ttf" }), /font/);
  assert.throws(() => d.textStyle({ name: "X", font: file, height: -1 }), /height/);
  assert.match(
    lint({ ...d.build(), fonts: wrong([{ file: "x.otf" }]) })
      .map((p) => p.message)
      .join("\n"),
    /fonts must be a list of faces/,
  );
});

test("lint refuses a face of plain data that the writers could not hold, as the builder does", () => {
  const d = createDrawing({ fonts });
  d.textStyle({ name: "NOTE", font: file });
  const built = d.build();
  const plain = { ...regular };
  assert.deepEqual(lint({ ...built, fonts: [plain] }), []);

  // A family or a file with a line break would end a DXF group early and inject groups of its own.
  const injected = "JetBrains Mono\r\n  0\r\nLINE";

  for (const face of [
    { ...plain, family: injected },
    { ...plain, file: "JetBrains\nMono.ttf" },
    { ...plain, file: "JetBrainsMono.ttc" },
    { ...plain, file: "fonts/JetBrainsMono.otf" },
    { ...plain, family: "x".repeat(128) },
    { ...plain, bold: "yes" },
    { ...plain, pitchAndFamily: 7 },
    { ...plain, capHeight: -1 },
  ]) {
    const drawing: Drawing = { ...built, fonts: wrong<NonNullable<Drawing["fonts"]>>([face]) };
    assert.match(lint(drawing)[0]?.message ?? "", /fonts must be a list of faces/);
    assert.throws(() => toDXF(drawing), DrawingError);
    assert.throws(() => toDWG(drawing), DrawingError);
  }

  // Past lint, the writer itself refuses a value with a line break.
  const style = built.textStyles?.[0];
  assert.ok(style);
  assert.throws(
    () =>
      toDXFR2018({
        ...built,
        fonts: [{ ...plain, family: injected }],
        textStyles: [style],
      }),
    /holds no line break/,
  );
});

test("a paragraph sets a run in its family's bold face with \\f, and keeps the codes it is given", () => {
  const d = createDrawing({ units: "ft", fonts });
  d.textStyle({ name: "NOTE", font: file, height: 0.1 });

  const value: string =
    "\\pxqj;THE STATION IS A DISK SET IN CONCRETE. {\\fJetBrains Mono|b1|i0|c0|p49;GEOMETRIC DATUMS:} NORTH AMERICAN DATUM OF 1983\\PSECOND PARAGRAPH.";

  d.layout("S-1", { paper: "ARCH C" }, () =>
    d.paragraph(value, {
      at: [1, 10],
      width: 3,
      style: "NOTE",
      align: "left",
      valign: "top",
      lineSpacing: 1.2,
      lineSpacingStyle: "exactly",
    }),
  );
  const drawing = d.build();
  assert.deepEqual(lint(drawing), []);

  const mtext = records(toDXF(drawing)).find((record) => record[0]?.[1] === "MTEXT")!;
  assert.deepEqual(valuesOf(mtext, 1), [value]);
  assert.deepEqual(valuesOf(mtext, 71), ["1"]); // top left
  assert.deepEqual(valuesOf(mtext, 73), ["2"]); // exactly
  assert.deepEqual(valuesOf(mtext, 44), ["1.2"]);
  assert.deepEqual(valuesOf(mtext, 41), ["3"]);

  const svg = toSVG(drawing, { layout: "S-1" });
  assert.match(svg, /data-font="JetBrains Mono Bold"[^>]*>GEOMETRIC/);

  // The PDF embeds each face by its key.
  const missing: string[] = [];

  const pdf = new TextDecoder("latin1").decode(
    toPDF(drawing, {
      fonts: { [fontFaceKey(regular)]: bytes, [fontFaceKey(bold)]: boldBytes },
      deflate: (data) => deflateSync(data),
      missing: (_layer, character) => missing.push(character),
    }),
  );

  assert.deepEqual(missing, []);
  assert.equal(pdf.match(/\/FontFile2/g)?.length, 2);

  // A face of the drawing's is named only in a paragraph whose style is set in one.
  d.textStyle({ name: "PLAIN", font: "Arial" });
  assert.throws(
    () => d.paragraph(value, { at: [0, 0], width: 3, style: "PLAIN" }),
    /names a face the drawing registers/,
  );
});

test("a paper of the firm's own size plots full bleed on its own media", async () => {
  const paper = { name: "APOLLO 18X26", width: 26, height: 18 };
  const d = createDrawing({ units: "ft" });
  d.layer("V-NPLT", { color: 6, plot: false });
  d.line([-10, 0], [10, 0]);
  d.layout("ROS-1", { paper }, (sheet) =>
    d.layer("V-NPLT", () => sheet.viewport([1, 1], 16, 16, { center: [0, 0], ratio: 240 })),
  );
  const drawing = d.build();
  assert.deepEqual(lint(drawing), []);
  assert.deepEqual(drawing.layouts?.[0]?.paper, paper);

  const layout = records(toDXF(drawing)).filter((record) => record[0]?.[1] === "LAYOUT")[1]!;
  assert.deepEqual(valuesOf(layout, 2), ["DWG To PDF.pc3"]);
  assert.deepEqual(valuesOf(layout, 4), ["APOLLO 18X26_(26.00_x_18.00_Inches)"]);
  assert.deepEqual(valuesOf(layout, 44), ["660.400024"]);
  assert.deepEqual(valuesOf(layout, 45), ["457.200012"]);
  // Full bleed: no margin on any side.
  assert.deepEqual(
    [40, 41, 42, 43].map((code) => valuesOf(layout, code)),
    [["0"], ["0"], ["0"], ["0"]],
  );
  assert.match(toSVG(drawing, { layout: "ROS-1" }), /data-paper="APOLLO 18X26"/);

  const read = await readDWG(toDWG(drawing));
  assert.equal(read.layouts[0]?.media, "APOLLO 18X26_(26.00_x_18.00_Inches)");

  for (const wrong of [
    { name: "A/B", width: 26, height: 18 },
    { name: "A", width: 0, height: 18 },
    { name: "A", width: 26, height: 500 },
  ]) {
    assert.throws(() => d.layout("X", { paper: wrong }, () => {}), /paper/i, wrong.name);
  }
});

/** A drawing in the firm's standard that plots with `plotStyles`. */
function sheet(plotStyles: Drawing["plotStyles"], named: boolean): Drawing {
  const d = createDrawing({ units: "ftUS", fonts, ...(plotStyles && { plotStyles }) });
  d.textStyle({ name: "PSR081-001X", font: file, height: 0.0805 });
  d.layer("V-CTRL-SYMB-S05A", {
    color: 1,
    description: "Control symbols",
    ...(named && { plotStyle: "Black" }),
  });
  d.layer("V-ANNO-TEXT", { color: 7 });
  d.layer("V-NPLT", { color: 6, plot: false });
  d.layer("V-CTRL-SYMB-S05A", () => {
    d.circle([100, 100], 5);
    d.line([0, 0], [200, 200], named ? { id: "tie", plotStyle: "Screened_50" } : { id: "tie" });
  });
  d.layer("V-ANNO-TEXT", () => d.text([100, 110], "HT1863", { height: 3 }));
  d.layout("ROS-1", { paper: { name: "APOLLO 18X26", width: 26, height: 18 } }, (s) => {
    d.layer("V-NPLT", () =>
      s.viewport([1, 1], 16, 16, {
        center: [100, 100],
        ratio: 240,
        twist: 15,
        frozenLayers: ["V-ANNO-TEXT"],
      }),
    );
    d.layer("V-ANNO-TEXT", () =>
      d.paragraph("\\pxqj;THE STATION IS A DISK SET IN CONCRETE.", {
        at: [18, 16],
        width: 6,
        style: "PSR081-001X",
        align: "left",
        valign: "top",
        lineSpacing: 1.2,
        lineSpacingStyle: "exactly",
      }),
    );
  });

  return d.build();
}

test("a firm's color-dependent table is the page setup's of model space and each layout", async () => {
  const drawing = sheet({ table: "Apollo.ctb" }, false);
  assert.deepEqual(lint(drawing), []);
  const dxf = toDXF(drawing);
  const layouts = records(dxf).filter((record) => record[0]?.[1] === "LAYOUT");
  assert.deepEqual(
    layouts.map((record) => valuesOf(record, 7)),
    [["Apollo.ctb"], ["Apollo.ctb"]],
  );
  assert.ok(!dxf.includes("$PSTYLEMODE"));

  for (const read of [await readDXF(dxf), await readDWG(toDWG(drawing))]) {
    assert.equal(read.header.insunits, 21);
    assert.equal(read.layouts[0]?.plotStyleTable, "Apollo.ctb");
    assert.equal(read.layouts[0]?.plotter, "DWG To PDF.pc3");
    assert.deepEqual(read.layouts[0]?.viewports[0]?.frozenLayers, ["V-ANNO-TEXT"]);
    assert.ok(Math.abs((read.layouts[0]?.viewports[0]?.twist ?? 0) - 15) < 1e-9);
    const style = read.textStyles.find((s) => s.name === "PSR081-001X");
    assert.equal(style?.font, file);
    assert.equal(style?.height, 0.0805);
  }

  // A layout without a table of its own and a drawing without plot styles keep their defaults.
  const plain = createDrawing();
  plain.layout("A", { paper: "ARCH D", plotStyle: "Apollo.ctb" }, () => {});
  assert.deepEqual(
    records(toDXF(plain.build()))
      .filter((record) => record[0]?.[1] === "LAYOUT")
      .map((record) => valuesOf(record, 7)),
    [[""], ["Apollo.ctb"]],
  );
});

test("named plot styles: the dictionary holds each style, which layers and entities name", async () => {
  const drawing = sheet({ table: "Apollo.stb", named: ["Black", "Color", ...SCREENS] }, true);
  assert.deepEqual(lint(drawing), []);
  const dxf = toDXF(drawing);
  const all = pairs(dxf);
  const mode = all.findIndex(([, value]) => value === "$PSTYLEMODE");
  assert.deepEqual(all[mode + 1], [290, "0"]);

  const dictionary = records(dxf).find((record) => record[0]?.[1] === "ACDBDICTIONARYWDFLT")!;
  assert.deepEqual(valuesOf(dictionary, 3), ["Normal", "Black", "Color", ...SCREENS]);
  assert.deepEqual(valuesOf(dictionary, 340), [plotStyleHandle("Normal")]);
  assert.equal(records(dxf).filter((record) => record[0]?.[1] === "ACDBPLACEHOLDER").length, 12);
  assert.deepEqual(valuesOf(named(dxf, "LAYER", "V-CTRL-SYMB-S05A"), 390), [
    plotStyleHandle("Black"),
  ]);
  assert.deepEqual(valuesOf(named(dxf, "LAYER", "V-ANNO-TEXT"), 390), [plotStyleHandle("Normal")]);

  const line = records(dxf).find((record) => record[0]?.[1] === "LINE")!;
  assert.deepEqual(valuesOf(line, 390), [plotStyleHandle("Screened_50")]);
  assert.deepEqual(
    records(dxf)
      .filter((record) => record[0]?.[1] === "LAYOUT")
      .map((record) => valuesOf(record, 7)),
    [["Apollo.stb"], ["Apollo.stb"]],
  );

  // The layer's description, in the extended data of the layer standards' application.
  const layer = named(dxf, "LAYER", "V-CTRL-SYMB-S05A");
  assert.deepEqual(valuesOf(layer, 1001), ["AcAecLayerStandard"]);
  assert.deepEqual(valuesOf(layer, 1000), ["", "Control symbols"]);
  assert.ok(named(dxf, "APPID", "AcAecLayerStandard"));

  const read = await readDXF(dxf);
  assert.equal(read.layouts[0]?.plotStyleTable, "Apollo.stb");
});

test("toDWG writes named plot styles and layer descriptions as the DXF has them", async () => {
  const drawing = sheet({ table: "Apollo.stb", named: ["Black", "Color", ...SCREENS] }, true);
  assert.deepEqual(lintDWG(drawing), []);
  const bytes = toDWG(drawing);
  const read = await readDWG(bytes);
  assert.equal(read.layouts[0]?.plotStyleTable, "Apollo.stb");

  const { document } = readDWGBytes(bytes);
  const r = new Records(document);

  const decoded = (kind: string) =>
    [...Array(document.count).keys()].flatMap((i) => {
      if (r.kind(i) !== kind) return [];
      const d = r.decoded(i);

      if (isString(d)) assert.fail(d);

      return [{ hex: r.hex(i), rec: d.rec }];
    });

  const [dictionary] = decoded("ACDBDICTIONARYWDFLT");
  assert.deepEqual(dictionary?.rec["names"], ["Normal", "Black", "Color", ...SCREENS]);
  assert.deepEqual(
    decoded("ACDBPLACEHOLDER")
      .map((p) => p.hex)
      .sort(),
    ["Normal", "Black", "Color", ...SCREENS].map(plotStyleHandle).sort(),
  );

  const handleOf = (pointer: Value | undefined): string => {
    assert.ok(isRecord(pointer) && isNumber(pointer["value"]));

    return pointer["value"].toString(16).toUpperCase();
  };

  const layer = decoded("LAYER").find((l) => l.rec["name"] === "V-CTRL-SYMB-S05A")!;
  assert.equal(handleOf(layer.rec["plotStyle"]), plotStyleHandle("Black"));
  const eed = layer.rec["eed"];
  assert.ok(Array.isArray(eed) && eed.length === 1);

  const [line] = decoded("LINE");
  assert.equal(line?.rec["plotStyleFlags"], 3);
  assert.equal(handleOf(line?.rec["plotStyle"]), plotStyleHandle("Screened_50"));
});

test("plot styles follow the drawing's mode, and lint repeats each rule", () => {
  const styles = { table: "Apollo.stb", named: ["Black"] };
  assert.throws(() =>
    // @ts-expect-error a page setup names a .ctb or a .stb file
    createDrawing().layout("A", { paper: "ARCH D", plotStyle: "x.pc3" }, () => {}),
  );
  assert.throws(
    () => createDrawing().layout("A", { paper: "ARCH D", plotStyle: "Apollo.stb" }, () => {}),
    /plots by color/,
  );
  assert.throws(
    () =>
      createDrawing({ plotStyles: styles }).layout(
        "A",
        { paper: "ARCH D", plotStyle: "a.ctb" },
        () => {},
      ),
    /named plot styles/,
  );
  assert.throws(() => createDrawing({ plotStyles: { table: "Apollo.stb" } }), /named styles/);
  assert.throws(() => createDrawing({ plotStyles: { named: ["A;B"] } }), /plot style is named/);
  assert.throws(() => createDrawing().layer("A", { plotStyle: "Black" }), /plots by color/);
  assert.throws(
    () => createDrawing({ plotStyles: styles }).layer("A", { plotStyle: "Gray" }),
    /not one of the drawing's/,
  );
  assert.throws(
    () => createDrawing({ plotStyles: styles }).line([0, 0], [1, 1], { plotStyle: "Gray" }),
    /not one of the drawing's/,
  );
  assert.throws(() => createDrawing().layer("A", { description: "a\nb" }), /description/);

  const d = createDrawing({ plotStyles: styles });
  d.layer("A", { plotStyle: "black" }, () => d.line([0, 0], [1, 1], { plotStyle: "Normal" }));
  const drawing = d.build();
  assert.deepEqual(lint(drawing), []);

  const messages = (over: Partial<Drawing>): string[] =>
    lint({ ...drawing, ...over }).map((p) => `${p.rule}: ${p.message}`);

  assert.match(messages({ plotStyles: { table: "Apollo.ctb", named: [] } })[0] ?? "", /plot-style/);
  const { plotStyles: _named, ...byColor } = drawing;
  assert.match(
    lint(byColor).map((p) => `${p.rule}: ${p.message}`)[0] ?? "",
    /plot-style: .*plots by color/,
  );
  assert.match(
    messages({ layers: [{ name: "A", color: 7, description: "x".repeat(300) }] })[0] ?? "",
    /layer-state: .*description/,
  );
});
