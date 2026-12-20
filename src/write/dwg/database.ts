// Turns a tsdraft Drawing into the contents of a DWG: the header variables, the class list
// and the objects. Every object written is listed here with each of its fields named.
//
// The objects are the ones the leading CAD app will not open the file without. The leading CAD app
// makes the rest itself when it loads the file: layouts, materials, visual styles, the dimension
// style and the plot style dictionary. The active viewport is written by a decision of the writer,
// so the file opens on the drawing.
//
// Handles are the ones tsdraft's R2018 DXF writer gives the same objects, so an entity has the same
// handle whichever of the two files the leading CAD app reads. The handles of objects that the DXF
// declares and this file leaves out stay unused. An entity with an id has the handle tsdraft's
// `idHandle` gives the id, far above the others, and keeps it when the drawing around it changes.
// A block's own objects, its attribute definitions and the attributes of an insert that has an id
// take the handles tsdraft gives them from their names, in the same range.
import { julianDay } from "../../dates.ts";
import {
  ARROWHEADS,
  DEFAULT_LEADER_ARROWHEAD,
  LEADER_ARROWHEADS,
  leaderArrowheadInfo,
  DIMENSION_TEXT_MOVES,
  type Arrowhead,
  type ArrowheadInfo,
  type LeaderArrowhead,
} from "../../arrowheads.ts";
import {
  arrowheadHandles,
  dimensionAngle,
  dimensionFileText,
  dimensionMeasure,
  dimensionTextMove,
  arcLengthArc,
  dimensionArcPoints,
  dimensionPicture,
  dimensionPictureHandles,
  dimensionStyleHandle,
  dimensionTexts,
  mtextOfLabel,
  type DimensionLabel,
  type PartColor,
  type DimensionPicture,
} from "../../dimensions.ts";
import {
  attachmentCode,
  leaderArrowheadHandles,
  leaderAttachment,
  leaderCount,
  leaderOwnFlags,
  leaderPicture,
  heldByBlock,
  leaderSizes,
  leaderStyleDictionaryHandle,
  leaderStyleHandle,
  leaderVerticalAttachment,
  noteAttachmentPoint,
  verticalAttachmentCode,
  STANDARD_LEADER_STYLE_SIZES,
} from "../../leaders.ts";
import { leaderPlacesBlock } from "../../leader-walks.ts";
import {
  layoutParagraph,
  lineSpacingStyleCode,
  measureParagraph,
  paragraphAttachment,
  paragraphColumnsHeld,
  paragraphDirection,
  paragraphInStyle,
} from "../../paragraphs.ts";
import {
  attributeDefinitionHandle,
  attributeHandle,
  attributesEndHandle,
  blockHandle,
  placeAttribute,
  attributeParagraph,
  attributeTextStart,
  type PlacedAttribute,
} from "../../blocks.ts";
import { FONTS, type FontInfo } from "../../fonts.ts";
import { faceOfFile, storedPitchAndFamily, type TextFont } from "../../text-font.ts";
import { idHandle } from "../../handles.ts";
import {
  IMAGE_DICTIONARY,
  IMAGE_VARIABLES,
  imageClip,
  drawingImages,
  imageCorners,
  imageFrame,
  imageDefinitions,
  imageDefinitionHandle,
  imageDictionaryHandle,
  imageReactorHandle,
  imageVectors,
  writtenImagePath,
  rasterVariablesHandle,
} from "../../images.ts";
import {
  drawingUnderlays,
  pageOf,
  UNDERLAY_DICTIONARY,
  underlayClip,
  underlayCorners,
  underlayDefinitionHandle,
  underlayDefinitions,
  underlayDictionaryHandle,
  underlayFlags,
  underlayFrame,
  underlayFrameValue,
  underlayFrameVariableHandle,
} from "../../underlays.ts";
import { drawingLayers, layoutHandles, viewportView } from "../../layouts.ts";
import { LINEWEIGHTS } from "../../linetypes.ts";
import { fifteenDigits, sixteenDigits } from "../../format.ts";
import {
  GRADIENT_NAMES,
  gradientWritten,
  hatchLines,
  hatchLoopFlags,
  hatchStyleCode,
  isEdgeLoop,
  loopBulged,
  loopPolyline as drawnLoop,
  rgbNumber,
  maskOf,
  patternFinder,
  dimensionMask,
  variableDictionaryHandle,
  WIPEOUT_APPLICATION,
  wipeoutClip,
  wipeoutCount,
  wipeoutFrameVariableHandle,
  wipeoutPicture,
  wipeoutVariablesHandle,
} from "../../fills.ts";
import { heldColor, storedColor } from "../../colors.ts";
import { storedTransparency } from "../../transparency.ts";
import { polylineBox, type PolylineBox } from "../../polylines.ts";
import type {
  AlignedDimension,
  DiameterDimension,
  JoggedRadiusDimension,
  AngularDimension,
  ArcLengthDimension,
  OrdinateDimension,
  RadiusDimension,
  AttributeDefinition,
  ParagraphAttributeDefinition,
  Block,
  DimensionStyle,
  StyleWeight,
  Drawing,
  Entity,
  EntityColor,
  EntityTransparency,
  Hatch,
  HatchEdgeLoop,
  HatchPolylineLoop,
  HatchPattern,
  Image,
  Underlay,
  Insert,
  Layer,
  Layout,
  Leader,
  Table,
  LeaderStyle,
  LinearDimension,
  LinetypeMark,
  Paragraph,
  Polyline,
  Point,
  PointStyle,
  Text,
  TextStyle,
  Units,
  Wipeout,
  ParagraphAlign,
  ParagraphVerticalAlign,
  TableStyle,
  TableCellContent,
} from "../../drawing.ts";
import type { PaperInfo } from "../../papers.ts";
import {
  cellStyleOf,
  gridCells,
  STANDARD_TABLE_STYLE_SIZES,
  tableBox,
  tableMargins,
  tablePictureHandle,
  tableRows,
  tableStyleDictionaryHandle,
  validTableStyleHandle,
  type CellStyleHeld,
} from "../../tables.ts";
import { drawingTables, type DrawnTable } from "../../table-pictures.ts";
import { shxFileKey } from "../../shapes.ts";
import {
  blocksByName,
  eachInserted,
  IDENTITY,
  insertMatrix,
  mapPoint,
  type Matrix,
} from "./blocks.ts";
import { curveBox, ellipseData, splineData } from "./curves.ts";
import { isNumber } from "./guards.ts";
import { HEADER_DEFAULTS } from "./header-defaults.ts";
import { headerValues, type DrawingSettings } from "../../settings.ts";
import {
  LAYER_DESCRIPTION_APPLICATION,
  LAYER_DESCRIPTION_APPLICATION_HANDLE,
  layoutPlotStyleTable,
  namedPlotting,
  NORMAL_PLOT_STYLE,
  plotStyleHandle,
  plotStyleNames,
} from "../../plot-styles.ts";
import {
  MODEL_PLOT_FLAGS,
  MODEL_SETUP_FLAGS,
  pageSetup,
  paperOf,
  PLOT_FLAGS,
  sheetView,
  VIEW_LOCKED,
  VIEW_STATUS,
} from "./layouts.ts";
import { autocadFold } from "./names.ts";
import { paperInfo } from "../../papers.ts";
import {
  SCALE_LIST_DICTIONARY,
  scaleEntry,
  scaleHandle,
  scaleListHandle,
  unitScaleIndex,
} from "../../scales.ts";
import { arcRadians, capped, dxfDouble, dxfNumber, radians, round6 } from "./numbers.ts";
import { encodeObject } from "./object-frame.ts";
import * as S from "../../read/dwg/object-schemas.ts";
import {
  DICTIONARY_WITH_DEFAULT_FIELDS,
  EXTRA_TYPE,
  PLACEHOLDER_FIELDS,
} from "../../read/dwg/schemas.ts";
import {
  fieldOf,
  num,
  type Eed,
  type Field,
  type Handle,
  type Rec,
} from "../../read/dwg/schema.ts";
import type { JulianDate, MapEntry } from "./sections.ts";
import { isJustified, startOffset } from "./text-layout.ts";
import { dwgText } from "./text.ts";
import { activeView } from "./view.ts";

/** `$INSUNITS` codes (DXF Reference, HEADER section). */
const INSUNITS: Readonly<Record<Units, number>> = { in: 1, ft: 2, ftUS: 21, mm: 4, cm: 5, m: 6 };

/**
 * Julian day number of 2000-01-01. Dates the leading CAD app would take from the clock are fixed.
 */
export const FIXED_DATE: JulianDate = { day: 2451545, ms: 0 };

/**
 * HANDSEED of a drawing that has ids, as tsdraft's DXF gives it: 2^53, above every handle an id
 * can give. The leading CAD app numbers the objects it makes from the seed up.
 */
const ID_HANDLE_SEED = 2 ** 53;

/** A handle tsdraft gives from a name, as a number. It is under 2^53, so the number is exact. */
const named = (handle: string): number => Number.parseInt(handle, 16);

/** The handle tsdraft gives an id, as a number. */
const idHandleNumber = (id: string): number => named(idHandle(id));

/** Handle reference codes (spec 2.13). */
const softOwner = (value: number): Handle => ({ code: 2, value });
const hardOwner = (value: number): Handle => ({ code: 3, value });
const softPointer = (value: number): Handle => ({ code: 4, value });
const hardPointer = (value: number): Handle => ({ code: 5, value });
const NO_SOFT_POINTER = softPointer(0);
const NO_HARD_POINTER = hardPointer(0);

/**
 * The bit of the header's flags that holds `XEDIT`, where a set bit is `XEDIT` 0. A host that
 * references the file then refuses to edit it in place: toDWG writes the whole file again each
 * time, so an edit saved into it would be lost.
 */
const XEDIT_OFF = 0x400;

/**
 * The reference from an object to its owner. The leading CAD app writes it relative to the object's
 * own handle when the owner comes later, or directly before it (spec 2.13, codes 6, 8 and 0xA).
 */
function ownerRef(self: number, owner: number): Handle {
  // An edit can add a picture above 2^53. The reader numbers those keys backward from -1,
  // so their difference is not a handle offset. Write the owner itself, as edit-add does.
  if (self < 0 || owner < 0) return softPointer(owner);

  if (owner === self + 1) return { code: 6, value: 0 };

  if (owner === self - 1) return { code: 8, value: 0 };

  if (owner > self) return { code: 0xa, value: owner - self };

  return softPointer(owner);
}

/** The CAD color index as a layer stores it: color method 0xC3 and the index. */
const aciColor = (index: number) => ({ index: 0, rgb: (0xc3000000 | index) >>> 0, flags: 0 });

export interface Extents {
  min: [number, number, number];
  max: [number, number, number];
}

/** The header's PDMODE and PDSIZE for a point style, as the core's DXF writes them. */
function pointHeader(style: PointStyle): Rec {
  const figure = ["dot", "none", "plus", "cross", "tick"].indexOf(style.figure);

  const size =
    style.size === undefined ? 0 : isNumber(style.size) ? style.size : -style.size.percent;

  return {
    PDMODE: figure + (style.circle ? 32 : 0) + (style.square ? 64 : 0),
    PDSIZE: dxfDouble(size),
  };
}

/**
 * The header variables a drawing's settings give, as the DXF writes them: an angle in radians. The
 * text style is a pointer, and two variables are flags, which the writer sets itself.
 */
function settingsHeader(settings: DrawingSettings): Rec {
  const rec: Rec = {};

  for (const { name, value } of headerValues(settings)) {
    if (name === "$TEXTSTYLE" || name === "$LWDISPLAY" || name === "$EXTNAMES") continue;

    if (!isNumber(value)) continue;

    rec[name.slice(1)] = name === "$ANGBASE" ? radians(dxfDouble(value)) : dxfDouble(value);
  }

  return rec;
}

/**
 * The header's flags with the settings' own: 0x200 clear shows lineweights, `$LWDISPLAY` 1, as
 * the ODA converter writes the flags of a DXF that sets it, and 0x800 set allows long names,
 * `$EXTNAMES` 1.
 */
function settingsFlags(flags: number, settings: DrawingSettings): number {
  let set = flags;

  if (settings.showLineweights !== undefined) {
    set = settings.showLineweights ? set & ~0x200 : set | 0x200;
  }

  if (settings.extendedNames === true) set |= 0x800;

  return set;
}

/** True for a polyline with a side that is an arc or has a width, as written. */
function curved(e: Polyline): boolean {
  const some = (values: readonly number[] | undefined): boolean =>
    values?.some((value) => dxfDouble(value) !== 0) ?? false;

  return (
    some(e.bulges) || some(e.width === undefined ? undefined : [e.width]) || some(e.widths?.flat())
  );
}

const loopPolylines = new WeakMap<HatchPolylineLoop, Polyline>();

/**
 * A loop of a hatch as the closed polyline it runs as, made once for each loop: a loop of edges
 * as `drawnLoop` draws it.
 */
function loopPolyline(loop: HatchPolylineLoop): Polyline {
  let line = loopPolylines.get(loop);

  if (!line) {
    line = {
      kind: "polyline",
      layer: "",
      points: loop.points,
      closed: true,
      ...(loop.bulges !== undefined && { bulges: loop.bulges }),
    };
    loopPolylines.set(loop, line);
  }

  return line;
}

/** The four corners of a box. */
const boxCorners = ([x0, y0, x1, y1]: PolylineBox): [number, number][] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

/** The most entities `drawingExtents` places one by one through the drawing's inserts. */
const MOST_INSERTED = 1_000_000;

/**
 * The drawing's extents as the leading CAD app computes them for lines, polylines, circles and
 * arcs, and a polyline with an arc or a width as the box tsdraft's `polylineBox` gives it. A text
 * counts by its insertion point, because its width depends on a font this code does not have, and a
 * paragraph for the box of what it draws as `measureParagraph` lays it out. A dimension counts for
 * its picture, and a leader for its shafts, its arrowheads, its landings, the corner of its note,
 * its frame and mask, and the box of a block in place of its note. A hatch counts as its loops do
 * as closed polylines, a wipeout for its points, and an ellipse or a spline for the box of what it
 * draws, as the core's `ellipseBox` and `splineBox` give it. An insert counts for what its block
 * draws where the insert puts it, a circle, an arc, an ellipse or a spline there by the corners of
 * its box. The leading CAD app works the extents out again when it loads the file.
 */
export function drawingExtents(
  entities: readonly Entity[],
  blocks: readonly Block[] = [],
  dimensionStyles: readonly DimensionStyle[] = [],
  leaderStyles: readonly LeaderStyle[] = [],
  textStyles: readonly TextStyle[] = [],
  tables: readonly DrawnTable[] = [],
): Extents {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const add = (x: number, y: number): void => {
    if (x < minX) minX = x;

    if (y < minY) minY = y;

    if (x > maxX) maxX = x;

    if (y > maxY) maxY = y;
  };

  const byName = blocksByName(blocks);
  // The box of each polyline with an arc or a width, worked out once however many inserts place
  // it, or undefined for one with neither.
  const boxes = new WeakMap<Polyline, PolylineBox | undefined>();

  const boxOf = (e: Polyline): PolylineBox | undefined => {
    if (boxes.has(e)) return boxes.get(e);
    const box = curved(e) ? polylineBox(e) : undefined;
    boxes.set(e, box);

    return box;
  };

  /**
   * A hatch counts as its loops do as closed polylines: each point, as written where `written`,
   * or the corners of the box of a loop with an arc.
   */
  const hatchPoints = (e: Hatch, at: (x: number, y: number) => void, written: boolean): void => {
    for (const given of e.loops) {
      const loop = drawnLoop(given);

      if (loop === undefined) continue;
      const line = loopPolyline(loop);
      const box = boxOf(line);

      if (box) for (const [x, y] of boxCorners(box)) at(x, y);
      else
        for (const [x, y] of line.points)
          at(written ? dxfDouble(x) : x, written ? dxfDouble(y) : y);
    }
  };

  const styles = new Map(dimensionStyles.map((style) => [autocadFold(style.name), style]));
  const leaders = new Map(leaderStyles.map((style) => [autocadFold(style.name), style]));
  const lettering = new Map(textStyles.map((style) => [autocadFold(style.name), style]));
  /**
   * The corners of the box of what a paragraph draws, as tsdraft lays it out, worked out once for
   * each paragraph however many inserts place it.
   */
  const laidOut = new Map<Paragraph, readonly (readonly [number, number])[]>();
  const pictures = new Map(tables.map((drawn) => [drawn.table, drawn.picture]));

  const paragraphCorners = (e: Paragraph): readonly (readonly [number, number])[] => {
    let corners = laidOut.get(e);

    if (!corners) {
      const style = e.style === undefined ? undefined : lettering.get(autocadFold(e.style));
      laidOut.set(e, (corners = measureParagraph(paragraphInStyle(e, style)).corners ?? []));
    }

    return corners;
  };

  /** The points that bound what an insert draws, each where `matrix` puts it, given to `to`. */
  const drawnPoints = (
    drawn: Exclude<Entity, Insert>,
    matrix: Matrix,
    to: (x: number, y: number) => void,
  ): void => {
    const at = (x: number, y: number): void => to(...mapPoint(matrix, x, y));

    switch (drawn.kind) {
      case "line":
        at(...drawn.from);
        at(...drawn.to);
        break;
      case "polyline": {
        const box = boxOf(drawn);

        if (!box) for (const p of drawn.points) at(...p);
        else
          for (const [x, y] of [
            [box[0], box[1]],
            [box[2], box[1]],
            [box[2], box[3]],
            [box[0], box[3]],
          ] as const)
            at(x, y);
        break;
      }

      case "point":
        at(...drawn.at);
        break;
      case "circle":
      case "arc":
        for (const [dx, dy] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ] as const) {
          at(drawn.center[0] + dx * drawn.radius, drawn.center[1] + dy * drawn.radius);
        }

        break;
      case "ellipse":
      case "spline": {
        const [x0, y0, x1, y1] = curveBox(drawn, false);

        for (const [x, y] of boxCorners([x0, y0, x1, y1])) at(x, y);
        break;
      }

      case "text":
        at(...drawn.at);
        break;
      case "paragraph":
        for (const corner of paragraphCorners(drawn)) at(...corner);
        break;
      case "image":
        // As in model space: the image, and the frame of a clip that reaches past it.
        for (const [x, y] of imageCorners(drawn)) at(x, y);

        if (drawn.clip?.length === 2) for (const [x, y] of imageFrame(drawn)) at(x, y);
        else for (const [x, y] of drawn.clip ?? []) at(dxfDouble(x), dxfDouble(y));
        break;
      case "underlay":
        // As in model space: the page, and the frame of a clip that reaches past it.
        for (const [x, y] of underlayCorners(drawn)) at(x, y);

        if (drawn.clip?.length === 2) for (const [x, y] of underlayFrame(drawn)) at(x, y);
        else for (const [x, y] of drawn.clip ?? []) at(dxfDouble(x), dxfDouble(y));
        break;
      case "hatch":
        hatchPoints(drawn, at, false);
        break;
      case "wipeout":
        for (const [x, y] of drawn.points) at(x, y);
        break;
    }
  };

  // How many entities each block draws through all its inserts, and the box of what it draws in
  // its coordinates, an inner insert by the corners of its block's box, each worked out once.
  const counts = new Map<Block, number>();
  const blockBoxes = new Map<Block, PolylineBox | undefined>();

  const countOf = (block: Block): number => {
    const known = counts.get(block);

    if (known !== undefined) return known;
    // A block that holds itself, which lint refuses, counts as past any budget.
    counts.set(block, Infinity);
    let n = block.attributes?.length ?? 0;

    for (const inner of block.entities) {
      const held = inner.kind === "insert" ? byName.get(autocadFold(inner.block)) : undefined;
      n += held === undefined ? 1 : 1 + countOf(held);
    }

    counts.set(block, n);

    return n;
  };

  const blockBox = (block: Block): PolylineBox | undefined => {
    if (blockBoxes.has(block)) return blockBoxes.get(block);
    blockBoxes.set(block, undefined);
    let box: PolylineBox | undefined;

    const widen = (x: number, y: number): void => {
      box = box
        ? [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)]
        : [x, y, x, y];
    };

    for (const inner of block.entities) {
      if (inner.kind !== "insert") {
        drawnPoints(inner, IDENTITY, widen);
        continue;
      }

      const held = byName.get(autocadFold(inner.block));
      const innerBox = held === undefined ? undefined : blockBox(held);

      if (held === undefined || innerBox === undefined) continue;
      const m = insertMatrix(inner, held);

      for (const [x, y] of boxCorners(innerBox)) widen(...mapPoint(m, x, y));
    }

    for (const definition of block.attributes ?? []) widen(definition.at[0], definition.at[1]);
    blockBoxes.set(block, box);

    return box;
  };

  // The entities inserts draw that are worked out one by one; an insert past it counts for the
  // corners of its block's box, as the core's extents count every insert.
  let budget = MOST_INSERTED;

  for (const e of entities) {
    switch (e.kind) {
      case "leader": {
        // A leader counts for its shafts, its arrowheads and its landing, and its note by its corner.
        const style = leaders.get(autocadFold(e.style));

        if (style === undefined) break;
        const named = e.textStyle ?? style.textStyle;
        const lettered = named === undefined ? undefined : lettering.get(autocadFold(named));
        const picture = leaderPicture(e, style, lettered, (name) => byName.get(autocadFold(name)));

        for (const shaft of picture.shafts) for (const p of shaft) add(...p);

        for (const arrowhead of picture.arrowheads) {
          for (const p of [...arrowhead.filled, ...arrowhead.lines.flat()]) add(...p);

          for (const { center, radius } of arrowhead.disks) {
            add(center[0] - radius, center[1] - radius);
            add(center[0] + radius, center[1] + radius);
          }
        }

        for (const p of [...(picture.landing ?? []), ...(picture.farLanding ?? [])]) add(...p);
        add(...picture.location);

        for (const p of [...(picture.frame ?? []), ...(picture.mask?.corners ?? [])]) add(...p);

        // A block in place of the note counts by its box.
        if (picture.block !== undefined) {
          add(picture.box[0], picture.box[1]);
          add(picture.box[2], picture.box[3]);
        }

        break;
      }

      case "linear-dimension":
      case "aligned-dimension":
      case "radius-dimension":
      case "diameter-dimension":
      case "jogged-radius-dimension":
      case "angular-dimension":
      case "arc-length-dimension":
      case "ordinate-dimension": {
        // A dimension counts for its lines, its arcs and its arrowheads, and its text by its middle.
        const style = styles.get(autocadFold(e.style));

        if (style === undefined) break;

        const font =
          style.textStyle === undefined ? undefined : lettering.get(autocadFold(style.textStyle));

        const picture = dimensionPicture(e, style, font);

        for (const line of [
          ...picture.extensionLines,
          ...picture.dimensionLines,
          ...picture.leader,
        ]) {
          add(...line[0]);
          add(...line[1]);
        }

        for (const arc of picture.dimensionArcs) for (const p of dimensionArcPoints(arc)) add(...p);

        for (const arrowhead of picture.arrowheads) for (const corner of arrowhead) add(...corner);
        add(...picture.textMiddle);
        break;
      }

      case "insert": {
        const block = byName.get(autocadFold(e.block));

        if (block === undefined) break;
        const n = countOf(block);

        if (n <= budget) {
          budget -= n;
          eachInserted(e, byName, (drawn, matrix) => drawnPoints(drawn, matrix, add));
          break;
        }

        const box = blockBox(block);
        const m = insertMatrix(e, block);

        if (box) for (const [x, y] of boxCorners(box)) add(...mapPoint(m, x, y));
        break;
      }

      case "line":
        add(dxfDouble(e.from[0]), dxfDouble(e.from[1]));
        add(dxfDouble(e.to[0]), dxfDouble(e.to[1]));
        break;
      case "polyline": {
        const box = boxOf(e);

        if (!box) for (const p of e.points) add(dxfDouble(p[0]), dxfDouble(p[1]));
        else {
          add(box[0], box[1]);
          add(box[2], box[3]);
        }

        break;
      }

      case "point":
        add(dxfDouble(e.at[0]), dxfDouble(e.at[1]));
        break;
      case "circle": {
        const [x, y, r] = [dxfDouble(e.center[0]), dxfDouble(e.center[1]), dxfDouble(e.radius)];
        add(x - r, y - r);
        add(x + r, y + r);
        break;
      }

      case "arc": {
        const [x, y, r] = [dxfDouble(e.center[0]), dxfDouble(e.center[1]), dxfDouble(e.radius)];
        const start = arcRadians(e.startAngle);
        const end = arcRadians(e.endAngle);
        // The leading CAD app's own extents for arcs. The sweep runs from start to end, and is
        // nothing when both angles print the same.
        const turn = 2 * Math.PI;
        const sweep = end - start < 0 ? end - start + turn : end - start;

        if (sweep === 0) {
          // No arc left after rounding: the one point.
          add(x + r * Math.cos(start), y + r * Math.sin(start));
          break;
        }

        // The leading CAD app takes an end angle below the start as a full turn more, so an arc
        // that ends at 0 ends a hair under the axis, at the sine of 2 pi.
        const last = end < start ? end + turn : end;
        add(x + r * Math.cos(start), y + r * Math.sin(start));
        add(x + r * Math.cos(last), y + r * Math.sin(last));

        // The arc also reaches each axis direction that lies strictly inside its sweep.
        for (let q = 0; q < 4; q++) {
          const from = ((((q * Math.PI) / 2 - start) % turn) + turn) % turn;

          if (from > 0 && from < sweep) add(x + r * [1, 0, -1, 0][q]!, y + r * [0, 1, 0, -1][q]!);
        }

        break;
      }

      case "ellipse":
      case "spline": {
        const [x0, y0, x1, y1] = curveBox(e, true);
        add(x0, y0);
        add(x1, y1);
        break;
      }

      case "text":
        add(dxfDouble(e.at[0]), dxfDouble(e.at[1]));
        break;
      case "paragraph":
        for (const [x, y] of paragraphCorners(e)) add(x, y);
        break;
      case "image":
        // The image, and the frame of a clip that reaches past it, as the core's extents take them.
        for (const [x, y] of imageCorners(e)) add(x, y);

        // A rectangle's four corners along the image's sides, or a polygon's points.
        if (e.clip?.length === 2) for (const [x, y] of imageFrame(e)) add(x, y);
        else for (const [x, y] of e.clip ?? []) add(dxfDouble(x), dxfDouble(y));
        break;
      case "underlay":
        // The page, and the frame of a clip that reaches past it, as the core's extents take them.
        for (const [x, y] of underlayCorners(e)) add(x, y);

        if (e.clip?.length === 2) for (const [x, y] of underlayFrame(e)) add(x, y);
        else for (const [x, y] of e.clip ?? []) add(dxfDouble(x), dxfDouble(y));
        break;
      case "hatch":
        hatchPoints(e, add, true);
        break;
      case "wipeout":
        for (const [x, y] of e.points) add(dxfDouble(x), dxfDouble(y));
        break;
      case "table": {
        // Its grid, its texts' ink and its cells' blocks, as the core's extents take them.
        const picture = pictures.get(e);

        const box =
          picture &&
          tableBox(e, picture, (name) =>
            name === undefined ? undefined : lettering.get(autocadFold(name)),
          );

        if (box) {
          add(box[0], box[1]);
          add(box[2], box[3]);
        }

        break;
      }
    }
  }

  // An empty drawing has the inverted extents the leading CAD app gives one.
  if (minX === Infinity) return { min: [1e20, 1e20, 1e20], max: [-1e20, -1e20, -1e20] };

  // Two numbers under 1e100 can add up to more, which the leading CAD app does not take.
  return { min: [capped(minX), capped(minY), 0], max: [capped(maxX), capped(maxY), 0] };
}

