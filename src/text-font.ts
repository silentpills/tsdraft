// A regular TrueType face for one file's own text styles. These measurements travel
// with those styles, never with other drawings that happen to use the same names.
import { FONT_METRICS_RANGES, type FontMetrics } from "./font-metrics.ts";
import { nearestFont } from "./fonts.ts";
import { isString } from "./guards.ts";
import type { DrawingRead } from "./read/model.ts";
import { fontOutlines, readTrueType } from "./truetype.ts";

/**
 * A face of TrueType outlines, measured from its `.ttf` or `.otf` file: a regular face for text in
 * an existing drawing, by `readTextFont`, or any static face for a new drawing's text styles, by
 * `readFontFace`.
 */
export interface TextFont {
  /** The basename of the file that supplied the measurements. */
  readonly file: string;
  /** The family in the font's name table, which the leading CAD app names the typeface by. */
  readonly family: string;
  /** The top of a capital A, as a fraction of the em. */
  readonly capHeight: number;
  /** True for a bold face, which a text style holds as a flag beside the family. */
  readonly bold: boolean;
  /** True for an italic face, which a text style holds as a flag beside the family. */
  readonly italic: boolean;
  /**
   * The pitch and family the leading CAD app stores beside the typeface: 0x22 for a sans serif
   * face of varying pitch, 0x12 for a serif one, 0x31 for a face of fixed pitch.
   */
  readonly pitchAndFamily: number;
}

/** The widths that place a single line, for a capital height of one. */
export type LineMetrics = Pick<FontMetrics, "below" | "advances" | "heads" | "tails">;

export interface TextInk extends FontMetrics {
  /** The width of one design unit at a capital height of one. */
  readonly unit: number;
  /** Distinguishes different files with the same family and name in a layout cache. */
  readonly id: number;
  readonly available: readonly boolean[];
  readonly low: readonly number[];
  readonly high: readonly number[];
}

const measurements = new WeakMap<TextFont, TextInk>();
let lastId = 0;

/** Get only measurements made by the reader. A drawing's JSON cannot supply them. */
export function textInk(font: TextFont): TextInk | undefined {
  return measurements.get(font);
}

/**
 * Measure a regular face's `.ttf` file, or `.otf` file of TrueType outlines, once for use with
 * `withTextFonts`, `measureText` or `measureParagraph`. Pass the file name alone. The result keeps
 * no font bytes. Throws a RangeError if the face cannot be measured, its outlines are PostScript,
 * or its licence bits do not allow a PDF subset.
 */
export function readTextFont(file: string, bytes: Uint8Array): TextFont {
  return measured(file, bytes, false);
}

/**
 * Measure any static face of TrueType outlines, regular, bold, italic or of another weight, from
 * its `.ttf` or `.otf` file, for a text style of a new drawing that `createDrawing({ fonts })`
 * registers. Pass the file name alone, which the style names as its font and the file stores. The
 * result keeps no font bytes. Throws a RangeError if the face cannot be measured, varies, its
 * outlines are PostScript (CFF), which the leading CAD app cannot use, the file is a collection,
 * or its licence bits do not allow a PDF subset.
 */
export function readFontFace(file: string, bytes: Uint8Array): TextFont {
  return measured(file, bytes, true);
}

/** The pitch and family of a face the leading CAD app stores: fixed, serif or sans serif. */
function pitchAndFamilyOf(font: { fixedPitch: boolean; serifStyle: number }): number {
  if (font.fixedPitch) return 0x31;

  return font.serifStyle >= 2 && font.serifStyle <= 10 ? 0x12 : 0x22;
}

/**
 * True for a face's file name as a style may hold it: the name alone, at most 255 characters,
 * ending in `.ttf` or `.otf`, with no control character, which a DXF group could not hold. The
 * name says nothing of the outlines: `readFontFace` reads them from the bytes.
 */
export function isFaceFile(file: string): boolean {
  return (
    file.length <= 255 &&
    /^[^\\/:]+\.(ttf|otf)$/i.test(file) &&
    !Array.from(file).some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 0x7f)
  );
}

/**
 * True for a family a face may go by: 1 to 127 letters, digits, spaces, `.`, `_` and `-`, from a
 * letter or a digit, which a style's extended data holds as it is.
 */
export function isFaceFamily(family: string): boolean {
  return family.length <= 127 && /^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u.test(family);
}

