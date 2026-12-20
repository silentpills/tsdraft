// A dimension that measures blank paper: a point it measures lands on nothing drawn, as when its
// numbers missed the wall they were meant to measure. No rule of a file forbids it, and the
// picture shows a measurement of nothing. These are warnings about the picture, as `inspectText`
// gives about text.
import {
  blocksByKey,
  eachDrawn,
  mapPoint,
  referencedByKey,
  type Matrix,
  type Placement,
  type XrefDrawing,
  type XrefDrawings,
} from "./blocks.ts";
import { callOf, type CallSite } from "./callsite.ts";
import { ellipsePoint, fitSpline, splinePolyline } from "./curves.ts";
import {
  arcLengthArc,
  dimensionSizes,
  dimensionTextMove,
  isDimension,
  isRadial,
  type Dimension,
} from "./dimensions.ts";
import type { DimensionStyle, Drawing, Entity, Insert, Layout, Point } from "./drawing.ts";
import { drawnLoops } from "./fills.ts";
import { written } from "./format.ts";
import { isNumber, isObjectOrArray, isString } from "./guards.ts";
import { grid, type Box, type InspectOptions } from "./inspect.ts";
import { validViewportView, type ViewportView } from "./layouts.ts";
import { layerKey } from "./layers.ts";
import { paperInfo } from "./papers.ts";
import type { DrawingRead, ReadBlock, ReadEntity, ReadViewport } from "./read/model.ts";
import { pictureDrawing, type UnderlayPageSizes, type XrefReads } from "./read/picture.ts";
import { READ_PAPER, type ReadPaperLayout } from "./picture-marks.ts";
import { shown, viewportProblem } from "./rules.ts";
import { filled } from "./shape.ts";
import { visibility } from "./svg.ts";

/** The checks `inspectDimensions` makes. `dimension-check-capped` says that it stopped short. */
export type DimensionRule =
  | "dimension-off-geometry"
  | "dimension-check-capped"
  | "dimension-not-judged";

/** A warning about a dimension as it plots. */
export interface DimensionWarning {
  readonly rule: DimensionRule;
  readonly severity: "warning";
  readonly message: string;
  /** The layout the dimension is on. Missing for a dimension of model space. */
  readonly layout?: string;
  /** The index of the dimension in its space. */
  readonly entity?: number;
  /** The dimension's `id`, when it has one. */
  readonly id?: string;
  /** The layer the dimension names. */
  readonly layer?: string;
  /** The field of the dimension that holds the point that missed, such as `"from"` or `"to"`. */
  readonly point?: string;
  /** Where that point is, in the coordinates of its space. */
  readonly at?: Point;
  /** The box of the points the dimension measures, with room around them to see what is near. */
  readonly bounds?: { readonly min: Point; readonly max: Point };
  /** The call that drew the dimension, when the drawing's builder recorded calls. */
  readonly call?: CallSite;
}

/**
 * How far a point may be from what it measures, across its extension line, as a share of its
 * dimension's text height: the plotted size of the dimension, so a miss is judged by how far
 * apart the two plot.
 */
const TOLERANCE = 0.5;

/**
 * How far along its extension line, away from the dimension line, a point of a linear, an aligned
 * or an ordinate dimension may stop short of what it measures, in text heights: the gap a drafter
 * leaves there. A point whose dimension's other point stops further short may stop as far, and
 * `SLACK` more.
 */
const GAP = 2;

/** How much further than its dimension's other point a point may stop short, in text heights. */
const SLACK = 2;

/** The furthest any point may stop short of what it measures, in text heights. */
const REACH = 200;

/**
 * The sine of the most a side may turn from an extension line and still run along it, so that
 * where it lies across the measured direction is what the point measures.
 */
const ALONG = Math.sin((10 * Math.PI) / 180);

/** The widest opening whose middle a point may measure, in text heights. */
const OPENING = 12;

/** How far the box of a warning reaches past the points, in text heights. */
const AROUND = 4;

/** The most work one drawing is checked for: each box the grid looks at, each piece read. */
const MAX_WORK = 16_000_000;

/** What each dimension judged counts against `MAX_WORK`, for what the check holds of it. */
const JUDGED = 128;

/** What each step of the walk of an insert counts against `MAX_WORK`: entering a block, or reading an item there. */
const WALKED = 2;

/** The most sides a curve is cut into. */
const MOST_SIDES = 4096;

/** The sides a spline is cut into between two of its knots. */
const SPLINE_STEPS = 8;

/** A point of a dimension, as it is judged. */
interface Measured {
  readonly entity: number;
  readonly field: string;
  readonly at: Point;
  /** The ways its extension line runs from it, as `ray` gives: each of length 1, or 0. */
  readonly back: Point;
  /** From the point to the dimension line, along its extension line: 0 for a point on it. */
  readonly toLine: Point;
  readonly ahead: Point;
  /** How far it is held, in the units of its space: along its extension line, and across. */
  readonly reach: number;
  readonly tolerance: number;
  /** How far along its extension line it is from the nearest thing it may measure. */
  gap: number;
  /**
   * How far the nearest end is of a side on the point's line across its extension line, the way
   * it measures, before it and after it: the two sides of an opening the point may be the middle of.
   */
  before: number;
  after: number;
}

/**
 * A point held against what a space draws, in that space's coordinates: the point, and the stretch
 * of its extension line from `a` to `b`, which is the point alone for most. `scale` turns a
 * distance there into one of the point's own space.
 */
interface Query {
  readonly at: Point;
  readonly a: Point;
  readonly b: Point;
  /**
   * Where the extension line meets the dimension line: a side that runs along it between there
   * and the point is what the point measures, past its end.
   */
  readonly c: Point;
  readonly tolerance: number;
  readonly scale: number;
  readonly owner: Measured;
  /** The keys of the layers its viewport freezes, for a point of a sheet looked for in model space. */
  readonly hides?: ReadonlySet<string>;
}

/**
 * The keys of the layer what is cut into pieces draws on, of the insert of the space that holds
 * it, and the inserts the walk came through to it.
 */
interface DrawnOn {
  layer: string;
  insert: string;
  chain: Placement["inserts"];
}

/** A dimension of a space, with the points it measures. */
interface Judged {
  readonly entity: number;
  readonly dimension: Dimension;
  readonly points: Measured[];
  readonly textHeight: number;
}

/**
 * Looks at what each dimension of a drawing measures, and warns about:
 *
 * - `dimension-off-geometry`: a point a dimension measures that lands on nothing drawn. A point is
 *   on what it measures when it is within half its dimension's text height of a line, a polyline,
 *   an arc, a circle, an ellipse, a spline, a hatch's or a wipeout's edge, a point, or a center of a
 *   circle or an arc, or an insert's base point. A point of a linear, an aligned or an ordinate
 *   dimension may also stop short of what it measures, along its extension line away from the
 *   dimension line: at an end, a corner, the middle of a line, which is an opening's across it, or
 *   a side that runs along the extension line. It may stop `GAP` text heights short, or as far as
 *   its dimension's other point does and `SLACK` more. What an insert's block draws counts where the
 *   insert puts it, and on a layout so does what a viewport shows of model space. A point over an
 *   image or an underlay, whose picture it may measure, is never warned about. The warning names
 *   the field that missed and where it is.
 *
 * A linear and an aligned dimension measure `from` and `to`, a radius and a diameter dimension
 * `center` and `point`, a jogged radius dimension `point`, an angular one `from` and `to`, an arc
 * length one the two ends of its arc, and an ordinate one `feature`. A dimension on a layer that
 * is off, frozen or set not to plot is not judged. What it measures may be on a layer that does
 * not plot, as a construction line is; only a layer that is off or frozen hides it. A
 * space with an insert of an xref no drawing is given for draws what it cannot see, and none of its
 * dimensions is warned about.
 *
 * It never changes what `lint` reports or what `toDXF` writes. Its work is bounded: a drawing
 * that draws more than it checks gets one `dimension-check-capped` warning, and no dimension of
 * the space it stopped in, or of a later one, is judged. Like `toSVG`, it may throw on a drawing
 * `lint` reports an error for.
 */
export function inspectDimensions(
  drawing: Drawing,
  options: InspectOptions = {},
): DimensionWarning[] {
  return inspectDimensionsWithin(drawing, options, MAX_WORK);
}

