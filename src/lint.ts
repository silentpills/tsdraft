import {
  isBoolean,
  isNumber,
  isObjectOrArray,
  isPlainRecord,
  isRecord,
  isString,
} from "./guards.ts";
import { settingsProblems } from "./settings.ts";
import { entityColorProblem } from "./colors.ts";
import { entityTransparencyProblem } from "./transparency.ts";
import {
  definitionHandle,
  insertAttributeHandle,
  insertEndHandle,
  blockHandles,
  lookupCost,
  placeAttribute,
  referencedTree,
  type XrefDrawings,
} from "./blocks.ts";
import {
  arrowheadInfo,
  DEFAULT_ARROWHEAD,
  DEFAULT_LEADER_ARROWHEAD,
  leaderArrowheadInfo,
  STANDARD_LEADER_STYLE,
  type LeaderArrowhead,
} from "./arrowheads.ts";
import { callOf, type CallSite } from "./callsite.ts";
import {
  arrowheadEntityHandle,
  dimensionDrawnProblem,
  pictureHandleList,
  pictureOwner,
  validDimensionPictureHandles,
  validDimensionStyleHandle,
  type Dimension,
  type DimensionPlace,
  isDimension,
} from "./dimensions.ts";
import type {
  AttributeDefinition,
  Block,
  DimensionStyle,
  Drawing,
  NamedScale,
  DxfVersion,
  Entity,
  Hatch,
  HatchPattern,
  Image,
  Underlay,
  Layout,
  SheetLink,
  Viewport,
  Layer,
  Leader,
  LeaderStyle,
  Table,
  TableStyle,
  Linetype,
  PatternLine,
  Point,
  Text,
  TextStyle,
  Xref,
} from "./drawing.ts";
import { isFitSpline } from "./drawing.ts";
import { boxer, type Boxer } from "./extents.ts";
import { exactKey, imagePathKey, imageReactorHandle, imageVectors } from "./images.ts";
import { underlayVectors } from "./underlays.ts";
import { written } from "./format.ts";
import { validIdHandle } from "./handles.ts";
import { scaleHandle, scaleListHandle } from "./scales.ts";
import { frozenXrefLayer, validLayoutHandles, validViewportView, viewReaches } from "./layouts.ts";
import {
  leaderArrowheadHandles,
  leaderBlock,
  leaderDrawnProblem,
  leaderStyleDictionaryHandle,
  validLeaderStyleHandle,
} from "./leaders.ts";
import { leaderPlacesBlock, leaderRepeats } from "./leader-walks.ts";
import { paperInfo, type LayoutPaper, type PaperInfo } from "./papers.ts";
import { isUnits } from "./units.ts";
import type { Standard } from "./standard/document.ts";
import { lintStandard } from "./standard/lint.ts";
import {
  arrayProblem,
  filled,
  isFinitePair,
  isSound,
  KEYED,
  PLAIN_OBJECT,
  slotProblem,
  TYPED,
  WALKABLE,
  Strings,
  type Check,
} from "./shape.ts";
import { glyphFinder, type ShxFiles } from "./shapes.ts";
import { layerAuditKey, layerKey, layoutNameKey } from "./layers.ts";
import { STANDARD_FONT, STANDARD_TEXT_STYLE } from "./fonts.ts";
import {
  STANDARD_TABLE_STYLE,
  isUnreadableTableStyle,
  type TableStyleCopies,
  tableMargins,
  tableStyleCopy,
  tableMeasures,
  tablePicture,
  tableTexts,
  tableStyleDictionaryHandle,
  validTableStyleHandle,
} from "./tables.ts";
import { tableCost, tableRepeats } from "./table-walks.ts";
import { PARAGRAPH_FACE_OUTSIDE, parseParagraph, type ParsedParagraph } from "./paragraph-codes.ts";
import { faceOfFile, type TextFont } from "./text-font.ts";
import { namedPlotting, plotStyleTableModeProblem } from "./plot-styles.ts";
import { BUILT_IN_LINETYPES, builtInLinetype } from "./linetypes.ts";
import {
  IMAGE_CLIP_MOST,
  underlayClipProblem,
  underlayContrastProblem,
  underlayFadeProblem,
  underlayPageProblem,
  underlayPageSizeProblem,
  underlayPathProblem,
  underlayPlacedProblem,
  underlayScaleProblem,
  UNDERLAY_INVERT_WITHOUT_CLIP,
  IMAGE_CLIP_MOST_PROBLEM,
  IMAGE_INVERT_WITHOUT_CLIP,
  IMAGE_PIXELS_SAME,
  imageClipProblem,
  imagePathProblem,
  imagePixelsProblem,
  arcIsWrittenAsPoint,
  arcProblem,
  ATTRIBUTE_KIND,
  ATTRIBUTES_TYPE,
  PARAGRAPH_ONLY,
  paragraphOnlyProblem,
  attributeTagProblem,
  blockCycleProblem,
  blockNameProblem,
  blockTwinProblem,
  DIMENSION_IN_BLOCK,
  dimensionStyleNameProblem,
  dimensionStyleProblem,
  dimensionStyleTwinProblem,
  dimensionStyleWarning,
  dimensionAngleProblem,
  dimensionTextProblem,
  textMoveProblem,
  textPlacementProblem,
  duplicateAttributeProblem,
  duplicateIdProblem,
  formatProblem,
  handleProblem,
  idHandleProblem,
  idKey,
  idProblem,
  isStandardDimensionStyle,
  isStandardLeaderStyle,
  isStandardTextStyle,
  asStandardTwice,
  LEADER_IN_BLOCK,
  leaderOwnProblem,
  leaderShaftsProblem,
  leaderStyleNameProblem,
  leaderStyleProblem,
  leaderStyleTwinProblem,
  isStandardTableStyle,
  standardTableStyleProblem,
  TABLE_COLOR,
  TABLE_TRANSPARENCY,
  LEADER_BLOCK_TRANSPARENCY,
  TABLE_IN_BLOCK,
  tableColumnsProblem,
  tableTextsProblem,
  tableProblem,
  tableStyleNameProblem,
  tableStyleProblem,
  tableStyleTwinProblem,
  leaderBlockContentProblem,
  leaderTextProblem,
  layerColorProblem,
  layerFlagProblem,
  layerLinetypeProblem,
  layerNameProblem,
  layerStateProblem,
  layerTwinProblem,
  layoutNameProblem,
  layoutTwinProblem,
  lineweightProblem,
  linetypeNameProblem,
  linetypeDescriptionProblem,
  linetypeProblem,
  marksProblem,
  linetypeScaleProblem,
  R12_ONLY,
  controlSplineProblems,
  ellipseProblems,
  fitSplineProblems,
  magnitudeProblem,
  polylineSidesProblems,
  paperProblem,
  placedAttributeProblem,
  plotStyleProblem,
  scaleProblem,
  shown,
  sizeProblem,
  layerDescriptionProblem,
  REGISTERED_FACE,
  registeredFaceProblem,
  plotStylesProblem,
  scaleListProblems,
  modelSetupProblem,
  modelLimitsProblem,
  MODEL_SETUP_SHEET,
  R12_PAGE_SETUPS,
  plotStyleUseProblem,
  textAlignProblem,
  hasParagraphCode,
  MIDDLE_VERTICAL,
  textProblem,
  lineSpacingProblem,
  paragraphChoiceProblem,
  paragraphColumnsTypeProblem,
  paragraphColumnsSizeProblem,
  PARAGRAPH_COLUMN_BREAK,
  paragraphProblemIn,
  paragraphValueProblem,
  textStyleNameProblem,
  textStyleProblem,
  textWarning,
  undefinedAttributeProblem,
  undefinedAttributePlacementProblem,
  ATTRIBUTE_PLACEMENT_FIELDS,
  ATTRIBUTE_PLACEMENT_TYPE,
  undefinedBlockProblem,
  undefinedDimensionStyleProblem,
  undefinedDimensionTextStyleProblem,
  undefinedLeaderStyleProblem,
  undefinedLeaderTextStyleProblem,
  undefinedLinetypeProblem,
  undefinedTextStyleProblem,
  viewportEmptyWarning,
  viewportOffPaperWarning,
  viewportProblem,
  XREF_ATTRIBUTES,
  XREF_REFUSED_FIELDS,
  XREFS_GIVEN,
  xrefChainProblem,
  XREF_UNPLACED,
  xrefFieldProblem,
  xrefPathProblem,
  xrefTwinProblem,
  HATCH_LOOP_POINTS,
  HATCH_STYLE_MOST,
  HATCH_STYLE_WORK,
  HATCH_NO_LOOPS,
  textMaskProblem,
  PARAGRAPH_MASK_COLUMNS,
  WIPEOUT_CROSSES,
  WIPEOUT_FLAT,
  WIPEOUT_FRAME,
  WIPEOUT_POINTS,
  GRADIENT_WITH_PATTERN,
  hatchGradientProblem,
  hatchPatternChoiceProblem,
  hatchPatternNameProblem,
  PATTERN_ITEMS,
  patternLineProblem,
  patternLinesProblem,
  undefinedHatchPatternProblem,
  ORDINATE_AXIS,
  type PatternLineFields,
  isPaperRect,
  linkOffPaperWarning,
  linkRectProblem,
  linkRectMalformed,
} from "./rules.ts";
import { pointStyleProblems } from "./points.ts";
import { DATE_FORM, dateProblem } from "./dates.ts";
import {
  edgeLoopProblems,
  hatchSpread,
  hatchStyleWork,
  isEdgeLoop,
  lineSizes,
  loopBulged,
  loopsBox,
  onOneLine,
  patternDrawnProblem,
  polygonCrosses,
  type PatternSizes,
} from "./fills.ts";

export type LintRule =
  | "format"
  | "unknown-option"
  | "units"
  | "layer-name"
  | "file-definition"
  | "duplicate-layer"
  | "layer-color"
  | "undefined-layer"
  | "linetype"
  | "duplicate-linetype"
  | "undefined-linetype"
  | "lineweight"
  | "entity-color"
  | "entity-transparency"
  | "layer-state"
  | "geometry"
  | "text"
  | "paragraph-code-in-text"
  | "text-style"
  | "duplicate-text-style"
  | "undefined-text-style"
  | "text-align"
  | "id"
  | "duplicate-id"
  | "id-handle"
  | "block"
  | "duplicate-block"
  | "undefined-block"
  | "block-cycle"
  | "layout"
  | "plot-style"
  | "scale-list"
  | "duplicate-layout"
  | "viewport"
  | "link"
  | "attribute"
  | "duplicate-attribute"
  | "undefined-attribute"
  | "xref"
  | "dimension-style"
  | "duplicate-dimension-style"
  | "undefined-dimension-style"
  | "dimension"
  | "leader-style"
  | "duplicate-leader-style"
  | "undefined-leader-style"
  | "leader"
  | "table-style"
  | "duplicate-table-style"
  | "undefined-table-style"
  | "table"
  | "paragraph"
  | "image"
  | "underlay"
  | "hatch"
  | "hatch-pattern"
  | "hatch-gradient"
  | "duplicate-hatch-pattern"
  | "wipeout"
  | "zero-length"
  | "standard"
  | "layer-outside-standard"
  | "layer-differs-from-standard"
  | "linetype-outside-standard"
  | "pen-outside-standard"
  | "role"
  | "scale-outside-standard"
  | "dimension-style-outside-standard"
  | "leader-style-outside-standard"
  | "text-style-outside-standard"
  | "sheet-format-outside-standard"
  | "sheet-per-file"
  | "discipline-unknown"
  | "linetype-differs-from-standard"
  | "text-style-differs-from-standard"
  | "dimension-style-differs-from-standard"
  | "leader-style-differs-from-standard"
  | "sheet-format-ambiguous"
  | "height-below-standard"
  | "height-off-role"
  | "dimension-off-scale"
  | "leader-off-scale"
  | "viewport-shows-other-view"
  | "viewport-outside-drawing-area"
  | "title-block-missing"
  | "title-block-differs-from-standard"
  | "title-block-field-unset"
  | "title-block-field-overflow"
  | "standard-check-capped"
  | "linetype-shape"
  | "check-capped";

export interface Diagnostic {
  readonly rule: LintRule;
  /**
   * An error means the leading CAD app rejects, repairs or garbles the output, and `toDXF` refuses
   * to write it, or that the drawing breaks a rule of the standard `lint` was given, which `toDXF`
   * does not check.
   */
  readonly severity: "error" | "warning";
  readonly message: string;
  /** The layer the problem is in, when it is a layer problem. */
  readonly layer?: string;
  /** The linetype the problem is in, when it is a problem with a linetype's definition. */
  readonly linetype?: string;
  /** The text style the problem is in, when it is a problem with a text style's definition. */
  readonly textStyle?: string;
  /** The dimension style the problem is in, when it is a problem with its definition. */
  readonly dimensionStyle?: string;
  /** The leader style the problem is in, when it is a problem with its definition. */
  readonly leaderStyle?: string;
  /** The table style the problem is in, when it is a problem with its definition. */
  readonly tableStyle?: string;
  /**
   * The block the problem is in: a problem with the block's definition, with one of its
   * attribute definitions, or with one of its entities.
   */
  readonly block?: string;
  /** The tag of the attribute definition the problem is in. */
  readonly attribute?: string;
  /** The xref the problem is in, when it is a problem with an xref's name or path. */
  readonly xref?: string;
  /**
   * The layout the problem is in: a problem with the layout itself, with one of its viewports,
   * or with one of its entities.
   */
  readonly layout?: string;
  /** When it is a viewport problem, the viewport's index in the viewports of `layout`. */
  readonly viewport?: number;
  /**
   * When it is an entity problem, the entity's index: into the entities of `block` or of
   * `layout` when there is one, and into `drawing.entities` otherwise.
   */
  readonly entity?: number;
  /** The `id` of the entity or the viewport the problem is in, when it has one. */
  readonly id?: string;
  /**
   * For a problem with the shape of a value, the path of the item that holds it, such as
   * `entities[3]`, `blocks[0]`, `blocks[0].attributes[1]` or `layouts[0].viewports[1]`, or of a
   * list that is not one, such as `blocks`. Code that walks or draws the drawing has to leave the item out.
   */
  readonly item?: string;
  /**
   * The call in the drawing's code that the problem comes from. `lint` gives the call that drew
   * the entity when the drawing's builder recorded calls, and an error the builder throws gives
   * the call that threw. Missing where the JavaScript engine has no stack to read.
   */
  readonly call?: CallSite;
}

/**
 * `about` with the id of what it is about and the call that made it after its own fields, each
 * when it is known.
 */
export function aboutWith<A extends Partial<Diagnostic>>(
  about: A,
  id: string | undefined,
  call: CallSite | undefined,
): A {
  let out = about;

  if (id !== undefined) out = { ...out, id };

  if (call) out = { ...out, call };

  return out;
}

/**
 * What `lint` checks a drawing against: its DXF version, and the standard it is drawn to, with
 * the drawing's discipline.
 */
export type LintOptions = {
  /**
   * The drawings the xrefs stand for, as `toSVG` takes them. `lint` then says why any drawing
   * given there is not drawn. It does not check those drawings: lint each on its own.
   */
  readonly xrefs?: XrefDrawings;
  /**
   * The bytes of each shape file the drawing's linetypes name, as `toSVG` takes them. `lint` then
   * warns only of a shape the plot cannot draw from them.
   */
  readonly shx?: ShxFiles;
  /**
   * The names of the other sheets of the set the drawing is in, as `toPDF` plots a list of sheets,
   * which its sheets' links may go to beside its own layouts.
   */
  readonly sheets?: readonly string[];
} & (
  | {
      /** The DXF version to check against. Defaults to the drawing's own. */
      readonly version?: DxfVersion;
      readonly standard?: undefined;
      readonly discipline?: undefined;
    }
  | {
      /** The DXF version to check against. Defaults to the drawing's own. */
      readonly version?: DxfVersion;
      /**
       * The standard the drawing is drawn to, as `defineStandard` returns it, from this copy of
       * tsdraft or another. `lint` then holds the drawing to its rules too.
       */
      readonly standard: Standard;
      /**
       * The drawing's discipline, a discipline of the standard, which resolves the entries with
       * fields by discipline.
       */
      readonly discipline?: string;
    }
);

/**
 * The most work the checks do again for what a drawing repeats, beside `REPEATS` for each
 * entity and attribute definition it holds, counted in what they look at: each attribute an
 * insert places past its first `FREE`, each handle an attribute of an insert with an id takes
 * past its first `FREE`, one more for each 32 characters of the id and the tag, one for each 32
 * characters a dimension's style's prefix and suffix and its own text hold, each block the
 * search for the way back through a cycle looks at, with each insert it holds, and each 32
 * characters of the names on the way, and what `boxer` counts for the box of model space.
 */
const MAX_WORK = 500_000;

/** The work the checks may do again for each entity and attribute definition of a drawing. */
const REPEATS = 16;

/** The attributes of each insert that are placed, and take handles, free of the limit. */
const FREE = 64;

/** A check of no type, for a list whose items' types a rule reports with the item's path. */
const UNTYPED: Check = () => {};

/**
 * True for a line of a hatch pattern whose fields all have their types: a rule refused it for a
 * value, not for a type. A list of more dashes than a pattern holds is refused for its length.
 */
function lineTyped(line: PatternLineFields): boolean {
  const pair = (p: unknown): boolean =>
    Array.isArray(p) && p.length === 2 && isNumber(p[0]) && isNumber(p[1]);

  if (!isNumber(line.angle) || !pair(line.base) || !pair(line.offset)) return false;
  const dashes = line.dashes;

  if (dashes === undefined) return true;

  if (!Array.isArray(dashes)) return false;

  if (dashes.length > PATTERN_ITEMS) return true;

  for (let i = 0; i < dashes.length; i++) if (!isNumber(dashes[i])) return false;

  return true;
}

/** The fields of an entity the costs of reading it again look at, each as given. */
interface EntityFields {
  readonly kind?: unknown;
  readonly id?: unknown;
  readonly layer?: unknown;
  readonly linetype?: unknown;
  readonly lineweight?: unknown;
  readonly value?: unknown;
  readonly style?: unknown;
  readonly align?: unknown;
  readonly valign?: unknown;
  readonly lineSpacingStyle?: unknown;
  readonly block?: unknown;
  readonly text?: unknown;
  readonly textBelow?: unknown;
  readonly textStyle?: unknown;
  readonly path?: unknown;
  readonly pattern?: unknown;
  readonly bulges?: unknown;
  readonly widths?: unknown;
  readonly width?: unknown;
}

/** The fields of an attribute definition that only one of paragraph text has, as given. */
interface DefinitionFields {
  readonly tag?: unknown;
  readonly width?: unknown;
  readonly lineSpacing?: unknown;
  readonly lineSpacingStyle?: unknown;
  readonly align?: unknown;
  readonly valign?: unknown;
}

/** The longest name a layout has, and the longest id an entity has. */
const MAX_LAYOUT_NAME = 255;
const MAX_ID = 64;

/** The values of an insert that gives none. */
const NO_VALUES: Readonly<Record<string, string>> = Object.freeze({});