function measured(file: string, bytes: Uint8Array, anyFace: boolean): TextFont {
  if (!isString(file) || !isFaceFile(file))
    throw new RangeError(
      "Give the file name alone of one face, ending in .ttf or .otf: not a path, and not a collection (.ttc or .otc)",
    );
  const outlines = fontOutlines(bytes);

  if (outlines === "postscript")
    throw new RangeError(
      `${file} is an OpenType font of PostScript (CFF) outlines, which the leading CAD app cannot use: it sets the text in another font. Use the build of the font with TrueType outlines, as a .ttf or a .otf`,
    );

  if (outlines === "collection")
    throw new RangeError(
      `${file} is a font collection, which holds several faces: give the .ttf or .otf file of one face`,
    );
  const font = readTrueType(bytes);

  if (isString(font)) throw new RangeError(`Cannot measure ${file} because ${font}`);
  const { family, winDescent } = font;

  if (!family || !isFaceFamily(family))
    throw new RangeError(`The font in ${file} needs a readable family name`);

  if (anyFace ? font.variable : !font.regular)
    throw new RangeError(`Use ${anyFace ? "a" : "the regular,"} static face of ${family}`);
  const height = font.ink(font.glyph(65))?.[3];

  if (!height || height < 1 || winDescent === undefined)
    throw new RangeError(`The font in ${file} needs a capital A and a Windows descent`);

  const advances: number[] = [];
  const heads: number[] = [];
  const tails: number[] = [];
  const low: number[] = [];
  const high: number[] = [];
  const lefts: number[] = [];
  const rights: number[] = [];
  const tops: number[] = [];
  const bottoms: number[] = [];
  const stackTops: number[] = [];
  const available: boolean[] = [];
  const replacement = font.glyph(63);
  let afterStack = 0;

  for (const [first, last] of FONT_METRICS_RANGES)
    for (let c = first; c <= last; c++) {
      const g = font.glyph(c);
      const advance = font.advance(g || replacement);
      const ink = font.ink(g || replacement);
      const [left, bottom, right, top] = ink ?? [0, -1, 0, 0];
      const space = c === 32 || c === 160;

      available.push(
        g !== 0 && (ink !== undefined || space) && left <= right && bottom <= top && advance > 0,
      );
      advances.push(advance / height);
      heads.push(Math.min(0, left) / height);
      tails.push(Math.max(0, right - advance) / height);
      // A space is one unit deep, even in a face that gives it an empty box.
      low.push(space ? -1 / height : bottom / height);
      // A mark above the baseline contributes its ink height. An apostrophe in a
      // word need not lift the capitals.
      high.push((top - Math.max(0, bottom)) / height);
      // A paragraph removes the side bearings at its ends. A space keeps
      // its full advance. An accent floating above the baseline contributes
      // its own height, and a stack can be shorter than a capital.
      lefts.push(space ? 0 : Math.max(0, left) / height);
      rights.push((space ? advance : right) / height);
      tops.push(Math.max(1, (top - Math.max(bottom, 0)) / height));
      bottoms.push(space ? 0 : Math.min(0, bottom) / height);
      stackTops.push(space ? 0 : (Math.max(0, top) - bottom) / height);
      // A fraction leaves the right side bearing of the digit zero.

      if (c === 48) afterStack = (advance - right) / height;
    }

  const face = Object.freeze({
    file,
    family,
    capHeight: height / font.unitsPerEm,
    bold: anyFace && font.bold,
    italic: anyFace && font.italic,
    pitchAndFamily: pitchAndFamilyOf(font),
  });

  measurements.set(face, {
    id: ++lastId,
    unit: 1 / height,
    below: winDescent / height,
    advances,
    heads,
    tails,
    available,
    low,
    high,
    lefts,
    rights,
    tops,
    bottoms,
    stackTops,
    afterStack,
  });

  return face;
}

type FontStyle = { readonly font?: string };

// Keep the read a plain data object, with no symbol keys or hidden fields.
const faces = new WeakMap<FontStyle, TextFont>();

/**
 * The name a face goes by in a picture's `data-font` and in `toPDF`'s `fonts`: its family, with
 * ` Bold`, ` Italic` or ` Bold Italic` after it for a bold or italic face, such as `IBM Plex Sans
 * Condensed Bold`, since such a face shares its family with the regular one.
 */
export function fontFaceKey(face: TextFont): string {
  const suffix = [face.bold ? "Bold" : "", face.italic ? "Italic" : ""].filter(Boolean).join(" ");

  return suffix ? `${face.family} ${suffix}` : face.family;
}

/**
 * The value of the `1071` the leading CAD app stores beside a TrueType style's typeface: its pitch
 * and family, with 0x02000000 for bold and 0x01000000 for italic.
 */
