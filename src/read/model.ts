// The read model: what a reader of a drawing file gives. It is not a `Drawing`. It holds what a
// drawing file states about its tables, its blocks, its xrefs and its layouts, a census of what
// each space draws and, for a read that asks for it, what each space draws, and is never
// written back.
import type { ParagraphColumns } from "../paragraphs.ts";
import type { Point } from "../drawing.ts";
import type { KnotSpacing } from "../curves.ts";

/** The format of a `DrawingRead`. A reader gives the format it was built for. */
export const READ_FORMAT = 1;

/** A handle as its digits, in capitals and with no leading zero. */
export const canonicalHandle = (handle: string): string =>
  handle.replace(/^0+(?=.)/, "").toUpperCase();

/**
 * White space at the ends of a group's text: ASCII's and U+00A0, what `trim` takes from text read
 * as Latin-1, as a DXF's is.
 */
const isEnd = (c: number): boolean => c === 0x20 || (c >= 0x09 && c <= 0x0d) || c === 0xa0;

const isHexDigit = (c: number): boolean =>
  (c >= 0x30 && c <= 0x39) || (c >= 0x41 && c <= 0x46) || (c >= 0x61 && c <= 0x66);

/**
 * The handle a group's text names, `canonicalHandle`'s, past white space at either end, as the
 * readers of both formats take it; undefined for text that is not then 1 to 16 hexadecimal digits,
 * or that names a handle of `below` or more, which no object of the file can have. It reads the
 * white space at each end and at most 16 characters between.
 */
export function handleText(value: string, below?: bigint): string | undefined {
  let from = 0;
  let to = value.length;

  while (from < to && isEnd(value.charCodeAt(from))) from++;

  while (to > from && isEnd(value.charCodeAt(to - 1))) to--;

  if (to - from < 1 || to - from > 16) return undefined;
  let digits = "";

  for (let k = from; k < to; k++) {
    const c = value.charCodeAt(k);

    if (!isHexDigit(c)) return undefined;
    digits += String.fromCharCode(c);
  }

  if (below !== undefined && BigInt(`0x${digits}`) >= below) return undefined;

  return canonicalHandle(digits);
}

/**
 * A handle as the readers key and compare one, `canonicalHandle`'s, so that every spelling of it
 * finds it; undefined for a value that is not 1 to 16 hexadecimal digits, which finds nothing.
 */
export const handleKey = (handle: string | undefined): string | undefined =>
  handle !== undefined && /^[0-9A-Fa-f]{1,16}$/.test(handle) ? canonicalHandle(handle) : undefined;

/** What a map keyed by `handleKey` holds for a handle, in any spelling of it. */
export function byHandle<T>(
  map: ReadonlyMap<string, T>,
  handle: string | undefined,
): T | undefined {
  const key = handleKey(handle);

  return key === undefined ? undefined : map.get(key);
}

/** The valid handles of a set as `handleKey`s. */
export function handleKeys(handles: Iterable<string>): ReadonlySet<string> {
  const out = new Set<string>();

  for (const handle of handles) {
    const key = handleKey(handle);

    if (key !== undefined) out.add(key);
  }

  return out;
}

/**
 * What a reader read from one drawing file. Its size grows with the file's tables, and with
 * its entities only up to the limit of each list: `CENSUS_LIMIT` for a space's census, its
 * viewports and its inserts and for the fields, `BLOCK_ITEMS` for the blocks, `GEOMETRY_ITEMS`
 * for what the spaces draw, 64 heights for one `MTEXT` and 1,000 tags for one insert. Every
 * object keyed by names from the file, such as a census's `layers`, has no prototype, so any
 * name is a key.
 */
export interface DrawingRead {
  readonly format: typeof READ_FORMAT;
  /** The SHA-256 of the file's bytes, as 64 lower-case hexadecimal digits. */
  readonly sha256: string;
  /** How many bytes the file holds. */
  readonly bytes: number;
  /** `$ACADVER`, such as `AC1032`, when the file states it. */
  readonly version?: string;
  /** `$DWGCODEPAGE`, such as `ANSI_1252`, when the file states it. */
  readonly codepage?: string;
  /**
   * The encoding the reader decoded the file's text with: a WHATWG label, or `ibm437` or
   * `ibm850` for the two DOS code pages.
   */
  readonly encoding: string;
  /**
   * The format of the bytes read, where the reader says: `dxf` or `dwg`. A DWG stores what a DXF
   * leaves to the program that reads it, such as where a justified text starts, so `lintEdit`
   * refuses more of an edit of one. A reader built for an earlier tsdraft gives none.
   */
  readonly fileFormat?: "dxf" | "dwg";
  readonly header: ReadHeader;
  readonly layers: readonly ReadLayer[];
  readonly linetypes: readonly ReadLinetype[];
  readonly textStyles: readonly ReadTextStyle[];
  readonly dimensionStyles: readonly ReadDimensionStyle[];
  /**
   * The multileader styles the file's dictionary of them names, in its order. A reader built for
   * an earlier tsdraft gives none.
   */
  readonly leaderStyles?: readonly ReadLeaderStyle[];
  /** The table styles the file's dictionary of table styles names. */
  readonly tableStyles: readonly ReadTableStyle[];
  /**
   * Each block that is not a space or an xref. The pictures of dimensions and tables, the blocks
   * `*D` or `*T` and a number, are kept by a read with `geometry` alone.
   */
  readonly blocks: readonly ReadBlock[];
  readonly xrefs: readonly ReadXref[];
  /**
   * Each image definition of the file's dictionary of them, in the order of the dictionary, those
   * no image uses among them: the leading CAD app keeps one through a save and a purge.
   */
  readonly images: readonly ReadImageDefinition[];
  /**
   * Each PDF definition of the file's dictionary of them, in the order of the dictionary, those no
   * underlay uses among them: the leading CAD app keeps one through a save and a purge.
   */
  readonly underlays: readonly ReadUnderlayDefinition[];
  /**
   * The dictionary variable `PDFFRAME`: `false` when underlays' frames neither show nor plot,
   * `"screen"` when they show and do not plot. Left out when they show and plot, as with none.
   */
  readonly underlayFrame?: false | "screen";
  /** Model space: its census, and with `geometry` what it draws. */
  readonly model: ReadSpace;
  /** Each layout of paper space, in the order of its tab. */
  readonly layouts: readonly ReadLayout[];
  /** Each field of an `MTEXT`, of model space, a layout or a block. */
  readonly fields: readonly ReadField[];
  /**
   * Field codes that are not kept, counted by kind, such as `\AcVar SaveDate`, with `not on an
   * MTEXT` for a field of a text or an attribute, `past the limit` for those past
   * `CENSUS_LIMIT`, and `field text past the limit` for each `MTEXT` whose `fieldText` is `"not
   * kept"` because the reader's budget for the text of fields ran out.
   */
  readonly otherFields: Readonly<Record<string, number>>;
  /** What the reader did not understand, counted by kind. */
  readonly unread: ReadUnread;
  /**
   * The record each edit of tsdraft's keeps of its additions, from the dictionary `TSDRAFT`. A
   * reader built for an earlier tsdraft gives none.
   */
  readonly edits?: readonly ReadEditRecord[];
  /** The tab the file opens on and the view it shows there, when the file states one. */
  readonly opensAt?: ReadView;
  /**
   * The part of the file a read with `only` kept: each layout as the file spells it, and each area
   * with its lower corner first. Model space counts what it left out under `outside what was read`.
   */
  readonly only?: ReadPart;
  /** The blocks `ReadOptions.blocks` named, each handle in capitals without leading zeros. */
  readonly blocksAsked?: readonly string[];
}

/** What a reader reads. */
export interface ReadOptions {
  /**
   * True to read what model space and each layout draws, into their `entities`, and the
   * attributes of each insert. Without it a space holds its census alone.
   */
  readonly geometry?: boolean;
  /**
   * With `geometry`, keep of the spaces only what these show: each layout named, its paper whole
   * and of model space what its viewports' windows meet, and of model space what each area meets.
   */
  readonly only?: ReadPart;
  /**
   * Blocks by handle, as `ReadBlock.handle` gives it, each kept in a room of its own, a second
   * `BLOCK_ITEMS` apart from the one the other blocks spend in file order, so every other block is
   * kept as it would be without them: the blocks an edit adds, which come after the file's own.
   * At most `MOST_OWN_BLOCKS`.
   */
  readonly blocks?: readonly string[];
  /**
   * Whether the core that checks the read takes `ReadMtext.fieldText`. `readDXF` gives it unless
   * this is `false`. A reader of another format gives it only when this is `true`, so that an
   * older core, which refuses a field it does not know, is given none.
   */
  readonly fieldText?: boolean;
  /** With geometry, read supported static pictures in OLE frames. Off unless asked for. */
  readonly olePictures?: boolean;
  /** With geometry, identify the objects in OLE frames. Reads no linked file. */
  readonly oleObjects?: boolean;
}

/** A part of a file a read keeps: layouts by name, and areas of model space. */
export interface ReadPart {
  /** Layouts of the file, by name, compared without regard to case. */
  readonly layouts?: readonly string[];
  /** Parts of model space, each two corners, such as what a sheet of another file shows of it. */
  readonly areas?: readonly (readonly [Point, Point])[];
}

/** The view a file opens at: a piece of model space, or of a layout's paper. */
export interface ReadView {
  /** The layout it opens on, or none for the model tab. */
  readonly layout?: string;
  /** The point at the middle of the view. */
  readonly center: Point;
  /** How tall and how wide a piece of the space it shows. */
  readonly height: number;
  readonly width: number;
}