/** The shortest text value the checks read once, however many places share it. */
const LONG = 256;

/** The text fields of an attribute definition, which one made by hand may hold of any type. */
interface DefinitionFields {
  readonly tag?: unknown;
  readonly value?: unknown;
  readonly prompt?: unknown;
  readonly layer?: unknown;
  readonly style?: unknown;
  readonly align?: unknown;
  readonly valign?: unknown;
}

/**
 * Checks a drawing against the rules the leading CAD app enforces when it opens DXF.
 *
 * A drawing made with `createDrawing()` already passes the error rules for its
 * own DXF version, because the builder throws at the offending call. `lint`
 * matters when a `Drawing` was built by hand or by other code, when it is
 * exported as a different version than it was built for, and for warnings.
 *
 * It takes any plain data and never throws. A `Proxy` is read as the data its traps give, so a
 * trap that throws or never returns does so inside `lint`. A value that does not have the shape
 * of a `Drawing`, such as a list that is not an array, an entity of an unknown kind or a field
 * of the wrong type, is an error that gives the path to it, and no other rule is checked on
 * that object. A field no object of its type has is an error too.
 *
 * With `standard`, it then holds the drawing to the standard: its layers, linetypes, pens, text
 * styles, dimension styles, sheet formats and title blocks, the height each text plots at in
 * each viewport that shows it and on its layout, and the scale each dimension is shown at. It
 * takes the standard as plain data, checks it and works out its hash again, and a standard that
 * does not check is one `standard` error. Without `standard` it checks none of this.
 */
export function lint(drawing: Drawing, options: LintOptions = {}): Diagnostic[] {
  return lintWithin(drawing, options, checksLimit(drawing));
}

/**
 * The work `lint` does again for what a drawing repeats, at most. The DXF writer boxes the
 * drawing within it, so it stops on nothing `lint` passed.
 */
export function checksLimit(drawing: Drawing): number {
  return MAX_WORK + REPEATS * itemsOf(drawing);
}

/** How many entities and attribute definitions a drawing's lists hold, up to their empty slots. */
function itemsOf(drawing: Drawing): number {
  if (!isRecord(drawing)) return 0;
  // A list that many blocks share is counted once.
  const counted = new WeakSet<object>();

  const count = (list: unknown): number => {
    if (!isObjectOrArray(list) || counted.has(list)) return 0;
    counted.add(list);

    return filled(list).length;
  };

  let items = count(drawing.entities);

  for (const block of filled(drawing.blocks)) {
    if (isRecord(block)) items += count(block.entities) + count(block.attributes);
  }

  for (const layout of filled(drawing.layouts)) {
    if (isRecord(layout)) items += count(layout.entities);
  }

  return items;
}

