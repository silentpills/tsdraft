// A hatch's island style: how it fills loops inside loops, written as DXF group 75 and the DWG's
// field, with the loop flags the style counts loops by, and drawn as the leading CAD app fills it.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createDrawing,
  DrawingError,
  fromJSON,
  lint,
  readDWG,
  readDXF,
  toDWG,
  toDXF,
  toJSON,
  toSVG,
  type Drawing,
  type HatchLoop,
  type HatchStyle,
} from "../src/index.ts";
import { hatchStyleWork, loopChordCount, loopDepths, styledLoops } from "../src/fills.ts";
import { records } from "./dxf-groups.ts";
import { wrong } from "./values.ts";

const square = (x: number, y: number, half: number): HatchLoop => ({
  points: [
    [x - half, y - half],
    [x + half, y - half],
    [x + half, y + half],
    [x - half, y + half],
  ],
});

/** Three squares one inside the next, and beside them a square with a circle of edges inside. */
const nested: readonly HatchLoop[] = [
  square(0, 0, 10),
  square(0, 0, 6),
  square(0, 0, 3),
  square(30, 0, 5),
  { edges: [{ kind: "arc", center: [30, 0], radius: 2, startAngle: 0, endAngle: 360 }] },
];

const styled = (style?: HatchStyle): Drawing => {
  const d = createDrawing({ units: "ft" });
  d.hatch(nested, style === undefined ? {} : { style });

  return d.build();
};

/** Groups 92 and 75 of the drawing's one HATCH. */
const flags = (dxf: string): string[] =>
  records(dxf)
    .find((r) => r[0]?.[1] === "HATCH")!
    .filter(([code]) => code === 92 || code === 75)
    .map(([code, value]) => `${code}=${value}`);

/** The areas of loops, polygons and whole circles, added: which loops a picture keeps. */
const area = (loops: readonly { readonly points: readonly (readonly number[])[] }[]): number =>
  loops.reduce((sum, { points }) => {
    // A circle is drawn as two halves, whose area is the circle's.
    if (points.length === 2)
      return sum + Math.PI * (Math.abs(points[0]![0]! - points[1]![0]!) / 2) ** 2;
    let twice = 0;

    for (const [k, [x0, y0]] of points.entries()) {
      const [x1, y1] = points[(k + 1) % points.length]!;
      twice += x0! * y1! - x1! * y0!;
    }

    return sum + Math.abs(twice) / 2;
  }, 0);

test("toDXF writes the style as group 75 and marks the loops it counts, the normal style as before", () => {
  const plain = toDXF(styled());
  assert.equal(toDXF(styled("normal")), plain);
  assert.deepEqual(styled("normal").entities[0], styled().entities[0]);
  assert.deepEqual(flags(plain), ["92=2", "92=2", "92=2", "92=2", "92=0", "75=0"]);

  // A loop inside no other is external, 1; one inside one other outermost, 16.
  assert.deepEqual(loopDepths(nested), [0, 1, 2, 0, 1]);
  assert.deepEqual(flags(toDXF(styled("outer"))), [
    "92=3",
    "92=18",
    "92=2",
    "92=3",
    "92=16",
    "75=1",
  ]);
  assert.deepEqual(flags(toDXF(styled("ignore"))), [
    "92=3",
    "92=18",
    "92=2",
    "92=3",
    "92=16",
    "75=2",
  ]);
});

test("readDXF and readDWG read the style and the loops' flags back", async () => {
  for (const style of ["normal", "outer", "ignore"] as const) {
    const drawing = styled(style);
    assert.deepEqual(lint(drawing), []);

    for (const read of [
      await readDXF(toDXF(drawing), { geometry: true }),
      await readDWG(toDWG(drawing), { geometry: true }),
    ]) {
      const [hatch] = read.model.entities!.filter((e) => e.kind === "hatch");
      assert.ok(hatch?.kind === "hatch");
      assert.equal(hatch.style, style);
      assert.deepEqual(
        hatch.loops.map((l) => l.flags),
        style === "normal" ? [2, 2, 2, 2, 0] : [3, 18, 2, 3, 16],
      );
    }
  }
});