/** Fields every object that is not an entity starts with. */
function objectHead(handle: number, owner: Handle, reactors: readonly Handle[] = []): Rec {
  return {
    handle: { code: 0, value: handle },
    eed: [],
    reactorCount: reactors.length,
    noXDictionary: 1,
    hasDataStoreData: 0,
    owner,
    reactors: [...reactors],
  };
}

/**
 * A lineweight as a DWG stores it: its place in the leading CAD app's list, or 29 for ByLayer, 30
 * for ByBlock and 31 for Default.
 */
function lineweightIndex(value: Plain["lineweight"] | Layer["lineweight"]): number {
  if (value === undefined || value === "ByLayer") return 29;

  if (value === "ByBlock") return 30;

  if (value === "Default") return 31;
  const index = LINEWEIGHTS.findIndex((weight) => weight === value);

  if (index < 0) throw new RangeError(`lineweight ${value} is not one of the leading CAD app's`);

  return index;
}

/** An entity's linetype: the flags of the entity head, and the handle when the flags are 3. */
interface EntityLinetype {
  flags: 0 | 1 | 2 | 3;
  handle?: number;
}

/**
 * Where an entity is: in model space, in the paper space of the layout the drawing opens on,
 * or owned by the object with this handle, which is its block, the block of another layout,
 * or for an attribute its insert.
 */
type Owner = number | "paper" | undefined;

/**
 * Fields every entity starts with. An entity of model space and one of the first layout's
 * paper space store no owner, and say which of the two they are in. Any other stores `owner`.
 */
export function entityHead(
  handle: number,
  layer: number,
  linetype: EntityLinetype,
  lineweight: number,
  owner?: Owner,
  color?: EntityColor,
  transparency?: EntityTransparency,
): Rec {
  const rec: Rec = {
    handle: { code: 0, value: handle },
    eed: [],
    hasGraphics: 0,
    entityMode: owner === undefined ? 2 : owner === "paper" ? 1 : 0,
    reactorCount: 0,
    noXDictionary: 1,
    hasDataStoreData: 0,
    color: encodedColor(color, transparency),
    linetypeScale: 1,
    linetypeFlags: linetype.flags,
    materialFlags: 0, // by layer
    plotStyleFlags: 0, // by layer
    shadowFlags: 0,
    hasFullVisualStyle: 0,
    hasFaceVisualStyle: 0,
    hasEdgeVisualStyle: 0,
    invisible: 0,
    lineweight,
    reactors: [],
    layer: hardPointer(layer),
  };

  if (isNumber(owner)) rec.owner = ownerRef(handle, owner);

  if (linetype.handle !== undefined) rec.linetype = hardPointer(linetype.handle);

  return rec;
}

/**
 * An entity's color as a DWG holds it (spec 2.11): 256 for ByLayer, 0 for ByBlock, the index,
 * and for a true color the flag 0x8000 with the index the CAD app matches it to, and the color
 * after 0xC2.
 */
function encodedColor(
  color: EntityColor | undefined,
  transparency: EntityTransparency | undefined,
): Rec[string] {
  const stored = storedColor(color);
  const value = storedTransparency(transparency);
  // The transparency follows the color, as the ENC's flag 0x2000 says: DXF group 440's 32 bits.
  const faded = value === undefined ? {} : { transparency: value };
  const flag = value === undefined ? 0 : 0x2000;

  if (stored === undefined) return { raw: 256 | flag, ...faded };

  if (stored.rgb === undefined) return { raw: stored.index | flag, ...faded };

  return { raw: 0x8000 | flag | stored.index, rgb: (0xc2000000 | stored.rgb) >>> 0, ...faded };
}

/** A dimension of any kind. */
type Dimension =
  | LinearDimension
  | AlignedDimension
  | RadiusDimension
  | DiameterDimension
  | JoggedRadiusDimension
  | AngularDimension
  | ArcLengthDimension
  | OrdinateDimension;

const DIMENSION_KINDS: ReadonlySet<string> = new Set([
  "linear-dimension",
  "aligned-dimension",
  "radius-dimension",
  "diameter-dimension",
  "jogged-radius-dimension",
  "angular-dimension",
  "arc-length-dimension",
  "ordinate-dimension",
]);

/** Whether an entity is a dimension. */
export function isDimension<E extends { readonly kind: string }>(
  entity: E,
): entity is Extract<E, Dimension> {
  return DIMENSION_KINDS.has(entity.kind);
}

/** The lineweight a DWG stores for ByBlock. */
const LINEWEIGHT_BY_BLOCK = 30;

/**
 * A number tsdraft's DXF writes with 15 significant digits, as the leading CAD app reads it: what a
 * dimension reads and the direction of its text. The DXF writes no exponent, which JavaScript
 * writes for a number under a millionth.
 */
function readFifteenDigits(value: number): number {
  const kept = Number(value.toPrecision(15));

  return dxfNumber(Math.abs(kept) < 1e-6 ? kept.toFixed(20) : String(kept));
}

/**
 * The direction of the text of a dimension's picture as the leading CAD app holds it once it reads
 * tsdraft's DXF: it keeps the direction of a multiline text as a unit vector (spec 20.4.46), so it
 * scales what it reads to a length of 1. From a DWG it keeps what the file stores.
 */
function unitAxis(direction: readonly [number, number]): number[] {
  const [x, y] = [readFifteenDigits(direction[0]), readFifteenDigits(direction[1])];
  const inverse = 1 / Math.sqrt(x * x + y * y);

  return [x * inverse, y * inverse, 0];
}

/**
 * Each text of a dimension's picture as the leading CAD app writes it: the text over its line, and
 * the words below it where it has them, empty as they are or with the code that centers stacking.
 */
export function pictureTexts(dimension: Dimension, style: DimensionStyle): string[] {
  // A radius and a diameter read with a prefix of their own, which their picture's labels hold.
  const [above, below] =
    dimension.kind === "linear-dimension" || dimension.kind === "aligned-dimension"
      ? dimensionTexts(dimension, dimensionMeasure(dimension).measurement, style)
      : (() => {
          const { label, below: under } = dimensionPicture(dimension, style);

          return [label.value, under?.label.value] as const;
        })();

  return [
    mtextOfLabel(above),
    ...(below === undefined ? [] : [below === "" ? "" : mtextOfLabel(below)]),
  ];
}

/** The block of a dimension's picture, with the handles of what it holds. */
interface PictureBlock {
  readonly dimension: Dimension;
  readonly style: DimensionStyle;
  readonly picture: DimensionPicture;
  readonly record: number;
  /** The two extension lines, then each piece of the dimension line, then the leader's lines. */
  readonly lines: readonly number[];
  /** Each piece of an angular dimension's arc. */
  readonly arcs: readonly number[];
  readonly arrowheads: readonly number[];
  readonly text: number;
  /** The text below the dimension line, when it has one. */
  readonly below: number | undefined;
}

/** An entity that is one shape of its own, with no attributes after it. */
type Plain = Exclude<Entity, Insert | Dimension | Leader | Image | Underlay | Wipeout | Table>;

/** What a text, an attribute and an attribute definition are placed by. */
type Lettering = Pick<Text, "at" | "height" | "value" | "rotation" | "align" | "valign">;

/**
 * The fields a text, an attribute and an attribute definition share (spec 20.4.3).
 *
 * @param widthFactor - The text's own, which starts as its style's.
 * @param obliqueAngle - The same, in degrees.
 * @param extrusion - A text stores 0, 0, 1 in full. An attribute and a definition leave it
 *   out, and an attribute of a mirrored insert stores 0, 0, -1.
 */
function textData(
  e: Lettering,
  style: TextStyle | undefined,
  widthFactor: number,
  obliqueAngle: number,
  extrusion: "full" | "default" | "mirrored",
): Rec {
  const rotation = radians(e.rotation);
  const width = dxfDouble(widthFactor);
  const oblique = radians(obliqueAngle);
  const horizontal = e.align === "middle" ? 4 : HORIZONTAL.indexOf(e.align ?? "left");
  const vertical = VERTICAL.indexOf(e.valign ?? "baseline");
  const justified = isJustified(e);
  const height = dxfDouble(e.height);
  const [x, y] = [dxfDouble(e.at[0]), dxfDouble(e.at[1])];
  // The leading CAD app draws the text from its first point, so a justified text's is worked out
  // from the font, along the text and up it. writer.ts refuses a text this cannot be done for.
  const [along, up] = justified ? startOffset(e, style, height, width) : [0, 0];
  const [cos, sin] = [Math.cos(rotation), Math.sin(rotation)];

  // A set bit leaves its field out, at its default (spec 20.4.3). The elevation and the
  // generation are always left out.
  const dataFlags =
    0x21 |
    (justified ? 0 : 0x02) |
    (oblique === 0 ? 0x04 : 0) |
    (rotation === 0 ? 0x08 : 0) |
    (width === 1 ? 0x10 : 0) |
    (horizontal === 0 ? 0x40 : 0) |
    (vertical === 0 ? 0x80 : 0);

  const rec: Rec = {
    dataFlags,
    insertion: [x + along * cos - up * sin, y + along * sin + up * cos],
    extrusionIsDefault: extrusion === "default" ? 1 : 0,
    thickness: 0,
    height,
    text: dwgText(e.value),
  };

  if (extrusion !== "default") rec.extrusion = [0, 0, extrusion === "mirrored" ? -1 : 1];

  // A justified text keeps its point as its alignment point.
  if (justified) {
    rec.alignmentX = x;
    rec.alignmentY = y;
  }

  if (oblique !== 0) rec.oblique = oblique;

  if (rotation !== 0) rec.rotation = rotation;

  if (width !== 1) rec.widthFactor = width;

  if (horizontal !== 0) rec.horizontalAlignment = horizontal;

  if (vertical !== 0) rec.verticalAlignment = vertical;

  return rec;
}

/**
 * What an attribute and an attribute definition hold after their text (spec 20.4.4): a single line,
 * shown, asked for on insertion, and kept in its place in the block, as the leading CAD app's
 * ATTDEF makes one. One of paragraph text holds `paragraph` after its type.
 */
function attributeData(
  definition: AttributeDefinition,
  styleHandle: number,
  paragraph?: { readonly type: 2 | 4; readonly rec: Rec },
): Rec {
  return {
    version: 0,
    attributeType: paragraph ? paragraph.type : 1,
    style: hardPointer(styleHandle),
    ...(paragraph && { paragraph: paragraph.rec, annotativeSize: 0, annotativeData: [] }),
    tag: dwgText(definition.tag),
    fieldLength: 0,
    flags: 0,
    lockPosition: 1,
  };
}

/**
 * The multiline text an attribute or a definition of paragraph text holds, from its entity mode on,
 * as the leading CAD app's own -ATTDEF and -INSERT write it: owned by nothing, on the attribute's
 * layer, in the world's coordinates, seen from below where the insert mirrors it, with the linetype
 * and material of its layer.
 */
function embeddedParagraph(
  paragraph: Paragraph,
  style: TextStyle | undefined,
  styleHandle: number,
  layer: number,
  mirrored: boolean,
): Rec {
  const { handle: _h, eed: _e, hasGraphics: _g, ...head } = entityHead(0, layer, { flags: 0 }, 29);
  const data = paragraphData(paragraph, style, styleHandle);
  const rec: Rec = { ...head, entityMode: 0, owner: { code: 4, value: 0 }, ...data };

  if (mirrored) {
    const [x, y] = fieldOf.numbers(data, "insertion")!;
    const [ax, ay] = fieldOf.numbers(data, "xAxis")!;
    rec.insertion = rec.insertionAgain = [-x!, y!, 0];
    rec.xAxis = rec.xAxisAgain = [-ax!, ay!, 0];
    rec.extrusion = [0, 0, -1];
  }

  return rec;
}

/** The text a definition of paragraph text would be as a line, which holds no value. */
function lineOf(
  definition: ParagraphAttributeDefinition,
  placed: { readonly at: Point; readonly height: number; readonly rotation: number } = definition,
): Lettering {
  return {
    at: placed.at,
    height: placed.height,
    rotation: placed.rotation,
    value: "",
    align: definition.align ?? "left",
    valign: definition.valign ?? "top",
  };
}

/**
 * Where the text of an attribute or a definition of paragraph text starts, as the leading CAD app
 * reads it from the 15 digits tsdraft's DXF writes, which it keeps from a DXF.
 */
function attributeStart(
  definition: ParagraphAttributeDefinition,
  style: TextStyle | undefined,
  placed?: PlacedAttribute,
): [number, number] {
  const [x, y] = attributeTextStart(definition, style, placed);

  return [readFifteenDigits(x), readFifteenDigits(y)];
}

const POINT_ZERO = [0, 0, 0];

/** A text's justification as DXF groups 72 and 73 number it, which a DWG stores too. */
const HORIZONTAL = ["left", "center", "right"];
const VERTICAL = ["baseline", "bottom", "middle", "top"];

/** The text style of a text: its handle, and the style itself unless it is Standard. */
interface TextStyleRef {
  handle: number;
  style?: TextStyle;
}

/** A dimension style's arrowhead that tsdraft knows. */
function isArrowhead(name: string): name is Arrowhead {
  return Object.hasOwn(ARROWHEADS, name);
}

/** A leader style's arrowhead that tsdraft knows. */
function isLeaderArrowhead(name: string): name is LeaderArrowhead {
  return Object.hasOwn(LEADER_ARROWHEADS, name);
}

/**
 * What tsdraft knows of a font, which `lint` has checked is one of its fonts, or the registered
 * face the style names by its file.
 */
function fontOf(style: TextStyle, faces: readonly TextFont[] | undefined): FontInfo | TextFont {
  const fonts: Readonly<Record<string, FontInfo>> = FONTS;
  const font = Object.hasOwn(fonts, style.font) ? fonts[style.font] : faceOfFile(faces, style.font);

  if (font === undefined) throw new RangeError(`font ${style.font} is not one of tsdraft's`);

  return font;
}

/** True for a registered face, which names its typeface by its family. */
function isFace(font: FontInfo | TextFont): font is TextFont {
  return "capHeight" in font && "italic" in font;
}

/**
 * The extended data that names a TrueType font: under the application ACAD, the typeface as a
 * string and the pitch and family as a long (spec 28).
 */
function typefaceData(app: number, typeface: string, pitchAndFamily: number): Eed {
  const data = [0, typeface.length & 0xff, typeface.length >> 8];

  for (let i = 0; i < typeface.length; i++) {
    const unit = typeface.charCodeAt(i);
    data.push(unit & 0xff, unit >> 8);
  }

  data.push(71);

  for (let shift = 0; shift < 32; shift += 8) data.push((pitchAndFamily >>> shift) & 0xff);

  return { app: hardPointer(app), data };
}

function entityRecord(
  e: Plain,
  handle: number,
  layer: number,
  linetype: EntityLinetype,
  textStyle: (name: string | undefined) => TextStyleRef,
  owner: Owner,
  patternOf: (name: string) => HatchPattern | undefined,
): [number, readonly Field[], Rec] {
  const head = entityHead(
    handle,
    layer,
    linetype,
    lineweightIndex(e.lineweight),
    owner,
    e.color,
    e.transparency,
  );

  if (e.linetypeScale !== undefined) head.linetypeScale = e.linetypeScale;

  switch (e.kind) {
    case "hatch":
      return [S.TYPE.HATCH, S.HATCH_FIELDS, { ...head, ...hatchData(e, patternOf) }];
    case "line":
      return [
        S.TYPE.LINE,
        S.LINE_FIELDS,
        {
          ...head,
          zIsZero: 1,
          startX: dxfDouble(e.from[0]),
          endX: dxfDouble(e.to[0]),
          startY: dxfDouble(e.from[1]),
          endY: dxfDouble(e.to[1]),
          thickness: 0,
          extrusion: [0, 0, 1],
        },
      ];
    case "point": {
      // The figure's turn clockwise, as the core's DXF writes it in group 50.
      const turned = round6(e.rotation ?? 0) % 360;

      return [
        S.TYPE.POINT,
        S.POINT_FIELDS,
        {
          ...head,
          at: [dxfDouble(e.at[0]), dxfDouble(e.at[1]), dxfDouble(e.elevation ?? 0)],
          thickness: 0,
          extrusion: [0, 0, 1],
          // The degrees the DXF prints, times π over 180, as the app holds what it reads.
          xAngle: turned === 0 ? 0 : (dxfDouble(360 - turned) * Math.PI) / 180,
        },
      ];
    }

    case "circle":
      return [
        S.TYPE.CIRCLE,
        S.CIRCLE_FIELDS,
        {
          ...head,
          center: [dxfDouble(e.center[0]), dxfDouble(e.center[1]), 0],
          radius: dxfDouble(e.radius),
          thickness: 0,
          extrusion: [0, 0, 1],
        },
      ];
    case "arc":
      return [
        S.TYPE.ARC,
        S.ARC_FIELDS,
        {
          ...head,
          center: [dxfDouble(e.center[0]), dxfDouble(e.center[1]), 0],
          radius: dxfDouble(e.radius),
          thickness: 0,
          extrusion: [0, 0, 1],
          startAngle: arcRadians(e.startAngle),
          endAngle: arcRadians(e.endAngle),
        },
      ];
    case "ellipse":
      return [S.TYPE.ELLIPSE, S.ELLIPSE_FIELDS, { ...head, ...ellipseData(e) }];
    case "spline":
      return [S.TYPE.SPLINE, S.SPLINE_FIELDS, { ...head, ...splineData(e) }];
    case "polyline": {
      // A bulge and a pair of widths for each point, the side from it to the next, when any is
      // not 0, as the DXF's 42, 40 and 41 (spec 20.4.85). A constant width is one number.
      const bulges = e.points.map((_, i) => dxfDouble(e.bulges?.[i] ?? 0));
      const arcs = bulges.some((bulge) => bulge !== 0);
      const widths = e.widths?.map(([start, end]) => [dxfDouble(start), dxfDouble(end)]);
      const constant = e.width === undefined ? 0 : dxfDouble(e.width);

      return [
        S.TYPE.LWPOLYLINE,
        S.LWPOLYLINE_FIELDS,
        {
          ...head,
          // 256 runs the linetype's pattern on past each vertex.
          flag:
            (e.closed ? 512 : 0) |
            (e.linetypeGeneration ? 256 : 0) |
            (constant !== 0 ? 4 : 0) |
            (arcs ? 16 : 0) |
            (widths ? 32 : 0),
          ...(constant !== 0 && { constantWidth: constant }),
          pointCount: e.points.length,
          ...(arcs && { bulgeCount: bulges.length }),
          ...(widths && { widthCount: e.points.length }),
          points: e.points.map((p, i) =>
            i === 0
              ? { x: dxfDouble(p[0]), y: dxfDouble(p[1]) }
              : { dx: dxfDouble(p[0]), dy: dxfDouble(p[1]) },
          ),
          bulges: arcs ? bulges : [],
          vertexIds: [],
          widths: widths ? e.points.map((_, i) => widths[i] ?? [0, 0]) : [],
        },
      ];
    }

    case "text": {
      const { handle: styleHandle, style } = textStyle(e.style);
      // A text holds its own width factor and oblique angle, which start as its style's.
      const data = textData(e, style, style?.widthFactor ?? 1, style?.obliqueAngle ?? 0, "full");

      return [S.TYPE.TEXT, S.TEXT_FIELDS, { ...head, ...data, style: hardPointer(styleHandle) }];
    }

    case "paragraph": {
      const { handle: styleHandle, style } = textStyle(e.style);

      return [S.TYPE.MTEXT, S.MTEXT_FIELDS, { ...head, ...paragraphData(e, style, styleHandle) }];
    }
  }
}

/**
 * A hatch's loop of edges as the leading CAD app holds it from tsdraft's DXF (spec 20.4.75): no
 * flags, then each edge by its type, 1 a line, 2 an arc of a circle with its angles in radians and
 * 4 a spline with no fit points, and no boundary objects.
 */
function edgePath(loop: HatchEdgeLoop, flags: number): Rec {
  const xy = ([x, y]: Point): [number, number] => [dxfDouble(x), dxfDouble(y)];

  return {
    flags,
    edgeCount: loop.edges.length,
    edges: loop.edges.map((edge): Rec => {
      switch (edge.kind) {
        case "line":
          return { type: 1, start: xy(edge.from), end: xy(edge.to) };
        case "arc": {
          const [start, end] = [radians(edge.startAngle), radians(edge.endAngle)];

          // An end less than the start is held a turn on, as the leading CAD app holds it.
          return {
            type: 2,
            center: xy(edge.center),
            radius: dxfDouble(edge.radius),
            startAngle: start,
            endAngle: end < start ? end + 2 * Math.PI : end,
            counterclockwise: edge.clockwise === true ? 0 : 1,
          };
        }

        case "spline": {
          const weights = edge.weights;

          return {
            type: 4,
            degree: edge.degree,
            rational: weights === undefined ? 0 : 1,
            periodic: 0,
            knotCount: edge.knots.length,
            controlCount: edge.controlPoints.length,
            // As the leading CAD app reads a knot the DXF writes with 16 digits.
            knots: edge.knots.map((knot) => dxfNumber(sixteenDigits(knot))),
            controls: edge.controlPoints.map((p, i) => ({
              point: xy(p),
              ...(weights !== undefined && { weight: dxfDouble(weights[i]!) }),
            })),
            fitCount: 0,
            fitPoints: [],
          };
        }
      }
    }),
    boundaryCount: 0,
    boundaries: [],
  };
}

/**
 * A hatch as the CAD app holds it from tsdraft's DXF: its gradient, in the plane, each loop a
 * closed polyline with a bulge at each point where one is not 0 or a path of its edges, bounding
 * nothing, of its island style, solid or with its pattern's lines, and one seed point at the origin. The DXF gives a
 * line's numbers with 15 digits and its angle in degrees.
 */
function hatchData(e: Hatch, patternOf: (name: string) => HatchPattern | undefined): Rec {
  const pattern = hatchLines(e, patternOf);
  const digits = (value: number) => dxfNumber(fifteenDigits(value));
  const gradient = gradientWritten(e.gradient);

  return {
    ...(gradient === undefined
      ? {
          gradient: 0,
          gradientReserved: 0,
          gradientAngle: 0,
          gradientShift: 0,
          gradientSingleColor: 0,
          gradientTint: 0,
          gradientColorCount: 0,
          gradientColors: [],
          gradientName: "",
        }
      : {
          gradient: 1,
          gradientReserved: 0,
          gradientAngle: digits(gradient.angle),
          gradientShift: gradient.centered ? 0 : 1,
          gradientSingleColor: gradient.single ? 1 : 0,
          // Group 462 as single precision holds it.
          gradientTint: Math.fround(dxfDouble(gradient.tint)),
          gradientColorCount: 2,
          // Each a true color: 0xC2 and the color.
          gradientColors: gradient.colors.map((color, k) => ({
            value: k,
            color: { index: 0, rgb: (0xc2000000 | rgbNumber(color)) >>> 0, flags: 0 },
          })),
          gradientName: GRADIENT_NAMES[gradient.name],
        }),
    elevation: 0,
    extrusion: [0, 0, 1],
    name: pattern?.name ?? "SOLID",
    solid: pattern === undefined ? 1 : 0,
    associative: 0,
    pathCount: e.loops.length,
    paths: e.loops.map((loop, k) => {
      // The flags the hatch's style counts the loop by, none for the normal style.
      const flags = hatchLoopFlags(e, k);

      if (isEdgeLoop(loop)) return edgePath(loop, flags);
      const bulged = loopBulged(loop);

      return {
        flags: 2 | flags, // a polyline
        bulged: bulged ? 1 : 0,
        closed: 1,
        pointCount: loop.points.length,
        points: loop.points.map(([x, y], i) => ({
          point: [dxfDouble(x), dxfDouble(y)],
          ...(bulged && { bulge: dxfDouble(loop.bulges?.[i] ?? 0) }),
        })),
        boundaryCount: 0,
        boundaries: [],
      };
    }),
    style: hatchStyleCode(e.style), // 0 normal, the parity of the loops around a point
    patternType: pattern?.type ?? 1, // predefined for a solid hatch
    ...(pattern && {
      patternAngle: radians(pattern.angle),
      patternScale: dxfDouble(pattern.scale),
      patternDouble: pattern.crossed ? 1 : 0,
      patternLineCount: pattern.lines.length,
      patternLines: pattern.lines.map((line) => ({
        angle: digits(line.angle) / (180 / Math.PI),
        through: [digits(line.base[0]), digits(line.base[1])],
        offset: [digits(line.offset[0]), digits(line.offset[1])],
        dashCount: line.dashes.length,
        dashes: line.dashes.map(digits),
      })),
    }),
    seedCount: 1,
    seeds: [[0, 0]],
  };
}

