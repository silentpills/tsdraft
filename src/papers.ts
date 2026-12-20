// The paper a layout may have, and the plot style tables its page setup may name. This is the
// one list of each: `lint`, the writers and `toSVG` all read it.
import { isNumber, isObjectOrArray, isString } from "./guards.ts";
import type { PaperUnit } from "./paper.ts";

/** What tsdraft knows of a paper size. */
export interface PaperInfo {
  /** The name the leading CAD app stores for the size in a page setup for `DWG To PDF.pc3`. */
  readonly media: string;
  /** The unit of the size, and of everything drawn on a layout of this paper. */
  readonly units: PaperUnit;
  /** The width of a layout of this paper, which is its longer side. */
  readonly width: number;
  readonly height: number;
  /**
   * The medium as the plotter holds it, which the page setup stores: its width and height, and
   * the plot's rotation on it, as DXF group 73 holds it. 0 plots the layout as it is, on a medium
   * as wide as the layout. 1 turns it a quarter turn onto a medium held upright, as the leading CAD
   * app's own landscape page setup on that medium does, and the PDF shows
   * the page turned back, landscape.
   */
  readonly medium: {
    readonly width: number;
    readonly height: number;
    readonly rotation: 0 | 1;
  };
  /**
   * The part of the sheet the plotter prints on, as its lower-left and upper-right corners
   * from the sheet's lower-left corner: `[left, bottom, right, top]`. A full-bleed size prints
   * to every edge.
   */
  readonly printable: readonly [left: number, bottom: number, right: number, top: number];
}

/**
 * Every paper a layout may have. Each is a size that the leading CAD app's `DWG To PDF.pc3` offers
 * as full bleed, with no margin the plotter keeps clear, and a layout of each is landscape, with
 * the longer side across. The plotter holds `ARCH E` upright, so its plot is turned a quarter turn
 * onto it. The list is closed because a page setup names its paper by the name the plotter
 * gives it, and that app plots a layout whose paper the plotter does not have on another size.
 */
export const PAPERS = {
  "ARCH A": inches("ARCH_full_bleed_A_(12.00_x_9.00_Inches)", 12, 9),
  "ARCH B": inches("ARCH_full_bleed_B_(18.00_x_12.00_Inches)", 18, 12),
  "ARCH C": inches("ARCH_full_bleed_C_(24.00_x_18.00_Inches)", 24, 18),
  "ARCH D": inches("ARCH_full_bleed_D_(36.00_x_24.00_Inches)", 36, 24),
  "ARCH E": inches("ARCH_full_bleed_E_(36.00_x_48.00_Inches)", 48, 36, 1),
  "ANSI A": inches("ANSI_full_bleed_A_(11.00_x_8.50_Inches)", 11, 8.5),
  "ANSI B": inches("ANSI_full_bleed_B_(17.00_x_11.00_Inches)", 17, 11),
  "ANSI C": inches("ANSI_full_bleed_C_(22.00_x_17.00_Inches)", 22, 17),
  "ANSI D": inches("ANSI_full_bleed_D_(34.00_x_22.00_Inches)", 34, 22),
} as const satisfies Readonly<Record<string, PaperInfo>>;

/** A paper in inches, `width` across the layout, on a medium the plot turns `rotation` onto. */
function inches<M extends string, W extends number, H extends number>(
  media: M,
  width: W,
  height: H,
  rotation: 0 | 1 = 0,
) {
  const medium =
    rotation === 0 ? { width, height, rotation } : { width: height, height: width, rotation };

  return { media, units: "in", width, height, medium, printable: [0, 0, width, height] } as const;
}

const MM_PER_INCH = 25.4;

/** The name of a paper a layout may have. */
export type Paper = keyof typeof PAPERS;

/**
 * A paper size of the drawing's own, which a firm adds to its `DWG To PDF.pc3` as a custom size:
 * full bleed, `width` across and `height` up, plotted as it is onto a medium of that size.
 *
 * ```ts
 * { name: "APOLLO 18X26", width: 26, height: 18 }
 * ```
 */
export interface CustomPaper {
  /** The size's name in the plotter, such as `"APOLLO 18X26"`. */
  readonly name: string;
  /** The width of the layout, in `units`. */
  readonly width: number;
  readonly height: number;
  /** Defaults to `"in"`. */
  readonly units?: PaperUnit;
  /**
   * The name the page setup stores, which the plotter gives the size. Defaults to the name, then
   * its size, as `DWG To PDF.pc3` names a custom size: `APOLLO 18X26_(26.00_x_18.00_Inches)`.
   */
  readonly media?: string;
}

/** A layout's paper: one of `PAPERS` by its name, or a size of the drawing's own. */
export type LayoutPaper = string | CustomPaper;

/** The most either side of a custom paper may be, in inches: the plotter's largest medium. */
export const CUSTOM_PAPER_MOST = 200;