/** `lint` with `most` units of work for what it does again. */
export function lintWithin(drawing: Drawing, options: LintOptions, most: number): Diagnostic[] {
  if (!isObjectOrArray(drawing) || Array.isArray(drawing)) {
    return [{ rule: "format", severity: "error", message: `The drawing ${PLAIN_OBJECT}` }];
  }

  const version = options?.version ?? drawing.dxf;
  const out: Diagnostic[] = [];

  // What the checks do again for each insert of a block, each dimension of a style and each
  // block of a cycle is paid for before it is done, and ends at a limit with one warning.
  let work = 0;
  let stopped: string | undefined;

  /** Counts the cost of a step at `where`, and says whether there is room left to take it. */
  const spend = (cost: number, where: () => string): boolean => {
    if (stopped !== undefined) return false;
    work += cost;

    if (work <= most) return true;
    stopped = where();

    return false;
  };

  /**
   * The lists, the long lists of points and the objects of an insert's values the checks have
   * read. A drawing made in code may share one among many places, and reading it again is paid
   * for, by its size, before it is done.
   */
  const read = new WeakSet<object>();

  /** True for a list or an object the checks have read before, which it notes otherwise. */
  const again = (value: unknown): boolean => {
    if (!isObjectOrArray(value)) return false;

    if (read.has(value)) return true;
    read.add(value);

    return false;
  };

  /** What is wrong with a text value and what it warns of, worked out once for a long one. */
  type TextChecks = readonly [string | undefined, string | undefined, boolean];

  const textChecks = new Strings<TextChecks>();

  const checkText = (value: string): TextChecks => {
    let found = value.length >= LONG ? textChecks.get(value) : undefined;

    if (!found) {
      found = [textProblem(value), textWarning(value), hasParagraphCode(value)];

      if (value.length >= LONG) textChecks.set(value, found);
    }

    return found;
  };

  /** What is wrong with a paragraph's value in its style's font, read once for a long one. */
  const paragraphChecks = new Strings<
    Pick<ParsedParagraph, "problem" | "ownDiameter" | "columnBreak" | "faces">
  >();

  /** The faces the drawing registers, which a style names by its file. */
  const faces: readonly TextFont[] | undefined = Array.isArray(drawing.fonts)
    ? drawing.fonts
    : undefined;

  /** What is wrong with a paragraph's value, and whether it holds a `\N`. */
  const checkParagraph = (value: string, font: unknown): [string | undefined, boolean] => {
    let found = value.length < LONG ? undefined : paragraphChecks.get(value);

    if (!found) {
      const parsed = parseParagraph(value, faces);
      const { problem, ownDiameter, columnBreak } = parsed;
      found = { problem, ownDiameter, columnBreak, ...(parsed.faces && { faces: parsed.faces }) };

      if (value.length >= LONG) paragraphChecks.set(value, found);
    }

    const outside =
      found.faces !== undefined && !(isString(font) && faceOfFile(faces, font))
        ? PARAGRAPH_FACE_OUTSIDE
        : undefined;

    return [paragraphProblemIn(found, font) ?? outside, found.columnBreak];
  };

  /** What is wrong with each columns object a paragraph gives, apart from its width. */
  const columnForms = new WeakMap<object, string | undefined>();
  /** The strings of `LONG` characters or more the checks have read. */
  const long = new Strings<true>();

  /**
   * What reading a string again costs: one for each 32 characters of one of `LONG` or more that
   * the checks have read before, in another place. A long string that many places share is read,
   * quoted and written again for each.
   */
  const repeat = (value: unknown): number => {
    if (!isString(value) || value.length < LONG) return 0;
    // One that took the place of another of its length counts as read before.
    const again = long.get(value) !== undefined || long.clashes(value);
    long.set(value, true);

    return again ? Math.floor(value.length / 32) : 0;
  };

  /**
   * What reading the strings of an entity or a definition again costs, as `repeat` counts it,
   * for each field the checks read or quote. A field nobody knows, or a kind that is none, is
   * quoted only where its object is first met, through `malformed`. Past the limit a long string
   * is not looked up, which would compare it with another.
   */
  const long1 = (value: unknown): number =>
    isString(value) && value.length >= LONG ? (stopped === undefined ? repeat(value) : 1) : 0;

  /** Of an entity: the fields every entity has, and those its kind adds. */
  const repeatedIn = (e: EntityFields): number => {
    let cost = long1(e.id) + long1(e.layer) + long1(e.linetype) + long1(e.lineweight);

    switch (e.kind) {
      case "text":
        cost += long1(e.value) + long1(e.style) + long1(e.align) + long1(e.valign);
        break;
      case "paragraph":
        cost +=
          long1(e.value) +
          long1(e.style) +
          long1(e.align) +
          long1(e.valign) +
          long1(e.lineSpacingStyle);
        break;
      case "insert":
        cost += long1(e.block);
        break;
      case "linear-dimension":
      case "aligned-dimension":
      case "radius-dimension":
      case "diameter-dimension":
      case "jogged-radius-dimension":
      case "angular-dimension":
      case "arc-length-dimension":
      case "ordinate-dimension":
        cost += long1(e.style) + long1(e.text) + long1(e.textBelow);
        break;
      case "leader":
        cost += long1(e.style) + long1(e.textStyle);
        break;
      case "image":
      case "underlay":
        cost += long1(e.path);
        break;
      case "hatch":
        // A message quotes the name of a pattern the drawing does not have.
        cost += long1(isRecord(e.pattern) ? e.pattern.name : undefined);
        break;
    }

    return cost;
  };

  /** Of an attribute definition. */
  const repeatedOf = (d: DefinitionFields): number =>
    long1(d.tag) +
    long1(d.value) +
    long1(d.prompt) +
    long1(d.layer) +
    long1(d.style) +
    long1(d.align) +
    long1(d.valign);

  const leaderAgain = leaderRepeats();
  const tableAgain = tableRepeats();
  /** What is wrong with a dimension's own text, worked out once for a long one. */
  const dimensionTexts = new Strings<readonly [string | undefined]>();

  const checkDimensionText = (text: unknown): string | undefined => {
    if (!isString(text) || text.length < LONG) return dimensionTextProblem(text);
    let found = dimensionTexts.get(text);

    if (!found) dimensionTexts.set(text, (found = [dimensionTextProblem(text)]));

    return found[0];
  };

  /** Whether the drawing holds an entity whose box can cost anything against the limit. */
  let boxable = false;
  /** The blocks whose definitions were past the limit, which no insert's value is held to. */
  const unreadDefinitions = new Set<Block>();

  /** The values each object of an insert's values holds, read once, and what its long strings cost. */
  const valuesOf = new WeakMap<
    object,
    { readonly entries: readonly (readonly [string, unknown])[]; readonly long: number }
  >();

  /** Whether a rule can read each object that is not sound, under each check it was met with. */
  const readability = new WeakMap<object, Map<Check, boolean>>();
  /** True once an object that is not sound has been met, before which none is looked up. */
  let unsound = false;

  // A rule reads an object only once its shape is sound. A value of the wrong shape is reported
  // with the path to it and the item it is in, and no rule reads it.
  /**
   * Reports what is wrong with the shape of the value at `at`, and says whether a rule can read
   * it. A field nobody knows is reported, and the value is read all the same.
   */
  const malformed = (
    check: Check,
    value: unknown,
    at: string,
    rule: LintRule,
    about: Partial<Diagnostic> = {},
  ): boolean => {
    // An object that is not sound is reported where it is first met. A drawing made in code may
    // share it among many places, which give no messages again and cost a unit each: the drawing
    // has an error there, so toDXF refuses it.
    const object = isObjectOrArray(value) ? value : undefined;
    const before = object && unsound ? readability.get(object)?.get(check) : undefined;

    if (before !== undefined) {
      spend(1, () => at || "the drawing");

      return !before;
    }

    if (isSound(check, value)) return false;

    const remember = (readable: boolean): void => {
      if (!object) return;
      unsound = true;
      let checks = readability.get(object);

      if (!checks) readability.set(object, (checks = new Map()));
      checks.set(check, readable);
    };

    // Past the limit a shape is only asked about, which builds no message.
    if (stopped !== undefined) {
      const readable = isSound(check, value, false);
      remember(readable);

      return !readable;
    }

    const problems: string[] = [];
    const extra: string[] = [];
    check(value, at, problems, extra);
    remember(problems.length === 0);
    // A message pays for what it quotes, such as a long key or kind that many objects share.
    let length = 0;

    for (const message of [...extra, ...problems]) length += message.length;

    if (!spend(Math.floor(length / 32), () => at || "the drawing")) return problems.length > 0;

    for (const message of extra) out.push({ rule, severity: "error", message, ...about });

    for (const message of problems) {
      const diagnostic: Diagnostic = { rule, severity: "error", message, ...about };
      out.push(at ? { ...diagnostic, item: at } : diagnostic);
    }

    return problems.length > 0;
  };

  /** True for an object met before that was not sound under `check`, whose shape is not read again. */
  const metUnsound = (check: Check, value: unknown): boolean =>
    unsound && isObjectOrArray(value) && readability.get(value)?.has(check) === true;

  /**
   * Names the item at `at` in the errors added since `from`, when a field of it has the wrong
   * type. A rule has then reported the field, and what draws the drawing cannot read the item.
   */
  /** Whether an object is sound under a check but for fields nobody knows, worked out once. */
  const typedSound = new WeakMap<object, Map<Check, boolean>>();

  const mark = (typed: Check, value: unknown, at: string, from: number): void => {
    if (out.length === from) return;
    let sound: boolean | undefined;

    if (isObjectOrArray(value)) {
      let checks = typedSound.get(value);

      if (!checks) typedSound.set(value, (checks = new Map()));
      sound = checks.get(typed);

      if (sound === undefined) checks.set(typed, (sound = isSound(typed, value, false)));
    } else sound = isSound(typed, value, false);

    if (sound) return;

    for (let i = from; i < out.length; i++) {
      const found = out[i]!;

      if (found.severity === "error" && found.item === undefined) out[i] = { ...found, item: at };
    }
  };

  /**
   * Gives `visit` each item of the list at `at`, up to its first empty slot, which is an error,
   * and marks what it reports for an item that fails `typed`.
   */
  const each = <T>(
    list: readonly T[],
    at: string,
    rule: LintRule,
    typed: Check,
    visit: (item: T, index: number) => void,
    about: Partial<Diagnostic> = {},
  ): void => {
    for (let i = 0; i < list.length; i++) {
      if (list[i] === undefined && !(i in list)) {
        out.push({ rule, severity: "error", message: slotProblem(at, i), ...about, item: at });

        return;
      }

      const from = out.length;
      visit(list[i]!, i);
      mark(typed, list[i], `${at}[${i}]`, from);
    }
  };

  /** The items of one of the drawing's lists, or none, with an error, when it is not a list. */
  const listed = <T>(
    field:
      | "layers"
      | "entities"
      | "linetypes"
      | "textStyles"
      | "blocks"
      | "xrefs"
      | "layouts"
      | "dimensionStyles"
      | "leaderStyles"
      | "tableStyles"
      | "patterns",
    rule: LintRule,
  ): readonly T[] => {
    const value: unknown = drawing[field];

    if (value === undefined && field !== "layers" && field !== "entities") return [];
    const problem = arrayProblem(value, field);

    if (problem) out.push({ rule, severity: "error", message: problem, item: field });

    // SAFETY: `arrayProblem` has found the field to be an array, and the caller names the type of
    // the field's items, each of which is checked where it is read.
    return problem ? [] : (value as readonly T[]);
  };

  /** Names an entry of a list in a diagnostic, when its name is one. */
  const named = (
    field: "linetype" | "textStyle" | "dimensionStyle" | "leaderStyle" | "block" | "xref",
    name: unknown,
  ) => (isString(name) ? { [field]: name } : {});

  const format = formatProblem(drawing.format);

  if (format) out.push({ rule: "format", severity: "error", message: format });
  // SAFETY: the drawing is an object that is not an array, which the check of its fields takes.
  malformed(WALKABLE.drawing as Check, drawing, "", "format");

  if (!["in", "ft", "ftUS", "mm", "cm", "m"].includes(drawing.units)) {
    out.push({
      rule: "units",
      severity: "error",
      message: `Unknown units: ${shown(drawing.units)}`,
    });
  }

  const r12 = version === "R12";
  const leaderPlaces = leaderPlacesBlock(drawing);
  const scale = drawing.linetypeScale;

  if (scale !== undefined && (r12 ? scale !== 1 : linetypeScaleProblem(scale))) {
    const problem = r12 ? R12_ONLY.linetypes : linetypeScaleProblem(scale);

    const diagnostic: Diagnostic = {
      rule: "linetype",
      severity: "error",
      message: `linetypeScale: ${problem}`,
    };

    out.push(isNumber(scale) ? diagnostic : { ...diagnostic, item: "linetypeScale" });
  }

  const frame: unknown = drawing.imageFrame;

  if (frame !== undefined && !isBoolean(frame)) {
    out.push({
      rule: "image",
      severity: "error",
      message: "imageFrame must be true or false",
      item: "imageFrame",
    });
  }

  const date: unknown = drawing.date;

  if (date !== undefined && (r12 || dateProblem(drawing))) {
    const message = r12 ? `date: ${R12_ONLY.date}` : `${DATE_FORM}, not ${shown(date)}`;
    out.push({ rule: "format", severity: "error", message, item: "date" });
  }

  const continuous: unknown = drawing.continuousDescription;

  if (continuous !== undefined) {
    const problem = r12
      ? R12_ONLY.linetypes
      : linetypeDescriptionProblem({ description: continuous });

    if (problem) {
      const message = `continuousDescription: ${problem}`;
      out.push({ rule: "linetype", severity: "error", message, item: "continuousDescription" });
    }
  }

  // The scale list, the model tab's page setup and its limits, which the writers hold as given.
  const scaleList: unknown = drawing.scales;
  // A sound list's dictionary and scales take the handles of their names, claimed with the others'.
  let scalesClaimed: readonly NamedScale[] = [];

  if (scaleList !== undefined) {
    const problems = r12
      ? [{ message: `scales: ${R12_PAGE_SETUPS}`, item: "scales" }]
      : scaleListProblems(drawing);

    if (problems.length === 0) {
      // SAFETY: `scaleListProblems` finds nothing wrong only with a list of scales.
      scalesClaimed = scaleList as readonly NamedScale[];
    }

    for (const { message, item } of problems) {
      out.push({ rule: "scale-list", severity: "error", message, item });
    }
  }

  const modelSetup: unknown = drawing.modelSetup;

  if (modelSetup !== undefined) {
    const problem = r12
      ? `modelSetup: ${R12_PAGE_SETUPS}`
      : (modelSetupProblem(drawing) ??
        (Array.isArray(drawing.layouts) && drawing.layouts.length > 0
          ? undefined
          : MODEL_SETUP_SHEET));

    if (problem)
      out.push({ rule: "layout", severity: "error", message: problem, item: "modelSetup" });
  }

  const modelLimits: unknown = drawing.modelLimits;

  if (modelLimits !== undefined) {
    const problem = r12 ? `modelLimits: ${R12_PAGE_SETUPS}` : modelLimitsProblem(drawing);

    if (problem) {
      out.push({ rule: "layout", severity: "error", message: problem, item: "modelLimits" });
    }
  }

  const pointStyle: unknown = drawing.pointStyle;

  if (pointStyle !== undefined) {
    for (const problem of r12 ? [R12_ONLY.points] : pointStyleProblems(pointStyle))
      out.push({ rule: "geometry", severity: "error", message: problem, item: "pointStyle" });
  }

  const underlayFrame: unknown = drawing.underlayFrame;

  if (
    underlayFrame !== undefined &&
    underlayFrame !== true &&
    underlayFrame !== false &&
    underlayFrame !== "screen"
  ) {
    out.push({
      rule: "underlay",
      severity: "error",
      message: 'underlayFrame must be true, false or "screen"',
      item: "underlayFrame",
    });
  }

  const wipeoutFrame: unknown = drawing.wipeoutFrame;

  if (wipeoutFrame !== undefined && !isBoolean(wipeoutFrame)) {
    out.push({ rule: "wipeout", severity: "error", message: WIPEOUT_FRAME, item: "wipeoutFrame" });
  }

  // The leading CAD app compares linetype names as it compares layer names, and AUDIT reports a
  // twin of a built-in linetype as it reports any other.
  const linetypes = new Set<string>();

  const linetypesAudited = new Map<string, string>(
    BUILT_IN_LINETYPES.map((name) => [layerAuditKey(name), name]),
  );

  /** Each linetype with marks that are valid, whose texts' styles are checked once styles are known. */
  const marked: Linetype[] = [];
  /** Each linetype a layer or an entity draws in, by `layerKey`. */
  const used = new Set<string>();
  const linetypeList = listed<Linetype>("linetypes", "linetype");
  each(linetypeList, "linetypes", "linetype", TYPED.linetype, (linetype, i) => {
    if (malformed(WALKABLE.linetype, linetype, `linetypes[${i}]`, "linetype")) return;

    const error = (rule: LintRule, message: string) =>
      out.push({ rule, severity: "error", message, ...named("linetype", linetype.name) });

    const label = `Linetype ${shown(linetype.name)}`;

    if (r12) {
      error("linetype", `${label}: ${R12_ONLY.linetypes}`);

      return;
    }

    const problem =
      linetypeProblem(linetype.name, linetype.description, linetype.pattern) ??
      marksProblem(linetype.marks, linetype.pattern);

    if (problem) error("linetype", `${label}: ${problem}`);
    else if (linetype.marks !== undefined) marked.push(linetype);

    if (!isString(linetype.name)) return;
    const key = layerKey(linetype.name);
    const auditKey = layerAuditKey(linetype.name);

    const twin = layerTwinProblem(
      linetype.name,
      linetypesAudited.get(auditKey) ?? linetype.name,
      "linetype",
    );

    if (linetypes.has(key)) {
      error(
        "duplicate-linetype",
        `${label} is defined twice. CAD ignores case in linetype names and keeps the first`,
      );
    } else if (twin) {
      error("duplicate-linetype", `${label}: ${twin}`);
    }

    linetypes.add(key);

    if (!linetypesAudited.has(auditKey)) linetypesAudited.set(auditKey, linetype.name);
  });
  // A hatch finds its pattern by name as a linetype is found, whatever the case of its letters,
  // and takes the first of a name. A pattern's lines are read up to `PATTERN_ITEMS` of them, and a
  // list of lines or of dashes that many definitions share is paid for each time it is read again.
  /** Each pattern a hatch can find, with its sizes, by `layerKey`: undefined for one refused. */
  const patternsByKey = new Map<string, readonly [HatchPattern, PatternSizes] | undefined>();
  const patternList = listed<HatchPattern>("patterns", "hatch-pattern");

  if (r12 && patternList.length > 0) {
    out.push({
      rule: "hatch-pattern",
      severity: "error",
      message: `patterns: ${R12_ONLY.hatches}`,
    });
  } else {
    each(patternList, "patterns", "hatch-pattern", UNTYPED, (pattern, i) => {
      const at = `patterns[${i}]`;
      const where = () => at;
      const from = out.length;
      const name: unknown = isRecord(pattern) ? pattern.name : undefined;
      const long = long1(name) + long1(isRecord(pattern) ? pattern.description : undefined);

      if (long > 0 && !spend(long, where)) return;
      const key = isString(name) && name.length <= 255 ? layerKey(name) : undefined;

      /** Names the pattern, which a reader leaves out, where an error names a part of it. */
      const whole = (): void => {
        for (let k = from; k < out.length; k++) {
          const found = out[k]!;

          if (found.item?.startsWith(`${at}.`)) out[k] = { ...found, item: at };
        }
      };

      if (malformed(WALKABLE.pattern, pattern, at, "hatch-pattern")) {
        // A hatch that names it gets no second error.
        if (key !== undefined && !patternsByKey.has(key)) patternsByKey.set(key, undefined);

        return;
      }

      const label = `Hatch pattern ${shown(name)}`;

      const error = (message: string, typed: boolean): void => {
        const diagnostic: Diagnostic = {
          rule: "hatch-pattern",
          severity: "error",
          message: `${label}: ${message}`,
        };

        out.push(typed ? { ...diagnostic, item: at } : diagnostic);
      };

      const description: unknown = pattern.description;
      let sound = true;
      const head = hatchPatternNameProblem(name, description);

      if (head) {
        error(head, !isString(name) || !(isString(description) || description === undefined));
        sound = false;
      }

      const lines: unknown = pattern.lines;
      const listProblem = patternLinesProblem(lines);
      const sizes = { items: 0, angle: 0, base: 0, reach: 0 };

      if (listProblem) {
        error(listProblem, !Array.isArray(lines));
        sound = false;
      } else {
        // `patternLinesProblem` has found the lines to be an array.
        const list: readonly unknown[] = Array.isArray(lines) ? lines : [];
        // A list read again pays for its lines and for the dashes of each.
        const repeated = list.length >= FREE && again(list);

        if (repeated && !spend(Math.floor(list.length / 8), where)) return;
        sizes.items = list.length;

        for (let j = 0; j < list.length; j++) {
          if (!(j in list)) {
            error(slotProblem(`${at}.lines`, j), true);
            sound = false;
            break;
          }

          const line: unknown = list[j];

          if (malformed(WALKABLE.patternLine, line, `${at}.lines[${j}]`, "hatch-pattern")) {
            sound = false;
            break;
          }

          const fields: PatternLineFields = isObjectOrArray(line) ? line : {};
          const dashes = fields.dashes;

          const shared =
            Array.isArray(dashes) &&
            dashes.length <= PATTERN_ITEMS &&
            (repeated || (dashes.length >= FREE && again(dashes)));

          if (shared && !spend(Math.floor(dashes.length / 8), where)) return;
          const problem = patternLineProblem(line);

          if (problem) {
            error(`line ${j}: ${problem}`, !(isObjectOrArray(line) && lineTyped(line)));
            sound = false;
            break;
          }

          // SAFETY: `patternLineProblem` has found the line to be a line of a pattern.
          const { angle, base, reach } = lineSizes(line as PatternLine);
          sizes.angle = Math.max(sizes.angle, angle);
          sizes.base = Math.max(sizes.base, base);
          sizes.reach = Math.max(sizes.reach, reach);
          sizes.items += Array.isArray(dashes) ? dashes.length : 0;
        }
      }

      whole();

      if (key === undefined) return;

      if (patternsByKey.has(key)) {
        out.push({
          rule: "duplicate-hatch-pattern",
          severity: "error",
          message: `${label} is defined twice. A hatch finds its pattern by name whatever the case of its letters, as CAD programs do, and takes the first`,
        });
      } else patternsByKey.set(key, sound ? [pattern, sizes] : undefined);
    });
  }

  /** The key of each name a hatch gives its pattern, worked out once. */
  const patternKeys = new Map<string, string>();
  /** What is wrong with each object a hatch gives as its pattern, worked out once. */
  const choices = new WeakMap<object, string | undefined>();

  /**
   * Checks a hatch's pattern: its fields, the definition it names, and, for a hatch whose loops are
   * sound, what its lines draw.
   */
  const lintHatchPattern = (hatch: Hatch, add: Add, sound: boolean, here: () => string): void => {
    const choice: unknown = hatch.pattern;
    let problem: string | undefined;

    if (isObjectOrArray(choice)) {
      if (choices.has(choice)) problem = choices.get(choice);
      else choices.set(choice, (problem = hatchPatternChoiceProblem(choice)));
    } else problem = hatchPatternChoiceProblem(choice);

    if (problem) return add("hatch-pattern", "error", problem);
    const named: { readonly name?: unknown } = isObjectOrArray(choice) ? choice : {};
    const name = named.name;
    let found: readonly [HatchPattern, PatternSizes] | undefined;

    if (isString(name)) {
      let key = name.length <= 255 ? patternKeys.get(name) : undefined;

      if (key === undefined && name.length <= 255) patternKeys.set(name, (key = layerKey(name)));

      if (key === undefined || !patternsByKey.has(key)) {
        return add("hatch-pattern", "error", undefinedHatchPatternProblem(name));
      }

      found = patternsByKey.get(key);

      // A definition the rules refused has its errors, and draws nothing that can be checked.
      if (found === undefined) return;
    }

    if (!sound) return;
    // The writers place every line and dash of the pattern again for each hatch that names it.
    const items = found?.[1].items ?? 0;

    if (items >= FREE && !spend(Math.floor(items / 8), here)) return;
    const box = loopsBox(hatch.loops);

    const spread = hatchSpread(
      hatch,
      () => found?.[0],
      () => found?.[1],
    );

    const drawn = box && spread ? patternDrawnProblem(box, spread) : undefined;

    if (drawn) add("hatch-pattern", "error", drawn);
  };

  /** What is wrong with each object a hatch gives as its gradient, worked out once. */
  const gradients = new WeakMap<object, string | undefined>();

  /** Checks a hatch's gradient: its fields, and that the hatch has no pattern beside it. */
  const lintHatchGradient = (hatch: Hatch, add: Add): void => {
    if (hatch.pattern !== undefined) return add("hatch-gradient", "error", GRADIENT_WITH_PATTERN);
    const gradient: unknown = hatch.gradient;
    let problem: string | undefined;

    if (isObjectOrArray(gradient)) {
      if (gradients.has(gradient)) problem = gradients.get(gradient);
      else gradients.set(gradient, (problem = hatchGradientProblem(gradient)));
    } else problem = hatchGradientProblem(gradient);

    if (problem) add("hatch-gradient", "error", problem);
  };

  /** What is wrong with a reference to a linetype, which the leading CAD app discards a drawing over. */
  const missing = (name: unknown): string | undefined => {
    if (!isString(name)) return "a linetype is named by a string";
    const problem = linetypeNameProblem(name);

    if (problem) return `Linetype ${shown(name)}: ${problem}`;

    if (builtInLinetype(name)) return undefined;
    const key = layerKey(name);

    if (!linetypes.has(key)) return undefinedLinetypeProblem(name);
    used.add(key);

    return undefined;
  };

  // The leading CAD app compares text style names as it compares layer names.
  const textStyles = new Set<string>();
  const stylesByKey = new Map<string, TextStyle>();

  /**
   * The font a paragraph's value is checked in: its style's, which decides what `%%c` draws. A
   * style that is not found has an error of its own.
   */
  const fontOf = (style: unknown): string | undefined =>
    style === undefined
      ? STANDARD_FONT
      : isString(style)
        ? (stylesByKey.get(layerKey(style))?.font ??
          (isStandardTextStyle(style) ? STANDARD_FONT : undefined))
        : undefined;

  const unreadStyles = new Set<string>();

  const textStylesAudited = new Map<string, string>([
    [layerAuditKey(STANDARD_TEXT_STYLE), STANDARD_TEXT_STYLE],
  ]);

  const fonts: unknown = drawing.fonts;

  if (fonts !== undefined) {
    // `Array.from` reads a hole as undefined, which `some` would pass over.
    if (r12) {
      out.push({ rule: "text-style", severity: "error", message: `fonts: ${R12_ONLY.text}` });
    } else if (
      !Array.isArray(fonts) ||
      Array.from(fonts).some((face) => registeredFaceProblem(face) !== undefined)
    ) {
      out.push({ rule: "text-style", severity: "error", message: REGISTERED_FACE });
    }
  }

  const plotStyles: unknown = drawing.plotStyles;

  if (plotStyles !== undefined) {
    const problem = r12 ? `plotStyles: ${R12_ONLY.layerStates}` : plotStylesProblem(plotStyles);

    if (problem) out.push({ rule: "plot-style", severity: "error", message: problem });
  }

  const styleList = listed<TextStyle>("textStyles", "text-style");
  each(styleList, "textStyles", "text-style", TYPED.textStyle, (style, i) => {
    if (malformed(WALKABLE.textStyle, style, `textStyles[${i}]`, "text-style")) return;

    const error = (rule: LintRule, message: string) =>
      out.push({ rule, severity: "error", message, ...named("textStyle", style.name) });

    const label = `Text style ${shown(style.name)}`;

    if (r12) {
      error("text-style", `${label}: ${R12_ONLY.text}`);

      return;
    }

    const problem = textStyleProblem(
      style.name,
      style.font,
      style.widthFactor,
      style.obliqueAngle,
      faces,
    );

    if (problem) error("text-style", `${label}: ${problem}`);
    const fixed: unknown = style.height;

    if (fixed !== undefined) {
      const heightProblem = isNumber(fixed) ? sizeProblem(fixed) : "height must be a number";

      if (heightProblem) error("text-style", `${label}: height: ${heightProblem}`);
    }

    if (!isString(style.name)) return;
    const key = layerKey(style.name);
    const auditKey = layerAuditKey(style.name);

    const twin = layerTwinProblem(
      style.name,
      textStylesAudited.get(auditKey) ?? style.name,
      "text style",
    );

    if (textStyles.has(key)) {
      error(
        "duplicate-text-style",
        `${label} is defined twice. CAD ignores case in text style names and keeps the first`,
      );
    } else if (twin) {
      error("duplicate-text-style", `${label}: ${twin}`);
    }

    if (!textStyles.has(key)) {
      // A style whose numbers are not numbers is known by its name, and places no attribute.
      const numbers = [style.widthFactor ?? 1, style.obliqueAngle ?? 0];

      if (numbers.every((n) => isNumber(n))) stylesByKey.set(key, style);
      else unreadStyles.add(key);
    }

    textStyles.add(key);

    if (!textStylesAudited.has(auditKey)) textStylesAudited.set(auditKey, style.name);
  });

  for (const linetype of marked) {
    for (const mark of linetype.marks ?? []) {
      if (!("text" in mark) || mark.style === undefined || isStandardTextStyle(mark.style))
        continue;

      if (textStyles.has(layerKey(mark.style))) continue;
      out.push({
        rule: "undefined-text-style",
        severity: "error",
        message: `Linetype ${shown(linetype.name)}: ${undefinedTextStyleProblem(mark.style)}`,
        ...named("linetype", linetype.name),
      });
    }
  }

  /** What is wrong with a text's style, justification or both, each with its rule. */
  const textProblems = (
    text: Pick<AttributeDefinition, "style" | "align" | "valign">,
  ): [LintRule, string][] => {
    const found: [LintRule, string][] = [];
    const name: unknown = text.style;

    if (name !== undefined) {
      if (!isString(name)) {
        found.push(["undefined-text-style", "a text style is named by a string"]);
      } else if (textStyleNameProblem(name)) {
        const problem = `Text style ${shown(name)}: ${textStyleNameProblem(name)}`;
        found.push(["undefined-text-style", problem]);
      } else if (!isStandardTextStyle(name)) {
        if (r12) found.push(["text-style", R12_ONLY.text]);
        else if (!textStyles.has(layerKey(name))) {
          found.push(["undefined-text-style", undefinedTextStyleProblem(name)]);
        }
      }
    }

    const align = text.align;

    for (const [field, plain] of [
      ["align", "left"],
      ["valign", "baseline"],
    ] as const) {
      const value: unknown = field === "align" ? align : text.valign;

      if (value === undefined) continue;

      const problem =
        textAlignProblem(field, value) ?? (r12 && value !== plain ? R12_ONLY.text : undefined);

      if (problem) found.push(["text-align", problem]);
      else if (field === "valign" && value !== "baseline" && align === "middle")
        found.push(["text-align", MIDDLE_VERTICAL]);
    }

    return found;
  };

  // The leading CAD app looks layers up by one form of their names, and AUDIT compares another.
  const seen = new Set<string>();
  const audited = new Map<string, string>();
  each(listed<Layer>("layers", "format"), "layers", "format", TYPED.layer, (layer, i) => {
    if (malformed(WALKABLE.layer, layer, `layers[${i}]`, "format")) return;
    // Read once: a getter or a proxy may give another value each time.
    const name: unknown = layer.name;

    if (!isString(name)) {
      const at = `layers[${i}]`;
      out.push({
        rule: "format",
        severity: "error",
        message: `${at}.name must be a string`,
        item: at,
      });

      return;
    }

    const error = (rule: LintRule, message: string) =>
      out.push({ rule, severity: "error", message, layer: name });

    const nameProblem = layerNameProblem(name, version);

    if (nameProblem) error("layer-name", `Layer ${shown(name)}: ${nameProblem}`);
    const colorProblem = layerColorProblem(layer.color);

    if (colorProblem) error("layer-color", `Layer ${shown(name)}: ${colorProblem}`);
    const label = `Layer ${shown(name)}`;

    if (layer.linetype !== undefined) {
      const linetype: unknown = layer.linetype;

      if (r12) {
        if (!isString(linetype) || builtInLinetype(linetype) !== "Continuous") {
          error("linetype", `${label}: ${R12_ONLY.linetypes}`);
        }
      } else {
        const absent = missing(linetype);

        if (absent) error("undefined-linetype", `${label}: ${absent}`);
        const problem = isString(linetype) ? layerLinetypeProblem(linetype) : undefined;

        if (problem) error("linetype", `${label}: ${problem}`);
      }
    }

    if (layer.lineweight !== undefined) {
      const problem =
        lineweightProblem(layer.lineweight, "layer") ??
        (r12 && layer.lineweight !== "Default" ? R12_ONLY.lineweights : undefined);

      if (problem) error("lineweight", `${label}: ${problem}`);
    }

    for (const state of ["off", "frozen", "locked", "plot"] as const) {
      const flagProblem = layerFlagProblem(state, layer[state]);

      if (flagProblem) error("layer-state", `${label}: ${flagProblem}`);
    }

    if (layer.description !== undefined) {
      const problem =
        (r12 ? R12_ONLY.layerStates : undefined) ?? layerDescriptionProblem(layer.description);

      if (problem) error("layer-state", `${label}: ${problem}`);
    }

    if (layer.plotStyle !== undefined) {
      const problem =
        (r12 ? R12_ONLY.layerStates : undefined) ?? plotStyleUseProblem(layer.plotStyle, drawing);

      if (problem) error("plot-style", `${label}: ${problem}`);
    }

    const states = layer.off || layer.frozen || layer.locked || layer.plot === false;

    const stateProblem =
      r12 && states ? R12_ONLY.layerStates : layerStateProblem(name, layer.frozen);

    if (stateProblem) error("layer-state", `${label}: ${stateProblem}`);
    const key = layerKey(name);
    const auditKey = layerAuditKey(name);
    const twinProblem = layerTwinProblem(name, audited.get(auditKey) ?? name);

    if (seen.has(key)) {
      error(
        "duplicate-layer",
        `Layer ${shown(name)} is defined twice. CAD ignores case in layer names`,
      );
    } else if (twinProblem) {
      error("duplicate-layer", `Layer ${shown(name)}: ${twinProblem}`);
    }

    seen.add(key);

    if (!audited.has(auditKey)) audited.set(auditKey, name);
  });

  if (!seen.has("0")) {
    out.push({ rule: "undefined-layer", severity: "error", message: 'Layer "0" is missing' });
  }

  /** The first spelling of each id, by `idKey`. */
  const ids = new Map<string, string>();
  /** What took each handle that comes from a name: an id, or a description of anything else. */
  const handles = new Map<string, { readonly id?: string; readonly what: string }>();

  /** What is wrong with a second taker of a handle, or undefined when the handle is free. */
  const claim = (handle: string, what: string, id?: string): string | undefined => {
    const other = handles.get(handle);

    if (other === undefined) {
      handles.set(handle, id === undefined ? { what } : { id, what });

      return undefined;
    }

    return id !== undefined && other.id !== undefined
      ? idHandleProblem(id, other.id, handle)
      : handleProblem(what, other.what, handle);
  };

  if (scalesClaimed.length > 0) {
    const named: [handle: string, what: string][] = [
      [scaleListHandle(), "the dictionary of scales"],
      ...scalesClaimed.map((scale): [string, string] => [
        scaleHandle(scale.name),
        `the scale ${shown(scale.name)}`,
      ]),
    ];

    for (const [handle, what] of named) {
      const taken = claim(handle, what);

      if (taken) out.push({ rule: "id-handle", severity: "error", message: taken });
    }
  }

  const undefinedLayer = (layer: string): string | undefined => {
    if (seen.has(layerKey(layer))) return undefined;
    // The leading CAD app adds a layer for a name it does not know. When AUDIT takes that name for
    // a declared layer's, it then reports the new layer as a duplicate of it.
    const twin = audited.get(layerAuditKey(layer));

    const hint = twin
      ? `. The leading CAD app does not take it for layer ${shown(twin)}: it would add a layer, and its AUDIT would report a duplicate name`
      : "";

    return `layer ${shown(layer)} is not defined${hint}`;
  };

  // The leading CAD app compares dimension style names as it compares layer names, and keeps the
  // first of two it takes for one. A style with a name counts for the dimensions that name it,
  // whatever else is wrong with it, and only one with nothing wrong is measured with.
  const dimensionStyleNames = new Set<string>();
  const dimensionStyles = new Map<string, DimensionStyle>();
  // The style that gives the leading CAD app's own `Standard` its values, of each kind.
  let asStandardDimension: string | undefined;
  let asStandardLeader: string | undefined;
  const dimensionStylesAudited = new Map<string, string>();
  const arrowheadBlocks = new Set<string>();
  each(
    listed<DimensionStyle>("dimensionStyles", "dimension-style"),
    "dimensionStyles",
    "dimension-style",
    TYPED.dimensionStyle,
    (style, i) => {
      if (malformed(WALKABLE.dimensionStyle, style, `dimensionStyles[${i}]`, "dimension-style")) {
        return;
      }

      const error = (rule: LintRule, message: string) =>
        out.push({
          rule,
          severity: "error",
          message: `Dimension style ${shown(style.name)}: ${message}`,
          ...named("dimensionStyle", style.name),
        });

      if (r12) {
        error("dimension-style", R12_ONLY.dimensions);

        return;
      }

      const problem = dimensionStyleProblem(style);

      if (problem) error("dimension-style", problem);
      const name: unknown = style.name;

      if (!isString(name) || dimensionStyleNameProblem(name) || isStandardDimensionStyle(name)) {
        return;
      }

      const auditKey = layerAuditKey(style.name);
      const first = dimensionStylesAudited.get(auditKey);

      if (first !== undefined) {
        error("duplicate-dimension-style", dimensionStyleTwinProblem(style.name, first)!);

        return;
      }

      dimensionStylesAudited.set(auditKey, style.name);

      if (style.asStandard === true) {
        if (asStandardDimension !== undefined) {
          error("dimension-style", asStandardTwice("dimension", asStandardDimension));
        } else asStandardDimension = style.name;
      }

      const key = layerKey(style.name);
      dimensionStyleNames.add(key);
      const textStyle: unknown = style.textStyle;
      let lettered = true;

      if (
        isString(textStyle) &&
        !textStyleNameProblem(textStyle) &&
        !isStandardTextStyle(textStyle)
      ) {
        if (!textStyles.has(layerKey(textStyle))) {
          error("undefined-text-style", undefinedDimensionTextStyleProblem(textStyle));
          lettered = false;
        } else if (unreadStyles.has(layerKey(textStyle))) lettered = false;
      }

      const warning = dimensionStyleWarning(style);

      if (warning) {
        out.push({
          rule: "text",
          severity: "warning",
          message: `Dimension style ${shown(style.name)}: ${warning}`,
          dimensionStyle: style.name,
        });
      }

      const clash = claim(
        validDimensionStyleHandle(style.name),
        `the dimension style ${shown(style.name)}`,
      );

      if (clash) error("id-handle", clash);
      const arrowhead: unknown = style.arrowhead ?? DEFAULT_ARROWHEAD;
      const block = isString(arrowhead) ? arrowheadInfo(arrowhead)?.block : undefined;

      if (block !== undefined && !arrowheadBlocks.has(block)) {
        arrowheadBlocks.add(block);
        const handles = blockHandles(block);

        for (const handle of [
          handles.record,
          handles.begin,
          handles.end,
          arrowheadEntityHandle(block),
        ]) {
          const taken = claim(handle, `the arrowhead ${shown(arrowhead)}`);

          if (taken) error("id-handle", taken);
        }
      }

      if (!problem && lettered) dimensionStyles.set(key, style);
    },
  );

  /** Checks what a dimension names and what it measures. `sound` is false for one whose points no rule can measure. */
  const lintDimension = (
    dimension: Dimension,
    add: (rule: LintRule, severity: Diagnostic["severity"], problem: string) => void,
    sound: boolean,
    inBlock: boolean,
    where: () => string,
  ): void => {
    if (r12) {
      add("dimension", "error", R12_ONLY.dimensions);

      return;
    }

    if (inBlock) add("dimension", "error", DIMENSION_IN_BLOCK);
    const name: unknown = dimension.style;
    const nameProblem = dimensionStyleNameProblem(name);
    let style: DimensionStyle | undefined;

    // A name of no problem is a string.
    if (nameProblem) add("undefined-dimension-style", "error", nameProblem);
    else if (isString(name) && !dimensionStyleNames.has(layerKey(name))) {
      add("undefined-dimension-style", "error", undefinedDimensionStyleProblem(name));
    } else if (isString(name)) style = dimensionStyles.get(layerKey(name));
    const texts: readonly unknown[] = [dimension.text, dimension.textBelow];

    for (const text of texts) {
      if (text === undefined) continue;
      const problem = checkDimensionText(text);

      if (problem) {
        add("dimension", "error", problem);

        return;
      }

      // A text of no problem is a string.
      const warning = isString(text) ? checkText(text)[1] : undefined;

      if (warning) add("text", "warning", warning);
    }

    if (dimension.textPlacement !== undefined) {
      const problem = textPlacementProblem(dimension.textPlacement);

      if (problem) {
        add("dimension", "error", problem);

        return;
      }
    }

    if ("textMove" in dimension && dimension.textMove !== undefined) {
      const problem = textMoveProblem(dimension.textMove);

      if (problem) {
        add("dimension", "error", problem);

        return;
      }
    }

    if (sound && dimension.kind === "linear-dimension" && dimension.angle !== undefined) {
      const problem = dimensionAngleProblem(dimension.angle);

      if (problem) {
        add("dimension", "error", problem);

        return;
      }
    }

    if (dimension.kind === "ordinate-dimension") {
      const axis: unknown = dimension.axis;

      if (axis !== "x" && axis !== "y") {
        add("dimension", "error", ORDINATE_AXIS);

        return;
      }
    }

    if (!style || !sound) return;

    // Its style's prefix and suffix are read again for each dimension that has the style.
    const reads =
      (style.prefix?.length ?? 0) +
      (style.suffix?.length ?? 0) +
      (isString(dimension.text) ? dimension.text.length : 0) +
      (isString(dimension.textBelow) ? dimension.textBelow.length : 0);

    if (!spend(Math.floor(reads / 32), where)) return;

    const textStyle =
      style.textStyle === undefined ? undefined : stylesByKey.get(layerKey(style.textStyle));

    const problem = dimensionDrawnProblem(dimension, style, textStyle, (message) =>
      add("dimension", "warning", message),
    );

    if (problem) add("dimension", "error", problem);
  };

  // Leader style names are compared as dimension style names are. A style with a name counts for
  // the leaders that name it, whatever else is wrong with it, and only one with nothing wrong is
  // drawn with.
  const leaderStyleNames = new Map<string, LeaderStyle>();
  const leaderStyles = new Map<string, LeaderStyle>();
  const leaderStylesAudited = new Map<string, string>();
  const leaderArrowheads = new Set<string>();
  each(
    listed<LeaderStyle>("leaderStyles", "leader-style"),
    "leaderStyles",
    "leader-style",
    TYPED.leaderStyle,
    (style, i) => {
      if (malformed(WALKABLE.leaderStyle, style, `leaderStyles[${i}]`, "leader-style")) return;

      const error = (rule: LintRule, message: string) =>
        out.push({
          rule,
          severity: "error",
          message: `Leader style ${shown(style.name)}: ${message}`,
          ...named("leaderStyle", style.name),
        });

      if (r12) {
        error("leader-style", R12_ONLY.leaders);

        return;
      }

      const problem = leaderStyleProblem(style);

      if (problem) error("leader-style", problem);
      const name: unknown = style.name;

      if (!isString(name) || leaderStyleNameProblem(name) || isStandardLeaderStyle(name)) return;
      const auditKey = layerAuditKey(style.name);
      const first = leaderStylesAudited.get(auditKey);

      if (first !== undefined) {
        error("duplicate-leader-style", leaderStyleTwinProblem(style.name, first)!);

        return;
      }

      // The first style brings the leading CAD app's own and the dictionary that holds them.
      if (leaderStylesAudited.size === 0) {
        for (const [handle, what] of [
          [
            validLeaderStyleHandle(STANDARD_LEADER_STYLE),
            `the leader style ${shown(STANDARD_LEADER_STYLE)}`,
          ],
          [leaderStyleDictionaryHandle(), "the dictionary of leader styles"],
        ] as const) {
          const taken = claim(handle, what);

          if (taken) error("id-handle", taken);
        }
      }

      leaderStylesAudited.set(auditKey, style.name);

      if (style.asStandard === true) {
        if (asStandardLeader !== undefined) {
          error("leader-style", asStandardTwice("leader", asStandardLeader));
        } else asStandardLeader = style.name;
      }

      const key = layerKey(style.name);
      leaderStyleNames.set(key, style);
      const textStyle: unknown = style.textStyle;
      let lettered = true;

      if (
        isString(textStyle) &&
        !textStyleNameProblem(textStyle) &&
        !isStandardTextStyle(textStyle)
      ) {
        if (!textStyles.has(layerKey(textStyle))) {
          error("undefined-text-style", undefinedLeaderTextStyleProblem(textStyle));
          lettered = false;
        } else if (unreadStyles.has(layerKey(textStyle))) lettered = false;
      }

      const clash = claim(
        validLeaderStyleHandle(style.name),
        `the leader style ${shown(style.name)}`,
      );

      if (clash) error("id-handle", clash);
      const arrowhead: unknown = style.arrowhead ?? DEFAULT_LEADER_ARROWHEAD;
      const block = isString(arrowhead) ? leaderArrowheadInfo(arrowhead)?.block : undefined;

      if (block !== undefined && !leaderArrowheads.has(block)) {
        leaderArrowheads.add(block);
        // SAFETY: `leaderArrowheadInfo` gives a block only for a name of LEADER_ARROWHEADS.
        const handles = leaderArrowheadHandles(arrowhead as LeaderArrowhead)!;

        for (const handle of [handles.record, handles.begin, handles.end, ...handles.strokes]) {
          const taken = claim(handle, `the arrowhead ${shown(arrowhead)}`);

          if (taken) error("id-handle", taken);
        }
      }

      if (!problem && lettered) leaderStyles.set(key, style);
    },
  );
  lintSettings(drawing, r12, out, {
    textStyle: (name) => isStandardTextStyle(name) || textStyles.has(layerKey(name)),
    dimensionStyle: (name) => dimensionStyleNames.has(layerKey(name)),
  });
  // Table style names are compared as leader style names are, and only a style with nothing wrong
  // with it is drawn with.
  const tableStyleNames = new Set<string>();
  const tableStyles = new Map<string, TableStyle>();
  const tableStylesAudited = new Map<string, string>();
  const styleCopies: TableStyleCopies = new WeakMap();
  const prototypeCosts = new WeakMap<object, number>();
  const unreadTableStyles = new WeakSet<object>();

  // The shape check includes inherited enumerable keys. Pay for the prototype chain before
  // for-in, which can collect all those keys before yielding any of them. A key can be copied,
  // checked and compared with each known field for a hint.
  const tableKeys = (style: TableStyle, where: () => string): string[] => {
    const pending: [object, number][] = [];
    let cost = 0;
    let free = 16;
    let proto: object | null = Object.getPrototypeOf(style);

    while (proto !== null) {
      const known = prototypeCosts.get(proto);
      const here = known ?? 1 + Reflect.ownKeys(proto).length;

      if (!spend(16 * Math.max(0, here - free), where)) {
        throw new RangeError("Table style keys exceed the check limit");
      }

      free = Math.max(0, free - here);

      if (known !== undefined) {
        cost = known;
        break;
      }

      pending.push([proto, here]);
      proto = Object.getPrototypeOf(proto);
    }

    for (let i = pending.length - 1; i >= 0; i--) {
      const [proto, own] = pending[i]!;
      cost += own;
      prototypeCosts.set(proto, cost);
    }

    const keys: string[] = [];

    for (const key in style) keys.push(key);

    return keys;
  };

  const lintTableStyle = (style: ReturnType<typeof tableStyleCopy>, i: number): void => {
    if (isUnreadableTableStyle(style)) {
      if (unreadTableStyles.has(style)) return;
      unreadTableStyles.add(style);
      const { name } = style;
      const item = `tableStyles[${i}]`;

      if (isString(name) && !tableStyleNameProblem(name)) tableStyleNames.add(layerKey(name));

      if (spend(isString(name) ? Math.floor(name.length / 32) : 0, () => item)) {
        out.push({
          rule: "table-style",
          severity: "error",
          message: isString(name)
            ? `Table style ${shown(name)} cannot be read`
            : "Table style cannot be read",
          item,
          ...(isString(name) && { tableStyle: name }),
        });
      }

      return;
    }

    if (malformed(WALKABLE.tableStyle, style, `tableStyles[${i}]`, "table-style")) return;

    const error = (rule: LintRule, message: string) => {
      const diagnostic: Diagnostic = {
        rule,
        severity: "error",
        message: `Table style ${shown(style.name)}: ${message}`,
      };

      out.push(isString(style.name) ? { ...diagnostic, tableStyle: style.name } : diagnostic);
    };

    if (r12) {
      error("table-style", R12_ONLY.tables);

      return;
    }

    const problem = tableStyleProblem(style);

    if (problem) error("table-style", problem);
    const name: unknown = style.name;

    if (!isString(name) || tableStyleNameProblem(name) || isStandardTableStyle(name)) return;
    const auditKey = layerAuditKey(style.name);
    const first = tableStylesAudited.get(auditKey);

    if (first !== undefined) {
      error("duplicate-table-style", tableStyleTwinProblem(style.name, first)!);

      return;
    }

    if (tableStylesAudited.size === 0) {
      for (const [handle, what] of [
        [validTableStyleHandle(STANDARD_TABLE_STYLE), 'the table style "Standard"'],
        [tableStyleDictionaryHandle(), "the dictionary of table styles"],
      ] as const) {
        const taken = claim(handle, what);

        if (taken) error("id-handle", taken);
      }
    }

    tableStylesAudited.set(auditKey, style.name);
    const key = layerKey(style.name);
    tableStyleNames.add(key);
    let lettered = true;

    const named: readonly unknown[] = [
      style.textStyle,
      style.title?.textStyle,
      style.header?.textStyle,
      style.data?.textStyle,
    ];

    for (const textStyle of named) {
      if (
        !isString(textStyle) ||
        textStyleNameProblem(textStyle) ||
        isStandardTextStyle(textStyle)
      ) {
        continue;
      }

      if (!textStyles.has(layerKey(textStyle))) {
        error("undefined-text-style", `Text style ${shown(textStyle)} is not defined`);
        lettered = false;
      } else if (unreadStyles.has(layerKey(textStyle))) lettered = false;
    }

    const clash = claim(validTableStyleHandle(style.name), `the table style ${shown(style.name)}`);

    if (clash) error("id-handle", clash);

    if (!problem && lettered) tableStyles.set(key, style);
  };

  const tableStyleList = listed<TableStyle>("tableStyles", "table-style");

  for (let i = 0; i < tableStyleList.length && stopped === undefined; i++) {
    const given = tableStyleList[i];

    if (given === undefined && !(i in tableStyleList)) {
      out.push({
        rule: "table-style",
        severity: "error",
        message: slotProblem("tableStyles", i),
        item: "tableStyles",
      });
      break;
    }

    const item = `tableStyles[${i}]`;

    const style = isRecord(given)
      ? tableStyleCopy(given, styleCopies, (style) => tableKeys(style, () => item))
      : given!;

    if (stopped !== undefined) break;
    const from = out.length;
    lintTableStyle(style, i);
    mark(TYPED.tableStyle, style, item, from);
  }

  /** A boxer of the drawing's blocks that hides nothing, as the writers fit a cell's block. */
  let fitBoxer: Boxer | undefined;
  const fitBoxes = new Map<string, readonly [number, number, number, number] | undefined>();

  /** Checks what a table names, and its columns, rows and cells. */
  const lintTable = (
    table: Table,
    add: (rule: LintRule, severity: Diagnostic["severity"], problem: string) => void,
    inBlock: boolean,
    here: () => string,
  ): void => {
    if (inBlock) add("table", "error", TABLE_IN_BLOCK);
    const name: unknown = table.style;
    const nameProblem = tableStyleNameProblem(name);

    // A name of no problem is a string.
    if (nameProblem) add("undefined-table-style", "error", nameProblem);
    else if (isString(name) && isStandardTableStyle(name)) {
      add("undefined-table-style", "error", standardTableStyleProblem(name)!);
    } else if (isString(name) && !tableStyleNames.has(layerKey(name))) {
      add("undefined-table-style", "error", `Table style ${shown(name)} is not defined`);
    }

    const problem = tableProblem(
      table,
      (block) => blocks.has(layerKey(block)),
      isString(name) ? tableStyles.get(layerKey(name)) : undefined,
    );

    if (problem) add("table", "error", problem);
    const style = isString(name) ? tableStyles.get(layerKey(name)) : undefined;

    if (!problem && style) {
      const narrow = tableColumnsProblem(table.columns, tableMargins(style)[0]);

      if (narrow) add("table", "error", narrow);

      const fontOf = (name: string | undefined) =>
        name === undefined || isStandardTextStyle(name)
          ? STANDARD_FONT
          : stylesByKey.get(layerKey(name))?.font;

      const lettered = tableTextsProblem(tableTexts(table, style), fontOf);

      if (lettered) add("table", "error", lettered);

      if (!narrow && !lettered) lintTableBlocks(table, style, add, here);
    }
  };

  /** Checks the scale each block a table's cells hold is drawn at, as the writers write it. */
  const lintTableBlocks = (
    table: Table,
    style: TableStyle,
    add: (rule: LintRule, severity: Diagnostic["severity"], problem: string) => void,
    here: () => string,
  ): void => {
    const holds = table.rows.some((row) => row.some((cell) => isRecord(cell) && cell.block));

    if (!holds || !spend(tableCost(table), here)) return;

    const styleOf = (name: string | undefined) =>
      name === undefined ? undefined : stylesByKey.get(layerKey(name));

    let capped = false;

    const picture = tablePicture(
      table,
      style,
      tableMeasures(styleOf, (name) => {
        const k = layerKey(name);

        if (fitBoxes.has(k)) return fitBoxes.get(k);
        fitBoxer ??= boxer(
          [...stylesByKey.values()],
          [...blocks.values()],
          undefined,
          undefined,
          undefined,
          [...dimensionStyles.values()],
          [...leaderStyles.values()],
          most,
          most,
        );
        const before = fitBoxer.spent;
        let found: readonly [number, number, number, number] | undefined;

        try {
          found = fitBoxer([{ kind: "insert", layer: "0", block: name, at: [0, 0] }]);
        } catch {
          found = undefined;
        }

        if (fitBoxer.capped || !spend(fitBoxer.spent - before, here)) capped = true;
        fitBoxes.set(k, found);

        return found;
      }),
    );

    if (capped) return;

    for (const placed of picture.blocks) {
      const problem = scaleProblem(placed.scale);

      if (problem === undefined) continue;
      add(
        "table",
        "error",
        `The block ${shown(placed.block)} in row ${placed.row}, column ${placed.column} of its grid is drawn at a scale of ${placed.scale}. ${problem}`,
      );

      return;
    }
  };

  /** The tags of each block a leader holds in place of its note, worked out once. */
  const tagsOf = new WeakMap<Block, ReadonlySet<unknown>>();

  /** Checks what a leader names, its note and its shafts. `sound` is false for one no rule can read. */
  const lintLeader = (
    leader: Leader,
    add: (rule: LintRule, severity: Diagnostic["severity"], problem: string) => void,
    inBlock: boolean,
  ): void => {
    if (r12) {
      add("leader", "error", R12_ONLY.leaders);

      return;
    }

    if (inBlock) add("leader", "error", LEADER_IN_BLOCK);
    const name: unknown = leader.style;
    const nameProblem = leaderStyleNameProblem(name);
    let style: LeaderStyle | undefined;

    // A name of no problem is a string.
    if (nameProblem) add("undefined-leader-style", "error", nameProblem);
    else if (isString(name) && !leaderStyleNames.has(layerKey(name))) {
      add("undefined-leader-style", "error", undefinedLeaderStyleProblem(name));
    } else if (isString(name)) style = leaderStyles.get(layerKey(name));

    // A style with an error of its own still gives its block, so the leader is not held to a note.
    const content = leaderBlock(
      leader,
      isString(name) ? leaderStyleNames.get(layerKey(name)) : undefined,
    );

    let noteProblem: string | undefined;
    const ownBlock: unknown = leader.block;

    if (ownBlock !== undefined && !isString(ownBlock)) {
      noteProblem = "a block is named by a string";
      add("undefined-block", "error", noteProblem);
    } else if (content === undefined) {
      noteProblem = leaderTextProblem(leader.text);

      if (noteProblem) add("leader", "error", noteProblem);
      else {
        for (const line of leader.text ?? []) {
          const warning = textWarning(line);

          if (warning) {
            add("text", "warning", warning);
            break;
          }
        }
      }
    } else {
      if (!isString(content)) noteProblem = "a block is named by a string";
      else if (!blocks.has(layerKey(content))) noteProblem = undefinedBlockProblem(content);

      if (noteProblem) add("undefined-block", "error", noteProblem);
      const problem = leaderBlockContentProblem(leader);

      if (problem) add("leader", "error", problem);
      noteProblem ??= problem;
      // Each value names an attribute of the block, as an insert's does.
      const held = isString(content) ? blocks.get(layerKey(content)) : undefined;
      const set: unknown = leader.attributes;

      if (!problem && held && isObjectOrArray(set)) {
        let tags = tagsOf.get(held);

        if (!tags) tagsOf.set(held, (tags = new Set(filled(held.attributes).map((d) => d?.tag))));

        for (const tag of Object.keys(set)) {
          if (tags.has(tag)) continue;
          noteProblem = undefinedAttributeProblem(tag, held.name);
          add("undefined-attribute", "error", noteProblem);
          break;
        }
      }
    }

    const shaftProblem = leaderShaftsProblem(leader.shafts, leader.at);

    if (shaftProblem) add("leader", "error", shaftProblem);
    const own: unknown = leader.textStyle;
    let textStyle: TextStyle | undefined;
    let lettered = true;

    if (isString(own) && !textStyleNameProblem(own) && !isStandardTextStyle(own)) {
      if (!textStyles.has(layerKey(own))) {
        add("undefined-text-style", "error", undefinedLeaderTextStyleProblem(own));
        lettered = false;
      } else if (unreadStyles.has(layerKey(own))) lettered = false;
      else textStyle = stylesByKey.get(layerKey(own));
    }

    const ownProblem = leaderOwnProblem(leader, written(style?.scale ?? 1));

    if (ownProblem) add("leader", "error", ownProblem);

    if (!style || noteProblem || shaftProblem || ownProblem || !lettered) return;

    if (own === undefined && style.textStyle !== undefined) {
      textStyle = stylesByKey.get(layerKey(style.textStyle));
    }

    const problem = leaderDrawnProblem(leader, style, textStyle, (name) =>
      blocks.get(layerKey(name)),
    );

    if (problem) add("leader", "error", problem);
  };

  // The leading CAD app takes two block names for one where its AUDIT would call two layer names
  // duplicates, and an insert finds its block as an entity finds its layer.
  const blocks = new Map<string, Block>();
  const blocksAudited = new Map<string, string>();

  /** What the rules can read of each block that has a name, and where it is in the drawing. */
  const walked = new Map<
    Block,
    {
      readonly at: string;
      readonly entities: readonly Entity[];
      /** Each attribute definition by its index, or undefined for one no rule can read. */
      readonly definitions: readonly (AttributeDefinition | undefined)[];
      /** The tag of each definition that has one, read or not, so an insert can name it. */
      readonly tags: readonly (string | undefined)[];
      /** False for a base point no rule can read. */
      readonly based: boolean;
    }
  >();

  /**
   * The tags of a block's definitions, and those an insert places, with their text styles and
   * their tags as JSON, which a message about any insert of the block quotes.
   */
  const placing = new Map<
    Block,
    {
      readonly tags: ReadonlySet<string>;
      readonly placed: readonly [
        AttributeDefinition & { tag: string },
        TextStyle | undefined,
        string,
      ][];
      /** The font of each definition of paragraph text, by its tag. */
      readonly paragraphs: ReadonlyMap<string, unknown>;
    }
  >();

  const placingOf = (block: Block) => {
    let found = placing.get(block);

    if (found) return found;
    const read = walked.get(block)!;
    const tags = new Set<string>();

    for (const tag of read.tags) if (tag !== undefined) tags.add(tag);
    const placed: [AttributeDefinition & { tag: string }, TextStyle | undefined, string][] = [];
    /** The font of each definition of paragraph text, by its tag, which its values are read in. */
    const paragraphs = new Map<string, unknown>();

    for (const definition of read.definitions) {
      if (definition?.kind === "paragraph" && isString(definition.tag)) {
        paragraphs.set(definition.tag, fontOf(definition.style));
      }

      if (
        !definition ||
        !isString(definition.tag) ||
        (isString(definition.style) && unreadStyles.has(layerKey(definition.style))) ||
        geometryProblems(asText(definition)).length > 0
      )
        continue;

      const style = isString(definition.style)
        ? stylesByKey.get(layerKey(definition.style))
        : undefined;

      placed.push([definition, style, JSON.stringify(definition.tag)]);
    }

    placing.set(block, (found = { tags, placed, paragraphs }));

    return found;
  };

  each(listed<Block>("blocks", "block"), "blocks", "block", TYPED.block, (block, i) => {
    const at = `blocks[${i}]`;
    // A block with a name stays one an insert can place, whatever else is wrong with it.
    const unread = malformed(WALKABLE.block, block, at, "block");

    if (!isRecord(block)) return;
    const label = `Block ${shown(block.name)}`;

    const error = (rule: LintRule, message: string) =>
      out.push({
        rule,
        severity: "error",
        message: `${label}: ${message}`,
        ...named("block", block.name),
      });

    if (r12) {
      error("block", R12_ONLY.blocks);

      return;
    }

    const nameProblem = blockNameProblem(block.name);

    if (nameProblem) {
      error("block", nameProblem);

      return;
    }

    const auditKey = layerAuditKey(block.name);
    const first = blocksAudited.get(auditKey);

    if (first !== undefined) {
      error("duplicate-block", blockTwinProblem(block.name, first)!);

      return;
    }

    blocksAudited.set(auditKey, block.name);
    blocks.set(layerKey(block.name), block);
    const isList = (value: unknown) => !unread || arrayProblem(value, "") === undefined;
    const definitions: (AttributeDefinition | undefined)[] = [];
    const tags: (string | undefined)[] = [];

    const attributes =
      block.attributes !== undefined && isList(block.attributes) ? block.attributes : [];

    // A list that many blocks share is read again for each, and paid for. Past the limit its
    // definitions are not read, and no value of an insert is held against them.
    const where = () => `the attributes of block ${shown(block.name)}`;
    const unpaid = again(attributes) && !spend(attributes.length, where);

    if (unpaid) unreadDefinitions.add(block);
    each(
      unpaid ? [] : attributes,
      `${at}.attributes`,
      "attribute",
      TYPED.attribute,
      (definition, index) => {
        const about = { block: block.name };
        const path = `${at}.attributes[${index}]`;
        const sound = !malformed(WALKABLE.attribute, definition, path, "attribute", about);
        definitions[index] = sound ? definition : undefined;
        const tag: unknown = isRecord(definition) ? definition.tag : undefined;
        tags[index] = isString(tag) ? tag : undefined;
      },
      { block: block.name },
    );
    const base: unknown = block.base;
    const based = !unread || base === undefined || isSound(WALKABLE.point, base);
    const entities = isList(block.entities) ? block.entities : [];
    walked.set(block, { at, entities, definitions, tags, based });

    if (based && base !== undefined) {
      // SAFETY: the base is sound as a point.
      const [x, y] = base as Point;

      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        error("block", "its base point must be finite numbers");
      } else {
        const problem = magnitudeProblem(x) ?? magnitudeProblem(y);

        if (problem) error("block", `its base point: ${problem}`);
      }
    }

    const handles = blockHandles(block.name);

    for (const handle of [handles.record, handles.begin, handles.end]) {
      const clash = claim(handle, `the block ${shown(block.name)}`);

      if (clash) error("id-handle", clash);
    }
  });

  // A style's block is written by its record's handle, so it is one the drawing defines.
  for (const style of leaderStyles.values()) {
    const block: unknown = style.block;

    if (isString(block) && !blocks.has(layerKey(block))) {
      out.push({
        rule: "undefined-block",
        severity: "error",
        message: `Leader style ${shown(style.name)}: ${undefinedBlockProblem(block)}`,
        ...named("leaderStyle", style.name),
      });
    }
  }

  // An xref is a block to the leading CAD app, so it shares the blocks' names, and an insert finds
  // it as it finds a block.
  const xrefs = new Map<string, Xref>();
  const xrefsAudited = new Set<string>();
  const placedXrefs = new Set<Xref>();
  each(listed<Xref>("xrefs", "xref"), "xrefs", "xref", TYPED.xref, (xref, i) => {
    const name: unknown = xref?.name;
    const about = named("xref", name);

    const error = (rule: LintRule, message: string) =>
      out.push({ rule, severity: "error", message: `Xref ${shown(name)}: ${message}`, ...about });

    if (!isRecord(xref)) {
      error("xref", "an xref must be an object with a name and a path");

      return;
    }

    malformed(WALKABLE.xref, xref, `xrefs[${i}]`, "xref", about);

    if (r12) {
      error("xref", R12_ONLY.xrefs);

      return;
    }

    const nameProblem = blockNameProblem(name);

    if (nameProblem) {
      error("xref", nameProblem);

      return;
    }

    const auditKey = layerAuditKey(xref.name);
    const first = blocksAudited.get(auditKey);

    if (first !== undefined) {
      const kind = xrefsAudited.has(auditKey) ? "xref" : "block";
      error("duplicate-block", xrefTwinProblem(xref.name, first, kind));

      return;
    }

    blocksAudited.set(auditKey, xref.name);
    xrefsAudited.add(auditKey);
    xrefs.set(layerKey(xref.name), xref);
    const pathProblem = xrefPathProblem(xref.path);

    if (pathProblem) error("xref", pathProblem);

    const refused: {
      readonly name?: unknown;
      readonly entities?: unknown;
      readonly base?: unknown;
      readonly attributes?: unknown;
    } = xref;

    for (const field of XREF_REFUSED_FIELDS) {
      if (refused[field] !== undefined) {
        error("xref", xrefFieldProblem(field));
      }
    }

    const handles = blockHandles(xref.name);

    for (const handle of [handles.record, handles.begin, handles.end]) {
      const clash = claim(handle, `the xref ${shown(xref.name)}`);

      if (clash) error("id-handle", clash);
    }
  });

  /** Checks the attribute definitions of a block that passed the checks above. */
  const lintAttributes = (block: Block): void => {
    const tags = new Set<string>();
    const { at, definitions, tags: kept } = walked.get(block)!;
    definitions.forEach((definition, index) => {
      // A definition no rule can read keeps its tag, which still counts against a second one.
      if (!definition && kept[index] === undefined) return;
      const from = out.length;
      const tag: unknown = definition ? definition.tag : kept[index];
      // A long string that another place holds too is read again, and paid for.
      const shared = definition ? repeatedOf(definition) : 0;
      const where = () => `the attribute ${shown(tag)} of block ${shown(block.name)}`;

      if (shared > 0 && !spend(shared, where)) return;

      const add = (rule: LintRule, severity: Diagnostic["severity"], problem: string) => {
        const call = block.attributes ? callOf(block.attributes, index) : undefined;

        let diagnostic: Diagnostic = {
          rule,
          severity,
          message: `Block ${shown(block.name)}, attribute ${shown(tag)}: ${problem}`,
          block: block.name,
        };

        if (isString(tag)) diagnostic = { ...diagnostic, attribute: tag };

        out.push(aboutWith(diagnostic, undefined, call));
      };

      const tagProblem = attributeTagProblem(tag);

      // A tag of no problem is a string.
      if (tagProblem) add("attribute", "error", tagProblem);
      else if (isString(tag) && tags.has(tag)) {
        add("duplicate-attribute", "error", duplicateAttributeProblem(tag));
      } else if (isString(tag)) {
        tags.add(tag);
        const what = `the attribute ${shown(tag)} of the block ${shown(block.name)}`;
        const clash = claim(definitionHandle(block.name, tag), what);

        if (clash) add("id-handle", "error", clash);
      }

      if (!definition) return;
      const kind: unknown = definition.kind;
      const paragraph = kind === "paragraph";

      if (kind !== undefined && kind !== "text" && !paragraph)
        add("attribute", "error", ATTRIBUTE_KIND);

      if (paragraph && r12) add("paragraph", "error", R12_ONLY.paragraphs);
      const given: DefinitionFields = definition;

      if (!paragraph) {
        for (const field of PARAGRAPH_ONLY) {
          if (given[field] !== undefined) add("attribute", "error", paragraphOnlyProblem(field));
        }
      }

      for (const [field, value] of [
        ["its value", paragraph ? "" : definition.value],
        ["its prompt", definition.prompt ?? ""],
      ] as const) {
        const [problem, warning] = isString(value)
          ? checkText(value)
          : ["must be a string", undefined];

        if (problem) add("text", "error", `${field}: ${problem}`);

        if (warning) add("text", "warning", `${field}: ${warning}`);
      }

      const layer = undefinedLayer(definition.layer);

      if (layer) add("undefined-layer", "error", layer);

      for (const problem of geometryProblems(asText(definition))) {
        add("geometry", "error", problem);
      }

      if (paragraph) {
        const value: unknown = definition.value;
        const font = fontOf(definition.style);

        const [problem, columnBreak] = isString(value)
          ? checkParagraph(value, font)
          : [paragraphValueProblem(value, font), false];

        if (problem) add("paragraph", "error", `its value: ${problem}`);
        else if (columnBreak) add("paragraph", "warning", `its value: ${PARAGRAPH_COLUMN_BREAK}`);
        const width: unknown = given["width"];

        if (width !== undefined) {
          const size =
            isNumber(width) && Number.isFinite(width)
              ? sizeProblem(width)
              : "This value must be finite";

          if (size) add("geometry", "error", `width: ${size}`);
        }

        for (const [rule, field, chosen] of [
          ["text-align", "align", given["align"]],
          ["text-align", "valign", given["valign"]],
          ["paragraph", "lineSpacingStyle", given["lineSpacingStyle"]],
        ] as const) {
          const choice = chosen === undefined ? undefined : paragraphChoiceProblem(field, chosen);

          if (choice) add(rule, "error", choice);
        }

        const spacing = given["lineSpacing"];
        const spaced = spacing === undefined ? undefined : lineSpacingProblem(spacing);

        if (spaced) add("paragraph", "error", spaced);
        const styled = definition.style === undefined ? {} : { style: definition.style };

        for (const [rule, found] of textProblems(styled)) add(rule, "error", found);
      } else for (const [rule, found] of textProblems(definition)) add(rule, "error", found);
      mark(TYPED.attribute, definition, `${at}.attributes[${index}]`, from);
    });
  };

  type Add = (rule: LintRule, severity: Diagnostic["severity"], problem: string) => void;

  /** The pixels the first image of each file gives it, by its path with \ and / as one. */
  // Keyed exactly, since a path may be long.
  const imagePixels = new Map<string, readonly [number, number]>();

  /**
   * Checks what an image holds beyond the fields every entity has: its path, its pixels, its clip
   * and its flags, and that each file has one size, and takes its reactor's handle from its id.
   */
  const lintImage = (
    image: Image,
    add: Add,
    sound: boolean,
    named: boolean,
    here: () => string,
  ): void => {
    const pathProblem = imagePathProblem(image.path);

    if (pathProblem) add("image", "error", pathProblem);
    const pixelsProblem = imagePixelsProblem(image.pixels);

    if (pixelsProblem) add("image", "error", `pixels: ${pixelsProblem}`);

    for (const [field, value] of [
      ["invertClip", image.invertClip],
      ["transparent", image.transparent],
    ] as const) {
      if (value !== undefined && !isBoolean(value)) {
        add("image", "error", `${field} must be true or false`);
      }
    }

    if (image.clip === undefined && image.invertClip === true) {
      add("image", "error", IMAGE_INVERT_WITHOUT_CLIP);
    }

    if (pathProblem === undefined && pixelsProblem === undefined) {
      const key = exactKey(imagePathKey(image.path));
      const first = imagePixels.get(key);

      // A long path many images share is read again for each, which `repeatedIn` paid for.
      if (first === undefined) imagePixels.set(key, [image.pixels[0], image.pixels[1]]);
      else if (first[0] !== image.pixels[0] || first[1] !== image.pixels[1]) {
        add("image", "error", IMAGE_PIXELS_SAME);
      }
    }

    if (sound && pixelsProblem === undefined && image.clip !== undefined) {
      const list: unknown = image.clip;

      if (Array.isArray(list) && list.length > IMAGE_CLIP_MOST) {
        add("image", "error", `clip: ${IMAGE_CLIP_MOST_PROBLEM}`);
      } else if (
        Array.isArray(list) &&
        list.length > 64 &&
        !spend(Math.floor(list.length / 8), here)
      ) {
        return;
      } else {
        const [u, v] = imageVectors(image);
        const at: Point = [written(image.at[0]), written(image.at[1])];
        const problem = imageClipProblem(image.clip, at, u, v);

        if (problem) add("image", "error", `clip: ${problem}`);
      }
    }

    // A named image has an id that is a string.
    if (named && isString(image.id)) {
      const clash = claim(
        imageReactorHandle(idKey(image.id)),
        `the reactor of the image ${shown(image.id)}`,
      );

      if (clash) add("id-handle", "error", clash);
    }
  };

  /** Checks what an underlay holds beyond the fields every entity has. */
  const lintUnderlay = (underlay: Underlay, add: Add, sound: boolean, here: () => string): void => {
    const pathProblem = underlayPathProblem(underlay.path);

    if (pathProblem) add("underlay", "error", pathProblem);

    if (underlay.page !== undefined) {
      const pageProblem = underlayPageProblem(underlay.page);

      if (pageProblem) add("underlay", "error", pageProblem);
    }

    const sizeProblem = underlayPageSizeProblem(underlay.pageSize);

    if (sizeProblem) add("underlay", "error", sizeProblem);

    const scaleProblem =
      underlay.scale === undefined ? undefined : underlayScaleProblem(underlay.scale);

    if (scaleProblem) add("underlay", "error", scaleProblem);

    if (sizeProblem === undefined && scaleProblem === undefined && sound) {
      const placed = underlayPlacedProblem(underlay.pageSize, underlay.scale ?? 1, underlay.at);

      if (placed) add("underlay", "error", placed);
    }

    if (underlay.fade !== undefined && underlayFadeProblem(underlay.fade))
      add("underlay", "error", underlayFadeProblem(underlay.fade)!);

    if (underlay.contrast !== undefined && underlayContrastProblem(underlay.contrast))
      add("underlay", "error", underlayContrastProblem(underlay.contrast)!);

    for (const [field, value] of [
      ["invertClip", underlay.invertClip],
      ["monochrome", underlay.monochrome],
      ["on", underlay.on],
    ] as const) {
      if (value !== undefined && !isBoolean(value)) {
        add("underlay", "error", `${field} must be true or false`);
      }
    }

    if (underlay.clip === undefined && underlay.invertClip === true) {
      add("underlay", "error", UNDERLAY_INVERT_WITHOUT_CLIP);
    }

    if (sound && scaleProblem === undefined && underlay.clip !== undefined) {
      const list: unknown = underlay.clip;

      if (Array.isArray(list) && list.length > IMAGE_CLIP_MOST) {
        add(
          "underlay",
          "error",
          `clip: ${IMAGE_CLIP_MOST_PROBLEM.replace("An image's", "An underlay's")}`,
        );
      } else if (
        Array.isArray(list) &&
        list.length > 64 &&
        !spend(Math.floor(list.length / 8), here)
      ) {
        return;
      } else {
        const [u, v] = underlayVectors(underlay);
        const at: Point = [written(underlay.at[0]), written(underlay.at[1])];
        const problem = underlayClipProblem(underlay.clip, at, u, v);

        if (problem) add("underlay", "error", `clip: ${problem}`);
      }
    }
  };

  /** Checks the id of an entity or a viewport and takes its handle. True for an id that is new. */
  const lintId = (id: unknown, add: Add): boolean => {
    if (id === undefined) return false;
    const problem = idProblem(id);

    if (problem) {
      add("id", "error", problem);

      return false;
    }

    // An id of no problem is a string.
    if (!isString(id)) return false;
    const first = ids.get(idKey(id));

    if (first !== undefined) {
      add("duplicate-id", "error", duplicateIdProblem(id, first));

      return false;
    }

    ids.set(idKey(id), id);
    const what = `the id ${shown(id)}`;
    const clash = claim(validIdHandle(id), what, id);

    if (clash) add("id-handle", "error", clash);

    return true;
  };

  /**
   * Checks the entities of model space, of a block, or of the layout `sheet`, whose path in the
   * drawing is `sheet.at`.
   */
  const lintEntities = (
    entities: readonly Entity[],
    block: Block | undefined,
    sheet?: { readonly name: string; readonly at: string },
  ): void => {
    const where = block
      ? ` of block ${shown(block.name)}`
      : sheet
        ? ` of layout ${shown(sheet.name)}`
        : "";

    const at = block
      ? `${walked.get(block)!.at}.entities`
      : sheet
        ? `${sheet.at}.entities`
        : "entities";

    const inBlock = block ? { block: block.name } : sheet ? { layout: sheet.name } : {};

    // A block a leader places holds every entity ByBlock in CAD programs, which drop a percent.
    const placedByLeader = block !== undefined && isString(block.name) && leaderPlaces(block.name);

    const space = block
      ? `block ${shown(block.name)}`
      : sheet
        ? `layout ${shown(sheet.name)}`
        : "model space";

    const lintEntity = (entity: Entity, index: number): void => {
      // Once the checks have stopped, no entity is read again: `check-capped` says a problem past
      // there may be unreported, and toDXF refuses the drawing.
      if (stopped !== undefined) return;
      const here = () => `${entity.kind} #${index} of ${space}`;

      // A long list of points, bulges, widths or column heights that many entities share is read
      // again for each, and paid for.
      if (
        isRecord(entity) &&
        (entity.kind === "polyline" ||
          entity.kind === "image" ||
          entity.kind === "underlay" ||
          entity.kind === "paragraph" ||
          entity.kind === "hatch" ||
          entity.kind === "wipeout" ||
          entity.kind === "spline")
      ) {
        let cost = 0;
        const columns: unknown = entity.kind === "paragraph" ? entity.columns : undefined;
        const loops: readonly unknown[] = entity.kind === "hatch" ? filled(entity.loops) : [];

        const lists =
          entity.kind === "image" || entity.kind === "underlay"
            ? [entity.clip]
            : entity.kind === "paragraph"
              ? [isRecord(columns) ? columns.heights : undefined]
              : entity.kind === "wipeout"
                ? [entity.points]
                : entity.kind === "spline"
                  ? [entity.fitPoints, entity.controlPoints, entity.knots, entity.weights]
                  : entity.kind === "hatch"
                    ? [
                        entity.loops,
                        ...loops.flatMap((loop) =>
                          isRecord(loop) ? [loop.points, loop.bulges, ...edgeLists(loop)] : [],
                        ),
                      ]
                    : [entity.points, entity.bulges, entity.widths];

        // A spline's fit is worked out again from its lists, which takes more for each point.
        const per = entity.kind === "spline" ? 2 : 8;

        for (const list of lists) {
          if (Array.isArray(list) && list.length >= FREE && again(list))
            cost += Math.floor(list.length / per);
        }

        if (cost > 0 && !spend(cost, here)) return;
      }

      // What the extents would do again is paid for there, so a drawing that can cost them
      // anything is boxed below.
      if (isRecord(entity) && !boxable) boxable = costsBoxes(entity);

      // So are a leader that shares its shafts or its note with another and a long string.
      let shared = 0;

      if (isRecord(entity)) {
        if (entity.kind === "leader") shared = leaderAgain(entity);
        else if (entity.kind === "table") shared = tableAgain(entity);
        shared += repeatedIn(entity);
      }

      if (shared > 0 && !spend(shared, here)) return;

      if (metUnsound(WALKABLE.entity, entity) || !isSound(WALKABLE.entity, entity)) {
        const about = aboutWith({ ...inBlock, entity: index }, undefined, callOf(entities, index));

        if (malformed(WALKABLE.entity, entity, `${at}[${index}]`, "format", about)) {
          // An insert no rule can read still places the xref it names.
          const name: unknown = isRecord(entity) && entity.kind === "insert" && entity.block;
          const xref = isString(name) ? xrefs.get(layerKey(name)) : undefined;

          if (xref && isString(name) && !blocks.has(layerKey(name))) placedXrefs.add(xref);

          return;
        }
      }

      const id: unknown = entity.id;

      const add = (rule: LintRule, severity: Diagnostic["severity"], problem: string) => {
        const diagnostic: Diagnostic = {
          rule,
          severity,
          message: `${entity.kind} #${index}${where}: ${problem}`,
          ...inBlock,
          entity: index,
        };

        out.push(aboutWith(diagnostic, isString(id) ? id : undefined, callOf(entities, index)));
      };

      const named = lintId(id, add);
      const layer = undefinedLayer(entity.layer);

      if (layer) add("undefined-layer", "error", layer);
      const problems = geometryProblems(entity);

      for (const problem of problems) add("geometry", "error", problem);
      const color: unknown = entity.color;

      if (color !== undefined) {
        const problem =
          entityColorProblem(color) ??
          (r12 && color !== "ByLayer" ? R12_ONLY.entityColor : undefined) ??
          (entity.kind === "table" && color !== "ByLayer" ? TABLE_COLOR : undefined);

        if (problem) add("entity-color", "error", problem);
      }

      const transparency: unknown = entity.transparency;

      if (transparency !== undefined) {
        const problem =
          entityTransparencyProblem(transparency) ??
          (r12 && transparency !== "ByLayer" ? R12_ONLY.entityTransparency : undefined) ??
          (entity.kind === "table" && transparency !== "ByLayer"
            ? TABLE_TRANSPARENCY
            : undefined) ??
          (placedByLeader && isNumber(transparency) ? LEADER_BLOCK_TRANSPARENCY : undefined);

        if (problem) add("entity-transparency", "error", problem);
      }

      const plotStyle: unknown = "plotStyle" in entity ? entity.plotStyle : undefined;

      if (plotStyle !== undefined) {
        const problem =
          (r12 ? R12_ONLY.entityStyle : undefined) ?? plotStyleUseProblem(plotStyle, drawing);

        if (problem) add("plot-style", "error", problem);
      }

      if (
        r12 &&
        entity.kind === "polyline" &&
        (entity.bulges !== undefined ||
          entity.width !== undefined ||
          entity.widths !== undefined ||
          entity.linetypeGeneration !== undefined)
      ) {
        add("geometry", "error", R12_ONLY.polylines);
      }

      if (entity.kind === "insert") {
        if (r12) {
          add("block", "error", R12_ONLY.blocks);

          return;
        }

        const name: unknown = entity.block;
        const placed = isString(name) ? blocks.get(layerKey(name)) : undefined;
        const xref = isString(name) && !placed ? xrefs.get(layerKey(name)) : undefined;

        if (xref) placedXrefs.add(xref);

        if (!isString(name)) add("undefined-block", "error", "a block is named by a string");
        else if (!placed && !xref) {
          const twin = blocksAudited.get(layerAuditKey(name));
          const hint = twin ? `. Name it as the drawing does, ${shown(twin)}` : "";
          add("undefined-block", "error", `${undefinedBlockProblem(name)}${hint}`);
        }

        const set: unknown = entity.attributes === undefined ? NO_VALUES : entity.attributes;

        if (!isObjectOrArray(set) || Array.isArray(set)) {
          add("undefined-attribute", "error", ATTRIBUTES_TYPE);

          return;
        }

        // An object that many inserts share is read again for each, past the first `FREE`, and
        // so is a long tag or value. One that costs nothing to read again is not kept.
        let known = valuesOf.get(set);
        let cost: number;

        if (known) cost = Math.max(0, known.entries.length - FREE) + known.long;
        else {
          const entries: readonly (readonly [string, unknown])[] = Object.entries(set);
          let long = 0;
          cost = 0;

          for (const [tag, value] of entries) {
            cost += long1(tag) + long1(value);

            for (const text of [tag, value]) {
              if (isString(text) && text.length >= LONG) long += Math.floor(text.length / 32);
            }
          }

          known = { entries, long };

          if (entries.length > FREE || long > 0) valuesOf.set(set, known);
        }

        if (cost > 0 && !spend(cost, here)) return;
        const values = known.entries;
        const placing: unknown = entity.attributePlacement;
        let placements: readonly (readonly [string, unknown])[] = [];

        if (placing !== undefined) {
          if (!isObjectOrArray(placing) || Array.isArray(placing)) {
            add("undefined-attribute", "error", ATTRIBUTE_PLACEMENT_TYPE);

            return;
          }

          placements = Object.entries(placing);
          // Read again for each insert that shares it, past the first `FREE`, and a long tag.
          let paid = Math.max(0, placements.length - FREE);

          for (const [tag] of placements) paid += long1(tag);

          if (paid > 0 && !spend(paid, here)) return;
        }

        if (xref) {
          if (values.length > 0 || placements.length > 0)
            add("undefined-attribute", "error", XREF_ATTRIBUTES);

          return;
        }

        const read = placed ? placingOf(placed) : undefined;
        const tags = read?.tags ?? new Set<string>();

        for (const [tag, given] of placements) {
          if (placed && !tags.has(tag) && !unreadDefinitions.has(placed)) {
            add(
              "undefined-attribute",
              "error",
              undefinedAttributePlacementProblem(tag, placed.name),
            );
            continue;
          }

          const about = `the placement of attribute ${shown(tag)}`;

          if (!isRecord(given)) {
            add("geometry", "error", `${about}: ${ATTRIBUTE_PLACEMENT_FIELDS}`);
            continue;
          }

          const { at, layer } = given;
          let other = false;

          // At most three keys are read: one that is neither field ends the look.
          for (const key in given) if ((other = key !== "at" && key !== "layer")) break;

          if (other || (at === undefined && layer === undefined)) {
            add("geometry", "error", `${about}: ${ATTRIBUTE_PLACEMENT_FIELDS}`);
            continue;
          }

          // A point too far out is reported with the attribute the insert makes there.
          if (at !== undefined && !isFinitePair(at)) {
            add("geometry", "error", `${about}: its point must be two finite numbers, [x, y]`);
          }

          if (layer !== undefined) {
            const absent = isString(layer) ? undefinedLayer(layer) : "a layer is named by a string";

            if (absent) add("undefined-layer", "error", `${about}: ${absent}`);
          }
        }

        // What the insert makes of each attribute, once the insert itself is sound.
        if (placed && walked.get(placed)!.based && problems.length === 0) {
          let count = 0;

          for (const [definition, style, quoted] of read!.placed) {
            // A definition's value that the insert does not hold is written again for it.
            const repeated = !Object.hasOwn(set, definition.tag);

            const cost =
              (count++ >= FREE ? 1 : 0) +
              lookupCost(entity, definition) +
              (repeated && isString(definition.value)
                ? Math.floor(definition.value.length / 32)
                : 0);

            if (cost > 0 && !spend(cost, here)) break;

            const problem = placedAttributeProblem(
              definition.tag,
              placeAttribute(definition, style, entity, placed.base),
              quoted,
            );

            if (problem) add("geometry", "error", problem);
          }
        }

        for (const [tag, value] of values) {
          if (placed && !tags.has(tag) && !unreadDefinitions.has(placed)) {
            add("undefined-attribute", "error", undefinedAttributeProblem(tag, placed.name));
          }

          if (read?.paragraphs.has(tag)) {
            const font = read.paragraphs.get(tag);

            const [problem, columnBreak] = isString(value)
              ? checkParagraph(value, font)
              : [paragraphValueProblem(value, font), false];

            const about = `attribute ${shown(tag)}`;

            if (problem) add("paragraph", "error", `${about}: ${problem}`);
            else if (columnBreak)
              add("paragraph", "warning", `${about}: ${PARAGRAPH_COLUMN_BREAK}`);
            continue;
          }

          const [problem, warning] = isString(value)
            ? checkText(value)
            : ["must be a string", undefined];

          if (problem) add("text", "error", `attribute ${shown(tag)}: ${problem}`);

          if (warning) add("text", "warning", `attribute ${shown(tag)}: ${warning}`);
        }

        // A named insert has an id that is a string.
        if (named && isString(id) && tags.size > 0) {
          const insert = `the insert ${shown(id)}`;
          const taken: [string, string][] = [];
          let count = 0;

          for (const tag of tags) {
            // A sound id has at most 64 characters, so only the tag, which each insert of the
            // block repeats, is paid for by its length.
            const cost = (count++ >= FREE ? 1 : 0) + Math.floor(tag.length / 32);

            if (cost > 0 && !spend(cost, here)) break;
            taken.push([
              insertAttributeHandle(id, tag),
              `the attribute ${shown(tag)} of ${insert}`,
            ]);
          }

          taken.push([insertEndHandle(id), `the end of the attributes of ${insert}`]);

          for (const [handle, what] of taken) {
            const clash = claim(handle, what);

            if (clash) add("id-handle", "error", clash);
          }
        }

        return;
      }

      if (entity.kind === "leader") {
        if (problems.length === 0) lintLeader(entity, add, block !== undefined);

        return;
      }

      if (entity.kind === "table") {
        if (r12) {
          add("table", "error", R12_ONLY.tables);

          return;
        }

        if (problems.length === 0) lintTable(entity, add, block !== undefined, here);

        return;
      }

      if (entity.kind === "image") {
        if (r12) {
          add("image", "error", R12_ONLY.images);

          return;
        }

        lintImage(entity, add, problems.length === 0, named, here);
      }

      if (entity.kind === "underlay") {
        if (r12) {
          add("underlay", "error", R12_ONLY.underlays);

          return;
        }

        lintUnderlay(entity, add, problems.length === 0, here);
      }

      if (r12 && (entity.kind === "ellipse" || entity.kind === "spline")) {
        add("geometry", "error", R12_ONLY.curves);

        return;
      }

      if (r12 && entity.kind === "point") {
        add("geometry", "error", R12_ONLY.points);

        return;
      }

      if (entity.kind === "hatch" || entity.kind === "wipeout") {
        if (r12) {
          add(entity.kind, "error", R12_ONLY.hatches);

          return;
        }

        if (entity.kind === "hatch" && entity.pattern !== undefined) {
          lintHatchPattern(entity, add, problems.length === 0, here);
        }

        if (entity.kind === "hatch" && entity.gradient !== undefined) {
          lintHatchGradient(entity, add);
        }

        // Each side against each other one, paid for by the pairs past the first 4,096.
        if (entity.kind === "wipeout" && entity.points.length > 3 && problems.length === 0) {
          const n = entity.points.length;
          const pairs = Math.floor((n * n) / 2);

          if (pairs > 4096 && !spend(Math.floor(pairs / 64), here)) return;

          if (polygonCrosses(entity.points)) add("wipeout", "error", WIPEOUT_CROSSES);
        }
      }

      if (isDimension(entity)) {
        lintDimension(entity, add, problems.length === 0, block !== undefined, here);
        // Its own overall scale, its DIMSCALE override.
        const scale: unknown = entity.scale;

        if (scale !== undefined) {
          const problem = isNumber(scale) ? sizeProblem(scale) : "it is not a finite number";

          if (problem) add("dimension", "error", `scale: ${problem}`);
        }

        // The block of its picture takes handles from its id, or else from its place.
        if (!r12 && !block && (id === undefined || named)) {
          let place: DimensionPlace = { index };

          if (isString(id)) place = { ...place, id };

          if (sheet) place = { ...place, layout: sheet.name };

          const what = pictureOwner(place, shown);

          for (const handle of pictureHandleList(validDimensionPictureHandles(place))) {
            const clash = claim(handle, what);

            if (clash) {
              add("id-handle", "error", clash);
              break;
            }
          }
        }

        return;
      }

      if (entity.linetype !== undefined) {
        const name: unknown = entity.linetype;

        const problem = r12
          ? isString(name) && builtInLinetype(name) === "ByLayer"
            ? undefined
            : R12_ONLY.entityStyle
          : missing(name);

        if (problem) add(r12 ? "linetype" : "undefined-linetype", "error", problem);
      }

      const ownScale = "linetypeScale" in entity ? entity.linetypeScale : undefined;

      if (ownScale !== undefined) {
        const problem = !isNumber(ownScale)
          ? "An entity's linetypeScale is a finite number"
          : (linetypeScaleProblem(ownScale) ??
            (r12 && ownScale !== 1 ? R12_ONLY.entityStyle : undefined));

        if (problem) add("linetype", "error", `linetypeScale: ${problem}`);
      }

      if (entity.lineweight !== undefined) {
        const problem =
          lineweightProblem(entity.lineweight, "entity") ??
          (r12 && entity.lineweight !== "ByLayer" ? R12_ONLY.entityStyle : undefined);

        if (problem) add("lineweight", "error", problem);
      }

      if (entity.kind === "text") {
        const [problem, warning, code] = checkText(entity.value);

        if (problem) add("text", "error", problem);

        for (const [rule, found] of textProblems(entity)) add(rule, "error", found);

        if (warning) add("text", "warning", warning);

        if (code)
          add(
            "paragraph-code-in-text",
            "warning",
            "A single-line text prints paragraph codes literally. Use d.paragraph for formatted text or remove the codes",
          );
      }

      if (entity.kind === "paragraph") {
        if (r12) {
          add("paragraph", "error", R12_ONLY.paragraphs);

          return;
        }

        const font = fontOf(entity.style);

        const [problem, columnBreak] = isString(entity.value)
          ? checkParagraph(entity.value, font)
          : [paragraphValueProblem(entity.value, font), false];

        if (problem) add("paragraph", "error", problem);

        if (entity.columns !== undefined) {
          // Columns many paragraphs share are checked once.
          const given: unknown = entity.columns;
          let formProblem: string | undefined;

          if (isObjectOrArray(given)) {
            if (columnForms.has(given)) formProblem = columnForms.get(given);
            else columnForms.set(given, (formProblem = paragraphColumnsTypeProblem(given)));
          } else formProblem = paragraphColumnsTypeProblem(given);

          const columns =
            formProblem ?? paragraphColumnsSizeProblem(given, entity.width, entity.height);

          if (columns) add("paragraph", "error", columns);
        } else if (columnBreak) add("paragraph", "warning", PARAGRAPH_COLUMN_BREAK);
        const { align, valign, lineSpacing, lineSpacingStyle } = entity;

        for (const [rule, field, value] of [
          ["text-align", "align", align],
          ["text-align", "valign", valign],
          ["paragraph", "lineSpacingStyle", lineSpacingStyle],
        ] as const) {
          const choice = value === undefined ? undefined : paragraphChoiceProblem(field, value);

          if (choice) add(rule, "error", choice);
        }

        const spacing = lineSpacing === undefined ? undefined : lineSpacingProblem(lineSpacing);

        if (spacing) add("paragraph", "error", spacing);
        const mask = entity.mask === undefined ? undefined : textMaskProblem(entity.mask);

        if (mask) add("paragraph", "error", mask);
        else if (entity.mask !== undefined && entity.mask !== false && entity.columns !== undefined)
          add("paragraph", "error", PARAGRAPH_MASK_COLUMNS);
        const styled = entity.style === undefined ? {} : { style: entity.style };

        for (const [rule, found] of textProblems(styled)) add(rule, "error", found);
      }

      // A shape with a geometry error has no length worth a second message.
      const collapsed = problems.length === 0 ? zeroLength(entity) : undefined;

      if (collapsed) add("zero-length", "warning", collapsed);
    };

    // A list that many blocks share is read again for each, and paid for.
    if (again(entities) && !spend(entities.length, () => `the entities of ${space}`)) return;
    each(entities, at, "format", TYPED.entity, lintEntity, inBlock);
  };

  for (const block of blocks.values()) {
    lintAttributes(block);
    lintEntities(walked.get(block)!.entities, block);
  }

  lintEntities(listed<Entity>("entities", "format"), undefined);

  // The leading CAD app compares layout names by a table of its own, which `layoutNameKey` holds.
  const layoutNames = new Map<string, string>();
  /**
   * The box of what model space holds, worked out when a viewport first asks, or undefined when
   * the work it takes reaches its limit. The boxes of the layouts are worked out after it with the
   * same boxer, in the DXF writer's order, so the writer stops on nothing `lint` passed.
   */
  let modelBox: readonly [number, number, number, number] | null | undefined;
  let boxed = false;

  const boxOfModel = (): readonly [number, number, number, number] | null | undefined => {
    if (boxed) return modelBox;
    boxed = true;

    if (stopped !== undefined) return undefined;
    modelBox = null;
    let boxOf: Boxer;

    try {
      // What the boxes do again counts against the checks' limit.
      boxOf = boxer(
        drawing.textStyles,
        drawing.blocks,
        undefined,
        undefined,
        undefined,
        [...dimensionStyles.values()],
        [...leaderStyles.values()],
        most - work,
        // The writer's walks have the whole limit, and so have these, so the two take one path.
        most,
        [...tableStyles.values()],
      );
    } catch {
      // A drawing whose entities cannot be measured has errors of its own above, and a box that
      // is not known holds no viewport to it.
      return (modelBox = undefined);
    }

    const spaces: [unknown, string][] = [[drawing.entities, "model space"]];

    for (const layout of filled(drawing.layouts)) {
      spaces.push([layout?.entities, `layout ${shown(layout?.name)}`]);
    }

    for (const [entities, space] of spaces) {
      if (!Array.isArray(entities)) continue;
      const model = space === "model space";

      try {
        const box = boxOf(entities);

        if (model && entities.length > 0) modelBox = box ?? [0, 0, 1, 1];
      } catch {
        if (model) modelBox = undefined;
        continue;
      }

      const at = boxOf.capped;

      if (at !== undefined) {
        if (model) modelBox = undefined;
        const list: readonly unknown[] = entities;
        const index = list.indexOf(at);
        stopped ??= `${at.kind} #${index} of ${space}, in the box of what ${space} draws`;
        break;
      }
    }

    work += boxOf.spent;

    return modelBox;
  };

  // The sheets a link may go to, by the key that app compares layout names by: each layout of the
  // drawing, with its paper, and each other sheet of its set. A longer name is no layout's.
  const targets = new Map<string, PaperInfo | undefined>();
  const allLayouts: unknown = drawing.layouts;

  for (const other of Array.isArray(allLayouts) ? filled(allLayouts) : []) {
    const named: unknown = isRecord(other) ? other.name : undefined;

    if (!isString(named) || named.length > MAX_LAYOUT_NAME) continue;
    const key = layoutNameKey(named);
    const paper: unknown = isRecord(other) ? other.paper : undefined;

    // SAFETY: `paperProblem` has found the paper to be one of PAPERS or a custom size.
    const info = paperProblem(paper) === undefined ? paperInfo(paper as LayoutPaper) : undefined;

    if (!targets.has(key)) targets.set(key, info);
  }

  const setSheets: unknown = options?.sheets;

  for (const other of Array.isArray(setSheets) ? filled(setSheets) : []) {
    if (!isString(other) || other.length > MAX_LAYOUT_NAME) continue;
    const key = layoutNameKey(other);

    if (!targets.has(key)) targets.set(key, undefined);
  }

  const dependent = new Map<string, string>();
  each(listed<Layout>("layouts", "layout"), "layouts", "layout", TYPED.layout, (layout, i) => {
    const at = `layouts[${i}]`;
    // A layout with a name keeps it, whatever else is wrong with it.
    const unread = malformed(WALKABLE.layout, layout, at, "layout");

    if (!isRecord(layout)) return;
    const { name } = layout;
    const inLayout = isString(name) ? { layout: name } : {};

    const error = (rule: LintRule, message: string) =>
      out.push({
        rule,
        severity: "error",
        message: `Layout ${shown(name)}: ${message}`,
        ...inLayout,
      });

    if (r12) {
      error("layout", R12_ONLY.layouts);

      return;
    }

    const nameProblem = layoutNameProblem(name);

    if (nameProblem) {
      error("layout", nameProblem);

      return;
    }

    const first = layoutNames.get(layoutNameKey(name));

    if (first !== undefined) {
      error("duplicate-layout", layoutTwinProblem(name, first)!);

      return;
    }

    layoutNames.set(layoutNameKey(name), name);
    // A layout on no paper cannot be drawn, so the error names it as the item to leave out.
    const problem = paperProblem(layout.paper);

    if (problem) {
      const message = `Layout ${shown(name)}: ${problem}`;
      out.push({ rule: "layout", severity: "error", message, ...inLayout, item: at });
    }

    if (layout.plotStyle !== undefined) {
      const styleProblem =
        plotStyleProblem(layout.plotStyle) ??
        // A table of no problem is a string.
        plotStyleTableModeProblem(String(layout.plotStyle), namedPlotting(drawing));

      if (styleProblem) error("layout", styleProblem);
    }

    for (const handle of Object.values(validLayoutHandles(name))) {
      const clash = claim(handle, `the layout ${shown(name)}`);

      if (clash) error("id-handle", clash);
    }

    const paper = problem ? undefined : paperInfo(layout.paper);
    const isList = (value: unknown) => !unread || arrayProblem(value, "") === undefined;
    const viewports = isList(layout.viewports) ? layout.viewports : [];

    const lintViewport = (viewport: Viewport, index: number): void => {
      // A list of frozen layers that another viewport holds too is read again, and paid for by
      // its length, as each long name in it that another place holds is by its own. That comes
      // first, so that a viewport the limit stops reports nothing, and no check reads its list.
      const frozenList: unknown = isObjectOrArray(viewport) ? viewport.frozenLayers : undefined;

      if (Array.isArray(frozenList)) {
        const where = () => `the frozen layers of viewport #${index} of layout ${shown(name)}`;

        if (again(frozenList) && !spend(frozenList.length, where)) return;
        let names = 0;

        for (const frozen of filled(frozenList)) names += repeat(frozen);

        if (names > 0 && !spend(names, where)) return;
      }

      const about = aboutWith(
        { layout: name, viewport: index },
        undefined,
        callOf(viewports, index),
      );

      const path = `${at}.viewports[${index}]`;

      if (malformed(WALKABLE.viewport, viewport, path, "viewport", about)) return;
      const id: unknown = viewport.id;

      const add: Add = (rule, severity, found) => {
        const diagnostic: Diagnostic = {
          rule,
          severity,
          message: `viewport #${index} of layout ${shown(name)}: ${found}`,
          ...about,
        };

        out.push(isString(id) ? { ...diagnostic, id } : diagnostic);
      };

      lintId(id, add);
      const layer: unknown = viewport.layer;

      const absent = isString(layer) ? undefinedLayer(layer) : "a layer is named by a string";

      if (absent) add("undefined-layer", "error", absent);
      // Without its paper a viewport is judged as one on a paper in inches.
      const units = isUnits(drawing.units) ? drawing.units : "in";
      const found = viewportProblem(viewport, paper?.units ?? "in", units);

      if (found) {
        // A viewport with no view cannot be drawn, so the error names it.
        add("viewport", "error", found);
        out[out.length - 1] = { ...out.at(-1)!, item: path };

        return;
      }

      // A file holds each layer a viewport freezes by its handle, which only a layer has.
      (viewport.frozenLayers ?? []).forEach((frozen, j) => {
        const layer = frozenXrefLayer(frozen, xrefs);

        if (layer) {
          const audit = layerAuditKey(layer.name);
          const first = dependent.get(audit);
          const twin = first && layerTwinProblem(layer.name, first);

          if (twin) add("duplicate-layer", "error", `its frozenLayers[${j}]: ${twin}`);

          if (!first) dependent.set(audit, layer.name);

          return;
        }

        const absent = undefinedLayer(frozen);

        if (absent) add("undefined-layer", "error", `its frozenLayers[${j}]: ${absent}`);
      });

      if (!paper) return;
      const view = validViewportView(viewport, paper.units, units);
      const half = [view.width / 2, view.height / 2] as const;

      const offPaper = viewportOffPaperWarning(
        [
          view.paperCenter[0] - half[0],
          view.paperCenter[1] - half[1],
          view.paperCenter[0] + half[0],
          view.paperCenter[1] + half[1],
        ],
        paper,
      );

      if (offPaper) add("viewport", "warning", offPaper);
      const model = boxOfModel();
      const [minX, minY, maxX, maxY] = view.box;

      if (model === undefined) return;

      const apart =
        !model ||
        model[0] > maxX ||
        model[2] < minX ||
        model[1] > maxY ||
        model[3] < minY ||
        !viewReaches(view, model);

      if (apart) {
        const turned = {
          width: view.width / view.scale,
          height: view.viewHeight,
          center: view.center,
          twist: view.twist,
        };

        add("viewport", "warning", viewportEmptyWarning(view.box, turned));
      }
    };

    each(viewports, `${at}.viewports`, "viewport", TYPED.viewport, lintViewport, inLayout);
    lintEntities(isList(layout.entities) ? layout.entities : [], undefined, { name, at });

    const linkList: unknown = layout.links;
    // SAFETY: an array the shape of the layout passed, whose items `each` checks.
    const links = Array.isArray(linkList) && isList(linkList) ? (linkList as SheetLink[]) : [];

    // A list of links that another layout holds too is read again, and paid for by its length.
    if (again(links) && !spend(links.length, () => `the links of layout ${shown(name)}`)) return;
    /** The key of each id of an entity on the layout, read once for the links that name one. */
    let ids: Set<string> | undefined;

    const lintLink = (link: SheetLink, index: number): void => {
      // Past the limit no link is read.
      if (stopped !== undefined) return;
      const path = `${at}.links[${index}]`;

      if (malformed(WALKABLE.link, link, path, "link", inLayout)) return;

      const add = (severity: "error" | "warning", found: string) =>
        out.push({
          rule: "link",
          severity,
          message: `Link #${index} of layout ${shown(name)}: ${found}`,
          ...inLayout,
          // What cannot be written is left out by what reads the drawing.
          ...(severity === "error" && { item: path }),
        });

      const warn = (found: string) => add("warning", found);
      const { at: place, layout: target, view } = link;
      // A long name another link holds too is read and quoted again, and paid for by its length.
      const repeated = repeat(place) + repeat(target);

      if (repeated > 0 && !spend(repeated, () => path)) return;

      // A rectangle that is no four finite numbers cannot be written.
      if (!isString(place) && !isPaperRect(place)) add("error", linkRectMalformed("at"));

      if (view !== undefined && !isPaperRect(view)) add("error", linkRectMalformed("view"));

      if (isString(place)) {
        if (!ids) {
          const entities: unknown = layout.entities;
          const list = Array.isArray(entities) && isList(entities) ? filled(entities) : [];
          ids = new Set();

          if (!spend(list.length, () => `the links of layout ${shown(name)}`)) return;

          for (const entity of list) {
            const id: unknown = isRecord(entity) ? entity.id : undefined;

            if (isString(id) && id.length <= MAX_ID) ids.add(idKey(id));
          }
        }

        if (!(place.length <= MAX_ID && ids.has(idKey(place)))) {
          warn(
            `its at names ${shown(place)}, which is no entity of the layout, so the PDF has no link there`,
          );
        }
      } else if (isPaperRect(place)) {
        const problem = linkRectProblem(place, "at");

        if (problem) warn(`${problem}. The PDF has no link there`);
        else if (paper) {
          const off = linkOffPaperWarning(place, "at", paper);

          if (off) warn(off);
        }
      }

      const key = target.length <= MAX_LAYOUT_NAME ? layoutNameKey(target) : undefined;

      if (key === undefined || !targets.has(key)) {
        warn(
          `it goes to the layout ${shown(target)}, which the drawing does not have, so the PDF has no link there. For a sheet of another drawing of the set, give lint the set's sheets`,
        );
      }

      if (isPaperRect(view)) {
        const problem = linkRectProblem(view, "view");
        const onto = key === undefined ? undefined : targets.get(key);

        if (problem) warn(`${problem}. The link shows the whole sheet`);
        else if (onto) {
          const off = linkOffPaperWarning(view, "view", onto);

          if (off) warn(off);
        }
      }
    };

    each(links, `${at}.links`, "link", TYPED.link, lintLink, inLayout);
  });

  // The DXF writer works the extents out within the same limit, so a drawing whose extents can
  // cost anything is boxed here too.
  if (boxable) boxOfModel();

  // Past the limit, an insert that places an xref may not have been read.
  for (const xref of stopped === undefined ? xrefs.values() : []) {
    if (placedXrefs.has(xref)) continue;
    out.push({
      rule: "xref",
      severity: "warning",
      message: `Xref ${shown(xref.name)}: ${XREF_UNPLACED}`,
      xref: xref.name,
    });
  }

  // A block that holds an insert of itself, directly or through the blocks it inserts. The walk
  // above paid for each list and long name this reads again, and past the limit it reads none.
  const insertedBy = new Map<Block, Block[]>();

  for (const block of stopped === undefined ? blocks.values() : []) {
    const found: Block[] = [];

    for (const entity of filled(walked.get(block)!.entities)) {
      const name: unknown = entity?.kind === "insert" ? entity.block : undefined;

      const inner = isString(name) ? blocks.get(layerKey(name)) : undefined;

      if (inner) found.push(inner);
    }

    insertedBy.set(block, found);
  }

  const cyclic = inCycles([...insertedBy.keys()], (block) => insertedBy.get(block)!);
  // The way back from a block of a cycle stays among the blocks that reach each other.
  const grouped = new Map<Block, Block[]>();

  for (const [block, group] of cyclic) {
    grouped.set(
      block,
      insertedBy.get(block)!.filter((inner) => cyclic.get(inner) === group),
    );
  }

  for (const block of blocks.values()) {
    if (!cyclic.has(block)) continue;
    const where = () => `the cycle of block ${shown(block.name)}`;
    const found = pathBack(block, (from) => grouped.get(from)!, spend, where);
    const names = found?.map((b) => b.name);
    const length = names?.reduce((sum, name) => sum + name.length, 0) ?? 0;
    const path = names && spend(Math.floor(length / 32), where) ? names : [block.name];
    const message = blockCycleProblem(path);
    out.push({ rule: "block-cycle", severity: "error", message, block: block.name });
  }

  // A shape is drawn from its shape file, which a drawing does not hold: the plot finds it in the
  // files it is given, as here.
  let findGlyph: ReturnType<typeof glyphFinder> | undefined;

  try {
    findGlyph = glyphFinder(options?.shx);
  } catch (error) {
    // `glyphFinder` throws only a RangeError, but `lint` never throws whatever it is given.
    const message =
      error instanceof RangeError ? error.message : "The shape files given do not read";

    out.push({ rule: "linetype-shape", severity: "warning", message });
  }

  const gaps = {
    file: "its file is not given",
    unread: "its file does not read",
    glyph: "its file has no such shape",
  };

  for (const linetype of marked) {
    if (!used.has(layerKey(linetype.name))) continue;

    for (const m of linetype.marks ?? []) {
      if (!("glyph" in m) || !isNumber(m.glyph) || !isString(m.file)) continue;
      const found = findGlyph?.(m.file, m.glyph) ?? { missing: "file" as const };

      if ("glyph" in found) continue;
      out.push({
        rule: "linetype-shape",
        severity: "warning",
        message: `Linetype ${shown(linetype.name)} draws shape ${m.glyph} of ${shown(m.file)}, where tsdraft's plot leaves a gap because ${gaps[found.missing]}: CAD programs draw it only where they find the file`,
        ...named("linetype", linetype.name),
      });
      break;
    }
  }

  if (stopped !== undefined) {
    out.push({
      rule: "check-capped",
      severity: "warning",
      message: `lint stopped repeating its checks of each insert, each dimension, each block of a cycle and each list that many places share at ${stopped}; a problem past there may be unreported, so toDXF refuses the drawing`,
    });
  }

  const given = options?.standard;

  if (given !== undefined) lintStandard(drawing, given, options?.discipline, version, out);
  const referenced = options?.xrefs;

  if (referenced !== undefined) lintReferenced(drawing, referenced, out);

  return out;
}