/**
 * A mask's color as the CAD app holds it from DXF group 63: ByLayer for 256 and for a mask in the
 * drawing's background, which writes 256 there, and an index otherwise.
 */
function maskColorOf(color: number | undefined): Rec[string] {
  return color === undefined || color === 256
    ? { index: 0, rgb: 0xc0000000, flags: 0 }
    : { index: 0, rgb: (0xc3000000 | color) >>> 0, flags: 0 };
}

/**
 * The fields of an MTEXT's mask: on, in the drawing's background or a color of its own, as DXF
 * groups 90, 63 and 45.
 */
function maskFields(mask: ReturnType<typeof maskOf>): Rec {
  return {
    backgroundFlags: mask === undefined ? 0 : mask.color === undefined ? 3 : 1,
    ...(mask && {
      backgroundScale: dxfDouble(mask.offsetFactor),
      backgroundColor: maskColorOf(mask.color),
      backgroundTransparency: 0,
    }),
  };
}

/** A dimension style's DIMTFILL and DIMTFILLCLR for its mask, or nothing for none. */
function dimensionMaskVariables(style: DimensionStyle): Rec {
  const mask = dimensionMask(style);

  if (mask === undefined) return {};

  if (mask.color === undefined) return { DIMTFILL: 1 };

  return { DIMTFILL: 2, DIMTFILLCLR: maskColorOf(mask.color) };
}

/**
 * The fields of a paragraph's MTEXT (spec 20.4.46), as the DXF writer's MTEXT gives them to The
 * leading CAD app: its direction from `paragraphDirection`, and its extents as tsdraft lays it out,
 * the width of its widest line and the height of its box, which the leading CAD app works out again
 * when it draws it.
 */
function paragraphData(e: Paragraph, style: TextStyle | undefined, styleHandle: number): Rec {
  const insertion = [dxfDouble(e.at[0]), dxfDouble(e.at[1]), 0];
  const direction = paragraphDirection(e.rotation);
  const xAxis = direction[0] === 1 && direction[1] === 0 ? [1, 0, 0] : unitAxis(direction);
  const attachment = paragraphAttachment(e);
  const layout = layoutParagraph(paragraphInStyle(e, style));
  const { lines, frame } = layout;
  const widest = lines.reduce((most, line) => Math.max(most, line.end - line.start), 0);
  // Columns: the box is as wide as all of them and as high as one, and its extents as high as the
  // tallest, as the leading CAD app's own files hold them.
  const columns = paragraphColumnsHeld(e, layout);
  const width = columns ? dxfDouble(columns.total) : e.width === undefined ? 0 : dxfDouble(e.width);
  const rectHeight = columns ? dxfDouble(columns.height) : 0;

  const extents = columns
    ? { width: capped(columns.count > 1 ? columns.total : widest), height: capped(columns.tallest) }
    : { width: capped(widest), height: capped(frame[3] - frame[1]) };

  // A mask: on, in the drawing's background or a color of its own, as DXF groups 90, 63 and 45.
  const mask = maskOf(e.mask);

  return {
    insertion,
    extrusion: [0, 0, 1],
    xAxis,
    rectWidth: width,
    rectHeight,
    textHeight: dxfDouble(e.height),
    attachment,
    drawingDirection: 1,
    extentsHeight: extents.height,
    extentsWidth: extents.width,
    text: dwgText(e.value),
    style: hardPointer(styleHandle),
    lineSpacingStyle: lineSpacingStyleCode(e),
    lineSpacingFactor: dxfDouble(e.lineSpacing ?? 1),
    unknownBit: 0,
    ...maskFields(mask),
    notAnnotative: 1,
    version: 4,
    defaultFlag: 1,
    application: NO_HARD_POINTER,
    attachmentAgain: attachment,
    xAxisAgain: xAxis,
    insertionAgain: insertion,
    rectWidthAgain: width,
    rectHeightAgain: rectHeight,
    extentsWidthAgain: extents.width,
    extentsHeightAgain: extents.height,
    columnType: columns ? columns.type : 0,
    ...(columns && {
      columnHeightCount: columns.count,
      columnWidth: dxfDouble(columns.width),
      gutter: dxfDouble(columns.gutter),
      autoHeight: columns.auto ? 1 : 0,
      flowReversed: 0,
      ...(columns.heights.length > 0 && { columnHeights: columns.heights.map(dxfDouble) }),
    }),
  };
}

/** The handles of an entity and, for an insert of a block with attributes, of what follows it. */
interface Slot {
  handle: number;
  attributes: number[];
  /** The object that ends the attributes. */
  end?: number;
  /** The IMAGEDEF_REACTOR an image owns, which ties it to its definition. */
  reactor?: number;
}

export interface Database {
  /** The day the file states it was created and last updated: the drawing's, or `FIXED_DATE`. */
  date: JulianDate;
  /** AcDb:AcDbObjects. */
  objects: Uint8Array;
  map: MapEntry[];
  header: Rec;
  classes: Rec[];
  handSeed: number;
  /** MEASUREMENT: 0 for inches and feet, 1 for metric units. */
  measurement: number;
  objectCount: number;
}

/** A layout with the handles of what it is made of. */
interface Sheet {
  layout: Layout;
  paper: PaperInfo;
  /** The layout object, the record of its block, and the viewport of the sheet as a whole. */
  object: number;
  record: number;
  viewport: number;
  /** The layout's own viewports, and its entities. */
  viewports: number[];
  slots: Slot[];
}

/** The plotter of every layout's page setup. */
const PLOTTER = "DWG To PDF.pc3";

/**
 * The extents of what a layout holds, in paper units: its entities as `drawingExtents` takes them,
 * and the rectangles of its viewports. The leading CAD app works them out again when it shows the
 * layout.
 */
function sheetExtents(sheet: Sheet, drawing: Drawing, tables: readonly DrawnTable[]): Extents {
  const box = drawingExtents(
    sheet.layout.entities,
    drawing.blocks,
    drawing.dimensionStyles,
    drawing.leaderStyles,
    drawing.textStyles,
    tables,
  );

  for (const viewport of sheet.layout.viewports) {
    const view = viewportView(viewport, sheet.paper.units, drawing.units);
    const [x, y] = view.paperCenter;
    box.min = [
      Math.min(box.min[0], x - view.width / 2),
      Math.min(box.min[1], y - view.height / 2),
      0,
    ];
    box.max = [
      Math.max(box.max[0], x + view.width / 2),
      Math.max(box.max[1], y + view.height / 2),
      0,
    ];
  }

  return box;
}

/**
 * A dimension's flags (spec 20.4.22), as the leading CAD app writes them. Bit 0: the text is where
 * the leading CAD app puts it. Bit 1: the dimension has a picture of its own. Bit 3 is set as the
 * leading CAD app writes it and has no meaning the spec gives.
 */
const DIMENSION_FLAGS = 1 | 2 | 8;

/** `DIMZIN` for each choice of zeros a dimension style in decimal units leaves out. */
const ZERO_SUPPRESSION = { none: 0, leading: 4, trailing: 8, both: 12 } as const;

/** `DIMZIN` for each choice of zeros a dimension style in architectural units writes. */
const FEET_INCH_ZEROS = { neither: 0, both: 1, feet: 2, inches: 3 } as const;

/** The first long of AcDb:AcDbObjects, as the leading CAD app writes it. */
const OBJECTS_START = 0x0dca;

class ObjectStream {
  private buf = new Uint8Array(1 << 16);
  private length = 0;
  readonly map: MapEntry[] = [];

  constructor() {
    new DataView(this.buf.buffer).setUint32(0, OBJECTS_START, true);
    this.length = 4;
  }

  /** The object map, in the ascending order of handles that AcDb:Handles needs. */
  sortedMap(): MapEntry[] {
    return this.map.toSorted((a, b) => a.handle - b.handle);
  }

  add(handle: number, type: number, fields: readonly Field[], rec: Rec): void {
    const bytes = encodeObject(type, fields, rec);

    if (this.length + bytes.length > this.buf.length) {
      const next = new Uint8Array(Math.max(this.buf.length * 2, this.length + bytes.length));
      next.set(this.buf.subarray(0, this.length));
      this.buf = next;
    }

    this.buf.set(bytes, this.length);
    this.map.push({ handle, offset: this.length });
    this.length += bytes.length;
  }

  bytes(): Uint8Array {
    return this.buf.slice(0, this.length);
  }
}

/**
 * @param handleOf - The handle an id gives.
 */
