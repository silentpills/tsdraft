// A drawing's date: the day it states it was created and last updated, in the DXF header and the
// DWG's, and refused when it is not a day of the calendar.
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
  type Drawing,
} from "../src/index.ts";
import { julianDay } from "../src/dates.ts";
import { readDWGBytes } from "../src/read/dwg/reader.ts";
import { readHeader } from "../src/read/dwg/sections.ts";
import { sectionOf } from "../src/write/dwg/edit-add.ts";
import { pairs } from "./dxf-groups.ts";
import { dataOf, wrong, type Data } from "./values.ts";

const dated = (date?: string): Drawing => {
  const d = createDrawing(date === undefined ? { units: "ft" } : { units: "ft", date });
  d.line([0, 0], [10, 0]);

  return d.build();
};

/** Each `$TD` variable of a DXF's header, with its value. */
const days = (dxf: string): string[] => {
  const groups = pairs(dxf);

  return groups.flatMap(([code, value], i) =>
    code === 9 && value.startsWith("$TD") ? [`${value}=${groups[i + 1]![1]}`] : [],
  );
};

/** The day and the milliseconds of each date of a DWG's header. */
const dwgDays = (bytes: Uint8Array): Data => {
  const { document } = readDWGBytes(bytes);
  const vars = readHeader(sectionOf(document, "AcDb:Header")!, document.format).vars;

  return Object.fromEntries(
    Object.entries(dataOf(vars)).filter(([name]) => /^TD(CREATE|UPDATE)/.test(name)),
  );
};

test("julianDay counts the days as the leading CAD app does, each starting at midnight", () => {
  assert.equal(julianDay("2026-12-20"), 2461395);
  assert.equal(julianDay("2000-01-01"), 2451545);
  assert.equal(julianDay("2024-02-29"), 2460370);
  assert.equal(julianDay("0001-01-01"), 1721426);

  for (const wrongDay of [
    "2026-02-29",
    "2026-13-01",
    "2026-12-32",
    "0000-01-01",
    "2026-1-2",
    "20261220",
    "",
  ]) {
    assert.equal(julianDay(wrongDay), undefined, wrongDay);
  }
});

test("toDXF states the day in the four dates of the header, and a drawing without one as before", () => {
  const drawing = dated("2026-12-20");
  assert.deepEqual(lint(drawing), []);
  assert.equal(drawing.date, "2026-12-20");
  assert.deepEqual(days(toDXF(drawing)), [
    "$TDCREATE=2461395",
    "$TDUCREATE=2461395",
    "$TDUPDATE=2461395",
    "$TDUUPDATE=2461395",
  ]);

  const plain = dated();
  assert.equal(plain.date, undefined);
  assert.deepEqual(days(toDXF(plain)), []);
  // The day is all that changes.
  const { date: _, ...rest } = drawing;
  assert.equal(toDXF(rest), toDXF(plain));
});

test("toDWG states the day in the header's dates, and 1 January 2000 without one", () => {
  assert.deepEqual(dwgDays(toDWG(dated("2026-12-20"))), {
    TDCREATE_day: 2461395,
    TDCREATE_ms: 0,
    TDUPDATE_day: 2461395,
    TDUPDATE_ms: 0,
  });
  assert.deepEqual(dwgDays(toDWG(dated())), {
    TDCREATE_day: 2451545,
    TDCREATE_ms: 0,
    TDUPDATE_day: 2451545,
    TDUPDATE_ms: 0,
  });
});

test("the builder, lint and the parser refuse a date that is not a day as YYYY-MM-DD", () => {
  const form = /date must be a day of the calendar as YYYY-MM-DD, such as 2026-12-20/;
  assert.throws(() => createDrawing({ date: "2026-02-30" }), form);
  assert.throws(() => createDrawing({ date: "12/20/2026" }), form);
  assert.throws(() => createDrawing({ date: wrong<string>(20261220) }), form);
  assert.throws(() => createDrawing({ dxf: "R12", date: "2026-12-20" }), /no date to R12 drawings/);

  const drawing = dated("2026-12-20");
  assert.deepEqual(
    lint({ ...drawing, date: "2026-12-20T00:00" }).map((p) => p.message),
    [
      'date must be a day of the calendar as YYYY-MM-DD, such as 2026-12-20, from year 0001 on, not "2026-12-20T00:00"',
    ],
  );
  assert.throws(() => toDXF({ ...drawing, date: "yesterday" }), DrawingError);

  const json = toJSON(drawing);
  assert.deepEqual(fromJSON(json), drawing);
  assert.throws(() => fromJSON({ ...JSON.parse(json), date: 20261220 }), /date must be a string/);
});