/** The blocks `lintReferenced` reads of a drawing given: none. */
const NO_BLOCKS: ReadonlyMap<string, Block> = new Map();

/**
 * Why a drawing given in `xrefs` is not drawn, as `referencedTree` finds it: a warning of the
 * xref of the drawing it is under, or an error for a value that is no drawing.
 */
function lintReferenced(drawing: Drawing, xrefs: XrefDrawings, out: Diagnostic[]): void {
  if (!isObjectOrArray(xrefs) || Array.isArray(xrefs)) {
    out.push({ rule: "xref", severity: "error", message: XREFS_GIVEN });

    return;
  }

  const { problems, unreported, unreportedNonDrawings } = referencedTree(
    drawing,
    xrefs,
    () => NO_BLOCKS,
  );

  for (const { kind, chain } of problems) {
    const diagnostic: Diagnostic = {
      rule: "xref",
      severity: kind === "shape" ? "error" : "warning",
      message: xrefChainProblem(kind, chain),
    };

    out.push(chain[0] === undefined ? diagnostic : { ...diagnostic, xref: chain[0] });
  }

  if (unreportedNonDrawings > 0) {
    out.push({
      rule: "xref",
      severity: "error",
      message: `${unreportedNonDrawings} more values given in xrefs are neither a Drawing nor { drawing, xrefs }, so nothing is drawn for them`,
    });
  }

  if (unreported > unreportedNonDrawings) {
    out.push({
      rule: "xref",
      severity: "warning",
      message: `${unreported - unreportedNonDrawings} more drawings given in xrefs are not drawn, for the reasons above`,
    });
  }
}