export function buildDatabase(
  drawing: Drawing,
  handleOf: (id: string) => number = idHandleNumber,
): Database {
  // Handles, in the order tsdraft's R2018 DXF writer assigns them.
  let seed = 1;
  const next = (): number => seed++;
  const rootDictionary = next();
  // The DXF's group dictionary, plot style dictionary and plot style. A drawing of named plot
  // styles holds the dictionary, and a placeholder for each style at the handle of its name.
  const plotStyleDictionary = rootDictionary + 2;
  seed += 3;
  const namedStyles = namedPlotting(drawing);
  const modelSpace = next();
  const paperSpace = next();
  // A drawing with a layout has the dictionary of its layouts and a layout for the model tab,
  // which tsdraft's DXF counts here. Each layout's own objects take the handles tsdraft gives
  // them from its name.
  const layouts = drawing.layouts ?? [];

  const sheets = layouts.map((layout): Sheet => {
    const handles = layoutHandles(layout.name);

    return {
      layout,
      paper: paperOf(layout),
      object: named(handles.layout),
      record: named(handles.record),
      viewport: named(handles.sheet),
      viewports: [],
      slots: [],
    };
  });

  const layoutDictionary = sheets.length > 0 ? next() : 0;
  const modelLayout = sheets.length > 0 ? next() : 0;
  // The drawing's scales, whose dictionary and objects take the handles of their names.
  const scales = drawing.scales ?? [];
  const scaleDictionary = named(scaleListHandle());
  const activeViewport = next();
  const viewportTable = next();
  const ltypeByBlock = next();
  const ltypeByLayer = next();
  const ltypeContinuous = next();
  const linetypes = drawing.linetypes ?? [];
  const linetypeHandles = linetypes.map(next);
  // A mark of a linetype holds its text style, or the style of its shape file, by its handle.
  // The shape files are styles of their own after the text styles, one for each file, in the
  // order first named. As in tsdraft's DXF, a drawing with marks numbers its styles here, and
  // one without numbers them after its layers.
  const shxKeys = new Map<string, string>();

  for (const t of linetypes)
    for (const m of t.marks ?? [])
      if ("glyph" in m && !shxKeys.has(shxFileKey(m.file))) shxKeys.set(shxFileKey(m.file), m.file);
  const shxFiles = [...shxKeys.values()];
  const textStyles = drawing.textStyles ?? [];

  const allocateStyles = () => ({
    standard: next(),
    list: textStyles.map(next),
    shx: shxFiles.map(next),
  });

  const markedLinetypes = linetypes.some((t) => (t.marks?.length ?? 0) > 0);
  let styleHandles = markedLinetypes ? allocateStyles() : undefined;
  const linetypeTable = next();

  const layers = drawingLayers(drawing);

  const layerHandles = layers.map(next);
  const layerTable = next();
  styleHandles ??= allocateStyles();
  const standardStyle = styleHandles.standard;
  const textStyleHandles = styleHandles.list;
  const shxStyles = styleHandles.shx;
  const styleTable = next();
  const viewTable = next();
  const ucsTable = next();
  const acadAppId = next();
  const appIdTable = next();
  const descriptionAppId = named(LAYER_DESCRIPTION_APPLICATION_HANDLE);
  // The style `Standard`, which the DXF always declares. The leading CAD app adds it to a drawing
  // with no dimension style, and to no other, so it is written beside the drawing's own.
  const standardDimensionStyle = next();
  const dimStyleTable = next();
  const blockTable = next();
  seed += 4; // the DXF's BLOCK and ENDBLK entities of model space and paper space
  const blocks = drawing.blocks ?? [];
  const blockByName = blocksByName(blocks);
  const xrefs = drawing.xrefs ?? [];
  const xrefRecords = xrefs.map((xref) => named(blockHandle(xref.name)));
  const xrefRecordByName = new Map(xrefs.map((x, i) => [autocadFold(x.name), xrefRecords[i]!]));
  // A dimension style takes the handle tsdraft gives its name, and so do the block of an
  // arrowhead and the stroke in it.
  const dimensionStyles = drawing.dimensionStyles ?? [];

  const dimensionStyleByName = new Map(
    dimensionStyles.map((style): [string, { style: DimensionStyle; handle: number }] => [
      autocadFold(style.name),
      { style, handle: named(dimensionStyleHandle(style.name)) },
    ]),
  );

  const dimensionStyleOf = (name: string): { style: DimensionStyle; handle: number } => {
    const found = dimensionStyleByName.get(autocadFold(name));

    if (found === undefined) throw new RangeError(`dimension style ${name} is not defined`);

    return found;
  };

  const arrowheadOf = (style: DimensionStyle): Arrowhead => {
    const name = style.arrowhead ?? "closed-filled";

    if (!isArrowhead(name)) throw new RangeError(`arrowhead ${name} is not one of tsdraft's`);

    return name;
  };

  const arrowheads = [...new Set(dimensionStyles.map(arrowheadOf))].flatMap((arrowhead) => {
    const info: ArrowheadInfo = ARROWHEADS[arrowhead];
    const { block, stroke } = info;

    const handles = arrowheadHandles(arrowhead);

    if (handles === undefined || block === undefined || stroke === undefined) return [];

    return [
      { arrowhead, block, stroke, record: named(handles.record), entity: named(handles.stroke) },
    ];
  });

  const arrowheadRecord = (style: DimensionStyle): number =>
    arrowheads.find((a) => a.arrowhead === arrowheadOf(style))?.record ?? 0;

  // A leader style takes the handle tsdraft gives its name, and so do the leading CAD app's own
  // style
  // `Standard`, which comes with the first, the dictionary that holds them, the block of an
  // arrowhead and each entity in it.
  const leaderStyles = drawing.leaderStyles ?? [];

  const leaderStyleByName = new Map(
    leaderStyles.map((style): [string, { style: LeaderStyle; handle: number }] => [
      autocadFold(style.name),
      { style, handle: named(leaderStyleHandle(style.name)) },
    ]),
  );

  const leaderStyleOf = (name: string): { style: LeaderStyle; handle: number } => {
    const found = leaderStyleByName.get(autocadFold(name));

    if (found === undefined) throw new RangeError(`leader style ${name} is not defined`);

    return found;
  };

  const standardLeaderStyle = named(leaderStyleHandle(STANDARD_LEADER_STYLE_SIZES.name));
  const leaderDictionary = named(leaderStyleDictionaryHandle());

  const leaderArrowheadOf = (style: LeaderStyle): LeaderArrowhead => {
    const name = style.arrowhead ?? DEFAULT_LEADER_ARROWHEAD;

    if (!isLeaderArrowhead(name))
      throw new RangeError(`leader arrowhead ${name} is not one of tsdraft's`);

    return name;
  };

  const leaderArrowheads = [...new Set(leaderStyles.map(leaderArrowheadOf))].flatMap(
    (arrowhead) => {
      const handles = leaderArrowheadHandles(arrowhead);
      const info = leaderArrowheadInfo(arrowhead);

      if (handles === undefined || info?.block === undefined) return [];

      return [
        {
          arrowhead,
          block: info.block,
          strokes: info.strokes ?? [],
          record: named(handles.record),
          entities: handles.strokes.map(named),
        },
      ];
    },
  );

  /** The record of the block a leader style's arrowhead is drawn with, or 0 for none. */
  const leaderArrowheadRecord = (style: LeaderStyle): number =>
    leaderArrowheads.find((a) => a.arrowhead === leaderArrowheadOf(style))?.record ?? 0;

  /** The block an insert places, or undefined for an insert of an xref. */
  const blockOf = (insert: Insert): Block | undefined => {
    const block = blockByName.get(autocadFold(insert.block));

    if (block === undefined && !xrefRecordByName.has(autocadFold(insert.block)))
      throw new RangeError(`block ${insert.block} is not defined`);

    return block;
  };

  // An entity with an id takes its id's handle, and the others count on. An insert's
  // attributes and the object that ends them follow it, and an image's reactor follows the
  // image, with handles from the id when it has one. Blocks come first, as in the DXF.
  const slots = (entities: readonly Entity[]): Slot[] =>
    entities.map((e): Slot => {
      const handle = e.id === undefined ? next() : handleOf(e.id);

      if (e.kind === "image") {
        const reactor = e.id === undefined ? next() : named(imageReactorHandle(e.id.toLowerCase()));

        return { handle, attributes: [], reactor };
      }

      const definitions = e.kind === "insert" ? (blockOf(e)?.attributes ?? []) : [];

      if (definitions.length === 0) return { handle, attributes: [] };
      const { id } = e;

      return {
        handle,
        attributes: definitions.map(({ tag }) =>
          id === undefined ? next() : named(attributeHandle(id, tag)),
        ),
        end: id === undefined ? next() : named(attributesEndHandle(id)),
      };
    });

  /** Counts the handles of what a layout holds: its viewports, then its entities. */
  const take = (sheet: Sheet): void => {
    sheet.viewports = sheet.layout.viewports.map((v) =>
      v.id === undefined ? next() : handleOf(v.id),
    );
    sheet.slots = slots(sheet.layout.entities);
  };

  // tsdraft's DXF holds every layout but the first in its block, before the drawing's blocks,
  // and the first after model space.
  sheets.slice(1).forEach(take);
  const blockSlots = blocks.map((block) => slots(block.entities));
  const entitySlots = slots(drawing.entities);
  const entityHandles = entitySlots.map((slot) => slot.handle);

  if (sheets[0]) take(sheets[0]);
  // The images in the order tsdraft's DXF writes them: the layouts after the first, the blocks,
  // model space, then the first layout. Each file they show is one definition, and the
  // definitions, their dictionary and RASTERVARIABLES take the handles tsdraft gives them.
  const placedImages: { image: Image; slot: Slot }[] = [];
  const placedUnderlays: { underlay: Underlay; slot: Slot }[] = [];

  for (const [entities, taken] of [
    ...sheets.slice(1).map((sheet) => [sheet.layout.entities, sheet.slots] as const),
    ...blocks.map((block, at) => [block.entities, blockSlots[at]!] as const),
    [drawing.entities, entitySlots] as const,
    ...sheets.slice(0, 1).map((sheet) => [sheet.layout.entities, sheet.slots] as const),
  ]) {
    entities.forEach((e, i) => {
      if (e.kind === "image") placedImages.push({ image: e, slot: taken[i]! });

      if (e.kind === "underlay") placedUnderlays.push({ underlay: e, slot: taken[i]! });
    });
  }

  // Each file named in the order the DXF writer names them, so both give a file one name.
  const imageFiles = imageDefinitions(drawingImages(drawing));
  const imageDictionary = named(imageDictionaryHandle());
  const rasterVariables = named(rasterVariablesHandle());
  // A drawing with wipeouts has their variables, and the variable that says whether their frames
  // show in the dictionary of the drawing's variables, each with the handle tsdraft gives it.
  const wipeouts = wipeoutCount(drawing);
  const wipeoutVariables = named(wipeoutVariablesHandle());
  const variableDictionary = named(variableDictionaryHandle());
  const frameVariable = named(wipeoutFrameVariableHandle());
  // Each page the underlays show is one definition, named as the DXF writer names it, and
  // `PDFFRAME` is written where it is not 1, beside `WIPEOUTFRAME`.
  const underlayPages = underlayDefinitions(drawingUnderlays(drawing));
  const underlayDictionary = named(underlayDictionaryHandle());
  const pdfFrame = underlayFrameValue(drawing.underlayFrame);
  const pdfFrameWritten = placedUnderlays.length > 0 && pdfFrame !== 1;
  const pdfFrameVariable = named(underlayFrameVariableHandle());
  const hasVariables = wipeouts > 0 || pdfFrameWritten;
  // The drawing's tables with their pictures, and its table styles, which take the handles tsdraft
  // gives them.
  const tableStyles = drawing.tableStyles ?? [];
  const drawnTables = drawingTables(drawing);
  const tableDictionary = named(tableStyleDictionaryHandle());

  const hasNames =
    namedStyles ||
    drawing.layers.some((layer) => layer.description !== undefined) ||
    tableStyles.length > 0 ||
    wipeouts > 0 ||
    placedImages.length > 0 ||
    placedUnderlays.length > 0 ||
    blocks.length > 0 ||
    xrefs.length > 0 ||
    sheets.length > 0 ||
    dimensionStyles.length > 0 ||
    leaderStyles.length > 0 ||
    scales.length > 0 ||
    drawing.entities.some((e) => e.id !== undefined);

  const handSeed = hasNames ? ID_HANDLE_SEED : seed;
  const blockRecords = blocks.map((block) => named(blockHandle(block.name)));
  const recordOfBlock = new Map(blocks.map((block, i) => [block, blockRecords[i]!]));

  /** The record of the block or the xref an insert places. */
  const recordOf = (insert: Insert): number => {
    const block = blockOf(insert);

    return block ? recordOfBlock.get(block)! : xrefRecordByName.get(autocadFold(insert.block))!;
  };

  // Each block and each xref lists the inserts of it, wherever they are.
  const insertsOf = new Map<number, number[]>(
    [...blockRecords, ...xrefRecords, ...arrowheads.map(({ record }) => record)].map((record) => [
      record,
      [],
    ]),
  );

  // The text style of each dimension style's text, which sets out the picture's text.
  const fonts = new Map(textStyles.map((style) => [autocadFold(style.name), style]));

  const letteringOf = (style: DimensionStyle): TextStyle | undefined =>
    style.textStyle === undefined ? undefined : fonts.get(autocadFold(style.textStyle));

  // The block of each dimension's picture, by the dimension's space and place, with the handles
  // tsdraft's DXF gives it.
  const pictures = new Map<string, PictureBlock>();
  [drawing.entities, ...sheets.map((sheet) => sheet.layout.entities)].forEach((entities, space) => {
    entities.forEach((e, index) => {
      if (!isDimension(e)) return;
      const found = dimensionStyleByName.get(autocadFold(e.style));

      if (found === undefined) return;
      const layout = space === 0 ? undefined : sheets[space - 1]!.layout.name;

      const h = dimensionPictureHandles({
        index,
        ...(e.id !== undefined && { id: e.id }),
        ...(layout !== undefined && { layout }),
      });

      const picture = dimensionPicture(e, found.style, letteringOf(found.style));

      const block: PictureBlock = {
        dimension: e,
        style: found.style,
        picture,
        record: named(h.record),
        // A radial dimension has no extension lines, and its lines take the dimension line's. An
        // ordinate's jogged leader, which has no dimension line, takes its handle for its third.
        lines: [
          ...[...h.extensionLines, h.dimensionLine].slice(0, picture.extensionLines.length),
          ...h.dimensionLines.slice(0, picture.dimensionLines.length),
          ...h.leader.slice(0, picture.leader.length),
        ].map(named),
        arcs: h.dimensionArcs.slice(0, picture.dimensionArcs.length).map(named),
        arrowheads: h.arrowheads.slice(0, picture.arrowheadEntities.length).map(named),
        text: named(h.text),
        below: picture.below === undefined ? undefined : named(h.belowText),
      };

      pictures.set(`${space}/${index}`, block);

      if (picture.arrowheadEntities.some((a) => a.kind === "insert")) {
        insertsOf.get(arrowheadRecord(found.style))?.push(...block.arrowheads);
      }
    });
  });
  // The record of each table's picture lists the table as its insert, and a block in a cell lists
  // the insert of it there.
  const spaceSlots = [entitySlots, ...sheets.map((sheet) => sheet.slots)];
  const tablesHeld = new Map<string, TableHeld>();

  for (const drawn of drawnTables) {
    const { place, space, index, picture } = drawn;
    const record = named(tablePictureHandle(place, "record"));
    const handle = spaceSlots[space]![index]!.handle;
    const part = (name: string) => named(tablePictureHandle(place, name));

    const held: TableHeld = {
      ...drawn,
      handle,
      record,
      fills: picture.fills.map((fill) => part(`fill-${fill.row}-${fill.column}`)),
      lines: picture.lines.map((_, i) => part(`line-${i}`)),
      texts: picture.texts.map((text) => part(`text-${text.row}-${text.column}`)),
      blocks: picture.blocks.map((block) => part(`block-${block.row}-${block.column}`)),
    };

    tablesHeld.set(`${space}/${index}`, held);
    insertsOf.set(record, [handle]);
    picture.blocks.forEach((block, n) => {
      const found = blockByName.get(autocadFold(block.block));

      if (found) insertsOf.get(recordOfBlock.get(found)!)?.push(held.blocks[n]!);
    });
  }

  const containers: [readonly Entity[], readonly Slot[]][] = [
    ...blocks.map((block, at): [readonly Entity[], readonly Slot[]] => [
      block.entities,
      blockSlots[at]!,
    ]),
    [drawing.entities, entitySlots],
    ...sheets.map((sheet): [readonly Entity[], readonly Slot[]] => [
      sheet.layout.entities,
      sheet.slots,
    ]),
  ];

  for (const [entities, taken] of containers) {
    entities.forEach((e, i) => {
      if (e.kind === "insert") insertsOf.get(recordOf(e))!.push(taken[i]!.handle);
    });
  }

  // The leading CAD app takes two spellings of a name as one layer by its own table of letters.
  const layerByName = new Map(layers.map((l, i) => [autocadFold(l.name), layerHandles[i]!]));
  const layerZero = layerByName.get("0");

  if (layerZero === undefined) throw new RangeError('layer "0" is missing');

  const layerOf = (name: string): number => {
    const h = layerByName.get(autocadFold(name));

    if (h === undefined) throw new RangeError(`layer ${name} is not defined`);

    return h;
  };

  // The leading CAD app takes linetype names as it takes layer names.
  const linetypeByName = new Map<string, number>([
    [autocadFold("ByBlock"), ltypeByBlock],
    [autocadFold("ByLayer"), ltypeByLayer],
    [autocadFold("Continuous"), ltypeContinuous],
    ...linetypes.map((t, i): [string, number] => [autocadFold(t.name), linetypeHandles[i]!]),
  ]);

  const linetypeHandle = (name: string): number => {
    const h = linetypeByName.get(autocadFold(name));

    if (h === undefined) throw new RangeError(`linetype ${name} is not defined`);

    return h;
  };

  /** An entity's linetype as its head stores it: by flags for the three built in. */
  const linetypeOf = (e: Plain | Image | Underlay | Wipeout): EntityLinetype => {
    const h = e.linetype === undefined ? ltypeByLayer : linetypeHandle(e.linetype);

    if (h === ltypeByLayer) return { flags: 0 };

    if (h === ltypeByBlock) return { flags: 1 };

    if (h === ltypeContinuous) return { flags: 2 };

    return { flags: 3, handle: h };
  };

  // Text style names are taken as layer names are.
  const textStyleByName = new Map<string, TextStyleRef>([
    [autocadFold("Standard"), { handle: standardStyle }],
    ...textStyles.map((style, i): [string, TextStyleRef] => [
      autocadFold(style.name),
      { handle: textStyleHandles[i]!, style },
    ]),
  ]);

  const patternOf = patternFinder(drawing.patterns);

  const textStyleOf = (style: string | undefined): TextStyleRef => {
    const name = style ?? "Standard";
    const ref = textStyleByName.get(autocadFold(name));

    if (ref === undefined) throw new RangeError(`text style ${name} is not defined`);

    return ref;
  };

  const extents = drawingExtents(
    drawing.entities,
    blocks,
    dimensionStyles,
    leaderStyles,
    drawing.textStyles,
    drawnTables,
  );

  // The model tab's limits: the drawing's own, its extents, or the leading CAD app's default,
  // which an empty model space's extents, held the wrong way round, are too.
  const givenLimits = drawing.modelLimits;
  const emptyModel = extents.min[0]! > extents.max[0]!;

  const modelLimits =
    givenLimits === undefined || (givenLimits === "extents" && emptyModel)
      ? { min: [0, 0], max: [12, 9] }
      : givenLimits === "extents"
        ? { min: extents.min.slice(0, 2), max: extents.max.slice(0, 2) }
        : {
            min: [dxfDouble(givenLimits[0]), dxfDouble(givenLimits[1])],
            max: [dxfDouble(givenLimits[2]), dxfDouble(givenLimits[3])],
          };

  const out = new ObjectStream();

  const tableRecord = (handle: number, table: number, name: string): Rec => ({
    ...objectHead(handle, ownerRef(handle, table)),
    name,
    xrefIndexPlus1: 0,
  });

  const table = (handle: number, entries: readonly number[]): Rec => ({
    ...objectHead(handle, NO_SOFT_POINTER),
    entryCount: entries.length,
    entries: entries.map(softOwner),
  });

  // The named object dictionary. It has to exist and can be empty. A drawing with a layout
  // has the dictionary of its layouts in it.
  const dictionary = (
    handle: number,
    owner: Handle,
    reactors: readonly Handle[],
    entries: readonly (readonly [name: string, handle: number])[],
  ): Rec => ({
    ...objectHead(handle, owner, reactors),
    entryCount: entries.length,
    cloning: 1, // duplicate records: keep existing
    hardOwner: 0,
    names: entries.map(([name]) => dwgText(name)),
    entries: entries.map(([, entry]) => softOwner(entry)),
  });

  out.add(
    rootDictionary,
    S.TYPE.DICTIONARY,
    S.DICTIONARY_FIELDS,
    dictionary(
      rootDictionary,
      NO_SOFT_POINTER,
      [],
      [
        ...(placedImages.length > 0
          ? ([
              [IMAGE_DICTIONARY, imageDictionary],
              [IMAGE_VARIABLES, rasterVariables],
            ] as const)
          : []),
        ...(sheets.length > 0 ? [["ACAD_LAYOUT", layoutDictionary] as const] : []),
        ...(leaderStyles.length > 0 ? [["ACAD_MLEADERSTYLE", leaderDictionary] as const] : []),
        ...(namedStyles ? [["ACAD_PLOTSTYLENAME", plotStyleDictionary] as const] : []),
        ...(placedUnderlays.length > 0 ? [[UNDERLAY_DICTIONARY, underlayDictionary] as const] : []),
        ...(scales.length > 0 ? [[SCALE_LIST_DICTIONARY, scaleDictionary] as const] : []),
        ...(tableStyles.length > 0 ? [["ACAD_TABLESTYLE", tableDictionary] as const] : []),
        ...(wipeouts > 0 ? [["ACAD_WIPEOUT_VARS", wipeoutVariables] as const] : []),
        ...(hasVariables ? [["AcDbVariableDictionary", variableDictionary] as const] : []),
      ],
    ),
  );

  if (sheets.length > 0) {
    out.add(
      layoutDictionary,
      S.TYPE.DICTIONARY,
      S.DICTIONARY_FIELDS,
      dictionary(
        layoutDictionary,
        softPointer(rootDictionary),
        [softPointer(rootDictionary)],
        [["Model", modelLayout], ...sheets.map((s): [string, number] => [s.layout.name, s.object])],
      ),
    );
  }

  // The images' objects: the dictionary of their definitions, a definition for each file, which
  // lists the dictionary and the reactor of each image of it as its reactors, and RASTERVARIABLES,
  // which says whether their frames show.
  const countOf = (kind: Entity["kind"]): number =>
    [drawing.entities, ...sheets.map((sheet) => sheet.layout.entities)]
      .flat()
      .filter((e) => e.kind === kind).length;

  const joggedCount = countOf("jogged-radius-dimension");
  const arcLengthCount = countOf("arc-length-dimension");

  const classNumbers = classNumbersOf({
    leaders: leaderStyles.length > 0,
    images: placedImages.length > 0,
    radial: joggedCount > 0,
    wipeouts: wipeouts > 0,
    arcLength: arcLengthCount > 0,
    tables: tableStyles.length > 0,
    underlays: placedUnderlays.length > 0,
    variables: hasVariables,
    plotStyles: namedStyles,
    scales: scales.length > 0,
  });

  // The scales: `ACAD_SCALELIST`, keyed as the leading CAD app keys its own, and a SCALE for each.
  if (scales.length > 0) {
    const entries = scales.map((scale): [string, number] => [
      scale.name,
      named(scaleHandle(scale.name)),
    ]);

    out.add(
      scaleDictionary,
      S.TYPE.DICTIONARY,
      S.DICTIONARY_FIELDS,
      dictionary(
        scaleDictionary,
        softPointer(rootDictionary),
        [softPointer(rootDictionary)],
        entries.map(([, handle], index): [string, number] => [scaleEntry(index), handle]),
      ),
    );
    const unit = unitScaleIndex(scales);

    entries.forEach(([name, handle], index) => {
      const scale = scales[index]!;
      out.add(handle, classNumbers.SCALE, S.SCALE_FIELDS, {
        ...objectHead(handle, softPointer(scaleDictionary), [softPointer(scaleDictionary)]),
        flags: 0,
        name: dwgText(name),
        paperUnits: dxfDouble(scale.paper),
        drawingUnits: dxfDouble(scale.drawing),
        unitScale: index === unit ? 1 : 0,
      });
    });
  }

  // The dictionary of plot style names, with `Normal` its default, and a placeholder for each.
  if (namedStyles) {
    const styles = plotStyleNames(drawing).map((name): [string, number] => [
      name,
      named(plotStyleHandle(name)),
    ]);

    out.add(plotStyleDictionary, classNumbers.ACDBDICTIONARYWDFLT, DICTIONARY_WITH_DEFAULT_FIELDS, {
      ...dictionary(
        plotStyleDictionary,
        softPointer(rootDictionary),
        [softPointer(rootDictionary)],
        styles,
      ),
      defaultEntry: hardPointer(named(plotStyleHandle(NORMAL_PLOT_STYLE))),
    });

    for (const [, handle] of styles) {
      out.add(handle, EXTRA_TYPE.PLACEHOLDER, PLACEHOLDER_FIELDS, {
        ...objectHead(handle, softPointer(plotStyleDictionary), [softPointer(plotStyleDictionary)]),
      });
    }
  }

  if (placedImages.length > 0) {
    const reactorsOf = new Map<number, Handle[]>();

    for (const { image, slot } of placedImages) {
      const definition = named(imageDefinitionHandle(image.path));
      let reactors = reactorsOf.get(definition);

      if (!reactors) reactorsOf.set(definition, (reactors = []));
      reactors.push(softPointer(slot.reactor!));
    }

    out.add(
      imageDictionary,
      S.TYPE.DICTIONARY,
      S.DICTIONARY_FIELDS,
      dictionary(
        imageDictionary,
        softPointer(rootDictionary),
        [softPointer(rootDictionary)],
        // In the order the leading CAD app saves them: by the name in lower case, a character's
        // code at a time.
        imageFiles
          .map((file) => ({ key: autocadFold(file.name), file }))
          .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
          .map(({ file }): [string, number] => [file.name, named(file.handle)]),
      ),
    );

    for (const file of imageFiles) {
      const handle = named(file.handle);
      const [w, h] = file.pixels;
      const pixelSize = readFifteenDigits(1 / w);
      out.add(handle, classNumbers.IMAGEDEF, S.IMAGEDEF_FIELDS, {
        ...objectHead(handle, ownerRef(handle, imageDictionary), [
          softPointer(imageDictionary),
          ...(reactorsOf.get(handle) ?? []),
        ]),
        classVersion: 0,
        pixels: [w, h],
        path: dwgText(writtenImagePath(file.path)),
        loaded: 1,
        resolutionUnits: 0, // none
        // The leading CAD app's own `-IMAGE` gives a pixel 1 over the width, both ways.
        pixelSize: [pixelSize, pixelSize],
      });
    }

    out.add(rasterVariables, classNumbers.RASTERVARIABLES, S.RASTERVARIABLES_FIELDS, {
      ...objectHead(rasterVariables, softPointer(rootDictionary), [softPointer(rootDictionary)]),
      classVersion: 0,
      frame: drawing.imageFrame === false ? 0 : 1,
      quality: 1, // high
      units: IMAGE_UNITS[drawing.units],
    });
  }

  // The wipeouts' objects: WIPEOUTVARIABLES, and the variable `WIPEOUTFRAME` in the dictionary of
  // the drawing's variables, which is what the CAD app reads of whether their frames show.
  const wipeoutFrame = drawing.wipeoutFrame === false ? 0 : 1;

  if (wipeouts > 0) {
    out.add(wipeoutVariables, classNumbers.WIPEOUTVARIABLES, S.WIPEOUTVARIABLES_FIELDS, {
      ...objectHead(wipeoutVariables, softPointer(rootDictionary), [softPointer(rootDictionary)]),
      frame: wipeoutFrame,
    });
  }

  // The underlays' objects: the dictionary of their pages' definitions, by name as the leading CAD
  // app saves them, and each definition, which lists the dictionary and each underlay of it as its
  // reactors.
  if (placedUnderlays.length > 0) {
    const usersOf = new Map<number, Handle[]>();

    for (const { underlay, slot } of placedUnderlays) {
      const definition = named(underlayDefinitionHandle(underlay.path, pageOf(underlay)));
      let users = usersOf.get(definition);

      if (!users) usersOf.set(definition, (users = []));
      users.push(softPointer(slot.handle));
    }

    out.add(
      underlayDictionary,
      S.TYPE.DICTIONARY,
      S.DICTIONARY_FIELDS,
      dictionary(
        underlayDictionary,
        softPointer(rootDictionary),
        [softPointer(rootDictionary)],
        underlayPages
          .map((page) => ({ key: autocadFold(page.name), page }))
          .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
          .map(({ page }): [string, number] => [page.name, named(page.handle)]),
      ),
    );

    for (const page of underlayPages) {
      const handle = named(page.handle);
      out.add(handle, classNumbers.PDFDEFINITION, S.PDFDEFINITION_FIELDS, {
        ...objectHead(handle, ownerRef(handle, underlayDictionary), [
          softPointer(underlayDictionary),
          ...(usersOf.get(handle) ?? []),
        ]),
        path: dwgText(page.path.replaceAll("/", "\\")),
        page: dwgText(page.page),
      });
    }
  }

  // The dictionary of the drawing's variables: `PDFFRAME` and `WIPEOUTFRAME`, by name, which is
  // what the CAD app reads of whether the frames of underlays and wipeouts show.
  if (hasVariables) {
    const variables: [string, number, number][] = [];

    if (pdfFrameWritten) variables.push(["PDFFRAME", pdfFrameVariable, pdfFrame]);

    if (wipeouts > 0) variables.push(["WIPEOUTFRAME", frameVariable, wipeoutFrame]);

    out.add(
      variableDictionary,
      S.TYPE.DICTIONARY,
      S.DICTIONARY_FIELDS,
      dictionary(
        variableDictionary,
        softPointer(rootDictionary),
        [softPointer(rootDictionary)],
        variables.map(([name, handle]): [string, number] => [name, handle]),
      ),
    );

    for (const [, handle, value] of variables) {
      out.add(handle, classNumbers.DICTIONARYVAR, S.DICTIONARYVAR_FIELDS, {
        ...objectHead(handle, ownerRef(handle, variableDictionary), [
          softPointer(variableDictionary),
        ]),
        schema: 0,
        value: String(value),
      });
    }
  }

  // Block records: model space, paper space, and the drawing's blocks. A block of the drawing is in
  // the drawing's units, has one mark and one handle for each insert of it, and says whether it has
  // attribute definitions (spec 20.4.52).
  const blockRecord = (
    handle: number,
    name: string,
    owned: readonly number[],
    block?: Block,
    layout = 0,
  ): Rec => {
    const inserts = insertsOf.get(handle) ?? [];
    const [x, y] = block?.base ?? [0, 0];

    return {
      ...tableRecord(handle, blockTable, name),
      anonymous: 0,
      hasAttributes: (block?.attributes ?? []).length > 0 ? 1 : 0,
      isXref: 0,
      isOverlaidXref: 0,
      loaded: 0,
      ownedCount: owned.length,
      basePoint: [dxfDouble(x), dxfDouble(y), 0],
      xrefPath: "",
      insertMarks: inserts.map(() => 1),
      description: "",
      previewSize: 0,
      insertUnits: block && block.unitless !== true ? INSUNITS[drawing.units] : 0,
      explodable: 1,
      scaling: 0,
      nullHandle: NO_HARD_POINTER,
      // The leading CAD app accepts a block with no BLOCK and ENDBLK entity.
      blockEntity: hardOwner(0),
      ownedEntities: owned.map(hardOwner),
      endBlock: hardOwner(0),
      inserts: inserts.map(softPointer),
      layout: hardPointer(layout),
    };
  };

  out.add(
    modelSpace,
    S.TYPE.BLOCK_HEADER,
    S.BLOCK_HEADER_FIELDS,
    blockRecord(modelSpace, "*Model_Space", entityHandles, undefined, modelLayout),
  );

  // A drawing with no layout has the empty paper space every drawing has. With layouts, each has a
  // paper space of its own, and every one is named `*Paper_Space` in the file: the leading CAD app
  // numbers them when it loads.
  if (sheets.length === 0) {
    out.add(
      paperSpace,
      S.TYPE.BLOCK_HEADER,
      S.BLOCK_HEADER_FIELDS,
      blockRecord(paperSpace, "*Paper_Space", []),
    );
  }

  for (const sheet of sheets) {
    out.add(
      sheet.record,
      S.TYPE.BLOCK_HEADER,
      S.BLOCK_HEADER_FIELDS,
      blockRecord(
        sheet.record,
        "*Paper_Space",
        [
          sheet.viewport,
          ...sheet.viewports,
          // An insert owns its attributes, so the block lists the insert alone.
          ...sheet.slots.map((slot) => slot.handle),
        ],
        undefined,
        sheet.object,
      ),
    );
  }

  // The paper space of the layout the drawing opens on is the table's own. The others are
  // records of the table like any block.
  const openPaperSpace = sheets[0]?.record ?? paperSpace;

  // The active viewport, with the view tsdraft's DXF gives it, so the file opens on the drawing.
  // The leading CAD app accepts a file without one and then opens at its default view. A decision
  // of the writer keeps it. The other fields are what the leading CAD app holds for the viewport of
  // tsdraft's DXF.
  const view = activeView(
    drawing.entities,
    drawing.textStyles,
    blocks,
    dimensionStyles,
    leaderStyles,
    drawnTables,
  );

  out.add(activeViewport, S.TYPE.VPORT, S.VPORT_FIELDS, {
    ...tableRecord(activeViewport, viewportTable, "*Active"),
    viewHeight: view.height,
    // The file stores the width where DXF has the aspect ratio.
    viewWidth: view.height * view.aspect,
    viewCenter: view.center,
    viewTarget: POINT_ZERO,
    viewDirection: [0, 0, 1],
    viewTwist: 0,
    lensLength: 50,
    frontClip: 0,
    backClip: 0,
    viewModeBit0: 0,
    viewModeBit1: 0,
    viewModeBit2: 0,
    viewModeNotBit4: 1,
    renderMode: 0,
    useDefaultLights: 1,
    defaultLightingType: 1,
    brightness: 0,
    contrast: 0,
    ambientColor: { index: 0, rgb: 0xc2333333, flags: 0 },
    lowerLeft: [0, 0],
    upperRight: [1, 1],
    ucsFollow: 0,
    circleZoom: 1000,
    fastZoom: 1,
    ucsIconBit0: 1,
    ucsIconBit1: 1,
    gridOn: 0,
    gridSpacing: [0.5, 0.5],
    snapOn: 0,
    snapStyle: 0,
    snapIsoPair: 0,
    snapRotation: 0,
    snapBase: [0, 0],
    snapSpacing: [0.5, 0.5],
    unknownBit: 0,
    ucsPerViewport: 1,
    ucsOrigin: POINT_ZERO,
    ucsXAxis: [1, 0, 0],
    ucsYAxis: [0, 1, 0],
    ucsElevation: 0,
    ucsOrthoType: 0,
    gridFlags: 3,
    gridMajor: 5,
    xrefBlock: NO_HARD_POINTER,
    background: NO_SOFT_POINTER,
    visualStyle: NO_HARD_POINTER,
    sun: hardOwner(0),
    namedUcs: NO_HARD_POINTER,
    baseUcs: NO_HARD_POINTER,
  });
  out.add(
    viewportTable,
    S.TYPE.VPORT_CONTROL,
    S.VPORT_CONTROL_FIELDS,
    table(viewportTable, [activeViewport]),
  );

  // Linetypes. A dash stores the fields of a complex linetype's shape too, which a plain dash
  // leaves at these values.
  const markStyle = (m: LinetypeMark): number => {
    if (!("glyph" in m)) return textStyleOf(m.style).handle;

    return shxStyles[[...shxKeys.keys()].indexOf(shxFileKey(m.file))]!;
  };

  const linetype = (
    handle: number,
    name: string,
    description: string,
    pattern: readonly number[] = [],
    marks: readonly LinetypeMark[] = [],
  ): Rec => {
    const lengths = pattern.map(dxfDouble);
    const markAt = (i: number) => marks.find((m) => m.after === i);
    // The texts in UTF-16, each ending in a 0, one after another from the start of the text area. A
    // dash of text holds where its text starts, in 16-bit units, as its shape number.
    const units: number[] = [];

    const dashes = lengths.map((length, i) => {
      const m = markAt(i);

      if (m === undefined) {
        return {
          length,
          glyphNumber: 0,
          offsetX: 0,
          offsetY: 0,
          scale: 1,
          rotation: 0,
          elementFlags: 0,
        };
      }

      const text = "text" in m;
      const start = units.length;

      if (text) for (let c = 0; c <= m.text.length; c++) units.push(m.text.charCodeAt(c) || 0);
      const orient = m.orient ?? "relative";

      return {
        length,
        glyphNumber: "text" in m ? start : m.glyph,
        offsetX: dxfDouble(m.offset?.[0] ?? 0),
        offsetY: dxfDouble(m.offset?.[1] ?? 0),
        scale: dxfDouble(text ? m.height : m.scale),
        rotation: radians(m.rotation ?? 0),
        // The DXF's group 74: 2 a text, 4 a shape, 1 turned from the X axis, 8 kept upright.
        elementFlags:
          (text ? 2 : 4) | (orient === "absolute" ? 1 : 0) | (orient === "upright" ? 8 : 0),
      };
    });

    return {
      ...tableRecord(handle, linetypeTable, name),
      description: dwgText(description),
      // The length tsdraft's DXF gives in group 40: the sum of the printed lengths, unsigned.
      patternLength: dxfDouble(pattern.reduce((sum, length) => sum + Math.abs(round6(length)), 0)),
      alignment: 65, // "A"
      dashCount: lengths.length,
      dashes,
      textArea: dashes.some((d) => (d.elementFlags & 2) !== 0)
        ? Array.from({ length: 512 }, (_, b) => ((units[b >> 1] ?? 0) >> ((b & 1) * 8)) & 0xff)
        : [],
      xrefBlock: NO_HARD_POINTER,
      shxFiles: lengths.map((_, i) => {
        const m = markAt(i);

        return m === undefined ? NO_HARD_POINTER : hardPointer(markStyle(m));
      }),
    };
  };

  out.add(ltypeByBlock, S.TYPE.LTYPE, S.LTYPE_FIELDS, linetype(ltypeByBlock, "ByBlock", ""));
  out.add(ltypeByLayer, S.TYPE.LTYPE, S.LTYPE_FIELDS, linetype(ltypeByLayer, "ByLayer", ""));
  out.add(
    ltypeContinuous,
    S.TYPE.LTYPE,
    S.LTYPE_FIELDS,
    linetype(ltypeContinuous, "Continuous", drawing.continuousDescription ?? "Solid line"),
  );
  linetypes.forEach((t, i) => {
    const handle = linetypeHandles[i]!;
    out.add(
      handle,
      S.TYPE.LTYPE,
      S.LTYPE_FIELDS,
      linetype(handle, t.name, t.description, t.pattern, t.marks),
    );
  });
  out.add(linetypeTable, S.TYPE.LTYPE_CONTROL, S.LTYPE_CONTROL_FIELDS, {
    ...table(linetypeTable, [ltypeContinuous, ...linetypeHandles]),
    byBlock: hardOwner(ltypeByBlock),
    byLayer: hardOwner(ltypeByLayer),
  });

  // Layers.
  layers.forEach((layer, i) => {
    const handle = layerHandles[i]!;
    out.add(handle, S.TYPE.LAYER, S.LAYER_FIELDS, {
      ...tableRecord(handle, layerTable, layer.name),
      // Its description, in the extended data of the leading CAD app's layer standards.
      ...(layer.description !== undefined && {
        eed: [layerDescriptionData(descriptionAppId, layer.description)],
      }),
      // The dependent bit and the block the layer belongs to. VISRETAIN is 1 in the header.
      ...(layer.xref && { xrefIndexPlus1: 0x100 }),
      values: layerValues(layer),
      // A layer that is off keeps its color here, where DXF negates it.
      color: aciColor(layer.color),
      xrefBlock: layer.xref
        ? hardPointer(xrefRecordByName.get(autocadFold(layer.xref))!)
        : NO_HARD_POINTER,
      plotStyle: namedStyles
        ? hardPointer(named(plotStyleHandle(layer.plotStyle ?? NORMAL_PLOT_STYLE)))
        : NO_HARD_POINTER,
      material: NO_HARD_POINTER,
      linetype: hardPointer(linetypeHandle(layer.linetype ?? "Continuous")),
      unknownHandle: NO_HARD_POINTER,
    });
  });
  out.add(
    layerTable,
    S.TYPE.LAYER_CONTROL,
    S.LAYER_CONTROL_FIELDS,
    table(layerTable, layerHandles),
  );

  // The text styles. A style of no fixed height has 0, so each text keeps its height.
  const textStyle = (
    handle: number,
    name: string,
    fontName: string,
    widthFactor: number,
    obliqueAngle: number,
    fixedHeight = 0,
  ): Rec => ({
    ...tableRecord(handle, styleTable, name),
    vertical: 0,
    shxFile: 0,
    fixedHeight: dxfDouble(fixedHeight),
    widthFactor: dxfDouble(widthFactor),
    // The leading CAD app holds a style's slant to the left as the angle a full turn on, which is
    // what it makes of a negative angle in tsdraft's DXF. A text keeps the negative angle.
    oblique: radians(obliqueAngle < 0 ? obliqueAngle + 360 : obliqueAngle),
    generation: 0,
    lastHeight: fixedHeight > 0 ? dxfDouble(fixedHeight) : 0.2,
    fontName,
    bigFontName: "",
    xrefBlock: NO_HARD_POINTER,
  });

  out.add(
    standardStyle,
    S.TYPE.STYLE,
    S.STYLE_FIELDS,
    textStyle(standardStyle, "Standard", "txt", 1, 0),
  );
  textStyles.forEach((style, i) => {
    const handle = textStyleHandles[i]!;
    const font = fontOf(style, drawing.fonts);

    const rec = textStyle(
      handle,
      style.name,
      dwgText(font.file),
      style.widthFactor ?? 1,
      style.obliqueAngle ?? 0,
      style.height ?? 0,
    );

    if (isFace(font)) {
      rec.eed = [typefaceData(acadAppId, font.family, storedPitchAndFamily(font))];
    } else if (font.pitchAndFamily !== undefined) {
      rec.eed = [typefaceData(acadAppId, style.font, font.pitchAndFamily)];
    }

    out.add(handle, S.TYPE.STYLE, S.STYLE_FIELDS, rec);
  });
  // A shape file is a style with no name that holds it.
  shxFiles.forEach((file, i) => {
    const handle = shxStyles[i]!;
    out.add(handle, S.TYPE.STYLE, S.STYLE_FIELDS, {
      ...textStyle(handle, "", dwgText(file), 1, 0),
      shxFile: 1,
    });
  });
  out.add(
    styleTable,
    S.TYPE.STYLE_CONTROL,
    S.STYLE_CONTROL_FIELDS,
    table(styleTable, [standardStyle, ...textStyleHandles, ...shxStyles]),
  );
  out.add(viewTable, S.TYPE.VIEW_CONTROL, S.VIEW_CONTROL_FIELDS, table(viewTable, []));
  out.add(ucsTable, S.TYPE.UCS_CONTROL, S.UCS_CONTROL_FIELDS, table(ucsTable, []));
  out.add(acadAppId, S.TYPE.APPID, S.APPID_FIELDS, {
    ...tableRecord(acadAppId, appIdTable, "ACAD"),
    unknown: 0,
    xrefBlock: NO_HARD_POINTER,
  });
  const described = layers.some((layer) => layer.description !== undefined);

  if (described) {
    out.add(descriptionAppId, S.TYPE.APPID, S.APPID_FIELDS, {
      ...tableRecord(descriptionAppId, appIdTable, LAYER_DESCRIPTION_APPLICATION),
      unknown: 0,
      xrefBlock: NO_HARD_POINTER,
    });
  }

  out.add(
    appIdTable,
    S.TYPE.APPID_CONTROL,
    S.APPID_CONTROL_FIELDS,
    table(appIdTable, described ? [acadAppId, descriptionAppId] : [acadAppId]),
  );
  // The dimension styles. A style holds every dimension variable: the ones tsdraft sets, and the
  // rest at the value the header has for it. The table lists its styles a second time, as hard
  // pointers. A style names each dimension that uses it as a reactor, as the leading CAD app's own
  // file does: read from a DXF, the leading CAD app adds them itself.
  const dimensionsOf = new Map<number, Handle[]>();

  for (const [entities, taken] of [
    [drawing.entities, entitySlots] as const,
    ...sheets.map((sheet) => [sheet.layout.entities, sheet.slots] as const),
  ]) {
    entities.forEach((e, i) => {
      if (!isDimension(e)) return;
      const { handle } = dimensionStyleOf(e.style);
      let dimensions = dimensionsOf.get(handle);

      if (!dimensions) dimensionsOf.set(handle, (dimensions = []));
      dimensions.push(softPointer(taken[i]!.handle));
    });
  }

  /** `DIMFRAC` for each way a style writes a fraction of an inch. */
  const FRACTION_CODES = { stacked: 0, diagonal: 1, inline: 2 } as const;
  /** `DIMAUNIT` by its place, and `DIMAZIN` for the zeros an angle leaves out. */
  const ANGLE_UNITS = ["degrees", "degrees-minutes-seconds", "grads", "radians"];
  const ANGLE_ZEROS = { leading: 1, trailing: 2, both: 3 } as const;

  /** A style's lineweight as the file holds it: -1 ByLayer, -2 ByBlock, or hundredths of a millimetre. */
  const styleWeight = (weight: number | StyleWeight | undefined): number | undefined =>
    weight === undefined || weight === "ByBlock"
      ? undefined
      : weight === "ByLayer"
        ? -1
        : Math.round(weight * 100);

  /**
   * Every dimension variable a style holds, with its text style and arrowhead's block: the ones
   * tsdraft sets, and the rest at the value the header has for it. The header holds the current
   * style's.
   */
  const dimensionVariables = (style: DimensionStyle): Rec => {
    const prefix = style.prefix ?? "";
    const suffix = style.suffix ?? "";
    const tick = arrowheadRecord(style);
    const architectural = style.units === "architectural";
    const dimensionWeight = styleWeight(style.dimensionLineweight);
    const extensionWeight = styleWeight(style.extensionLineweight);

    return {
      ...Object.fromEntries(S.DIMSTYLE_VARIABLES.map((name) => [name, HEADER_DEFAULTS[name]!])),
      DIMPOST: prefix === "" && suffix === "" ? "" : dwgText(`${prefix}<>${suffix}`),
      DIMSCALE: dxfDouble(style.scale ?? 1),
      DIMASZ: dxfDouble(style.arrowSize),
      DIMEXO: dxfDouble(style.extensionOffset),
      DIMEXE: dxfDouble(style.extensionBeyond),
      // With a tick, the dimension line runs past each extension line, one arrow size unless the
      // style says otherwise.
      DIMDLE: tick === 0 ? 0 : dxfDouble(style.lineExtension ?? style.arrowSize),
      DIMTIH: 0,
      DIMTOH: 0,
      // Above the dimension line, or centered in a break of it.
      DIMTAD: style.textPlacement === "centered" ? 0 : 1,
      DIMZIN: architectural
        ? FEET_INCH_ZEROS[style.feetInchZeros ?? "inches"]
        : ZERO_SUPPRESSION[style.suppressZeros ?? "none"],
      DIMTXT: dxfDouble(style.textHeight),
      DIMLFAC: dxfDouble(style.measurementScale ?? 1),
      ...(style.fractionScale !== undefined && { DIMTFAC: dxfDouble(style.fractionScale) }),
      DIMGAP: dxfDouble(style.textGap),
      DIMTOFL: 1,
      DIMTIX: (style.textFit ?? "inside") === "inside" ? 1 : 0,
      DIMDEC: style.precision,
      // Architectural units with the fraction stacked across, diagonally or on the line, as 1 7/16.
      ...(architectural && { DIMFRAC: FRACTION_CODES[style.fraction ?? "inline"] }),
      DIMLUNIT: architectural ? 4 : 2,
      DIMDSEP: 46,
      DIMTMOVE: DIMENSION_TEXT_MOVES.indexOf(dimensionTextMove(style)),
      // An angle's units, precision and zeros, which only an angular dimension writes.
      ...(style.angleUnits !== undefined &&
        style.angleUnits !== "degrees" && { DIMAUNIT: ANGLE_UNITS.indexOf(style.angleUnits) }),
      ...(style.anglePrecision && { DIMADEC: style.anglePrecision }),
      ...(style.suppressAngleZeros !== undefined && {
        DIMAZIN: ANGLE_ZEROS[style.suppressAngleZeros],
      }),
      // Where an arc length dimension draws the arc symbol: before its text, above it, or nowhere.
      ...(style.arcSymbol !== undefined &&
        style.arcSymbol !== "before" && { DIMARCSYM: style.arcSymbol === "above" ? 1 : 2 }),
      ...(dimensionWeight !== undefined && { DIMLWD: dimensionWeight }),
      ...(extensionWeight !== undefined && { DIMLWE: extensionWeight }),
      // The parts' colors ByLayer, where ByBlock is the default.
      ...(style.dimensionLineColor === "ByLayer" && { DIMCLRD: COLOR_BY_LAYER }),
      ...(style.extensionLineColor === "ByLayer" && { DIMCLRE: COLOR_BY_LAYER }),
      ...(style.textColor === "ByLayer" && { DIMCLRT: COLOR_BY_LAYER }),
      // Sizes only the leading CAD app's own commands read.
      ...(style.centerMark !== undefined && { DIMCEN: dxfDouble(style.centerMark) }),
      ...(style.baselineSpacing !== undefined && { DIMDLI: dxfDouble(style.baselineSpacing) }),
      ...(style.fixedExtensionLength !== undefined && {
        DIMFXL: dxfDouble(style.fixedExtensionLength),
      }),
      // A mask behind the text: the background, or DIMTFILLCLR.
      ...dimensionMaskVariables(style),
      DIMTXSTY: hardPointer(textStyleOf(style.textStyle).handle),
      DIMLDRBLK: NO_HARD_POINTER,
      DIMBLK: hardPointer(tick),
      DIMBLK1: NO_HARD_POINTER,
      DIMBLK2: NO_HARD_POINTER,
      DIMLTYPE: NO_HARD_POINTER,
      DIMLTEX1: NO_HARD_POINTER,
      DIMLTEX2: NO_HARD_POINTER,
    };
  };

  for (const { style, handle } of dimensionStyleByName.values()) {
    out.add(handle, S.TYPE.DIMSTYLE, S.DIMSTYLE_FIELDS, {
      ...tableRecord(handle, dimStyleTable, style.name),
      ...objectHead(handle, ownerRef(handle, dimStyleTable), dimensionsOf.get(handle)),
      ...dimensionVariables(style),
      unknownBit: 0,
      xrefBlock: NO_HARD_POINTER,
    });
  }

  const dimensionStyleHandles = [...dimensionStyleByName.values()].map(({ handle }) => handle);

  if (dimensionStyleHandles.length > 0) {
    dimensionStyleHandles.unshift(standardDimensionStyle);
    // A style of the drawing may give Standard its values.
    const asStandard = dimensionStyles.find((style) => style.asStandard === true);
    out.add(standardDimensionStyle, S.TYPE.DIMSTYLE, S.DIMSTYLE_FIELDS, {
      ...tableRecord(standardDimensionStyle, dimStyleTable, "Standard"),
      ...(asStandard === undefined
        ? {
            ...Object.fromEntries(
              S.DIMSTYLE_VARIABLES.map((name) => [name, HEADER_DEFAULTS[name]!]),
            ),
            DIMTXSTY: hardPointer(standardStyle),
            DIMLDRBLK: NO_HARD_POINTER,
            DIMBLK: NO_HARD_POINTER,
            DIMBLK1: NO_HARD_POINTER,
            DIMBLK2: NO_HARD_POINTER,
            DIMLTYPE: NO_HARD_POINTER,
            DIMLTEX1: NO_HARD_POINTER,
            DIMLTEX2: NO_HARD_POINTER,
          }
        : dimensionVariables(asStandard)),
      unknownBit: 0,
      xrefBlock: NO_HARD_POINTER,
    });
  }

  out.add(dimStyleTable, S.TYPE.DIMSTYLE_CONTROL, S.DIMSTYLE_CONTROL_FIELDS, {
    ...table(dimStyleTable, dimensionStyleHandles),
    pointerCount: dimensionStyleHandles.length,
    pointers: dimensionStyleHandles.map(hardPointer),
  });
  // The leader styles: the leading CAD app's own `Standard` and the drawing's, in a dictionary of
  // the named object dictionary. A style holds its sizes times its scale, and lists each leader
  // that uses it as a reactor, as the leading CAD app's own file does.
  const leadersOf = new Map<number, Handle[]>();

  for (const [entities, taken] of [
    [drawing.entities, entitySlots] as const,
    ...sheets.map((sheet) => [sheet.layout.entities, sheet.slots] as const),
  ]) {
    entities.forEach((e, i) => {
      if (e.kind !== "leader") return;
      const { handle } = leaderStyleOf(e.style);
      let leaders = leadersOf.get(handle);

      if (!leaders) leadersOf.set(handle, (leaders = []));
      leaders.push(softPointer(taken[i]!.handle));
    });
  }

  if (leaderStyles.length > 0) {
    // A style of the drawing may give Standard its values.
    const asStandard = leaderStyles.find((style) => style.asStandard === true);

    const styles: { style: LeaderStyle; handle: number }[] = [
      {
        style:
          asStandard === undefined
            ? STANDARD_LEADER_STYLE_SIZES
            : { ...asStandard, name: STANDARD_LEADER_STYLE_SIZES.name },
        handle: standardLeaderStyle,
      },
      ...leaderStyleByName.values(),
    ];

    out.add(
      leaderDictionary,
      S.TYPE.DICTIONARY,
      S.DICTIONARY_FIELDS,
      dictionary(
        leaderDictionary,
        softPointer(rootDictionary),
        [softPointer(rootDictionary)],
        styles.map(({ style, handle }): [string, number] => [style.name, handle]),
      ),
    );

    for (const { style, handle } of styles) {
      const sizes = leaderSizes({}, style);
      const scale = dxfDouble(style.scale ?? 1);
      const attachment = attachmentCode(leaderAttachment({}, style));
      const vertical = verticalAttachmentCode(leaderVerticalAttachment({}, style));

      // The style's block as the drawing names it, whose record's handle comes from that name.
      const styleBlock =
        style.block === undefined ? undefined : blockByName.get(autocadFold(style.block))?.name;

      out.add(handle, LEADER_CLASS.MLEADERSTYLE, S.MLEADERSTYLE_FIELDS, {
        ...objectHead(handle, ownerRef(handle, leaderDictionary), [
          softPointer(leaderDictionary),
          ...(leadersOf.get(handle) ?? []),
        ]),
        version: 2,
        contentType: styleBlock === undefined ? 2 : 1, // a text, or a block
        drawOrder: 1, // the leader first
        leaderOrder: 0, // from its arrowhead
        maxPoints: 2,
        firstAngle: 0,
        secondAngle: 0,
        leaderType: style.shaft === "curved" ? 2 : 1, // straight, or curves
        leaderColor: style.lineColor === "ByLayer" ? COLOR_BY_LAYER : COLOR_BY_BLOCK,
        leaderLinetype: hardPointer(ltypeByBlock),
        leaderLineweight: styleWeight(style.lineweight) ?? LEADER_LINEWEIGHT_BY_BLOCK,
        landingEnabled: 1,
        landingGap: dxfDouble(sizes.gap),
        doglegEnabled: 1,
        doglegLength: dxfDouble(sizes.landing),
        description: "",
        // The closed filled arrowhead is the leading CAD app's default, which the style names by no
        // block.
        arrowhead: hardPointer(leaderArrowheadRecord(style)),
        arrowSize: dxfDouble(sizes.arrowSize),
        textDefault: "",
        textStyle: hardPointer(textStyleOf(style.textStyle).handle),
        leftAttachment: attachment,
        rightAttachment: attachment,
        textAngleType: 1, // level
        textAlignment: 0,
        textColor: style.textColor === "ByLayer" ? COLOR_BY_LAYER : COLOR_BY_BLOCK,
        textHeight: dxfDouble(sizes.textHeight),
        textFrame: style.frame === true ? 1 : 0,
        alwaysAlignLeft: 0,
        alignSpace: dxfDouble((style.alignSpace ?? 0.18) * scale),
        block:
          styleBlock === undefined ? NO_HARD_POINTER : hardPointer(named(blockHandle(styleBlock))),
        blockColor: COLOR_BY_BLOCK,
        blockScale: Array(3).fill(dxfDouble(style.blockScale ?? 1)),
        blockScaleEnabled: 1,
        blockRotation: 0,
        blockRotationEnabled: 1,
        blockConnection: style.blockConnection === "insertion" ? 1 : 0,
        scale: 1,
        annotative: 0,
        propertyChanged: 0,
        breakSize: dxfDouble((style.breakGap ?? 0.125) * scale),
        // The landing meets the note at its side, or at its top or bottom.
        attachmentDirection: style.direction === "vertical" ? 1 : 0,
        topAttachment: vertical,
        bottomAttachment: vertical,
        extendToText: 0,
      });
    }
  }

  // The table styles: the leading CAD app's own `Standard` and the drawing's, in a dictionary of
  // the named object dictionary. A style lists each table that names it as a reactor, or a change
  // to the style never reaches the table.
  if (tableStyles.length > 0) {
    const styles = [STANDARD_TABLE_STYLE_SIZES, ...tableStyles];
    const tablesOf = new Map<string, Handle[]>();

    for (const { style, handle } of tablesHeld.values()) {
      const key = autocadFold(style.name);
      let tables = tablesOf.get(key);

      if (!tables) tablesOf.set(key, (tables = []));
      tables.push(softPointer(handle));
    }

    out.add(
      tableDictionary,
      S.TYPE.DICTIONARY,
      S.DICTIONARY_FIELDS,
      dictionary(
        tableDictionary,
        softPointer(rootDictionary),
        [softPointer(rootDictionary)],
        styles.map((style): [string, number] => [
          style.name,
          named(validTableStyleHandle(style.name)),
        ]),
      ),
    );

    for (const style of styles) {
      const handle = named(validTableStyleHandle(style.name));
      out.add(handle, classNumbers.TABLESTYLE, S.TABLESTYLE_FIELDS, {
        ...objectHead(handle, ownerRef(handle, tableDictionary), [
          softPointer(tableDictionary),
          ...(tablesOf.get(autocadFold(style.name)) ?? []),
        ]),
        ...tableStyleData(style, (name) => textStyleOf(name).handle),
      });
    }
  }

  out.add(blockTable, S.TYPE.BLOCK_CONTROL, S.BLOCK_CONTROL_FIELDS, {
    ...table(blockTable, [
      ...sheets.slice(1).map((sheet) => sheet.record),
      ...blockRecords,
      ...xrefRecords,
      ...arrowheads.map(({ record }) => record),
      ...leaderArrowheads.map(({ record }) => record),
      ...[...pictures.values()].map(({ record }) => record),
      ...[...tablesHeld.values()].map(({ record }) => record),
    ]),
    modelSpace: hardOwner(modelSpace),
    paperSpace: hardOwner(openPaperSpace),
  });

  const BY_LAYER: EntityLinetype = { flags: 0 };

  /**
   * A leader as a multileader with one leader root, a leader line for each shaft and the numbers
   * tsdraft's `leaderPicture` works out, as tsdraft's DXF writes them.
   */
  const leaderRecord = (e: Leader, handle: number, layer: number, owner: Owner): Rec => {
    const { style, handle: styleHandle } = leaderStyleOf(e.style);
    const noteStyle = e.textStyle ?? style.textStyle;
    const { handle: textStyle, style: lettered } = textStyleOf(noteStyle);
    const picture = leaderPicture(e, style, lettered, (name) => blockByName.get(autocadFold(name)));
    const { sizes } = picture;
    const content = picture.block;
    const contentBlock = content && blockByName.get(autocadFold(content.block));
    const byInsertion = style.blockConnection === "insertion" ? 1 : 0;
    const attachment = attachmentCode(picture.attachment);
    const vertical = verticalAttachmentCode(picture.verticalAttachment);
    const left = picture.side === "left";
    // A block in place of the note keeps a note's default alignment.
    const align = content !== undefined ? 0 : picture.noteAttachment === 2 ? 1 : left ? 2 : 0;
    const mask = picture.mask;
    const maskColor = mask?.color;
    const xyz = (p: readonly [number, number]): number[] => [dxfDouble(p[0]), dxfDouble(p[1]), 0];
    const arrowhead = hardPointer(leaderArrowheadRecord(style));

    return {
      ...entityHead(
        handle,
        layer,
        BY_LAYER,
        lineweightIndex(undefined),
        owner,
        e.color,
        e.transparency,
      ),
      version: 2,
      context: {
        rootCount: picture.farConnection === undefined ? 1 : 2,
        roots: [
          {
            contentValid: 1,
            unknownBit: 1,
            connection: xyz(picture.connection),
            direction: [picture.direction, 0, 0],
            breakCount: 0,
            breaks: [],
            index: 0,
            landing: dxfDouble(sizes.landing),
            lineCount: e.shafts.length,
            // Each line holds properties of its own, which its overrides of 0 leave unused.
            lines: e.shafts.map((shaft, i) => ({
              pointCount: shaft.length,
              points: shaft.map(xyz),
              breakCount: 0,
              breaks: [],
              index: i,
              leaderType: 1,
              color: COLOR_BY_BLOCK,
              linetype: NO_HARD_POINTER,
              lineweight: LEADER_LINEWEIGHT_BY_BLOCK,
              arrowSize: 0,
              arrowhead: NO_HARD_POINTER,
              overrides: 0,
            })),
            attachmentDirection: picture.vertical ? 1 : 0,
          },
          // A second root on the note's far side, its lines numbered on from the first root's.
          ...(picture.farConnection === undefined
            ? []
            : [
                {
                  contentValid: 1,
                  unknownBit: 1,
                  connection: xyz(picture.farConnection),
                  direction: [picture.farDirection ?? -picture.direction, 0, 0],
                  breakCount: 0,
                  breaks: [],
                  index: 1,
                  landing: dxfDouble(sizes.landing),
                  lineCount: (e.farShafts ?? []).length,
                  lines: (e.farShafts ?? []).map((shaft, j) => ({
                    pointCount: shaft.length,
                    points: shaft.map(xyz),
                    breakCount: 0,
                    breaks: [],
                    index: e.shafts.length + j,
                    leaderType: 1,
                    color: COLOR_BY_BLOCK,
                    linetype: NO_HARD_POINTER,
                    lineweight: LEADER_LINEWEIGHT_BY_BLOCK,
                    arrowSize: 0,
                    arrowhead: NO_HARD_POINTER,
                    overrides: 0,
                  })),
                  attachmentDirection: picture.vertical ? 1 : 0,
                },
              ]),
        ],
        scale: 1,
        contentBase: xyz(picture.contentBase),
        textHeight: dxfDouble(sizes.textHeight),
        arrowSize: dxfDouble(sizes.arrowSize),
        landingGap: dxfDouble(sizes.gap),
        leftAttachment: attachment,
        rightAttachment: attachment,
        textAlign: align, // justified left, centered or right
        attachmentType: content === undefined ? 0 : byInsertion,
        hasText: content === undefined ? 1 : 0,
        // A block in place of the note, where it is placed, and the matrix that places it.
        ...(content !== undefined &&
          (() => {
            const scale = content.scale?.[0] ?? 1;
            const [x, y] = [dxfDouble(content.at[0]), dxfDouble(content.at[1])];

            return {
              hasBlock: 1,
              block: hardPointer(named(blockHandle(content.block))),
              blockNormal: [0, 0, 1],
              blockLocation: [x, y, 0],
              blockScale: [scale, scale, scale],
              blockRotation: 0,
              blockColor: COLOR_BY_LAYER,
              blockMatrix: [scale, 0, 0, x, 0, scale, 0, y, 0, 0, scale, 0, 0, 0, 0, 1],
            };
          })()),
        // What only a note holds.
        ...(content === undefined && {
          text: dwgText(picture.note.value),
          normal: [0, 0, 1],
          textStyle: hardPointer(textStyle),
          location: xyz(picture.location),
          direction: [1, 0, 0],
          rotation: 0,
          boundaryWidth: dxfDouble(picture.note.width ?? 0), // the width it wraps at
          boundaryHeight: 0,
          lineSpacingFactor: 1,
          lineSpacingStyle: 1, // at least as set
          // The note's color, the leader's own.
          textColor: { index: 0, rgb: heldColor(e.color) >>> 0, flags: 0 },
          alignment: picture.noteAttachment, // held by its top left, top center or top right
          flow: 5,
          // A mask in the drawing's background, or in a color of its own.
          backgroundColor:
            maskColor === undefined || maskColor === 256
              ? COLOR_BY_LAYER
              : { index: maskColor, rgb: (0xc3000000 | maskColor) >>> 0, flags: 0 },
          backgroundScale: mask?.factor ?? 0,
          backgroundTransparency: 0,
          backgroundFill: mask !== undefined && maskColor === undefined ? 1 : 0,
          backgroundMask: mask === undefined ? 0 : 1,
          columnType: 0,
          autoHeight: 0,
          columnWidth: 0,
          columnGutter: 0,
          columnFlowReversed: 0,
          columnSizeCount: 0,
          columnSizes: [],
          wordBreak: 0,
          unknownBit: 0,
        }),
        // The plane the leader is drawn in, from the first tip, as the leading CAD app's MLEADER
        // sets it.
        base: xyz(e.shafts[0]![0]!),
        baseDirection: [1, 0, 0],
        baseVertical: [0, 1, 0],
        normalReversed: 0,
        topAttachment: vertical,
        bottomAttachment: vertical,
      },
      style: hardPointer(styleHandle),
      overrides: leaderOwnFlags(e, style),
      leaderType: picture.curved ? 2 : 1, // straight, or curves
      leaderColor: COLOR_BY_BLOCK,
      leaderLinetype: hardPointer(ltypeByBlock),
      leaderLineweight: LEADER_LINEWEIGHT_BY_BLOCK,
      landingEnabled: 1,
      doglegEnabled: 1,
      doglegLength: dxfDouble(sizes.landing),
      arrowhead,
      arrowSize: dxfDouble(sizes.arrowSize),
      contentType: content === undefined ? 2 : 1, // a text, or a block
      textStyle: hardPointer(textStyle),
      leftAttachment: attachment,
      rightAttachment: attachment,
      textAngleType: 1, // level
      textAlignment: content === undefined && left ? 2 : 0,
      textColor: COLOR_BY_BLOCK,
      textFrame: picture.frame === undefined ? 0 : 1,
      block:
        content === undefined ? NO_HARD_POINTER : hardPointer(named(blockHandle(content.block))),
      blockColor: COLOR_BY_BLOCK,
      blockScale: [1, 1, 1],
      blockRotation: 0,
      blockConnection: content === undefined ? 0 : byInsertion,
      annotative: 0,
      // Each attribute of a block in place of the note, by its definition, and its value.
      unknownCount: content === undefined ? 0 : (contentBlock?.attributes ?? []).length,
      labels: (content === undefined ? [] : (contentBlock?.attributes ?? [])).map((d, i) => ({
        definition: hardPointer(named(attributeDefinitionHandle(contentBlock!.name, d.tag))),
        text: dwgText(content!.attributes?.[d.tag] ?? d.value),
        index: i + 1,
        width: 0,
      })),
      textDirectionNegative: 0,
      ipeAlign: 0,
      justification:
        content === undefined ? noteAttachmentPoint(picture.side, e.width !== undefined) : 1,
      scale: 1,
      attachmentDirection: picture.vertical ? 1 : 0,
      topAttachment: vertical,
      bottomAttachment: vertical,
      extendToText: 0,
    };
  };

  /**
   * An image as the leading CAD app holds it from tsdraft's DXF: its corner as written, the vectors
   * of one pixel and its clip in pixels, each to 15 digits, shown with the frame, clipped when it
   * has a clip, and transparent when it says so.
   */
  const imageRecord = (
    e: Image,
    handle: number,
    reactor: number,
    layer: number,
    owner: Owner,
  ): Rec => {
    const [u, v] = imageVectors(e);

    const vector = (p: readonly [number, number]): number[] => [
      readFifteenDigits(p[0]),
      readFifteenDigits(p[1]),
      0,
    ];

    const clip = imageClip(e);
    // A DWG holds a polygon without its first point again at its end, which a DXF holds.
    const held = clip.type === 1 ? clip.points : clip.points.slice(0, -1);
    const points = held.map((p) => p.map(readFifteenDigits));

    return {
      ...entityHead(
        handle,
        layer,
        linetypeOf(e),
        lineweightIndex(e.lineweight),
        owner,
        e.color,
        e.transparency,
      ),
      classVersion: 0,
      at: [dxfDouble(e.at[0]), dxfDouble(e.at[1]), 0],
      u: vector(u),
      v: vector(v),
      pixels: [e.pixels[0], e.pixels[1]],
      // Shown, shown when not square to the screen, clipped, and transparent.
      display: 1 | 2 | 4 | (e.transparent === true ? 8 : 0),
      clipOn: e.clip === undefined ? 0 : 1,
      brightness: 50,
      contrast: 50,
      fade: 0,
      clipMode: e.invertClip === true ? 1 : 0,
      clipType: clip.type,
      ...(clip.type === 1
        ? { clipCorners: points }
        : { clipCount: points.length, clipPoints: points }),
      definition: hardPointer(named(imageDefinitionHandle(e.path))),
      reactor: hardOwner(reactor),
    };
  };

  /**
   * An underlay as the CAD app holds it from tsdraft's DXF: its corner and scale as written, its
   * turn in radians from 0 up to a whole turn, its flags, contrast and fade, which the file holds
   * even where the DXF leaves out a fade of 25, and its clip in the page's inches to 15 digits.
   */
  const underlayRecord = (e: Underlay, handle: number, layer: number, owner: Owner): Rec => {
    const scale = dxfDouble(e.scale ?? 1);
    const turn = dxfDouble(e.rotation ?? 0) % 360;
    const clip = underlayClip(e).map((p) => p.map(readFifteenDigits));

    return {
      ...entityHead(handle, layer, linetypeOf(e), lineweightIndex(e.lineweight), owner),
      extrusion: [0, 0, 1],
      at: [dxfDouble(e.at[0]), dxfDouble(e.at[1]), 0],
      rotation: radians(turn < 0 ? turn + 360 : turn),
      scaleX: scale,
      scaleY: scale,
      scaleZ: 1,
      flags: underlayFlags(e),
      contrast: e.contrast ?? 100,
      fade: e.fade ?? 0,
      clipCount: clip.length,
      clip,
      definition: hardPointer(named(underlayDefinitionHandle(e.path, pageOf(e)))),
    };
  };

  /**
   * A wipeout as the CAD app holds it from tsdraft's DXF: a picture of one pixel at its corner and
   * of its side, as written, clipped by its polygon to 15 digits without its first point again,
   * shown with its frame, and with no definition and no reactor.
   */
  const wipeoutRecord = (e: Wipeout, handle: number, layer: number, owner: Owner): Rec => {
    const { corner, side } = wipeoutPicture(e.points);
    const size = dxfDouble(side);

    const points = wipeoutClip(e.points)
      .slice(0, -1)
      .map((p) => p.map(readFifteenDigits));

    return {
      ...entityHead(
        handle,
        layer,
        linetypeOf(e),
        lineweightIndex(e.lineweight),
        owner,
        e.color,
        e.transparency,
      ),
      classVersion: 0,
      at: [dxfDouble(corner[0]), dxfDouble(corner[1]), 0],
      u: [size, 0, 0],
      v: [0, size, 0],
      pixels: [1, 1],
      display: 7, // shown, shown when not square to the screen, clipped
      clipOn: 1,
      brightness: 50,
      contrast: 50,
      fade: 0,
      clipMode: 0,
      clipType: 2, // a polygon
      clipCount: points.length,
      clipPoints: points,
      definition: NO_HARD_POINTER,
      reactor: hardOwner(0),
    };
  };

  /**
   * A table as the leading CAD app's 2018 DWG holds one: an insert of its picture's block, then its
   * content, with a value and a format for each cell and the cells a span covers empty, and the
   * turn of its rows.
   */
  const tableEntity = (held: TableHeld, layer: number, owner: Owner): Rec => {
    const { table, style, picture } = held;
    const rows = tableRows(table);
    const starts = new Map<string, ReturnType<typeof gridCells>[number]>();

    for (const cell of gridCells(table)) starts.set(`${cell.row}/${cell.column}`, cell);
    const blockAt = new Map(picture.blocks.map((block) => [`${block.row}/${block.column}`, block]));
    const merged = [...starts.values()].filter((cell) => cell.rows > 1 || cell.columns > 1);
    const [cos, sin] = paragraphDirection(table.rotation);

    return {
      ...entityHead(held.handle, layer, BY_LAYER, lineweightIndex(undefined), owner),
      insertion: [dxfDouble(table.at[0]), dxfDouble(table.at[1]), 0],
      scaleFlags: 3,
      rotation: 0, // its rows' direction turns it
      extrusion: [0, 0, 1],
      hasAttributes: 0,
      block: hardPointer(held.record),
      attributes: [],
      unknownChar: 0,
      unknownHandle: NO_SOFT_POINTER,
      unknownLong: 0,
      unknownLong2013: 0,
      content: {
        name: "",
        description: "",
        columnCount: picture.columns.length,
        columns: picture.columns.map((width) => ({
          name: "",
          customData: 0,
          custom: NO_CUSTOM_DATA,
          style: { type: 3, dataFlags: 0 }, // a column's
          styleId: 0,
          width: dxfDouble(width),
        })),
        rowCount: rows.length,
        rows: rows.map(({ kind, cells }, r) => ({
          cellCount: cells.length,
          cells: cells.map((_, c) => {
            const cell = starts.get(`${r}/${c}`);
            const content = cell?.content ?? {};
            const own = cellStyleOf(style, kind);

            const block =
              content.block === undefined ? undefined : blockByName.get(autocadFold(content.block));

            return tableCell(
              content,
              own,
              block === undefined ? undefined : recordOfBlock.get(block)!,
              blockAt.get(`${r}/${c}`)?.scale,
            );
          }),
          customData: 0,
          custom: NO_CUSTOM_DATA,
          style: { type: 2, dataFlags: 0 }, // a row's
          styleId: CELL_STYLE_IDS[kind],
          height: dxfDouble(picture.rows[r]!),
        })),
        fieldCount: 0,
        fields: [],
        style: { type: 4, dataFlags: 0 }, // the table's
        mergedCount: merged.length,
        merged: merged.map((cell) => ({
          top: cell.row,
          left: cell.column,
          bottom: cell.row + cell.rows - 1,
          right: cell.column + cell.columns - 1,
        })),
        tableStyle: hardPointer(named(validTableStyleHandle(style.name))),
      },
      unknownShort: 22,
      direction: [
        cos === 1 ? 1 : readFifteenDigits(cos),
        sin === 0 ? 0 : readFifteenDigits(sin),
        0,
      ],
      hasBreaks: 0,
      rangeCount: 1,
      ranges: [{ at: [0, 0, 0], start: 0, end: rows.length - 1 }],
    };
  };

  /** Writes entities of model space, of the first layout, or of the block that is their `owner`. */
  const addEntities = (
    entities: readonly Entity[],
    taken: readonly Slot[],
    owner?: Owner,
    space?: number,
  ) => {
    entities.forEach((e, i) => {
      const slot = taken[i]!;
      const layer = layerOf(e.layer);
      const plotStyle = "plotStyle" in e ? e.plotStyle : undefined;

      // An entity's own named plot style: flags 3, and the placeholder its name keys.
      const own = (rec: Rec): Rec =>
        plotStyle === undefined
          ? rec
          : {
              ...rec,
              plotStyleFlags: 3,
              plotStyle: hardPointer(named(plotStyleHandle(plotStyle))),
            };

      if (e.kind === "table") {
        const held = space === undefined ? undefined : tablesHeld.get(`${space}/${i}`);

        if (held === undefined) return;
        out.add(
          slot.handle,
          classNumbers.ACAD_TABLE,
          S.ACAD_TABLE_FIELDS,
          tableEntity(held, layer, owner),
        );

        return;
      }

      if (e.kind === "leader") {
        out.add(
          slot.handle,
          LEADER_CLASS.MULTILEADER,
          S.MULTILEADER_FIELDS,
          leaderRecord(e, slot.handle, layer, owner),
        );

        return;
      }

      if (e.kind === "image") {
        const reactor = slot.reactor!;
        out.add(
          slot.handle,
          classNumbers.IMAGE,
          S.IMAGE_FIELDS,
          own(imageRecord(e, slot.handle, reactor, layer, owner)),
        );
        out.add(reactor, classNumbers.IMAGEDEF_REACTOR, S.IMAGEDEF_REACTOR_FIELDS, {
          ...objectHead(reactor, ownerRef(reactor, slot.handle)),
          classVersion: 2,
        });

        return;
      }

      if (e.kind === "wipeout") {
        out.add(
          slot.handle,
          classNumbers.WIPEOUT,
          S.WIPEOUT_FIELDS,
          own(wipeoutRecord(e, slot.handle, layer, owner)),
        );

        return;
      }

      if (isDimension(e)) {
        const { style, handle: styleHandle } = dimensionStyleOf(e.style);
        // The points as tsdraft's DXF has them, and the block of its picture.
        const picture = dimensionPicture(e, style, letteringOf(style));
        const block = space === undefined ? undefined : pictures.get(`${space}/${i}`);

        const point3 = (p: readonly [number, number]): number[] => [
          dxfDouble(p[0]),
          dxfDouble(p[1]),
          0,
        ];

        const rec: Rec = {
          ...entityHead(
            slot.handle,
            layer,
            BY_LAYER,
            lineweightIndex(undefined),
            owner,
            e.color,
            e.transparency,
          ),
          version: 0,
          extrusion: [0, 0, 1],
          textMidpoint: [dxfDouble(picture.textPoint[0]), dxfDouble(picture.textPoint[1])],
          elevation: 0,
          flags: DIMENSION_FLAGS,
          text: dwgText(dimensionFileText(e) ?? ""),
          textRotation: 0,
          horizontalDirection: 0,
          blockScale: [1, 1, 1],
          blockRotation: 0,
          attachment: 5, // the text is placed by its middle
          lineSpacingStyle: 1,
          lineSpacingFactor: 1,
          // What the dimension reads: the length times the style's measurement scale, or an angle
          // in radians.
          measurement: readFifteenDigits(
            picture.measurement *
              (e.kind === "angular-dimension" ? 1 : round6(style.measurementScale ?? 1)),
          ),
          unknownBit: 0,
          flipArrow1: 0,
          flipArrow2: 0,
          blockInsertion: [0, 0],
          ...(!(
            isRadialDimension(e) ||
            e.kind === "arc-length-dimension" ||
            e.kind === "ordinate-dimension"
          ) && { firstPoint: point3(e.from), secondPoint: point3(e.to) }),
          definitionPoint: point3(picture.definitionPoint),
          extensionLineRotation: 0,
          style: hardPointer(styleHandle),
          block: block === undefined ? NO_HARD_POINTER : hardPointer(block.record),
        };

        // Scale (40), text placement (77) and movement (279) override the style.
        const own: [number, number][] = e.scale === undefined ? [] : [[40, e.scale]];

        if (e.textPlacement !== undefined) own.push([77, e.textPlacement === "centered" ? 0 : 1]);

        if ("textAt" in e && e.textAt !== undefined) rec.flags = DIMENSION_FLAGS & ~1;

        if ("textMove" in e && e.textMove !== undefined)
          own.push([279, DIMENSION_TEXT_MOVES.indexOf(e.textMove)]);

        if (
          e.kind === "radius-dimension" ||
          e.kind === "diameter-dimension" ||
          e.kind === "jogged-radius-dimension"
        ) {
          // A jog angle other than the leading CAD app's own, and a level text, are the dimension's
          // overrides.
          const jog = style.jogAngle;

          if (e.kind === "jogged-radius-dimension" && jog !== undefined && round6(jog) !== 45) {
            own.push([50, (round6(jog) * Math.PI) / 180]);
          }

          if (style.radialText === "horizontal") own.push([73, 1], [74, 1]);
        }

        if (own.length > 0) rec.eed = [overrideData(acadAppId, own)];

        if (e.kind === "linear-dimension") {
          rec.rotation = radians(dimensionAngle(e));
          out.add(slot.handle, S.TYPE.DIMENSION_LINEAR, S.DIMENSION_LINEAR_FIELDS, rec);
        } else if (e.kind === "aligned-dimension") {
          out.add(slot.handle, S.TYPE.DIMENSION_ALIGNED, S.DIMENSION_ALIGNED_FIELDS, rec);
        } else if (e.kind === "arc-length-dimension") {
          // A point of its own arc, the arc's ends and center, no part of it alone, its angles,
          // and no leader (spec 20.4.19).
          const { center, first, second, start, sweep } = arcLengthArc(e);
          delete rec.extensionLineRotation;
          Object.assign(rec, {
            firstPoint: point3(first),
            secondPoint: point3(second),
            center: point3(center),
            partial: 0,
            startAngle: readFifteenDigits((start * Math.PI) / 180),
            endAngle: readFifteenDigits((((start + sweep) % 360) * Math.PI) / 180),
            hasLeader: 0,
            leaderStart: point3(first),
            leaderEnd: point3(second),
          });
          out.add(slot.handle, classNumbers.ARC_DIMENSION, S.ARC_DIMENSION_FIELDS, rec);
        } else if (e.kind === "ordinate-dimension") {
          // Its origin, its feature and its leader's end, and whether it gives X (spec 20.4.23).
          delete rec.definitionPoint;
          delete rec.extensionLineRotation;
          Object.assign(rec, {
            origin: point3(e.origin),
            feature: point3(e.feature),
            leaderEnd: point3(picture.ordinateEnd ?? e.leaderEnd),
            flags2: e.axis === "x" ? 1 : 0,
          });
          out.add(slot.handle, S.TYPE.DIMENSION_ORDINATE, S.DIMENSION_ORDINATE_FIELDS, rec);
        } else if (e.kind === "angular-dimension") {
          // A point of its arc, a point of each line and the vertex (spec 20.4.26).
          delete rec.definitionPoint;
          delete rec.extensionLineRotation;
          rec.arcPoint = point3(e.at);
          rec.vertex = point3(e.vertex);
          out.add(slot.handle, S.TYPE.DIMENSION_ANG3PT, S.DIMENSION_ANG3PT_FIELDS, rec);
        } else {
          // A radial dimension holds its center, or a diameter its far point, and its circle's
          // point, and no leader length (spec 20.4.28 to 20.4.30).
          delete rec.firstPoint;
          delete rec.secondPoint;
          delete rec.extensionLineRotation;
          rec.chordPoint = point3(e.point);
          rec.leaderLength = 0;

          // Bit 0 off: the text stands where the dimension places it.
          if ("textFromCenter" in e && e.textFromCenter !== undefined) rec.flags = 2 | 8;

          if (e.kind === "jogged-radius-dimension") {
            rec.start = point3(e.start);
            rec.jog = point3(e.jog);
            out.add(
              slot.handle,
              classNumbers.LARGE_RADIAL_DIMENSION,
              S.LARGE_RADIAL_DIMENSION_FIELDS,
              rec,
            );
          } else if (e.kind === "radius-dimension") {
            out.add(slot.handle, S.TYPE.DIMENSION_RADIUS, S.DIMENSION_RADIUS_FIELDS, rec);
          } else out.add(slot.handle, S.TYPE.DIMENSION_DIAMETER, S.DIMENSION_DIAMETER_FIELDS, rec);
        }

        return;
      }

      if (e.kind === "underlay") {
        out.add(
          slot.handle,
          classNumbers.PDFUNDERLAY,
          S.PDFUNDERLAY_FIELDS,
          own(underlayRecord(e, slot.handle, layer, owner)),
        );

        return;
      }

      if (e.kind !== "insert") {
        const [type, fields, rec] = entityRecord(
          e,
          slot.handle,
          layer,
          linetypeOf(e),
          textStyleOf,
          owner,
          patternOf,
        );

        out.add(slot.handle, type, fields, own(rec));

        return;
      }

      const block = blockOf(e);
      const [scaleX, scaleY] = e.scale ?? [1, 1];
      const [x, y] = [dxfDouble(scaleX), dxfDouble(scaleY)];
      // 3: both scales are 1. 1: X is 1 and Y is stored. 0: both are stored. The scale along
      // Z is always 1, as the leading CAD app holds it from tsdraft's DXF.
      const scaleFlags = x === 1 ? (y === 1 ? 3 : 1) : 0;

      const rec: Rec = {
        ...entityHead(
          slot.handle,
          layer,
          BY_LAYER,
          lineweightIndex(undefined),
          owner,
          e.color,
          e.transparency,
        ),
        insertion: [dxfDouble(e.at[0]), dxfDouble(e.at[1]), 0],
        scaleFlags,
        rotation: radians(e.rotation ?? 0),
        extrusion: [0, 0, 1],
        hasAttributes: slot.end === undefined ? 0 : 1,
        block: hardPointer(recordOf(e)),
        attributes: slot.attributes.map(hardOwner),
      };

      if (scaleFlags === 0) rec.scaleX = x;

      if (scaleFlags !== 3) {
        rec.scaleY = y;
        rec.scaleZ = 1;
      }

      if (slot.end !== undefined) {
        rec.attributeCount = slot.attributes.length;
        rec.sequenceEnd = hardOwner(slot.end);
      }

      out.add(slot.handle, S.TYPE.INSERT, S.INSERT_FIELDS, own(rec));

      if (slot.end === undefined || block === undefined) return;
      (block.attributes ?? []).forEach((definition, n) => {
        const handle = slot.attributes[n]!;
        const { handle: styleHandle, style } = textStyleOf(definition.style);
        // The text an insert makes of the definition, as tsdraft's DXF has it.
        const placed = placeAttribute(definition, style, e, block.base);

        const head = entityHead(
          handle,
          layerOf(placed.layer),
          BY_LAYER,
          lineweightIndex(undefined),
          slot.handle,
        );

        const extrusion = placed.mirrored ? "mirrored" : "default";

        if (definition.kind === "paragraph") {
          const uneven = placed.paragraph!.uneven;
          out.add(handle, S.TYPE.ATTRIB, S.ATTRIB_FIELDS, {
            ...head,
            ...textData(
              lineOf(definition, placed),
              style,
              uneven ? placed.widthFactor : 1,
              uneven ? placed.obliqueAngle : 0,
              extrusion,
            ),
            insertion: attributeStart(definition, style, placed),
            ...attributeData(definition, styleHandle, {
              type: 2,
              rec: embeddedParagraph(
                attributeParagraph(placed)!,
                style,
                styleHandle,
                layerOf(placed.layer),
                placed.mirrored,
              ),
            }),
          });

          return;
        }

        out.add(handle, S.TYPE.ATTRIB, S.ATTRIB_FIELDS, {
          ...head,
          ...textData(
            { ...definition, ...placed },
            style,
            placed.widthFactor,
            placed.obliqueAngle,
            extrusion,
          ),
          ...attributeData(definition, styleHandle),
        });
      });
      out.add(slot.end, S.TYPE.SEQEND, S.SEQEND_FIELDS, {
        ...entityHead(slot.end, layer, BY_LAYER, lineweightIndex(undefined), slot.handle),
      });
    });
  };

  const placedByLeader = leaderPlacesBlock(drawing);
  blocks.forEach((block, at) => {
    const record = blockRecords[at]!;
    const taken = blockSlots[at]!;
    // A block a leader places holds all it draws ByBlock, as the leading CAD app reads it.
    const byBlock = placedByLeader(block.name);
    const definitions = block.attributes ?? [];

    const definitionHandles = definitions.map(({ tag }) =>
      named(attributeDefinitionHandle(block.name, tag)),
    );

    out.add(
      record,
      S.TYPE.BLOCK_HEADER,
      S.BLOCK_HEADER_FIELDS,
      blockRecord(
        record,
        block.name,
        [...taken.map((slot) => slot.handle), ...definitionHandles],
        block,
      ),
    );
    addEntities(byBlock ? heldByBlock(block.entities) : block.entities, taken, record);
    definitions.forEach((definition, n) => {
      const handle = definitionHandles[n]!;
      const { handle: styleHandle, style } = textStyleOf(definition.style);
      out.add(handle, S.TYPE.ATTDEF, S.ATTDEF_FIELDS, {
        ...entityHead(
          handle,
          layerOf(definition.layer),
          BY_LAYER,
          lineweightIndex(undefined),
          record,
          undefined,
          byBlock ? "ByBlock" : undefined,
        ),
        ...(definition.kind === "paragraph"
          ? {
              ...textData(lineOf(definition), style, 1, 0, "default"),
              insertion: attributeStart(definition, style),
              ...attributeData(definition, styleHandle, {
                type: 4,
                rec: embeddedParagraph(
                  { ...definition, kind: "paragraph" },
                  style,
                  styleHandle,
                  layerOf(definition.layer),
                  false,
                ),
              }),
            }
          : {
              ...textData(
                definition,
                style,
                style?.widthFactor ?? 1,
                style?.obliqueAngle ?? 0,
                "default",
              ),
              ...attributeData(definition, styleHandle),
            }),
        definitionVersion: 0,
        prompt: dwgText(definition.prompt ?? definition.tag),
      });
    });
  });

  // An xref is a block record that is marked as an xref, and as overlaid unless it is attached,
  // holds the path of its file and owns nothing: the leading CAD app loads the file when it opens
  // the drawing. It states no units, and the leading CAD app keeps the scale each insert of it has.
  xrefs.forEach((xref, at) => {
    const record = xrefRecords[at]!;
    const { ownedCount: _count, ...rec } = blockRecord(record, xref.name, []);
    out.add(record, S.TYPE.BLOCK_HEADER, S.BLOCK_HEADER_FIELDS, {
      ...rec,
      isXref: 1,
      isOverlaidXref: xref.attach === true ? 0 : 1,
      xrefPath: dwgText(xref.path),
    });
  });

  // The block of an arrowhead holds one stroke, which takes its color and its linetype from the
  // dimension that draws it.
  for (const { block, stroke, record, entity } of arrowheads) {
    out.add(
      record,
      S.TYPE.BLOCK_HEADER,
      S.BLOCK_HEADER_FIELDS,
      blockRecord(record, block, [entity]),
    );

    // A stroke with no width is a line, which takes its lineweight from the dimension too.
    if (stroke.width === 0) {
      out.add(entity, S.TYPE.LINE, S.LINE_FIELDS, {
        ...entityHead(entity, layerZero, { flags: 1 }, LINEWEIGHT_BY_BLOCK, record),
        color: { raw: 0 }, // by block
        zIsZero: 1,
        startX: dxfDouble(stroke.from[0]),
        endX: dxfDouble(stroke.to[0]),
        startY: dxfDouble(stroke.from[1]),
        endY: dxfDouble(stroke.to[1]),
        thickness: 0,
        extrusion: [0, 0, 1],
      });
      continue;
    }

    out.add(entity, S.TYPE.LWPOLYLINE, S.LWPOLYLINE_FIELDS, {
      ...entityHead(entity, layerZero, { flags: 1 }, lineweightIndex(undefined), record),
      color: { raw: 0 }, // by block
      flag: 4, // a constant width
      constantWidth: dxfDouble(stroke.width),
      pointCount: 2,
      points: [
        { x: dxfDouble(stroke.from[0]), y: dxfDouble(stroke.from[1]) },
        { dx: dxfDouble(stroke.to[0]), dy: dxfDouble(stroke.to[1]) },
      ],
      bulges: [],
      vertexIds: [],
      widths: [],
    });
  }

  // The block of a leader's arrowhead holds lines and a wide polyline, each of which takes its
  // color, linetype and lineweight from the leader that draws it.
  for (const { block, strokes, record, entities } of leaderArrowheads) {
    out.add(
      record,
      S.TYPE.BLOCK_HEADER,
      S.BLOCK_HEADER_FIELDS,
      blockRecord(record, block, entities),
    );
    strokes.forEach((stroke, n) => {
      const handle = entities[n]!;

      if (stroke.kind === "line") {
        out.add(handle, S.TYPE.LINE, S.LINE_FIELDS, {
          ...entityHead(handle, layerZero, { flags: 1 }, LINEWEIGHT_BY_BLOCK, record),
          color: { raw: 0 }, // by block
          zIsZero: 1,
          startX: dxfDouble(stroke.from[0]),
          endX: dxfDouble(stroke.to[0]),
          startY: dxfDouble(stroke.from[1]),
          endY: dxfDouble(stroke.to[1]),
          thickness: 0,
          extrusion: [0, 0, 1],
        });

        return;
      }

      const [first, ...rest] = stroke.points;
      out.add(handle, S.TYPE.LWPOLYLINE, S.LWPOLYLINE_FIELDS, {
        ...entityHead(handle, layerZero, { flags: 1 }, lineweightIndex(undefined), record),
        color: { raw: 0 }, // by block
        flag: 512 | 16 | 4, // closed, with bulges, of a constant width
        constantWidth: dxfDouble(stroke.width),
        pointCount: stroke.points.length,
        bulgeCount: stroke.bulges.length,
        points: [
          { x: dxfDouble(first![0]), y: dxfDouble(first![1]) },
          ...rest.map(([x, y]) => ({ dx: dxfDouble(x), dy: dxfDouble(y) })),
        ],
        bulges: stroke.bulges.map(dxfDouble),
        vertexIds: [],
        widths: [],
      });
    });
  }

  // The block of each dimension's picture holds what the leading CAD app draws for the dimension,
  // in the dimension's color and lineweight. A text and a filled arrowhead take their lineweight
  // from their layer, as the leading CAD app writes them.
  for (const block of pictures.values()) {
    const { dimension, style, picture, record } = block;
    const layer = layerOf(dimension.layer);

    const head = (handle: number, lineweight: number, color: PartColor): Rec => ({
      ...entityHead(handle, layer, BY_LAYER, lineweight, record),
      // By block, or by layer as the style says, and transparent by block, as the leading CAD app
      // saves a picture.
      color: { raw: color | 0x2000, transparency: 0x01000000 },
    });

    const colors = picture.colors;

    const owned = [
      ...block.lines,
      ...block.arcs,
      ...block.arrowheads,
      block.text,
      ...(block.below === undefined ? [] : [block.below]),
    ];

    out.add(record, S.TYPE.BLOCK_HEADER, S.BLOCK_HEADER_FIELDS, {
      ...blockRecord(record, "*D", owned),
      anonymous: 1,
    });

    // A style's lineweight, as group 370 holds it, as the index the entity head stores.
    const weight = (code: number): number =>
      code === -2
        ? LINEWEIGHT_BY_BLOCK
        : code === -1
          ? lineweightIndex("ByLayer")
          : lineweightIndex(code / 100);

    const lines = [
      ...picture.extensionLines.map(
        (line) => [line, picture.lineweights.extension, colors.extension] as const,
      ),
      ...[...picture.dimensionLines, ...picture.leader].map(
        (line) => [line, picture.lineweights.dimension, colors.dimension] as const,
      ),
    ];

    lines.forEach(([[from, to], lineweight, color], n) => {
      out.add(block.lines[n]!, S.TYPE.LINE, S.LINE_FIELDS, {
        ...head(block.lines[n]!, weight(lineweight), color),
        zIsZero: 1,
        startX: dxfDouble(from[0]),
        endX: dxfDouble(to[0]),
        startY: dxfDouble(from[1]),
        endY: dxfDouble(to[1]),
        thickness: 0,
        extrusion: [0, 0, 1],
      });
    });
    picture.dimensionArcs.forEach((arc, n) => {
      out.add(block.arcs[n]!, S.TYPE.ARC, S.ARC_FIELDS, {
        ...head(block.arcs[n]!, weight(picture.lineweights.dimension), colors.dimension),
        center: [dxfDouble(arc.center[0]), dxfDouble(arc.center[1]), 0],
        radius: dxfDouble(arc.radius),
        thickness: 0,
        extrusion: [0, 0, 1],
        startAngle: arcRadians(arc.start),
        endAngle: arcRadians(arc.end),
      });
    });
    picture.arrowheadEntities.forEach((arrowhead, n) => {
      const handle = block.arrowheads[n]!;
      const xy = (p: readonly [number, number]): number[] => [dxfDouble(p[0]), dxfDouble(p[1])];

      if (arrowhead.kind === "solid") {
        const [left, right, tip] = arrowhead.corners;
        out.add(handle, S.TYPE.SOLID, S.SOLID_FIELDS, {
          ...head(handle, lineweightIndex(undefined), colors.dimension),
          thickness: 0,
          elevation: 0,
          corner1: xy(left),
          corner2: xy(right),
          corner3: xy(tip),
          corner4: xy(tip),
          extrusion: [0, 0, 1],
        });

        return;
      }

      const scale = dxfDouble(arrowhead.scale);

      const rec: Rec = {
        ...head(handle, weight(picture.lineweights.dimension), colors.dimension),
        insertion: [...xy(arrowhead.at), 0],
        scaleFlags: scale === 1 ? 3 : 0,
        rotation: radians(dxfDouble(arrowhead.rotation)),
        extrusion: [0, 0, 1],
        hasAttributes: 0,
        block: hardPointer(arrowheadRecord(style)),
        attributes: [],
      };

      if (scale !== 1) Object.assign(rec, { scaleX: scale, scaleY: scale, scaleZ: scale });
      out.add(handle, S.TYPE.INSERT, S.INSERT_FIELDS, rec);
    });

    const text = (
      handle: number,
      label: DimensionLabel,
      middle: readonly [number, number],
      value: string,
    ): void => {
      const xAxis = dxfDouble(label.rotation) === 0 ? [1, 0, 0] : unitAxis(label.direction);
      const insertion = [dxfDouble(middle[0]), dxfDouble(middle[1]), 0];
      const height = dxfDouble(label.height);
      // The leading CAD app works out the box of the text again when it draws it: this is near it.
      const extents = { height, width: capped(dxfDouble(picture.textWidth)) };
      out.add(handle, S.TYPE.MTEXT, S.MTEXT_FIELDS, {
        ...head(handle, lineweightIndex(undefined), colors.text),
        insertion,
        extrusion: [0, 0, 1],
        xAxis,
        rectWidth: 0,
        rectHeight: 0,
        textHeight: height,
        attachment: 5, // placed by its middle
        drawingDirection: 1,
        extentsHeight: extents.height,
        extentsWidth: extents.width,
        text: dwgText(value),
        style: hardPointer(textStyleOf(style.textStyle).handle),
        lineSpacingStyle: 1,
        lineSpacingFactor: 1,
        unknownBit: 0,
        ...maskFields(dimensionMask(style)),
        notAnnotative: 1,
        version: 4,
        defaultFlag: 1,
        application: NO_HARD_POINTER,
        attachmentAgain: 5,
        xAxisAgain: xAxis,
        insertionAgain: insertion,
        rectWidthAgain: 0,
        rectHeightAgain: 0,
        extentsWidthAgain: extents.width,
        extentsHeightAgain: extents.height,
        columnType: 0,
      });
    };

    text(block.text, picture.label, picture.textMiddle, pictureTexts(dimension, style)[0]!);

    if (picture.below && block.below !== undefined) {
      const { label, middle } = picture.below;
      text(block.below, label, middle, label.value === "" ? "" : mtextOfLabel(label.value));
    }
  }

  // The block of each table's picture holds what the leading CAD app shows and plots of the table,
  // turned as the table is, which it draws as the file holds it.
  for (const held of tablesHeld.values()) {
    const { picture, record, table } = held;
    const layer = layerOf(table.layer);
    const [cos, sin] = paragraphDirection(table.rotation);

    const turned = (x: number, y: number): [number, number] =>
      cos === 1 && sin === 0 ? [x, y] : [x * cos - y * sin, x * sin + y * cos];

    const xy = (x: number, y: number): [number, number] => {
      const [tx, ty] = turned(x, y);

      return [dxfDouble(tx), dxfDouble(ty)];
    };

    const head = (handle: number, color: number | undefined, lineweight = 29): Rec => ({
      ...entityHead(handle, layer, { flags: 1 }, lineweight, record),
      color: { raw: color ?? 0 }, // its own, or by block
    });

    out.add(record, S.TYPE.BLOCK_HEADER, S.BLOCK_HEADER_FIELDS, {
      ...blockRecord(record, "*T", [...held.fills, ...held.lines, ...held.texts, ...held.blocks]),
      anonymous: 1,
    });
    picture.fills.forEach((fill, n) => {
      const [x0, y0, x1, y1] = fill.box;
      // Its corners as the leading CAD app holds them: the left side down, then the right.
      out.add(held.fills[n]!, S.TYPE.SOLID, S.SOLID_FIELDS, {
        ...head(held.fills[n]!, fill.color),
        thickness: 0,
        elevation: 0,
        corner1: xy(x0, y1),
        corner2: xy(x0, y0),
        corner3: xy(x1, y1),
        corner4: xy(x1, y0),
        extrusion: [0, 0, 1],
      });
    });
    picture.lines.forEach((line, n) => {
      const [x0, y0] = xy(...line.from);
      const [x1, y1] = xy(...line.to);

      const weight =
        line.lineweight === undefined ? LINEWEIGHT_BY_BLOCK : lineweightIndex(line.lineweight);

      out.add(held.lines[n]!, S.TYPE.LINE, S.LINE_FIELDS, {
        ...head(held.lines[n]!, undefined, weight),
        zIsZero: 1,
        startX: x0,
        endX: x1,
        startY: y0,
        endY: y1,
        thickness: 0,
        extrusion: [0, 0, 1],
      });
    });
    picture.texts.forEach((text, n) => {
      const { handle: styleHandle, style } = textStyleOf(text.textStyle);

      const paragraph: Paragraph = {
        kind: "paragraph",
        layer: table.layer,
        at: turned(...text.at),
        value: text.value,
        height: text.height,
        width: text.width,
        align: text.align,
        valign: text.valign,
        rotation: table.rotation ?? 0,
        ...(text.textStyle !== undefined && { style: text.textStyle }),
      };

      out.add(held.texts[n]!, S.TYPE.MTEXT, S.MTEXT_FIELDS, {
        ...head(held.texts[n]!, text.color),
        ...paragraphData(paragraph, style, styleHandle),
      });
    });
    picture.blocks.forEach((block, n) => {
      const found = blockByName.get(autocadFold(block.block));

      if (found === undefined) return;
      const scale = dxfDouble(block.scale);

      const rec: Rec = {
        ...head(held.blocks[n]!, undefined),
        insertion: [...xy(...block.at), 0],
        scaleFlags: scale === 1 ? 3 : 0,
        rotation: radians(table.rotation ?? 0),
        extrusion: [0, 0, 1],
        hasAttributes: 0,
        block: hardPointer(recordOfBlock.get(found)!),
        attributes: [],
      };

      if (scale !== 1) Object.assign(rec, { scaleX: scale, scaleY: scale, scaleZ: scale });
      out.add(held.blocks[n]!, S.TYPE.INSERT, S.INSERT_FIELDS, rec);
    });
  }

  addEntities(drawing.entities, entitySlots, undefined, 0);

  // Layouts. The model tab's layout has the page setup the leading CAD app gives one that was never
  // set up, and each sheet's plots it on `DWG To PDF.pc3` at 1:1.
  const layoutRecord = (handle: number, fields: Rec): Rec => ({
    ...objectHead(handle, softPointer(layoutDictionary), [softPointer(layoutDictionary)]),
    pageSetupName: "",
    plotOrigin: [0, 0],
    plotRotation: 0,
    windowMin: [0, 0],
    windowMax: [0, 0],
    realWorldUnits: 1,
    drawingUnits: 1,
    scaleFactor: 1,
    paperImageOrigin: [0, 0],
    shadePlotMode: 0,
    shadePlotResolution: 2,
    shadePlotDpi: 300,
    flags: 1, // linetypes scale to paper
    ucsOrigin: POINT_ZERO,
    insertionBase: POINT_ZERO,
    ucsXAxis: [1, 0, 0],
    ucsYAxis: [0, 1, 0],
    elevation: 0,
    ucsOrthoType: 0,
    plotView: NO_HARD_POINTER,
    visualStyle: NO_SOFT_POINTER,
    baseUcs: NO_HARD_POINTER,
    namedUcs: NO_HARD_POINTER,
    ...fields,
  });

  if (sheets.length > 0) {
    // The page setup the drawing gives the model tab plots its extents at a custom scale of 1:1
    // on `DWG To PDF.pc3`, on its paper where it names one, as tsdraft's DXF holds it.
    const setup = drawing.modelSetup;
    const paper = setup?.paper === undefined ? undefined : paperInfo(setup.paper);
    const sizes = paper && pageSetup(paper);

    out.add(
      modelLayout,
      S.TYPE.LAYOUT,
      S.LAYOUT_FIELDS,
      layoutRecord(modelLayout, {
        printer: setup ? PLOTTER : "none_device",
        plotFlags: setup ? MODEL_SETUP_FLAGS : MODEL_PLOT_FLAGS,
        leftMargin: sizes?.margins[0] ?? 0,
        bottomMargin: sizes?.margins[1] ?? 0,
        rightMargin: sizes?.margins[2] ?? 0,
        topMargin: sizes?.margins[3] ?? 0,
        paperWidth: sizes?.width ?? 0,
        paperHeight: sizes?.height ?? 0,
        paperSize: paper?.media ?? "",
        paperUnits: paper?.units === "mm" ? 1 : 0,
        plotRotation: sizes?.rotation ?? 0,
        plotType: setup ? 1 : 0, // the extents, or the display
        // A drawing without plot styles or a page setup of its own leaves model space's table out.
        styleSheet: drawing.plotStyles || setup ? layoutPlotStyleTable(drawing, {}) : "",
        scaleType: setup ? 16 : 0, // 1:1, or fit
        ...(setup && { pageSetupName: dwgText(setup.name) }),
        name: "Model",
        tabOrder: 0,
        limitsMin: modelLimits.min,
        limitsMax: modelLimits.max,
        extentsMin: extents.min,
        extentsMax: extents.max,
        viewportCount: 0,
        blockRecord: softPointer(modelSpace),
        lastActiveViewport: NO_SOFT_POINTER,
        viewports: [],
      }),
    );
  }

  // The twist is in degrees as the DXF writes it, and in radians here (spec 20.4.38). Each
  // frozen layer is a soft pointer to it, as from R2004 on.
  const viewData = (
    viewHeight: number,
    status: number,
    twist = 0,
    frozen: readonly number[] = [],
  ): Rec => ({
    viewTarget: POINT_ZERO,
    viewDirection: [0, 0, 1],
    viewTwist: (twist * Math.PI) / 180,
    viewHeight,
    lensLength: 50,
    frontClip: 0,
    backClip: 0,
    snapAngle: 0,
    snapBase: [0, 0],
    snapSpacing: [0.5, 0.5],
    gridSpacing: [0.5, 0.5],
    circleZoom: 1000,
    gridMajor: 5,
    frozenLayerCount: frozen.length,
    status,
    styleSheet: "",
    renderMode: 0,
    ucsAtOrigin: 0,
    ucsPerViewport: 1,
    ucsOrigin: POINT_ZERO,
    ucsXAxis: [1, 0, 0],
    ucsYAxis: [0, 1, 0],
    ucsElevation: 0,
    ucsOrthoType: 0,
    shadePlotMode: 0,
    useDefaultLights: 1,
    defaultLightingType: 1,
    brightness: 0,
    contrast: 0,
    ambientColor: { index: 0, rgb: 0xc2333333, flags: 0 },
    frozenLayers: frozen.map(softPointer),
    clipBoundary: NO_HARD_POINTER,
    namedUcs: NO_HARD_POINTER,
    baseUcs: NO_HARD_POINTER,
    background: NO_SOFT_POINTER,
    visualStyle: NO_HARD_POINTER,
    shadePlot: NO_SOFT_POINTER,
    sun: hardOwner(0),
  });

  sheets.forEach((sheet, index) => {
    const { layout, paper } = sheet;
    // The first layout is the one the drawing opens on, whose entities store no owner.
    const owner: Owner = index === 0 ? "paper" : sheet.record;
    const setup = pageSetup(paper);
    const box = sheetExtents(sheet, drawing, drawnTables);
    out.add(
      sheet.object,
      S.TYPE.LAYOUT,
      S.LAYOUT_FIELDS,
      layoutRecord(sheet.object, {
        printer: PLOTTER,
        plotFlags: PLOT_FLAGS,
        leftMargin: setup.margins[0],
        bottomMargin: setup.margins[1],
        rightMargin: setup.margins[2],
        topMargin: setup.margins[3],
        paperWidth: setup.width,
        paperHeight: setup.height,
        paperSize: paper.media,
        paperUnits: paper.units === "in" ? 0 : 1,
        plotRotation: setup.rotation,
        plotType: 5, // the layout
        styleSheet: layoutPlotStyleTable(drawing, layout),
        scaleType: 16, // 1:1
        name: dwgText(layout.name),
        tabOrder: index + 1,
        limitsMin: setup.limits.min,
        limitsMax: setup.limits.max,
        extentsMin: box.min,
        extentsMax: box.max,
        // The leading CAD app lists the viewports of the layout it opens on, and of no other.
        viewportCount: index === 0 ? sheet.viewports.length + 1 : 0,
        blockRecord: softPointer(sheet.record),
        lastActiveViewport: softPointer(sheet.viewport),
        viewports: index === 0 ? [sheet.viewport, ...sheet.viewports].map(softPointer) : [],
      }),
    );
    // The viewport the leading CAD app keeps for the sheet as a whole comes first, on layer "0".
    const whole = sheetView(paper);
    out.add(sheet.viewport, S.TYPE.VIEWPORT, S.VIEWPORT_FIELDS, {
      ...entityHead(sheet.viewport, layerZero, BY_LAYER, lineweightIndex(undefined), owner),
      center: [...whole.center, 0],
      width: whole.width,
      height: whole.height,
      viewCenter: whole.center,
      ...viewData(whole.height, VIEW_STATUS),
    });
    layout.viewports.forEach((viewport, n) => {
      const handle = sheet.viewports[n]!;
      // The view as tsdraft's DXF has it: the viewport's height over the view's is the scale.
      const view = viewportView(viewport, paper.units, drawing.units);
      out.add(handle, S.TYPE.VIEWPORT, S.VIEWPORT_FIELDS, {
        ...entityHead(handle, layerOf(viewport.layer), BY_LAYER, lineweightIndex(undefined), owner),
        center: [dxfDouble(view.paperCenter[0]), dxfDouble(view.paperCenter[1]), 0],
        width: dxfDouble(view.width),
        height: dxfDouble(view.height),
        // The view's middle in its own coordinates, which turn with its twist.
        viewCenter: [dxfDouble(view.displayCenter[0]), dxfDouble(view.displayCenter[1])],
        ...viewData(
          dxfDouble(view.viewHeight),
          VIEW_STATUS | VIEW_LOCKED,
          dxfDouble(view.twist),
          // Each layer once, as the DXF writer holds them.
          [...new Set((viewport.frozenLayers ?? []).map(layerOf))],
        ),
      });
    });
    addEntities(layout.entities, sheet.slots, owner, index + 1);
  });
  const [openSheet] = sheets;
  const openSetup = openSheet && pageSetup(openSheet.paper);
  const openBox = openSheet && sheetExtents(openSheet, drawing, drawnTables);

  // The drawing's day at midnight, which the file has in local time alone.
  const day = drawing.date === undefined ? undefined : julianDay(drawing.date);
  const date: JulianDate = day === undefined ? FIXED_DATE : { day, ms: 0 };

  const settings = drawing.settings ?? {};

  const current =
    settings.dimensionStyle === undefined
      ? undefined
      : dimensionStyleByName.get(autocadFold(settings.dimensionStyle))?.style;

  const header: Rec = {
    ...HEADER_DEFAULTS,
    // The current dimension style's variables, as the leading CAD app holds them.
    ...(current !== undefined &&
      Object.fromEntries(
        Object.entries(dimensionVariables(current)).filter(([name]) => name in HEADER_DEFAULTS),
      )),
    ...settingsHeader(settings),
    flags: settingsFlags(num(HEADER_DEFAULTS, "flags") | XEDIT_OFF, settings),
    TDCREATE_day: date.day,
    TDCREATE_ms: date.ms,
    TDUPDATE_day: date.day,
    TDUPDATE_ms: date.ms,
    HANDSEED: { code: 0, value: handSeed },
    LTSCALE: dxfDouble(drawing.linetypeScale ?? 1),
    ...(givenLimits !== undefined && { LIMMIN: modelLimits.min, LIMMAX: modelLimits.max }),
    ...(drawing.pointStyle && pointHeader(drawing.pointStyle)),
    CLAYER: hardPointer(layerZero),
    TEXTSTYLE: hardPointer(textStyleOf(settings.textStyle).handle),
    CELTYPE: hardPointer(settings.currentLinetype === "ByLayer" ? ltypeByLayer : ltypeContinuous),
    CMATERIAL: NO_HARD_POINTER,
    DIMSTYLE:
      current !== undefined
        ? hardPointer(dimensionStyleOf(current.name).handle)
        : dimensionStyles.length > 0
          ? hardPointer(standardDimensionStyle)
          : NO_HARD_POINTER,
    CMLSTYLE: NO_HARD_POINTER,
    PUCSNAME: NO_HARD_POINTER,
    PUCSORTHOREF: NO_HARD_POINTER,
    PUCSBASE: NO_HARD_POINTER,
    UCSNAME: NO_HARD_POINTER,
    UCSORTHOREF: NO_HARD_POINTER,
    UCSBASE: NO_HARD_POINTER,
    EXTMIN: extents.min,
    EXTMAX: extents.max,
    DIMTXSTY: hardPointer(textStyleOf(current?.textStyle).handle),
    DIMLDRBLK: NO_HARD_POINTER,
    DIMBLK: current === undefined ? NO_HARD_POINTER : hardPointer(arrowheadRecord(current)),
    DIMBLK1: NO_HARD_POINTER,
    DIMBLK2: NO_HARD_POINTER,
    DIMLTYPE: NO_HARD_POINTER,
    DIMLTEX1: NO_HARD_POINTER,
    DIMLTEX2: NO_HARD_POINTER,
    blockControl: hardOwner(blockTable),
    layerControl: hardOwner(layerTable),
    styleControl: hardOwner(styleTable),
    linetypeControl: hardOwner(linetypeTable),
    viewControl: hardOwner(viewTable),
    ucsControl: hardOwner(ucsTable),
    vportControl: hardOwner(viewportTable),
    appidControl: hardOwner(appIdTable),
    dimstyleControl: hardOwner(dimStyleTable),
    groupDictionary: NO_HARD_POINTER,
    mlineStyleDictionary: NO_HARD_POINTER,
    namedObjectsDictionary: hardOwner(rootDictionary),
    layoutDictionary: hardPointer(layoutDictionary),
    plotSettingsDictionary: NO_HARD_POINTER,
    plotStyleDictionary: namedStyles ? hardPointer(plotStyleDictionary) : NO_HARD_POINTER,
    // Without the flag 0x2000 of PSTYLEMODE, the drawing plots with named plot styles.
    ...(namedStyles &&
      isNumber(HEADER_DEFAULTS.flags) && {
        flags: settingsFlags(HEADER_DEFAULTS.flags & ~0x2000, settings),
      }),
    materialDictionary: NO_HARD_POINTER,
    colorDictionary: NO_HARD_POINTER,
    visualStyleDictionary: NO_HARD_POINTER,
    unknownHandle: NO_HARD_POINTER,
    INSUNITS: INSUNITS[drawing.units],
    FINGERPRINTGUID: "",
    VERSIONGUID: "",
    paperSpaceBlock: hardPointer(openPaperSpace),
    modelSpaceBlock: hardPointer(modelSpace),
    ltypeByLayer: hardPointer(ltypeByLayer),
    ltypeByBlock: hardPointer(ltypeByBlock),
    ltypeContinuous: hardPointer(ltypeContinuous),
    INTERFEREOBJVS: NO_HARD_POINTER,
    INTERFEREVPVS: NO_HARD_POINTER,
    DRAGVS: NO_HARD_POINTER,
    // A drawing with a layout opens on the first, and holds its extents and limits here.
    ...(openSetup &&
      openBox && {
        TILEMODE: 0,
        PEXTMIN: openBox.min,
        PEXTMAX: openBox.max,
        PLIMMIN: openSetup.limits.min,
        PLIMMAX: openSetup.limits.max,
      }),
  };

  return {
    objects: out.bytes(),
    // The styles of a drawing with marks are numbered before the linetypes' table is written.
    map: hasNames || markedLinetypes ? out.sortedMap() : out.map,
    header,
    classes: [
      ...(leaderStyles.length > 0
        ? leaderClasses(leaderStyles.length + 1, leaderCount(drawing))
        : []),
      ...(placedImages.length > 0
        ? imageClasses(classNumbers, imageFiles.length, placedImages.length)
        : []),
      ...(joggedCount > 0 ? [radialClass(classNumbers, joggedCount)] : []),
      ...(wipeouts > 0 ? wipeoutClasses(classNumbers, wipeouts, pdfFrameWritten ? 2 : 1) : []),
      ...(arcLengthCount > 0 ? [arcLengthClass(classNumbers, arcLengthCount)] : []),
      ...(tableStyles.length > 0
        ? tableClasses(classNumbers, tableStyles.length + 1, drawnTables.length)
        : []),
      ...(placedUnderlays.length > 0
        ? underlayClasses(classNumbers, underlayPages.length, placedUnderlays.length, {
            variable: wipeouts === 0 && pdfFrameWritten,
          })
        : []),
      ...(namedStyles ? [plotStyleClass(classNumbers)] : []),
      ...(scales.length > 0 ? [scaleClass(classNumbers, scales.length)] : []),
    ],
    handSeed,
    measurement:
      drawing.units === "in" || drawing.units === "ft" || drawing.units === "ftUS" ? 0 : 1,
    objectCount: out.map.length,
    date,
  };
}

