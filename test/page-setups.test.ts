// A firm's scale list, the page setup of the model tab and the model's limits, written to DXF and
// DWG as the firm's CAD standard sets them, and refused where the leading CAD app could not hold
// them.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createDrawing,
  DrawingError,
  fromJSON,
  lint,
  lintDWG,
  readDWG,
  scaleHandle,
  scaleListHandle,
  toDWG,
  toDXF,
  toJSON,
  type Drawing,
  type DrawingOptions,
  type NamedScale,
} from "../src/index.ts";
import { readDWGBytes } from "../src/read/dwg/reader.ts";
import { readClasses, readHeader } from "../src/read/dwg/sections.ts";
import { sectionOf } from "../src/write/dwg/edit-add.ts";
import { Records } from "../src/write/dwg/edit-records.ts";
import { isString } from "../src/guards.ts";
import { pairs, recordFields, records } from "./dxf-groups.ts";
import { dataOf, wrong } from "./values.ts";

/** A firm's list: 1:1, then 1" = N' for each N. */
const SCALES: readonly NamedScale[] = [
  { name: "1:1", paper: 1, drawing: 1 },
  ...[10, 20, 100, 2000, 120000].map((n) => ({
    name: `1" = ${n.toLocaleString("en-US")}'`,
    paper: 1,
    drawing: n,
  })),
];

const PAPER = { name: "APOLLO 18X26", width: 26, height: 18 } as const;

/** A drawing in survey feet with one sheet, and the options given. */
function survey(options: Omit<DrawingOptions, "units"> = {}, sheet = true): Drawing {
  const d = createDrawing({ units: "ftUS", ...options });
  d.line([1000, 2000], [1600, 2400]);

  if (sheet) {
    d.layout("SHEET 01", { paper: PAPER }, (s) => {
      s.viewport([1, 1], 20, 14, { center: [1300, 2200], ratio: 600 });
    });
  }

  return d.build();
}

/** The value of each header variable a DXF holds by its name. */
const headerOf = (dxf: string, name: string): string[] => {
  const groups = pairs(dxf);
  const at = groups.findIndex(([code, value]) => code === 9 && value === name);

  if (at < 0) return [];
  const end = groups.findIndex(([code], i) => i > at && (code === 9 || code === 0));

  return groups.slice(at + 1, end).map(([code, value]) => `${code}=${value}`);
};

/** The model tab's LAYOUT of a DXF, by its groups. */
const modelLayout = (dxf: string): [number, string][] => {
  const found = records(dxf).find(
    (r) => r[0]?.[1] === "LAYOUT" && r.some(([code, value]) => code === 1 && value === "Model"),
  );

  assert.ok(found, "The DXF has the model tab's layout");

  return found;
};

