// A drawing's settings, the header variables a CAD standard sets; the dimension and leader style
// values a standard's template gives; Standard set as one of the drawing's styles; and the
// description of Continuous. Without them a drawing writes as before.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createDrawing,
  DrawingError,
  fromJSON,
  lint,
  toDWG,
  toDXF,
  toJSON,
  toSVG,
  type Drawing,
  type DrawingSettings,
} from "../src/index.ts";
import { readDWGBytes } from "../src/read/dwg/reader.ts";
import { readHeader } from "../src/read/dwg/sections.ts";
import { sectionOf } from "../src/write/dwg/edit-add.ts";
import { pairs, recordFields, records } from "./dxf-groups.ts";
import { dataOf, wrong, type Data } from "./values.ts";

/** Every setting, as a firm's standard gives it. */
const SURVEY: DrawingSettings = {
  lengthUnits: "decimal",
  lengthPrecision: 4,
  angleUnits: "surveyors",
  anglePrecision: 4,
  angleBase: 0,
  angleDirection: "counterclockwise",
  polylineLinetypeGeneration: true,
  showLineweights: true,
  paperLinetypeScale: true,
  newLinetypeScale: 1,
  textStyle: "sheet-note-large",
  textHeight: 0.086,
  dimensionStyle: "DIM-001X",
  mirrorText: false,
  fill: true,
  attributeDisplay: "normal",
  retainXrefLayers: true,
  extendedNames: true,
  proxyGraphics: true,
  currentLinetype: "ByLayer",
};

const DIMS = {
  textStyle: "SHEET-NOTE",
  textHeight: 0.0805,
  arrowSize: 0.0625,
  extensionOffset: 0.0625,
  extensionBeyond: 0.0625,
  textGap: 0.04,
  precision: 2,
  angleUnits: "degrees-minutes-seconds",
  anglePrecision: 4,
} as const;

const TEMPLATE = {
  centerMark: 0.0625,
  baselineSpacing: 0.25,
  fixedExtensionLength: 0.0625,
  dimensionLineColor: "ByLayer",
  extensionLineColor: "ByLayer",
  textColor: "ByLayer",
  dimensionLineweight: "ByLayer",
  extensionLineweight: "ByLayer",
} as const;

const LEADERS = {
  textStyle: "SHEET-NOTE",
  textHeight: 0.0805,
  arrowSize: 0.0625,
  landing: 0.125,
  gap: 0.04,
} as const;

const LEADER_TEMPLATE = {
  alignSpace: 0.0625,
  breakGap: 0.0625,
  textColor: "ByLayer",
  lineColor: "ByLayer",
  lineweight: "ByLayer",
} as const;

/** A survey sheet's styles, with the template's values or without, and its settings or none. */
function survey(options: { template?: boolean; settings?: DrawingSettings } = {}): Drawing {
  const template = options.template ?? true;

  const d = createDrawing({
    units: "ftUS",
    ...(options.settings && { settings: options.settings }),
    ...(template && { continuousDescription: "" }),
  });

  d.textStyle({ name: "SHEET-NOTE", font: "Arial", height: 0.0805 });
  d.textStyle({ name: "SHEET-NOTE-LARGE", font: "Arial", height: 0.086 });
  d.dimensionStyle({
    name: "DIM-001X",
    ...DIMS,
    ...(template && { ...TEMPLATE, asStandard: true }),
  });
  d.dimensionStyle({ name: "DIM-100X", ...DIMS, ...(template && TEMPLATE), scale: 100 });
  d.leaderStyle({
    name: "DIM-001X",
    ...LEADERS,
    ...(template && { ...LEADER_TEMPLATE, asStandard: true }),
  });
  d.layer("V-ANNO", { color: 3, lineweight: 0.25 }, () => {
    d.linearDimension([0, 0], [100, 0], [0, -20], { style: "DIM-100X", color: 1, id: "width" });
    d.leader("NOTE", { style: "DIM-001X", at: [120, 50], to: [100, 0], color: 1 });
  });

  return d.build();
}

/** Each variable of a DXF's header after `$MEASUREMENT` and before `$XEDIT`, with its value. */
function headerOf(dxf: string): Map<string, string> {
  const groups = pairs(dxf);
  const end = groups.findIndex(([code, value]) => code === 0 && value === "ENDSEC");
  const out = new Map<string, string>();

  for (let i = 0; i < end; i++) {
    const [code, value] = groups[i]!;

    if (code === 9) out.set(value, groups[i + 1]![1]);
  }

  return out;
}