/**
 * The numbers of the classes of a multileader style and of a multileader, which are each
 * object's type (spec 20.3 and 10.2). The first class of a file has the number 500.
 */
export const LEADER_CLASS = { MLEADERSTYLE: 500, MULTILEADER: 501 } as const;

/**
 * A color the leading CAD app holds as ByLayer and as ByBlock, as a multileader and its style hold
 * one.
 */
const COLOR_BY_LAYER = { index: 0, rgb: 0xc0000000, flags: 0 };
const COLOR_BY_BLOCK = { index: 0, rgb: 0xc1000000, flags: 0 };

/** The lineweight ByBlock, as a multileader and its style hold it. */
const LEADER_LINEWEIGHT_BY_BLOCK = -2;

/**
 * The class list of a drawing with leader styles (spec 10.2): the class of a multileader style and
 * that of a multileader, with how many objects of each the drawing holds and the versions the
 * leading CAD app gives each class.
 */
function leaderClasses(styles: number, leaders: number): Rec[] {
  const common = {
    wasZombie: 0,
    dwgVersion: 33,
    maintenanceVersion: 329,
    unknown1: 0,
    unknown2: 0,
  };

  return [
    {
      classNumber: LEADER_CLASS.MLEADERSTYLE,
      proxyFlags: 4095,
      appName: "ACDB_MLEADERSTYLE_CLASS",
      cppName: "AcDbMLeaderStyle",
      dxfName: "MLEADERSTYLE",
      itemClassId: 0x1f3, // a class of objects
      instanceCount: styles,
      ...common,
    },
    {
      classNumber: LEADER_CLASS.MULTILEADER,
      proxyFlags: 1025,
      appName: "ACDB_MLEADER_CLASS",
      cppName: "AcDbMLeader",
      dxfName: "MULTILEADER",
      itemClassId: 0x1f2, // a class of entities
      instanceCount: leaders,
      ...common,
    },
  ];
}