/**
 * An error that refuses a drawing because of what `lint` found in it. `toDXF`
 * throws it when a drawing has lint errors for the version being written, `fromJSON`
 * when the JSON is not a drawing it can read, and the builder's `layer`, `linetype`,
 * `textStyle`, `block`, `attribute`, `xref` and entity methods at a call that breaks a rule, with that one problem as the
 * message. Other code can throw it to refuse a drawing for its own purpose. Its
 * message lists the first 10 problems and names no file format.
 */
export class DrawingError extends Error {
  /** Every problem the drawing was refused for, including those the message leaves out. */
  readonly diagnostics: readonly Diagnostic[];

  /**
   * @param diagnostics - The problems to refuse the drawing for, as `lint` returns them.
   * @param message - Defaults to a list of the first 10 problems.
   */
  constructor(diagnostics: readonly Diagnostic[], message?: string) {
    const count = diagnostics.length === 1 ? "1 problem" : `${diagnostics.length} problems`;
    const shown = diagnostics.slice(0, 10).map((d) => `- ${d.message}`);
    const more = diagnostics.length > 10 ? [`- and ${diagnostics.length - 10} more`] : [];
    super(message ?? [`The drawing has ${count}:`, ...shown, ...more].join("\n"));
    this.name = "DrawingError";
    this.diagnostics = diagnostics;
  }
}

