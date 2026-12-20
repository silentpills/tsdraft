export {
  attributeParagraph,
  attributeTextStart,
  attributeDefinitionHandle,
  attributeHandle,
  attributesEndHandle,
  blockHandle,
  drawnXrefs,
  findBlock,
  findXref,
  placeAttribute,
  type PlacedAttribute,
  type PlacedAttributeParagraph,
  type XrefDrawing,
  type XrefDrawings,
} from "./blocks.ts";

export { layerKey } from "./layers.ts";

export {
  ARROWHEADS,
  DEFAULT_LEADER_ARROWHEAD,
  DIMENSION_ANGLE_UNITS,
  DIMENSION_ARC_SYMBOLS,
  DIMENSION_FRACTIONS,
  DIMENSION_RADIAL_TEXTS,
  DIMENSION_TEXT_FITS,
  DIMENSION_TEXT_MOVES,
  DIMENSION_TEXT_PLACEMENTS,
  LEADER_ARROWHEADS,
  leaderArrowheadInfo,
  type Arrowhead,
  type ArrowheadInfo,
  type LeaderArrowhead,
  type LeaderArrowheadInfo,
  type LeaderArrowheadStroke,
} from "./arrowheads.ts";

export { callOf, type CallSite } from "./callsite.ts";

export {
  angleNumber,
  arcLengthArc,
  arrowheadHandles,
  dimensionArcPoints,
  dimensionAngle,
  dimensionFileText,
  dimensionMeasure,
  dimensionTextMove,
  dimensionPicture,
  dimensionPictureHandles,
  dimensionStyleHandle,
  dimensionTexts,
  findDimensionStyle,
  mtextOfLabel,
  pictureTexts,
  type ArrowheadEntity,
  type DimensionArc,
  type DimensionFont,
  type DimensionLabel,
  type DimensionPicture,
  type DimensionPictureHandles,
  type DimensionPlace,
} from "./dimensions.ts";

export {
  createDrawing,
  DrawingBuilder,
  sweep,
  type AlignedDimension,
  type AlignedDimensionOptions,
  type Arc,
  type AttributeDefinition,
  type ParagraphAttributeDefinition,
  type TextAttributeDefinition,
  type AttributeOptions,
  type Block,
  type BlockOptions,
  type Circle,
  type CloudOptions,
  type ControlSplineOptions,
  type EllipseOptions,
  type PointOptions,
  type PointEntity,
  type PointStyle,
  type PlotStyles,
  type StyleColor,
  type StyleWeight,
  type NamedScale,
  type ModelPageSetup,
  type ModelLimits,
  type PointFigure,
  type SplineOptions,
  type ControlSpline,
  type Ellipse,
  type FitSpline,
  isFitSpline,
  type Spline,
  type DimensionStyle,
  type DiameterDimension,
  type DiameterDimensionOptions,
  type DimensionStyleDefinition,
  type DonutOptions,
  type Drawing,
  type DrawingOptions,
  type DxfVersion,
  type Entity,
  type EntityOptions,
  type GradientName,
  type Hatch,
  type HatchEdge,
  type HatchEdgeLoop,
  type HatchStyle,
  type HatchGradient,
  type HatchLoop,
  type HatchOptions,
  type HatchPolylineLoop,
  type HatchPattern,
  type HatchPatternOf,
  type HatchPatternChoice,
  type Image,
  type ImageOptions,
  type Underlay,
  type UnderlayOptions,
  type Insert,
  type AttributePlacement,
  type AttributePlacementInput,
  type JoggedRadiusDimension,
  type JoggedRadiusDimensionOptions,
  type AngularDimension,
  type AngularDimensionOptions,
  type ArcLengthDimension,
  type ArcLengthDimensionOptions,
  type OrdinateDimension,
  type OrdinateDimensionOptions,
  type InsertOptions,
  type Layer,
  type LayerOptions,
  type Layout,
  type LayoutOptions,
  type Leader,
  type LeaderAttachment,
  type LeaderDirection,
  type LeaderVerticalAttachment,
  type LeaderOptions,
  type LeaderSide,
  type LeaderStyle,
  type Table,
  type TableCell,
  type TableCellContent,
  type TableCellStyle,
  type TableOptions,
  type TableStyle,
  type LeaderStyleDefinition,
  type LeaderTargets,
  type Line,
  type LinearDimension,
  type LinearDimensionOptions,
  type LineSpacingStyle,
  type Linetype,
  type LinetypeChoice,
  type LinetypeDefinition,
  type LinetypeGlyph,
  type LinetypeMark,
  type LinetypeText,
  type MarkOrient,
  type Lineweight,
  type Paragraph,
  type ParagraphAlign,
  type PatternLine,
  type ParagraphOptions,
  type ParagraphVerticalAlign,
  type Point,
  type Rgb,
  type Polyline,
  type EntityColor,
  type EntityTransparency,
  type PolylineOptions,
  type RadiusDimension,
  type RadiusDimensionOptions,
  type RectOptions,
  type Sheet,
  type SheetLink,
  type LinkOptions,
  type StandardAlignedDimensionOptions,
  type StandardLeaderOptions,
  type StandardLinearDimensionOptions,
  type StandardOrdinateDimensionOptions,
  type StandardRadiusDimensionOptions,
  type StandardViewportOptions,
  type Text,
  type TextAlign,
  type TextMask,
  type TextOptions,
  type TextStyle,
  type TextStyleChoice,
  type TextStyleDefinition,
  type TextVerticalAlign,
  type TitleBlockFields,
  type Units,
  type View,
  type Viewport,
  type ViewportOptions,
  type Wipeout,
  type Xref,
  type Zone,
} from "./drawing.ts";