export function storedPitchAndFamily(face: TextFont): number {
  return (face.pitchAndFamily | (face.bold ? 0x2000000 : 0) | (face.italic ? 0x1000000 : 0)) >>> 0;
}

/** The faces a drawing registered beside each face, which a paragraph's `\f` code may name. */
const together = new WeakMap<TextFont, readonly TextFont[]>();

/** Records the faces a drawing registers together, so a paragraph in one may name another. */
export function registerFaces(fonts: readonly TextFont[]): void {
  for (const face of fonts) {
    const known = together.get(face) ?? [];
    together.set(face, [...known, ...fonts.filter((f) => !known.includes(f))]);
  }
}

/**
 * Whether a face is one `readTextFont` or `readFontFace` measured. Anything else a caller of plain
 * JavaScript passes is not.
 */
export function isMeasured(face: TextFont): boolean {
  return measurements.has(face);
}

/**
 * The face of the family a `\f` code names, bold and italic as its options say, among the faces
 * in `list`, or undefined. The family is compared without regard to case.
 */
export function faceNamed(
  list: readonly TextFont[],
  family: string,
  bold: boolean,
  italic: boolean,
): TextFont | undefined {
  const key = family.toLowerCase();

  return list.find(
    (f) =>
      isString(f?.family) &&
      f.family.toLowerCase() === key &&
      (f.bold === true) === bold &&
      (f.italic === true) === italic,
  );
}

/** The faces registered with a face, itself among them, for a paragraph's `\f` codes. */
export function facesWith(face: TextFont | undefined): readonly TextFont[] {
  return face === undefined ? [] : (together.get(face) ?? [face]);
}

/** A drawing's registered face that a style's font names, by its file without regard to case. */
export function faceOfFile(
  fonts: readonly TextFont[] | undefined,
  file: string,
): TextFont | undefined {
  if (!Array.isArray(fonts) || !isString(file) || file.length > 255) return undefined;
  const key = file.toLowerCase();

  return fonts.find((f) => isString(f?.file) && f.file.toLowerCase() === key);
}

/** Gives a drawing's text style the measurements of the face it names. */
export function bindFace<T extends FontStyle>(style: T, face: TextFont): T {
  faces.set(style, face);

  return style;
}

/** The measured face of a file style, if supplied. */
export function textFontOf(style: FontStyle | undefined): TextFont | undefined {
  return style && faces.get(style);
}

/** Carry a file's measurements to a style used for its pictures or additions. */
export function withFace<T extends FontStyle>(style: T, from: FontStyle | undefined): T {
  const face = textFontOf(from);

  if (face) faces.set(style, face);

  return style;
}

/**
 * Return a read with the measurements of the supplied fonts on the matching styles.
 * Match the file name without its path and the family, when given. Both must
 * agree when the style has both. The first regular face of a family wins.
 * A missing face leaves the ordinary warning and the refusal of a justified addition in place.
 * The built-in fonts keep their own measurements.
 */
export function withTextFonts(read: DrawingRead, fonts: readonly TextFont[]): DrawingRead {
  const families = new Map<string, TextFont>();
  const files = new Map<string, TextFont>();

  for (const f of fonts) {
    if (!measurements.has(f)) throw new TypeError("Supply a face made by readTextFont");

    // A bold or italic face shares its family with the regular one, which a read's style means.
    if (f.bold || f.italic) continue;
    const key = f.family.toLowerCase();

    if (families.has(key)) continue;
    families.set(key, f);
    const file = f.file.toLowerCase();

    if (!files.has(file)) files.set(file, f);
  }

  let changed = false;

  const textStyles = read.textStyles.map((style) => {
    const family = style.family ?? "";
    const file = style.font ?? "";
    let face: TextFont | undefined;

    // Do not take the regular face for an italic or bold file of the same family.
    if (
      !style.glyphFile &&
      !style.bigFont &&
      family.length <= 127 &&
      file.length <= 1024 &&
      (!file || /\.(ttf|otf)$/i.test(file)) &&
      !nearestFont(family || file).exact
    ) {
      const leaf = file.slice(Math.max(file.lastIndexOf("/"), file.lastIndexOf("\\")) + 1);
      face = family ? families.get(family.toLowerCase()) : files.get(leaf.toLowerCase());

      if (leaf && face?.file.toLowerCase() !== leaf.toLowerCase()) face = undefined;
    }

    if (face === textFontOf(style)) return style;
    changed = true;
    const measured = { ...style };

    if (face) faces.set(measured, face);

    return measured;
  });

  return changed ? { ...read, textStyles } : read;
}
