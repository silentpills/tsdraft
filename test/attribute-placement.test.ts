// An insert's own place and layer for an attribute, and a block whose record states no units.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createDrawing,
  DrawingError,
  fromJSON,
  lint,
  placeAttribute,
  readDWG,
  readDXF,
  toDWG,
  toDXF,
  toJSON,
  toSVG,
  type Drawing,
  type Insert,
} from "../src/index.ts";
import { extents } from "../src/extents.ts";
import { isString } from "../src/guards.ts";
import { readDWGBytes } from "../src/read/dwg/reader.ts";
import { Records } from "../src/write/dwg/edit-records.ts";
import { recordFields, records } from "./dxf-groups.ts";
import { wrong, type Data, type Field } from "./values.ts";

type Builder = ReturnType<typeof createDrawing>;

/** A title block with a sheet number, centered, and a name on the left, inserted twice. */
const sample = (more: (d: Builder) => void = () => {}): Drawing => {
  const d = createDrawing({ units: "ft" });
  d.layer("TITLE", { color: 2 }).layer("SHEET", { color: 1 });
  d.block("TB", { unitless: true }, () => {
    d.line([0, 0], [10, 0]);
    d.attribute("SHEET", [5, 2], { value: "1", height: 0.4, align: "center" });
    d.attribute("NAME", [1, 1], { value: "", height: 0.2 });
  });
  d.insert("TB", [90, 50], {
    attributes: { SHEET: "19", NAME: "SURVEY" },
    attributePlacement: { SHEET: { at: [98.00003, 60], layer: "sheet" }, NAME: { layer: "TITLE" } },
  });
  d.insert("TB", [0, 0], { attributes: { SHEET: "20" }, scale: 2, rotation: 90 });
  more(d);

  return d.build();
};

/** The drawing's first entity, an insert. */
const insertOf = (drawing: Drawing): Insert => {
  const [first] = drawing.entities;
  assert.ok(first?.kind === "insert");

  return first;
};

/** The insert's ATTRIB records of a DXF, each as its groups after its entity subclass. */
const attribs = (dxf: string): string[][] =>
  records(dxf)
    .filter((r) => r[0]?.[1] === "ATTRIB")
    .map((r) => r.map(([code, value]) => `${code}=${value}`));

const groups = (record: readonly string[], ...codes: number[]): string[] =>
  record.filter((g) => codes.includes(Number(g.split("=")[0])));

test("an insert places an attribute at its own point and on its own layer, in DXF and DWG", async () => {
  const drawing = sample();
  assert.deepEqual(lint(drawing), []);
  const insert = drawing.entities[0];
  assert.ok(insert?.kind === "insert");
  // The layer is kept as the drawing spells it.
  assert.deepEqual(insert.attributePlacement, {
    SHEET: { at: [98.00003, 60], layer: "SHEET" },
    NAME: { layer: "TITLE" },
  });

  const dxf = toDXF(drawing);
  const [sheet, name, other] = attribs(dxf);
  // A centered text is justified at the point given, and starts where its widths put it.
  assert.deepEqual(groups(sheet!, 8, 1, 11, 21, 72), [
    "8=SHEET",
    "1=19",
    "72=1",
    "11=98.00003",
    "21=60",
  ]);
  assert.deepEqual(groups(name!, 8, 1, 10, 20), ["8=TITLE", "10=91", "20=51", "1=SURVEY"]);
  // The other insert's attributes are where the block puts them, on the block's layer.
  assert.deepEqual(groups(other!, 8, 11, 21), ["8=0", "11=-4", "21=10"]);

  for (const read of [
    await readDXF(dxf, { geometry: true }),
    await readDWG(toDWG(drawing), { geometry: true }),
  ]) {
    const [first] = read.model.entities!.filter((e) => e.kind === "insert");
    assert.ok(first?.kind === "insert");
    const [readSheet, readName] = first.attributes!;
    // The DWG holds the double the leading CAD app reads from the DXF's 98.00003.
    const alignAt = readSheet!.alignAt!.map((v) => Number(v.toFixed(6)));
    assert.deepEqual(
      [readSheet!.layer, alignAt, readSheet!.value],
      ["SHEET", [98.00003, 60], "19"],
    );
    assert.deepEqual(
      [readName!.layer, readName!.at, readName!.value],
      ["TITLE", [91, 51], "SURVEY"],
    );
  }

  // The picture draws each where the file has it.
  const svg = toSVG(drawing);
  assert.match(svg, /data-layer="SHEET"[^>]*>19</);
  const box = extents(drawing.entities, [], drawing.blocks);
  assert.ok(box !== undefined && box[3] > 60, `${box}`);
});

