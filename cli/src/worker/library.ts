// The parts of the drawing's copy of tsdraft the worker can use. Older copies may lack
// features the command's own library provides.
import type {
  Block,
  CallSite,
  Diagnostic,
  DimensionPicture,
  DimensionWarning,
  DimensionStyle,
  Drawing,
  DrawingRead,
  Edit,
  Entity,
  Intent,
  IntentWarning,
  Layout,
  PaperInfo,
  PaperScale,
  PaperUnit,
  TextWarning,
  Units,
  Viewport,
  ViewportView,
  Xref,
} from "tsdraft";

/** What the `xrefs` export gives for one xref: a drawing, or `{ drawing, xrefs }`. */
export type GivenXref = Drawing | GivenDrawing;

interface GivenDrawing extends PictureFiles {
  readonly drawing: Drawing;
  /** What is given for the xrefs of `drawing`. */
  readonly xrefs?: GivenXrefs;
}

/** What the `xrefs` export gives: a drawing, or `{ drawing, xrefs }`, by an xref's name. */
export type GivenXrefs = Readonly<Record<string, GivenXref>>;

/** The files of a drawing's images and of its underlays' pages, for the pictures. */
export interface PictureFiles {
  images?: Readonly<Record<string, Uint8Array>>;
  underlays?: Readonly<Record<string, Readonly<Record<string, Uint8Array>>>>;
}

/**
 * The shape files a drawing's linetypes name, for `lint` and the pictures: as `shx`, or as
 * `shapes` to a copy of tsdraft from before the SHX names.
 */
export interface ShxFiles extends OlderShxFiles {
  shx?: Readonly<Record<string, Uint8Array>>;
}

/** The names a copy of tsdraft from before the SHX names gives what `ShxNames` names. */
export const OLDER_SHX = { key: "shapeFileKey", glyph: "shape", option: "shapes" } as const;

/** The option of shape files of a copy of tsdraft from before the SHX names. */
type OlderShxFiles = { [K in typeof OLDER_SHX.option]?: Readonly<Record<string, Uint8Array>> };

/** The key of a shape file in a copy of tsdraft from before the SHX names. */
type OlderShxKey = { readonly [K in typeof OLDER_SHX.key]?: (file: string) => string };

export interface TextOptions {
  checkLeaderTips?: boolean;
  checkTextSize?: boolean;
  drawNoPlot?: boolean;
  xrefs?: GivenXrefs;
  scale?: PaperScale;
  over?: { read: DrawingRead; skipLayers?: readonly string[] };
  leaderLayers?: readonly string[];
}

export interface LintOptions extends ShxFiles {
  standard?: unknown;
  xrefs?: GivenXrefs;
  underlays?: Readonly<Record<string, Readonly<Record<string, Uint8Array>>>>;
}

export interface PictureOptions extends PictureFiles, ShxFiles {
  margin?: number;
  drawNoPlot?: boolean;
  xrefs?: GivenXrefs;
  layout?: string;
  view?: readonly [number, number, number, number];
}

export interface Library extends OlderShxKey {
  /** The call that made a statement of an edit. A copy of tsdraft from before edits has none. */
  readonly statementCall?: (edit: Edit, index: number) => CallSite | undefined;
  /** The call that drew an item of a list. A copy of tsdraft from before it has none. */
  readonly callOf?: (list: readonly object[], index: number) => CallSite | undefined;
  readonly lint: (drawing: Drawing, options?: LintOptions) => Diagnostic[];
  /** A copy of tsdraft from before standards has none, and its `lint` takes no standard. */
  readonly defineStandard?: unknown;
  readonly fromPaper?: (length: number, unit: PaperUnit, scale: PaperScale) => number;
  readonly toSVG: (drawing: Drawing, options?: PictureOptions) => string;
  /** The drawing as canonical JSON, and the drawing read from it. A copy from before them has neither. */
  readonly toJSON?: (drawing: Drawing) => string;
  readonly fromJSON?: (json: string) => Drawing;
  readonly toDXF?: (drawing: Drawing) => string;
  /**
   * The key a shape file is found by. A copy of tsdraft from before the SHX names has
   * `OLDER_SHX.key` in its place, and one from before shapes has neither.
   */
  readonly shxFileKey?: (file: string) => string;
  /** Where an underlay's page goes. A copy of tsdraft from before underlays has none. */
  readonly underlayCorners?: unknown;
  /** A PDF page's size in inches. A copy of tsdraft from before it has none. */
  readonly pdfPageSize?: (
    bytes: Uint8Array,
    page: string | number,
  ) => readonly [number, number] | undefined;
  /** A raster file's pixels. A copy of tsdraft from before images has none. */
  readonly rasterSize?: (bytes: Uint8Array) => [number, number] | undefined;
  /** What is wrong with the text as it plots. A copy of tsdraft from before it has none. */
  readonly inspectText?: (drawing: Drawing, options?: TextOptions) => TextWarning[];
  /** What the dimensions measure. A copy of tsdraft from before it has none. */
  readonly inspectDimensions?: (
    drawing: Drawing,
    options?: { drawNoPlot?: boolean; xrefs?: GivenXrefs },
  ) => DimensionWarning[];
  /** Where the drawing does not hold to its intent. A copy of tsdraft from before it has none. */
  readonly checkIntent?: (drawing: Drawing, intent: Intent) => IntentWarning[];
  /** What a viewport shows, and the papers. A copy of tsdraft from before layouts has neither. */
  readonly viewportView?: (viewport: Viewport, paperUnits: PaperUnit, units: Units) => ViewportView;
  readonly PAPERS?: Readonly<Record<string, PaperInfo>>;
  /** A layout's paper, a custom size among them. A copy of tsdraft from before custom sizes has none. */
  readonly paperInfo?: typeof import("tsdraft").paperInfo;
  /** The fonts a text style may have. A copy of tsdraft from before text styles has none. */
  readonly FONTS?: Readonly<Record<string, { readonly family: string }>>;
  readonly textFontOf?: typeof import("tsdraft").textFontOf;
  /** The layout of a name, as `toSVG` finds it. A copy of tsdraft from before it has none. */
  readonly findLayout?: (drawing: Drawing, name: string) => Layout | undefined;
  /** The block an insert of a name places. A copy of tsdraft from before blocks has none. */
  readonly findBlock?: (drawing: Drawing, name: string) => Block | undefined;
  /** The xref an insert of a name places. A copy of tsdraft from before xrefs has none. */
  readonly findXref?: (drawing: Drawing, name: string) => Xref | undefined;
  /**
   * What the pictures draw of the drawings given for the xrefs. A copy of tsdraft from before
   * attachments has none, and draws no reference of a referenced drawing.
   */
  readonly drawnXrefs?: (drawing: Drawing, xrefs: GivenXrefs) => GivenXrefs;
  /** A dimension's style and what it draws. A copy of tsdraft from before dimensions has neither. */
  readonly findDimensionStyle?: (drawing: Drawing, name: string) => DimensionStyle | undefined;
  /** An older copy throws for a kind of dimension it does not know, which the caller catches. */
  readonly dimensionPicture?: (dimension: Dimension, style: DimensionStyle) => DimensionPicture;
}

export type CoreLibrary = typeof import("tsdraft") & Library;

export type Dimension = Extract<Entity, { readonly kind: `${string}-dimension` }>;