export { heldColor, matchedIndex, storedColor } from "./colors.ts";

export { readAlpha, storedTransparency } from "./transparency.ts";

export { toDXF, type DxfOptions } from "./dxf.ts";

export {
  SETTINGS_ANGLE_UNITS,
  SETTINGS_KEYS,
  SETTINGS_LENGTH_UNITS,
  type DrawingSettings,
  type SettingsPrecision,
} from "./settings.ts";

export { hatchPatternOf, parsePatterns, PATTERN_FILE_LENGTH } from "./patterns.ts";

export { fifteenDigits } from "./format.ts";

export { pdfPageSize } from "./pdf-pages.ts";

export { rasterSize } from "./raster.ts";

export {
  drawingImages,
  fromImagePixels,
  IMAGE_DICTIONARY,
  IMAGE_VARIABLES,
  imageClip,
  imageCorners,
  imageDefinitionHandle,
  imageDefinitions,
  imageDictionaryHandle,
  imageFrame,
  imagePathKey,
  imageReactorHandle,
  imageVectors,
  RASTER_UNITS,
  rasterVariablesHandle,
  toImagePixels,
  wholeImageClip,
  writtenImagePath,
  type ImageClip,
  type ImageDefinition,
} from "./images.ts";

export {
  drawingUnderlays,
  fromPage,
  MISSING_HEIGHT,
  missingLines,
  pageOf,
  toPage,
  UNDERLAY_DICTIONARY,
  underlayClip,
  underlayColor,
  underlayCorners,
  underlayDefinitionHandle,
  underlayDefinitions,
  underlayDictionaryHandle,
  underlayFlags,
  underlayFrame,
  underlayFrameValue,
  underlayFrameVariableHandle,
  underlayPathKey,
  underlayVectors,
  type UnderlayDefinition,
} from "./underlays.ts";

export {
  dimensionMask,
  GRADIENT_NAMES,
  gradientPicture,
  gradientWritten,
  hatchLines,
  loopBulged,
  maskOf,
  patternFinder,
  rgbNumber,
  tintColor,
  variableDictionaryHandle,
  WIPEOUT_APPLICATION,
  wipeoutClip,
  wipeoutCount,
  wipeoutFrameVariableHandle,
  wipeoutPicture,
  wipeoutVariablesHandle,
  type GradientPicture,
  type GradientStop,
  type GradientWritten,
} from "./fills.ts";

export { bulgeThrough, polylineBox, type PolylineBox } from "./polylines.ts";

export { pointStyleOf } from "./points.ts";

export {
  clamped,
  ellipseBox,
  ellipsePoint,
  fitSpline,
  splineBox,
  splinePoint,
  type BSpline,
  type CurveBox,
  type FittedSpline,
  type KnotSpacing,
} from "./curves.ts";

export { FONT_METRICS, FONT_METRICS_RANGES, type FontMetrics } from "./font-metrics.ts";

