// The revision kit of an edit: a revision's clouds, drawn in the space a sheet shows what changed
// in, its delta, the firm's own block, and its row in the title block, with the `lint` that every
// entity the edit changes lies inside a cloud of the revision. Each makes the additions and
// statements an edit already has, so the writers know nothing of it.
import { mapPoint } from "../blocks.ts";
import type { Entity, Point } from "../drawing.ts";
import { nearestFont } from "../fonts.ts";
import { isFunction, isNumber, isRecord, isString } from "../guards.ts";
import type { Box } from "../inspect.ts";
import { layerKey, layoutNameKey } from "../layers.ts";
import { measureText } from "../measure.ts";
import { textFontOf } from "../text-font.ts";
import { arcPoint, CLOUD_BULGE, sideArc } from "../polylines.ts";
import {
  canonicalHandle,
  type DrawingRead,
  type ReadBlock,
  type ReadEntity,
  type ReadInsert,
  type ReadLayout,
  type ReadTextStyle,
  type ReadViewport,
} from "../read/model.ts";
import { measureMtext } from "../read/mtext.ts";
import { sheetShows, spaceShows, viewportToPaper } from "../read/questions.ts";
import type { HeldCall } from "../callsite.ts";
import type { EditDiagnostic } from "./lint.ts";
import { EDIT_LIMITS, type Edit, type EditDrawing, type EditStatement } from "./model.ts";
import { copyPlanOf, editedRead } from "./edited.ts";
import { indexRead } from "./reach.ts";
import { additionIds, isPlaceId, placeId } from "./replaced.ts";
import {
  drawCopy,
  paragraphWith,
  readSchedule,
  textWith,
  type ScheduleInsertion,
  type ScheduleWhere,
} from "./schedule.ts";

/** A revision of the file, as its row records it. */
export interface RevisionRecord {
  /** Its number or letter as the delta and the row show it, such as `"2"` or `"B"`. */
  readonly number: string;
  readonly date?: string;
  readonly description?: string;
  /** Who made it, as the row's column for it holds it, such as initials. */
  readonly by?: string;
  /**
   * The firm's revision layer, which its clouds and its delta go on. Missing, the layer the file's
   * own clouds and deltas are on, or else the one layer named for revisions.
   */
  readonly layer?: string;
  /** The firm's delta block, and the tag of its attribute that shows the number. Found when missing. */
  readonly delta?: { readonly block?: string; readonly tag?: string };
}

/** What a cloud goes around: entities by handle, or a window in the space it is drawn in. */
export type CloudAround = readonly string[] | { readonly window: readonly [Point, Point] };

/**
 * What a cloud's route is given: the box to go around and the space's sizes. It returns the
 * outline the cloud's arcs follow, which must hold the box.
 */
export interface CloudTarget {
  /** The layout it is drawn on, or undefined for model space. */
  readonly layout?: string;
  /** What it goes around, in its space's coordinates. */
  readonly box: Box;
  /** How far outside the box the outline goes, in its space's units. */
  readonly offset: number;
  /** The length of each arc, in its space's units. */
  readonly arc: number;
  /** On a sheet, the box the outline stays inside: the extent of what its paper draws. */
  readonly bounds?: Box;
  readonly read: DrawingRead;
}

/**
 * Finds a cloud's outline. The default starts with a rectangle `offset` outside the box and
 * nudges it to clear text if it can do so within the sheet.
 */
export type CloudRoute = (target: CloudTarget) => readonly Point[];

export interface CloudPlacement {
  /** The sheet to draw it on: the layout's name. Found from the handles when they say. */
  readonly layout?: string;
  /** Draws it in model space, where a window's points are then given. */
  readonly model?: boolean;
  /** The length of each arc as plotted, in paper units. Defaults to 3/8 in, or 10 mm. */
  readonly arc?: number;
  /** How far outside what it goes around, as plotted. Defaults to 1/8 in, or 3 mm. */
  readonly offset?: number;
  readonly route?: CloudRoute;
}

/**
 * A cloud an edit asks for, which a delta can be placed at. It is drawn once the edit's function
 * returns, around what the read after the edit's statements shows, so it holds what a later
 * statement changes. `id` is the id of its entity, and `${id}-2` and on of each further one, one
 * for each viewport that shows what it goes around apart.
 */
export interface RevisionCloud {
  readonly id: string;
}

export interface DeltaPlacement {
  /** The layout to place it on, for a point. */
  readonly layout?: string;
  /** Places it in model space, for a point. */
  readonly model?: boolean;
  /** Its scale. Defaults to that of the block's inserts in the space, or the plotted size. */
  readonly scale?: number;
  /** Degrees counterclockwise. */
  readonly rotation?: number;
}

/** Where a delta goes: at a point, or at the upper right corner of a cloud of the edit. */
export type DeltaAt = Point | { readonly cloud: RevisionCloud | string };

/** The fields of a revision's row. */
export type RevisionField = "number" | "date" | "description" | "by";

/**
 * Where a revision's row goes: a grid of closed cells, as `e.row` reads one, or attributes of the
 * title block, by its handle or as the one insert of a layout that holds revision attributes.
 */
export type RevisionRowWhere =
  | {
      readonly grid: ScheduleWhere;
      /** The columns, by place from 0, of each field. Found from the grid's headings when missing. */
      readonly columns?: Readonly<Partial<Record<RevisionField, number>>>;
    }
  | {
      readonly titleBlock: string;
      /** The tag of each field. Found from the tags' names and the first empty number when missing. */
      readonly tags?: Readonly<Partial<Record<RevisionField, string>>>;
    }
  | {
      readonly layout: string;
      readonly tags?: Readonly<Partial<Record<RevisionField, string>>>;
    };

/** What a revision declares, which the edit returns. */
export interface Revision {
  readonly number: string;
  /** Draws a cloud of this revision around entities or a window. */
  cloud(around: CloudAround, options?: CloudPlacement): RevisionCloud;
  /** Inserts the firm's delta block with this revision's number. */
  delta(at: DeltaAt, options?: DeltaPlacement): void;
  /** Writes this revision's row. */
  row(where: RevisionRowWhere): void;
}

/** What the kit needs of the edit's builder. */
export interface RevisionContext {
  readonly read: () => DrawingRead;
  readonly drawing: (layout: string | undefined) => EditDrawing;
  readonly fail: (message: string) => never;
  /** How many statements the edit holds so far. */
  readonly count: () => number;
  /** Records `call` as the call of each statement from `from` on. */
  readonly recall: (from: number, call: HeldCall | undefined) => void;
  readonly hold: (method: (...args: never) => void) => HeldCall | undefined;
  readonly row: (where: ScheduleWhere, row: ScheduleInsertion) => void;
  readonly change: (handle: string, attributes: Readonly<Record<string, string>>) => void;
}

/** What the edit records of its revision, as `Edit.revision`. */
export interface EditRevision {
  readonly number: string;
  /** The statements that write the revision's own row, which no cloud need enclose. */
  readonly statements?: readonly number[];
  /** The places of the additions that draw the revision's own grid row. */
  readonly rowAdditions?: readonly string[];
}

/** The plotted sizes of a cloud, in inches and in millimetres. */
const PLOTTED = {
  in: { arc: 0.375, offset: 0.125 },
  mm: { arc: 10, offset: 3 },
} as const;

/** A cloud keeps this many arcs' lengths inside a sheet's extent, so its bulges stay on it. */
const INSET = 0.3;

/** The bulges a cloud's arcs have, read loosely: the leading CAD app's are about 0.52. */
const CLOUD_BULGES = [0.3, 0.8] as const;

const ID_CHARACTERS = /[^A-Za-z0-9._-]/g;

/** A revision's number as it goes in the ids of what its kit adds. */
const slugOf = (number: string): string => number.replace(ID_CHARACTERS, "_").slice(0, 40);

/** The start of the id of each cloud a revision's kit draws, which the lint counts and no other. */
const cloudIds = (number: string): string => `rev-${slugOf(number)}-cloud-`;

const union = (a: Box | undefined, b: Box): Box =>
  a === undefined
    ? b
    : [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];

const clip = (a: Box, b: Box): Box | undefined => {
  const c: Box = [
    Math.max(a[0], b[0]),
    Math.max(a[1], b[1]),
    Math.min(a[2], b[2]),
    Math.min(a[3], b[3]),
  ];

  return c[0] <= c[2] && c[1] <= c[3] ? c : undefined;
};

const grow = (b: Box, by: number): Box => [b[0] - by, b[1] - by, b[2] + by, b[3] + by];

const overlap = (a: Box, b: Box): boolean =>
  a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];