/**
 * The shortest way from a block through the blocks it inserts back to itself, the block first
 * and last, or undefined when it holds no insert of itself.
 */
function pathBack<T>(
  start: T,
  next: (from: T) => readonly T[],
  spend: (cost: number, where: () => string) => boolean,
  where: () => string,
): T[] | undefined {
  const cameFrom = new Map<T, T>();
  const queue = [start];

  for (let i = 0; i < queue.length; i++) {
    const from = queue[i]!;
    const ahead = next(from);

    if (!spend(1 + ahead.length, where)) return undefined;

    for (const to of ahead) {
      if (to === start) {
        const back = [start];

        for (let at = from; at !== start; at = cameFrom.get(at)!) back.push(at);
        back.push(start);

        return back.reverse();
      }

      if (!cameFrom.has(to)) {
        cameFrom.set(to, from);
        queue.push(to);
      }
    }
  }

  return undefined;
}

/**
 * The blocks that are in a cycle of inserts, each with the number of its group: those that
 * reach each other. A block that inserts itself is a group of its own. The walk keeps its own
 * stack, so a chain of any length is followed, and it reads each insert once.
 */
function inCycles<T>(nodes: readonly T[], next: (from: T) => readonly T[]): Map<T, number> {
  const order = new Map<T, number>();
  const low = new Map<T, number>();
  const held: T[] = [];
  const holding = new Set<T>();
  const out = new Map<T, number>();
  let groups = 0;

  for (const root of nodes) {
    if (order.has(root)) continue;
    const stack: [T, number][] = [[root, 0]];
    order.set(root, order.size);
    low.set(root, order.get(root)!);
    held.push(root);
    holding.add(root);

    while (stack.length > 0) {
      const top = stack.at(-1)!;
      const [node, at] = top;
      const after = next(node);

      if (at < after.length) {
        top[1]++;
        const to = after[at]!;

        if (!order.has(to)) {
          order.set(to, order.size);
          low.set(to, order.get(to)!);
          held.push(to);
          holding.add(to);
          stack.push([to, 0]);
        } else if (holding.has(to)) low.set(node, Math.min(low.get(node)!, order.get(to)!));
        continue;
      }

      stack.pop();
      const parent = stack.at(-1);

      if (parent) low.set(parent[0], Math.min(low.get(parent[0])!, low.get(node)!));

      if (low.get(node) !== order.get(node)) continue;
      const group: T[] = [];
      let member: T;

      do {
        member = held.pop()!;
        holding.delete(member);
        group.push(member);
      } while (member !== node);

      if (group.length > 1 || after.includes(node)) {
        for (const m of group) out.set(m, groups);
        groups++;
      }
    }
  }

  return out;
}