export { capHeightOf, FONTS, type Font, type FontInfo } from "./fonts.ts";

export {
  fontFaceKey,
  readFontFace,
  readTextFont,
  textFontOf,
  withTextFonts,
  type TextFont,
} from "./text-font.ts";

export { idHandle } from "./handles.ts";

export {
  inspectText,
  type InspectOptions,
  type TextOccurrence,
  type TextRule,
  type TextWarning,
} from "./inspect.ts";

export {
  inspectDimensions,
  inspectReadDimensions,
  type DimensionRule,
  type DimensionWarning,
  type ReadDimensionsOptions,
  type ReadDimensionWarning,
} from "./inspect-dimensions.ts";

export {
  inspectReadText,
  type ReadTextOptions,
  type ReadTextWarning,
} from "./inspect-read-text.ts";

export {
  drawCallouts,
  MOST_CALLOUTS,
  placeCallouts,
  type Callout,
  type CalloutPlaced,
  type CalloutPlacement,
  type CalloutUnplaced,
  type CalloutUnplacedCode,
  type DrawCalloutsOptions,
  type Label,
  type LabelPlaced,
  type Placeable,
  type PlaceCalloutsOptions,
  type PlacedNote,
} from "./place-callouts.ts";

export {
  checkIntent,
  type Intent,
  type IntentOccurrence,
  type IntentRule,
  type IntentWarning,
  type Setback,
} from "./intent.ts";

export { fromJSON, toJSON } from "./json.ts";

export {
  drawingLayers,
  findLayout,
  layoutHandles,
  viewportView,
  type LayoutHandles,
  type ViewportView,
} from "./layouts.ts";

export {
  attachmentCode,
  findLeaderStyle,
  heldByBlock,
  leaderArrowheadHandles,
  leaderAttachment,
  leaderCount,
  leaderOwnFlags,
  leaderPicture,
  leaderSide,
  leaderSizes,
  leaderStyleDictionaryHandle,
  leaderStyleHandle,
  leaderVerticalAttachment,
  noteAttachmentPoint,
  STANDARD_LEADER_STYLE_SIZES,
  verticalAttachmentCode,
  type LeaderArrowheadDrawn,
  type LeaderLine,
  type LeaderPicture,
  type LeaderSizes,
} from "./leaders.ts";

export { leaderPlacesBlock } from "./leader-walks.ts";

export { DrawingError, lint, type Diagnostic, type LintOptions, type LintRule } from "./lint.ts";

export {
  CENTER,
  DASHDOT,
  DASHED,
  DOT,
  HIDDEN,
  LINETYPE_FILE_LENGTH,
  LINEWEIGHTS,
  parseLinetypes,
  PHANTOM,
} from "./linetypes.ts";

export {
  lineSpacing,
  measureText,
  textStartOffset,
  type TextMeasure,
  type TextToMeasure,
} from "./measure.ts";

export {
  bold,
  list,
  paragraphFormat,
  parseParagraph,
  plain,
  PARAGRAPH_NESTING,
  stack,
  subscript,
  superscript,
  underline,
  type BoldFont,
  type ListItem,
  type ListMarks,
  type ParagraphJustification,
  type ParagraphPiece,
  type ParagraphProperties,
  type ParsedParagraph,
  type RunFormat,
} from "./paragraph-codes.ts";

export {
  attachmentPlace,
  layoutDimensionText,
  layoutCellText,
  layoutParagraph,
  measureDimensionText,
  lineSpacingStyleCode,
  measureParagraph,
  paragraphAttachment,
  paragraphColumnsHeld,
  paragraphDirection,
  paragraphGutter,
  paragraphInStyle,
  placer,
  type ParagraphColumns,
  type ParagraphColumnsHeld,
  type ParagraphLayout,
  type ParagraphLine,
  type ParagraphMeasure,
  type ParagraphRun,
  type ParagraphStroke,
  type ParagraphToMeasure,
} from "./paragraphs.ts";

export { fromPaper, PLOT_RATIOS, type PaperScale, type PaperUnit } from "./paper.ts";

export { boldFontKey, pdfFace, svgToPDF, toPDF, type PdfOptions, type PdfSheet } from "./pdf.ts";

