// A hatch's loops made of edges: lines, arcs of circles and splines, written as edge boundary
// paths to DXF and DWG, read back, checked by the builder and `lint`, and drawn as their curves.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  checkEditedCopy,
  createDrawing,
  dwgEditor,
  dxfEditor,
  DrawingError,
  editDWG,
  editDXF,
  fromJSON,
  lint,
  lintEdit,
  readDWG,
  readDXF,
  toDWG,
  toDXF,
  toJSON,
  toSVG,
  type Drawing,
  type Edit,
  type EditStatement,
  type HatchEdge,
  type HatchLoop,
} from "../src/index.ts";
import { extents } from "../src/extents.ts";
import { drawnLoops, loopsBox } from "../src/fills.ts";
import { readDWGBytes } from "../src/read/dwg/reader.ts";
import { Records } from "../src/write/dwg/edit-records.ts";
import { isString } from "../src/guards.ts";
import { sha256 } from "../src/sha256.ts";
import { records } from "./dxf-groups.ts";
import { timeLimit } from "./time-limit.ts";
import { dataOf, fieldOf, recordAt, wrong, type Data, type Field } from "./values.ts";

/** A stadium: two lines and two half circles, counterclockwise. */
const stadium: readonly HatchEdge[] = [
  { kind: "line", from: [0, 0], to: [10, 0] },
  { kind: "arc", center: [10, 5], radius: 5, startAngle: 270, endAngle: 90 },
  { kind: "line", from: [10, 10], to: [0, 10] },
  { kind: "arc", center: [0, 5], radius: 5, startAngle: 90, endAngle: 270 },
];

/** Three quarters of a circle, clockwise, whose angles are measured clockwise as the file's are. */
const pie: readonly HatchEdge[] = [
  { kind: "line", from: [30, 0], to: [35, 0] },
  { kind: "arc", center: [30, 0], radius: 5, startAngle: 0, endAngle: 270, clockwise: true },
  { kind: "line", from: [30, 5], to: [30, 0] },
];

/** A rational quadratic spline closed by a line. */
const dome: readonly HatchEdge[] = [
  {
    kind: "spline",
    degree: 2,
    knots: [0, 0, 0, 1, 1, 1],
    controlPoints: [
      [50, 0],
      [52, 4],
      [54, 0],
    ],
    weights: [1, 0.5, 1],
  },
  { kind: "line", from: [54, 0], to: [50, 0] },
];

/** A whole circle, from 0 to 360. */
const disc: readonly HatchEdge[] = [
  { kind: "arc", center: [20, 20], radius: 2, startAngle: 0, endAngle: 360 },
];

const sample = (): Drawing => {
  const d = createDrawing({ units: "ft" });
  d.layer("FILL");
  d.hatch([{ edges: stadium }, { edges: disc.map((e) => ({ ...e, center: [5, 5] as const })) }]);
  d.hatch([{ edges: pie }]);
  d.hatch([{ edges: dome }], { pattern: { spacing: 0.5, angle: 45 } });
  d.hatch([{ edges: disc }]);

  return d.build();
};

/** The groups of each HATCH from its loop count to its island style. */
const loopGroups = (dxf: string): string[][] =>
  records(dxf)
    .filter((r) => r[0]?.[1] === "HATCH")
    .map((r) => {
      const from = r.findIndex(([code]) => code === 91);
      const to = r.findIndex(([code]) => code === 75);

      return r.slice(from, to).map(([code, value]) => `${code}=${value}`);
    });

test("toDXF writes a loop of edges as an edge boundary path, each number as given", () => {
  const drawing = sample();
  assert.deepEqual(lint(drawing), []);
  const [two, pieGroups, domeGroups] = loopGroups(toDXF(drawing));

  // Each edge's groups on one line, the loop's own around them.
  const lines = (groups: readonly string[] | undefined): string[] => {
    const out: string[] = [];

    for (const group of groups ?? []) {
      if (out.length === 0 || /^(72|92|97|91)=/.test(group)) out.push(group);
      else out[out.length - 1] += ` ${group}`;
    }

    return out;
  };

  assert.deepEqual(lines(two), [
    "91=2",
    "92=0 93=4",
    "72=1 10=0 20=0 11=10 21=0",
    "72=2 10=10 20=5 40=5 50=270 51=90 73=1",
    "72=1 10=10 20=10 11=0 21=10",
    "72=2 10=0 20=5 40=5 50=90 51=270 73=1",
    "97=0",
    "92=0 93=1",
    "72=2 10=5 20=5 40=2 50=0 51=360 73=1",
    "97=0",
  ]);
  assert.deepEqual(lines(pieGroups), [
    "91=1",
    "92=0 93=3",
    "72=1 10=30 20=0 11=35 21=0",
    "72=2 10=30 20=0 40=5 50=0 51=270 73=0",
    "72=1 10=30 20=5 11=30 21=0",
    "97=0",
  ]);
  // A spline's own 97 counts its fit points: none.
  assert.deepEqual(lines(domeGroups), [
    "91=1",
    "92=0 93=2",
    "72=4 94=2 73=1 74=0 95=6 96=3 40=0 40=0 40=0 40=1 40=1 40=1 10=50 20=0 42=1 10=52 20=4 42=0.5 10=54 20=0 42=1",
    "97=0",
    "72=1 10=54 20=0 11=50 21=0",
    "97=0",
  ]);
});