/** The DWG header's variables of these names. */
function dwgHeader(drawing: Drawing, names: readonly string[]): Data {
  const { document } = readDWGBytes(toDWG(drawing));
  const vars = dataOf(readHeader(sectionOf(document, "AcDb:Header")!, document.format).vars);

  return Object.fromEntries(names.map((name) => [name, vars[name]!]));
}

test("toDXF writes each setting in the header, a style by the drawing's own spelling", () => {
  const drawing = survey({ settings: SURVEY });
  assert.deepEqual(lint(drawing), []);
  const header = headerOf(toDXF(drawing));

  assert.deepEqual(
    [
      "$LUNITS",
      "$LUPREC",
      "$AUNITS",
      "$AUPREC",
      "$ANGBASE",
      "$ANGDIR",
      "$PLINEGEN",
      "$LWDISPLAY",
      "$PSLTSCALE",
      "$CELTSCALE",
      "$TEXTSTYLE",
      "$TEXTSIZE",
      "$MIRRTEXT",
      "$FILLMODE",
      "$ATTMODE",
      "$EXTNAMES",
      "$PROXYGRAPHICS",
      "$CELTYPE",
      "$VISRETAIN",
      "$DIMSTYLE",
    ].map((name) => `${name}=${header.get(name)}`),
    [
      "$LUNITS=2",
      "$LUPREC=4",
      "$AUNITS=4",
      "$AUPREC=4",
      "$ANGBASE=0",
      "$ANGDIR=0",
      "$PLINEGEN=1",
      "$LWDISPLAY=1",
      "$PSLTSCALE=1",
      "$CELTSCALE=1",
      "$TEXTSTYLE=SHEET-NOTE-LARGE",
      "$TEXTSIZE=0.086",
      "$MIRRTEXT=0",
      "$FILLMODE=1",
      "$ATTMODE=1",
      "$EXTNAMES=1",
      "$PROXYGRAPHICS=1",
      "$CELTYPE=ByLayer",
      "$VISRETAIN=1",
      "$DIMSTYLE=DIM-001X",
    ],
  );
});

test("the header's dimension variables are the current style's, group for group", () => {
  const dxf = toDXF(survey({ settings: SURVEY }));
  const header = headerOf(dxf);
  const style = recordFields(dxf, "DIMSTYLE", "AcDbDimStyleTableRecord", 1);
  assert.equal(style[0], "2=DIM-001X");

  const byCode = new Map<string, string>(
    Object.entries({
      40: "$DIMSCALE",
      41: "$DIMASZ",
      42: "$DIMEXO",
      43: "$DIMDLI",
      44: "$DIMEXE",
      49: "$DIMFXL",
      73: "$DIMTIH",
      74: "$DIMTOH",
      77: "$DIMTAD",
      78: "$DIMZIN",
      140: "$DIMTXT",
      141: "$DIMCEN",
      144: "$DIMLFAC",
      147: "$DIMGAP",
      172: "$DIMTOFL",
      174: "$DIMTIX",
      176: "$DIMCLRD",
      177: "$DIMCLRE",
      178: "$DIMCLRT",
      179: "$DIMADEC",
      271: "$DIMDEC",
      275: "$DIMAUNIT",
      277: "$DIMLUNIT",
      278: "$DIMDSEP",
      371: "$DIMLWD",
      372: "$DIMLWE",
    }),
  );

  const held = style
    .slice(2)
    .filter((group) => !group.startsWith("340="))
    .map((group) => {
      const at = group.indexOf("=");

      return `${byCode.get(group.slice(0, at))}=${group.slice(at + 1)}`;
    });

  assert.deepEqual(
    held,
    held.map((group) => `${group.split("=")[0]}=${header.get(group.split("=")[0]!)}`),
  );
  assert.equal(header.get("$DIMTXSTY"), "SHEET-NOTE");
  // The template's values, as the Python writer's drawing has them.
  assert.deepEqual(
    ["$DIMCEN", "$DIMDLI", "$DIMFXL", "$DIMCLRD", "$DIMCLRE", "$DIMCLRT", "$DIMLWD", "$DIMLWE"].map(
      (name) => header.get(name),
    ),
    ["0.0625", "0.25", "0.0625", "256", "256", "256", "-1", "-1"],
  );
  assert.deepEqual(
    ["$DIMAUNIT", "$DIMADEC", "$DIMTAD", "$DIMTIH", "$DIMTOH", "$DIMZIN", "$DIMDSEP"].map((name) =>
      header.get(name),
    ),
    ["1", "4", "1", "0", "0", "0", "46"],
  );
});