export {
  PAPERS,
  PLOT_STYLE_TABLES,
  paperInfo,
  paperName,
  type CustomPaper,
  type LayoutPaper,
  type Paper,
  type PaperInfo,
  type PlotStyleTable,
} from "./papers.ts";

export { scaleHandle, scaleListHandle, SCALE_LIST_DICTIONARY } from "./scales.ts";

export type {
  Aci,
  ArrowheadOf,
  AttributeTag,
  BlockName,
  ControlPoints,
  Description,
  DimensionAffix,
  DimensionPrefix,
  DimensionScale,
  DonutHole,
  DimensionStyleName,
  EllipseRatio,
  DimensionText,
  EntityId,
  FitPoints,
  FontOf,
  InsertScale,
  Knots,
  KnownLinetype,
  LayerColor,
  LayerLinetypeName,
  LayerName,
  LayoutName,
  LeaderArrowheadOf,
  LeaderScale,
  LeaderSize,
  LeaderStyleName,
  LeaderTargetsOf,
  LeaderText,
  LineweightOf,
  LinetypeName,
  MeasurementScale,
  NewDimensionStyleName,
  NewLeaderStyleName,
  NewLinetypeName,
  NewTextStyleName,
  NotNegative,
  ObliqueAngle,
  PaperLength,
  PaperOf,
  GradientOf,
  LineSpacing,
  ParagraphValue,
  Pattern,
  PolylineWidth,
  Positive,
  Precision,
  Ratio,
  SplineDegree,
  Tangent,
  TextGap,
  TextStyleName,
  Weights,
  WidthFactor,
  XrefPath,
} from "./rules.ts";

export {
  GRADIENT_KINDS,
  LEADER_ATTACHMENTS,
  LEADER_DIRECTIONS,
  LEADER_SHAFT_KINDS,
  LEADER_SIDES,
  LEADER_VERTICAL_ATTACHMENTS,
  LINE_SPACING_RANGE,
  SPLINE_DEGREE_MOST,
  SPLINE_ITEMS,
  XREF_DEPTH,
} from "./rules.ts";

export {
  parseShx,
  shxFileKey,
  SHX_FILE_LENGTH,
  SHX_POINTS,
  SHX_STEPS,
  type ShxFile,
  type ShxFiles,
  type ShxGlyph,
  type ShxOutline,
} from "./shapes.ts";

export { BUILT_IN_STANDARD, defineStandard, type BuiltInStandard } from "./standard/define.ts";

export type {
  Box,
  FieldSource,
  SheetFiles,
  Standard,
  StandardDimensionStyle,
  StandardDiscipline,
  StandardDocument,
  StandardFile,
  StandardLayer,
  StandardLeaderStyle,
  StandardLinetype,
  StandardLink,
  StandardNames,
  StandardOptions,
  StandardPen,
  StandardScale,
  StandardSheetFormat,
  StandardTextRole,
  StandardTitleBlock,
  StandardTitleBlockField,
  StandardWriting,
  StandardXref,
  TitleBlockFill,
} from "./standard/document.ts";

export { checkDrawingRead } from "./read/check.ts";

export { editedPicture, type PictureChange, type PictureInPieces } from "./read/kept.ts";

export {
  nearPoint,
  sheetShows,
  spaceShows,
  xrefAreas,
  QUESTION_LIMITS,
  type Near,
  type QuestionLimits,
  type QuestionOptions,
  type Shown,
  type ShownEntity,
} from "./read/questions.ts";

export { readDXF } from "./read/dxf.ts";

export { readDWG } from "./read/dwg/reader.ts";

export { lintDWG, toDWG } from "./write/dwg/to-dwg.ts";

export { editDWG } from "./write/dwg/edit.ts";

export { editor as dwgEditor } from "./write/dwg/editor.ts";

export { MARK_APP, markOf, recordAdditions } from "./read/mark.ts";

export { editDXF } from "./edit/dxf.ts";

export { handleText } from "./read/model.ts";

export {
  addedBlocks,
  checkEditedCopy,
  dxfEditor,
  type EditCheck,
  type EditCheckName,
  type EditSheet,
  type EditorModule,
  type FileEditor,
  type RecordLinks,
} from "./edit/checks.ts";