/** `inspectDimensions` with `most` units of work. */
export function inspectDimensionsWithin(
  drawing: Drawing,
  options: InspectOptions,
  most: number,
): DimensionWarning[] {
  const { tablesOf, hidden: dimensionHidden, key } = visibility(drawing, options.drawNoPlot);
  // What a dimension measures may be on a layer that does not plot, as a construction line is:
  // only a layer that is off or frozen hides it.
  const { hidden, frozen } = visibility(drawing, true);
  const blocks = blocksByKey(drawing.blocks);
  const xrefs = referencedByKey(drawing, options.xrefs);

  const xrefNames = new Set(
    filled(drawing.xrefs).flatMap((x) =>
      isObjectOrArray(x) && isString(x.name) ? [key(x.name)] : [],
    ),
  );

  let work = 0;
  let capped = false;
  let stopped = "";

  const spend = (cost: number): boolean => {
    if (capped) return false;
    work += cost;
    capped = work > most;

    return !capped;
  };

  /** Whether an xref is one no drawing is given for. */
  const missing = (name: string): boolean =>
    !blocks.has(name) && xrefNames.has(name) && !xrefs.has(name);

  /**
   * The blocks that place an xref no drawing is given for, themselves or through the blocks they
   * place, on a layer that is not frozen: found once, in one pass over the blocks and a list of
   * the blocks that place each.
   */
  /** The xref each blind block places, by the block's key. */
  let blindBlocks: Map<string, string> | undefined;

  /** The xref with no drawing given that a block or an xref places, if it places one. */
  const blind = (name: string, given: string): string | undefined => {
    if (missing(name)) return given;

    if (blindBlocks === undefined) {
      blindBlocks = new Map();
      const placedBy = new Map<string, string[]>();
      const found: string[] = [];

      for (const [own, block] of blocks) {
        const list = paid(block.entities);

        for (const e of list) {
          if (!isObjectOrArray(e) || e.kind !== "insert") continue;
          const inner: unknown = e.block;
          const layer: unknown = e.layer;

          if (!isString(inner) || (isString(layer) && layer !== "0" && frozen({ name: layer }))) {
            continue;
          }

          const k = key(inner);

          if (missing(k)) {
            if (!blindBlocks.has(own)) found.push(own);
            blindBlocks.set(own, inner);
          } else {
            const by = placedBy.get(k);

            if (by) by.push(own);
            else placedBy.set(k, [own]);
          }
        }
      }

      // Each block that places a blind one is blind too, however deep.
      while (found.length > 0) {
        const key = found.pop()!;
        const xref = blindBlocks.get(key)!;

        for (const by of placedBy.get(key) ?? []) {
          if (blindBlocks.has(by)) continue;
          blindBlocks.set(by, xref);
          found.push(by);
        }
      }
    }

    return blindBlocks.get(name);
  };

  /**
   * A list up to its first empty slot, paid for by its length before it is read, or nothing once
   * the check has stopped.
   */
  const paid = <T>(list: readonly T[] | undefined): readonly T[] =>
    Array.isArray(list) && spend(list.length) ? filled(list) : [];

  /** The dimensions of a space that plot, with the points each measures. */
  const judgedIn = (entities: readonly Entity[], where: string): Judged[] => {
    const out: Judged[] = [];
    const list = paid(entities);

    if (capped) stopped ||= where;

    for (let index = 0; index < list.length; index++) {
      if (!spend(1)) {
        stopped ||= where;
        break;
      }

      const entity = list[index]!;

      if (
        !isObjectOrArray(entity) ||
        !isDimension(entity) ||
        dimensionHidden({ name: entity.layer })
      ) {
        continue;
      }

      const style = isString(entity.style)
        ? tablesOf(undefined).dimensionStyles.get(key(entity.style))
        : undefined;

      if (style === undefined) continue;
      const scale = isNumber(entity.scale) ? entity.scale : undefined;
      const { textHeight } = dimensionSizes(scale === undefined ? style : { ...style, scale });

      if (!(textHeight > 0 && Number.isFinite(textHeight))) continue;
      const tolerance = TOLERANCE * textHeight;

      const points = measuredPoints(entity).map(([field, at]): Measured => {
        const [back, ahead, toLine] = ray(entity, at, tolerance, style);
        const reach = REACH * textHeight;

        return {
          entity: index,
          field,
          at,
          back,
          ahead,
          toLine,
          reach,
          tolerance,
          gap: Infinity,
          before: Infinity,
          after: Infinity,
        };
      });

      // What it holds while the walk runs, its points and their boxes in the grid, is paid for.
      if (!spend(JUDGED)) {
        stopped ||= where;
        break;
      }

      if (points.length > 0) out.push({ entity: index, dimension: entity, points, textHeight });
    }

    return out;
  };

  /**
   * Walks what a space draws, and finds how far each query's point is from what it may measure.
   * False when the walk was cut short.
   */
  /** The xref the last space walked shows with no drawing given, which left it unjudged. */
  let blindedBy: string | undefined;

  const settle = (
    entities: readonly Entity[],
    queries: readonly Query[],
    where: string,
  ): boolean => {
    if (queries.length === 0) return true;

    const boxes = queries.map((q): Box => {
      // An opening's sides may be half the widest opening away across the extension line.
      const ex = q.b[0] - q.a[0];
      const ey = q.b[1] - q.a[1];
      const length = Math.hypot(ex, ey);
      const half = length > 0 ? (OPENING * q.tolerance) / TOLERANCE / 2 / length : 0;
      const left: Point = [q.at[0] - ey * half, q.at[1] + ex * half];
      const right: Point = [q.at[0] + ey * half, q.at[1] - ex * half];

      return boxAround([q.a, q.b, q.c, left, right], q.tolerance);
    });

    const near = grid(boxes, spend);
    // What lies outside every query's box is passed over before it is cut into pieces.
    const extent: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];

    for (const b of boxes) {
      extent[0] = Math.min(extent[0], b[0]);
      extent[1] = Math.min(extent[1], b[1]);
      extent[2] = Math.max(extent[2], b[2]);
      extent[3] = Math.max(extent[3], b[3]);
    }

    let open = new Set(queries.flatMap((q) => (q.owner.gap > 0 ? [q.owner] : []))).size;
    let fine = Infinity;

    for (const q of queries) fine = Math.min(fine, q.tolerance);

    /** The keys of the layer what is cut into pieces draws on, and of the insert that holds it. */
    const drawnOn: DrawnOn = { layer: "", insert: "", chain: undefined };

    /** Whether a viewport freezes the layer of what is drawn, or of an insert it is drawn through. */
    const hidesIt = (hides: ReadonlySet<string>): boolean =>
      hides.has(drawnOn.layer) ||
      hides.has(drawnOn.insert) ||
      (drawnOn.chain?.some(
        ({ insert }) => isString(insert.layer) && hides.has(key(insert.layer)),
      ) ??
        false);

    const throughViewports = queries.some((q) => q.hides !== undefined);

    const touch = (box: Box, gapOf: (q: Query) => number): void => {
      near(box, (i) => {
        const q = queries[i]!;

        if (q.owner.gap === 0) return;

        if (q.hides && hidesIt(q.hides)) return;
        const gap = gapOf(q) * q.scale;

        if (gap < q.owner.gap) {
          q.owner.gap = gap;

          if (gap === 0) open--;
        }
      });
    };

    const pieces = piecesOf(touch, spend, extent, fine);
    const list = paid(entities);

    for (let index = 0; index < list.length; index++) {
      if (open <= 0) return true;

      if (capped) break;
      const entity = list[index]!;

      if (!isObjectOrArray(entity)) continue;

      const layer = isString(entity.layer) ? key(entity.layer) : "";

      if (entity.kind !== "insert") {
        drawnOn.layer = layer;
        drawnOn.insert = "";
        drawnOn.chain = undefined;

        if (!hidden({ name: entity.layer })) pieces(entity, undefined);
        continue;
      }

      if (frozen({ name: entity.layer })) continue;
      const named: unknown = entity.block;

      // An xref drawn from no drawing given hides what it would show, here or in a block.
      const missingXref = isString(named) ? blind(key(named), named) : undefined;

      if (missingXref !== undefined) {
        for (const q of queries) q.owner.gap = 0;
        blindedBy = missingXref;

        return true;
      }

      drawnOn.insert = layer;

      const at = pointOf(entity.at);

      if (at) pieces.point(at);
      eachDrawn(
        entity,
        blocks,
        frozen,
        (drawn, placement) => {
          drawnOn.layer = placement.layer.of === undefined ? key(placement.layer.name) : "";
          drawnOn.chain = placement.inserts;

          if (!hidden(placement.layer)) pieces(drawn, placement.matrix);
        },
        xrefs,
        (cost) => spend(WALKED * cost),
        key,
        undefined,
        undefined,
        undefined,
        throughViewports,
      );
    }

    if (capped) {
      stopped ||= where;

      return false;
    }

    return true;
  };

  const queryOf = (owner: Measured): Query => {
    const { a, b } = stretch(owner);

    const c: Point = [owner.at[0] + owner.toLine[0], owner.at[1] + owner.toLine[1]];

    return { at: owner.at, a, b, c, tolerance: owner.tolerance, scale: 1, owner };
  };

  const model = Array.isArray(drawing.entities) ? judgedIn(drawing.entities, "model space") : [];
  const modelQueries: Query[] = model.flatMap((j) => j.points.map(queryOf));

  // A dimension on a layout measures what a viewport shows of model space where it is, too.
  const sheets = filled(drawing.layouts).flatMap((layout) => {
    if (!isObjectOrArray(layout) || !Array.isArray(layout.entities)) return [];

    const judged = judgedIn(
      layout.entities,
      `layout ${shown(isString(layout.name) ? layout.name : "")}`,
    );

    const paper: Query[] = [];
    // SAFETY: only the picture of a read sets `READ_PAPER`, the paper of a layout of the read's own.
    const readPaper = (layout as Layout & ReadPaperLayout)[READ_PAPER];

    const paperUnits =
      readPaper?.units ?? (isString(layout.paper) ? paperInfo(layout.paper)?.units : undefined);

    const views: { view: ViewportView; hides: ReadonlySet<string> }[] = [];

    if (paperUnits !== undefined && judged.length > 0) {
      for (const viewport of paid(layout.viewports)) {
        // Its list of frozen layers is read for each viewport that holds it, so it is paid for.
        const frozenList: unknown = isObjectOrArray(viewport) ? viewport.frozenLayers : undefined;

        if (!spend(1 + (Array.isArray(frozenList) ? frozenList.length : 0))) break;

        if (viewportProblem(viewport, paperUnits, drawing.units) === undefined) {
          const frozenHere = filled(viewport.frozenLayers).flatMap((name) =>
            isString(name) ? [key(name)] : [],
          );

          views.push({
            view: validViewportView(viewport, paperUnits, drawing.units),
            hides: new Set(frozenHere),
          });
        }
      }
    }

    let seesModel = false;

    for (const j of judged) {
      for (const owner of j.points) {
        const query = queryOf(owner);
        paper.push(query);

        for (const { view, hides } of views) {
          // A query held for each viewport is paid for as a dimension judged is.
          if (!spend(JUDGED)) break;
          const at = toModel(view, owner.at);

          // Only what the viewport shows is held against the point: its stretch is cut at the
          // viewport's edge.
          const shown = at && clipped(query, view);

          if (at && shown) {
            seesModel = true;
            modelQueries.push({
              at,
              a: toModel(view, shown.a, true)!,
              c: toModel(view, clipped({ a: owner.at, b: query.c }, view)?.b ?? owner.at, true)!,
              b: toModel(view, shown.b, true)!,
              tolerance: owner.tolerance / view.scale,
              scale: view.scale,
              owner,
              ...(hides.size > 0 && { hides }),
            });
          }
        }
      }
    }

    return [{ layout, judged, paper, seesModel }];
  });

  const modelDone =
    !capped &&
    settle(Array.isArray(drawing.entities) ? drawing.entities : [], modelQueries, "model space");

  const out: DimensionWarning[] = [];

  const warn = (judged: readonly Judged[], entities: readonly Entity[], layout?: string): void => {
    for (const j of judged) {
      const { dimension, points, textHeight } = j;

      // The middle of an opening measures it, and lends its partner no more than the gap.
      for (const p of points) if (opening(p, textHeight)) p.gap = 0;
      const missed = points.filter((p, i) => p.gap > allowed(points, i, textHeight));

      if (missed.length === 0) continue;

      const box = boxAround(
        points.map((p) => p.at),
        AROUND * textHeight,
      );

      const call = callOf(entities, j.entity);
      const where = layout === undefined ? "" : ` on layout ${shown(layout)}`;

      for (const p of missed) {
        const at: Point = [written(p.at[0]), written(p.at[1])];
        const message = `The ${kindName(dimension.kind)} #${j.entity}${where} measures blank paper: its ${p.field} point (${at[0]}, ${at[1]}) lands on nothing drawn within ${written(p.tolerance)} of it, nor stops short of anything along its extension line. Put it on what it measures, from the numbers that drew that`;

        // A warning is held as long as the drawing is, so it pays for its message.
        if (!spend(message.length)) return;
        out.push({
          rule: "dimension-off-geometry",
          severity: "warning",
          message,
          ...(layout !== undefined && { layout }),
          entity: j.entity,
          ...(isString(dimension.id) && { id: dimension.id }),
          layer: dimension.layer,
          point: p.field,
          at,
          bounds: {
            min: [written(box[0]), written(box[1])],
            max: [written(box[2]), written(box[3])],
          },
          ...(call !== undefined && { call }),
        });
      }
    }
  };

  /** Says that a space's dimensions were not judged, and why, once for the space. */
  const notJudged = (judged: readonly Judged[], where: string, layout?: string): void => {
    if (blindedBy === undefined || judged.length === 0) return;
    out.push({
      rule: "dimension-not-judged",
      severity: "warning",
      message: `The dimensions of ${where} were not judged: it shows the xref ${shown(blindedBy)}, which no drawing is given for, so what they measure cannot be seen. Give its drawing in the xrefs option to judge them`,
      ...(layout !== undefined && { layout }),
    });
    blindedBy = undefined;
  };

  /** The xref that left model space unjudged, which a sheet's viewports show it through. */
  const modelBlindedBy = blindedBy;

  if (modelDone) {
    notJudged(model, "model space");
    warn(model, drawing.entities);
  }

  blindedBy = undefined;

  for (const { layout, judged, paper, seesModel } of sheets) {
    if (capped) break;
    const name = isString(layout.name) ? layout.name : "";

    // A sheet's dimensions measure model space through its viewports, which was not judged.
    if (modelDone && seesModel && modelBlindedBy !== undefined) blindedBy = modelBlindedBy;

    if (settle(layout.entities, paper, `layout ${shown(name)}`) && modelDone) {
      notJudged(judged, `layout ${shown(name)}`, name);
      warn(judged, layout.entities, name);
    }

    blindedBy = undefined;
  }

  if (capped) {
    out.push({
      rule: "dimension-check-capped",
      severity: "warning",
      message: `The drawing draws more than inspectDimensions checks: it stopped short in ${stopped || "the viewports"}, so a dimension there or after it may measure blank paper with no warning`,
    });
  }

  return out;
}