/** Header variables, each when the file states it. */
export interface ReadHeader {
  /** `$INSUNITS`: 1 inches, 2 feet, 4 millimeters, 5 centimeters, 6 meters, 21 US survey feet, and others. */
  readonly insunits?: number;
  /** `$MEASUREMENT`: 0 English, 1 metric. */
  readonly measurement?: number;
  readonly ltscale?: number;
  readonly psltscale?: number;
  readonly msltscale?: number;
  readonly dimscale?: number;
  /** `$PDMODE`, the figure points plot as. `pointStyleOf` says what it and `pdsize` draw. */
  readonly pdmode?: number;
  /** `$PDSIZE`, the size of a point's figure: in drawing units above 0, a share of the view below. */
  readonly pdsize?: number;
  /** `$DIMSTYLE`, the current dimension style. */
  readonly dimstyle?: string;
  /** `$TEXTSTYLE`, the current text style. */
  readonly textstyle?: string;
  /** `$HANDSEED`, past every handle the file holds, as hexadecimal digits in capitals. */
  readonly handseed?: string;
  /** `$CLAYER`, the current layer, which is never frozen. */
  readonly clayer?: string;
  /**
   * The dictionary variable `WIPEOUTFRAME`, which the leading CAD app reads of whether wipeouts'
   * frames show: 0 neither shown nor plotted, 1 both, 2 shown and not plotted. A file without it
   * shows and plots them.
   */
  readonly wipeoutFrame?: number;
}

/** A layer of the file's table, with its state as the file holds it. */
export interface ReadLayer {
  readonly handle?: string | undefined;
  readonly name: string;
  /** The color index, 1 to 255, even when the layer is off. */
  readonly color?: number;
  /** A true color as 0xRRGGBB, when the layer has one. */
  readonly trueColor?: number;
  readonly linetype?: string;
  /** In hundredths of a millimeter, or -3 for the default. */
  readonly lineweight?: number;
  readonly on: boolean;
  readonly frozen: boolean;
  readonly locked: boolean;
  readonly plot: boolean;
  /** True for a layer of an xref, named `XREF|LAYER`. */
  readonly xref: boolean;
}

export interface ReadLinetype {
  readonly handle?: string | undefined;
  readonly name: string;
  readonly description?: string;
  /** Each element's length: a dash when positive, a gap when negative, a dot when 0. */
  readonly pattern: readonly number[];
  /** True when an element holds a text or a shape. */
  readonly complex: boolean;
  /**
   * The texts and shapes it draws, as `Linetype.marks` holds them: a text's style by its name,
   * and a shape by its number and its file. Left out when it has none.
   */
  readonly marks?: readonly ReadLinetypeMark[];
}

/** A mark of a linetype as a file holds it. */
export type ReadLinetypeMark =
  | {
      readonly after: number;
      readonly rotation?: number;
      readonly orient?: "absolute" | "upright";
      readonly offset?: Point;
      readonly text: string;
      readonly style: string;
      readonly height: number;
    }
  | {
      readonly after: number;
      readonly rotation?: number;
      readonly orient?: "absolute" | "upright";
      readonly offset?: Point;
      readonly glyph: number;
      readonly file: string;
      readonly scale: number;
    };

export interface ReadTextStyle {
  readonly handle?: string | undefined;
  readonly name: string;
  /** The font file, such as `arial.ttf` or `romans.shx`. */
  readonly font?: string;
  readonly bigFont?: string;
  /** The TrueType family the style names, when it names one. */
  readonly family?: string;
  /** The height every text of the style takes, or 0 when each sets its own. */
  readonly height?: number;
  readonly widthFactor?: number;
  /** Degrees. */
  readonly oblique?: number;
  readonly annotative: boolean;
  /** True for a style that holds a shape file and no font. */
  readonly glyphFile: boolean;
}

/** A cell style of a table style, as its file holds it. */
export interface ReadTableCellStyle {
  readonly textStyle: string;
  readonly textHeight: number;
  /** Where its content is: 1 to 3 along the top, left to right, 4 to 6 the middle, 7 to 9 the bottom. */
  readonly alignment: number;
  /** The color index of its text, 0 for ByBlock. */
  readonly color: number;
  /** The color index its cells are filled with, when they are. */
  readonly fill?: number;
  /** Its borders' lineweight in hundredths of a millimeter, or -2 for ByBlock. */
  readonly lineweight: number;
}

/** A table style. */
export interface ReadTableStyle {
  readonly handle?: string | undefined;
  readonly name: string;
  readonly horizontalMargin: number;
  readonly verticalMargin: number;
  readonly title: ReadTableCellStyle;
  readonly header: ReadTableCellStyle;
  readonly data: ReadTableCellStyle;
}

/** A multileader style of the file's dictionary of them, as its record holds its sizes. */
export interface ReadLeaderStyle {
  readonly handle?: string | undefined;
  /** Its name in the dictionary of multileader styles. */
  readonly name: string;
  /** The text style of its note, by name. */
  readonly textStyle?: string;
  /** The height of its note's text, before `scale`. */
  readonly textHeight: number;
  /** The size of its arrowhead, before `scale`. */
  readonly arrowSize: number;
  /** The block it draws each arrowhead with, such as `_Open`. Missing for closed filled. */
  readonly arrowheadBlock?: string;
  /** The length of its landing, before `scale`. */
  readonly landing: number;
  /** The room between the landing and the note, before `scale`. */
  readonly gap: number;
  /** Its overall scale, which multiplies each size. */
  readonly scale: number;
  /** Where its landing meets a note on its left, 0 to 8, as the file holds it. */
  readonly attachment: number;
  /** True when it frames its note. */
  readonly frame: boolean;
  /** 1 when it attaches its note above or below the landing, 0 at its side. */
  readonly direction: number;
  /** How it draws shafts, group 173: straight, as a curve through their points, or not at all. */
  readonly shaft?: "straight" | "curved" | "none";
  /** Group 291: true when it draws a landing. */
  readonly dogleg?: boolean;
}

export interface ReadDimensionStyle {
  readonly handle?: string | undefined;
  readonly name: string;
  readonly annotative: boolean;
  /** `DIMSCALE`, the overall scale. */
  readonly scale?: number;
  /** `DIMTXT`, the height of its text before the overall scale. */
  readonly textHeight?: number;
  /** `DIMASZ`. */
  readonly arrowSize?: number;
  /** The text style `DIMTXSTY` names. */
  readonly textStyle?: string;
  /**
   * `DIMLUNIT`, the units it writes lengths in: 1 scientific, 2 decimal, 3 engineering, 4
   * architectural, 5 fractional, 6 the system's.
   */
  readonly lengthUnits?: number;
  /** `DIMDEC`. */
  readonly precision?: number;
  /** `DIMLFAC`, which multiplies every length it writes. */
  readonly lengthFactor?: number;
  /** `DIMPOST`. */
  readonly suffix?: string;
  /** `DIMTAD`: 0 centers the text in a break of the dimension line, 1 puts it above. */
  readonly textVertical?: number;
  /** `DIMTIX`: 1 keeps the text between the extension lines whatever fits. */
  readonly textInside?: number;
  /** `DIMTMOVE` moves text along the line (0), on a leader (1) or freely (2). */
  readonly textMove?: number;
  /** `DIMATFIT`: what moves out first if the text and arrows do not both fit. */
  readonly fitOrder?: number;
  /** `DIMJUST`: 0 centers the text between the extension lines. */
  readonly textJustification?: number;
  /** `DIMSOXD`: 1 suppresses dimension lines outside the extension lines. */
  readonly suppressOutsideLines?: number;
  /** `DIMFRAC`: 0 stacks a fraction across a bar, 1 diagonally, and 2 writes it on the line. */
  readonly fraction?: number;
  /** `DIMTFAC`: the height of a stacked fraction as a share of the text's. */
  readonly fractionScale?: number;
  /** `DIMLWD`, the dimension line's lineweight as group 370 holds one: -2 ByBlock. */
  readonly dimensionLineweight?: number;
  /** `DIMLWE`, the extension lines' lineweight, likewise. */
  readonly extensionLineweight?: number;
  /** The block `DIMBLK` draws each arrowhead with, such as `_ArchTick`. Missing for closed filled. */
  readonly arrowheadBlock?: string;
  /** `DIMTFILL`: 0 no mask behind the text, 1 one in the drawing's background, 2 one in `textFillColor`. */
  readonly textFill?: number;
  /** `DIMTFILLCLR`, the color index of the mask, for a `textFill` of 2. */
  readonly textFillColor?: number;
  /** `DIMEXO`: how far from what it measures an extension line starts. */
  readonly extensionOffset?: number;
  /** `DIMEXE`: how far an extension line runs past the dimension line. */
  readonly extensionBeyond?: number;
  /** `DIMGAP`: the room between the text and the dimension line. */
  readonly textGap?: number;
  /** `DIMDLE`: how far the dimension line runs past an extension line, where it ends in a tick. */
  readonly lineExtension?: number;
  /** `DIMZIN`: which zeros a measurement leaves out. */
  readonly zeros?: number;
  /** `DIMTIH`: 1 keeps the text level between the extension lines, 0 lays it along the line. */
  readonly textLevelInside?: number;
  /** `DIMTOH`: the same, outside them. */
  readonly textLevelOutside?: number;
  /** `DIMTOFL`: 1 draws the dimension line between the extension lines whatever fits. */
  readonly lineInside?: number;
  /** `DIMRND`: what each length it writes is rounded to, or 0 for none. */
  readonly rounding?: number;
  /** `DIMALT`: 1 writes each length in alternate units too. */
  readonly alternateUnits?: number;
  /** `DIMTOL`: 1 writes tolerances after each measurement. */
  readonly tolerances?: number;
  /** `DIMLIM`: 1 writes each measurement as its limits. */
  readonly limits?: number;
  /** `DIMTSZ`: the size of a tick drawn in place of each arrowhead, or 0 for arrowheads. */
  readonly tickSize?: number;
  /** `DIMSAH`: 1 draws its two arrowheads with `firstArrowheadBlock` and `secondArrowheadBlock`. */
  readonly separateArrows?: number;
  /** `DIMCLRD`, the color of its dimension line as group 62 holds one: 0 ByBlock, 256 ByLayer. */
  readonly lineColor?: number;
  /** The block `DIMBLK1` draws the first arrowhead with. Missing for closed filled. */
  readonly firstArrowheadBlock?: string;
  /** The block `DIMBLK2` draws the second arrowhead with. Missing for closed filled. */
  readonly secondArrowheadBlock?: string;
  /** The linetype `DIMLTYPE` names for its dimension line. */
  readonly lineLinetype?: string;
}