test("Standard takes the values of the style that gives it them", () => {
  const dxf = toDXF(survey());
  const standard = recordFields(dxf, "DIMSTYLE", "AcDbDimStyleTableRecord", 0);
  const own = recordFields(dxf, "DIMSTYLE", "AcDbDimStyleTableRecord", 1);
  assert.equal(standard[0], "2=Standard");
  assert.deepEqual(standard.slice(1), own.slice(1));

  const leaderStyles = records(dxf).filter((record) => record[0]![1] === "MLEADERSTYLE");
  assert.equal(leaderStyles.length, 2);

  const [first, second] = leaderStyles.map((record) =>
    record.filter(([code]) => code !== 5).map(([code, value]) => `${code}=${value}`),
  );

  assert.deepEqual(first, second);

  // The plain drawing writes the leading CAD app's own Standard styles.
  const plain = toDXF(survey({ template: false }));
  assert.deepEqual(recordFields(plain, "DIMSTYLE", "AcDbDimStyleTableRecord", 0).slice(1), [
    "70=0",
    "340=10",
  ]);
});

test("a template's dimension and leader style values are written as given", () => {
  const dxf = toDXF(survey());
  const own = recordFields(dxf, "DIMSTYLE", "AcDbDimStyleTableRecord", 1);

  for (const group of [
    "43=0.25",
    "49=0.0625",
    "141=0.0625",
    "176=256",
    "177=256",
    "178=256",
    "179=4",
    "275=1",
    "371=-1",
    "372=-1",
  ]) {
    assert.ok(own.includes(group), group);
  }

  const style = recordFields(dxf, "MLEADERSTYLE", "AcDbMLeaderStyle", 1);

  for (const group of ["91=-1073741824", "92=-1", "93=-1073741824", "46=0.0625", "143=0.0625"]) {
    assert.ok(style.includes(group), group);
  }

  // The leader holds its own colors and lineweight ByBlock in place of the style's ByLayer, so it
  // draws as tsdraft draws it.
  const leader = recordFields(dxf, "MULTILEADER", "AcDbMLeader");
  const flags = Number(leader[leader.indexOf("340=" + style[0]) + 1]?.split("=")[1] ?? "0");
  assert.ok(leader.some((group) => group.startsWith("90=")));
  void flags;

  const override = leader
    .filter((group) => group.startsWith("90="))
    .map((group) => Number(group.slice(3)))
    .find((value) => (value & (1 << 10)) !== 0);

  assert.ok(override !== undefined);
  assert.equal(override & ((1 << 1) | (1 << 3) | (1 << 15)), (1 << 1) | (1 << 3) | (1 << 15));
});