/** The number of each class a drawing may list, by its DXF name. */
type ClassNumbers = Readonly<
  Record<
    | keyof typeof LEADER_CLASS
    | "IMAGEDEF"
    | "RASTERVARIABLES"
    | "IMAGEDEF_REACTOR"
    | "IMAGE"
    | "LARGE_RADIAL_DIMENSION"
    | "WIPEOUT"
    | "WIPEOUTVARIABLES"
    | "DICTIONARYVAR"
    | "ARC_DIMENSION"
    | "TABLESTYLE"
    | "ACAD_TABLE"
    | "PDFDEFINITION"
    | "PDFUNDERLAY"
    | "ACDBDICTIONARYWDFLT"
    | "SCALE",
    number
  >
>;

/**
 * The number of each class, which is each object's type (spec 20.3 and 10.2): from 500 in the
 * order of the list, the leaders' first, then the images', the jogged radius dimension's, the
 * wipeouts', the arc length dimension's, the tables', the underlays', the plot style names' and
 * the scales', each group where the drawing has it. The variables' class is the wipeouts' third,
 * or the underlays' where the drawing has variables and no wipeouts.
 */
function classNumbersOf(has: {
  readonly leaders: boolean;
  readonly images: boolean;
  readonly radial: boolean;
  readonly wipeouts: boolean;
  readonly arcLength: boolean;
  readonly tables: boolean;
  readonly underlays: boolean;
  readonly variables: boolean;
  readonly plotStyles: boolean;
  readonly scales: boolean;
}): ClassNumbers {
  let next: number = LEADER_CLASS.MLEADERSTYLE;

  const take = (listed: boolean, count: number): number => {
    const first = next;

    if (listed) next += count;

    return first;
  };

  take(has.leaders, 2);
  const image = take(has.images, 4);
  const radial = take(has.radial, 1);
  const wipeout = take(has.wipeouts, 3);
  const arcLength = take(has.arcLength, 1);
  const table = take(has.tables, 2);
  const underlay = take(has.underlays, has.wipeouts || !has.variables ? 2 : 3);
  const plotStyles = take(has.plotStyles, 1);
  const scale = take(has.scales, 1);

  return {
    ...LEADER_CLASS,
    IMAGEDEF: image,
    RASTERVARIABLES: image + 1,
    IMAGEDEF_REACTOR: image + 2,
    IMAGE: image + 3,
    LARGE_RADIAL_DIMENSION: radial,
    WIPEOUT: wipeout,
    WIPEOUTVARIABLES: wipeout + 1,
    DICTIONARYVAR: has.wipeouts ? wipeout + 2 : underlay + 2,
    ARC_DIMENSION: arcLength,
    TABLESTYLE: table,
    ACAD_TABLE: table + 1,
    PDFDEFINITION: underlay,
    PDFUNDERLAY: underlay + 1,
    ACDBDICTIONARYWDFLT: plotStyles,
    SCALE: scale,
  };
}