test("a drawing with loops of edges goes to JSON and back, and the parser knows each field", () => {
  const drawing = sample();
  const json = toJSON(drawing);
  assert.deepEqual(fromJSON(json), drawing);
  assert.equal(toDXF(fromJSON(json)), toDXF(drawing));

  const refused = (edge: Data): string => {
    const value = JSON.parse(json);
    value.entities[0].loops[0].edges[1] = edge;

    try {
      fromJSON(value);
    } catch (thrown) {
      assert.ok(thrown instanceof DrawingError);

      return thrown.message;
    }

    return "taken";
  };

  assert.match(
    refused({ ...dataOf(stadium[1]!), bulge: 1 }),
    /entities\[0\]\.loops\[0\]\.edges\[1\]: unknown field "bulge"/,
  );
  assert.match(
    refused({ ...dataOf(stadium[1]!), kind: "ellipse" }),
    /entities\[0\]\.loops\[0\]\.edges\[1\]\.kind must be "line" or "arc" or "spline"/,
  );
  assert.match(
    refused({ ...dataOf(stadium[1]!), clockwise: 1 }),
    /edges\[1\]\.clockwise must be true or false/,
  );
  assert.match(refused({ kind: "line", from: [10, 0] }), /edges\[1\]: the field "to" is missing/);
});

test("readDXF and readDWG read each edge of the loops back, and the DWG holds an arc in radians", async () => {
  const drawing = sample();
  const bytes = toDWG(drawing);

  for (const read of [
    await readDXF(toDXF(drawing), { geometry: true }),
    await readDWG(bytes, { geometry: true }),
  ]) {
    const hatches = read.model.entities!.filter((e) => e.kind === "hatch");
    assert.equal(hatches.length, 4);
    const [first, second, third] = hatches;
    assert.deepEqual(
      first!.loops.map((l) => l.flags),
      [0, 0],
    );
    const edges = first!.loops[0]!.edges!;
    assert.deepEqual(edges[0], { kind: "line", from: [0, 0, 0], to: [10, 0, 0] });
    assert.deepEqual(
      edges.map((e) => e.kind),
      ["line", "ellipse", "line", "ellipse"],
    );
    const clockwise = second!.loops[0]!.edges![1]!;
    assert.ok(clockwise.kind === "ellipse");
    assert.deepEqual(clockwise.normal, [0, 0, -1]);
    assert.deepEqual([clockwise.startParameter, clockwise.endParameter], [0, 270]);
    assert.deepEqual(third!.loops[0]!.edges![0], {
      kind: "spline",
      degree: 2,
      knots: [0, 0, 0, 1, 1, 1],
      controlPoints: [
        [50, 0, 0],
        [52, 4, 0],
        [54, 0, 0],
      ],
      weights: [1, 0.5, 1],
    });
  }

  // The DWG holds an arc's angles in radians, and an end below the start a turn on.
  const { document } = readDWGBytes(bytes);
  const r = new Records(document);
  const hatch = [...Array(document.count).keys()].find((i) => r.kind(i) === "HATCH")!;
  const decoded = r.decoded(hatch);

  if (isString(decoded)) assert.fail(decoded);
  const record = dataOf(decoded.rec);
  const path = recordAt(fieldOf(record, "paths"), 0);
  const edge = recordAt(fieldOf(path, "edges"), 1);
  assert.deepEqual([edge["type"], edge["radius"], edge["counterclockwise"]], [2, 5, 1]);
  assert.equal(edge["startAngle"], 270 / (180 / Math.PI));
  assert.equal(edge["endAngle"], 90 / (180 / Math.PI) + 2 * Math.PI);
});

