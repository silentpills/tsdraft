// Assembles a DWG file from a Drawing: the sections, their pages and the container.
import { DrawingError, lint, type Diagnostic } from "../../lint.ts";
import { dimensionFileText } from "../../dimensions.ts";
import { MOST_STORED_TEXT, storedLength } from "../../edit/text-change.ts";
import type { Block, Drawing, Entity, Layout } from "../../drawing.ts";
import {
  buildContainer,
  DEFAULT_PAGE_SIZE,
  type PageCompressor,
  type SectionInput,
} from "./container.ts";
import { isString } from "./guards.ts";
import { buildDatabase, pictureTexts, isDimension } from "./database.ts";
import {
  encodeAuxHeader,
  encodeClassesSection,
  encodeHeaderSection,
  encodeObjFreeSpace,
  encodeObjectMap,
  encodeRevHistory,
  encodeTemplate,
} from "./sections.ts";
import { hashDrawing } from "./drawing-hash.ts";
import { autocadFold } from "./names.ts";
import { layoutProblem, type Justified } from "./text-layout.ts";

/** The version code of AC1032 in the file header and in AcDb:AuxHeader (spec chapter 27). */
const VERSION_CODE = 33;

/**
 * The most UTF-16 code units a text can take in the file. The count of a string is a 16-bit number,
 * and the leading CAD app refuses a file with a text of 65,535.
 */
export const MAX_TEXT_LENGTH = MOST_STORED_TEXT;

/**
 * An error for each text that passes tsdraft's lint and still cannot be written: a text, an
 * attribute definition's default value, and the value each insert gives an attribute, in model
 * space, in a block and on a layout. There are two cases. A text that takes more than
 * MAX_TEXT_LENGTH characters in the file: DXF holds a longer one. And a justified text whose first
 * point toDWG cannot work out, for the reasons `layoutProblem` gives: the leading CAD app draws a
 * DWG's text from the point the file stores. A block's name, a tag, a prompt, a dimension's text
 * and the text its picture draws, a dimension style's prefix and suffix as the file holds them,
 * with `<>` between, a leader's note with `\P` between its lines, a paragraph's value, a table
 * cell's text, a leader style's name, an image's path and an underlay's path and page are held to
 * the same length.
 */
function unwritable(drawing: Drawing): Diagnostic[] {
  const out: Diagnostic[] = [];
  const styles = new Map((drawing.textStyles ?? []).map((t) => [autocadFold(t.name), t]));
  const blocks = new Map((drawing.blocks ?? []).map((b) => [autocadFold(b.name), b]));

  const dimensionStyles = new Map(
    (drawing.dimensionStyles ?? []).map((style) => [autocadFold(style.name), style]),
  );

  /** What is wrong with a text, and with the place its justification gives it. */
  const problems = (text: Justified & { style?: string }): string[] => {
    const found: string[] = [];
    const style = text.style === undefined ? undefined : styles.get(autocadFold(text.style));
    const layout = layoutProblem(text, style);

    if (layout !== undefined) found.push(layout);
    const tooLong = lengthProblem("the text", text.value);

    if (tooLong) found.push(tooLong);

    return found;
  };

  const check = (entities: readonly Entity[], block?: Block, layout?: Layout): void => {
    const where = block
      ? ` of block ${JSON.stringify(block.name)}`
      : layout
        ? ` of layout ${JSON.stringify(layout.name)}`
        : "";

    entities.forEach((e, index) => {
      const add = (problem: string, rule: Diagnostic["rule"] = "text"): void => {
        out.push({
          rule,
          severity: "error",
          message: `${e.kind} #${index}${where}: ${problem}`,
          ...(block && { block: block.name }),
          ...(layout && { layout: layout.name }),
          entity: index,
          ...(e.id !== undefined && { id: e.id }),
        });
      };

      if (e.kind === "text") for (const problem of problems(e)) add(problem);

      if (isDimension(e)) {
        // Its text and the words below it, which the file holds as one, joined by `\X`.
        const tooLong = lengthProblem("its text", dimensionFileText(e) ?? "");

        if (tooLong) add(tooLong, "dimension");
        // The texts of its picture, with the code the leading CAD app writes before each.
        const style = dimensionStyles.get(autocadFold(e.style));

        for (const drawn of style ? pictureTexts(e, style) : []) {
          const problem = lengthProblem("its text as drawn", drawn);

          if (problem) add(problem, "dimension");
        }
      }

      if (e.kind === "leader") {
        const tooLong = lengthProblem("its note", (e.text ?? []).join("\\P"));

        if (tooLong) add(tooLong, "leader");
      }

      if (e.kind === "paragraph") {
        const tooLong = lengthProblem("its value", e.value);

        if (tooLong) add(tooLong, "paragraph");
      }

      // Each cell's text, which the table holds, and its picture holds again as an MTEXT.
      if (e.kind === "table") {
        for (const cell of [e.title, ...(e.header ?? []), ...e.rows.flat()]) {
          const text = isString(cell) ? cell : cell?.text;
          const tooLong = text === undefined ? undefined : lengthProblem("a cell's text", text);

          if (tooLong) {
            add(tooLong, "table");
            break;
          }
        }
      }

      // Its definition holds the path, and its name in the dictionary of images is part of it.
      if (e.kind === "image") {
        const tooLong = lengthProblem("its path", e.path);

        if (tooLong) add(tooLong, "image");
      }

      // Its definition holds the path and the page, and its name in the dictionary of them.
      if (e.kind === "underlay") {
        const tooLong =
          lengthProblem("its path", e.path) ?? lengthProblem("its page", e.page ?? "");

        if (tooLong) add(tooLong, "underlay");
      }

      if (e.kind !== "insert") return;

      // An insert draws each attribute of its block with its own value.
      for (const definition of blocks.get(autocadFold(e.block))?.attributes ?? []) {
        const set = e.attributes;

        const value =
          set !== undefined && Object.hasOwn(set, definition.tag)
            ? set[definition.tag]!
            : definition.value;

        for (const problem of problems({ ...definition, value })) {
          add(`attribute ${JSON.stringify(definition.tag)}: ${problem}`);
        }
      }
    });
  };

  for (const block of drawing.blocks ?? []) {
    const add = (rule: Diagnostic["rule"], problem: string, attribute?: string): void => {
      out.push({
        rule,
        severity: "error",
        message: `Block ${JSON.stringify(block.name)}${attribute === undefined ? "" : `, attribute ${JSON.stringify(attribute)}`}: ${problem}`,
        block: block.name,
        ...(attribute !== undefined && { attribute }),
      });
    };

    const name = lengthProblem("its name", block.name);

    if (name) add("block", name);

    for (const definition of block.attributes ?? []) {
      for (const problem of [
        ...problems(definition),
        lengthProblem("its tag", definition.tag),
        lengthProblem("its prompt", definition.prompt ?? ""),
      ]) {
        if (problem) add("attribute", problem, definition.tag);
      }
    }

    check(block.entities, block);
  }

  for (const style of drawing.dimensionStyles ?? []) {
    const tooLong = lengthProblem(
      "its prefix and suffix",
      `${style.prefix ?? ""}<>${style.suffix ?? ""}`,
    );

    if (tooLong) {
      out.push({
        rule: "dimension-style",
        severity: "error",
        message: `Dimension style ${JSON.stringify(style.name)}: ${tooLong}`,
        dimensionStyle: style.name,
      });
    }
  }

  for (const style of drawing.leaderStyles ?? []) {
    const tooLong = lengthProblem("its name", style.name);

    if (tooLong) {
      out.push({
        rule: "leader-style",
        severity: "error",
        message: `Leader style ${JSON.stringify(style.name)}: ${tooLong}`,
        leaderStyle: style.name,
      });
    }
  }

  check(drawing.entities);

  for (const layout of drawing.layouts ?? []) check(layout.entities, undefined, layout);

  return out;
}