test("the picture of a dimension draws its parts ByLayer as its style says", () => {
  const dxf = toDXF(survey());

  const picture = records(dxf).filter((record) =>
    record.some(([code, value]) => code === 0 && ["LINE", "SOLID", "MTEXT"].includes(value)),
  );

  const colors = new Set(
    picture.flatMap((record) => record.filter(([code]) => code === 62).map(([, v]) => v)),
  );

  assert.deepEqual([...colors], ["256"]);

  // The dimension is red on a green layer: its parts draw green, as the leading CAD app draws them.
  const svg = toSVG(survey());
  const group = /<g [^>]*data-id="width"[^>]*>([\s\S]*?)<\/g>/.exec(svg)![1]!;

  const plain = /<g [^>]*data-id="width"[^>]*>([\s\S]*?)<\/g>/.exec(
    toSVG(survey({ template: false })),
  )![1]!;

  assert.notEqual(group, plain);
  assert.doesNotMatch(group, /#ff0000/i);
  assert.match(plain, /#ff0000/i);
});

test("toDWG writes the settings and the current dimension style's variables in its header", () => {
  const drawing = survey({ settings: SURVEY });

  const vars = dwgHeader(drawing, [
    "LUNITS",
    "LUPREC",
    "AUNITS",
    "AUPREC",
    "ANGBASE",
    "ANGDIR",
    "PLINEGEN",
    "PSLTSCALE",
    "CELTSCALE",
    "TEXTSIZE",
    "MIRRTEXT",
    "FILLMODE",
    "ATTMODE",
    "VISRETAIN",
    "PROXYGRAPHICS",
    "CELTYPE",
    "flags",
    "DIMCEN",
    "DIMDLI",
    "DIMFXL",
    "DIMTXT",
    "DIMASZ",
    "DIMAUNIT",
    "DIMADEC",
    "DIMLWD",
    "DIMLWE",
    "DIMCLRD",
  ]);

  assert.deepEqual(vars, {
    LUNITS: 2,
    LUPREC: 4,
    AUNITS: 4,
    AUPREC: 4,
    ANGBASE: 0,
    ANGDIR: 0,
    PLINEGEN: 1,
    PSLTSCALE: 1,
    CELTSCALE: 1,
    TEXTSIZE: 0.086,
    MIRRTEXT: 0,
    FILLMODE: 1,
    ATTMODE: 1,
    VISRETAIN: 1,
    PROXYGRAPHICS: 1,
    // A hard pointer to the ByLayer linetype; Continuous is the next handle.
    CELTYPE: { code: 5, value: 10 },
    // LWDISPLAY on clears 0x200; XEDIT off sets 0x400; EXTNAMES sets 0x800.
    flags: 0x2c1d,
    DIMCEN: 0.0625,
    DIMDLI: 0.25,
    DIMFXL: 0.0625,
    DIMTXT: 0.0805,
    DIMASZ: 0.0625,
    DIMAUNIT: 1,
    DIMADEC: 4,
    DIMLWD: -1,
    DIMLWE: -1,
    DIMCLRD: { index: 0, rgb: -1073741824, flags: 0 },
  });
  assert.deepEqual(dwgHeader({ ...drawing, settings: { angleBase: 90 } }, ["ANGBASE"]), {
    ANGBASE: Math.PI / 2,
  });
  assert.deepEqual(dwgHeader({ ...drawing, settings: {} }, ["CELTYPE"]), {
    CELTYPE: { code: 5, value: 11 },
  });
  assert.deepEqual(dwgHeader({ ...drawing, settings: { showLineweights: false } }, ["flags"]), {
    flags: 0x2e1d,
  });
});

test("a drawing with none of these writes as before", () => {
  const drawing = survey({ settings: SURVEY });
  const { settings: _, continuousDescription: __, ...rest } = drawing;

  const strip = (d: Drawing): Drawing => ({
    ...d,
    dimensionStyles: d.dimensionStyles!.map((style) => {
      const {
        centerMark: _a,
        baselineSpacing: _b,
        fixedExtensionLength: _c,
        dimensionLineColor: _d,
        extensionLineColor: _e,
        textColor: _f,
        dimensionLineweight: _g,
        extensionLineweight: _h,
        asStandard: _i,
        ...plain
      } = style;

      return plain;
    }),
    leaderStyles: d.leaderStyles!.map((style) => {
      const {
        alignSpace: _a,
        breakGap: _b,
        textColor: _c,
        lineColor: _d,
        lineweight: _e,
        asStandard: _f,
        ...plain
      } = style;

      return plain;
    }),
  });

  const plain = survey({ template: false });
  assert.equal(toDXF(strip(rest)), toDXF(plain));
  assert.deepEqual(toDWG(strip(rest)), toDWG(plain));
  assert.match(toDXF(plain), /\r\nContinuous\r\n70\r\n0\r\n3\r\nSolid line\r\n/);
  assert.match(toDXF(drawing), /\r\nContinuous\r\n70\r\n0\r\n3\r\n\r\n/);
});

test("the builder, lint and the parser refuse settings that are wrong", () => {
  assert.throws(
    () => createDrawing({ settings: wrong<DrawingSettings>({ lengthUnit: "decimal" }) }),
    /settings has no setting "lengthUnit"/,
  );
  assert.throws(
    () => createDrawing({ settings: { lengthPrecision: wrong<4>(9) } }),
    /settings.lengthPrecision must be a whole number from 0 to 8, not 9/,
  );
  // @ts-expect-error: tsdraft draws fills filled.
  assert.throws(() => createDrawing({ settings: { fill: false } }), /settings.fill must be true/);
  assert.throws(
    // @ts-expect-error: tsdraft draws each attribute.
    () => createDrawing({ settings: { attributeDisplay: "off" } }),
    /settings.attributeDisplay must be "normal" or "all"/,
  );
  assert.throws(
    () => createDrawing({ settings: { angleBase: 360 } }),
    /settings.angleBase must be a number of degrees from 0 up to 360/,
  );
  assert.throws(
    () => createDrawing({ dxf: "R12", settings: { lengthUnits: "decimal" } }),
    /no settings to R12 drawings/,
  );
  assert.throws(
    () => createDrawing({ continuousDescription: "a\nb" }),
    /continuousDescription: its description/,
  );

  const drawing = survey({ settings: SURVEY });
  assert.deepEqual(
    lint({ ...drawing, settings: { textStyle: "NOTES", dimensionStyle: "DIM-002X" } }).map(
      (p) => `${p.rule}: ${p.message}`,
    ),
    [
      'undefined-text-style: settings.textStyle: Text style "NOTES" is not defined. The header holds the current text style by its name, which would lead to no style',
      'undefined-dimension-style: settings.dimensionStyle: Dimension style "DIM-002X" is not defined. The header holds the current dimension style by its name, which would lead to no style',
    ],
  );
  assert.deepEqual(
    lint({ ...drawing, settings: wrong<DrawingSettings>("decimal") }).map((p) => p.message),
    ["settings must be an object of the drawing's settings"],
  );
  assert.throws(() => toDXF({ ...drawing, settings: { textStyle: "NOTES" } }), DrawingError);

  const json = toJSON(drawing);
  assert.deepEqual(fromJSON(json), drawing);
  assert.throws(
    () => fromJSON({ ...JSON.parse(json), continuousDescription: 1 }),
    /continuousDescription must be a string/,
  );
});

test("one style of each kind at most gives Standard its values, and new fields are checked", () => {
  const d = createDrawing();
  d.dimensionStyle({ name: "A", ...DIMS, textStyle: "Standard", asStandard: true });
  assert.throws(
    () => d.dimensionStyle({ name: "B", ...DIMS, textStyle: "Standard", asStandard: true }),
    /asStandard: the dimension style "A" already gives Standard its values/,
  );
  d.leaderStyle({ name: "A", ...LEADERS, textStyle: "Standard", asStandard: true });
  assert.throws(
    () => d.leaderStyle({ name: "B", ...LEADERS, textStyle: "Standard", asStandard: true }),
    /asStandard: the leader style "A" already gives Standard its values/,
  );
  // The refused styles took no handle, so they may be defined without it.
  d.dimensionStyle({ name: "B", ...DIMS, textStyle: "Standard" });
  d.leaderStyle({ name: "B", ...LEADERS, textStyle: "Standard" });
  const built = d.build();
  assert.deepEqual(lint(built), []);
  assert.deepEqual(
    lint({
      ...built,
      dimensionStyles: built.dimensionStyles!.map((style) => ({ ...style, asStandard: true })),
      leaderStyles: built.leaderStyles!.map((style) => ({ ...style, asStandard: true })),
    }).map((p) => p.message),
    [
      'Dimension style "B": asStandard: the dimension style "A" already gives Standard its values, and Standard can take one style\'s',
      'Leader style "B": asStandard: the leader style "A" already gives Standard its values, and Standard can take one style\'s',
    ],
  );

  assert.throws(
    () =>
      // @ts-expect-error: a part is ByBlock or ByLayer.
      d.dimensionStyle({ name: "C", ...DIMS, textStyle: "Standard", textColor: 1 }),
    /textColor must be "ByBlock" or "ByLayer"/,
  );
  assert.throws(
    () => d.dimensionStyle({ name: "C", ...DIMS, textStyle: "Standard", centerMark: -1 }),
    /centerMark: /,
  );
  assert.throws(
    () =>
      d.dimensionStyle({ name: "C", ...DIMS, textStyle: "Standard", dimensionLineweight: 0.11 }),
    /dimensionLineweight: A lineweight must be one of the leading CAD app's/,
  );
  assert.throws(
    () => d.leaderStyle({ name: "C", ...LEADERS, textStyle: "Standard", lineweight: 0.11 }),
    /lineweight: A lineweight must be one of the leading CAD app's/,
  );
  assert.throws(
    () => d.leaderStyle({ name: "C", ...LEADERS, textStyle: "Standard", breakGap: -1 }),
    /breakGap: /,
  );
});