/**
 * How far short of what it measures a point of a dimension may stop: `GAP` text heights, or as
 * far as the nearest of the dimension's other points does and `SLACK` more, and never past `REACH`.
 */
function allowed(points: readonly Measured[], index: number, textHeight: number): number {
  // A dimension of one point has no other to go by.
  if (points.length < 2) return GAP * textHeight;
  let other = Infinity;

  for (let i = 0; i < points.length; i++) if (i !== index) other = Math.min(other, points[i]!.gap);

  return Math.min(REACH, Math.max(GAP, other / textHeight + SLACK)) * textHeight;
}

/** Whether a point is the middle of an opening in a line across its extension line. */
function opening(p: Measured, textHeight: number): boolean {
  return Math.abs(p.before - p.after) <= p.tolerance && p.before + p.after <= OPENING * textHeight;
}

/** The fields of a dimension that hold the points it measures, with each point. */
function measuredPoints(d: Dimension): [string, Point][] {
  const fields: [string, Point | undefined][] =
    d.kind === "linear-dimension" ||
    d.kind === "aligned-dimension" ||
    d.kind === "angular-dimension"
      ? [
          ["from", d.from],
          ["to", d.to],
        ]
      : d.kind === "jogged-radius-dimension"
        ? [["point", d.point]]
        : isRadial(d)
          ? [
              ["center", d.center],
              ["point", d.point],
            ]
          : d.kind === "ordinate-dimension"
            ? [["feature", d.feature]]
            : arcEnds(d);

  return fields.flatMap(([field, value]) => {
    const p = pointOf(value);

    return p ? [[field, p]] : [];
  });
}

/** The stretch of a point's extension line from `a` to `b`. */
interface Stretch {
  readonly a: Point;
  readonly b: Point;
}

/** The stretch of a point's extension line a query holds. */
function stretch(owner: Measured): Stretch {
  const [x, y] = owner.at;

  return {
    a: [x + owner.back[0] * owner.reach, y + owner.back[1] * owner.reach],
    b: [x + owner.ahead[0] * owner.reach, y + owner.ahead[1] * owner.reach],
  };
}

/**
 * The ways a point's extension line runs from it, back and ahead, as directions of length 1 or 0:
 * for a linear, an aligned or an ordinate dimension, away from the dimension line, or both ways for
 * a point on that line, and for any other no way at all.
 */
function ray(
  d: Dimension,
  at: Point,
  tolerance: number,
  style: DimensionStyle,
): [Point, Point, Point] {
  const none: [Point, Point, Point] = [
    [0, 0],
    [0, 0],
    [0, 0],
  ];

  let v: Point;
  /** Where the dimension line is from the point, along `v`. */
  let side: number;

  if (d.kind === "linear-dimension") {
    const line = pointOf(d.line);

    if (!line) return none;
    const angle = ((isNumber(d.angle) ? d.angle : 0) * Math.PI) / 180;
    v = [-Math.sin(angle), Math.cos(angle)];
    side = (line[0] - at[0]) * v[0] + (line[1] - at[1]) * v[1];
  } else if (d.kind === "aligned-dimension") {
    const [from, to] = [pointOf(d.from), pointOf(d.to)];

    if (!from || !to || !isNumber(d.offset)) return none;
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);

    if (!(length > 0)) return none;
    v = [-(to[1] - from[1]) / length, (to[0] - from[0]) / length];
    side = d.offset;
  } else if (d.kind === "ordinate-dimension") {
    const free = (d.textMove ?? dimensionTextMove(style)) === "free";
    const end = pointOf(!free && d.textAt !== undefined ? d.textAt : d.leaderEnd);

    if (!end) return none;
    v = d.axis === "x" ? [0, 1] : [1, 0];
    side = (end[0] - at[0]) * v[0] + (end[1] - at[1]) * v[1];
  } else return none;

  if (!Number.isFinite(side)) return none;
  const away: Point = side > 0 ? [-v[0], -v[1]] : v;

  // On the dimension line, the extension line may run either way.
  if (Math.abs(side) <= tolerance) return [[-away[0], -away[1]], away, [0, 0]];

  return [[0, 0], away, [-away[0] * Math.abs(side), -away[1] * Math.abs(side)]];
}

/** The two ends of the arc an arc length dimension measures. */
function arcEnds(d: Extract<Dimension, { kind: "arc-length-dimension" }>): [string, Point][] {
  if (!pointOf(d.center) || !pointOf(d.at) || !isNumber(d.radius)) return [];

  if (!isNumber(d.startAngle) || !isNumber(d.endAngle)) return [];
  const { first, second } = arcLengthArc(d);

  return [
    ["startAngle", first],
    ["endAngle", second],
  ];
}

/** Whether a value is a point: two finite numbers. */
function isPoint(value: readonly number[] | undefined): value is Point {
  return (
    Array.isArray(value) &&
    isNumber(value[0]) &&
    isNumber(value[1]) &&
    Number.isFinite(value[0]) &&
    Number.isFinite(value[1])
  );
}

/** A point as given, when it is two finite numbers. */
function pointOf(value: readonly number[] | undefined): Point | undefined {
  return isPoint(value) ? value : undefined;
}