/** What is wrong with a string that takes more characters in the file than a DWG holds. */
function lengthProblem(what: string, value: string): string | undefined {
  const length = storedLength(value);

  return length > MAX_TEXT_LENGTH
    ? `${what} takes ${length} characters in a DWG, which holds at most ${MAX_TEXT_LENGTH}`
    : undefined;
}

/**
 * Every reason `writeDwg` would refuse the drawing for, without writing it: the errors of
 * tsdraft's `lint` for R2018 and its `check-capped` warning, as `toDXF` refuses them, and then
 * what passes `lint` and a DWG still cannot hold. Empty when the drawing can be written.
 */
export function dwgProblems(drawing: Drawing): Diagnostic[] {
  const errors = lint(drawing, { version: "R2018" }).filter(
    (d) => d.severity === "error" || d.rule === "check-capped",
  );

  return errors.length > 0 ? errors : unwritable(drawing);
}

/** A GUID in the form the leading CAD app writes, from 16 bytes. */
function guid(bytes: Uint8Array): string {
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0").toUpperCase()).join("");

  return `{${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}}`;
}

export interface WriteOptions {
  /** Compresses a data page. toDWG uses lz77.ts. */
  compressPage?: PageCompressor;
  /** The handle an id gives. */
  idHandle?: (id: string) => number;
}

/** Writes the drawing as a DWG file of the 2018 format (AC1032). */
export function writeDwg(drawing: Drawing, options: WriteOptions = {}): Uint8Array {
  const refused = dwgProblems(drawing);

  if (refused.length > 0) throw new DrawingError(refused);

  const db = buildDatabase(drawing, options.idHandle);
  // The GUIDs the leading CAD app would make at random come from a hash of the drawing as it was
  // given.
  const digest = hashDrawing(drawing);
  db.header.FINGERPRINTGUID = guid(digest.subarray(0, 16));
  db.header.VERSIONGUID = guid(digest.subarray(16, 32));

  const section = (name: string, id: number, data: Uint8Array): SectionInput => ({
    name,
    id,
    data,
    // The leading CAD app's own page size for every compressed section. The app also accepts other
    // sizes. A decision of the writer keeps the one every file of the app's has, so that other
    // readers of the format follow.
    pageSize: DEFAULT_PAGE_SIZE,
    compressed: true,
  });

  // Sections in the order the leading CAD app places them in the file, with the leading CAD app's
  // section numbers.
  return buildContainer(
    [
      // The leading CAD app's section map starts with an unnamed section that has no pages.
      section("", 0, new Uint8Array(0)),
      section("AcDb:RevHistory", 8, encodeRevHistory()),
      section("AcDb:AcDbObjects", 7, db.objects),
      section("AcDb:ObjFreeSpace", 6, encodeObjFreeSpace(db.objectCount, db.date)),
      section("AcDb:Template", 5, encodeTemplate(db.measurement)),
      section("AcDb:Handles", 4, encodeObjectMap(db.map)),
      section("AcDb:Classes", 3, encodeClassesSection(db.classes)),
      section(
        "AcDb:AuxHeader",
        2,
        encodeAuxHeader({
          versionCode: VERSION_CODE,
          maintenanceVersion: 0,
          saveCount: 1,
          created: db.date,
          updated: db.date,
          handSeed: db.handSeed,
        }),
      ),
      section("AcDb:Header", 1, encodeHeaderSection(db.header)),
    ],
    options.compressPage ? { compressPage: options.compressPage } : {},
  );
}