/**
 * The class of the dictionary of plot style names, which a drawing of named plot styles holds, as
 * the ODA's converter lists it: proxy flags 0, version 22 and maintenance version 42.
 */
function plotStyleClass(numbers: ClassNumbers): Rec {
  return {
    classNumber: numbers.ACDBDICTIONARYWDFLT,
    proxyFlags: 0,
    appName: "ObjectDBX Classes",
    cppName: "AcDbDictionaryWithDefault",
    dxfName: "ACDBDICTIONARYWDFLT",
    wasZombie: 0,
    itemClassId: 0x1f3,
    instanceCount: 1,
    dwgVersion: 22,
    maintenanceVersion: 42,
    unknown1: 0,
    unknown2: 0,
  };
}

/**
 * The class of the scales of `ACAD_SCALELIST`, as the ODA's converter lists it: proxy flags 1153,
 * version 27 and maintenance version 1, with how many the drawing holds.
 */
function scaleClass(numbers: ClassNumbers, count: number): Rec {
  return {
    classNumber: numbers.SCALE,
    proxyFlags: 1153,
    appName: "ObjectDBX Classes",
    cppName: "AcDbScale",
    dxfName: "SCALE",
    wasZombie: 0,
    itemClassId: 0x1f3, // a class of objects
    instanceCount: count,
    dwgVersion: 27,
    maintenanceVersion: 1,
    unknown1: 0,
    unknown2: 0,
  };
}