/** A stretch on a sheet cut to a viewport's rectangle, or undefined when none of it is inside. */
function clipped(q: Stretch, view: ViewportView): Stretch | undefined {
  const [cx, cy] = view.paperCenter;
  const [hw, hh] = [view.width / 2, view.height / 2];
  const dx = q.b[0] - q.a[0];
  const dy = q.b[1] - q.a[1];
  let [t0, t1] = [0, 1];

  for (const [p, d] of [
    [q.a[0] - (cx - hw), dx],
    [cx + hw - q.a[0], -dx],
    [q.a[1] - (cy - hh), dy],
    [cy + hh - q.a[1], -dy],
  ] as const) {
    if (d === 0) {
      if (p < 0) return undefined;
      continue;
    }

    const t = -p / d;

    if (d > 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
  }

  if (t0 > t1) return undefined;

  return {
    a: [q.a[0] + t0 * dx, q.a[1] + t0 * dy],
    b: [q.a[0] + t1 * dx, q.a[1] + t1 * dy],
  };
}

/**
 * The point of model space a viewport shows at a point of its paper, if it shows one there, or
 * wherever the point is with `anywhere`.
 */
function toModel(view: ViewportView, p: Point, anywhere = false): Point | undefined {
  const dx = p[0] - view.paperCenter[0];
  const dy = p[1] - view.paperCenter[1];

  if (!anywhere && (Math.abs(dx) > view.width / 2 || Math.abs(dy) > view.height / 2)) {
    return undefined;
  }

  const t = (-view.twist * Math.PI) / 180;
  const [cos, sin] = [Math.cos(t), Math.sin(t)];
  const x = dx / view.scale;
  const y = dy / view.scale;

  return [view.center[0] + x * cos - y * sin, view.center[1] + x * sin + y * cos];
}

function boxAround(points: readonly Point[], margin: number): Box {
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];

  for (const p of points) {
    minX = Math.min(minX, p[0]);
    minY = Math.min(minY, p[1]);
    maxX = Math.max(maxX, p[0]);
    maxY = Math.max(maxY, p[1]);
  }

  return [minX - margin, minY - margin, maxX + margin, maxY + margin];
}

function kindName(kind: Dimension["kind"]): string {
  return kind.replace("-", " ");
}

/**
 * What tells each query near a box how far its point is from a piece of what is drawn, in the
 * coordinates walked, or `Infinity` when the piece is nothing it may measure.
 */
type Touch = (box: Box, gapOf: (q: Query) => number) => void;

interface Pieces {
  (entity: Exclude<Entity, Insert>, matrix: Matrix | undefined): void;
  readonly point: (p: Point) => void;
}

/**
 * Cuts what an entity draws into pieces, where `matrix` puts it, and holds each against the
 * queries near it: a side, an arc, a point and an area that hides what is under it.
 */