const corners = ([x0, y0, x1, y1]: Box): Point[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

function boxOf(points: readonly Point[]): Box | undefined {
  let box: Box | undefined;

  for (const [x, y] of points) box = union(box, [x, y, x, y]);

  return box;
}

const mappedBox = (map: (p: Point) => Point, b: Box): Box => boxOf(corners(b).map(map))!;

const finiteBox = (b: Box): boolean => b.every((n) => Number.isFinite(n));

const named = (b: Box): string => `(${b.map((n) => Number(n.toPrecision(6))).join(", ")})`;

const viewportBox = (v: {
  readonly center: Point;
  readonly width: number;
  readonly height: number;
}): Box => [
  v.center[0] - v.width / 2,
  v.center[1] - v.height / 2,
  v.center[0] + v.width / 2,
  v.center[1] + v.height / 2,
];

type TextBox = readonly [box: Box, owner: string | undefined];

interface ModelBoxes {
  readonly byHandle: ReadonlyMap<string, Box>;
  readonly texts: readonly TextBox[];
}

/** What a sheet draws, by handle: its paper's entities, and model space's through each viewport. */
interface SheetBoxes {
  readonly layout: ReadLayout;
  /** On the paper, by an entity's own handle and by the handle at the top of the paper. */
  readonly paper: ReadonlyMap<string, Box>;
  /** On the paper, through each viewport by its place, clipped to it, by the same handles. */
  readonly shown: ReadonlyMap<string, ReadonlyMap<number, Box>>;
  readonly texts: readonly TextBox[];
  /** The box of all its paper draws. */
  readonly extent?: Box;
}

const sheetsKept = new WeakMap<DrawingRead, Map<string, SheetBoxes | undefined>>();
const modelKept = new WeakMap<DrawingRead, ModelBoxes>();

/** The handles a shown entity is filed by: its own, of its file, and the one at the top of its space. */
function handlesOf(e: {
  readonly handle?: string;
  readonly through: readonly string[];
  readonly xrefs: readonly string[];
}): string[] {
  const out: string[] = [];
  const top = e.through[0];

  if (top !== undefined) out.push(canonicalHandle(top));

  if (e.handle !== undefined && e.xrefs.length === 0) out.push(canonicalHandle(e.handle));

  return out;
}

function addTo(map: Map<string, Box>, keys: readonly string[], box: Box): void {
  for (const k of new Set(keys)) map.set(k, union(map.get(k), box));
}

/** Model space's boxes, worked out once for each read. */
function modelBoxes(read: DrawingRead): ModelBoxes {
  const held = modelKept.get(read);

  if (held) return held;
  const byHandle = new Map<string, Box>();
  const texts: TextBox[] = [];

  for (const e of spaceShows(read)?.entities ?? []) {
    addTo(byHandle, handlesOf(e), e.box);

    if (e.text?.trim() && finiteBox(e.box)) texts.push([e.box, e.through[0] ?? e.handle]);
  }

  const made = { byHandle, texts };
  modelKept.set(read, made);

  return made;
}

/** The layout of a read by name, as the leading CAD app compares layout names. */
const layoutOf = (read: DrawingRead, name: string): ReadLayout | undefined => {
  const key = layoutNameKey(name);

  return read.layouts.find((l) => layoutNameKey(l.name) === key);
};

/** The sides an arc is cut into for each quarter turn, when what a viewport shows of it is found. */
const ARC_STEPS = 8;

/** The most points of one entity's path that are clipped to a viewport; past it, its box is. */
const MOST_PATH = 10_000;

/** A path of straight sides, and how far each side's arc, if it is one, bows out of it. */
interface Path {
  readonly points: Point[];
  readonly bow: number[];
}

/** Adds the sides of an arc of `sweep` radians from `start` to a path that ends at its start. */
function addArc(path: Path, center: Point, radius: number, start: number, sweep: number): void {
  const steps = Math.max(1, Math.ceil((Math.abs(sweep) / (Math.PI / 2)) * ARC_STEPS));
  const bow = radius * (1 - Math.cos(sweep / steps / 2));

  for (let i = 1; i <= steps; i++) {
    path.points.push(arcPoint({ center, radius, start, sweep }, i / steps));
    path.bow.push(Math.abs(bow));
  }
}

/**
 * The path a line, an arc, a circle or a polyline of model space draws, or undefined for any other
 * kind and a path past `MOST_PATH` points.
 */
function pathOf(e: ReadEntity): Path | undefined {
  if (e.kind === "line") return { points: [e.from, e.to], bow: [0] };

  if (e.kind === "circle" || e.kind === "arc") {
    const turn = e.kind === "circle" ? 360 : (((e.end - e.start) % 360) + 360) % 360 || 360;
    const start = e.kind === "circle" ? 0 : (e.start * Math.PI) / 180;

    const path: Path = {
      points: [arcPoint({ center: e.center, radius: e.radius, start, sweep: 0 }, 0)],
      bow: [],
    };

    addArc(path, e.center, e.radius, start, (turn * Math.PI) / 180);

    return path;
  }

  if (e.kind !== "polyline" || e.points.length === 0) return undefined;
  const n = e.points.length;
  const path: Path = { points: [e.points[0]!], bow: [] };

  for (let i = 0; i < (e.closed ? n : n - 1); i++) {
    const [p, q] = [e.points[i]!, e.points[(i + 1) % n]!];
    const arc = sideArc(p, q, e.bulges?.[i] ?? 0);

    if (arc === undefined) {
      path.points.push(q);
      path.bow.push(0);
    } else addArc(path, arc.center, arc.radius, arc.start, arc.sweep);

    if (path.points.length > MOST_PATH) return undefined;
  }

  return path;
}

/** The part of a side inside a box, by Liang and Barsky's clip, or undefined for none. */
function clipSide(p: Point, q: Point, [x0, y0, x1, y1]: Box): [Point, Point] | undefined {
  const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
  let [t0, t1] = [0, 1];

  for (const [toward, room] of [
    [-dx, p[0] - x0],
    [dx, x1 - p[0]],
    [-dy, p[1] - y0],
    [dy, y1 - p[1]],
  ] as const) {
    if (toward === 0) {
      if (room < 0) return undefined;
      continue;
    }

    const t = room / toward;

    if (toward < 0) {
      if (t > t1) return undefined;
      t0 = Math.max(t0, t);
    } else {
      if (t < t0) return undefined;
      t1 = Math.min(t1, t);
    }
  }

  return [
    [p[0] + t0 * dx, p[1] + t0 * dy],
    [p[0] + t1 * dx, p[1] + t1 * dy],
  ];
}

/**
 * The box of the parts of a side inside a polygon: the side cut where it crosses each edge, and
 * each piece whose middle is inside kept.
 */
function clipToPolygon(p: Point, q: Point, polygon: readonly Point[]): Box | undefined {
  const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
  const cuts = [0, 1];

  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [a, b] = [polygon[j]!, polygon[i]!];
    const [ex, ey] = [b[0] - a[0], b[1] - a[1]];
    const across = dx * ey - dy * ex;

    if (across === 0) continue;
    const t = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / across;
    const u = ((a[0] - p[0]) * dy - (a[1] - p[1]) * dx) / across;

    if (t > 0 && t < 1 && u >= 0 && u <= 1) cuts.push(t);
  }

  cuts.sort((a, b) => a - b);
  const at = (t: number): Point => [p[0] + t * dx, p[1] + t * dy];
  let seen: Box | undefined;

  for (let k = 0; k + 1 < cuts.length; k++)
    if (inside(at((cuts[k]! + cuts[k + 1]!) / 2), polygon))
      seen = union(seen, boxOf([at(cuts[k]!), at(cuts[k + 1]!)])!);

  return seen;
}

/**
 * The outline on the paper a viewport clips to: the closed polyline of straight sides it is
 * clipped by, or else the box of the entity it is clipped by, or of the viewport itself, which
 * holds at least what it shows.
 */
interface ClipOutline {
  readonly box: Box;
  readonly polygon?: readonly Point[];
}

/**
 * The most vertices an outline is clipped to side by side, which costs each side of an entity a
 * pass over the outline; past it the outline's box clipped to the frame stands in, larger, never
 * smaller.
 */
const MOST_CLIP_VERTICES = 64;

function clipOutline(v: ReadViewport, layout: ReadLayout): ClipOutline {
  const frame = viewportBox(v);

  if (v.clipBy === undefined) return { box: frame };
  const h = canonicalHandle(v.clipBy);

  const by = (layout.entities ?? []).find(
    (e) => e.handle !== undefined && canonicalHandle(e.handle) === h,
  );

  const path = by === undefined ? undefined : pathOf(by);

  if (
    by?.kind === "polyline" &&
    by.closed &&
    path !== undefined &&
    path.bow.every((b) => b === 0) &&
    by.points.length >= 3 &&
    by.points.length <= MOST_CLIP_VERTICES
  )
    return { box: boxOf(by.points)!, polygon: [...by.points] };

  const around = path === undefined ? undefined : boxOf(path.points);

  return {
    box:
      around === undefined
        ? frame
        : (clip(grow(around, Math.max(0, ...path!.bow)), frame) ?? frame),
  };
}

/**
 * The box on the paper of what a viewport shows of a model entity: of its path clipped to what
 * the viewport clips to, for a line, an arc, a circle or a polyline, so a diagonal across a corner
 * is boxed there, or else of its box clipped to the box of what it clips to. A side of an arc is
 * boxed with how far the arc bows out of it, so a box errs larger, never smaller.
 */
function seenThrough(
  entity: ReadEntity | undefined,
  v: ReadViewport,
  { box: frame, polygon }: ClipOutline,
  box: Box,
): Box | undefined {
  const clipped = clip(box, frame);
  const path = entity === undefined ? undefined : pathOf(entity);

  if (clipped === undefined || path === undefined) return clipped;
  const toPaper = viewportToPaper(v);
  const onPaper = path.points.map((p) => mapPoint(toPaper, p));
  const [o, x] = [mapPoint(toPaper, [0, 0]), mapPoint(toPaper, [1, 0])];
  const scale = Math.hypot(x[0] - o[0], x[1] - o[1]);
  let seen: Box | undefined;

  for (let i = 0; i + 1 < onPaper.length; i++) {
    const [p, q] = [onPaper[i]!, onPaper[i + 1]!];
    const bow = (path.bow[i] ?? 0) * scale;

    if (bow > 0) {
      const part = clip(grow(boxOf([p, q])!, bow), frame);

      if (part !== undefined) seen = union(seen, part);
      continue;
    }

    const part =
      polygon === undefined ? boxOf(clipSide(p, q, frame) ?? []) : clipToPolygon(p, q, polygon);

    if (part !== undefined) seen = union(seen, part);
  }

  return seen === undefined ? undefined : clip(seen, clipped);
}

/** What a sheet of the read draws, worked out once for each read and layout. */
function sheetBoxes(read: DrawingRead, name: string): SheetBoxes | undefined {
  let byName = sheetsKept.get(read);

  if (!byName) sheetsKept.set(read, (byName = new Map()));
  const key = layoutNameKey(name);

  if (byName.has(key)) return byName.get(key);
  const layout = layoutOf(read, name);
  let made: SheetBoxes | undefined;

  if (layout !== undefined) {
    const paper = new Map<string, Box>();
    const shown = new Map<string, Map<number, Box>>();
    const texts: TextBox[] = [];
    let extent: Box | undefined;
    const index = indexRead(read);
    const outlines = layout.viewports.map((v) => clipOutline(v, layout));

    for (const e of sheetShows(read, layout.name)?.entities ?? []) {
      if (!finiteBox(e.box)) continue;

      if (e.viewport === undefined) {
        addTo(paper, handlesOf(e), e.box);
        extent = union(extent, e.box);

        if (e.text?.trim()) texts.push([e.box, e.through[0] ?? e.handle]);
        continue;
      }

      const v = layout.viewports[e.viewport];

      // An entity of model space itself, not one reached through an insert, is clipped by its path.
      const own =
        e.through.length === 0 && e.xrefs.length === 0 && e.handle !== undefined
          ? index.byHandle.get(canonicalHandle(e.handle))
          : undefined;

      const box =
        v === undefined
          ? undefined
          : seenThrough(
              own?.kind === "entity" ? own.entity : undefined,
              v,
              outlines[e.viewport]!,
              e.box,
            );

      if (box === undefined) continue;

      if (e.text?.trim()) texts.push([box, e.through[0] ?? e.handle]);

      for (const h of new Set(handlesOf(e))) {
        let by = shown.get(h);

        if (!by) shown.set(h, (by = new Map()));
        by.set(e.viewport, union(by.get(e.viewport), box));
      }
    }

    for (const v of layout.viewports) extent = union(extent, viewportBox(v));
    made = { layout, paper, shown, texts, ...(extent && { extent }) };
  }

  byName.set(key, made);

  return made;
}

/** The paper units of a layout: millimetres or inches. */
const paperUnits = (layout: ReadLayout): "in" | "mm" => (layout.paperUnits === 1 ? "mm" : "in");

/** Model units for each plotted unit, from `$INSUNITS`. */
const UNIT_INCHES = new Map<number, number>([
  [1, 1],
  [2, 12],
  [4, 1 / 25.4],
  [5, 1 / 2.54],
  [6, 1 / 0.0254],
  [21, 12],
]);

/** Units of model space for each plotted unit, and the unit plotted. */
interface ModelScale {
  readonly scale: number;
  readonly plotted: "in" | "mm";
}

/** A cloud's sizes in its space's units. */
interface CloudSizes {
  readonly arc: number;
  readonly offset: number;
}

/**
 * Units of model space for each plotted unit around a model box: through the first viewport that
 * shows it, or else by `$DIMSCALE` in the file's units.
 */