test("a loop of edges is drawn and boxed as its curves", () => {
  const drawing = sample();
  const [stadiumHatch, pieHatch, domeHatch, discHatch] = drawing.entities;
  assert.ok(stadiumHatch?.kind === "hatch" && pieHatch?.kind === "hatch");
  assert.ok(domeHatch?.kind === "hatch" && discHatch?.kind === "hatch");

  // Arcs are sides with bulges, a whole circle two halves; a spline the points of its pieces.
  const [outline] = drawnLoops(stadiumHatch.loops);
  assert.deepEqual(outline!.bulges, [0, 1, 0, 1]);
  const [whole] = drawnLoops(discHatch.loops);
  assert.deepEqual(whole, {
    points: [
      [22, 20],
      [18, 20],
    ],
    bulges: [1, 1],
  });
  const [three] = drawnLoops(pieHatch.loops);
  assert.ok(
    three!.bulges!.some((b) => b < 0),
    "a clockwise arc bulges the other way",
  );

  // The extents may hold an arc a hair wider than it is, never narrower.
  const near = (box: readonly number[] | undefined, expected: readonly number[]) =>
    assert.ok(
      box !== undefined && box.every((v, i) => Math.abs(v - expected[i]!) < 1e-5),
      `${box} is not ${expected}`,
    );

  near(extents([stadiumHatch]), [-5, 0, 15, 10]);
  near(extents([pieHatch]), [25, -5, 35, 5]);
  near(extents([discHatch]), [18, 18, 22, 22]);
  // The rational spline's top, at its middle: 4 times half the middle weight over 0.75.
  const dome = extents([domeHatch])!;
  near([dome[0], dome[1], dome[2]], [50, 0, 54]);
  assert.ok(Math.abs(dome[3] - 4 / 3) < 1e-3, `${dome[3]} is the dome's top`);
  // The box a pattern is checked in holds each arc whatever its sweep.
  near(loopsBox(discHatch.loops), [16, 18, 24, 22]);

  const svg = toSVG(drawing);
  const paths = [...svg.matchAll(/<path d="([^"]+)"[^>]*data-hatch=""/g)].map((m) => m[1]!);
  // The stadium's two half circles are arcs of the path, and so are the circle's halves.
  assert.equal((paths[0]!.match(/ A /g) ?? []).length, 4);
  assert.equal((paths.at(-1)!.match(/ A /g) ?? []).length, 2);
});