function piecesOf(
  touch: Touch,
  spend: (cost: number) => boolean,
  extent: Box,
  fine: number,
): Pieces {
  /**
   * How many sides a curve of this radius is cut into through `sweep` radians, so that none
   * strays from it by more than half the finest tolerance, at most `MOST_SIDES`.
   */
  const sidesOf = (radius: number, sweep: number): number => {
    const step = 2 * Math.acos(Math.max(-1, 1 - fine / 2 / radius));

    return Math.min(MOST_SIDES, Math.max(4, Math.ceil(Math.abs(sweep) / (step || Math.PI))));
  };

  const outside = (x0: number, y0: number, x1: number, y1: number): boolean =>
    x1 < extent[0] || x0 > extent[2] || y1 < extent[1] || y0 > extent[3];

  /** How far along a query's stretch a point is, when it is within the tolerance across it. */
  const pointGap = (q: Query, p: Point): number =>
    toSide(p, q.a, q.b) <= q.tolerance ? Math.hypot(p[0] - q.at[0], p[1] - q.at[1]) : Infinity;

  /**
   * A side: the point on it, or a side along the extension line, or an end or the middle of a side
   * of its own, not a curve's, near the stretch. The middle of a line across an opening is the
   * opening's.
   */
  const side = (a: Point, b: Point, own = true): void => {
    if (!spend(1)) return;

    if (
      outside(
        Math.min(a[0], b[0]),
        Math.min(a[1], b[1]),
        Math.max(a[0], b[0]),
        Math.max(a[1], b[1]),
      )
    ) {
      return;
    }

    const box: Box = [
      Math.min(a[0], b[0]),
      Math.min(a[1], b[1]),
      Math.max(a[0], b[0]),
      Math.max(a[1], b[1]),
    ];

    const mid: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

    touch(box, (q) => {
      if (toSide(q.at, a, b) <= q.tolerance) return 0;
      let gap = own ? Math.min(pointGap(q, a), pointGap(q, b), pointGap(q, mid)) : Infinity;

      if (along(q, a, b) && sideToSide(q.a, q.b, a, b) <= q.tolerance) {
        gap = Math.min(gap, alongGap(q, a, b));
      }

      // A side along the extension line between the point and the dimension line: the point is
      // past the end of what it measures, on its line.
      if (own && along(q, a, b) && sideToSide(q.at, q.c, a, b) <= q.tolerance) {
        gap = Math.min(
          gap,
          Math.hypot(a[0] - q.at[0], a[1] - q.at[1]),
          Math.hypot(b[0] - q.at[0], b[1] - q.at[1]),
        );
      }

      if (own) across(q, a, b);

      return gap;
    });
  };

  /** A point of what is drawn: an end, a corner or a center. */
  const point = (p: Point): void => {
    if (!spend(1)) return;
    touch([p[0], p[1], p[0], p[1]], (q) => pointGap(q, p));
  };

  /** An arc of a circle, counterclockwise from `start` through `sweep` radians, which may be less than 0. */
  const arc = (center: Point, radius: number, start: number, sweep: number): void => {
    if (!spend(1)) return;

    const box: Box = [
      center[0] - radius,
      center[1] - radius,
      center[0] + radius,
      center[1] + radius,
    ];

    const whole = Math.abs(sweep) >= 2 * Math.PI - 1e-12;
    const from = sweep < 0 ? start + sweep : start;
    const span = Math.abs(sweep);

    const end = (t: number): Point => [
      center[0] + radius * Math.cos(t),
      center[1] + radius * Math.sin(t),
    ];

    const [p0, p1] = [end(from), end(from + span)];

    const toArc = (p: Point): number => {
      const dx = p[0] - center[0];
      const dy = p[1] - center[1];

      if (whole || inSweep(Math.atan2(dy, dx), from, span)) {
        return Math.abs(Math.hypot(dx, dy) - radius);
      }

      return Math.min(
        Math.hypot(p[0] - p0[0], p[1] - p0[1]),
        Math.hypot(p[0] - p1[0], p[1] - p1[1]),
      );
    };

    touch(box, (q) => {
      if (toArc(q.at) <= q.tolerance) return 0;
      let gap = whole ? Infinity : Math.min(pointGap(q, p0), pointGap(q, p1));
      // An extension line that grazes the arc, as one to a round's quadrant does.
      const [a, b] = [q.a, q.b];
      const ex = b[0] - a[0];
      const ey = b[1] - a[1];
      const length = ex * ex + ey * ey;

      if (length > 0) {
        const t = ((center[0] - a[0]) * ex + (center[1] - a[1]) * ey) / length;
        const foot: Point = [a[0] + t * ex, a[1] + t * ey];

        if (t >= 0 && t <= 1 && toArc(foot) <= q.tolerance) {
          gap = Math.min(gap, Math.hypot(foot[0] - q.at[0], foot[1] - q.at[1]));
        }
      }

      return gap;
    });
  };

  /** A curve's sides, placed, which have no ends or middles of their own but the curve's ends. */
  const run = (points: readonly Point[], closed: boolean, place: (p: Point) => Point): void => {
    const placed = points.map(place);

    for (let i = 0; i + 1 < placed.length; i++) side(placed[i]!, placed[i + 1]!, false);

    if (closed && placed.length > 2) side(placed.at(-1)!, placed[0]!, false);
    else if (placed.length > 0) {
      point(placed[0]!);
      point(placed.at(-1)!);
    }
  };

  /** A circle's arc in the block's coordinates, where the matrix puts it. */
  const placedArc = (
    center: Point,
    radius: number,
    start: number,
    sweep: number,
    matrix: Matrix | undefined,
  ): void => {
    if (!(radius > 0) || !Number.isFinite(radius)) return;
    point(matrix ? mapPoint(matrix, center) : center);

    // The sharp corner a round of less than a half turn replaces, where the tangents at its ends
    // meet. A matrix keeps it the meeting of the tangents, as it keeps them tangent.
    if (Math.abs(sweep) < Math.PI - 1e-9) {
      const mid = start + sweep / 2;
      const out = radius / Math.cos(sweep / 2);
      const sharp: Point = [center[0] + out * Math.cos(mid), center[1] + out * Math.sin(mid)];
      point(matrix ? mapPoint(matrix, sharp) : sharp);
    }

    if (!matrix) return arc(center, radius, start, sweep);
    const [a, b, c, d] = matrix;
    const det = a * d - b * c;
    const size = Math.sqrt(Math.abs(det));
    const alike = (x: number, y: number) => Math.abs(x - y) <= 1e-9 * size;

    // A matrix that turns, mirrors and scales alike keeps an arc an arc.
    if ((alike(a, d) && alike(b, -c)) || (alike(a, -d) && alike(b, c))) {
      const c0 = mapPoint(matrix, center);

      const s = mapPoint(matrix, [
        center[0] + radius * Math.cos(start),
        center[1] + radius * Math.sin(start),
      ]);

      return arc(
        c0,
        radius * size,
        Math.atan2(s[1] - c0[1], s[0] - c0[0]),
        det < 0 ? -sweep : sweep,
      );
    }

    // The largest radius the matrix stretches the circle to.
    const stretched = radius * Math.hypot(a, b, c, d);
    const steps = sidesOf(stretched, sweep);

    if (!spend(steps)) return;
    const points: Point[] = [];

    for (let k = 0; k <= steps; k++) {
      const t = start + (sweep * k) / steps;
      points.push([center[0] + radius * Math.cos(t), center[1] + radius * Math.sin(t)]);
    }

    run(points, Math.abs(sweep) >= 2 * Math.PI, (p) => mapPoint(matrix, p));
  };

  /** The sides of a polyline or a loop, each straight or an arc by its bulge. */
  const sides = (
    list: readonly Point[] | undefined,
    bulges: readonly number[] | undefined,
    closed: boolean,
    matrix: Matrix | undefined,
  ): void => {
    // A long list is read for each place it is drawn, so it is paid for by its length first.
    const raw = Array.isArray(list) ? list : [];

    // A long list is read for each place it is drawn, so it is paid for by its length first.
    if (raw.length >= 64 && !spend(raw.length)) return;
    const given = filled(raw);
    const points = given.filter(isPoint);

    // Only the bulges of its sides are read, up to the list's first empty slot.
    const bulge = Array.isArray(bulges) ? bulges : [];
    let holed = false;
    const place = (p: Point): Point => (matrix ? mapPoint(matrix, p) : p);
    const count = closed && points.length > 2 ? points.length : points.length - 1;

    for (let i = 0; i < count; i++) {
      const a = points[i]!;
      const b = points[(i + 1) % points.length]!;
      holed ||= !(i in bulge);
      const by: unknown = holed ? undefined : bulge[i];

      if (!isNumber(by) || by === 0 || !Number.isFinite(by)) {
        side(place(a), place(b));
        continue;
      }

      // The arc of a bulge: it turns through four times the bulge's arctangent.
      const sweep = 4 * Math.atan(by);
      const chord = Math.hypot(b[0] - a[0], b[1] - a[1]);

      if (!(chord > 0)) continue;
      const radius = chord / (2 * Math.abs(Math.sin(sweep / 2)));
      const mid: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      // From the chord's middle to the center, to the left of a to b for a counterclockwise arc.
      const toCenter = radius * Math.cos(sweep / 2) * Math.sign(by);
      const [nx, ny] = [-(b[1] - a[1]) / chord, (b[0] - a[0]) / chord];
      const center: Point = [mid[0] + nx * toCenter, mid[1] + ny * toCenter];
      const start = Math.atan2(a[1] - center[1], a[0] - center[0]);
      placedArc(center, radius, start, sweep, matrix);
    }
  };

  const pieces = (e: Exclude<Entity, Insert>, matrix: Matrix | undefined): void => {
    const place = (p: Point): Point => (matrix ? mapPoint(matrix, p) : p);

    switch (e.kind) {
      case "line": {
        const [a, b] = [pointOf(e.from), pointOf(e.to)];

        if (a && b) side(place(a), place(b));

        return;
      }

      case "polyline":
        return sides(e.points, e.bulges, e.closed === true, matrix);

      case "hatch":
        const loops = Array.isArray(e.loops) ? e.loops : [];

        if (!spend(loops.length)) return;

        for (const loop of drawnLoops(loops)) {
          if (!spend(1)) return;
          sides(loop.points, loop.bulges, true, matrix);
        }

        return;

      case "wipeout":
        return sides(e.points, undefined, true, matrix);

      case "circle": {
        const c = pointOf(e.center);

        if (c && isNumber(e.radius)) placedArc(c, e.radius, 0, 2 * Math.PI, matrix);

        return;
      }

      case "arc": {
        const c = pointOf(e.center);

        if (!c || !isNumber(e.radius) || !isNumber(e.startAngle) || !isNumber(e.endAngle)) return;
        const start = (e.startAngle * Math.PI) / 180;
        let sweep = ((((e.endAngle - e.startAngle) % 360) + 360) % 360) * (Math.PI / 180);

        if (sweep === 0) sweep = 2 * Math.PI;
        placedArc(c, e.radius, start, sweep, matrix);

        return;
      }

      case "ellipse": {
        const c = pointOf(e.center);
        const major = pointOf(e.majorAxis);

        if (!c || !major || !isNumber(e.ratio)) return;
        point(place(c));
        const from = isNumber(e.startParameter) ? (e.startParameter * Math.PI) / 180 : 0;

        const to = isNumber(e.endParameter) ? (e.endParameter * Math.PI) / 180 : from + 2 * Math.PI;

        const turn = (((to - from) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) || 2 * Math.PI;
        const grown = matrix ? Math.hypot(matrix[0], matrix[1], matrix[2], matrix[3]) : 1;
        const steps = sidesOf(Math.hypot(major[0], major[1]) * grown, turn);

        if (!spend(steps)) return;
        const points: Point[] = [];

        for (let k = 0; k <= steps; k++) {
          points.push(ellipsePoint(c, major, e.ratio, from + (turn * k) / steps));
        }

        run(points, turn >= 2 * Math.PI, place);

        return;
      }

      case "spline": {
        // Its points are paid for before it is fitted and cut.
        const given = "fitPoints" in e ? e.fitPoints : "controlPoints" in e ? e.controlPoints : [];

        if (!spend(SPLINE_STEPS * (Array.isArray(given) ? given.length : 0))) return;
        const points = splinePoints(e);

        if (points && spend(points.length)) run(points, false, place);

        return;
      }

      case "point": {
        const p = pointOf(e.at);

        if (p) point(place(p));

        return;
      }

      case "image":
      case "underlay": {
        const corners = frameOf(e);

        if (!corners) return;
        const placed = corners.map(place);
        run(placed, true, (p) => p);

        // What the picture shows may be what a dimension measures: a point over what it shows,
        // inside its clip, is settled. One that shows its frame alone, or all but its clip, settles
        // nothing so.
        if (Array.isArray(e.clip) && !spend(e.clip.length)) return;
        const shows = showing(e);

        if (!shows) return;
        const area = shows.area.map(place);
        const hole = shows.hole?.map(place);
        const cost = area.length + (hole?.length ?? 0);

        // Each point held against what it shows pays for the polygons it is held against.
        touch(boxAround(area, 0), (q) =>
          spend(cost) && inside(q.at, area) && !(hole && inside(q.at, hole)) ? 0 : Infinity,
        );

        return;
      }

      default:
        return;
    }
  };

  return Object.assign(pieces, { point });
}

/** The points a spline plots through, or undefined for one the rules refuse. */
function splinePoints(e: Extract<Entity, { kind: "spline" }>): Point[] | undefined {
  try {
    if ("fitPoints" in e && Array.isArray(e.fitPoints)) {
      const fit = filled(e.fitPoints).flatMap((p) => {
        const at = pointOf(p);

        return at ? [at] : [];
      });

      const start = pointOf(e.startTangent);
      const end = pointOf(e.endTangent);
      const fitted = fitSpline(fit, "chord", start, end, e.closed === true);

      return splinePolyline(3, fitted.knots, fitted.controlPoints, undefined, SPLINE_STEPS);
    }

    if ("controlPoints" in e && Array.isArray(e.controlPoints) && isNumber(e.degree)) {
      const weights = Array.isArray(e.weights) ? e.weights : undefined;

      return splinePolyline(e.degree, e.knots, e.controlPoints, weights, SPLINE_STEPS);
    }
  } catch {
    // A spline the rules refuse draws nothing.
  }

  return undefined;
}

/** The four corners of an image's or an underlay's frame, in its space's coordinates. */
function frameOf(e: Extract<Entity, { kind: "image" | "underlay" }>): Point[] | undefined {
  const at = pointOf(e.at);
  let width: unknown;
  let height: unknown;

  if (e.kind === "image") {
    width = e.width;
    height = e.height;
  } else {
    const size = pointOf(e.pageSize);
    const scale = isNumber(e.scale) ? e.scale : 1;

    if (!size) return undefined;
    width = size[0] * scale;
    height = size[1] * scale;
  }

  if (!at || !isNumber(width) || !isNumber(height)) return undefined;
  const r = ((isNumber(e.rotation) ? e.rotation : 0) * Math.PI) / 180;
  const [cos, sin] = [Math.cos(r), Math.sin(r)];

  const corner = (x: number, y: number): Point => [
    at[0] + x * cos - y * sin,
    at[1] + x * sin + y * cos,
  ];

  return [corner(0, 0), corner(width, 0), corner(width, height), corner(0, height)];
}

/**
 * What an image or an underlay shows, as a polygon in its space's coordinates: its frame, or its
 * clip. Undefined for one that shows nothing over which a point is settled: an underlay that is
 * off, or one that shows all but its clip.
 */
function showing(
  e: Extract<Entity, { kind: "image" | "underlay" }>,
): { area: Point[]; hole?: Point[] } | undefined {
  if (e.kind === "underlay" && e.on === false) return undefined;
  const frame = frameOf(e);
  const clip = filled(Array.isArray(e.clip) ? e.clip : []).filter(isPoint);

  if (!frame || clip.length === 0) return frame && { area: frame };
  const outline = clipOutline(frame, clip);

  if (!outline) return undefined;

  // An inverted clip shows the frame but what the clip holds.
  return e.invertClip === true ? { area: frame, hole: outline } : { area: outline };
}

/** A clip as a polygon: its points, or the rectangle along the frame's sides two corners give. */
function clipOutline(frame: readonly Point[], clip: readonly Point[]): Point[] | undefined {
  if (clip.length > 2) return [...clip];

  if (clip.length < 2) return undefined;
  // Two opposite corners of a rectangle along the frame's sides.
  const [o, ux, uy] = [frame[0]!, unit(frame[0]!, frame[1]!), unit(frame[0]!, frame[3]!)];

  const local = (p: Point): Point => [
    (p[0] - o[0]) * ux[0] + (p[1] - o[1]) * ux[1],
    (p[0] - o[0]) * uy[0] + (p[1] - o[1]) * uy[1],
  ];

  const [p, q] = [local(clip[0]!), local(clip[1]!)];

  const corner = (x: number, y: number): Point => [
    o[0] + x * ux[0] + y * uy[0],
    o[1] + x * ux[1] + y * uy[1],
  ];

  return [corner(p[0], p[1]), corner(q[0], p[1]), corner(q[0], q[1]), corner(p[0], q[1])];
}

/** The direction from one point to another, of length 1, or nothing for one point. */
function unit(a: Point, b: Point): Point {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);

  return length > 0 ? [(b[0] - a[0]) / length, (b[1] - a[1]) / length] : [0, 0];
}