export {
  canonicalHandle,
  addsNothing,
  checkEdit,
  EDIT_FORMAT,
  MADE_KINDS,
  statementCall,
  transformProblem,
  editDrawing,
  EditError,
  type Edit,
  type EditAdditions,
  type EditBuilder,
  type EditDefinitions,
  type EditDrawing,
  type EditFile,
  type EditSource,
  type EditStatement,
  type EntityChanges,
  type LayerChanges,
  type StretchBy,
  type TextChange,
  type Transform,
  type Vertices,
  type ViewportChanges,
  type WorkbookAnswer,
  type WorkbookFrame,
  type XrefChanges,
} from "./edit/model.ts";

export {
  sameRun,
  stretchPlan,
  stretchApplied,
  stretchedEntity,
  transformOf,
  type StretchPlan,
  type Stretched,
} from "./edit/stretch.ts";

export { uprightTurns } from "./edit/upright.ts";

export { xrefOf, xrefPathsHeld } from "./edit/xref.ts";

export { dxfStructure, type StructureDefect, type StructureReport } from "./edit/structure.ts";

export {
  readSchedule,
  SCHEDULE_LIMITS,
  type ReadSchedule,
  type ScheduleCell,
  type ScheduleInsertion,
  type ScheduleRow,
  type ScheduleRowOptions,
  type ScheduleWhere,
} from "./edit/schedule.ts";

export {
  rectangleRoute,
  type CloudAround,
  type CloudPlacement,
  type CloudRoute,
  type CloudTarget,
  type DeltaAt,
  type DeltaPlacement,
  type EditRevision,
  type Revision,
  type RevisionCloud,
  type RevisionField,
  type RevisionRecord,
  type RevisionRowWhere,
} from "./edit/revision.ts";

export {
  drawnRecords,
  planAdditions,
  planRecord,
  refersBy,
  type AdditionsFile,
  type AdditionsPlan,
  type DrawnRecord,
  type DrawnSpace,
  type Patch,
  type RecordPlan,
  type Transplant,
} from "./edit/additions.ts";

export { addedOf, readAdditionsFile, type Added, type AddedSpace } from "./edit/added.ts";

export {
  additionIds,
  placeId,
  replacement,
  writesAdditions,
  withReplacement,
  type Replacement,
  type ReplacementProblem,
} from "./edit/replaced.ts";

export { MARK_FORMAT, markGroups, markHash, markUnchanged, type Marks } from "./edit/marks.ts";

export { copyPlanOf, editedRead, fileKind } from "./edit/edited.ts";

export {
  copies,
  copyKey,
  copyPlan,
  isContext,
  Refusals,
  type CopiedEntity,
  type CopyPlan,
} from "./edit/copy.ts";

export {
  changesPicture,
  editPreview,
  statementPlace,
  type EditPlace,
  type EditPreview,
  type PictureChanges,
} from "./edit/changes.ts";

export { lintEdit, type EditDiagnostic, type EditRule, type LintEditOptions } from "./edit/lint.ts";

export { movedEntity } from "./edit/moved.ts";

export {
  changedEntity,
  changedLayer,
  changedViewport,
  layerNamed,
  linetypeNamed,
} from "./edit/changed.ts";

export { attributeNamed } from "./edit/lint-change.ts";

export {
  changedParagraph,
  MOST_STORED_TEXT,
  placedText,
  paragraphReads,
  storedLength,
  storedStartProblem,
} from "./edit/text-change.ts";

export {
  MOST_NOTE,
  MOST_NOTE_LINE,
  notePlacement,
  type NotePlacement,
} from "./edit/note-change.ts";

export {
  editReach,
  indexRead,
  reachOf,
  type EditReach,
  type EditSpace,
  type Located,
  type ReadIndex,
} from "./edit/reach.ts";

export { applied, seenFromBelow, type Applied, type Ink, type Mirror } from "./edit/transform.ts";

export {
  mirroredAttachment,
  mirroredText,
  reverses,
  type MirroredText,
  type TextToMirror,
} from "./edit/mirror.ts";

export { ReadError } from "./read/groups.ts";

export { layoutMtext, measureMtext } from "./read/mtext.ts";

export { decipherSat, sabEdges, satEdges, type ModelerEdges } from "./read/modeler.ts";

export { OlePictures } from "./read/ole-picture.ts";

export { edgesInPlan, type PlanEdge } from "./read/plan.ts";