/** The paper each custom paper is, worked out once for each object. */
const customPapers = new WeakMap<CustomPaper, PaperInfo | null>();

/**
 * What tsdraft knows of a paper, or undefined for a name that is not in `PAPERS` and a custom
 * paper `paperProblem` refuses.
 */
export function paperInfo(paper: LayoutPaper): PaperInfo | undefined {
  if (isString(paper)) return isPaper(paper) ? PAPERS[paper] : undefined;

  if (!isObjectOrArray(paper) || Array.isArray(paper)) return undefined;
  let info = customPapers.get(paper);

  if (info === undefined) customPapers.set(paper, (info = customPaperInfo(paper) ?? null));

  return info ?? undefined;
}

/** The name a layout's paper goes by: its name in `PAPERS`, or a custom paper's own. */
export function paperName(paper: LayoutPaper): string {
  return isString(paper) ? paper : String(paper?.name);
}

/** A custom paper's fields, each as given, as from plain JavaScript. */
interface CustomPaperGiven {
  readonly name?: unknown;
  readonly width?: unknown;
  readonly height?: unknown;
  readonly units?: unknown;
  readonly media?: unknown;
}

/** A custom paper's sizes and medium, or undefined for one whose fields are wrong. */
/** True for a string that holds a control character, U+0000 to U+001F or U+007F. */
function hasControlCharacter(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);

    if (code < 0x20 || code === 0x7f) return true;
  }

  return false;
}

function customPaperInfo(paper: CustomPaperGiven): PaperInfo | undefined {
  const { name, width, height, media } = paper;
  const units = paper.units ?? "in";
  const most = units === "mm" ? CUSTOM_PAPER_MOST * MM_PER_INCH : CUSTOM_PAPER_MOST;

  const inRange = (value: number): boolean => Number.isFinite(value) && value > 0 && value <= most;

  if (
    !isString(name) ||
    !/^[^"<>|*?\\/:]{1,64}$/.test(name) ||
    hasControlCharacter(name) ||
    name.trim() !== name ||
    (units !== "in" && units !== "mm") ||
    !isNumber(width) ||
    !inRange(width) ||
    !isNumber(height) ||
    !inRange(height) ||
    (media !== undefined &&
      (!isString(media) || media.length === 0 || media.length > 255 || hasControlCharacter(media)))
  )
    return undefined;
  const label = units === "in" ? "Inches" : "MM";

  return {
    media: media ?? `${name}_(${width.toFixed(2)}_x_${height.toFixed(2)}_${label})`,
    units,
    width,
    height,
    medium: { width, height, rotation: 0 },
    printable: [0, 0, width, height],
  };
}

function isPaper(name: string): name is Paper {
  return Object.hasOwn(PAPERS, name);
}

/**
 * The plot style tables a layout's page setup may name, which are color-dependent tables that
 * the leading CAD app installs. `monochrome.ctb` plots every color in black, `acad.ctb` each in its
 * own color, `Grayscale.ctb` each in a gray of its own, and `DWF Virtual Pens.ctb` each in the
 * color of its pen. Each but `DWF Virtual Pens.ctb` plots a line at the lineweight it has; that one
 * plots every line 0.254 mm wide.
 */
export const PLOT_STYLE_TABLES = [
  "monochrome.ctb",
  "acad.ctb",
  "Grayscale.ctb",
  "DWF Virtual Pens.ctb",
] as const;

/** The name of a plot style table a layout may have. */
export type PlotStyleTable = (typeof PLOT_STYLE_TABLES)[number];

/** The plot style table of a layout that names none. */
export const DEFAULT_PLOT_STYLE_TABLE: PlotStyleTable = "monochrome.ctb";

/** The plotter of every layout's page setup, by the name of its configuration file. */
export const PLOTTER = "DWG To PDF.pc3";

/**
 * A paper length in millimetres as the leading CAD app holds it in a page setup: the nearest number
 * that fits in four bytes, which for 36 inches is 914.4000244140625.
 */
export function paperMillimetres(length: number, units: PaperUnit): number {
  return Math.fround(units === "in" ? length * MM_PER_INCH : length);
}

/**
 * The strip the plotter keeps clear at each edge of the medium, `[left, bottom, right, top]` in
 * the paper's units, as the page setup holds them: in the medium's own orientation. A plot
 * turned onto a medium held upright puts the layout's bottom edge on the medium's left and the
 * layout's left edge at the medium's top.
 */
export function mediumMargins(
  paper: PaperInfo,
): readonly [left: number, bottom: number, right: number, top: number] {
  const [left, bottom, right, top] = paper.printable;
  const margins = [left, bottom, paper.width - right, paper.height - top] as const;

  if (paper.medium.rotation === 0) return margins;

  return [margins[1], margins[2], margins[3], margins[0]];
}

/** A length a page setup holds in millimetres, in the paper's units. */
export function fromMillimetres(length: number, units: PaperUnit): number {
  return units === "in" ? length / MM_PER_INCH : length;
}