/** Whether a point is inside a polygon, which may be concave. */
function inside(p: Point, polygon: readonly Point[]): boolean {
  let odd = false;

  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i]!;
    const b = polygon[(i + 1) % polygon.length]!;

    if (a[1] > p[1] !== b[1] > p[1]) {
      if (p[0] < a[0] + ((p[1] - a[1]) * (b[0] - a[0])) / (b[1] - a[1])) odd = !odd;
    }
  }

  return odd;
}

/** Whether a side runs along a query's extension line. */
function along(q: Query, a: Point, b: Point): boolean {
  // A stretch a viewport's edge cut to nothing still runs the way of the dimension line's side.
  const away = q.a[0] !== q.b[0] || q.a[1] !== q.b[1];
  const ex = away ? q.b[0] - q.a[0] : q.c[0] - q.at[0];
  const ey = away ? q.b[1] - q.a[1] : q.c[1] - q.at[1];
  const sx = b[0] - a[0];
  const sy = b[1] - a[1];
  const lengths = Math.hypot(ex, ey) * Math.hypot(sx, sy);

  return lengths > 0 && Math.abs(ex * sy - ey * sx) <= ALONG * lengths;
}

/**
 * Notes a side on the line through a query's point across its extension line, before or after the
 * point, as `Measured.before` and `after` hold them.
 */
function across(q: Query, a: Point, b: Point): void {
  const ex = q.b[0] - q.a[0];
  const ey = q.b[1] - q.a[1];
  const length = Math.hypot(ex, ey);

  if (!(length > 0)) return;
  // The way across, a quarter turn from the extension line.
  const [ux, uy] = [-ey / length, ex / length];

  const off = (p: Point): number =>
    (p[0] - q.at[0]) * (ex / length) + (p[1] - q.at[1]) * (ey / length);

  if (Math.abs(off(a)) > q.tolerance || Math.abs(off(b)) > q.tolerance) return;
  const s0 = (a[0] - q.at[0]) * ux + (a[1] - q.at[1]) * uy;
  const s1 = (b[0] - q.at[0]) * ux + (b[1] - q.at[1]) * uy;

  if (s0 > 0 && s1 > 0) q.owner.after = Math.min(q.owner.after, Math.min(s0, s1) * q.scale);
  else if (s0 < 0 && s1 < 0) {
    q.owner.before = Math.min(q.owner.before, -Math.max(s0, s1) * q.scale);
  }
}

/** How far along a query's extension line a side that runs along it starts. */
function alongGap(q: Query, a: Point, b: Point): number {
  const ex = q.b[0] - q.a[0];
  const ey = q.b[1] - q.a[1];
  const length = Math.hypot(ex, ey);
  const at = (p: Point): number => ((p[0] - q.at[0]) * ex + (p[1] - q.at[1]) * ey) / length;
  const [t0, t1] = [at(a), at(b)].sort((x, y) => x - y);

  return t0! <= 0 && t1! >= 0 ? 0 : Math.min(Math.abs(t0!), Math.abs(t1!));
}

/** The distance between the sides from `a` to `b` and from `c` to `d`. */
function sideToSide(a: Point, b: Point, c: Point, d: Point): number {
  const cross = (p: Point, q: Point, r: Point): number =>
    (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);

  if (cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0) return 0;

  return Math.min(toSide(a, c, d), toSide(b, c, d), toSide(c, a, b), toSide(d, a, b));
}

/** The distance from a point to the side from `a` to `b`. */
function toSide(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const length = dx * dx + dy * dy;

  const t =
    length > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / length)) : 0;

  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