/**
 * What a dimension or a leader sets of its dimension style for itself, in its extended data after
 * `DSTYLE`: each field the style holds, where the entity states it. A field it does not state is
 * the style's. An arrowhead's block of `""` sets closed filled in place of the style's block.
 */
export type ReadDimensionStyleOverrides = Partial<
  Omit<ReadDimensionStyle, "handle" | "name" | "annotative">
>;

/** How an entity's extended data holds the value of a field of its dimension style. */
export type DimensionStyleHeld = "number" | "string" | "text style" | "block" | "linetype";

/**
 * The field of a dimension style each group code names, as a dimension style's record and an
 * entity's overrides after `DSTYLE` hold it, and how its value is held: a number, a string, or a
 * handle of a text style, a block or a linetype. Codes 5, 6 and 7 name an arrowhead's block by its
 * name, as a file of R12 does, and 342, 343 and 344 by its handle: in overrides that hold both, the
 * first sets the field.
 */
export const DIMENSION_STYLE_CODES: ReadonlyMap<
  number,
  readonly [field: keyof ReadDimensionStyleOverrides, held: DimensionStyleHeld]
> = new Map([
  [3, ["suffix", "string"]],
  [5, ["arrowheadBlock", "string"]],
  [6, ["firstArrowheadBlock", "string"]],
  [7, ["secondArrowheadBlock", "string"]],
  [40, ["scale", "number"]],
  [41, ["arrowSize", "number"]],
  [42, ["extensionOffset", "number"]],
  [44, ["extensionBeyond", "number"]],
  [45, ["rounding", "number"]],
  [46, ["lineExtension", "number"]],
  [69, ["textFill", "number"]],
  [70, ["textFillColor", "number"]],
  [71, ["tolerances", "number"]],
  [72, ["limits", "number"]],
  [73, ["textLevelInside", "number"]],
  [74, ["textLevelOutside", "number"]],
  [77, ["textVertical", "number"]],
  [78, ["zeros", "number"]],
  [140, ["textHeight", "number"]],
  [142, ["tickSize", "number"]],
  [144, ["lengthFactor", "number"]],
  [146, ["fractionScale", "number"]],
  [147, ["textGap", "number"]],
  [170, ["alternateUnits", "number"]],
  [172, ["lineInside", "number"]],
  [173, ["separateArrows", "number"]],
  [174, ["textInside", "number"]],
  [176, ["lineColor", "number"]],
  [271, ["precision", "number"]],
  [276, ["fraction", "number"]],
  [277, ["lengthUnits", "number"]],
  [279, ["textMove", "number"]],
  [340, ["textStyle", "text style"]],
  [342, ["arrowheadBlock", "block"]],
  [343, ["firstArrowheadBlock", "block"]],
  [344, ["secondArrowheadBlock", "block"]],
  [345, ["lineLinetype", "linetype"]],
  [371, ["dimensionLineweight", "number"]],
  [372, ["extensionLineweight", "number"]],
]);

/** An attribute definition of a block, placed as a text is. */
export interface ReadAttributeDefinition extends ReadTextPlacement {
  readonly handle?: string | undefined;
  readonly tag: string;
  readonly prompt?: string;
  /** Of one of paragraph text, its paragraph's value, with its codes. */
  readonly default?: string;
  readonly layer: string;
  readonly invisible: boolean;
  readonly constant: boolean;
  /** The paragraph of a definition of paragraph text, which the leading CAD app draws. */
  readonly paragraph?: ReadAttributeParagraph;
}

/**
 * The paragraph text an attribute or a definition of more than one line holds, which the leading
 * CAD app draws in the place of its text: an MTEXT of its own, whose value is the attribute's.
 */
export interface ReadAttributeParagraph {
  /** The point of its box that `attachment` names, in the world's coordinates. */
  readonly at: Point;
  /** The height its text starts at. */
  readonly height: number;
  /** The width it wraps at, or 0 when it does not wrap. */
  readonly width: number;
  /** 1 top left, 2 top center, 3 top right, 4 to 6 the middle, 7 to 9 the bottom. */
  readonly attachment: number;
  /** The direction of its lines, in degrees counterclockwise. */
  readonly rotation: number;
  /** Its text style, `Standard` when the file names none. */
  readonly style: string;
  /** The factor of its line spacing, 1 when the file states none. */
  readonly lineSpacing: number;
  readonly lineSpacingStyle: "at-least" | "exactly";
  /**
   * True when it is seen from below, as an insert that mirrors its block holds it: its lines run
   * along `rotation` with their tops to its right.
   */
  readonly mirrored?: boolean;
}

/** A color of a color book: the book's name and the color's, such as `RAL CLASSIC` and `RAL 5005`. */
export interface ReadColorBook {
  readonly book: string;
  readonly name: string;
}

/**
 * What every entity keeps: its handle, its layer, and the pen it sets for itself. Each part of
 * the pen is left out when it is the default, ByLayer.
 */
export interface ReadEntityBase {
  readonly handle?: string | undefined;
  readonly layer: string;
  /** Group 62: a color index from 1 to 255, or 0 for ByBlock. */
  readonly color?: number;
  /** Group 420: a true color as 0xRRGGBB. */
  readonly trueColor?: number;
  /** Group 430: a color of a color book, which `trueColor` holds as well. */
  readonly colorBook?: ReadColorBook;
  /**
   * Group 440: how opaque the entity is, from 0 to 255 with 255 opaque, or `"ByBlock"`. A percent
   * of transparency is `Math.round(100 - alpha / 2.55)`, from 0 to 90 for every alpha CAD
   * programs' own commands make; a file may hold another, which gives more than 90 below 25.
   */
  readonly alpha?: number | "ByBlock";
  /** Group 6: a linetype's name, or `ByBlock`. */
  readonly linetype?: string;
  /** Group 370: hundredths of a millimeter, or -2 for ByBlock and -3 for the default. */
  readonly lineweight?: number;
  /** Group 48: the entity's own linetype scale. Left out at 1. */
  readonly linetypeScale?: number;
  /** The mark an edit of tsdraft's gave the entity when it added it. */
  readonly mark?: ReadMark;
}

/**
 * A color as an entity holds one: `color` an index, 0 for ByBlock, or `trueColor`, and neither for
 * ByLayer.
 */
export type ReadColor = Pick<ReadEntityBase, "color" | "trueColor">;

/**
 * A color from the 32 bits a file holds for one, signed or not, by their top byte: 0xC0 ByLayer,
 * 0xC1 ByBlock, 0xC2 a true color in the low 24 bits, 0xC3 an index in the low 8. Undefined for
 * any other, which is none of these, and for a number that is not a whole one from -2^31 to
 * 2^32 - 1, which 32 bits cannot hold.
 */
export function readColor(bits: number): ReadColor | undefined {
  if (!Number.isInteger(bits) || bits < -(2 ** 31) || bits > 2 ** 32 - 1) return undefined;

  switch (bits >>> 24) {
    case 0xc0:
      return {};
    case 0xc1:
      return { color: 0 };
    case 0xc2:
      return { trueColor: bits & 0xffffff };
    case 0xc3:
      return { color: bits & 0xff };
    default:
      return undefined;
  }
}

/**
 * The mark tsdraft gives what an edit adds, in its extended data under `TSDRAFT`: the mark's
 * format, the edit's name, the addition's id, the handle it was written with, and a hash of what it
 * held then.
 */
export interface ReadMark {
  readonly format: string;
  readonly name: string;
  readonly id: string;
  readonly handle: string;
  readonly hash: string;
}

/** The record of one edit's additions: each id and the handle it was written with. */
export interface ReadEditRecord {
  /** The edit's name. */
  readonly name: string;
  /** The handle of the record's `XRECORD`. */
  readonly handle?: string | undefined;
  readonly additions: readonly { readonly id: string; readonly handle: string }[];
}

/**
 * Where a text, an attribute or an attribute definition is, and how it is justified, in the
 * world's coordinates.
 */
