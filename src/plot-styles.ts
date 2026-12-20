// A drawing's plot styles: the table model space and its layouts name, and for a drawing that
// plots with named plot styles, the styles its layers and entities name. The writers, `lint` and
// the builder all read this.
import type { Drawing, Layout } from "./drawing.ts";
import { isString } from "./guards.ts";
import { keyHandle } from "./handles.ts";
import { DEFAULT_PLOT_STYLE_TABLE } from "./papers.ts";

/** The application whose extended data holds a layer's description, as the leading CAD app's. */
export const LAYER_DESCRIPTION_APPLICATION = "AcAecLayerStandard";

/** The handle of the application of layer descriptions, from its name. */
export const LAYER_DESCRIPTION_APPLICATION_HANDLE = keyHandle(
  `appid:${LAYER_DESCRIPTION_APPLICATION.toLowerCase()}`,
);

/** The style every drawing's dictionary of named plot styles holds first, and its default. */
export const NORMAL_PLOT_STYLE = "Normal";

/** The table of a layout of a drawing that plots with named plot styles and names none. */
export const DEFAULT_NAMED_PLOT_STYLE_TABLE = "monochrome.stb";

/** The longest name of a plot style or of a plot style table. */
const LONGEST = 255;

/**
 * True for a drawing that plots with named plot styles, `$PSTYLEMODE` 0: one whose `plotStyles`
 * lists its styles. Every other plots by color, `$PSTYLEMODE` 1.
 */
export function namedPlotting(drawing: {
  readonly plotStyles?: Drawing["plotStyles"] | undefined;
}): boolean {
  return drawing.plotStyles?.named !== undefined;
}

/**
 * The named plot styles of a drawing, each once by `plotStyleKey`, `Normal` first, in the order
 * given and as first spelled. Empty for a drawing that plots by color.
 */
export function plotStyleNames(drawing: {
  readonly plotStyles?: Drawing["plotStyles"] | undefined;
}): readonly string[] {
  const named = drawing.plotStyles?.named;

  if (!Array.isArray(named)) return [];
  const seen = new Set([plotStyleKey(NORMAL_PLOT_STYLE)]);
  const names = [NORMAL_PLOT_STYLE];

  for (const name of named) {
    if (!isString(name) || name.length > LONGEST) continue;
    const key = plotStyleKey(name);

    if (seen.has(key)) continue;
    seen.add(key);
    names.push(name);
  }

  return names;
}

/**
 * A plot style's name as the leading CAD app compares it, and as its handle is keyed: A to Z in
 * lower case and nothing else changed. It must never change.
 */
export function plotStyleKey(name: string): string {
  return name.replace(/[A-Z]/g, (letter) => letter.toLowerCase());
}

/**
 * The handle of a named plot style's placeholder in the dictionary of plot style names, from its
 * name: `Normal`'s is the one the writers count, and every other's comes from `plot-style:NAME`,
 * so it keeps its handle when the drawing around it changes.
 */
export function plotStyleHandle(name: string): string {
  return keyHandle(`plot-style:${plotStyleKey(name)}`);
}

/** The table a layout's page setup names: its own, or the drawing's, or the mode's default. */
export function layoutPlotStyleTable(
  drawing: { readonly plotStyles?: Drawing["plotStyles"] | undefined },
  layout: Pick<Layout, "plotStyle">,
): string {
  return (
    layout.plotStyle ??
    drawing.plotStyles?.table ??
    (namedPlotting(drawing) ? DEFAULT_NAMED_PLOT_STYLE_TABLE : DEFAULT_PLOT_STYLE_TABLE)
  );
}

/**
 * What is wrong with a table for a drawing in its mode, or undefined: a drawing that plots by
 * color names a `.ctb`, and one with named plot styles a `.stb`.
 */
export function plotStyleTableModeProblem(table: string, named: boolean): string | undefined {
  const stb = /\.stb$/i.test(table);

  if (named && !stb) {
    return `The drawing plots with named plot styles, so a page setup names a .stb table, not ${JSON.stringify(table)}`;
  }

  if (!named && stb) {
    return `The drawing plots by color, so a page setup names a .ctb table, not ${JSON.stringify(table)}. Give plotStyles its named styles to plot with a .stb table`;
  }

  return undefined;
}