test("the picture fills the loops the style counts by their parity", () => {
  const free = () => true;

  const fill = (style?: HatchStyle) => {
    const [hatch] = styled(style).entities;
    assert.ok(hatch?.kind === "hatch");

    return area(styledLoops(hatch, free));
  };

  const circle = Math.PI * 4;

  // Normal keeps every loop; outer leaves out the island in the second square's hole; ignore
  // keeps the outermost loops alone, and fills all inside them.
  assert.ok(Math.abs(fill() - (400 + 144 + 36 + 100 + circle)) < 1e-9);
  assert.ok(Math.abs(fill("outer") - (400 + 144 + 100 + circle)) < 1e-9);
  assert.ok(Math.abs(fill("ignore") - (400 + 100)) < 1e-9);

  const paths = (style: HatchStyle) => (toSVG(styled(style)).match(/ Z/g) ?? []).length;
  assert.deepEqual([paths("normal"), paths("outer"), paths("ignore")], [5, 4, 2]);
});

test("the builder, lint and the parser refuse a style tsdraft does not know, and lint a costly one", () => {
  assert.throws(
    () => createDrawing().hatch(nested, { style: wrong<HatchStyle>("islands") }),
    (thrown) =>
      thrown instanceof DrawingError &&
      thrown.message.includes(`A hatch's style must be "normal", "outer", "ignore"`),
  );

  const drawing = styled("outer");
  const json = JSON.parse(toJSON(drawing));
  json.entities[0].style = "odd";
  assert.throws(
    () => fromJSON(json),
    /entities\[0\]\.style must be "normal" or "outer" or "ignore"/,
  );
  assert.deepEqual(fromJSON(toJSON(drawing)), drawing);

  // 1,001 loops of 1,000 sides are 1,001,000 loops times sides, past the most.
  const many = Array.from({ length: 1001 }, (_, k): HatchLoop => ({
    points: Array.from({ length: 1000 }, (_, i): [number, number] => [
      k * 10 + Math.cos((i / 1000) * 2 * Math.PI),
      Math.sin((i / 1000) * 2 * Math.PI),
    ]),
  }));

  const costly: Drawing = {
    ...drawing,
    entities: [{ kind: "hatch", layer: "0", loops: many, style: "ignore" }],
  };

  const [problem] = lint(costly);
  assert.match(
    problem?.message ?? "",
    /its loops times their sides and chords must be at most 1,000,000/,
  );
  assert.deepEqual(lint({ ...costly, entities: [{ kind: "hatch", layer: "0", loops: many }] }), []);
});

test("a styled hatch pays for its arcs' chords before it nests its loops, and fills all past its limit", () => {
  // A square is four sides; a circle of two half turns is 16 chords each.
  assert.equal(
    loopChordCount({
      points: [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
    }),
    4,
  );
  assert.equal(
    loopChordCount({
      points: [
        [1, 0],
        [-1, 0],
      ],
      bulges: [1, 1],
    }),
    32,
  );

  // 100 loops of 50 sides are 500,000 loops times sides, within the most. But each side bulges
  // through nearly a whole turn, 32 chords, so the loops are tested against 160,000 chords each.
  const arcs = Array.from({ length: 100 }, (_, k): HatchLoop => ({
    points: Array.from({ length: 50 }, (_, i): [number, number] => [
      k * 100 + 10 * Math.cos((i / 50) * 2 * Math.PI),
      10 * Math.sin((i / 50) * 2 * Math.PI),
    ]),
    bulges: Array.from({ length: 50 }, () => 1000),
  }));

  assert.equal(hatchStyleWork(arcs), 100 * 50 * 32 * 100);

  const hatch = { kind: "hatch", layer: "0", loops: arcs, style: "outer" } as const;
  const drawing: Drawing = { ...styled("outer"), entities: [hatch] };

  assert.ok(
    lint(drawing).some((p) =>
      /its loops times their sides and chords must be at most 1,000,000/.test(p.message),
    ),
  );
  assert.ok(
    !lint({ ...drawing, entities: [{ ...hatch, style: "normal" }] }).some((p) =>
      /must be at most 1,000,000/.test(p.message),
    ),
  );

  // The picture is charged all of it before any loop is nested, and fills every loop when its
  // limit says no.
  const charged: number[] = [];

  const loops = styledLoops(hatch, (cost) => {
    charged.push(cost);

    return false;
  });

  assert.deepEqual(charged, [16_000_000]);
  assert.equal(loops.length, 100);

  // Within a limit of what it was charged, the work is done once and the outermost loops kept.
  let left = 16_000_000;
  const kept = styledLoops(hatch, (cost) => (left -= cost) >= 0);
  assert.equal(left, 0);
  assert.equal(kept.length, loopDepths(arcs).filter((d) => d <= 1).length);
});