/** Whether an angle is within the sweep from `from` through `span` radians counterclockwise. */
function inSweep(angle: number, from: number, span: number): boolean {
  const turned = (((angle - from) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);

  return turned <= span;
}

/** What `inspectReadDimensions` takes beside the read. */
export interface ReadDimensionsOptions {
  /**
   * The handles of the dimensions to judge, such as those an edit adds or moves. Missing, every
   * dimension of model space and of each layout is judged.
   */
  readonly handles?: ReadonlySet<string>;
  /** The read each xref stands for, by the xref's name, as `pictureDrawing` takes them. */
  readonly xrefs?: XrefReads;
  /** Counts the layers whose `plot` is false too. */
  readonly drawNoPlot?: boolean;
  /** The size of each page the underlays show, as `pictureDrawing` takes them. */
  readonly pageSizes?: UnderlayPageSizes;
}

/** A warning about a dimension of a read file, which names it by its handle. */
export interface ReadDimensionWarning extends DimensionWarning {
  readonly handle?: string;
}

/**
 * `inspectDimensions` for a file a reader read with `geometry`: each dimension of the read is held
 * against what the file draws, as its picture draws it, and no dimension counts as what another
 * measures. A dimension's text height is that of the text its picture's block holds, which is
 * what it plots at however its style is scaled, annotative included; failing that, its style's.
 * Only the dimensions `handles` names are judged.
 */
export function inspectReadDimensions(
  read: DrawingRead,
  options: ReadDimensionsOptions = {},
): ReadDimensionWarning[] {
  const picture = pictureDrawing(read, {
    ...(options.xrefs !== undefined && { xrefs: options.xrefs }),
    ...(options.pageSizes !== undefined && { pageSizes: options.pageSizes }),
  });

  // An underlay of a page whose size is not given, or what came past the read's limit, may be
  // under any point: the read judges nothing.
  /** How many dimensions a space's list holds that the call would judge. */
  const toJudge = (list: readonly ReadEntity[] | undefined): number =>
    (list ?? []).filter(
      (e) => isReadDimension(e) && (!options.handles || options.handles.has(e.handle ?? "")),
    ).length;

  const notJudged: ReadDimensionWarning[] = [];

  /** Says that a space's dimensions were not judged, and why, when it holds any to judge. */
  const say = (count: number, where: string, why: string, layout?: string): void => {
    if (count === 0) return;
    notJudged.push({
      rule: "dimension-not-judged",
      severity: "warning",
      message: `The ${count === 1 ? "dimension" : `${count} dimensions`} of ${where} ${count === 1 ? "was" : "were"} not judged: ${why}`,
      ...(layout !== undefined && { layout }),
    });
  };

  const unplaced = Object.keys(picture.notes.notDrawn).find((kind) => UNPLACED.test(kind));

  if (unplaced !== undefined) {
    const why =
      unplaced === "past the limit"
        ? "the read stopped at its limit, so what they measure may be among what it left out"
        : `the file's picture leaves out ${unplaced}, which may be under any of them`;

    say(toJudge(read.model.entities), "model space", why);
    read.layouts.forEach((l) => say(toJudge(l.entities), `layout ${shown(l.name)}`, why, l.name));

    return notJudged;
  }

  const blinded = blindSpaces(read, options.xrefs);

  // Rays reach past every point a dimension of the read holds, at any scale.
  let span = RAY_LENGTH;

  for (const list of [read.model.entities, ...read.layouts.map((l) => l.entities)]) {
    for (const e of list ?? []) {
      for (const p of isReadDimension(e) ? readMeasured(e) : []) {
        span = Math.max(span, 4 * Math.hypot(p[0], p[1]));
      }
    }
  }

  // And past what each viewport shows of model space, where a sheet's dimensions measure.
  for (const layout of read.layouts) {
    for (const v of layout.viewports) {
      const reach = Math.hypot(v.viewCenter[0], v.viewCenter[1]) + Math.abs(v.viewHeight) * 4;

      if (Number.isFinite(reach)) span = Math.max(span, 4 * reach);
    }
  }

  // A ray in a block is drawn in the block's units, which an insert may shrink: it reaches as far
  // again as the smallest scale an insert of the file takes, twice over for a block in a block.
  let least = 1;

  for (const list of [
    read.model.entities,
    ...read.layouts.map((l) => l.entities),
    ...read.blocks.map((b) => b.entities),
  ]) {
    for (const e of list ?? []) {
      if (e.kind !== "insert") continue;

      for (const v of e.scale) if (Math.abs(v) > 0) least = Math.min(least, Math.abs(v));
    }
  }

  const blockSpan = span * Math.min(1e6, 1 / (least * least));

  if (blinded.model !== undefined) {
    say(toJudge(read.model.entities), "model space", blinded.model);
  }

  /** Whether every point a sheet's dimension measures is outside each of its viewports. */
  const onPaper = (e: ReadEntity, viewports: readonly ReadViewport[]): boolean =>
    readMeasured(e).every((p) =>
      viewports.every(
        (v) =>
          Math.abs(p[0] - v.center[0]) > v.width / 2 || Math.abs(p[1] - v.center[1]) > v.height / 2,
      ),
    );

  read.layouts.forEach((l, i) => {
    const own = blinded.layouts.get(i);
    const name = `layout ${shown(l.name)}`;

    if (own !== undefined) say(toJudge(l.entities), name, own, l.name);
    else if (blinded.model !== undefined) {
      // A sheet's dimension that measures only the paper is judged still.
      const through = (l.entities ?? []).filter(
        (e) =>
          isReadDimension(e) &&
          (!options.handles || options.handles.has(e.handle ?? "")) &&
          !onPaper(e, l.viewports),
      ).length;

      say(
        through,
        name,
        "it measures through its viewports model space, which was not judged",
        l.name,
      );
    }
  });

  let outside = 0;
  const blocks = new Map(read.blocks.map((b) => [b.name, b]));
  const styles = new Map(read.dimensionStyles.map((s) => [s.name.toUpperCase(), s]));
  const made: DimensionStyle[] = [];
  const styleOf = new Map<number, string>();

  /** The name of a style of this text height, made once. */
  const styleAt = (height: number): string => {
    const known = styleOf.get(height);

    if (known !== undefined) return known;
    const name = `read dimension ${made.length}`;
    made.push({
      name,
      textHeight: height,
      arrowSize: height,
      extensionOffset: 0,
      extensionBeyond: height,
      textGap: height / 2,
      precision: 4,
    });
    styleOf.set(height, name);

    return name;
  };

  /**
   * Whether every point a dimension of model space measures is in an area of model space the read
   * kept, `KEPT` text heights or more from its edge. A read of layouts alone keeps of model space
   * only what their viewports meet, so none is.
   */
  const inKept = (
    e: Extract<ReadEntity, { kind: Parameters<typeof isReadDimension>[0]["kind"] }>,
    height: number,
  ): boolean => {
    const only = read.only;

    if (only === undefined) return true;
    // What the point may stop short of reaches as far as `REACH`, so all of that must be read.
    const margin = REACH * height;

    return readMeasured(e).every((p) =>
      (only.areas ?? []).some(
        ([a, b]) =>
          p[0] >= Math.min(a[0], b[0]) + margin &&
          p[0] <= Math.max(a[0], b[0]) - margin &&
          p[1] >= Math.min(a[1], b[1]) + margin &&
          p[1] <= Math.max(a[1], b[1]) - margin,
      ),
    );
  };

  const textHeights = new Map<ReadBlock, number>();

  /** The height a read dimension's text plots at. */
  const heightOf = (
    e: ReadEntity & { readonly block?: string; readonly style: string },
  ): number => {
    const block = e.block === undefined ? undefined : blocks.get(e.block);
    // A picture's text is among its first items; each block is read once, however many share it.
    let found = block === undefined ? undefined : textHeights.get(block);

    if (block !== undefined && found === undefined) {
      found = 0;

      for (const inside of block.entities.slice(0, PICTURE_ITEMS)) {
        if ((inside.kind === "text" || inside.kind === "mtext") && inside.height > 0) {
          found = inside.height;
          break;
        }
      }

      textHeights.set(block, found);
    }

    if (found !== undefined && found > 0) return found;

    const style = styles.get(e.style.toUpperCase());
    const scale = style?.scale !== undefined && style.scale > 0 ? style.scale : 1;

    return (style?.textHeight ?? 0) * scale;
  };

  const handles: (string | undefined)[][] = [];

  const space = (
    list: readonly ReadEntity[] | undefined,
    drawn: readonly Entity[],
    sources: readonly { readonly index: number }[] | undefined,
    model = false,
    judgeIf: (e: ReadEntity) => boolean = () => true,
  ): Entity[] => {
    const judged: Entity[] = [];
    const named: (string | undefined)[] = [];

    for (const e of list ?? []) {
      if (
        !isReadDimension(e) ||
        (options.handles && !options.handles.has(e.handle ?? "")) ||
        !judgeIf(e)
      ) {
        continue;
      }

      const dimension = asDimension(e, (height) => styleAt(height), heightOf);

      // A read of part of the file holds what it measures only well inside the part it kept.
      if (!dimension) continue;

      if (model && !inKept(e, heightOf(e))) {
        outside++;
        continue;
      }

      judged.push(dimension);
      named.push(e.handle);
    }

    // No dimension's picture is what another measures, whether or not it has a handle.
    const kept = drawn.filter((_, i) => {
      const from = sources?.[i];
      const source = from === undefined ? undefined : list?.[from.index];

      return source === undefined || !isReadDimension(source);
    });

    handles.push([...kept.map(() => undefined), ...named]);

    return [...kept, ...judged];
  };

  const d = picture.drawing;

  const entities = withRays(
    blinded.model
      ? d.entities
      : space(read.model.entities, d.entities, picture.sources.model, true),
    read.model.entities,
    span,
  );

  // A space not judged holds no dimension to judge, and lists none.
  if (blinded.model) handles.push(entities.map(() => undefined));

  const layouts = (d.layouts ?? []).map((l, i) => {
    // A sheet not judged for what it holds judges none; one whose model space is not judged
    // judges what measures its paper alone.
    const blind = blinded.layouts.has(i);

    const kept = blind
      ? l.entities.filter((_, k) => {
          const from = picture.sources.layouts[i]?.[k];
          const source = from === undefined ? undefined : read.layouts[i]?.entities?.[from.index];

          return source === undefined || !isReadDimension(source);
        })
      : space(
          read.layouts[i]?.entities,
          l.entities,
          picture.sources.layouts[i],
          false,
          blinded.model === undefined ? undefined : (e) => onPaper(e, read.layouts[i]!.viewports),
        );

    if (blind) handles.push(kept.map(() => undefined));

    return { ...l, entities: withRays(kept, read.layouts[i]?.entities, span) };
  });

  // The picture's blocks start with the read's, in its order: each holds its rays too.
  const blocksWithRays = d.blocks?.map((b, i) =>
    i < read.blocks.length
      ? { ...b, entities: withRays(b.entities, read.blocks[i]!.entities, blockSpan) }
      : b,
  );

  const drawing: Drawing = {
    ...d,
    ...(blocksWithRays !== undefined && { blocks: blocksWithRays }),
    dimensionStyles: [...(d.dimensionStyles ?? []), ...made],
    entities,
    layouts,
  };

  const layoutIndex = new Map(layouts.map((l, i) => [l.name, i + 1]));

  say(
    outside,
    "model space",
    `what their points may stop short of, up to ${REACH} text heights, is not all in the part of the file read`,
  );

  const judged = inspectDimensions(drawing, {
    xrefs: withoutDimensions(picture.xrefs, options.xrefs, picture.handles, span, blockSpan),
    ...(options.drawNoPlot !== undefined && { drawNoPlot: options.drawNoPlot }),
  }).map((w) => {
    const handle =
      w.entity === undefined
        ? undefined
        : handles[w.layout === undefined ? 0 : (layoutIndex.get(w.layout) ?? -1)]?.[w.entity];

    if (handle === undefined) return w;
    const { entity: _entity, call: _call, ...rest } = w;

    return {
      ...rest,
      handle,
      message: w.message.replace(`#${w.entity}`, `with handle ${handle}`),
    };
  });

  return [...notJudged, ...judged];
}

/** What a picture leaves out that may be under any point: it holds no place to tell. */
const UNPLACED =
  /^an underlay whose page's size is not given|past the limit|INSERT with more than \d+ columns and rows/;

/**
 * The kinds the read keeps no place for that a dimension may measure in the plane drawn: a wall
 * of lines, a construction line, an array of inserts, and the objects of the architecture and
 * other programs, which the file holds as proxies. A 3D face, an OLE frame or a hatch's curved
 * edge is not among them.
 */
const MEASURED_UNREAD = /^(MLINE|RAY|XLINE|INSERT with columns and rows|AEC|ACAD_PROXY)|PROXY/i;

/** The spaces of a read whose dimensions are not judged: model space, and layouts by index. */
interface BlindSpaces {
  /** Why model space is not judged, when it is not. */
  readonly model?: string;
  /** Why each layout not judged is not, by its index. */
  readonly layouts: ReadonlyMap<number, string>;
}

/**
 * The spaces of a read whose dimensions are not judged, because they hold, at their top or in a
 * block they place however deep, a kind a dimension may measure that the read keeps no place for;
 * an xref counts as such a block when its model space holds one.
 */
function blindSpaces(
  read: DrawingRead,
  xrefs: XrefReads | undefined,
  known: WeakMap<DrawingRead, string | null> = new WeakMap(),
): BlindSpaces {
  /** Why each blind block or xref is blind, by its key. */
  const blind = new Map<string, string>();
  const placedBy = new Map<string, string[]>();
  const found: string[] = [];

  const note = (key: string, why: string): void => {
    if (blind.has(key)) return;
    blind.set(key, why);
    found.push(key);
  };

  for (const block of read.blocks) {
    const kinds = unreadKinds(block.other);

    if (kinds !== undefined)
      note(layerKey(block.name), `the block ${shown(block.name)} holds ${kinds}`);

    for (const e of block.entities) {
      if (e.kind !== "insert") continue;
      const key = layerKey(e.block);
      const by = placedBy.get(key) ?? [];
      by.push(layerKey(block.name));
      placedBy.set(key, by);
    }
  }

  // An xref is blind when its own model space is, through its blocks and its attachments; each
  // read is judged once, and one being judged counts as not blind, which ends a cycle.
  for (const [name, given] of Object.entries(xrefs ?? {})) {
    const xref = "read" in given ? given.read : given;
    let why = known.get(xref);

    if (why === undefined) {
      known.set(xref, null);
      why = blindSpaces(xref, "read" in given ? given.xrefs : undefined, known).model ?? null;
      known.set(xref, why);
    }

    if (why !== null) note(layerKey(name), `the xref ${shown(name)}: ${why}`);
  }

  // A block that places a blind one is blind too, for the same reason.
  while (found.length > 0) {
    const key = found.pop()!;

    for (const by of placedBy.get(key) ?? []) note(by, blind.get(key)!);
  }

  const whyIn = (
    other: Readonly<Record<string, number>> | undefined,
    list: readonly ReadEntity[] | undefined,
  ): string | undefined => {
    const kinds = unreadKinds(other);

    if (kinds !== undefined) return `it holds ${kinds}`;

    for (const e of list ?? []) {
      const why = e.kind === "insert" ? blind.get(layerKey(e.block)) : undefined;

      if (why !== undefined) return `it places ${why}`;
    }

    return undefined;
  };

  const layouts = new Map<number, string>();
  read.layouts.forEach((l, i) => {
    const why = whyIn(l.other, l.entities);

    if (why !== undefined) layouts.set(i, why);
  });

  const model = whyIn(read.model.other, read.model.entities);

  return { ...(model !== undefined && { model }), layouts };
}

/** The kinds a dimension may measure in a count of what a read does not read, in words. */
function unreadKinds(other: Readonly<Record<string, number>> | undefined): string | undefined {
  const kinds = Object.entries(other ?? {}).filter(
    ([kind, count]) => count > 0 && !/ in 3D$/.test(kind) && MEASURED_UNREAD.test(kind),
  );

  if (kinds.length === 0) return undefined;

  return `${kinds.map(([kind, count]) => `${count} ${kind}`).join(", ")}, which tsdraft reads no place for and a dimension may measure`;
}

/** The points a read dimension measures. */
function readMeasured(e: ReadEntity): Point[] {
  switch (e.kind) {
    case "dimension":
      return [e.from, e.to];
    case "radial-dimension":
      return [e.center, e.point];
    case "angular-dimension":
      return [e.vertex, e.from, e.to, ...(e.first ?? []), ...(e.second ?? [])].filter(
        (p) => p !== undefined,
      );
    case "ordinate-dimension":
      return [e.feature];
    case "arc-length-dimension": {
      const end = (degrees: number): Point => [
        e.center[0] + e.radius * Math.cos((degrees * Math.PI) / 180),
        e.center[1] + e.radius * Math.sin((degrees * Math.PI) / 180),
      ];

      return [end(e.startAngle), end(e.endAngle)];
    }

    default:
      return [];
  }
}

/** Where the lines through two pairs of points meet, or nothing for lines that do not. */
function meeting(
  first: readonly [Point, Point],
  second: readonly [Point, Point],
): Point | undefined {
  const [a, b] = first;
  const [c, d] = second;
  const cross = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]);

  if (Math.abs(cross) < 1e-12) return undefined;
  const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / cross;

  return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
}