export interface ReadTextPlacement {
  /** Where the leading CAD app starts to draw the text: the left end of its baseline. */
  readonly at: Point;
  /**
   * Where `at` comes from: `file`, the point the file stores; `widths`, worked out from
   * `alignAt` with tsdraft's widths of the font's characters, for a justified text whose file
   * stores its alignment point as its start; and `alignment`, `alignAt` itself, for such a text
   * whose start the widths do not give.
   */
  readonly startFrom: "file" | "widths" | "alignment";
  /** The first point as the file stores it. */
  readonly stored: Point;
  /** The point a justified text is justified to. Missing for a text on the left of its baseline. */
  readonly alignAt?: Point;
  readonly height: number;
  /** Degrees counterclockwise. */
  readonly rotation: number;
  /** Its text style, `Standard` when the file names none. */
  readonly style: string;
  /**
   * Where `alignAt` is along its line, as a `Text` has it, or `aligned` and `fit`, which fit the
   * text between its two points, and `middle`, which centers it both ways. Left out for `left`.
   */
  readonly align?: "center" | "right" | "aligned" | "middle" | "fit";
  /** Where `alignAt` is up and down its line, as a `Text` has it. Left out for `baseline`. */
  readonly valign?: "bottom" | "middle" | "top";
  /** Left out at 1. */
  readonly widthFactor?: number;
  /** Degrees to the right. Left out at 0. */
  readonly oblique?: number;
  /** True when it is drawn mirrored along its baseline, reading backward. */
  readonly backward?: boolean;
  /** True when it is drawn mirrored across its baseline. */
  readonly upsideDown?: boolean;
}

export interface ReadLine extends ReadEntityBase {
  readonly kind: "line";
  readonly from: Point;
  readonly to: Point;
}

/**
 * A polyline in its plane: a lightweight one, or a 2D one with its vertices. Its sides are
 * straight or arcs, and may be wide, as a `Polyline`'s are.
 */
export interface ReadPolyline extends ReadEntityBase {
  readonly kind: "polyline";
  readonly points: readonly Point[];
  readonly closed: boolean;
  /**
   * The bulge of each side, one for each, as a `Polyline` holds them, in the world's coordinates:
   * greater than 0 for an arc that turns counterclockwise. Left out when every side is straight.
   */
  readonly bulges?: readonly number[];
  /** The width of every side. Left out at 0, and when the file gives each side its own. */
  readonly width?: number;
  /** The width at the start and the end of each side, one pair for each. Left out when none is not 0. */
  readonly widths?: readonly (readonly [start: number, end: number])[];
  /** True when the linetype's pattern runs on past each vertex, group 70's 128. Left out when not. */
  readonly linetypeGeneration?: true;
  /** True for a 2D polyline, whose vertices are records of their own. Left out for a light one. */
  readonly heavy?: true;
}

export interface ReadCircle extends ReadEntityBase {
  readonly kind: "circle";
  readonly center: Point;
  readonly radius: number;
}

export interface ReadArc extends ReadEntityBase {
  readonly kind: "arc";
  readonly center: Point;
  readonly radius: number;
  /** Degrees counterclockwise. */
  readonly start: number;
  readonly end: number;
}

/** A text of one line. */
export interface ReadText extends ReadEntityBase, ReadTextPlacement {
  readonly kind: "text";
  /** As the leading CAD app holds it, with `%%d` and the other codes as they are written. */
  readonly value: string;
}

/** An attribute of an insert, where the file places it. */
export interface ReadAttribute extends ReadEntityBase, ReadTextPlacement {
  readonly tag: string;
  /** Of one of paragraph text, its paragraph's value, with its codes. */
  readonly value: string;
  /** True for an attribute that does not show. */
  readonly invisible?: boolean;
  /** The paragraph of an attribute of paragraph text, which the leading CAD app draws. */
  readonly paragraph?: ReadAttributeParagraph;
}

export interface ReadInsert extends ReadEntityBase {
  readonly kind: "insert";
  readonly block: string;
  /** The handle of the block's record. */
  readonly blockHandle?: string;
  readonly at: Point;
  readonly scale: readonly [x: number, y: number];
  readonly rotation: number;
  /** Whether the insert sets each attribute, by its tag: true when its value is not empty. */
  readonly tags: Readonly<Record<string, boolean>>;
  /** Each attribute, in the order of the file, when the read asked for geometry. */
  readonly attributes?: readonly ReadAttribute[];
  /**
   * For an array of the block, a `MINSERT`: how many columns and rows it places, and how far apart,
   * along the insert's own axes, turned with it. Missing for one.
   */
  readonly array?: {
    readonly columns: number;
    readonly rows: number;
    readonly columnSpacing: number;
    readonly rowSpacing: number;
  };
  /**
   * The clip of the block it places, as an xref's or a block's clip holds it: a polygon of three
   * or more points in the block's coordinates. It shows only what lies inside, or with
   * `inverted` only what lies outside.
   */
  readonly clip?: { readonly outline: readonly Point[]; readonly inverted?: boolean };
}

/**
 * A paragraph text. Its value keeps its formatting codes, such as `\P` between paragraphs, and
 * `layoutMtext` lays it out.
 */
export interface ReadMtext extends ReadEntityBase {
  readonly kind: "mtext";
  /** The point of its box that `attachment` names. */
  readonly at: Point;
  /** The height its text starts at. */
  readonly height: number;
  /** The width it wraps at, or 0 when it does not wrap. */
  readonly width: number;
  /** 1 top left, 2 top center, 3 top right, 4 to 6 the middle, 7 to 9 the bottom. */
  readonly attachment: number;
  /** Degrees counterclockwise. */
  readonly rotation: number;
  /** Its text style, `Standard` when the file names none. */
  readonly style: string;
  /** As the leading CAD app holds it. */
  readonly value: string;
  /** The factor of its line spacing, 1 when the file states none. */
  readonly lineSpacing: number;
  /** How its line spacing is taken: as the least, or exactly. */
  readonly lineSpacingStyle: "at-least" | "exactly";
  /**
   * Its columns, each `width` wide, as a paragraph's: a count for static ones, none for dynamic
   * ones, and heights for dynamic ones of a height each, up to the first of 0.
   */
  readonly columns?: ParagraphColumns;
  /**
   * The mask behind it, over its box grown by `offsetFactor` times its height less one: in the
   * drawing's background where `color` and `trueColor` are left out, or in a color of its own.
   */
  readonly mask?: ReadMask;
  /**
   * When its text is made of fields: the text with `%<\_FldIdx n>%` where the n-th field shows,
   * and each field; `"not kept"` when it may show fields the reader did not keep. A reader gives
   * it only when `ReadOptions.fieldText` asks for it, as `readDXF` does unless it is `false`.
   */
  readonly fieldText?: ReadFieldText | "not kept";
}

/** The text of an `MTEXT` made of fields, as the file saved it. */
export interface ReadFieldText {
  /** The text, with `%<\_FldIdx n>%` where the n-th of `parts` shows. */
  readonly template: string;
  /** In the order `%<\_FldIdx n>%` numbers them: the root field's children in order. 1 to 64. */
  readonly parts: readonly ReadFieldPart[];
}

/** A field of a text made of fields. */
export interface ReadFieldPart {
  /** The field's code, such as `\AcVar ctab`. */
  readonly code: string;
  /** What it showed when the file was saved: its value string. */
  readonly value: string;
  /** Its evaluation options: a DXF's FIELD group 91. */
  readonly evaluation: number;
}

/** A text's background mask, as an MTEXT holds it. */
export interface ReadMask {
  /** Group 63: a color index, when the mask is not in the drawing's background. */
  readonly color?: number;
  /** Group 421: a true color as 0xRRGGBB, when it is not in the background. */
  readonly trueColor?: number;
  /** Group 45. */
  readonly offsetFactor: number;
}

/** What a dimension's text draws over its line and below it, each when it draws one. */
export interface DimensionTextParts {
  readonly text?: string;
  readonly textBelow?: string;
}

/**
 * A dimension's text as a file holds it, cut at its first `\\X` into what it draws over its line
 * and below it. A text of `<>` alone over the line is the measurement, and is left out.
 */
export function dimensionTextParts(held: string): DimensionTextParts {
  let at = -1;

  // A backslash escapes the character after it, so a doubled backslash and an X are text.
  for (let i = 0; i < held.length - 1; i++) {
    if (held[i] !== "\\") continue;

    if (held[i + 1] === "X") {
      at = i;
      break;
    }

    i++;
  }

  if (at < 0) return held === "" || held === "<>" ? {} : { text: held };
  const text = held.slice(0, at);

  return { ...(text !== "<>" && { text }), textBelow: held.slice(at + 2) };
}

/** A linear or an aligned dimension. */
export interface ReadDimension extends ReadEntityBase {
  readonly kind: "dimension";
  /** `linear`, which measures along `angle`, or `aligned`, which measures along its points. */
  readonly type: "linear" | "aligned";
  /** The two points it measures between, which its extension lines start at. */
  readonly from: Point;
  readonly to: Point;
  /** The point where its dimension line meets its second extension line. */
  readonly line: Point;
  /** Degrees: the direction a linear dimension measures along. Left out at 0. */
  readonly angle?: number;
  /** The point stored for its text, which can differ from the middle of the drawn text. */
  readonly textAt: Point;
  /** True when the drafter placed its text. */
  readonly placed?: boolean;
  /**
   * What it measures, as the file states it: 1 where a file after R12 leaves it out, as the leading
   * CAD app does for 1, and -1 where that app has not worked it out. Missing from an R12 file.
   */
  readonly measurement?: number;
  /** The text it draws in place of its measurement, where `<>` stands for it. */
  readonly text?: string;
  /** The words it draws below its line, which the file holds after `\\X` in its text. */
  readonly textBelow?: string;
  /** Its dimension style, `Standard` when the file names none. */
  readonly style: string;
  /** The block of its picture, `*D` and a number, when it has one. */
  readonly block?: string;
  /** The handle of that block's record. */
  readonly blockHandle?: string;
  /** What it sets of its dimension style for itself. */
  readonly overrides?: ReadDimensionStyleOverrides;
}

