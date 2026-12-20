// The active viewport of a drawing: the view tsdraft's R2018 DXF gives it, so the file opens
// on the drawing. tsdraft does not export the rule, so it is stated here, with a text's box
// from tsdraft's measureText, and the writer's tests hold it to what toDXF prints.
import { dimensionArcPoints, dimensionPicture, pictureTexts } from "../../dimensions.ts";
import { measureDimensionText, measureParagraph, paragraphInStyle } from "../../paragraphs.ts";
import { leaderPicture } from "../../leaders.ts";
import { imageCorners, imageFrame } from "../../images.ts";
import { measureText } from "../../measure.ts";
import { loopPolyline } from "../../fills.ts";
import { polylineBox } from "../../polylines.ts";
import { tableBox } from "../../tables.ts";
import type {
  Block,
  DimensionStyle,
  Entity,
  Insert,
  LeaderStyle,
  TextStyle,
} from "../../drawing.ts";
import type { DrawnTable } from "../../table-pictures.ts";
import { underlayCorners, underlayFrame } from "../../underlays.ts";
import { blocksByName, compose, insertMatrix, mapPoint, type Matrix } from "./blocks.ts";
import { curveBox } from "./curves.ts";
import { autocadFold } from "./names.ts";
import { capped, dxfDouble } from "./numbers.ts";

/** The most blocks the walks of a drawing's inserts enter one by one, past each one's `FREE`. */
const MOST_WALKED = 4_000_000;

/** The blocks each walk enters free of `MOST_WALKED`. */
const FREE = 64;

/** Twice the rounding of one step of arithmetic on doubles. */
const ROUNDING = 2 ** -52;

/** Width over height of the active view of model space, as the core writes it. */
const ASPECT = 1.6;

type Box = [minX: number, minY: number, maxX: number, maxY: number];

/** The box of all a block draws, with the largest size a number reached and how deep it went. */
interface Flat {
  box: Box;
  size: number;
  depth: number;
}

/**
 * The box tsdraft zooms to. It is rougher than a drawing's true extents: an arc counts as its
 * whole circle, a polyline as the box `polylineBox` gives it, and a text as the box tsdraft's `measureText` gives it, its capitals as long
 * as the text plots, justified, turned and leaned, with what its font draws below the
 * baseline. An insert counts for each block its walk enters: the box of what the block's own
 * entities draw, in its coordinates, where the matrices on the way, composed, put the box's
 * corners, and the box of each insert's attributes the same way. So an insert that is not
 * turned counts for what it draws, and a turned one may count for a little more. A dimension
 * counts for its lines, its arrowheads and its text, which is boxed as any text is, a leader
 * for its shafts, its arrowheads, its landing and each line of its note, a paragraph for the
 * box of all it draws, as tsdraft's `measureParagraph` gives it, a hatch for its loops as closed
 * polylines, a wipeout for its points, an ellipse or a spline for the box `curveBox` gives it, and a
 * table for the box tsdraft's `tableBox` gives its picture: its grid, its texts' ink and its
 * cells' blocks. An empty
 * drawing gets the unit square. Coordinates are taken as the drawing has them, before any
 * rounding.
 */