function modelScale(read: DrawingRead, box: Box | undefined): ModelScale {
  for (const layout of read.layouts)
    for (const v of layout.viewports) {
      if (!v.on || !(v.ratio > 0) || v.turnedView) continue;
      const toPaper = viewportToPaper(v);

      const seen =
        box === undefined
          ? undefined
          : clip(
              mappedBox((p) => mapPoint(toPaper, p), box),
              viewportBox(v),
            );

      if (box === undefined || seen !== undefined)
        return { scale: 1 / v.ratio, plotted: paperUnits(layout) };
    }

  const plotted = read.header.measurement === 1 ? "mm" : "in";

  const dimscale =
    read.header.dimscale !== undefined && read.header.dimscale > 0 ? read.header.dimscale : 1;

  const inches = UNIT_INCHES.get(read.header.insunits ?? 0);
  const perPlotted = inches === undefined ? 1 : (plotted === "mm" ? 1 / 25.4 : 1) / inches;

  return { scale: dimscale * perPlotted, plotted };
}

/** A route that does not make room for text: a rectangle `offset` outside the box, kept inside the sheet. */
export const rectangleRoute: CloudRoute = ({ box, offset, bounds }) => {
  const out = grow(box, offset);
  const kept = bounds === undefined ? out : clip(out, bounds);

  return kept === undefined ? [] : corners(kept);
};

const holds = (a: Box, b: Box): boolean =>
  a[0] <= b[0] && a[1] <= b[1] && a[2] >= b[2] && a[3] >= b[3];

const textBoxes = (read: DrawingRead, layout: string | undefined): readonly TextBox[] =>
  layout === undefined ? modelBoxes(read).texts : (sheetBoxes(read, layout)?.texts ?? []);

const arcBands = ([x0, y0, x1, y1]: Box, bowX: number, bowY: number): readonly Box[] => [
  [x0 - bowY, y0, x0, y1],
  [x0, y0 - bowX, x1, y0],
  [x1, y0, x1 + bowY, y1],
  [x0, y1, x1, y1 + bowX],
];

const defaultRoute: CloudRoute = (target) => {
  const { offset, bounds, arc, layout, read } = target;
  const original = rectangleRoute(target);
  const initial = boxOf(original);

  if (initial === undefined) return original;
  const texts = textBoxes(read, layout);

  // The number of chords on a side is rounded. Their bow is half the chord times the bulge.
  const bow = (length: number) =>
    ((length / Math.max(1, Math.round(length / arc))) * CLOUD_BULGE) / 2;

  const bands = (b: Box) => arcBands(b, bow(b[2] - b[0]), bow(b[3] - b[1]));
  const next: [number, number, number, number] = [...initial];

  for (const [i, side] of bands(initial).entries()) {
    for (const [text] of texts) {
      if (!overlap(side, text)) continue;
      const height = text[3] - text[1];
      const outward = i < 2 ? -1 : 1;
      const edge = text[i]! + outward * Math.min(offset, height / 2);
      const shift = outward * (edge - initial[i]!);

      if (shift > Math.min(2 * height, arc / 2)) return original;

      if (outward * (edge - next[i]!) > 0) next[i] = edge;
    }
  }

  if (
    bounds !== undefined &&
    next.some((n, i) => n !== initial[i] && (i < 2 ? n <= bounds[i]! : n >= bounds[i]!))
  )
    return original;

  if (bands(next).some((side) => texts.some(([text]) => overlap(side, text)))) return original;

  return corners(next);
};

/** A cloud's rectangular chord outline, if it follows the four sides of its box. */
function cloudRectangle(points: readonly Point[]): Box | undefined {
  const box = boxOf(points);

  if (box === undefined) return undefined;
  const [left, bottom, right, top] = box;

  for (const [i, [x, y]] of points.entries()) {
    const [u, v] = points[(i + 1) % points.length]!;

    if (!(x === u && (x === left || x === right)) && !(y === v && (y === bottom || y === top)))
      return undefined;
  }

  return box;
}

function refuseWholeSheet(fail: (message: string) => never, layout: string, extent: Box): never {
  return fail(
    `cloud: the cloud would go around the whole of the sheet ${JSON.stringify(layout)}, ${named(extent)}, which marks nothing: cloud what changed`,
  );
}

/** One cloud to draw: its space, the box it goes around and its sizes. */
interface CloudPlan {
  readonly layout?: string;
  readonly box: Box;
  readonly scale: number;
  readonly arc: number;
  readonly offset: number;
  readonly bounds?: Box;
}

const positiveOr = (
  given: number | undefined,
  fallback: number,
  what: string,
  fail: (m: string) => never,
): number => {
  if (given === undefined) return fallback;

  if (!isNumber(given) || !(given > 0) || !Number.isFinite(given))
    return fail(`cloud: ${what} is a length above 0`);

  return given;
};

/**
 * What a cloud goes around, checked when it is asked for: a window in its space, or handles,
 * those of model space and those on each layout's paper.
 */
export type CloudAsk =
  | { readonly kind: "window"; readonly box: Box; readonly layout?: string }
  | {
      readonly kind: "handles";
      readonly model: readonly string[];
      readonly paper: ReadonlyMap<string, readonly string[]>;
      readonly layout?: string;
      readonly inModel: boolean;
    };

/**
 * Checks what a cloud is asked to go around and how, against the read before the edit: the
 * shape of each argument, that each handle is one the read holds that a cloud can go around,
 * and the layout. Where it goes is found by `cloudPlans` once the edit's statements are known.
 */
export function cloudAsk(
  read: DrawingRead,
  around: CloudAround,
  options: CloudPlacement,
  fail: (message: string) => never,
): CloudAsk {
  const raw: unknown = options;

  if (!isRecord(raw)) return fail("cloud: options is an object, such as { layout }");

  if (options.model === true && options.layout !== undefined)
    return fail("cloud: give layout or model, not both");

  if (options.layout !== undefined && !isString(options.layout))
    return fail("cloud: layout is the name of one of the file's layouts");

  positiveOr(options.arc, 1, "arc", fail);
  positiveOr(options.offset, 1, "offset", fail);

  const layout =
    options.layout === undefined
      ? undefined
      : (layoutOf(read, options.layout)?.name ??
        fail(`cloud: the file has no layout ${JSON.stringify(options.layout)}`));

  if (!isHandleList(around)) {
    const w: unknown = isRecord(around) ? around["window"] : undefined;

    if (!Array.isArray(w) || w.length !== 2 || !isPoint(w[0]) || !isPoint(w[1]))
      return fail("cloud: around is a list of handles or { window: [[x, y], [x, y]] }");
    const box = boxOf([w[0], w[1]]);

    if (box === undefined || !finiteBox(box))
      return fail("cloud: the window's corners are not finite points");

    if (box[0] === box[2] || box[1] === box[3]) return fail("cloud: the window encloses no area");

    if (options.model !== true && layout === undefined)
      return fail(
        "cloud: a window is in the space the cloud is drawn in: give layout, or model: true",
      );

    return { kind: "window", box, ...(layout !== undefined && { layout }) };
  }

  const handles = around;

  if (handles.length === 0)
    return fail("cloud: around names no handle, so there is nothing to cloud");

  if (handles.length > 100_000) return fail("cloud: around names more than 100000 handles");
  const index = indexRead(read);
  const model: string[] = [];
  const paper = new Map<string, string[]>();

  const onPaper = (layout: string, h: string): void => {
    const list = paper.get(layout);

    if (list === undefined) paper.set(layout, [h]);
    else list.push(h);
  };

  for (const given of handles) {
    if (!isString(given)) return fail("cloud: around holds a value that is not a handle string");

    if (!/^[0-9A-Fa-f]{1,16}$/.test(given))
      return fail(`cloud: ${JSON.stringify(given.slice(0, 40))} is not a handle`);
    const h = canonicalHandle(given);
    const at = index.byHandle.get(h);

    if (at === undefined) return fail(`cloud: the read holds no entity ${h}`);

    if (at.kind === "viewport") {
      onPaper(at.layout, h);
      continue;
    }

    if (at.kind === "picture")
      return fail(`cloud: ${h} is part of a dimension's or a table's picture: cloud ${at.of}`);

    if (at.kind === "unread")
      return fail(
        `cloud: ${h} is a ${at.unread.kind}, whose extent tsdraft does not read: give a window`,
      );

    if (at.space.kind === "block")
      return fail(
        `cloud: ${h} is inside the block ${JSON.stringify(at.space.name)}: cloud the insert`,
      );

    if (at.space.kind === "model") model.push(h);
    else onPaper(at.space.name, h);
  }

  if (options.model === true && paper.size > 0)
    return fail(
      `cloud: ${[...paper.values()][0]![0]} is on the paper of ${JSON.stringify([...paper.keys()][0])}, not in model space`,
    );

  if (paper.size > 1)
    return fail(
      `cloud: the handles are on different layouts, ${[...paper.keys()].map((n) => JSON.stringify(n)).join(" and ")}: draw a cloud on each sheet`,
    );
  const on = [...paper.keys()][0];

  if (on !== undefined && layout !== undefined && layoutNameKey(on) !== layoutNameKey(layout))
    return fail(
      `cloud: ${paper.get(on)![0]} is on the layout ${JSON.stringify(on)}, not ${JSON.stringify(options.layout)}`,
    );

  return {
    kind: "handles",
    model,
    paper,
    inModel: options.model === true,
    ...((layout ?? on) !== undefined && { layout: (layout ?? on)! }),
  };
}

/**
 * The clouds to draw for what `cloudAsk` checked: one on a sheet for each part of it that a
 * viewport, or the paper, shows apart from the others, or one in model space. Which sheet, and
 * each handle's box, are found from `after`, the read after the edit's statements, so a cloud
 * goes where a move puts an entity and follows a moved viewport; a handle `after` holds no more,
 * one the edit erases, is boxed where `read` had it. A handle in `both`, one a change, a stretch or
 * a vertices statement reshapes, is boxed where it was and where it is, so a shrink is clouded too.
 */
