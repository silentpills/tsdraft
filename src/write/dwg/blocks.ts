// Where an insert puts what its block holds. tsdraft works this out for its extents and does
// not export it, so it is stated here, and the writer's tests hold the view this gives to
// what toDXF prints.
import {
  attributeParagraph,
  attributePlaced,
  attributeText,
  placeAttribute,
} from "../../blocks.ts";
import type { Block, Entity, Insert, Text } from "../../drawing.ts";
import { autocadFold } from "./names.ts";

/** A map of the plane: `x' = a x + c y + e` and `y' = b x + d y + f`. */
export type Matrix = readonly [a: number, b: number, c: number, d: number, e: number, f: number];

/** The matrix that takes a block's coordinates to where an insert puts them. */
export function insertMatrix(insert: Insert, block: Block): Matrix {
  const [sx, sy] = insert.scale ?? [1, 1];
  const [bx, by] = block.base ?? [0, 0];
  const turn = ((insert.rotation ?? 0) * Math.PI) / 180;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const [a, b, c, d] = [sx * cos, sx * sin, -sy * sin, sy * cos];

  return [a, b, c, d, insert.at[0] - a * bx - c * by, insert.at[1] - b * bx - d * by];
}

export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

/** The matrix of a mirrored attribute's coordinates, where X runs the other way. */
const MIRRORED: Matrix = [-1, 0, 0, 1, 0, 0];

/** The matrix that applies `inner` and then `outer`. */
export function compose(outer: Matrix, inner: Matrix): Matrix {
  const [a, b, c, d, e, f] = outer;

  return [
    a * inner[0] + c * inner[1],
    b * inner[0] + d * inner[1],
    a * inner[2] + c * inner[3],
    b * inner[2] + d * inner[3],
    a * inner[4] + c * inner[5] + e,
    b * inner[4] + d * inner[5] + f,
  ];
}

export function mapPoint(m: Matrix, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

/** The blocks of a drawing by name, as the leading CAD app takes names. */
export function blocksByName(blocks: readonly Block[] | undefined): Map<string, Block> {
  return new Map((blocks ?? []).map((block) => [autocadFold(block.name), block]));
}

/**
 * Calls `draw` for each entity an insert draws, with the matrix that places it: the entities
 * of its block, each of the block's attributes as a text with the insert's value, or one of
 * paragraph text as the paragraph tsdraft places in the insert's own coordinates, and the same
 * for every insert inside. The drawing has passed tsdraft's lint, so no block holds itself.
 */
export function eachInserted(
  insert: Insert,
  blocks: ReadonlyMap<string, Block>,
  draw: (entity: Exclude<Entity, Insert>, matrix: Matrix) => void,
  outer?: Matrix,
): void {
  const block = blocks.get(autocadFold(insert.block));

  if (!block) return;
  const own = insertMatrix(insert, block);
  const matrix = outer ? compose(outer, own) : own;

  for (const inner of block.entities) {
    if (inner.kind === "insert") eachInserted(inner, blocks, draw, matrix);
    else draw(inner, matrix);
  }

  for (const definition of block.attributes ?? []) {
    if (definition.kind === "paragraph") {
      const placed = placeAttribute(definition, undefined, insert, block.base);
      const at = outer ?? IDENTITY;
      draw(attributeParagraph(placed)!, placed.mirrored ? compose(at, MIRRORED) : at);
      continue;
    }

    const { tag, prompt: _prompt, value, kind: _kind, ...text } = definition;
    const set = insert.attributes;

    // A point the insert gives the attribute, taken back into the block's coordinates.
    const moved = attributePlaced(insert, definition)?.at
      ? attributeText(insert, definition, block.base).at
      : undefined;

    const drawn: Text = {
      kind: "text",
      ...text,
      ...(moved !== undefined && { at: moved }),
      value: set !== undefined && Object.hasOwn(set, tag) ? set[tag]! : value,
    };

    draw(drawn, matrix);
  }
}