function roughBox(
  entities: readonly Entity[],
  textStyles: readonly TextStyle[],
  blocks: readonly Block[],
  dimensionStyles: readonly DimensionStyle[],
  leaderStyles: readonly LeaderStyle[],
  tables: readonly DrawnTable[] = [],
): [minX: number, minY: number, maxX: number, maxY: number] {
  const styles = new Map(textStyles.map((t) => [autocadFold(t.name), t]));

  const dimensionStylesByName = new Map(
    dimensionStyles.map((style) => [autocadFold(style.name), style]),
  );

  const leaderStylesByName = new Map(leaderStyles.map((style) => [autocadFold(style.name), style]));
  const all = empty();
  let add = (x: number, y: number): void => include(all, x, y);

  const one = (e: Exclude<Entity, Insert>): void => {
    switch (e.kind) {
      case "line":
        add(e.from[0], e.from[1]);
        add(e.to[0], e.to[1]);
        break;
      case "polyline": {
        // Its points, the arcs of its sides and its wide sides, as tsdraft's extents take them.
        const box = polylineBox(e);

        if (box) {
          add(box[0], box[1]);
          add(box[2], box[3]);
        }

        break;
      }

      case "point":
        add(e.at[0], e.at[1]);
        break;
      case "circle":
      case "arc":
        add(e.center[0] - e.radius, e.center[1] - e.radius);
        add(e.center[0] + e.radius, e.center[1] + e.radius);
        break;
      case "ellipse":
      case "spline": {
        const box = curveBox(e, false);
        add(box[0], box[1]);
        add(box[2], box[3]);
        break;
      }

      case "text": {
        const style = e.style === undefined ? undefined : styles.get(autocadFold(e.style));
        const { corners, descent } = measureText(style ? { ...e, ...style } : e);
        const [c0, c1, c2, c3] = corners;

        for (const [x, y] of corners) add(x, y);
        // What a font draws below the baseline follows the lean of the box's ends.
        const below = descent / e.height || 0;
        add(c0[0] - (c3[0] - c0[0]) * below, c0[1] - (c3[1] - c0[1]) * below);
        add(c1[0] - (c2[0] - c1[0]) * below, c1[1] - (c2[1] - c1[1]) * below);
        break;
      }

      case "paragraph": {
        const style = e.style === undefined ? undefined : styles.get(autocadFold(e.style));

        for (const [x, y] of measureParagraph(paragraphInStyle(e, style)).corners ?? []) add(x, y);
        break;
      }

      case "underlay":
        for (const [x, y] of underlayCorners(e)) add(x, y);

        if (e.clip !== undefined) for (const [x, y] of underlayFrame(e)) add(x, y);
        break;
      case "image":
        for (const [x, y] of imageCorners(e)) add(x, y);

        if (e.clip !== undefined) for (const [x, y] of imageFrame(e)) add(x, y);
        break;
      case "hatch":
        // Each loop as the closed polyline it runs as, its arcs included.
        for (const given of e.loops) {
          const loop = loopPolyline(given);

          if (loop === undefined) continue;

          const box = polylineBox({
            kind: "polyline",
            layer: e.layer,
            points: loop.points,
            closed: true,
            ...(loop.bulges !== undefined && { bulges: loop.bulges }),
          });

          if (box) {
            add(box[0], box[1]);
            add(box[2], box[3]);
          }
        }

        break;
      case "wipeout":
        for (const [x, y] of e.points) add(x, y);
        break;
      case "linear-dimension":
      case "aligned-dimension":
      case "radius-dimension":
      case "diameter-dimension":
      case "jogged-radius-dimension":
      case "angular-dimension":
      case "arc-length-dimension":
      case "ordinate-dimension": {
        const style = dimensionStylesByName.get(autocadFold(e.style));

        if (style === undefined) break;

        const font =
          style.textStyle === undefined ? undefined : styles.get(autocadFold(style.textStyle));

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

        // Each text by the box of what it draws, as the core boxes it.
        for (const text of pictureTexts(picture, font)) {
          for (const [x, y] of measureDimensionText(text).corners ?? []) add(x, y);
        }

        break;
      }

      case "leader": {
        const style = leaderStylesByName.get(autocadFold(e.style));

        if (style === undefined) break;
        const named = e.textStyle ?? style.textStyle;
        const lettered = named === undefined ? undefined : styles.get(autocadFold(named));
        const picture = leaderPicture(e, style, lettered, (name) => byName.get(autocadFold(name)));

        for (const shaft of picture.shafts) for (const p of shaft) add(...p);

        for (const arrowhead of picture.arrowheads) {
          for (const p of [...arrowhead.filled, ...arrowhead.lines.flat()]) add(...p);

          for (const { center, radius } of arrowhead.disks) {
            add(center[0] - radius, center[1] - radius);
            add(center[0] + radius, center[1] + radius);
          }
        }

        for (const p of picture.landing ?? []) add(...p);

        for (const p of [...picture.underlines.flat(), ...(picture.frame ?? [])]) add(...p);

        for (const p of [...(picture.farLanding ?? []), ...(picture.mask?.corners ?? [])])
          add(...p);

        if (picture.block !== undefined) {
          add(picture.box[0], picture.box[1]);
          add(picture.box[2], picture.box[3]);
        }

        one(picture.note);
        break;
      }
    }
  };

  /** Boxes what `draw` gives `one`, into a box of its own. */
  const boxed = (draw: () => void): Box => {
    const before = add;
    const box = empty();
    add = (x, y) => include(box, x, y);
    draw();
    add = before;

    return box;
  };

  const byName = blocksByName(blocks);

  /** The texts of an insert's attributes, in its block's coordinates. */
  const attributes = (insert: Insert, block: Block): void => {
    for (const definition of block.attributes ?? []) {
      const { tag, prompt: _prompt, value, ...text } = definition;
      const set = insert.attributes;
      one({
        kind: "text",
        ...text,
        value: set !== undefined && Object.hasOwn(set, tag) ? set[tag]! : value,
      });
    }
  };

  /** The box of what a block's own entities draw, and of each insert's attributes. */
  const owns = new Map<Block, Box>();

  const ownOf = (block: Block): Box => {
    let box = owns.get(block);

    if (!box) {
      box = boxed(() => {
        for (const e of block.entities) if (e.kind !== "insert") one(e);
      });
      owns.set(block, box);
    }

    return box;
  };

  /** Each insert a block holds, with the block it places, its matrix and its attributes' box. */
  const children = new Map<Block, { block: Block; matrix: Matrix; attributes: Box }[]>();

  const childrenOf = (block: Block) => {
    let list = children.get(block);

    if (!list) {
      list = block.entities.flatMap((e) => {
        if (e.kind !== "insert") return [];
        const inner = byName.get(autocadFold(e.block));

        return inner
          ? [
              {
                block: inner,
                matrix: insertMatrix(e, inner),
                attributes: boxed(() => attributes(e, inner)),
              },
            ]
          : [];
      });
      children.set(block, list);
    }

    return list;
  };

  /** Maps each block's own box with the matrices composed, as a walk of every insert does. */
  const walk = (start: Block, matrix: Matrix): void => {
    const stack: [Block, Matrix][] = [[start, matrix]];

    while (stack.length > 0) {
      const [block, m] = stack.pop()!;
      const own = ownOf(block);

      if (own[0] !== Infinity) mapBox(all, own, m);

      for (const child of childrenOf(block)) {
        const inner = compose(m, child.matrix);

        if (child.attributes[0] !== Infinity) mapBox(all, child.attributes, inner);
        stack.push([child.block, inner]);
      }
    }
  };

  // How many blocks a walk of each block enters, and the box of all a block draws in its
  // coordinates, each inner block's by the corners of its own, with the largest size a number
  // reached on the way and how deep the inserts went, each worked out once.
  const entered = new Map<Block, number>();
  const flats = new Map<Block, Flat>();

  const enteredOf = (block: Block): number => {
    const known = entered.get(block);

    if (known !== undefined) return known;
    // A block that holds itself, which lint refuses, counts as past any budget.
    entered.set(block, Infinity);
    let n = 1;

    for (const child of childrenOf(block)) n += enteredOf(child.block);
    entered.set(block, n);

    return n;
  };

  const flatOf = (block: Block): Flat => {
    const known = flats.get(block);

    if (known) return known;
    const own = ownOf(block);
    const flat: Flat = { box: [own[0], own[1], own[2], own[3]], size: sizeOf(own), depth: 0 };
    flats.set(block, flat);

    const widen = (box: Box, m: Matrix, size: number, depth: number): void => {
      if (box[0] === Infinity) return;
      mapBox(flat.box, box, m);
      flat.size = Math.max(flat.size, stretch(m) * size + reach(m));
      flat.depth = Math.max(flat.depth, depth);
    };

    for (const child of childrenOf(block)) {
      widen(child.attributes, child.matrix, sizeOf(child.attributes), 1);
      const inner = flatOf(child.block);
      widen(inner.box, child.matrix, inner.size, inner.depth + 1);
    }

    return flat;
  };

  // The blocks the walks enter past each walk's first `FREE`. A placement past them maps the
  // corners of its block's whole box, widened by what rounding can move a number on a walk, as
  // the core's extents do.
  let walks = 0;

  const placeInsert = (e: Insert): void => {
    const block = byName.get(autocadFold(e.block));

    if (!block) return;
    const m = insertMatrix(e, block);
    const n = enteredOf(block);

    if (n <= FREE || walks + n - FREE <= MOST_WALKED) {
      walks += Math.max(0, n - FREE);
      walk(block, m);
    } else {
      const flat = flatOf(block);
      const box = empty();
      mapBox(box, flat.box, m);

      const slack =
        flat.depth > 0 ? ROUNDING * (6 * flat.depth + 9) * (stretch(m) * flat.size + reach(m)) : 0;

      if (box[0] !== Infinity) {
        include(all, box[0] - slack, box[1] - slack);
        include(all, box[2] + slack, box[3] + slack);
      }
    }

    const before = add;
    add = (x, y) => include(all, ...mapPoint(m, x, y));
    attributes(e, block);
    add = before;
  };

  const pictures = new Map(tables.map((drawn) => [drawn.table, drawn.picture]));

  const styleOf = (name: string | undefined) =>
    name === undefined ? undefined : styles.get(autocadFold(name));

  for (const e of entities) {
    if (e.kind === "table") {
      // Its grid, each cell's text's ink and each cell's block, as tsdraft's extents take them,
      // from the picture both writers write.
      const picture = pictures.get(e);
      const box = picture && tableBox(e, picture, styleOf);

      if (box) {
        add(box[0], box[1]);
        add(box[2], box[3]);
      }

      continue;
    }

    if (e.kind !== "insert") {
      one(e);
      continue;
    }

    placeInsert(e);
  }

  return all[0] === Infinity ? [0, 0, 1, 1] : all;
}