export function cloudPlans(
  read: DrawingRead,
  ask: CloudAsk,
  options: CloudPlacement,
  fail: (message: string) => never,
  after: DrawingRead = read,
  both: ReadonlySet<string> = new Set(),
): CloudPlan[] {
  const sizes = (units: "in" | "mm", scale: number): CloudSizes => ({
    arc: positiveOr(options.arc, PLOTTED[units].arc, "arc", fail) * scale,
    offset: positiveOr(options.offset, PLOTTED[units].offset, "offset", fail) * scale,
  });

  const kept = indexRead(after);
  // The read a handle is boxed in: after the edit, or before it for one the edit erases.
  const readOf = (h: string): DrawingRead => (kept.byHandle.has(h) ? after : read);

  /** A handle's box in the read it is boxed in, joined to its box before the edit for one in `both`. */
  const boxed = (h: string, of: (r: DrawingRead) => Box | undefined): Box | undefined => {
    const now = of(readOf(h));
    const was = both.has(h) ? of(read) : undefined;

    return was === undefined ? now : union(now, was);
  };

  /** The plan of a cloud on a sheet around a box, kept inside it. */
  const onSheet = (s: SheetBoxes, box: Box): CloudPlan => {
    const { arc, offset } = sizes(paperUnits(s.layout), 1);
    const bounds = s.extent === undefined ? undefined : grow(s.extent, -INSET * arc);
    const out = grow(box, offset);

    if (s.extent !== undefined && holds(out, s.extent))
      refuseWholeSheet(fail, s.layout.name, s.extent);

    return {
      layout: s.layout.name,
      box,
      scale: 1,
      arc,
      offset,
      ...(bounds && bounds[0] < bounds[2] && bounds[1] < bounds[3] && { bounds }),
    };
  };

  const sheet = (name: string): SheetBoxes =>
    sheetBoxes(after, name) ??
    sheetBoxes(read, name) ??
    fail(`cloud: the file has no layout ${JSON.stringify(name)}`);

  if (ask.kind === "window") {
    if (ask.layout !== undefined) return [onSheet(sheet(ask.layout), ask.box)];
    const { scale, plotted } = modelScale(after, ask.box);

    return [{ box: ask.box, scale, ...sizes(plotted, scale) }];
  }

  const { model, paper } = ask;

  if (ask.inModel) {
    let box: Box | undefined;

    for (const h of model) {
      const b = boxed(h, (r) => modelBoxes(r).byHandle.get(h));

      if (b === undefined)
        return fail(
          `cloud: ${h} draws nothing in model space: its layer is off, frozen or does not plot`,
        );
      box = union(box, b);
    }

    const { scale, plotted } = modelScale(after, box);

    return [{ box: box!, scale, ...sizes(plotted, scale) }];
  }

  const shownOn = (layout: string, h: string): ReadonlyMap<number, Box> | undefined => {
    const now = sheetBoxes(readOf(h), layout)?.shown.get(h);
    const was = both.has(h) ? sheetBoxes(read, layout)?.shown.get(h) : undefined;

    if (was === undefined) return now;
    const out = new Map(now);

    for (const [v, b] of was) out.set(v, union(out.get(v), b));

    return out;
  };

  let layout = ask.layout;

  if (layout === undefined) {
    const showing = read.layouts.filter((l) => model.some((h) => shownOn(l.name, h)?.size));

    if (showing.length === 0)
      return fail(
        `cloud: no sheet of the file shows ${model.join(", ")} as the edit leaves it: give model: true for a cloud in model space, or the layout`,
      );

    if (showing.length > 1)
      return fail(
        `cloud: the sheets ${showing.map((l) => JSON.stringify(l.name)).join(", ")} each show ${model.join(", ")}: give the layout to cloud them on`,
      );
    layout = showing[0]!.name;
  }

  const s = sheet(layout);
  // A group for the paper's entities and one for each viewport's, joined where they come close.
  const groups = new Map<string, Box>();

  for (const [on, list] of paper) {
    if (layoutNameKey(on) !== layoutNameKey(layout)) continue;

    for (const h of list) {
      const b = boxed(h, (r) => {
        const at = indexRead(r).byHandle.get(h);

        return at?.kind === "viewport"
          ? viewportBox(at.viewport)
          : sheetBoxes(r, layout)?.paper.get(h);
      });

      if (b === undefined)
        return fail(
          `cloud: ${h} draws nothing on ${JSON.stringify(layout)}: its layer is off, frozen or does not plot`,
        );
      groups.set("paper", union(groups.get("paper"), b));
    }
  }

  for (const h of model) {
    const by = shownOn(layout, h);

    if (by === undefined || by.size === 0)
      return fail(
        `cloud: the sheet ${JSON.stringify(layout)} does not show ${h} as the edit leaves it: no viewport of it shows it, or its layer is frozen there`,
      );

    for (const [v, b] of by) groups.set(`viewport ${v}`, union(groups.get(`viewport ${v}`), b));
  }

  const { offset } = sizes(paperUnits(s.layout), 1);
  const merged: Box[] = [];

  for (let b of groups.values()) {
    for (let i = merged.length - 1; i >= 0; i--)
      if (overlap(grow(merged[i]!, offset), grow(b, offset))) {
        b = union(b, merged[i]!);
        merged.splice(i, 1);
      }

    merged.push(b);
  }

  return merged.map((b) => onSheet(s, b));
}

/** The box of what a block of the read draws, about its base point, or undefined. */
function blockBox(read: DrawingRead, name: string): Box | undefined {
  const block = read.blocks.find((b) => layerKey(b.name) === layerKey(name));
  let box: Box | undefined;

  const add = (p: Point, r = 0): void => {
    box = union(box, [p[0] - r, p[1] - r, p[0] + r, p[1] + r]);
  };

  for (const e of block?.entities ?? [])
    if (e.kind === "line") {
      add(e.from);
      add(e.to);
    } else if (e.kind === "polyline") e.points.forEach((p) => add(p));
    else if (e.kind === "circle" || e.kind === "arc") add(e.center, e.radius);

  return box === undefined || !finiteBox(box)
    ? undefined
    : [
        box[0] - block!.base[0],
        box[1] - block!.base[1],
        box[2] - block!.base[0],
        box[3] - block!.base[1],
      ];
}

/** The layers that hold the file's own clouds, and the inserts of a block, counted. */
function layersHolding(read: DrawingRead, test: (e: ReadEntity) => boolean): Map<string, number> {
  const out = new Map<string, number>();

  for (const entities of [read.model.entities ?? [], ...read.layouts.map((l) => l.entities ?? [])])
    for (const e of entities) if (test(e)) out.set(e.layer, (out.get(e.layer) ?? 0) + 1);

  return out;
}

/** True for a closed polyline whose every side is an arc bulging the same way, as a cloud's are. */
export function isCloud<E extends Entity | ReadEntity>(
  e: E,
): e is Extract<E, { kind: "polyline" }> {
  if (e.kind !== "polyline" || !e.closed || e.points.length < 3) return false;
  const bulges = e.bulges ?? [];

  if (bulges.length < e.points.length) return false;
  const sign = Math.sign(bulges[0]!);

  return bulges.every(
    (b) =>
      Math.sign(b) === sign && Math.abs(b) >= CLOUD_BULGES[0] && Math.abs(b) <= CLOUD_BULGES[1],
  );
}

/** A layer named for revisions: REV, REVISION, REVCLOUD or DELTA as a word. */
const NAMED_FOR_REVISIONS = /(^|[^A-Z])(REV|REVS|REVISIONS?|REVCLOUDS?|DELTAS?)([^A-Z]|$)/i;

/** A layer named CLOUD as a word: a revision layer only when it holds clouds and nothing better does. */
const NAMED_CLOUD = /(^|[^A-Z])CLOUDS?([^A-Z]|$)/i;

/** A layer that looks like landscape, whose cloud-shaped shrubs and trees are no revision's. */
const LANDSCAPE = /^L-|PLANT|PLNT|TREE|SHRUB|SHRB/i;

/** The digit runs of a name, for a layer or a block kept for each revision. */
const numbersIn = (name: string): string[] => name.match(/\d+/g) ?? [];

/**
 * The firm's revision layer for revision `number`, or a refusal. A layer named for revisions that
 * holds clouds, or any layer that holds the delta, comes first; then the one layer named CLOUD that
 * holds clouds, when no layer is named for revisions; then the one empty layer named for
 * revisions. A layer that looks like landscape never counts, and one that is off, frozen or does
 * not plot is refused.
 */
export function revisionLayer(
  read: DrawingRead,
  number: string,
  given: string | undefined,
  delta: string | undefined,
): string | { readonly refused: string } {
  if (given !== undefined) return given;

  if (read.only !== undefined)
    return {
      refused:
        "the file is read in part, and a cloud or a delta in a part not read could be on another layer: give the layer to e.revision",
    };

  const candidate = (name: string): boolean => !LANDSCAPE.test(name);
  const strong = (name: string): boolean => candidate(name) && NAMED_FOR_REVISIONS.test(name);

  const weak = (name: string): boolean =>
    candidate(name) && !strong(name) && NAMED_CLOUD.test(name);

  const named = read.layers.filter((l) => !l.xref && strong(l.name)).map((l) => l.name);

  const holding = (test: (e: ReadEntity) => boolean): string[] => [
    ...layersHolding(read, (e) => candidate(e.layer) && test(e)).keys(),
  ];

  const held = holding(
    (e) =>
      (isCloud(e) && strong(e.layer)) ||
      (delta !== undefined && e.kind === "insert" && layerKey(e.block) === layerKey(delta)),
  );

  const empty = named.filter((n) => !held.some((h) => layerKey(h) === layerKey(n)));
  const list = (names: readonly string[]): string => names.map((n) => JSON.stringify(n)).join(", ");

  const pick = (names: readonly string[]): string | undefined => {
    if (
      names.length === 1 &&
      (numbersIn(names[0]!).length === 0 || numbersIn(names[0]!).includes(number))
    )
      return names[0];
    const exact = names.filter((n) => numbersIn(n).includes(number));

    if (exact.length === 1) return exact[0];
    const generic = names.filter((n) => numbersIn(n).length === 0);

    return generic.length === 1 ? generic[0] : undefined;
  };

  const unclear = (names: readonly string[]) => ({
    refused: `the file's revision layer is not clear from ${list(names)}${names.every((n) => numbersIn(n).length > 0) ? `, which look kept one for each revision` : ""}: give the layer to e.revision`,
  });

  const plotted = (name: string): string | { readonly refused: string } => {
    const l = read.layers.find((x) => layerKey(x.name) === layerKey(name));

    const why =
      l === undefined ? [] : [!l.on && "off", l.frozen && "frozen", !l.plot && "set not to plot"];

    const state = why.filter(isString);

    return state.length === 0
      ? name
      : {
          refused: `the revision layer would be ${JSON.stringify(name)}, but it is ${state.join(" and ")}, so its clouds would not plot: give the layer to e.revision`,
        };
  };

  if (held.length > 0) {
    // Layers kept one for each revision: this revision's own may be named and still empty.
    const perRevision = held.every((n) => numbersIn(n).length > 0);
    const found = pick(held) ?? (perRevision ? pick(named) : undefined);

    return found === undefined ? unclear(held) : plotted(found);
  }

  const clouded = holding((e) => isCloud(e) && weak(e.layer));

  if (clouded.length > 1) return unclear(clouded);

  if (clouded.length === 1)
    return empty.length === 0
      ? plotted(clouded[0]!)
      : {
          refused: `the file's clouds are on ${list(clouded)}, but ${list(empty)} ${empty.length === 1 ? "is" : "are"} named for revisions and ${empty.length === 1 ? "holds" : "hold"} none: give the layer to e.revision`,
        };

  if (empty.length === 0)
    return {
      refused:
        "the file has no revision layer: no layer named for revisions or CLOUD holds a cloud, none holds a delta, and none is named for revisions. Give the layer to e.revision",
    };
  const found = pick(empty);

  return found === undefined ? unclear(empty) : plotted(found);
}

const DELTA_BLOCK =
  /DELTA|TRIANGLE|(^|[^A-Z])REV(ISION)?[\s_-]*(TAG|TRI|MARK|SYM|SYMBOL|BUBBLE|NO|NUM)?([^A-Z]|$)/i;