test("placeAttribute starts from the insert's point, X turned the other way under a mirror", () => {
  const drawing = sample();
  const [block] = drawing.blocks!;
  const [sheet] = block!.attributes!;
  const insert = insertOf(drawing);
  const placed = placeAttribute(sheet!, undefined, insert, undefined);
  assert.deepEqual([placed.at, placed.layer, placed.value], [[98.00003, 60], "SHEET", "19"]);

  const mirrored = placeAttribute(sheet!, undefined, { ...insert, scale: [-1, 1] }, undefined);
  assert.deepEqual([mirrored.at, mirrored.mirrored], [[-98.00003, 60], true]);
});

test("a placed attribute of paragraph text goes to its own point and layer too", () => {
  const d = createDrawing();
  d.layer("NOTES");
  d.block("N", {}, () =>
    d.attribute("NOTE", [0, 0], { kind: "paragraph", value: "A", height: 1, width: 10 }),
  );
  d.insert("N", [5, 5], {
    attributes: { NOTE: "ONE\\PTWO" },
    attributePlacement: { NOTE: { at: [20, 30], layer: "NOTES" } },
  });
  const drawing = d.build();
  assert.deepEqual(lint(drawing), []);
  const dxf = toDXF(drawing);
  const [attrib] = attribs(dxf);
  assert.deepEqual(groups(attrib!, 8), ["8=NOTES"]);
  // The paragraph is held at the point given: its top left, as the definition has it.
  const embedded = attrib!.slice(attrib!.indexOf("101=Embedded Object"));
  assert.deepEqual(groups(embedded, 10, 20, 1), ["10=20", "20=30", "1=ONE\\PTWO"]);
});

test("the builder and lint refuse a placement for a tag the block does not define or a layer it lacks", () => {
  const refusal = (draw: (d: Builder) => void): string => {
    try {
      sample(draw);
    } catch (thrown) {
      assert.ok(thrown instanceof DrawingError);

      return thrown.message;
    }

    return "taken";
  };

  assert.match(
    refusal((d) => d.insert("TB", [0, 0], { attributePlacement: { TITLE: { at: [1, 1] } } })),
    /Block "TB" has no attribute with the tag "TITLE", so the insert has no attribute to place there/,
  );
  assert.match(
    refusal((d) => d.insert("TB", [0, 0], { attributePlacement: { SHEET: { layer: "NOPE" } } })),
    /layer "NOPE" is not defined/,
  );
  assert.match(
    refusal((d) =>
      d.insert("TB", [0, 0], { attributePlacement: { SHEET: wrong({ at: [1, 1], height: 2 }) } }),
    ),
    /the placement of attribute "SHEET": it must be an object with a point, at, a layer, or both, and nothing else/,
  );
  assert.match(
    refusal((d) =>
      d.insert("TB", [0, 0], { attributePlacement: { SHEET: { at: [Number.NaN, 1] } } }),
    ),
    /x must be a finite number/,
  );
  assert.match(
    refusal((d) => d.insert("TB", [0, 0], { attributePlacement: wrong([]) })),
    /attributePlacement must be an object of placements by tag/,
  );

  const drawing = sample();

  const placed = (placement: Field): string[] =>
    lint({
      ...drawing,
      entities: [{ ...insertOf(drawing), attributePlacement: wrong(placement) }],
    }).map((p) => p.message);

  assert.deepEqual(placed({ TITLE: {} }), [
    'insert #0: Block "TB" has no attribute with the tag "TITLE", so the insert has no attribute to place there',
  ]);
  assert.deepEqual(placed({ SHEET: { layer: "NOPE" } }), [
    'insert #0: the placement of attribute "SHEET": layer "NOPE" is not defined',
  ]);
  assert.deepEqual(placed({ SHEET: { at: [1e100, 0] } }).length, 1);
  assert.deepEqual(placed({ SHEET: 5 }).length, 1);
  assert.deepEqual(placed("x").length, 1);
  // Data of any shape is no throw for the writers once lint has reported it.

  for (const placement of [{ SHEET: { at: "x", layer: 3 } }, { SHEET: null }, null]) {
    const bad = {
      ...drawing,
      entities: [
        {
          ...insertOf(drawing),
          attributePlacement: wrong<NonNullable<Insert["attributePlacement"]>>(placement),
        },
      ],
    };

    assert.doesNotThrow(() => toSVG(bad));
  }
});