/** A radius, a diameter or a jogged radius dimension. */
export interface ReadRadialDimension extends ReadEntityBase {
  readonly kind: "radial-dimension";
  readonly type: "radius" | "diameter" | "jogged-radius";
  /** The center of the circle or arc it measures. */
  readonly center: Point;
  /** The point of the circle or arc its line meets. */
  readonly point: Point;
  /** A jogged radius dimension's: where its line starts, and the middle of its jog. */
  readonly start?: Point;
  readonly jog?: Point;
  /** The middle of its text. */
  readonly textAt: Point;
  /** True where the file holds its text where it was placed, not where the leading CAD app puts it. */
  readonly placed?: boolean;
  /** What it measures, as the file states it, as `ReadDimension`'s. */
  readonly measurement?: number;
  readonly text?: string;
  readonly textBelow?: string;
  readonly style: string;
  readonly block?: string;
  readonly blockHandle?: string;
  readonly overrides?: ReadDimensionStyleOverrides;
}

/**
 * An angular dimension: by three points, its vertex and a point of each line, or by two lines,
 * each by two points, which need not meet.
 */
export interface ReadAngularDimension extends ReadEntityBase {
  readonly kind: "angular-dimension";
  readonly type: "three-point" | "two-line";
  /** By three points: where the lines meet, and a point of each. */
  readonly vertex?: Point;
  readonly from?: Point;
  readonly to?: Point;
  /** By two lines: each line, by two of its points. */
  readonly first?: readonly [Point, Point];
  readonly second?: readonly [Point, Point];
  /** A point its arc passes through. */
  readonly at: Point;
  /** The middle of its text. */
  readonly textAt: Point;
  /** True where the file holds its text where it was placed, not where the leading CAD app puts it. */
  readonly placed?: boolean;
  /** The angle it measures, in degrees, as the file states it; -1 where the file says -1. */
  readonly measurement?: number;
  readonly text?: string;
  readonly textBelow?: string;
  readonly style: string;
  readonly block?: string;
  readonly blockHandle?: string;
  readonly overrides?: ReadDimensionStyleOverrides;
}

/**
 * An ordinate dimension: the distance from `origin` to `feature` along X or Y, as `axis` says, on
 * a leader to `leaderEnd`. One drawn in a turned coordinate system is left out, as an entity
 * of another kind.
 */
export interface ReadOrdinateDimension extends ReadEntityBase {
  readonly kind: "ordinate-dimension";
  readonly axis: "x" | "y";
  readonly origin: Point;
  readonly feature: Point;
  readonly leaderEnd: Point;
  /** The middle of its text. */
  readonly textAt: Point;
  /** True where the file holds its text where it was placed, not where the leading CAD app puts it. */
  readonly placed?: boolean;
  /** What it measures, as the file states it, as `ReadDimension`'s. */
  readonly measurement?: number;
  readonly text?: string;
  readonly textBelow?: string;
  readonly style: string;
  readonly block?: string;
  readonly blockHandle?: string;
  readonly overrides?: ReadDimensionStyleOverrides;
}

/**
 * An arc length dimension: the length of the arc about `center` of `radius` from `startAngle` to
 * `endAngle`, counterclockwise in degrees, as the file holds the arc.
 */
export interface ReadArcLengthDimension extends ReadEntityBase {
  readonly kind: "arc-length-dimension";
  readonly center: Point;
  readonly radius: number;
  readonly startAngle: number;
  readonly endAngle: number;
  /** A point its own arc passes through. */
  readonly at: Point;
  /** The middle of its text. */
  readonly textAt: Point;
  /** True where the file holds its text where it was placed, not where the leading CAD app puts it. */
  readonly placed?: boolean;
  /** True where it measures part of the arc, from points of its own. */
  readonly partial?: boolean;
  /** What it measures, as the file states it, as `ReadDimension`'s. */
  readonly measurement?: number;
  readonly text?: string;
  readonly textBelow?: string;
  readonly style: string;
  readonly block?: string;
  readonly blockHandle?: string;
  readonly overrides?: ReadDimensionStyleOverrides;
}

/** One root of a multileader: where some of its shafts meet, and the landing from there. */
export interface ReadLeaderRoot {
  /** Where its shafts meet and its landing starts. */
  readonly at: Point;
  /** The way its landing runs from `at`, one unit long. */
  readonly direction: Point;
  /** How long its landing is. */
  readonly landing: number;
  /** Each shaft: its tip, then each point it bends at on its way to `at`. */
  readonly shafts: readonly (readonly Point[])[];
  /**
   * The color of each of `shafts`, where the shaft holds one of its own, and null where it holds
   * none, as group 92 of each leader line.
   */
  readonly shaftColors: readonly (ReadColor | null)[];
  /** Group 291 of the root: true when it states its landing's direction. */
  readonly hasDirection?: true;
  /** Group 271 of the root: true when its landing meets the note at its top or bottom. */
  readonly vertical?: true;
  /** The z of its landing's direction, group 31. Left out at 0. */
  readonly directionZ?: number;
}

/**
 * What a multileader states after its content, each where the file holds it, whether or not it
 * applies in place of its style's: the file's override flags are not read.
 */
export interface ReadMultileaderStated {
  /** Group 170. */
  readonly shaft?: "straight" | "curved" | "none";
  /** Group 291: true when it draws a landing. */
  readonly dogleg?: boolean;
  /** Group 91: the color of its shafts. */
  readonly shaftColor?: ReadColor;
  /** Group 341: the linetype of its shafts, by name. */
  readonly shaftLinetype?: string;
  /** Group 171: the lineweight of its shafts, as group 370 holds one. */
  readonly shaftLineweight?: number;
  /** Group 92: the color of its note. */
  readonly textColor?: ReadColor;
  /** Group 93: the color of its block. */
  readonly blockColor?: ReadColor;
}

/**
 * A multileader: a note or a block, with shafts from one root, or from two on either side of it.
 * `shafts`, `at`, `direction` and `landing` are its first root's, and for one with no root none,
 * `textAt` and no landing.
 */
export interface ReadMultileader extends ReadEntityBase {
  readonly kind: "multileader";
  /** Its leader style, when the file's dictionary of leader styles names it. */
  readonly style?: string;
  /** Each shaft of its first root: its tip, then each point it bends at on its way to `at`. */
  readonly shafts: readonly (readonly Point[])[];
  /** Where its first root's shafts meet and its landing starts. */
  readonly at: Point;
  /** The way the first root's landing runs from `at`, one unit long. */
  readonly direction: Point;
  /** How long the first root's landing is. */
  readonly landing: number;
  /** Each root, the first among them, in the order of the file. */
  readonly roots: readonly ReadLeaderRoot[];
  /** How its shafts are drawn: straight, as a curve through their points, or not at all. */
  readonly shaft: "straight" | "curved" | "none";
  /** Its note as the leading CAD app holds it, with `\P` between lines, or `""` for a block. */
  readonly text: string;
  /** The point of the note's box that `textAttachment` names, or a block's `at`. */
  readonly textAt: Point;
  /** Where `textAt` is on the note's box: 1 top left, 2 top center, 3 top right, as an MTEXT's. */
  readonly textAttachment: number;
  /** The width the note wraps at, or 0 when it does not wrap. */
  readonly width: number;
  /** The direction of the note's lines, one unit long: `[1, 0]` where the file states none. */
  readonly textDirection: Point;
  /** The factor of the note's line spacing, 1 where the file states none. */
  readonly lineSpacing: number;
  readonly lineSpacingStyle: "at-least" | "exactly";
  /** The color of the note, for one with a note, where the file holds one. */
  readonly textColor?: ReadColor;
  /** The scale of its content, which its sizes are drawn at: 1 where the file states none. */
  readonly overallScale: number;
  /** The gap around a framed note, at the size held in the content (group 145). */
  readonly landingGap?: number;
  /**
   * The height of the note's box as the file stores it, when above 0. The leading CAD app sizes the
   * note's mask by it, though it can be taller than the note.
   */
  readonly boxHeight?: number;
  /** The height of the note's text. */
  readonly textHeight: number;
  /** The note's text style. */
  readonly textStyle: string;
  /** The length of an arrowhead. */
  readonly arrowSize: number;
  /**
   * Where a landing meets the note, by the side of the note it meets: 0 to 8 at its left or right,
   * from the top of its first line to an underline of every line, and 9, at the middle, or 10,
   * with a line as wide as the note, at its top or bottom.
   */
  readonly attachments: {
    readonly left: number;
    readonly right: number;
    readonly top: number;
    readonly bottom: number;
  };
  /** True when its landings meet the note at its top or bottom, not its sides. */
  readonly vertical?: true;
  /** True for a frame around the note. */
  readonly frame?: true;
  /**
   * The mask behind the note: the drawing's background, or a color index, over the note's box
   * grown by `offsetFactor` times its text height less one.
   */
  readonly mask?: { readonly offsetFactor: number; readonly color?: number };
  /** The block that is its content in place of a note, where it is placed, and its tags' values. */
  readonly block?: {
    readonly name: string;
    readonly at: Point;
    readonly scale: number;
    /** Degrees counterclockwise. */
    readonly rotation: number;
    readonly attributes?: Readonly<Record<string, string>>;
    /** The color of the block, where the file holds one. */
    readonly color?: number;
    readonly trueColor?: number;
  };
  /** What it states after its content, where it states any. */
  readonly stated?: ReadMultileaderStated;
}

