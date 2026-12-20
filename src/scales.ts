// A drawing's named scales: the list the leading CAD app offers for a viewport's scale and an
// annotation's, which it holds in the dictionary `ACAD_SCALELIST` as one SCALE object for each.
import type { NamedScale } from "./drawing.ts";
import { written } from "./format.ts";
import { keyHandle } from "./handles.ts";
import { scaleKey } from "./rules.ts";

/** The name of the dictionary of scales, as the leading CAD app names it. */
export const SCALE_LIST_DICTIONARY = "ACAD_SCALELIST";

/**
 * The handle of `ACAD_SCALELIST` in an R2018 drawing that lists its scales. No id holds `:`, so no
 * entity can take it, and it must never change.
 */
export function scaleListHandle(): string {
  return keyHandle("dictionary:acad_scalelist");
}

/**
 * The handle of a scale of the list, from its name with A to Z in lower case, so the scale keeps
 * it when the list changes around it. It must never change.
 */
export function scaleHandle(name: string): string {
  return keyHandle(`scale:${scaleKey(name)}`);
}

/**
 * The key a scale has in `ACAD_SCALELIST`: `A` and its place in the list, as the leading CAD app
 * keys its own.
 */
export function scaleEntry(index: number): string {
  return `A${index}`;
}

/**
 * The place in the list of the unit scale, which the leading CAD app keeps whatever is deleted:
 * the first that shows one paper unit as one drawing unit, as written. -1 when none does.
 */
export function unitScaleIndex(scales: readonly NamedScale[]): number {
  return scales.findIndex((scale) => written(scale.paper) === 1 && written(scale.drawing) === 1);
}