/** The text an attribute definition's geometry is checked as, from the fields that place it. */
function asText(definition: AttributeDefinition): Text {
  return {
    kind: "text",
    layer: definition.layer,
    at: definition.at,
    height: definition.height,
    value: definition.value,
    rotation: definition.rotation,
  };
}

/**
 * True for an entity whose box can cost anything: an insert, a dimension, a leader, a spline, a
 * text too long for a table of strings to keep, and a polyline that may have an arc or a width,
 * whose box pays for a long list read again.
 */
function costsBoxes(e: EntityFields): boolean {
  const kind = e.kind;

  if (kind === "text") return isString(e.value) && e.value.length > KEYED;

  // A paragraph's layout reads its value again for each place, as a long text's measure does.
  if (kind === "paragraph") return isString(e.value) && e.value.length >= LONG;

  if (kind === "polyline") {
    return Array.isArray(e.bulges) || Array.isArray(e.widths) || isNumber(e.width);
  }

  return (
    kind === "insert" ||
    kind === "spline" ||
    kind === "leader" ||
    kind === "table" ||
    kind === "linear-dimension" ||
    kind === "aligned-dimension" ||
    kind === "radius-dimension" ||
    kind === "diameter-dimension" ||
    kind === "jogged-radius-dimension" ||
    kind === "angular-dimension" ||
    kind === "arc-length-dimension" ||
    kind === "ordinate-dimension"
  );
}