/**
 * The extended data of a layer's description, as the leading CAD app's layer standards hold it:
 * an empty string, then the description (spec 28).
 */
function layerDescriptionData(app: number, description: string): Eed {
  const data: number[] = [];

  for (const value of ["", description]) {
    data.push(0, value.length & 0xff, value.length >> 8);

    for (let i = 0; i < value.length; i++) {
      const unit = value.charCodeAt(i);
      data.push(unit & 0xff, unit >> 8);
    }
  }

  return { app: hardPointer(app), data };
}

/**
 * The classes of a drawing's underlays, as the leading CAD app lists them: the definition's, proxy
 * flags 1153, and the underlay's, 4095, each of version 26 and maintenance version 0, with the
 * variables' where `variable` says, as the wipeouts list it.
 */
function underlayClasses(
  numbers: ClassNumbers,
  definitions: number,
  underlays: number,
  { variable }: { readonly variable: boolean },
): Rec[] {
  const entry = (
    dxfName: "PDFDEFINITION" | "PDFUNDERLAY" | "DICTIONARYVAR",
    cppName: string,
    [proxyFlags, dwgVersion]: readonly [number, number],
    instanceCount: number,
  ): Rec => ({
    classNumber: numbers[dxfName],
    proxyFlags,
    appName: "ObjectDBX Classes",
    cppName,
    dxfName,
    wasZombie: 0,
    itemClassId: dxfName === "PDFUNDERLAY" ? 0x1f2 : 0x1f3,
    instanceCount,
    dwgVersion,
    maintenanceVersion: 0,
    unknown1: 0,
    unknown2: 0,
  });

  return [
    entry("PDFDEFINITION", "AcDbPdfDefinition", [1153, 26], definitions),
    entry("PDFUNDERLAY", "AcDbPdfReference", [4095, 26], underlays),
    ...(variable ? [entry("DICTIONARYVAR", "AcDbDictionaryVar", [0, 20], 1)] : []),
  ];
}

/**
 * RASTERVARIABLES' units (DXF group 72) for each of tsdraft's units: 1 millimeter, 2 centimeter, 3
 * meter, 5 inch, 6 foot (DXF Reference, RASTERVARIABLES). The leading CAD app saves the drawing's
 * own units there.
 */
const IMAGE_UNITS: Readonly<Record<Units, number>> = { mm: 1, cm: 2, m: 3, in: 5, ft: 6, ftUS: 6 };

/**
 * The class list's entries for images (spec 10.2), with how many objects of each the drawing holds,
 * as the leading CAD app gives them: `ISM`, proxy flags 0, 0, 1 and 2175, version 20 and
 * maintenance version 0, IMAGE a class of entities and the rest of objects. The leading CAD app
 * draws nothing of an image whose class counts no instances.
 */
function imageClasses(numbers: ClassNumbers, definitions: number, images: number): Rec[] {
  const entry = (
    dxfName: "IMAGEDEF" | "RASTERVARIABLES" | "IMAGEDEF_REACTOR" | "IMAGE",
    cppName: string,
    proxyFlags: number,
    instanceCount: number,
  ): Rec => ({
    classNumber: numbers[dxfName],
    proxyFlags,
    appName: "ISM",
    cppName,
    dxfName,
    wasZombie: 0,
    itemClassId: dxfName === "IMAGE" ? 0x1f2 : 0x1f3,
    instanceCount,
    dwgVersion: 20,
    maintenanceVersion: 0,
    unknown1: 0,
    unknown2: 0,
  });

  return [
    entry("IMAGEDEF", "AcDbRasterImageDef", 0, definitions),
    entry("RASTERVARIABLES", "AcDbRasterVariables", 0, 1),
    entry("IMAGEDEF_REACTOR", "AcDbRasterImageDefReactor", 1, images),
    entry("IMAGE", "AcDbRasterImage", 2175, images),
  ];
}

/**
 * The class of an arc length dimension (spec 20.4.19) as the leading CAD app lists it, with how
 * many the drawing holds.
 */
function arcLengthClass(numbers: ClassNumbers, count: number): Rec {
  return {
    classNumber: numbers.ARC_DIMENSION,
    proxyFlags: 1025,
    appName: "ObjectDBX Classes",
    cppName: "AcDbArcDimension",
    dxfName: "ARC_DIMENSION",
    itemClassId: 0x1f2, // a class of entities
    instanceCount: count,
    wasZombie: 0,
    dwgVersion: 25,
    maintenanceVersion: 20,
    unknown1: 0,
    unknown2: 0,
  };
}

/** Whether a dimension measures a circle or an arc. */
function isRadialDimension(
  e: Dimension,
): e is RadiusDimension | DiameterDimension | JoggedRadiusDimension {
  return (
    e.kind === "radius-dimension" ||
    e.kind === "diameter-dimension" ||
    e.kind === "jogged-radius-dimension"
  );
}

/**
 * The class of a jogged radius dimension (spec 20.4.30) as the leading CAD app lists it, with how
 * many the drawing holds.
 */
function radialClass(numbers: ClassNumbers, count: number): Rec {
  return {
    classNumber: numbers.LARGE_RADIAL_DIMENSION,
    proxyFlags: 1025,
    appName: "ObjectDBX Classes",
    cppName: "AcDbRadialDimensionLarge",
    dxfName: "LARGE_RADIAL_DIMENSION",
    itemClassId: 0x1f2, // a class of entities
    instanceCount: count,
    wasZombie: 0,
    dwgVersion: 33,
    maintenanceVersion: 329,
    unknown1: 0,
    unknown2: 0,
  };
}

/**
 * The classes of a drawing's wipeouts, as the leading CAD app lists them: the wipeout's, proxy
 * flags 2175, version 33 and maintenance version 329; their variables', 0, 25 and 0; and the
 * variable's, 0, 20 and 0. The two of wipeouts name the application tsdraft's DXF names, which the
 * CAD app takes.
 */
function wipeoutClasses(numbers: ClassNumbers, wipeouts: number, variables: number): Rec[] {
  const entry = (
    dxfName: "WIPEOUT" | "WIPEOUTVARIABLES" | "DICTIONARYVAR",
    cppName: string,
    appName: string,
    [proxyFlags, dwgVersion, maintenanceVersion]: readonly [number, number, number],
    instanceCount: number,
  ): Rec => ({
    classNumber: numbers[dxfName],
    proxyFlags,
    appName,
    cppName,
    dxfName,
    wasZombie: 0,
    itemClassId: dxfName === "WIPEOUT" ? 0x1f2 : 0x1f3,
    instanceCount,
    dwgVersion,
    maintenanceVersion,
    unknown1: 0,
    unknown2: 0,
  });

  return [
    entry("WIPEOUT", "AcDbWipeout", WIPEOUT_APPLICATION, [2175, 33, 329], wipeouts),
    entry("WIPEOUTVARIABLES", "AcDbWipeoutVariables", WIPEOUT_APPLICATION, [0, 25, 0], 1),
    entry("DICTIONARYVAR", "AcDbDictionaryVar", "ObjectDBX Classes", [0, 20, 0], variables),
  ];
}

/**
 * The extended data of a dimension's overrides of its style: under the application ACAD, `DSTYLE`
 * and `{`, then each variable's group in a dimension style as a short, and its value, a double for
 * DIMJOGANG (50) in radians and a short for the rest, and `}`, as the leading CAD app writes them
 * (spec 28).
 */
function overrideData(app: number, overrides: readonly (readonly [number, number])[]): Eed {
  const data = [0, 6, 0];

  for (const c of "DSTYLE") data.push(c.charCodeAt(0), 0);
  data.push(2, 0);
  const short = (value: number) => data.push(70, value & 0xff, (value >> 8) & 0xff);

  for (const [code, value] of overrides) {
    short(code);

    if (code === 50 || code === 40) {
      const real = new DataView(new ArrayBuffer(8));
      real.setFloat64(0, value, true);
      data.push(40, ...new Uint8Array(real.buffer));
    } else short(value);
  }

  data.push(2, 1);

  return { app: hardPointer(app), data };
}

/**
 * A layer's `values` field (spec 20.4.54): bit 0 frozen, 1 off, 3 locked, 4 plots, and the
 * lineweight index in bits 5 to 9, as the leading CAD app writes them.
 */
function layerValues(layer: Layer): number {
  return (
    (layer.frozen ? 0x1 : 0) |
    (layer.off ? 0x2 : 0) |
    (layer.locked ? 0x8 : 0) |
    (layer.plot === false ? 0 : 0x10) |
    (lineweightIndex(layer.lineweight ?? "Default") << 5)
  );
}

/** A table with the handles of its entity, of its picture's record and of what the picture holds. */
interface TableHeld extends DrawnTable {
  readonly handle: number;
  readonly record: number;
  readonly fills: readonly number[];
  readonly lines: readonly number[];
  readonly texts: readonly number[];
  readonly blocks: readonly number[];
}

/** No named values, as the leading CAD app writes every cell, row and column. */
const NO_CUSTOM_DATA: Rec = { count: 0, items: [] };

/** The number of each kind of row's cell style in its table style (spec 20.4.101.2). */
const CELL_STYLE_IDS = { title: 1, header: 2, data: 3 } as const;

/** No fill, as a cell style holds it: color method 0xC8. */
const NO_FILL = { index: 0, rgb: 0xc8000000, flags: 0 };

/** The bits of a format's overrides (spec 20.4.101.3) that toDWG sets. */
const OVERRIDE = {
  dataType: 0x1,
  dataFormat: 0x2,
  blockScale: 0x8,
  alignment: 0x10,
  color: 0x20,
  textHeight: 0x80,
  autoScale: 0x100,
  background: 0x200,
} as const;

/**
 * The leading CAD app's text height in a format that sets none.
 */
const FORMAT_TEXT_HEIGHT = 0.18;

/** A content format with nothing of its own (spec 20.4.101.3), as the leading CAD app writes it. */
function contentFormat(fields: Rec = {}): Rec {
  return {
    overrides: 0,
    propertyFlags: 0,
    valueDataType: 512, // of no one kind
    valueUnitType: 0,
    valueFormat: "",
    rotation: 0,
    blockScale: 1,
    alignment: 1,
    color: COLOR_BY_BLOCK,
    textStyle: NO_HARD_POINTER,
    textHeight: FORMAT_TEXT_HEIGHT,
    ...fields,
  };
}

/** Where a cell's content is: 1 to 3 along the top, 4 to 6 the middle, 7 to 9 the bottom. */
function cellAlignment(align: ParagraphAlign, valign: ParagraphVerticalAlign): number {
  return paragraphAttachment({ align, valign });
}

/** A text as a value holds it (spec 20.4.99): its UTF-16 units and a zero, and the text again. */
function textValue(text: string): Rec {
  const bytes: number[] = [];

  for (let i = 0; i < text.length; i++) {
    const unit = text.charCodeAt(i);
    bytes.push(unit & 0xff, unit >> 8);
  }

  bytes.push(0, 0);

  return {
    flags: 4,
    dataType: 4, // a string
    size: bytes.length,
    bytes,
    unitType: 0,
    format: "",
    valueString: text,
  };
}

/** The value of a cell with no text: flag bit 0 leaves its data out. */
const EMPTY_VALUE: Rec = { flags: 5, dataType: 512, unitType: 0, format: "", valueString: "" };

/**
 * A cell of a table's content as the leading CAD app writes one: one content, a text, a block or an
 * empty value, whose format holds its text height, its color and a block's scale; and a cell style
 * that holds its alignment and its fill. `record` is the record of its block and `scale` the scale
 * its picture draws the block at. It holds no geometry.
 */
function tableCell(
  content: TableCellContent,
  own: CellStyleHeld,
  record: number | undefined,
  scale: number | undefined,
): Rec {
  const text =
    content.text === undefined || content.text === "" ? undefined : dwgText(content.text);

  const color = content.color === undefined ? {} : { color: aciColor(content.color) };

  const height =
    content.textHeight === undefined ? {} : { textHeight: dxfDouble(content.textHeight) };

  const overrides =
    (content.color === undefined ? 0 : OVERRIDE.color) |
    (content.textHeight === undefined ? 0 : OVERRIDE.textHeight);

  const fitted = content.blockScale === undefined;

  const held =
    record !== undefined
      ? {
          type: 4, // a block
          block: hardPointer(record),
          format: contentFormat({
            overrides:
              overrides |
              OVERRIDE.dataType |
              OVERRIDE.dataFormat |
              OVERRIDE.blockScale |
              (fitted ? OVERRIDE.autoScale : 0),
            propertyFlags: fitted ? OVERRIDE.autoScale : 0,
            valueDataType: 4,
            blockScale: dxfDouble(scale ?? content.blockScale ?? 1),
            ...color,
            ...height,
          }),
        }
      : text !== undefined
        ? {
            type: 1, // a value
            value: textValue(text),
            format: contentFormat({
              overrides: overrides | OVERRIDE.dataType | OVERRIDE.dataFormat,
              valueDataType: 4,
              ...color,
              ...height,
            }),
          }
        : {
            type: 1,
            value: EMPTY_VALUE,
            format: contentFormat({ overrides, ...color, ...height }),
          };

  const aligned = content.align !== undefined || content.valign !== undefined;

  return {
    state: 0,
    tooltip: "",
    customData: 0,
    custom: NO_CUSTOM_DATA,
    hasLink: 0,
    contentCount: 1,
    contents: [
      {
        type: held.type,
        ...("value" in held ? { value: held.value } : { block: held.block }),
        attributeCount: 0,
        attributes: [],
        hasFormat: 1,
        format: held.format,
      },
    ],
    style: {
      type: 1, // a cell's
      dataFlags: 1,
      overrides:
        (aligned ? OVERRIDE.alignment : 0) | (content.fill === undefined ? 0 : OVERRIDE.background),
      mergeFlags: 0,
      background: content.fill === undefined ? NO_FILL : aciColor(content.fill),
      contentLayout: 1, // flows
      format: contentFormat({
        ...(aligned && {
          alignment: cellAlignment(content.align ?? own.align, content.valign ?? own.valign),
        }),
      }),
      marginFlags: 0,
      borderCount: 0,
      borders: [],
    },
    styleId: 0,
    hasGeometry: 0,
  };
}

/** Each edge of a cell style's borders (spec 20.4.101.4): top, right, bottom, left, inside across and down. */
const EDGES = [1, 2, 4, 8, 16, 32] as const;

/**
 * A table style as the leading CAD app writes one: its name, the cell style of the table, with its
 * margins, then those of its title, its header and its data, each with its text style, height,
 * alignment, color, fill and the lineweight of its six borders.
 */
function tableStyleData(style: TableStyle, textStyle: (name: string | undefined) => number): Rec {
  const [marginX, marginY] = tableMargins(style);
  const [horizontal, vertical] = [dxfDouble(marginX), dxfDouble(marginY)];
  // Top, left, bottom and right, then the room between contents, which the leading CAD app writes
  // as 0.18.
  const margins = [vertical, horizontal, vertical, horizontal, 0.18, 0.18];

  const cellStyle = (fields: Rec): Rec => ({
    type: 5, // a table's
    dataFlags: 1,
    overrides: 0,
    mergeFlags: 0,
    background: NO_FILL,
    contentLayout: 1,
    format: contentFormat(),
    marginFlags: 1,
    margins,
    borderCount: 0,
    borders: [],
    ...fields,
  });

  const kinds = [
    ["title", "_TITLE", 1],
    ["header", "_HEADER", 1],
    ["data", "_DATA", 2],
  ] as const;

  return {
    unknownChar: 0,
    description: dwgText(style.name),
    unknownLong: 0,
    nextStyleId: 101, // the first a custom cell style takes
    unknownOwned: hardOwner(0),
    table: { style: cellStyle({}), id: 4, class: 2, name: "Table" },
    styleCount: kinds.length,
    styles: kinds.map(([kind, name, kindClass]) => {
      const cell = cellStyleOf(style, kind);
      const lineweight = cell.lineweight === undefined ? -2 : Math.round(cell.lineweight * 100);

      return {
        lead: CELL_STYLE_IDS[kind],
        style: cellStyle({
          // A title's cells are merged across the table.
          mergeFlags: kind === "title" ? 0x8000 : 0,
          background: cell.fill === undefined ? NO_FILL : aciColor(cell.fill),
          format: contentFormat({
            alignment: cellAlignment(cell.align, cell.valign),
            color: cell.color === undefined ? COLOR_BY_BLOCK : aciColor(cell.color),
            textStyle: hardPointer(textStyle(cell.textStyle)),
            textHeight: dxfDouble(cell.textHeight),
          }),
          borderCount: EDGES.length,
          borders: EDGES.map((edge) => ({
            edge,
            overrides: 0,
            type: 1, // a single line
            color: COLOR_BY_BLOCK,
            lineweight,
            linetype: NO_HARD_POINTER,
            invisible: 0,
            spacing: 0.045,
          })),
        }),
        id: CELL_STYLE_IDS[kind],
        class: kindClass,
        name,
      };
    }),
  };
}

/**
 * The classes of a drawing's tables (spec 10.2), as the leading CAD app lists them: the table
 * style's, proxy flags 4095, and the table's, 1025, each of version 25 and maintenance version 20,
 * with how many the drawing holds.
 */
function tableClasses(numbers: ClassNumbers, styles: number, tables: number): Rec[] {
  const entry = (
    dxfName: "TABLESTYLE" | "ACAD_TABLE",
    cppName: string,
    proxyFlags: number,
    instanceCount: number,
  ): Rec => ({
    classNumber: numbers[dxfName],
    proxyFlags,
    appName: "ObjectDBX Classes",
    cppName,
    dxfName,
    wasZombie: 0,
    itemClassId: dxfName === "ACAD_TABLE" ? 0x1f2 : 0x1f3,
    instanceCount,
    dwgVersion: 25,
    maintenanceVersion: 20,
    unknown1: 0,
    unknown2: 0,
  });

  return [
    entry("TABLESTYLE", "AcDbTableStyle", 4095, styles),
    entry("ACAD_TABLE", "AcDbTable", 1025, tables),
  ];
}