test("the scale list is ACAD_SCALELIST of a SCALE for each, at the handles of their names", () => {
  const drawing = survey({ scales: SCALES });
  assert.deepEqual(lint(drawing), []);
  assert.deepEqual(drawing.scales, SCALES);
  const dxf = toDXF(drawing);
  const all = records(dxf);

  const root = all.find((r) => r[0]?.[1] === "DICTIONARY" && r[2]?.[1] === "0")!;
  const entry = root.findIndex(([code, value]) => code === 3 && value === "ACAD_SCALELIST");
  assert.deepEqual(root[entry + 1], [350, scaleListHandle()]);

  const list = all.find((r) => r[0]?.[1] === "DICTIONARY" && r[1]?.[1] === scaleListHandle())!;
  assert.deepEqual(
    list.filter(([code]) => code === 3 || code === 350).map(([, value]) => value),
    SCALES.flatMap((scale, i) => [`A${i}`, scaleHandle(scale.name)]),
  );

  const scales = all.filter((r) => r[0]?.[1] === "SCALE");
  assert.equal(scales.length, SCALES.length);
  assert.deepEqual(scales[0]?.[1], [5, scaleHandle("1:1")]);
  assert.deepEqual(recordFields(dxf, "SCALE", "AcDbScale", 0), [
    "70=0",
    "300=1:1",
    "140=1",
    "141=1",
    "290=1",
  ]);
  assert.deepEqual(recordFields(dxf, "SCALE", "AcDbScale", 5), [
    "70=0",
    `300=1" = 120,000'`,
    "140=1",
    "141=120000",
    "290=0",
  ]);

  const [scaleClass] = all.filter((r) => r[0]?.[1] === "CLASS" && r[1]?.[1] === "SCALE");
  assert.deepEqual(
    scaleClass?.map(([code, value]) => `${code}=${value}`),
    [
      "0=CLASS",
      "1=SCALE",
      "2=AcDbScale",
      "3=ObjectDBX Classes",
      "90=1153",
      "91=6",
      "280=0",
      "281=0",
    ],
  );

  // The handles come from the names, so a scale keeps its own when the list changes around it.
  assert.equal(headerOf(dxf, "$HANDSEED")[0], "5=20000000000000");
  assert.equal(scaleHandle("1:1"), scaleHandle("1:1".toUpperCase()));
  const shorter = toDXF(survey({ scales: SCALES.slice(1) }));
  assert.ok(shorter.includes(`\r\n5\r\n${scaleHandle(`1" = 10'`)}\r\n`));

  // Without the list, the drawing is written as it was.
  const { scales: _, ...plain } = drawing;
  assert.equal(toDXF(plain), toDXF(survey()));
});

test("the first scale of 1:1 is the unit scale, wherever it is in the list", () => {
  const unitFlags = (scales: readonly NamedScale[]) =>
    records(toDXF(survey({ scales })))
      .filter((r) => r[0]?.[1] === "SCALE")
      .map((r) => r.find(([code]) => code === 290)?.[1]);

  assert.deepEqual(unitFlags([SCALES[1]!, SCALES[0]!, { name: "FULL", paper: 1, drawing: 1 }]), [
    "0",
    "1",
    "0",
  ]);
  assert.deepEqual(unitFlags([{ name: "1'-0\" = 1'-0\"", paper: 12, drawing: 12 }]), ["0"]);
});

test("toDWG writes the scale list as the DXF has it, with the class the ODA's converter lists", async () => {
  const drawing = survey({ scales: SCALES });
  assert.deepEqual(lintDWG(drawing), []);
  const bytes = toDWG(drawing);
  await readDWG(bytes);
  const { document } = readDWGBytes(bytes);
  const r = new Records(document);

  const decoded = (kind: string) =>
    [...Array(document.count).keys()].flatMap((i) => {
      if (r.kind(i) !== kind) return [];
      const d = r.decoded(i);

      if (isString(d)) assert.fail(d);

      return [{ hex: r.hex(i), rec: d.rec }];
    });

  const scales = decoded("SCALE");
  assert.deepEqual(
    scales.map(({ hex, rec }) => [
      hex,
      rec["flags"],
      rec["name"],
      rec["paperUnits"],
      rec["drawingUnits"],
      rec["unitScale"],
    ]),
    SCALES.map((scale, i) => [
      scaleHandle(scale.name),
      0,
      scale.name,
      scale.paper,
      scale.drawing,
      i === 0 ? 1 : 0,
    ]),
  );

  const list = decoded("DICTIONARY").find((d) => d.hex === scaleListHandle());
  assert.deepEqual(
    list?.rec["names"],
    SCALES.map((_, i) => `A${i}`),
  );

  const classes = readClasses(sectionOf(document, "AcDb:Classes")!, document.format).classes;
  const scaleClass = classes.find((k) => k["dxfName"] === "SCALE");
  assert.deepEqual(
    {
      ...dataOf(scaleClass ?? {}),
      classNumber: undefined,
    },
    {
      classNumber: undefined,
      proxyFlags: 1153,
      appName: "ObjectDBX Classes",
      cppName: "AcDbScale",
      dxfName: "SCALE",
      wasZombie: 0,
      itemClassId: 0x1f3,
      instanceCount: SCALES.length,
      dwgVersion: 27,
      maintenanceVersion: 1,
      unknown1: 0,
      unknown2: 0,
    },
  );
});

test("the model tab's page setup plots its extents on DWG To PDF.pc3 at 1:1 with the drawing's table", () => {
  const drawing = survey({
    plotStyles: { table: "Apollo.ctb" },
    modelSetup: { name: "APOLLO MODEL" },
  });

  assert.deepEqual(lint(drawing), []);
  const fields = modelLayout(toDXF(drawing)).map(([code, value]) => `${code}=${value}`);

  const settings = fields.slice(
    fields.indexOf("100=AcDbPlotSettings") + 1,
    fields.indexOf("100=AcDbLayout"),
  );

  assert.deepEqual(settings.slice(0, 4), ["1=APOLLO MODEL", "2=DWG To PDF.pc3", "4=", "6="]);
  assert.deepEqual(
    settings.filter((f) => /^(70|72|73|74|7|75|142|143|147)=/.test(f)),
    ["142=1", "143=1", "70=1696", "72=0", "73=0", "74=1", "7=Apollo.ctb", "75=16", "147=1"],
  );

  // A paper of the drawing's names its media and sizes as a layout's page setup does.
  const papered = toDXF(survey({ modelSetup: { name: "APOLLO MODEL", paper: PAPER } }));
  const [, sheet = []] = records(papered).filter((r) => r[0]?.[1] === "LAYOUT");
  const model = modelLayout(papered);

  const sizes = (r: [number, string][]) =>
    r.filter(([code]) => [4, 40, 41, 42, 43, 44, 45, 72, 73].includes(code));

  assert.deepEqual(sizes(model), sizes(sheet));
  assert.ok(model.some(([code, value]) => code === 7 && value === "monochrome.ctb"));

  // Without one, the model tab is written as it was.
  const { modelSetup: _, ...plain } = drawing;
  assert.equal(toDXF(plain), toDXF(survey({ plotStyles: { table: "Apollo.ctb" } })));
});

test("the model limits are the extents or a rectangle, in the header and the model tab", () => {
  const limitsOf = (dxf: string) => {
    const model = modelLayout(dxf);
    const at = model.findIndex(([code, value]) => code === 100 && value === "AcDbLayout");

    return model.slice(at + 4, at + 8).map(([code, value]) => `${code}=${value}`);
  };

  const extents = toDXF(survey({ modelLimits: "extents" }));
  assert.deepEqual(headerOf(extents, "$LIMMIN"), headerOf(extents, "$EXTMIN").slice(0, 2));
  assert.deepEqual(headerOf(extents, "$LIMMAX"), headerOf(extents, "$EXTMAX").slice(0, 2));
  assert.deepEqual(limitsOf(extents), ["10=1000", "20=2000", "11=1600", "21=2400"]);

  const given = toDXF(survey({ modelLimits: [0, -5.25, 3000, 4000.0000004] }, false));
  assert.deepEqual(headerOf(given, "$LIMMIN"), ["10=0", "20=-5.25"]);
  assert.deepEqual(headerOf(given, "$LIMMAX"), ["10=3000", "20=4000"]);

  // An empty model space has no extents, and takes the default limits.
  const empty = createDrawing({ modelLimits: "extents" }).build();
  assert.deepEqual(headerOf(toDXF(empty), "$LIMMAX"), ["10=12", "20=9"]);
  const { document } = readDWGBytes(toDWG(empty));
  const vars = readHeader(sectionOf(document, "AcDb:Header")!, document.format).vars;
  assert.deepEqual(
    [vars["LIMMIN"], vars["LIMMAX"]],
    [
      [0, 0],
      [12, 9],
    ],
  );

  const plain = toDXF(survey());
  assert.deepEqual(headerOf(plain, "$LIMMIN"), []);
  assert.deepEqual(limitsOf(plain), ["10=0", "20=0", "11=12", "21=9"]);
});

test("toDWG writes the model tab's page setup and limits as the DXF has them", async () => {
  const drawing = survey({
    plotStyles: { table: "Apollo.ctb" },
    modelSetup: { name: "APOLLO MODEL", paper: PAPER },
    modelLimits: "extents",
  });

  assert.deepEqual(lintDWG(drawing), []);
  const bytes = toDWG(drawing);
  await readDWG(bytes);
  const { document } = readDWGBytes(bytes);
  const r = new Records(document);

  const model = [...Array(document.count).keys()].flatMap((i) => {
    const d = r.kind(i) === "LAYOUT" ? r.decoded(i) : undefined;

    return d && !isString(d) && d.rec["name"] === "Model" ? [d.rec] : [];
  })[0]!;

  assert.deepEqual(
    Object.fromEntries(
      [
        "pageSetupName",
        "printer",
        "plotFlags",
        "paperSize",
        "paperWidth",
        "paperHeight",
        "paperUnits",
        "plotType",
        "styleSheet",
        "scaleType",
        "realWorldUnits",
        "drawingUnits",
        "limitsMin",
        "limitsMax",
      ].map((name) => [name, model[name]]),
    ),
    {
      pageSetupName: "APOLLO MODEL",
      printer: "DWG To PDF.pc3",
      plotFlags: 1696,
      paperSize: "APOLLO 18X26_(26.00_x_18.00_Inches)",
      // The sizes in millimetres as the DXF prints them, with 6 decimals.
      paperWidth: 660.400024,
      paperHeight: 457.200012,
      paperUnits: 0,
      plotType: 1,
      styleSheet: "Apollo.ctb",
      scaleType: 16,
      realWorldUnits: 1,
      drawingUnits: 1,
      limitsMin: [1000, 2000],
      limitsMax: [1600, 2400],
    },
  );

  const vars = readHeader(sectionOf(document, "AcDb:Header")!, document.format).vars;
  assert.deepEqual(
    [vars["LIMMIN"], vars["LIMMAX"]],
    [
      [1000, 2000],
      [1600, 2400],
    ],
  );
});

test("the builder refuses a scale list, page setup or limits the file could not hold, and lint repeats it", () => {
  const refused: [Pick<DrawingOptions, "scales" | "modelSetup" | "modelLimits">, RegExp][] = [
    [{ scales: [] }, /at least one scale/],
    [{ scales: wrong<NamedScale[]>("1:1") }, /at least one scale/],
    [{ scales: [{ name: " 1:1", paper: 1, drawing: 1 }] }, /no space at either end/],
    [{ scales: [{ name: "", paper: 1, drawing: 1 }] }, /1 to 255 characters/],
    [{ scales: [{ name: "a\tb", paper: 1, drawing: 1 }] }, /1 to 255 characters/],
    [
      { scales: [{ name: "1:1", paper: 0, drawing: 1 }] },
      /paper: This value must be greater than 0/,
    ],
    [
      { scales: [{ name: "1:1", paper: 1, drawing: 1e100 }] },
      /drawing: This value must be under 1e100/,
    ],
    [
      { scales: [{ name: "1:1", paper: 1, drawing: Number.NaN }] },
      /drawing: This value must be a finite/,
    ],
    [
      { scales: [wrong<NamedScale>({ name: "1:1", paper: 1, drawing: 1, unit: true })] },
      /no field "unit"/,
    ],
    [
      { scales: [SCALES[0]!, { name: "1:1", paper: 2, drawing: 2 }] },
      /already has a scale named "1:1"/,
    ],
    [
      {
        scales: [
          { name: "Full", paper: 1, drawing: 1 },
          { name: "FULL", paper: 1, drawing: 1 },
        ],
      },
      /as "Full"/,
    ],
    [{ modelSetup: { name: "" } }, /modelSetup.name: A page setup is named/],
    [{ modelSetup: { name: "A/B" } }, /modelSetup.name/],
    [{ modelSetup: { name: "M", paper: "A3" } }, /modelSetup.paper/],
    [{ modelSetup: wrong({ name: "M", plotter: "x.pc3" }) }, /no field "plotter"/],
    [{ modelLimits: wrong("model") }, /modelLimits must be "extents"/],
    [{ modelLimits: [0, 0, 0, 10] }, /minimum is below its maximum/],
    [{ modelLimits: [0, 0, 10, 0.0000001] }, /minimum is below its maximum/],
    [{ modelLimits: [0, 0, 1e100, 10] }, /under 1e100/],
  ];

  for (const [options, message] of refused) {
    assert.throws(() => survey(options), message, JSON.stringify(options));
    const drawing: Drawing = { ...survey(), ...options };
    const found = lint(drawing).filter((d) => d.severity === "error");
    assert.ok(
      found.length > 0 && found.every((d) => message.test(d.message)),
      JSON.stringify(options),
    );
    assert.throws(() => toDXF(drawing), DrawingError);
    assert.throws(() => toDWG(drawing), DrawingError);
  }

  for (const key of ["scales", "modelSetup", "modelLimits"] as const) {
    const given = { scales: SCALES, modelSetup: { name: "M" }, modelLimits: "extents" }[key];
    assert.throws(
      () => createDrawing({ dxf: "R12", [key]: given }),
      /no scale list, model page setup/,
    );
    assert.match(
      lint({ ...survey(), dxf: "R12", [key]: given }, { version: "R12" })
        .map((d) => d.message)
        .join("\n"),
      /no scale list, model page setup/,
    );
  }

  // The model tab's page setup is held in its layout, which a drawing has beside a sheet.
  const alone = survey({ modelSetup: { name: "APOLLO MODEL" } }, false);
  assert.deepEqual(
    lint(alone).map((d) => [d.rule, d.item, d.message]),
    [
      [
        "layout",
        "modelSetup",
        "modelSetup: the page setup of the model tab is held in its layout, which a drawing has only beside a sheet. Add a layout",
      ],
    ],
  );
});

test("a drawing's scales, page setup and limits come back from JSON", () => {
  const drawing = survey({
    scales: SCALES,
    modelSetup: { name: "APOLLO MODEL", paper: "ARCH D" },
    modelLimits: [0, 0, 5000, 4000],
  });

  assert.deepEqual(fromJSON(toJSON(drawing)), drawing);
  assert.deepEqual(drawing.modelLimits, [0, 0, 5000, 4000]);
  assert.throws(
    () => fromJSON({ ...JSON.parse(toJSON(drawing)), scales: [{ name: 1, paper: 1, drawing: 1 }] }),
    /scales\[0\]: A scale is named/,
  );
});