test("the builder refuses a loop of edges the file cannot hold, and lint reports the same", () => {
  const refusal = (edges: readonly Field[]): string => {
    const d = createDrawing();

    try {
      d.hatch([{ edges: wrong<readonly HatchEdge[]>(edges) }]);
    } catch (thrown) {
      assert.ok(thrown instanceof DrawingError);

      return thrown.message;
    }

    return "taken";
  };

  const linted = (edges: readonly Field[]): string[] =>
    lint({
      ...createDrawing().build(),
      entities: [
        { kind: "hatch", layer: "0", loops: [{ edges: wrong<readonly HatchEdge[]>(edges) }] },
      ],
    }).map((p) => p.message);

  const spline = dome[0]!;

  const cases: [edges: readonly Field[], expected: RegExp][] = [
    [[], /a loop of edges needs at least one edge/],
    [[{ ...spline, knots: [0, 0, 0, 1, 1] }, dome[1]], /edge 0: a spline has as many knots/],
    [
      [{ ...spline, knots: [0, 0, 1, 0, 1, 1] }, dome[1]],
      /edge 0: a spline's knots must never decrease/,
    ],
    [
      [{ ...spline, weights: [1, 0, 1] }, dome[1]],
      /edge 0: a spline has one weight for each control point, each above 0/,
    ],
    [[{ ...disc[0], radius: 0 }], /edge 0: its radius: This value must be greater than 0/],
    [
      [{ ...disc[0], startAngle: 90, endAngle: 90 }],
      /edge 0: an arc edge's start and end angles must differ/,
    ],
    [[{ ...disc[0], startAngle: 360, endAngle: 0 }], /a whole circle runs from 0 to 360/],
    [[{ ...disc[0], endAngle: 400 }], /edge 0: an arc edge's angles must be from 0 to 360/],
    [[stadium[0], stadium[1], stadium[2]], /edge 2 does not end where edge 0 starts/],
    [
      [stadium[0], { ...stadium[1], center: [10, 5.00001] }, ...stadium.slice(2)],
      /edge 0 does not end where edge 1 starts/,
    ],
    [
      [
        { kind: "line", from: [0, 0], to: [1, 0] },
        { kind: "line", from: [1, 0], to: [0, 0] },
      ],
      /a loop of edges must close around an area/,
    ],
  ];

  for (const [edges, expected] of cases) {
    assert.match(refusal(edges), expected);
    assert.ok(
      linted(edges).some((m) => expected.test(m)),
      `lint: ${linted(edges).join("; ")}`,
    );
  }

  // Ends a step of the last written place apart meet; two steps do not.
  const step = (dy: number) => [
    { kind: "line", from: [0, 0], to: [10, 0] },
    { kind: "line", from: [10, 0], to: [10, 10] },
    { kind: "line", from: [10, 10 + dy], to: [0, 0] },
  ];

  assert.equal(refusal(step(0.000001)), "taken");
  assert.match(refusal(step(0.000002)), /edge 1 does not end where edge 2 starts/);
  assert.match(
    refusal([{ kind: "ellipse", center: [0, 0] }]),
    /Loop 0, edge 0: its kind must be "line", "arc" or "spline"/,
  );
});

test("hatches that share one long loop of edges are checked and drawn in a bounded time", () => {
  const n = 2_000;
  const controlPoints = Array.from({ length: n }, (_, i): [number, number] => [i, i % 2]);
  const knots = [0, 0, 0, ...Array.from({ length: n - 3 }, (_, i) => i + 1), n - 2, n - 2, n - 2];

  const edges: readonly HatchEdge[] = [
    { kind: "spline", degree: 2, knots, controlPoints },
    { kind: "line", from: [n - 1, 1], to: [0, 0] },
  ];

  const loops: readonly HatchLoop[] = [{ edges }];

  const entities = Array.from({ length: 100 }, () => ({
    kind: "hatch" as const,
    layer: "0",
    loops,
  }));

  const drawing: Drawing = { ...createDrawing().build(), entities };

  // Each hatch after the first reads the shared lists again, and pays for them.
  const started = performance.now();
  assert.deepEqual(lint(drawing), []);
  assert.ok(toSVG(drawing).length > 0);
  const elapsed = performance.now() - started;
  assert.ok(elapsed < timeLimit(20_000), `${elapsed} ms`);
});

test("an edit moves each hatch of edges whole, in DXF and DWG, and refuses to stretch its curves", async () => {
  const drawing = sample();

  const files: [string, Uint8Array, typeof dxfEditor | typeof dwgEditor][] = [
    ["plan.dxf", new TextEncoder().encode(toDXF(drawing)), dxfEditor],
    ["plan.dwg", toDWG(drawing), dwgEditor],
  ];

  for (const [file, bytes, editor] of files) {
    const read = await editor.read(bytes);
    const hatches = read.model.entities!.filter((e) => e.kind === "hatch");
    assert.equal(hatches.length, 4);

    const editOf = (statement: EditStatement): Edit => ({
      format: 0,
      file,
      sha256: sha256(bytes),
      name: "rev-1",
      statements: [statement],
    });

    for (const { handle } of hatches) {
      for (const transform of [
        { by: [1234.5678901234567, -98.76543210987654] as const },
        { about: [3.25, -7.5] as const, rotate: 37.5, scale: 2 },
      ]) {
        const edit = editOf({ kind: "move", handles: [handle!], transform });
        assert.deepEqual(
          lintEdit(edit, read).filter((d) => d.severity === "error"),
          [],
        );

        const copy = file.endsWith(".dxf")
          ? editDXF(bytes, edit, read)
          : editDWG(bytes, edit, read);

        const failed = (await checkEditedCopy(editor, bytes, read, edit, copy)).filter(
          (c) => !c.passed,
        );

        assert.deepEqual(failed, [], `${file} ${handle} ${JSON.stringify(transform)}`);
      }
    }

    // A window that holds part of the stadium would move one end of an arc alone.
    const stretch = editOf({
      kind: "stretch",
      handles: [hatches[0]!.handle!],
      window: [
        [8, -1],
        [20, 11],
      ],
      by: [1, 0],
    });

    assert.match(
      lintEdit(stretch, read)
        .map((d) => d.message)
        .join("; "),
      /an edge that is not a line: move the hatch whole/,
    );
  }
});