test("a block may state no units, which its record writes as 0 in DXF and DWG", () => {
  const drawing = sample();
  const dxf = toDXF(drawing);

  const record = (name: string) =>
    records(dxf)
      .filter((r) => r[0]?.[1] === "BLOCK_RECORD")
      .map((r) => r.map(([code, value]) => `${code}=${value}`))
      .find((r) => r.includes(`2=${name}`))!;

  assert.deepEqual(groups(record("TB"), 70), ["70=0"]);

  const { document } = readDWGBytes(toDWG(drawing));
  const r = new Records(document);

  const units = [...Array(document.count).keys()].flatMap((i) => {
    if (r.kind(i) !== "BLOCK_RECORD") return [];
    const decoded = r.decoded(i);

    if (isString(decoded)) assert.fail(decoded);

    return [`${decoded.rec["name"]}=${decoded.rec["insertUnits"]}`];
  });

  assert.deepEqual(units.toSorted(), ["*Model_Space=0", "*Paper_Space=0", "TB=0"]);

  assert.throws(
    () => createDrawing().block("B", { unitless: wrong(1) }, () => {}),
    /unitless must be true or false/,
  );
  // A block that states its units is written as before, in feet.
  const d = createDrawing({ units: "ft" });
  d.block("B", { unitless: false }, () => d.line([0, 0], [1, 0]));
  const stated = d.build();
  assert.equal(stated.blocks![0]!.unitless, undefined);
  assert.deepEqual(
    groups(recordFields(toDXF(stated), "BLOCK_RECORD", "AcDbBlockTableRecord", 2), 70),
    ["70=2"],
  );
});

test("a drawing with placed attributes and a unitless block goes to JSON and back", () => {
  const drawing = sample();
  const json = toJSON(drawing);
  assert.deepEqual(fromJSON(json), drawing);
  assert.equal(toDXF(fromJSON(json)), toDXF(drawing));

  const refused = (change: (value: { entities: Data[]; blocks: Data[] }) => void) => {
    const value = JSON.parse(json);
    change(value);

    try {
      fromJSON(value);
    } catch (thrown) {
      assert.ok(thrown instanceof DrawingError);

      return thrown.message;
    }

    return "taken";
  };

  assert.match(
    refused((v) => Object.assign(v.blocks[0]!, { unitless: "yes" })),
    /blocks\[0\]\.unitless must be true or false/,
  );
  assert.match(
    refused((v) =>
      Object.assign(v.entities[0]!, { attributePlacement: { SHEET: { at: [1, 1], size: 2 } } }),
    ),
    /entities\[0\]\.attributePlacement\["SHEET"\]: unknown field "size"/,
  );
  assert.match(
    refused((v) => Object.assign(v.entities[0]!, { attributePlacement: { SHEET: { at: "x" } } })),
    /entities\[0\]\.attributePlacement\["SHEET"\]\.at must be a point/,
  );
});