/** A delta's tag for its number, from its start: `REV`, `REV_NO`, `DELTA`, `NO`, `NUM` or `#`. */
const NUMBER_TAG = /^(REV(ISION)?([\s_.-]*(NO|NUM|NUMBER|#))?|DELTA|NO|NUM|NUMBER|#)\.?$/i;

/** The firm's delta block, or a refusal. */
function deltaBlockOf(
  read: DrawingRead,
  given: RevisionRecord["delta"],
): ReadBlock | { readonly refused: string } {
  const blocks = read.blocks.filter((b) => !b.anonymous);

  if (given?.block !== undefined)
    return (
      blocks.find((b) => layerKey(b.name) === layerKey(given.block!)) ?? {
        refused: `the file has no block ${JSON.stringify(given.block)}`,
      }
    );

  const candidates = blocks.filter(
    (b) => DELTA_BLOCK.test(b.name) && b.attributeDefinitions.some((a) => !a.constant),
  );

  if (candidates.length === 0)
    return {
      refused:
        "the file has no delta block: none is named for a delta or a revision and holds an attribute. Give the firm's block as delta: { block } in e.revision; tsdraft draws no stand-in",
    };

  const used = (name: string): number =>
    [read.model.entities ?? [], ...read.layouts.map((l) => l.entities ?? [])].reduce(
      (n, list) =>
        n + list.filter((e) => e.kind === "insert" && layerKey(e.block) === layerKey(name)).length,
      0,
    );

  const ranked = [...candidates].sort((a, b) => used(b.name) - used(a.name));

  if (ranked.length > 1 && used(ranked[0]!.name) === used(ranked[1]!.name))
    return {
      refused: `the file's delta block is not clear from ${ranked.map((b) => JSON.stringify(b.name)).join(", ")}: give delta: { block } in e.revision`,
    };

  return ranked[0]!;
}

/** The firm's delta block and the tag of its number, or a refusal. */
export function deltaBlock(
  read: DrawingRead,
  given: RevisionRecord["delta"],
): { block: string; tag: string } | { readonly refused: string } {
  const block = deltaBlockOf(read, given);

  if ("refused" in block) return block;
  const tags = block.attributeDefinitions.filter((a) => !a.constant).map((a) => a.tag);

  if (given?.tag !== undefined) {
    const tag = isString(given.tag)
      ? tags.find((t) => t.toUpperCase() === given.tag!.toUpperCase())
      : undefined;

    return tag === undefined
      ? {
          refused: `the block ${JSON.stringify(block.name)} has no attribute ${JSON.stringify(given.tag)}: its tags are ${tags.join(", ") || "none"}`,
        }
      : { block: block.name, tag };
  }

  const named = tags.filter((t) => NUMBER_TAG.test(t.trim()));
  const tag = tags.length === 1 ? tags[0] : named.length === 1 ? named[0] : undefined;

  return tag === undefined
    ? {
        refused: `the block ${JSON.stringify(block.name)} has ${tags.length === 0 ? "no attribute to show the number in" : `the attributes ${tags.join(", ")}, and which shows the number is not clear: give delta: { tag }`}`,
      }
    : { block: block.name, tag };
}

/** The tags of each field of a title block's revision row, from their start, its number taken out. */
const TAG_ROLES: readonly (readonly [RevisionField, RegExp])[] = [
  ["number", /^REV(ISION)?([\s_.-]*(NO|NUM|NUMBER|#))?$/],
  ["date", /^(REV(ISION)?[\s_.-]*)?DATE$/],
  ["description", /^(REV(ISION)?[\s_.-]*)?(DESC|DESCRIPTION|REMARKS?|COMMENTS?)$/],
  ["by", /^(REV(ISION)?[\s_.-]*)?(BY|INIT|INITIALS|APPR|APPD)$/],
];

/** The role a title block's attribute tag plays in a revision row, and the row it is of. */
function tagRole(tag: string): { readonly role: RevisionField; readonly row: string } | undefined {
  const digits = tag.match(/\d+/g);

  if (digits === null) return undefined;
  const row = digits[digits.length - 1]!;

  const base = tag
    .toUpperCase()
    .replace(/\d+/g, "")
    .replace(/[\s_.-]+/g, "_")
    .replace(/^_|_$/g, "");

  const role = TAG_ROLES.find(([, re]) => re.test(base))?.[0];

  return role === undefined ? undefined : { role, row };
}

/** The headings of a revision grid's columns. */
const HEADINGS: readonly (readonly [RevisionField, RegExp])[] = [
  ["date", /^DATE\.?$/i],
  ["description", /^(DESC(RIPTION)?|REVISIONS?|REMARKS?|COMMENTS?|ISSUED? FOR|ISSUES?)\.?:?$/i],
  ["by", /^(BY|APP(R|ROVED)?|DRN|CHK|INIT(IALS|S)?)\.?:?$/i],
  ["number", /^(REV(ISION)?\.?\s*(NO\.?)?|NO\.?|NUM(BER)?\.?|#|MARK|DELTA|Δ)$/i],
];

const headingRole = (text: string): RevisionField | undefined =>
  HEADINGS.find(([, re]) => re.test(text.trim()))?.[0];

/** The tags of the title block's next empty revision row, or a refusal. */
function titleBlockTags(
  insert: ReadInsert,
  explicit: Readonly<Partial<Record<RevisionField, string>>> | undefined,
): Partial<Record<RevisionField, string>> | string {
  const attributes = insert.attributes ?? [];

  if (explicit !== undefined) {
    for (const t of Object.values(explicit))
      if (
        t !== undefined &&
        (!isString(t) || !attributes.some((a) => a.tag.toUpperCase() === t.toUpperCase()))
      )
        return `the title block ${insert.handle} has no attribute ${JSON.stringify(t)}`;

    return explicit;
  }

  const rows = new Map<string, Partial<Record<RevisionField, { tag: string; value: string }>>>();

  for (const a of attributes) {
    const r = tagRole(a.tag);

    if (r === undefined) continue;
    const row = rows.get(r.row) ?? {};
    const held = row[r.role];

    if (held !== undefined)
      return `the title block ${insert.handle} has two tags for the ${r.role} of row ${r.row}, ${held.tag} and ${a.tag}: give the tags`;
    row[r.role] = { tag: a.tag, value: a.value };
    rows.set(r.row, row);
  }

  const ordered = [...rows.entries()]
    .filter(([, r]) => r.number !== undefined)
    .sort(([a], [b]) => Number(a) - Number(b));

  if (ordered.length === 0)
    return `the title block ${insert.handle} holds no revision attributes, such as REV1 and DATE1: give the tags`;

  const used = (r: (typeof ordered)[number][1]): boolean =>
    FIELDS.some((f) => (r[f]?.value.trim() ?? "") !== "");

  let last = -1;

  ordered.forEach(([, r], i) => {
    if (r.number!.value.trim() !== "") last = i;
  });

  // A row after the last numbered one that holds text may carry its description on.
  const carried = ordered.slice(last + 1).find(([, r]) => used(r));

  if (carried !== undefined)
    return `the title block ${insert.handle}'s row ${carried[0]} holds text but no number, so which row is next is not clear: give the tags`;
  const next = ordered[last + 1];

  if (next === undefined)
    return `every revision row of the title block ${insert.handle} is filled, ${ordered.map(([, r]) => r.number!.tag).join(", ")}`;
  const out: Partial<Record<RevisionField, string>> = {};

  for (const role of FIELDS) {
    const at = next[1][role];

    if (at !== undefined) out[role] = at.tag;
  }

  return out;
}

/** A cloud drawn: its space, the outline its arcs follow, and its space's units for each plotted one. */
interface DrawnCloud {
  readonly layout?: string;
  readonly outline: readonly Point[];
  readonly scale: number;
}

/** The kit's methods, over the edit's builder. */
export interface RevisionKit {
  revision(record: RevisionRecord): Revision;
  cloud(around: CloudAround, options?: CloudPlacement): RevisionCloud;
  delta(at: DeltaAt, options?: DeltaPlacement): void;
  /**
   * Draws the clouds and deltas asked for, around what the read after the edit's statements
   * shows, once the edit's function has stated them all.
   */
  finish(after: () => DrawingRead, statements: readonly EditStatement[]): void;
  /** What the edit records of its revision, once it has declared one. */
  record(): EditRevision | undefined;
}

/** The fields of a row, in the order a row's columns usually go. */
const FIELDS = ["number", "date", "description", "by"] as const;

/** The handles a change, a stretch or a vertices statement reshapes, which are judged both ways. */
const judgedBothWays = (s: EditStatement): string[] =>
  s.kind === "change" || s.kind === "vertices"
    ? [canonicalHandle(s.handle)]
    : s.kind === "stretch"
      ? s.handles.map(canonicalHandle)
      : [];

const isHandleList = (a: CloudAround): a is readonly string[] => Array.isArray(a);

const isPointAt = (a: DeltaAt): a is Point => Array.isArray(a);

const isPoint = (p: Point | undefined): p is Point =>
  Array.isArray(p) && p.length === 2 && isNumber(p[0]) && isNumber(p[1]);

/** The kit's methods, over the edit's builder. */
export function revisionKit(c: RevisionContext): RevisionKit {
  let current: RevisionRecord | undefined;
  let layer: string | undefined;
  const own: number[] = [];
  /** The grids and title blocks the revision's row was written in, so none is written twice. */
  const rowsWritten = new Set<string>();

  const slug = (): string => slugOf(current!.number);
  const rowAdditions: string[] = [];

  const declared = (what: string): RevisionRecord =>
    current ??
    c.fail(
      `${what}: declare the revision first, with e.revision({ number, date, description, by })`,
    );

  const layerOf = (what: string): string => {
    if (layer !== undefined) return layer;
    const r = declared(what);
    const block = r.layer === undefined ? deltaBlockOf(c.read(), r.delta) : undefined;
    const delta = block === undefined || "refused" in block ? undefined : block.name;
    const found = revisionLayer(c.read(), r.number, r.layer, delta);

    if (!isString(found)) return c.fail(`${what}: ${found.refused}`);
    layer = found;

    return found;
  };

  /** What the edit asked for, drawn once its statements are known. */
  const asked: (
    | {
        readonly kind: "cloud";
        readonly id: string;
        readonly ask: CloudAsk;
        readonly options: CloudPlacement;
      }
    | { readonly kind: "delta"; readonly at: DeltaAt; readonly options: DeltaPlacement }
  )[] = [];

  const cloud = (around: CloudAround, options: CloudPlacement = {}): RevisionCloud => {
    declared("cloud");
    // Checked now, so a refusal names the call; placed once the statements are known.
    const ask = cloudAsk(c.read(), around, options, c.fail);

    if (options.route !== undefined && !isFunction(options.route))
      return c.fail("cloud: route is a function from the target to an outline");
    layerOf("cloud");
    const id = `${cloudIds(current!.number)}${asked.filter((a) => a.kind === "cloud").length + 1}`;
    asked.push({ kind: "cloud", id, ask, options: { ...options } });

    return { id };
  };

  const delta = (at: DeltaAt, options: DeltaPlacement = {}): void => {
    const r = declared("delta");

    const [rawOptions, rawAt]: unknown[] = [options, at];

    if (!isRecord(rawOptions)) return c.fail("delta: options is an object, such as { layout }");

    if (!isPointAt(at) && !isRecord(rawAt))
      return c.fail("delta: at is a point [x, y] or { cloud }");
    const found = deltaBlock(c.read(), r.delta);

    if ("refused" in found) return c.fail(`delta: ${found.refused}`);

    if (isPointAt(at)) {
      if (!isPoint(at) || !Number.isFinite(at[0]) || !Number.isFinite(at[1]))
        return c.fail("delta: at is a point [x, y] of finite numbers");

      if (options.model !== true && options.layout === undefined)
        return c.fail(
          "delta: a point is in the space the delta goes in: give layout, or model: true",
        );

      if (options.layout !== undefined && !isString(options.layout))
        return c.fail("delta: layout is the name of one of the file's layouts");

      if (options.layout !== undefined && layoutOf(c.read(), options.layout) === undefined)
        return c.fail(`delta: the file has no layout ${JSON.stringify(options.layout)}`);
    } else {
      const named: unknown = at.cloud;
      const id = isString(named) ? named : isRecord(named) ? named["id"] : undefined;

      if (!asked.some((a) => a.kind === "cloud" && a.id === id))
        return c.fail(`delta: ${JSON.stringify(id ?? null)} is no cloud this edit drew`);
    }

    if (
      options.scale !== undefined &&
      (!isNumber(options.scale) || !(options.scale > 0) || !Number.isFinite(options.scale))
    )
      return c.fail("delta: scale is a number above 0");
    layerOf("delta");
    asked.push({ kind: "delta", at, options: { ...options } });
  };

  /** The clouds drawn, by the id of the call that asked for them. */
  const drawn = new Map<string, DrawnCloud[]>();

  const drawCloud = (
    id: string,
    plans: readonly CloudPlan[],
    route: CloudRoute,
    after: DrawingRead,
  ): void => {
    const on = layerOf("cloud");
    const made: DrawnCloud[] = [];

    plans.forEach((plan, k) => {
      const outline = route({
        ...(plan.layout !== undefined && { layout: plan.layout }),
        box: plan.box,
        offset: plan.offset,
        arc: plan.arc,
        ...(plan.bounds && { bounds: plan.bounds }),
        read: after,
      });

      if (!Array.isArray(outline) || outline.length < 3)
        c.fail(
          `cloud: the cloud around ${named(plan.box)} has no room inside the sheet ${JSON.stringify(plan.layout)}`,
        );
      const d = c.drawing(plan.layout);

      try {
        d.layer(on, () => d.cloud(outline, { arc: plan.arc, id: k === 0 ? id : `${id}-${k + 1}` }));
      } catch (error) {
        c.fail(`cloud: ${error instanceof Error ? error.message : "refused"}`);
      }

      if (plan.layout !== undefined) {
        const extent = sheetBoxes(after, plan.layout)?.extent;

        if (extent !== undefined) {
          const limit = plan.bounds ?? extent;
          const rectangle = cloudRectangle(outline);

          if (rectangle === undefined ? encloses(outline, limit) : holds(rectangle, limit))
            refuseWholeSheet(c.fail, plan.layout, extent);
        }
      }

      made.push({
        ...(plan.layout !== undefined && { layout: plan.layout }),
        outline,
        scale: plan.scale,
      });
    });
    drawn.set(id, made);
  };

  const drawDelta = (at: DeltaAt, options: DeltaPlacement, after: DrawingRead, n: number): void => {
    const r = declared("delta");
    const read = c.read();
    const found = deltaBlock(read, r.delta);

    if ("refused" in found) return c.fail(`delta: ${found.refused}`);
    let layout: string | undefined;
    let point: Point;
    let plotted = 1;
    const extent = blockBox(read, found.block);

    if (isPointAt(at)) {
      layout =
        options.model === true || options.layout === undefined
          ? undefined
          : (layoutOf(read, options.layout)?.name ?? options.layout);
      point = [at[0], at[1]];

      if (layout === undefined) plotted = modelScale(after, [at[0], at[1], at[0], at[1]]).scale;
    } else {
      const id = isString(at.cloud) ? at.cloud : at.cloud.id;

      // The cloud of the call furthest up and to the right, and its corner furthest so.
      const corner = (o: readonly Point[]): Point =>
        o.reduce((a, b) => (b[0] + b[1] > a[0] + a[1] ? b : a));

      let cl: DrawnCloud | undefined;

      for (const b of drawn.get(id) ?? []) {
        const [p, q] = [corner(b.outline), cl === undefined ? undefined : corner(cl.outline)];

        if (q === undefined || p[0] + p[1] > q[0] + q[1]) cl = b;
      }

      if (cl === undefined) return c.fail(`delta: the cloud ${JSON.stringify(id)} was not drawn`);
      layout = cl.layout;
      plotted = cl.scale;
      point = corner(cl.outline);
    }

    const space =
      layout === undefined
        ? (after.model.entities ?? [])
        : (layoutOf(after, layout)?.entities ?? []);

    const scales = space
      .filter(
        (e): e is ReadInsert => e.kind === "insert" && layerKey(e.block) === layerKey(found.block),
      )
      .map((e) => Math.abs(e.scale[0]));

    const scale = options.scale ?? (scales.length > 0 ? mostCommon(scales) : plotted);

    // At a cloud, the block's own box sits just outside the corner, up and to the right.
    if (!isPointAt(at) && extent !== undefined)
      point = [point[0] - extent[0] * scale, point[1] - extent[1] * scale];
    const on = layerOf("delta");
    const d = c.drawing(layout);

    try {
      d.layer(on, () =>
        d.insert(found.block, point, {
          scale,
          ...(options.rotation !== undefined && { rotation: options.rotation }),
          attributes: { [found.tag]: r.number },
          id: `rev-${slug()}-delta-${n}`,
        }),
      );
    } catch (error) {
      c.fail(`delta: ${error instanceof Error ? error.message : "refused"}`);
    }
  };

  const finish = (after: () => DrawingRead, statements: readonly EditStatement[]): void => {
    if (asked.length === 0) return;
    const now = after();
    let deltas = 0;
    const both = new Set(statements.flatMap(judgedBothWays));

    for (const a of asked)
      if (a.kind === "cloud")
        drawCloud(
          a.id,
          cloudPlans(c.read(), a.ask, a.options, c.fail, now, both),
          a.options.route ?? defaultRoute,
          now,
        );
      else drawDelta(a.at, a.options, now, ++deltas);
  };

  /** Refuses a second row in one grid or title block, which would find the same empty row. */
  const once = (key: string, what: string): void => {
    if (rowsWritten.has(key))
      c.fail(
        `row: the edit writes revision ${current!.number}'s row in ${what} already, and a revision has one row there`,
      );
    rowsWritten.add(key);
  };

  const row = (where: RevisionRowWhere): void => {
    const call = c.hold(row);
    const r = declared("row");
    const from = c.count();
    const read = c.read();

    const values: Record<RevisionField, string | undefined> = {
      number: r.number,
      date: r.date,
      description: r.description,
      by: r.by,
    };

    const given: unknown = where;
    const form = isRecord(given) ? FORMS.filter((k) => given[k] !== undefined) : [];

    if (form.length !== 1)
      return c.fail(
        "row: where is one of { grid: { window, layout } }, { titleBlock: handle } and { layout }",
      );

    if ("grid" in where && where.grid !== undefined) {
      const columns: unknown = where.columns;

      if (columns !== undefined && !isRecord(columns))
        return c.fail("row: columns is an object, such as { number: 0, date: 1 }");
      gridRow(c, read, where.grid, where.columns, values, once, rowAdditions);
    } else {
      let insert: ReadInsert | undefined;

      if ("titleBlock" in where && where.titleBlock !== undefined) {
        if (!isString(where.titleBlock) || !/^[0-9A-Fa-f]{1,16}$/.test(where.titleBlock))
          return c.fail("row: titleBlock is the handle of the title block's insert");
        const h = canonicalHandle(where.titleBlock);
        const at = indexRead(read).byHandle.get(h);

        if (at?.kind !== "entity" || at.entity.kind !== "insert")
          return c.fail(`row: ${h} is not an insert the read holds`);
        insert = at.entity;
      } else if ("layout" in where) {
        if (!isString(where.layout))
          return c.fail("row: layout is the name of one of the file's layouts");
        const layout = layoutOf(read, where.layout);

        if (layout === undefined)
          return c.fail(`row: the file has no layout ${JSON.stringify(where.layout)}`);

        const blocks = (layout.entities ?? []).filter(
          (e): e is ReadInsert =>
            e.kind === "insert" && (e.attributes ?? []).some((a) => tagRole(a.tag) !== undefined),
        );

        if (blocks.length !== 1)
          return c.fail(
            blocks.length === 0
              ? `row: no insert on ${JSON.stringify(layout.name)} holds revision attributes, such as REV1: give the grid, or the title block's handle`
              : `row: the inserts ${blocks.map((b) => b.handle).join(", ")} on ${JSON.stringify(layout.name)} each hold revision attributes: give the title block's handle`,
          );
        insert = blocks[0]!;
      }

      if (insert === undefined) return c.fail("row: where names no title block");
      const tags = "tags" in where ? where.tags : undefined;
      const rawTags: unknown = tags;

      if (rawTags !== undefined && !isRecord(rawTags))
        return c.fail("row: tags is an object, such as { number: 'REV2', date: 'DATE2' }");
      const found = titleBlockTags(insert, tags);

      if (isString(found)) return c.fail(`row: ${found}`);
      once(`insert ${canonicalHandle(insert.handle!)}`, `the title block ${insert.handle}`);
      const attributes: Record<string, string> = {};

      for (const role of FIELDS) {
        const tag = found[role];
        const value = values[role];

        if (tag !== undefined && value !== undefined) attributes[tag] = value;
      }

      c.change(insert.handle!, attributes);
    }

    for (let i = from; i < c.count(); i++) own.push(i);
    c.recall(from, call);
  };

  const revision = (record: RevisionRecord): Revision => {
    const raw: unknown = record;

    if (!isRecord(raw))
      return c.fail("revision: the record is an object, such as { number, date, description, by }");

    if (!isString(record.number) || record.number === "" || record.number.length > 64)
      return c.fail('revision: number is 1 to 64 characters, such as "2" or "B"');

    for (const field of ["date", "description", "by", "layer"] as const)
      if (record[field] !== undefined && !isString(record[field]))
        return c.fail(`revision: ${field} is a string`);

    const blockGiven: unknown = record.delta;

    if (blockGiven !== undefined && !isRecord(blockGiven))
      return c.fail("revision: delta is an object, such as { block, tag }");

    if (current !== undefined && current.number !== record.number)
      return c.fail(
        `revision: the edit is of revision ${JSON.stringify(current.number)}; an edit makes one revision`,
      );
    current = record;

    return { number: record.number, cloud, delta, row };
  };

  return {
    revision,
    cloud,
    delta,
    finish,
    record: () =>
      current === undefined
        ? undefined
        : {
            number: current.number,
            ...(own.length > 0 && { statements: [...own] }),
            ...(rowAdditions.length > 0 && { rowAdditions: [...rowAdditions] }),
          },
  };
}

/** The forms of a revision row's place, of which `RevisionRowWhere` gives one. */
const FORMS = ["grid", "titleBlock", "layout"] as const;

function mostCommon(values: readonly number[]): number {
  const counts = new Map<number, number>();
  let best = values[0]!;

  for (const v of values) {
    const n = (counts.get(v) ?? 0) + 1;
    counts.set(v, n);

    if (n > counts.get(best)!) best = v;
  }

  return best;
}

/** Writes a revision row in a grid: into its next empty row, or as a new row below the last. */
function gridRow(
  c: RevisionContext,
  read: DrawingRead,
  given: ScheduleWhere,
  columns: Readonly<Partial<Record<RevisionField, number>>> | undefined,
  values: Readonly<Record<RevisionField, string | undefined>>,
  once: (key: string, what: string) => void,
  rowAdditions: string[],
): void {
  const layoutGiven: unknown = given.layout;

  if (layoutGiven !== undefined && !isString(layoutGiven))
    return c.fail("row: the grid's layout is the name of one of the file's layouts");

  // The layout as the leading CAD app finds it, by its name in the file.
  const grid: ScheduleWhere =
    given.layout === undefined
      ? given
      : { ...given, layout: layoutOf(read, given.layout)?.name ?? given.layout };

  let schedule: ReturnType<typeof readSchedule>;

  try {
    schedule = readSchedule(read, grid);
  } catch (error) {
    return c.fail(`row: ${error instanceof Error ? error.message : "the window holds no grid"}`);
  }

  const rowsOf = schedule.rows.length - 1;
  const single = schedule.cells.filter((cell) => cell.rows === 1 && cell.columns === 1);

  const cellAt = (row: number, column: number) =>
    single.find((cell) => cell.row === row && cell.column === column);

  /** Every cell of the grid that spans a row, merged ones among them. */
  const spanning = (row: number) =>
    schedule.cells.filter((cell) => cell.row <= row && row < cell.row + cell.rows);

  /** The cell that holds a row's column, merged or not. */
  const covering = (row: number, column: number) =>
    spanning(row).find((cell) => cell.column <= column && column < cell.column + cell.columns);

  // A row holds text when any cell that spans it does, not only the number's.
  const used = (row: number): boolean => spanning(row).some((cell) => cell.text.trim() !== "");

  // The heading row is the one whose cells name the most fields.
  let heading = -1;
  let named = 0;
  const found: Partial<Record<RevisionField, number>> = {};

  for (let row = 0; row < rowsOf; row++) {
    const roles = new Map<RevisionField, number>();

    for (const cell of single.filter((x) => x.row === row)) {
      const role = headingRole(cell.text);

      if (role !== undefined && !roles.has(role)) roles.set(role, cell.column);
    }

    if (roles.size > named) {
      [heading, named] = [row, roles.size];

      for (const k of FIELDS) delete found[k];

      for (const [role, column] of roles) found[role] = column;
    }
  }

  const map = columns ?? found;

  if (map.number === undefined)
    return c.fail(
      `row: the grid names no column for the revision's number, such as REV or NO.: give columns, such as { number: 0, date: 1, description: 2, by: 3 }`,
    );

  for (const [role, column] of Object.entries(map))
    if (
      !isNumber(column) ||
      !Number.isInteger(column) ||
      column < 0 ||
      column >= schedule.columns.length - 1
    )
      return c.fail(
        `row: the column of ${role} is not one of the grid's ${schedule.columns.length - 1}`,
      );

  /** A row whose cell over the number's column covers another field's too: a title band or a footer. */
  const band = (row: number): boolean => {
    const cell = covering(row, map.number!);

    return (
      cell !== undefined &&
      FIELDS.some((f) => {
        const k = map[f];

        return (
          f !== "number" && k !== undefined && cell.column <= k && k < cell.column + cell.columns
        );
      })
    );
  };

  const numbered = (row: number): boolean =>
    !band(row) && (covering(row, map.number!)?.text.trim() ?? "") !== "";

  const rows = Array.from({ length: rowsOf }, (_, i) => i).filter(
    (r) => r !== heading && numbered(r),
  );

  const last = rows.length === 0 ? -1 : rows[rows.length - 1]!;
  const upward = heading >= 0 && last >= 0 && last < heading;

  const byHand = upward
    ? "write the row with e.row, before the row it goes above"
    : "write the row with e.row, after the row it goes below";

  if (
    heading >= 0 &&
    last < 0 &&
    Array.from({ length: heading }, (_, r) => r).some((r) => spanning(r).length > 0 && !used(r))
  )
    return c.fail(
      `row: the grid has empty rows above its heading and no filled row, so whether its rows grow up or down is not clear: ${byHand}`,
    );
  const template = upward ? rows[0]! : Math.max(last, heading);

  if (template < 0)
    return c.fail("row: the grid has no heading and no filled row to take the row's place from");

  const step = upward ? -1 : 1;
  const next = template + step;

  for (let r = next; r >= 0 && r < rowsOf; r += step)
    if (used(r) && !band(r))
      return c.fail(
        `row: row ${r} of the grid, ${upward ? "above" : "below"} its last numbered row, holds text but no number, as a description carried on from the row ${upward ? "below" : "above"} may: ${byHand}`,
      );
  once(
    `grid ${grid.layout === undefined ? "" : layoutNameKey(grid.layout)} ${schedule.columns[0]} ${schedule.rows[0]}`,
    "this grid",
  );
  const blank = next >= 0 && next < rowsOf && spanning(next).length > 0 && !band(next);

  /** Refuses a field given whose cell in `row` spans another row, or another field's column. */
  const separate = (row: number): void => {
    for (const role of FIELDS) {
      const column = map[role];

      if (column === undefined || values[role] === undefined) continue;
      const cell = covering(row, column);

      if (cell === undefined || cell.rows !== 1)
        return c.fail(
          `row: the cell of ${role} in row ${row} spans more than the row: give columns, or ${byHand}`,
        );

      const shared = FIELDS.find(
        (other) =>
          other !== role &&
          values[other] !== undefined &&
          map[other] !== undefined &&
          cell.column <= map[other] &&
          map[other] < cell.column + cell.columns,
      );

      if (shared !== undefined)
        return c.fail(
          `row: row ${row} holds ${role} and ${shared} in one merged cell: give columns, or ${byHand}`,
        );
    }
  };

  // Keep the same place ids a second run of an existing edit uses to find its row.
  const d = c.drawing(grid.layout);
  const first = d.build().entities.length;

  const remember = (): void => {
    const end = d.build().entities.length;

    for (let i = first; i < end; i++) rowAdditions.push(placeId(grid.layout, i));
  };

  if (blank) {
    separate(next);
    // A row drawn and left empty: the template row's texts, copied into it with the values,
    // at the same place in a row as tall, and in the middle of a shorter one.
    const top = schedule.rows[next]! - schedule.rows[template]!;
    const height = schedule.rows[next]! - schedule.rows[next + 1]!;
    const sourceHeight = schedule.rows[template]! - schedule.rows[template + 1]!;
    const middle = (schedule.rows[next]! + schedule.rows[next + 1]!) / 2;
    // Rows drawn as tall as each other, but for what their numbers lose to rounding.
    const asTall = height >= sourceHeight - 1e-9 * sourceHeight;

    for (const role of FIELDS) {
      const [column, value] = [map[role], values[role]];

      if (column === undefined) continue;

      if (value === undefined) continue;
      const source = cellAt(template, column);

      const text = source?.handles
        .map((h) => indexRead(read).byHandle.get(canonicalHandle(h)))
        .find(
          (at) =>
            at?.kind === "entity" && (at.entity.kind === "text" || at.entity.kind === "mtext"),
        );

      if (text?.kind !== "entity")
        return c.fail(
          `row: the cell of ${role} in row ${template} holds no text to take the new one's style and place from`,
        );

      // The new text where the template's lies, as the row will lay it out.
      const box = newTextBox(text.entity, value, read.textStyles);

      if (box !== undefined && box[3] - box[1] > height)
        return c.fail(
          `row: row ${next} of the grid is ${Number(height.toPrecision(6))} high and the new text of ${role} needs ${Number((box[3] - box[1]).toPrecision(6))}: ${byHand}`,
        );

      // The template's place only while the new text, a wrapped one too, stays in the row there.
      const stays =
        box !== undefined &&
        box[1] + top >= schedule.rows[next + 1]! - 1e-9 * height &&
        box[3] + top <= schedule.rows[next]! + 1e-9 * height;

      const dy = box === undefined || (asTall && stays) ? top : middle - (box[1] + box[3]) / 2;

      try {
        drawCopy(d, text.entity, dy, value, read.textStyles);
      } catch (error) {
        c.fail(`row: ${error instanceof Error ? error.message : "refused"}`);
      }
    }

    remember();

    return;
  }

  separate(template);
  const mine = spanning(template).sort((a, b) => a.column - b.column);

  c.row(grid, {
    ...(upward ? { before: template } : { after: template }),
    cells: mine.map((cell) => {
      if (cell.rows > 1) return undefined;

      const role = FIELDS.find(
        (f) =>
          values[f] !== undefined &&
          map[f] !== undefined &&
          cell.column <= map[f] &&
          map[f] < cell.column + cell.columns,
      );

      return role === undefined ? "" : values[role]!;
    }),
  });
  remember();
}

/**
 * The box of the capitals of a row's text with its value made `value`, where the template's text
 * lies: one line for a text, and for paragraph text each line as it wraps at its width. Undefined
 * for anything else, and for a text a row does not copy, which `drawCopy` refuses.
 */
function newTextBox(
  e: ReadEntity,
  value: string,
  styles: readonly ReadTextStyle[],
): Box | undefined {
  if (e.kind !== "text" && e.kind !== "mtext") return undefined;
  const style = styles.find((s) => layerKey(s.name) === layerKey(e.style));

  if (e.kind === "mtext")
    return boxOf(
      measureMtext({ ...e, value: paragraphWith(e.value, value) }, style).lines.flatMap(
        (l) => l.corners,
      ),
    );

  if (e.align === "aligned" || e.align === "fit") return undefined;

  const face = nearestFont(style?.family ?? style?.font ?? "txt.shx");
  const fileFont = textFontOf(style);

  return boxOf(
    measureText({
      value: textWith(e.value, value),
      height: e.height,
      at: e.alignAt ?? e.at,
      rotation: e.rotation,
      ...(e.align !== undefined && { align: e.align }),
      ...(e.valign !== undefined && { valign: e.valign }),
      ...(face.exact && { font: face.font }),
      ...(fileFont && { fileFont }),
      ...(e.widthFactor !== undefined && { widthFactor: e.widthFactor }),
      ...(e.oblique !== undefined && { obliqueAngle: e.oblique }),
    }).corners,
  );
}

/** A cloud of the edit's additions, by its space: `""` for model space, else the layout's key. */
interface CloudOutline {
  readonly space: string;
  readonly points: readonly Point[];
  /** Its layer's key, which a viewport may freeze. */
  readonly layer: string;
}

function inside([x, y]: Point, polygon: readonly Point[]): boolean {
  let hit = false;

  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i]!;
    const [xj, yj] = polygon[j]!;

    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }

  return hit;
}

/** True when a cloud's outline holds the whole box: its corners, and no point of it inside the box. */
function encloses(polygon: readonly Point[], b: Box): boolean {
  if (!corners(b).every((p) => inside(p, polygon))) return false;

  return !polygon.some(([x, y]) => x > b[0] && x < b[2] && y > b[1] && y < b[3]);
}

const VERB = {
  erase: "erases",
  move: "moves",
  copy: "copies",
  change: "changes",
  stretch: "stretches",
  vertices: "sets the vertices of",
} as const;

/** The most handles the rule looks at, so an edit of a million handles stays bounded. */
const MOST_JUDGED = 20_000;

/**
 * The warnings of a revision: each entity the edit changes or adds that no cloud it draws
 * encloses, on each sheet that shows it, through each of its viewports and on its paper apart, or
 * in its space when no sheet does. An erased entity is judged where it was, a moved or copied one
 * where it goes, a copied one where its copy is, and a changed, stretched or reshaped one both
 * where it was and where it is after the edit. Only the clouds the revision's kit draws count. A
 * cloud on a layer that is off, frozen or does not plot once the edit is made encloses nothing, and
 * a cloud in model space encloses nothing through a viewport that freezes its layer. The
 * revision's own row, deltas and clouds are not judged. A rectangular cloud warns if its arcs
 * cross a text box.
 */
export function revisionProblems(edit: Edit, read: DrawingRead): EditDiagnostic[] {
  const revision = edit.revision;

  if (revision === undefined) return [];
  const own = new Set(revision.statements ?? []);
  const index = indexRead(read);
  const after = editedRead(read, edit);

  const hidden = new Set(
    after.layers.filter((l) => !l.on || l.frozen || !l.plot).map((l) => layerKey(l.name)),
  );

  const clouds: CloudOutline[] = [];
  const additions = edit.additions;

  const ids = cloudIds(revision.number);
  const deltaIds = `rev-${slugOf(revision.number)}-delta-`;

  const record = after.edits?.find((r) => r.name === edit.name);

  const kitHandles = new Set(
    record?.additions
      .filter(({ id }) => id.startsWith(ids) || id.startsWith(deltaIds))
      .map(({ handle }) => canonicalHandle(handle)),
  );

  /** A cloud the revision's kit drew, on a layer the edit leaves shown. */
  const counts = (e: Entity): e is Extract<Entity, { kind: "polyline" }> =>
    isCloud(e) && isString(e.id) && e.id.startsWith(ids) && !hidden.has(layerKey(e.layer ?? "0"));

  const out: EditDiagnostic[] = [];

  const keep = (e: Extract<Entity, { kind: "polyline" }>, layout?: string): void => {
    clouds.push({
      space: layout === undefined ? "" : layoutNameKey(layout),
      points: e.points,
      layer: layerKey(e.layer ?? "0"),
    });
    const rectangle = cloudRectangle(e.points);

    if (rectangle === undefined) return;
    let bowX = 0;
    let bowY = 0;

    for (const [i, [x, y]] of e.points.entries()) {
      const [u, v] = e.points[(i + 1) % e.points.length]!;
      const halfBulge = Math.abs(e.bulges?.[i] ?? 0) / 2;
      bowX = Math.max(bowX, Math.abs(u - x) * halfBulge);
      bowY = Math.max(bowY, Math.abs(v - y) * halfBulge);
    }

    const bands = arcBands(rectangle, bowX, bowY);

    if (
      textBoxes(after, layout).some(([text, owner]) => {
        if (!bands.some((side) => overlap(side, text))) return false;

        if (owner === undefined) return true;
        const handle = canonicalHandle(owner);
        const at = indexRead(after).byHandle.get(handle);

        return !kitHandles.has(at?.kind === "attribute" ? at.insert : handle);
      })
    )
      out.push({
        rule: "edit-revision-cloud",
        severity: "warning",
        message: `Revision cloud ${e.id} crosses text ${layout === undefined ? "in model space" : `on sheet ${JSON.stringify(layout)}`}: move or resize the window, or accept the crossing`,
      });
  };

  for (const e of additions?.model ?? []) if (counts(e)) keep(e);

  for (const [name, list] of Object.entries(additions?.layouts ?? {}))
    for (const e of list) if (counts(e)) keep(e, name);

  const enclosed = (space: string, b: Box): boolean =>
    clouds.some((cl) => cl.space === space && encloses(cl.points, b));

  /** True when a cloud in model space encloses the box, on a layer not in `frozen`. */
  const inModelUnder = (b: Box | undefined, frozen: ReadonlySet<string>): boolean =>
    b !== undefined &&
    clouds.some((cl) => cl.space === "" && !frozen.has(cl.layer) && encloses(cl.points, b));

  /** The layers each viewport of a layout freezes once the edit is made, by its place. */
  const frozenKept = new Map<string, ReadonlySet<string>[]>();

  const frozenIn = (layout: string, v: number): ReadonlySet<string> => {
    const key = layoutNameKey(layout);
    let list = frozenKept.get(key);

    if (list === undefined)
      frozenKept.set(
        key,
        (list = (layoutOf(after, layout)?.viewports ?? []).map(
          (vp) => new Set(vp.frozenLayers.map(layerKey)),
        )),
      );

    return list[v] ?? new Set();
  };

  // The copy each copy statement makes of each handle, by the statement's place and the handle.
  const copies = new Map<string, string>();

  for (const c of copyPlanOf(read, edit)?.copies ?? [])
    copies.set(`${c.statement} ${canonicalHandle(c.of)}`, canonicalHandle(c.handle));

  const [models, modelsAfter] = [modelBoxes(read).byHandle, modelBoxes(after).byHandle];
  let judged = 0;

  /** The boxes of a handle on a sheet of a read, by `"paper"` and by each viewport's place. */
  const onSheet = (r: DrawingRead, layout: string, h: string, into: Map<string, Box>): void => {
    const sb = sheetBoxes(r, layout);
    const paper = sb?.paper.get(h);

    if (paper !== undefined) into.set("paper", union(into.get("paper"), paper));

    for (const [v, b] of sb?.shown.get(h) ?? []) into.set(`${v}`, union(into.get(`${v}`), b));
  };

  /** The same test for a statement and an addition, wherever either shows. */
  const missedOn = (before: string | undefined, now: string | undefined): string[] => {
    let modelBox: Box | undefined = before === undefined ? undefined : models.get(before);
    const moved = now === undefined ? undefined : modelsAfter.get(now);

    if (moved !== undefined) modelBox = union(modelBox, moved);
    const inModel = inModelUnder(modelBox, new Set());
    const missed: string[] = [];
    let sheets = 0;

    for (const layout of read.layouts) {
      const boxes = new Map<string, Box>();

      if (before !== undefined) onSheet(read, layout.name, before, boxes);

      if (now !== undefined) onSheet(after, layout.name, now, boxes);

      if (boxes.size === 0) continue;
      sheets++;
      const space = layoutNameKey(layout.name);

      // On its paper only a cloud there encloses it; through a viewport, one in model space too.
      const covered = ([key, b]: [string, Box]): boolean =>
        enclosed(space, b) ||
        (key !== "paper" && inModelUnder(modelBox, frozenIn(layout.name, Number(key))));

      if (![...boxes].every(covered)) missed.push(layout.name);
    }

    if (sheets === 0 && modelBox !== undefined && !inModel) missed.push("model space");

    return missed;
  };

  edit.statements.forEach((s: EditStatement, i) => {
    if (
      own.has(i) ||
      s.kind === "layer" ||
      s.kind === "viewport" ||
      s.kind === "xref" ||
      judged > MOST_JUDGED
    )
      return;
    const was = s.kind !== "move" && s.kind !== "copy";
    const is = s.kind !== "erase";
    const handles = s.kind === "change" || s.kind === "vertices" ? [s.handle] : s.handles;

    for (const given of new Set(handles.map(canonicalHandle))) {
      if (++judged > MOST_JUDGED) return;
      const at = index.byHandle.get(given);

      if (at?.kind !== "entity" || at.space.kind === "block") continue;
      // A copy leaves the entity as it was, and is judged where the read after the edit has it.
      const now = s.kind === "copy" ? copies.get(`${i} ${given}`) : given;

      if (now === undefined) continue;
      const missed = missedOn(was ? given : undefined, is ? now : undefined);

      if (missed.length > 0)
        out.push({
          rule: "edit-revision-cloud",
          severity: "warning",
          statement: i,
          handle: given,
          message: `The edit ${VERB[s.kind]} ${given}, which no cloud of revision ${revision.number} encloses on ${missed.map((m) => (m === "model space" ? m : JSON.stringify(m))).join(", ")}: cloud it with e.cloud`,
        });
    }
  });

  // A record also names definitions. Only the actual geometry just drawn
  // needs a cloud. Use the final handles, including one reused on a rerun.
  if (additions && record && after.edits !== read.edits) {
    const drawn = additionIds(edit);
    const rowIds = new Set(revision.rowAdditions);

    for (const { id, handle } of record.additions) {
      const h = canonicalHandle(handle);
      const e = drawn.get(id)?.entity;

      if (!e || rowIds.has(id)) continue;

      if (
        e.kind === "insert" &&
        id.startsWith(deltaIds) &&
        /^[1-9]\d*$/.test(id.slice(deltaIds.length))
      )
        continue;

      if (id.startsWith(ids) && isCloud(e)) continue;

      // A hand-drawn mark on a revision layer gives no credit for enclosing
      // other geometry, but needs no second cloud. A shrub still counts.
      const layer = e.layer ?? "0";

      if (isCloud(e) && NAMED_FOR_REVISIONS.test(layer) && !LANDSCAPE.test(layer)) continue;

      if (++judged > MOST_JUDGED) break;
      const missed = missedOn(undefined, h);

      if (missed.length > 0)
        out.push({
          rule: "edit-revision-cloud",
          severity: "warning",
          handle: h,
          message: `No cloud of revision ${revision.number} encloses addition ${JSON.stringify(id)} on ${missed.map((m) => (m === "model space" ? m : JSON.stringify(m))).join(", ")}. Enclose it with e.cloud and a window.`,
        });
    }
  }

  return out;
}

/** What is wrong with a value meant as an `EditRevision`, or undefined when nothing is. */
export function revisionProblem(
  value: {
    readonly number?: unknown;
    readonly statements?: unknown;
    readonly rowAdditions?: unknown;
  },
  statements: number,
): string | undefined {
  const { number, statements: own, rowAdditions } = value;

  if (!isString(number) || number === "" || number.length > 64)
    return "revision's number is not 1 to 64 characters";

  if (rowAdditions !== undefined) {
    if (!Array.isArray(rowAdditions) || rowAdditions.length > EDIT_LIMITS.additions)
      return "revision's rowAdditions is not a list of places in the edit's additions";

    for (const id of rowAdditions)
      if (!isString(id) || !isPlaceId(id)) return "revision's rowAdditions holds an invalid place";
  }

  if (own === undefined) return undefined;

  if (!Array.isArray(own) || own.length > statements)
    return "revision's statements is not a list of the edit's statements";

  for (let i = 0; i < own.length; i++) {
    const n: unknown = own[i];

    if (!isNumber(n) || !Number.isInteger(n) || n < 0 || n >= statements)
      return `revision's statements[${i}] is not the place of one of the edit's statements`;
  }

  return undefined;
}