/**
 * The lists a hatch loop's edges hold that `lint` reads again for each hatch that shares them: the
 * list of edges, and each spline's knots, control points and weights. The edges are read to their
 * first empty slot, which the check of their shape refuses.
 */
function edgeLists(loop: { readonly edges?: unknown }): unknown[] {
  const edges = loop.edges;

  if (!Array.isArray(edges)) return [];
  const out: unknown[] = [edges];

  for (const edge of filled(edges)) {
    if (isRecord(edge) && edge.kind === "spline")
      out.push(edge.knots, edge.controlPoints, edge.weights);
  }

  return out;
}

function geometryProblems(e: Entity): string[] {
  const out: string[] = [];

  const finite = (label: string, ...values: number[]) => {
    if (!values.every(Number.isFinite)) {
      out.push(`${label} must be finite numbers`);

      return;
    }

    const problem = values.map(magnitudeProblem).find((p) => p !== undefined);

    if (problem) out.push(`${label}: ${problem}`);
  };

  const size = (label: string, value: number) => {
    const problem = Number.isFinite(value) ? sizeProblem(value) : "This value must be finite";

    if (problem) out.push(`${label}: ${problem}`);
  };

  switch (e.kind) {
    case "line":
      finite("its points", ...e.from, ...e.to);
      break;
    case "polyline":
      if (e.points.length < 2) out.push("a polyline needs at least 2 points");

      // A loop, because a polyline can have more points than a call can take arguments.
      if (!e.points.every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]))) {
        out.push("its points must be finite numbers");
      } else {
        for (const [x, y] of e.points) {
          const problem = magnitudeProblem(x) ?? magnitudeProblem(y);

          if (!problem) continue;
          out.push(`its points: ${problem}`);
          break;
        }
      }

      if (e.points.length >= 2) {
        const sides = e.closed ? e.points.length : e.points.length - 1;
        out.push(...polylineSidesProblems(sides, e.bulges, e.width, e.widths));
      }

      break;
    case "circle":
      finite("its center", ...e.center);
      size("radius", e.radius);
      break;
    case "point":
      finite("its point", ...e.at);

      if (e.elevation !== undefined) {
        const problem = Number.isFinite(e.elevation)
          ? magnitudeProblem(e.elevation)
          : "This value must be finite";

        if (problem) out.push(`its elevation: ${problem}`);
      }

      if (
        e.rotation !== undefined &&
        !(Number.isFinite(e.rotation) && e.rotation >= 0 && e.rotation < 360)
      )
        out.push("its rotation must be from 0 up to 360");
      break;
    case "arc":
      finite("its center", ...e.center);
      size("radius", e.radius);

      if (![e.startAngle, e.endAngle].every((a) => Number.isFinite(a) && a >= 0 && a < 360)) {
        out.push("its angles must be from 0 up to 360");
      } else if (e.startAngle === e.endAngle) {
        out.push("its start and end angles must differ");
      } else {
        const problem = arcProblem(e.startAngle, e.endAngle);

        if (problem) out.push(problem);
      }

      break;
    case "text":
      finite("its position and rotation", ...e.at, e.rotation);
      size("height", e.height);
      break;
    case "paragraph":
      finite("its position and rotation", ...e.at, e.rotation);
      size("height", e.height);

      if (e.width !== undefined) size("width", e.width);
      break;
    case "insert": {
      finite("its position and rotation", ...e.at, e.rotation ?? 0);
      const scale: unknown = e.scale;

      if (scale === undefined) break;

      if (!Array.isArray(scale) || scale.length !== 2) {
        out.push("its scale must be [x, y]");
        break;
      }

      const problem = scaleProblem(scale[0]) ?? scaleProblem(scale[1]);

      if (problem) out.push(`its scale: ${problem}`);
      break;
    }

    case "linear-dimension":
      finite("its points and its angle", ...e.from, ...e.to, ...e.line, e.angle ?? 0);

      if (e.textAt !== undefined) finite("its text position", ...e.textAt);
      break;
    case "aligned-dimension":
      finite("its points and its offset", ...e.from, ...e.to, e.offset);

      if (e.textAt !== undefined) finite("its text position", ...e.textAt);
      break;
    case "radius-dimension":
    case "diameter-dimension":
      finite("its points and its text's distance", ...e.center, ...e.point, e.textFromCenter ?? 0);
      break;
    case "jogged-radius-dimension":
      finite("its points", ...e.center, ...e.point, ...e.start, ...e.jog);
      break;
    case "angular-dimension":
      finite("its points", ...e.vertex, ...e.from, ...e.to, ...e.at);
      break;
    case "ordinate-dimension":
      finite("its points", ...e.origin, ...e.feature, ...e.leaderEnd);

      if (e.textAt !== undefined) finite("its text position", ...e.textAt);
      break;
    case "arc-length-dimension":
      finite(
        "its points, radius and angles",
        ...e.center,
        e.radius,
        e.startAngle,
        e.endAngle,
        ...e.at,
      );
      break;
    case "leader":
      finite("its point", ...e.at);
      break;
    case "image":
      finite("its position and rotation", ...e.at, e.rotation ?? 0);
      size("width", e.width);
      size("height", e.height);
      break;
    case "underlay":
      finite("its position and rotation", ...e.at, e.rotation ?? 0);
      break;
    case "hatch": {
      if (e.loops.length === 0) out.push(HATCH_NO_LOOPS);
      // One message of each kind for the hatch, with the first loop it is about.
      const found = new Set<string>();
      e.loops.forEach((loop, k) => {
        const say = (problem: string) => {
          if (found.has(problem)) return;
          found.add(problem);
          out.push(`loop ${k}: ${problem}`);
        };

        if (isEdgeLoop(loop)) {
          for (const problem of edgeLoopProblems(loop)) say(problem);

          return;
        }

        const n = loop.points.length;

        if (!loop.points.every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]))) {
          say("its points must be finite numbers");

          return;
        }

        for (const [x, y] of loop.points) {
          const problem = magnitudeProblem(x) ?? magnitudeProblem(y);

          if (problem) {
            say(`its points: ${problem}`);
            break;
          }
        }

        if (n >= 2)
          for (const problem of polylineSidesProblems(n, loop.bulges, undefined, undefined))
            say(problem);

        if (n < 2 || (n === 2 && !loopBulged(loop))) say(HATCH_LOOP_POINTS);
      });

      // A style that leaves islands out tests where each loop lies against the others' chords.
      if ((e.style === "outer" || e.style === "ignore") && found.size === 0) {
        if (hatchStyleWork(e.loops) > HATCH_STYLE_MOST) out.push(HATCH_STYLE_WORK);
      }

      break;
    }

    case "ellipse":
      finite("its center and major axis", ...e.center, ...e.majorAxis);

      if (out.length > 0) break;
      out.push(...ellipseProblems(e.majorAxis, e.ratio, e.startParameter, e.endParameter));
      break;
    case "spline":
      out.push(...(isFitSpline(e) ? fitSplineProblems(e) : controlSplineProblems(e)));
      break;
    case "wipeout":
      if (e.points.length < 3) out.push(WIPEOUT_POINTS);

      if (!e.points.every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]))) {
        out.push("its points must be finite numbers");
        break;
      }

      for (const [x, y] of e.points) {
        const problem = magnitudeProblem(x) ?? magnitudeProblem(y);

        if (!problem) continue;
        out.push(`its points: ${problem}`);

        return out;
      }

      if (e.points.length >= 3 && onOneLine(e.points)) out.push(WIPEOUT_FLAT);
      break;
  }

  return out;
}

/** Says how a valid entity ends up with no length in the file, or returns undefined when it has one. */
function zeroLength(e: Entity): string | undefined {
  const rounded = "once it is rounded to the 6 decimals tsdraft writes";

  switch (e.kind) {
    case "line":
      if (same(e.from, e.to)) return "the line has no length";

      return sameWritten(e.from, e.to) ? `the line has no length ${rounded}` : undefined;
    case "polyline": {
      const [first] = e.points;

      if (!first) return undefined;

      if (e.points.every((p) => same(p, first))) return "the polyline has no length";

      return e.points.every((p) => sameWritten(p, first))
        ? `the polyline has no length ${rounded}`
        : undefined;
    }

    case "arc":
      return arcIsWrittenAsPoint(e.startAngle, e.endAngle)
        ? `the arc has no length ${rounded}`
        : undefined;
    case "circle":
    case "point":
    case "text":
    case "paragraph":
    case "insert":
    case "linear-dimension":
    case "aligned-dimension":
    case "leader":
    case "image":
    case "underlay":
      return undefined;
  }
}

function same(a: Point, b: Point): boolean {
  return a[0] === b[0] && a[1] === b[1];
}

function sameWritten(a: Point, b: Point): boolean {
  return written(a[0]) === written(b[0]) && written(a[1]) === written(b[1]);
}

/**
 * Reports what is wrong with a drawing's settings: a key that is no setting, a value of the wrong
 * type or range, and a style it names that the drawing does not have, whose name each check is
 * given. A long name is looked up only when no longer than a name of the file can be.
 */
function lintSettings(
  drawing: { readonly settings?: unknown },
  r12: boolean,
  out: Diagnostic[],
  has: {
    readonly textStyle: (name: string) => boolean;
    readonly dimensionStyle: (name: string) => boolean;
  },
): void {
  const settings = drawing.settings;

  if (settings === undefined) return;

  if (r12) {
    out.push({
      rule: "format",
      severity: "error",
      message: `settings: ${R12_ONLY.settings}`,
      item: "settings",
    });

    return;
  }

  const problems = settingsProblems(drawing);

  for (const message of problems)
    out.push({ rule: "format", severity: "error", message, item: "settings" });

  if (problems.length > 0 || !isPlainRecord(settings)) return;
  const { textStyle, dimensionStyle } = settings;

  if (isString(textStyle) && (textStyle.length > KEYED || !has.textStyle(textStyle))) {
    out.push({
      rule: "undefined-text-style",
      severity: "error",
      message: `settings.textStyle: Text style ${shown(textStyle)} is not defined. The header holds the current text style by its name, which would lead to no style`,
      textStyle,
    });
  }

  if (
    isString(dimensionStyle) &&
    (dimensionStyle.length > KEYED || !has.dimensionStyle(dimensionStyle))
  ) {
    out.push({
      rule: "undefined-dimension-style",
      severity: "error",
      message: `settings.dimensionStyle: Dimension style ${shown(dimensionStyle)} is not defined. The header holds the current dimension style by its name, which would lead to no style`,
      dimensionStyle,
    });
  }
}