/**
 * The least a ray or a construction line is drawn for the check, each way it runs, past twice
 * how far its point is from the origin; a read's rays reach past every point its dimensions hold.
 */
const RAY_LENGTH = 1e8;

/**
 * A space's or a block's entities with a line for each ray and construction line the read holds
 * there, which the picture leaves out: what a dimension measures may be one. They come last, so
 * no entity's index changes.
 */
function withRays(
  entities: readonly Entity[],
  read: readonly ReadEntity[] | undefined,
  span = RAY_LENGTH,
): Entity[] {
  const rays = (read ?? []).flatMap((e): Entity[] => {
    if (e.kind !== "ray") return [];
    const [x, y] = e.at;
    const [dx, dy] = e.direction;
    // Far enough past every point a dimension measures, wherever the ray starts.
    const length = span + 2 * Math.hypot(x, y);
    const back = e.both ? length : 0;

    return [
      {
        kind: "line",
        layer: e.layer,
        from: [x - dx * back, y - dy * back],
        to: [x + dx * length, y + dy * length],
      },
    ];
  });

  return rays.length === 0 ? [...entities] : [...entities, ...rays];
}

/** The most items of a dimension's picture read for its text. */
const PICTURE_ITEMS = 64;

function isReadDimension(e: ReadEntity): e is Extract<
  ReadEntity,
  {
    kind:
      | "dimension"
      | "radial-dimension"
      | "angular-dimension"
      | "ordinate-dimension"
      | "arc-length-dimension";
  }
> {
  return (
    e.kind === "dimension" ||
    e.kind === "radial-dimension" ||
    e.kind === "angular-dimension" ||
    e.kind === "ordinate-dimension" ||
    e.kind === "arc-length-dimension"
  );
}

/**
 * The drawings of a picture's xrefs with no dimension's picture among what they draw, so that no
 * xref's dimension is what a point measures: an entity of an xref's model space whose handle is
 * one of that xref's read dimensions is left out, through every xref it attaches.
 */
function withoutDimensions(
  drawings: XrefDrawings,
  reads: XrefReads | undefined,
  handles: WeakMap<object, string>,
  span: number,
  blockSpan: number,
  done: WeakMap<object, XrefDrawings> = new WeakMap(),
): XrefDrawings {
  // Drawings many attachments share are filtered once.
  const known = done.get(drawings);

  if (known) return known;
  const out: Record<string, Drawing | XrefDrawing> = {};
  done.set(drawings, out);

  for (const [name, given] of Object.entries(drawings)) {
    const readGiven = reads?.[name];

    const read =
      readGiven === undefined ? undefined : "read" in readGiven ? readGiven.read : readGiven;

    const inner = readGiven !== undefined && "read" in readGiven ? readGiven.xrefs : undefined;

    const dimensionHandles = new Set(
      (read?.model.entities ?? []).flatMap((e) =>
        isReadDimension(e) && e.handle !== undefined ? [e.handle] : [],
      ),
    );

    const drawing = "drawing" in given ? given.drawing : given;

    // An xref's rays are what a dimension may measure too, as the host's are.
    const kept: Drawing = {
      ...drawing,
      entities: withRays(
        drawing.entities.filter((e) => {
          const handle = handles.get(e);

          return handle === undefined || !dimensionHandles.has(handle);
        }),
        read?.model.entities,
        span,
      ),
      ...(drawing.blocks !== undefined &&
        read !== undefined && {
          blocks: drawing.blocks.map((b, i) =>
            i < read.blocks.length
              ? { ...b, entities: withRays(b.entities, read.blocks[i]!.entities, blockSpan) }
              : b,
          ),
        }),
    };

    out[name] =
      "drawing" in given && given.xrefs !== undefined
        ? {
            ...given,
            drawing: kept,
            xrefs: withoutDimensions(given.xrefs, inner, handles, span, blockSpan, done),
          }
        : "drawing" in given
          ? { ...given, drawing: kept }
          : kept;
  }

  return out;
}

/**
 * A read entity as the dimension it is, in a style of its text's height, or null for a dimension
 * that cannot be judged, or undefined for what is no dimension.
 */
function asDimension(
  e: ReadEntity,
  style: (height: number) => string,
  heightOf: (e: ReadEntity & { readonly block?: string; readonly style: string }) => number,
): Entity | null | undefined {
  if (
    e.kind !== "dimension" &&
    e.kind !== "radial-dimension" &&
    e.kind !== "angular-dimension" &&
    e.kind !== "ordinate-dimension" &&
    e.kind !== "arc-length-dimension"
  ) {
    return undefined;
  }

  const height = heightOf(e);

  if (!(height > 0) || !Number.isFinite(height)) return null;
  const base = { layer: e.layer, style: style(height) };

  switch (e.kind) {
    case "dimension": {
      if (e.type === "linear") {
        return {
          ...base,
          kind: "linear-dimension",
          from: e.from,
          to: e.to,
          line: e.line,
          ...(e.angle !== undefined && { angle: e.angle }),
        };
      }

      // The side the dimension line stands on, from the point it passes through.
      const length = Math.hypot(e.to[0] - e.from[0], e.to[1] - e.from[1]);

      if (!(length > 0)) return null;

      const offset =
        ((e.to[0] - e.from[0]) * (e.line[1] - e.from[1]) -
          (e.to[1] - e.from[1]) * (e.line[0] - e.from[0])) /
        length;

      return { ...base, kind: "aligned-dimension", from: e.from, to: e.to, offset };
    }

    case "radial-dimension": {
      if (e.type === "radius") {
        return { ...base, kind: "radius-dimension", center: e.center, point: e.point };
      }

      if (e.type === "diameter") {
        return { ...base, kind: "diameter-dimension", center: e.center, point: e.point };
      }

      if (e.start === undefined || e.jog === undefined) return null;

      return {
        ...base,
        kind: "jogged-radius-dimension",
        center: e.center,
        point: e.point,
        start: e.start,
        jog: e.jog,
      };
    }

    case "angular-dimension": {
      // By two lines: the angle at where they meet, measured from a point of each.
      if (e.vertex === undefined && e.first !== undefined && e.second !== undefined) {
        const vertex = meeting(e.first, e.second);

        if (!vertex) return null;

        // The point of each line farther from where they meet, which no other line shares.
        const far = ([a, b]: readonly [Point, Point]): Point =>
          Math.hypot(a[0] - vertex[0], a[1] - vertex[1]) >=
          Math.hypot(b[0] - vertex[0], b[1] - vertex[1])
            ? a
            : b;

        return {
          ...base,
          kind: "angular-dimension",
          vertex,
          from: far(e.first),
          to: far(e.second),
          at: e.at,
        };
      }

      if (e.vertex === undefined || e.from === undefined || e.to === undefined) return null;

      return {
        ...base,
        kind: "angular-dimension",
        vertex: e.vertex,
        from: e.from,
        to: e.to,
        at: e.at,
      };
    }

    case "ordinate-dimension":
      return {
        ...base,
        kind: "ordinate-dimension",
        axis: e.axis,
        origin: e.origin,
        feature: e.feature,
        leaderEnd: e.leaderEnd,
      };

    case "arc-length-dimension":
      return {
        ...base,
        kind: "arc-length-dimension",
        center: e.center,
        radius: e.radius,
        startAngle: e.startAngle,
        endAngle: e.endAngle,
        at: e.at,
      };
  }
}