/** The old leader: a line of points from its arrowhead, its note an entity of its own. */
export interface ReadLeader extends ReadEntityBase {
  readonly kind: "leader";
  /** Its dimension style, whose sizes it is drawn with. */
  readonly style: string;
  /** Its points from its tip. */
  readonly points: readonly Point[];
  /** How it runs through its points: straight, or as a curve. */
  readonly shaft: "straight" | "curved";
  /** True when it draws an arrowhead at its tip. */
  readonly arrowhead: boolean;
  /** The handle of its note, an `MTEXT`, a tolerance or an insert, when it has one. */
  readonly note?: string;
  /**
   * The handle group 340 names when group 73 says the leader has no note, as some writers leave
   * it with a text named there all the same.
   */
  readonly annotation?: string;
  /** Group 73: what its note is, 0 a paragraph, 1 a tolerance, 2 an insert, 3 none. */
  readonly annotationType?: number;
  /** Group 75: true where it draws a hook line from its last point toward its note. */
  readonly hook?: boolean;
  /** Group 74: true where its hook runs along `horizontal`, false where it runs against it. */
  readonly hookWithHorizontal?: boolean;
  /** Groups 211 and 221: the direction its note runs, in the world's coordinates. */
  readonly horizontal?: Point;
  /** What it sets of its dimension style for itself. */
  readonly overrides?: ReadDimensionStyleOverrides;
}

/** A cell of a table, as its file holds it: what it holds and what it changes of its cell style. */
export interface ReadTableCell {
  /** Where it starts, from 0 at the top left. */
  readonly row: number;
  readonly column: number;
  /** How many rows and columns it spans: 1 and 1, or more for a cell merged with others. */
  readonly rowSpan: number;
  readonly columnSpan: number;
  /** Its text, with a paragraph's codes, or undefined for none. */
  readonly text?: string;
  /** The block it holds, by its name. */
  readonly block?: string;
  /** The block's scale, or undefined where it is scaled to fit the cell. */
  readonly blockScale?: number;
  /** Its own alignment, 1 to 9 as a cell style's, where it has one. */
  readonly alignment?: number;
  readonly textHeight?: number;
  /** The color index of its text, where it has one of its own. */
  readonly color?: number;
  /** The color index it is filled with, where it has one of its own. */
  readonly fill?: number;
}

/**
 * A table: its rows and columns, each cell that starts a span or stands alone, and the block that
 * holds its picture, which the leading CAD app shows and plots.
 */
export interface ReadTable extends ReadEntityBase {
  readonly kind: "table";
  /** Its table style, when the file's dictionary of table styles names it. */
  readonly style?: string;
  /** Its upper left corner. */
  readonly at: Point;
  /** The way its rows run, one unit long. */
  readonly direction: Point;
  /** The height of each row, from the top. */
  readonly rows: readonly number[];
  /** The width of each column, from the left. */
  readonly columns: readonly number[];
  /** True where its first row is a title, and its next a header, as its style and its own say. */
  readonly title: boolean;
  readonly header: boolean;
  /** Each cell that starts a span or stands alone, in reading order. */
  readonly cells: readonly ReadTableCell[];
  /** The block of its picture, `*T` and a number, when it has one. */
  readonly block?: string;
  /** The handle of that block's record. */
  readonly blockHandle?: string;
}

/**
 * A filled outline of three or four corners, as a dimension draws an arrowhead, or an old thick
 * line, a `TRACE`, which CAD programs hold and draw the same way.
 */
export interface ReadSolid extends ReadEntityBase {
  readonly kind: "solid";
  /** Its corners in the order of its outline. Its last two are one point for a triangle. */
  readonly points: readonly Point[];
  /** True for a `TRACE`. */
  readonly trace?: true;
}

/**
 * An OLE frame, `OLE2FRAME`: an object of another program, such as a spreadsheet, kept whole in
 * the file and shown in an upright rectangle. The leading CAD app places it by the corners its data
 * holds, which a DXF repeats in groups 10 and 11. A frame whose data is not one the app places, as
 * `docs/reading.md` gives it, is listed under `unread`.
 */
export interface ReadOleFrame extends ReadEntityBase {
  readonly kind: "ole-frame";
  /** Its upper-left and lower-right corners, in the world's coordinates. */
  readonly corners: readonly [upperLeft: Point, lowerRight: Point];
  /** With oleObjects, when the frame's data identifies its application. No object is opened. */
  readonly object?: {
    readonly kind: "workbook" | "picture" | "other";
    /** The class of the creating application, also for a link. */
    readonly classId: string;
    readonly linked: boolean;
    /** The path stored in a file link, when known. It need not exist on this machine. */
    readonly source?: string;
  };
  /**
   * A static bitmap, when requested and understood. The pixels are rows from the top, each
   * pixel three bytes (red, green, blue), the bytes together encoded in base 64.
   */
  readonly bitmap?: { readonly width: number; readonly height: number; readonly rgb: string };
}

/**
 * A page of a PDF file under the drawing, as the file places it: the page's lower-left corner, its
 * scale each way, which takes one inch of the page to drawing units, and its turn.
 */
export interface ReadUnderlay extends ReadEntityBase {
  readonly kind: "underlay";
  /** The path of its definition as the file holds it, or `""` when it names none. */
  readonly path: string;
  /** The page its definition names, or `""` when it names none. */
  readonly page: string;
  /** The handle of its definition, when it names one. */
  readonly definition?: string;
  readonly at: Point;
  /** Drawing units to an inch of the page, across and up. */
  readonly scale: readonly [x: number, y: number];
  /** Degrees counterclockwise, from 0 up to 360. */
  readonly rotation: number;
  /**
   * The clip's boundary in the world's coordinates: a rectangle's top-left and bottom-right
   * corners along the page's sides, or a polygon. Left out when the file holds none.
   */
  readonly clip?: readonly Point[];
  /** True when the file holds a clip and says not to clip by it. */
  readonly unclipped?: boolean;
  /** True when the page shows outside its clip, and the clip is a hole. */
  readonly invertClip?: boolean;
  /** True when it plots in grays. */
  readonly monochrome?: boolean;
  /** True when the file says not to show the page, which then shows its frame alone. */
  readonly hidden?: boolean;
  /** Group 282, from 0 to 100. Left out at 0. */
  readonly fade?: number;
  /** Group 281, from 0 to 100. Left out at 100. */
  readonly contrast?: number;
}

/**
 * A raster image, as the file places it: its lower-left corner and the vectors of one of its
 * pixels along its bottom and up its side, which a mirrored or slanted image has too.
 */
export interface ReadImage extends ReadEntityBase {
  readonly kind: "image";
  /** The path of its definition as the file holds it, or `""` when it names none. */
  readonly path: string;
  /** The handle of its definition, when it names one. */
  readonly definition?: string;
  /** The pixels the image states, group 13. */
  readonly pixels: readonly [width: number, height: number];
  readonly at: Point;
  /** The vector of one pixel along the image's bottom edge, and up its side. */
  readonly u: Point;
  readonly v: Point;
  /**
   * The clip's boundary, in the world's coordinates: two opposite corners of a rectangle along the
   * image's sides, or a polygon, without its first point again at its end. Left out when the file
   * holds the whole image's boundary with the clip off and not inverted, as the leading CAD app
   * saves an image it does not clip; `unclipped` says when the image is shown whole anyway.
   */
  readonly clip?: readonly Point[];
  /** True when the image shows outside its clip, and the clip is a hole. */
  readonly invertClip?: boolean;
  /** True when the transparent pixels of a PNG show what is behind. */
  readonly transparent?: boolean;
  /** True when the file says not to show the image, which then shows its frame alone. */
  readonly hidden?: boolean;
  /**
   * True when the file says not to clip the image, so it all shows, whatever `clip` says. Its
   * frame still follows `clip`.
   */
  readonly unclipped?: boolean;
  /** Group 281, from 0 to 100. Left out at 50. */
  readonly brightness?: number;
  /** Group 282, from 0 to 100. Left out at 50. */
  readonly contrast?: number;
  /** Group 283, from 0 to 100. Left out at 0. */
  readonly fade?: number;
}

/** A loop of a hatch, as a closed polyline holds its points and the bulge of each side. */
export interface ReadHatchLoop {
  readonly points: readonly Point[];
  /** A non-polyline loop's edges, in file order and direction, in world coordinates. */
  readonly edges?: readonly ReadEdge[];
  /** Left out when every side is straight. */
  readonly bulges?: readonly number[];
  /**
   * Group 92, as the file holds it: 1 external, 2 a polyline, 4 derived from what it bounds, 8 a
   * text's box, 16 outermost.
   */
  readonly flags: number;
  /** An associative hatch's: the handles of the entities the loop is made from, groups 330. */
  readonly boundaries?: readonly string[];
}

/**
 * A hatch: its loops, its pattern and how it takes islands. The leading CAD app fills one of style
 * `normal` by the parity of all its loops around a point; one of style `outer` by the parity of
 * its loops marked external or outermost alone, and one of style `ignore` by its external ones.
 */