export {
  pictureDrawing,
  readPicture,
  type PictureDrawing,
  type PictureDrawingOptions,
  type ReadPicture,
  type ReadPictureNotes,
  type ReadSvgOptions,
  type XrefReads,
  type UnderlayPageSizes,
} from "./read/picture.ts";

export {
  joinPicture,
  type PictureFragment,
  type PicturePiece,
  type PictureRun,
  type ReadSource,
  type ReadSources,
} from "./picture-marks.ts";

export {
  MOST_OWN_BLOCKS,
  MOST_WINDOWS,
  OUTSIDE_THE_READ,
  fieldReachOf,
  ownBlocks,
  partFilter,
  viewportWindow,
  type PartFilter,
  type FieldReach,
} from "./read/part.ts";

export {
  BLOCK_ITEMS,
  CENSUS_LIMIT,
  DIMENSION_STYLE_CODES,
  dimensionTextParts,
  gradientDegrees,
  GEOMETRY_ITEMS,
  READ_FORMAT,
  readColor,
  type DimensionStyleHeld,
  type DrawingRead,
  type ReadArc,
  type ReadEllipse,
  type ReadPoint,
  type ReadSpline,
  type ReadAttribute,
  type ReadAttributeDefinition,
  type ReadAttributeParagraph,
  type ReadBlock,
  type ReadCensus,
  type ReadCensusDimension,
  type ReadCensusInsert,
  type ReadCensusText,
  type ReadCircle,
  type ReadDimension,
  type ReadRadialDimension,
  type ReadAngularDimension,
  type ReadArcLengthDimension,
  type ReadOrdinateDimension,
  type ReadDimensionStyle,
  type ReadDimensionStyleOverrides,
  type ReadLeader,
  type ReadLeaderRoot,
  type ReadLeaderStyle,
  type ReadMultileaderStated,
  type ReadMark,
  type ReadEditRecord,
  type ReadDrawingFile,
  type ReadEdge,
  type ReadEdgeEllipse,
  type ReadEdgeLine,
  type ReadEdgeSpline,
  type ReadEntity,
  type ReadColor,
  type ReadColorBook,
  type ReadEntityBase,
  type ReadField,
  type ReadFieldPart,
  type ReadFieldText,
  type ReadHatch,
  type ReadGradient,
  type ReadHatchLoop,
  type ReadHeader,
  type ReadImage,
  type ReadImageDefinition,
  type ReadUnderlay,
  type ReadUnderlayDefinition,
  type ReadInsert,
  type ReadLayer,
  type ReadLayerCensus,
  type ReadLayout,
  type ReadLine,
  type ReadLinetype,
  type ReadLinetypeMark,
  type ReadMask,
  type ReadModelerGeometry,
  type ReadMtext,
  type ReadOleFrame,
  type ReadPatternLine,
  type ReadMultileader,
  type ReadOptions,
  type ReadPart,
  type Point3,
  type ReadPolyline,
  type ReadSolid,
  type ReadSpace,
  type ReadUnreadEntity,
  type ReadTable,
  type ReadTableCell,
  type ReadTableCellStyle,
  type ReadTableStyle,
  type ReadText,
  type ReadTextPlacement,
  type ReadTextStyle,
  type ReadUnread,
  type ReadView,
  type ReadViewport,
  type ReadWipeout,
  type ReadXref,
} from "./read/model.ts";

export { toSVG, type SvgOptions } from "./svg.ts";

export {
  cellStyleOf,
  gridCells,
  measureTable,
  STANDARD_TABLE_STYLE,
  STANDARD_TABLE_STYLE_SIZES,
  TABLE_ROW_KINDS,
  TABLE_STYLE_DICTIONARY,
  tableMargins,
  tableBox,
  tableInserts,
  tableMatrix,
  tableMeasures,
  tableParagraph,
  tablePicture,
  tablePictureHandle,
  tableRows,
  tableStyleDictionaryHandle,
  validTableStyleHandle,
  type CellStyleHeld,
  type GridCell,
  type TableMeasure,
  type TableMeasures,
  type TablePicture,
  type TablePlace,
  type TableRowKind,
} from "./tables.ts";

export { drawingTables, type DrawnTable } from "./table-pictures.ts";

export type { Json } from "./guards.ts";