function empty(): Box {
  return [Infinity, Infinity, -Infinity, -Infinity];
}

function include(into: Box, x: number, y: number): void {
  into[0] = Math.min(into[0], x);
  into[1] = Math.min(into[1], y);
  into[2] = Math.max(into[2], x);
  into[3] = Math.max(into[3], y);
}

/** The largest size of a number of a box, or 0 for a box of nothing. */
function sizeOf(box: Box): number {
  if (box[0] === Infinity) return 0;

  return Math.max(Math.abs(box[0]), Math.abs(box[1]), Math.abs(box[2]), Math.abs(box[3]));
}

/** How much a matrix's turn and scale can make a number larger. */
function stretch(m: Matrix): number {
  return Math.max(Math.abs(m[0]) + Math.abs(m[2]), Math.abs(m[1]) + Math.abs(m[3]));
}

/** The larger of a matrix's moves. */
function reach(m: Matrix): number {
  return Math.max(Math.abs(m[4]), Math.abs(m[5]));
}

/** Adds the corners of a box, where `m` puts them, to `into`. */
function mapBox(into: Box, box: Box, m: Matrix): void {
  for (const x of [box[0], box[2]]) {
    for (const y of [box[1], box[3]]) include(into, ...mapPoint(m, x, y));
  }
}