export interface ReadHatch extends ReadEntityBase {
  readonly kind: "hatch";
  /** Group 2, such as `SOLID` or `ANSI31`. */
  readonly pattern: string;
  /** True for a solid fill, group 70. */
  readonly solid: boolean;
  /** Group 75. */
  readonly style: "normal" | "outer" | "ignore";
  /** True when the file ties it to the entities it bounds, group 71. */
  readonly associative?: true;
  /**
   * Its loops, in the order of the file, each a polyline or a loop of lines and arcs read as one.
   * An ellipse or spline edge is read as the straight sides CAD programs plot it as.
   */
  readonly loops: readonly ReadHatchLoop[];
  /** Group 76 of one that is not solid: 0 user-defined lines, 1 a pattern the app ships, 2 a pattern of a file. */
  readonly patternType?: number;
  /** Group 52: the pattern's angle, in degrees, as the file holds it: not mirrored for a hatch seen from below, though its lines are. */
  readonly patternAngle?: number;
  /** Group 41: the pattern's scale, or the user-defined lines' spacing. */
  readonly patternScale?: number;
  /** Group 77: true for user-defined lines crossed by as many more. */
  readonly crossed?: true;
  /**
   * The lines its pattern draws, as the file holds them: in the world's coordinates, each angle
   * with the pattern's added, its base point placed and its offset turned to the line, its dashes
   * scaled. A firm's patterns can be read back from its drawings this way.
   */
  readonly patternLines?: readonly ReadPatternLine[];
  /** Its gradient, groups 450 to 470. Left out when group 450 is 0. */
  readonly gradient?: ReadGradient;
}

/** A hatch's gradient, as the file holds it. */
export interface ReadGradient {
  /** Group 470, such as `LINEAR`, a name tsdraft does not know included. */
  readonly name: string;
  /** Group 460, in degrees counterclockwise. */
  readonly angle: number;
  /** True when group 461 is 0. */
  readonly centered: boolean;
  /**
   * Group 421 of its first two colors, each `0xRRGGBB`. The leading CAD app plots the first two
   * whatever the count, and from blue to white with fewer.
   */
  readonly colors: readonly number[];
  /** Group 462, as single precision holds it, where group 452 says one color and its tint. */
  readonly tint?: number;
}

/**
 * A gradient's angle in degrees, with 12 significant digits, from its radians: a DXF holds them as
 * written, and a DWG as the leading CAD app parsed them, which can differ in the last bit.
 */
export const gradientDegrees = (radians: number): number =>
  Number((radians * (180 / Math.PI)).toPrecision(12));

/** A line of a hatch's pattern, as `ReadHatch.patternLines` holds it. */
export interface ReadPatternLine {
  readonly angle: number;
  readonly base: Point;
  readonly offset: Point;
  /** Left out for a solid line. */
  readonly dashes?: readonly number[];
}

/** A wipeout: its polygon in the world's coordinates, without its first point again at its end. */
export interface ReadWipeout extends ReadEntityBase {
  readonly kind: "wipeout";
  readonly points: readonly Point[];
}

/**
 * A ray, from its point on through `direction` without end, or with `both` a construction line,
 * through its point both ways. CAD programs draw one across the whole view and leave it out of
 * the extents; tsdraft's pictures draw neither, and a check may measure to one.
 */
export interface ReadRay extends ReadEntityBase {
  readonly kind: "ray";
  readonly at: Point;
  /** Of length 1. */
  readonly direction: Point;
  /** True for a construction line, which runs both ways. */
  readonly both: boolean;
}

/**
 * A multiline: its elements, each the line through its vertices at the element's offset, as the
 * file places them from its vertices, their miter directions and each element's parameters.
 */
export interface ReadMline extends ReadEntityBase {
  readonly kind: "mline";
  readonly elements: readonly (readonly Point[])[];
  readonly closed: boolean;
}

/** A point, as `PointEntity` holds it: its figure's turn counterclockwise, from 0 up to 360. */
export interface ReadPoint extends ReadEntityBase {
  readonly kind: "point";
  readonly at: Point;
  readonly rotation?: number;
}

/**
 * An ellipse, or an arc of one, as `Ellipse` holds it: in the world's coordinates, with its
 * parameters in degrees counterclockwise. One the file holds seen from below, which runs its
 * parameters clockwise, is read as the ellipse it draws seen from above.
 */
export interface ReadEllipse extends ReadEntityBase {
  readonly kind: "ellipse";
  readonly center: Point;
  readonly majorAxis: Point;
  readonly ratio: number;
  /** For an arc, from 0 up to 360. Left out, with `endParameter`, for a whole ellipse. */
  readonly startParameter?: number;
  readonly endParameter?: number;
}

/**
 * A spline as the file holds it: its B-spline, and the fit points and what the fit took where the
 * file holds them. A spline through fit points that the file closes by repeating its first fit
 * point is `closed`, and its fit points leave the repeat out.
 */
export interface ReadSpline extends ReadEntityBase {
  readonly kind: "spline";
  readonly degree: number;
  readonly knots: readonly number[];
  /** In the world's coordinates, as the file holds them. None for one held by fit points alone. */
  readonly controlPoints: readonly Point[];
  /** One for each control point, for a rational spline. */
  readonly weights?: readonly number[];
  /** Group 70's closed bit, or for fit points, a first point repeated at the end. */
  readonly closed: boolean;
  /** Group 70's periodic bit, where it is set. */
  readonly periodic?: true;
  readonly fitPoints?: readonly Point[];
  readonly startTangent?: Point;
  readonly endTangent?: Point;
  readonly fitTolerance?: number;
  /** How the knots of a fit are spaced, where the file says. */
  readonly knotSpacing?: KnotSpacing;
}

/** A point in space: x, y and z, in the world's coordinates. */
export type Point3 = readonly [x: number, y: number, z: number];

/** A straight edge from one point to another. */
export interface ReadEdgeLine {
  readonly kind: "line";
  readonly from: Point3;
  readonly to: Point3;
}

/**
 * An edge on an ellipse or a circle in any plane: the point at a parameter t is
 * `center + cos(t) * majorAxis + sin(t) * ratio * (normal × majorAxis)`.
 */
export interface ReadEdgeEllipse {
  readonly kind: "ellipse";
  readonly center: Point3;
  /** Of length 1. Seen from its tip, the parameters run counterclockwise. */
  readonly normal: Point3;
  /** From the center to the end of the longer axis. */
  readonly majorAxis: Point3;
  /** The shorter axis over the longer, above 0 and at most 1: 1 for a circle. */
  readonly ratio: number;
  /**
   * For an arc, in degrees from 0 up to 360, and the end a turn at most past the start. Left out,
   * with `endParameter`, for a whole ellipse of a solid's edges; a hatch's whole edge keeps them,
   * its end a turn past its start.
   */
  readonly startParameter?: number;
  readonly endParameter?: number;
}

/** An edge on a B-spline in space. A solid’s spline is cut to the edge, clamped at both ends. */
export interface ReadEdgeSpline {
  readonly kind: "spline";
  readonly degree: number;
  readonly knots: readonly number[];
  readonly controlPoints: readonly Point3[];
  /** One for each control point, for a rational spline. */
  readonly weights?: readonly number[];
}

/** An edge of a hatch, a solid, a region or a body. */
export type ReadEdge = ReadEdgeLine | ReadEdgeEllipse | ReadEdgeSpline;

/**
 * A 3D solid, a region or a body: the entities CAD programs keep as modeler data. It reads as its
 * edges, in the world's coordinates and in 3D, which `edgesInPlan` turns into the lines, arcs,
 * ellipses and splines it shows from above.
 */
export interface ReadModelerGeometry extends ReadEntityBase {
  readonly kind: "3dsolid" | "region" | "body";
  /** Its edges, in the order its data holds them. None for one whose data holds no body. */
  readonly edges: readonly ReadEdge[];
  /**
   * How many edges its data holds that the reader does not follow, such as one on a curve of a
   * kind it does not know. Left out at 0.
   */
  readonly edgesUnread?: number;
  /** True when the reader does not read its data at all, so `edges` is empty whatever it holds. */
  readonly dataUnread?: true;
}

/** What a space or a block draws, of the kinds the writers write. */
export type ReadEntity =
  | ReadLine
  | ReadRay
  | ReadMline
  | ReadPolyline
  | ReadCircle
  | ReadPoint
  | ReadArc
  | ReadEllipse
  | ReadSpline
  | ReadText
  | ReadInsert
  | ReadMtext
  | ReadDimension
  | ReadRadialDimension
  | ReadAngularDimension
  | ReadArcLengthDimension
  | ReadOrdinateDimension
  | ReadMultileader
  | ReadLeader
  | ReadSolid
  | ReadImage
  | ReadUnderlay
  | ReadHatch
  | ReadWipeout
  | ReadTable
  | ReadModelerGeometry
  | ReadOleFrame;

export interface ReadBlock {
  /** The handle of the block's record, which an insert's block record points to. */
  readonly handle?: string | undefined;
  readonly name: string;
  readonly base: Point;
  /** True for a block the leading CAD app names itself, such as a dynamic block's state, `*U12`. */
  readonly anonymous: boolean;
  /**
   * Of a dynamic block's state, an anonymous block: the handle of the dynamic block's record, which
   * its `AcDbBlockRepBTag` data names, the application's name in any letter case. A handle of 0
   * names none.
   */
  readonly stateOf?: string;
  readonly attributeDefinitions: readonly ReadAttributeDefinition[];
  /** What it draws of the kinds `ReadEntity` holds, in the order of the file. */
  readonly entities: readonly ReadEntity[];
  /** The order the leading CAD app draws them in, as `ReadSpace.drawOrder` says. */
  readonly drawOrder?: readonly string[];
  /**
   * What else it draws, counted by kind, such as `HATCH` or a polyline with an arc, and under
   * `past the limit` what it holds past `BLOCK_ITEMS`.
   */
  readonly other: Readonly<Record<string, number>>;
}