export interface View {
  center: [number, number];
  height: number;
  /** Width over height. */
  aspect: number;
}

/**
 * The view of the active viewport: centered on the rough box and a tenth taller than the box needs
 * at that aspect, never less than 1.1 high. tsdraft caps the box and the height at the largest
 * number the leading CAD app reads, for a drawing that spans more than that. The numbers are the
 * ones the leading CAD app holds after it reads them from tsdraft's DXF, which prints them with 6
 * decimals.
 */
export function activeView(
  entities: readonly Entity[],
  textStyles: readonly TextStyle[] = [],
  blocks: readonly Block[] = [],
  dimensionStyles: readonly DimensionStyle[] = [],
  leaderStyles: readonly LeaderStyle[] = [],
  tables: readonly DrawnTable[] = [],
): View {
  const [roughMinX, roughMinY, roughMaxX, roughMaxY] = roughBox(
    entities,
    textStyles,
    blocks,
    dimensionStyles,
    leaderStyles,
    tables,
  );

  const [minX, minY, maxX, maxY] = [
    capped(roughMinX),
    capped(roughMinY),
    capped(roughMaxX),
    capped(roughMaxY),
  ];

  const height = capped(Math.max(maxY - minY, (maxX - minX) / ASPECT, 1) * 1.1);

  return {
    center: [dxfDouble((minX + maxX) / 2), dxfDouble((minY + maxY) / 2)],
    height: dxfDouble(height),
    aspect: dxfDouble(ASPECT),
  };
}