export interface ReadXref {
  /** The handle of the xref's block record. */
  readonly handle?: string | undefined;
  readonly name: string;
  /** The path as the file holds it, relative or absolute. */
  readonly path: string;
  /**
   * How many paths the file states for the xref, given only where it states more than one, as a
   * DXF's `BLOCK` that holds group 1 twice. `path` is the first.
   */
  readonly paths?: number;
  readonly overlay: boolean;
}

/** A PDF definition: the page of a file an underlay shows. */
export interface ReadUnderlayDefinition {
  readonly handle?: string | undefined;
  /** Its name in the dictionary of PDF definitions. */
  readonly name: string;
  /** The path as the file holds it, relative or absolute. */
  readonly path: string;
  /** The page as the file names it. */
  readonly page: string;
  /** How many underlays of the page name it. */
  readonly underlays: number;
}

/** An image definition: the file an image shows. */
export interface ReadImageDefinition {
  readonly handle?: string | undefined;
  /** Its name in the dictionary of image definitions. */
  readonly name: string;
  /** The path as the file holds it, relative or absolute. */
  readonly path: string;
  /** The pixels it states the file has. */
  readonly pixels: readonly [width: number, height: number];
  /** False when the file marks it not loaded, which the leading CAD app draws as a frame alone. */
  readonly loaded: boolean;
  /** How many images of the file name it. */
  readonly images: number;
}

export interface ReadViewport {
  readonly handle?: string | undefined;
  readonly layer: string;
  /** The center of its rectangle on the paper. */
  readonly center: Point;
  readonly width: number;
  readonly height: number;
  /** The point of model space at its center. */
  readonly viewCenter: Point;
  /** How tall a piece of model space it shows. */
  readonly viewHeight: number;
  /** Paper units per model unit: `height / viewHeight`. 0 when the view has no height. */
  readonly ratio: number;
  /** Degrees the view is turned. */
  readonly twist: number;
  /** False when the viewport is off. */
  readonly on: boolean;
  /** The layers frozen in this viewport alone, by name. */
  readonly frozenLayers: readonly string[];
  /** True when the view looks along another direction than straight down. */
  readonly turnedView: boolean;
  /**
   * The handle of the entity of the layout whose outline clips it, when one does: a closed
   * polyline or a circle. The viewport shows only what lies inside it.
   */
  readonly clipBy?: string;
}

export interface ReadLayout {
  readonly handle?: string | undefined;
  readonly name: string;
  readonly tab: number;
  /** The paper's name as the plotter gives it, such as `ARCH_D_(36.00_x_24.00_Inches)`. */
  readonly media?: string;
  /** The plotter's configuration, such as `DWG To PDF.pc3`. */
  readonly plotter?: string;
  /** The paper's size in millimeters, as the file states it. */
  readonly paperSize?: readonly [width: number, height: number];
  /** 0 inches, 1 millimeters, 2 pixels. */
  readonly paperUnits?: number;
  /** The paper units it plots for each unit of its paper space, as its plot scale gives it: 0.5 at 1:2. */
  readonly plotScale?: number;
  /** The plot style table, such as `monochrome.ctb`. */
  readonly plotStyleTable?: string;
  /** Quarter turns of the plot: 0 to 3. */
  readonly plotRotation: number;
  /** Each viewport but the one that is the layout's own view of its paper. */
  readonly viewports: readonly ReadViewport[];
  /**
   * Its inserts of blocks and of xrefs, up to `CENSUS_LIMIT`, as its census lists them, without
   * their attributes.
   */
  readonly inserts: readonly ReadInsert[];
  readonly census: ReadCensus;
  /** With `geometry`, what it draws on its paper, as model space's are. Its viewports are above. */
  readonly entities?: readonly ReadEntity[];
  /** With `geometry`, the order the leading CAD app draws them in, as `ReadSpace.drawOrder` says. */
  readonly drawOrder?: readonly string[];
  readonly other?: Readonly<Record<string, number>>;
  /** With `geometry`, what it draws of a kind the reader does not read, as model space's are. */
  readonly unread?: readonly ReadUnreadEntity[];
}

/**
 * An entity of a kind the reader does not read, such as an `AEC_WALL`, so an edit can name it.
 * Its kind is the one `unread.entities` counts it under.
 */
export interface ReadUnreadEntity {
  readonly handle: string;
  readonly kind: string;
  readonly layer: string;
}

/** Model space. */
export interface ReadSpace {
  readonly census: ReadCensus;
  /** With `geometry`, what it draws, in the order of the file. */
  readonly entities?: readonly ReadEntity[];
  /**
   * With `geometry`, and when the file holds a sort table for the space, the handles of
   * `entities` in the order the leading CAD app draws them: by each one's sort handle, its own
   * handle where the table gives none. Without a table it draws them in the order of the file.
   */
  readonly drawOrder?: readonly string[];
  /**
   * With `geometry`, what it draws that `entities` leaves out, counted by kind: a kind it does not
   * read, such as `HATCH`, one in another plane, such as `CIRCLE in 3D`, and under `past the
   * limit` what came past `GEOMETRY_ITEMS`.
   */
  readonly other?: Readonly<Record<string, number>>;
  /**
   * With `geometry`, each entity it draws of a kind the reader does not read, in the order of the
   * file, within `GEOMETRY_ITEMS`; one past it is counted under `other` as past the limit.
   */
  readonly unread?: readonly ReadUnreadEntity[];
}

/** A field of an `MTEXT`, with the code the learner maps. */
export interface ReadField {
  /** The `FIELD` object's handle. */
  readonly handle?: string | undefined;
  /**
   * The field's code, such as `\AcVar Filename \f "%fn2"`, `\AcVar ctab`, `\AcVar Date` or a
   * DIESEL expression that reads `CTAB`.
   */
  readonly code: string;
  /** The `MTEXT` that shows it. */
  readonly text: {
    readonly handle?: string | undefined;
    readonly at: Point;
    readonly height: number;
    readonly width: number;
    readonly layer: string;
    /** The layout it is on, `undefined` for model space and `block` for a block. */
    readonly layout?: string;
    readonly block?: string;
  };
}

/** What a space draws, counted, and the texts, dimensions and inserts it holds. */
export interface ReadCensus {
  /** Counts by layer. */
  readonly layers: Readonly<Record<string, ReadLayerCensus>>;
  readonly texts: readonly ReadCensusText[];
  readonly dimensions: readonly ReadCensusDimension[];
  readonly inserts: readonly ReadCensusInsert[];
  /** How many of each there are, kept or not. */
  readonly counts: {
    readonly texts: number;
    readonly dimensions: number;
    readonly inserts: number;
  };
  /**
   * True when a list stopped at `CENSUS_LIMIT` items and holds fewer than its count, the list of
   * a layout's viewports and of its inserts among them. The counts by layer are whole.
   */
  readonly capped: boolean;
}

export interface ReadLayerCensus {
  /** Entities by their DXF kind, such as `LINE` or `HATCH`. */
  readonly kinds: Readonly<Record<string, number>>;
  /** Entities that set their own color, linetype or lineweight. */
  readonly ownColor: number;
  readonly ownLinetype: number;
  readonly ownLineweight: number;
  /** The lineweights entities set, in hundredths of a millimeter, with how many set each. */
  readonly lineweights: Readonly<Record<string, number>>;
}

export interface ReadCensusText {
  readonly handle?: string | undefined;
  readonly kind: "TEXT" | "MTEXT";
  readonly layer: string;
  readonly style: string;
  readonly at: Point;
  readonly height: number;
  /** The heights an `MTEXT` sets inside its text with `\H`, worked out to drawing units. */
  readonly inlineHeights?: readonly number[];
}

export interface ReadCensusDimension {
  readonly handle?: string | undefined;
  readonly layer: string;
  readonly style: string;
  /** Where its text is. */
  readonly at: Point;
  /** True when it overrides a setting of its style. */
  readonly overrides: boolean;
}

export interface ReadCensusInsert {
  readonly handle?: string | undefined;
  readonly layer: string;
  readonly block: string;
  readonly at: Point;
  readonly scale: readonly [x: number, y: number];
}

/** What the reader did not understand. */
export interface ReadUnread {
  /** Entities of a kind the reader has no reading of, such as `ACAD_PROXY_ENTITY` or `AEC_WALL`. */
  readonly entities: Readonly<Record<string, number>>;
  /** Objects of a kind the reader has no reading of, such as `ACAD_PROXY_OBJECT`. */
  readonly objects: Readonly<Record<string, number>>;
  /** Records the reader could not place, such as an entity outside any section, by kind. */
  readonly malformed: Readonly<Record<string, number>>;
}

/** The most texts, dimensions or inserts a census lists for one space. */
export const CENSUS_LIMIT = 200_000;

/**
 * The most items the definitions of a file's blocks keep in all: an entity is one, and each of
 * its points, each attribute and tag and each 32 characters of its names and its text one more.
 */
export const BLOCK_ITEMS = 400_000;

/** The most items, counted as `BLOCK_ITEMS` counts them, that what the spaces draw keeps in all. */
export const GEOMETRY_ITEMS = 400_000;

/**
 * What a package that reads drawing files exports from the module its `package.json` names
 * under `"tsdraft": { "readers": { ".dwg": "./dist/read.js" } }`. It takes the file's bytes as
 * they arrive, its name without folders, and what to read, as `readDXF` takes it.
 */
export type ReadDrawingFile = (
  chunks: AsyncIterable<Uint8Array>,
  name: string,
  options?: ReadOptions,
) => Promise<DrawingRead>;
