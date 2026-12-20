// AC1032 object layouts (ODA spec chapter 20). Text and handle fields use the string and handle
// streams respectively, wherever the fields occur in a layout.
import {
  f,
  fieldOf,
  num,
  R2004,
  R2007,
  R2010,
  R2013,
  R2018,
  type Field,
  type FieldContext,
  type FieldsByClass,
  type FieldsByType,
  type Rec,
} from "./schema.ts";

export const is = (name: string, value: number) => (r: Rec) => num(r, name) === value;
const not = (name: string, bit: number) => (r: Rec) => (num(r, name) & bit) === 0;

/** Start of every object that is not an entity (spec 20.1). */
const OBJECT_HEAD: readonly Field[] = [
  f("handle", "XH"),
  f("eed", "EED"),
  f("reactorCount", "BL"),
  f("noXDictionary", "B", { from: R2004 }),
  f("hasDataStoreData", "B", { from: R2013 }),
];

/** Handle references every non-entity object starts with. */
const OBJECT_HANDLES: readonly Field[] = [
  f("owner", "H"),
  f("reactors", "H", { count: (r) => num(r, "reactorCount") }),
  f("xDictionary", "H", { before: R2004 }),
  f("xDictionary", "H", { from: R2004, when: is("noXDictionary", 0) }),
];

/**
 * Common entity fields (spec 20.2 and 20.4.1). AC1032 omits the nolinks bit and puts the material
 * and shadow flags before the plot style flags: a line the ODA's converter wrote with a plot style
 * of its own, from a DXF made for the purpose, holds 3 there, and its handle stream holds the
 * style's handle and nothing more only when they are read in this order.
 */
const ENTITY_HEAD: readonly Field[] = [
  f("handle", "XH"),
  f("eed", "EED"),
  f("hasGraphics", "B"),
  // 0: the owner handle is stored. 1: in paper space. 2: in model space.
  f("entityMode", "BB"),
  f("reactorCount", "BL"),
  f("noXDictionary", "B", { from: R2004 }),
  f("hasDataStoreData", "B", { from: R2013 }),
  f("noLinks", "B", { before: R2004 }),
  f("color", "ENC"),
  f("linetypeScale", "BD"),
  // 0: by layer. 1: by block. 2: continuous. 3: a handle is stored.
  f("linetypeFlags", "BB"),
  f("materialFlags", "BB", { from: R2007 }),
  f("shadowFlags", "RC", { from: R2007 }),
  f("plotStyleFlags", "BB"),
  f("hasFullVisualStyle", "B", { from: R2010 }),
  f("hasFaceVisualStyle", "B", { from: R2010 }),
  f("hasEdgeVisualStyle", "B", { from: R2010 }),
  f("invisible", "BS"),
  f("lineweight", "RC"),
];

/** Handle references every entity starts with (spec 20.4.2). */
const ENTITY_HANDLES: readonly Field[] = [
  f("owner", "H", { when: is("entityMode", 0) }),
  f("reactors", "H", { count: (r) => num(r, "reactorCount") }),
  f("xDictionary", "H", { before: R2004 }),
  f("xDictionary", "H", { from: R2004, when: is("noXDictionary", 0) }),
  f("previousEntity", "H", { before: R2004, when: is("noLinks", 0) }),
  f("nextEntity", "H", { before: R2004, when: is("noLinks", 0) }),
  // The DBCOLOR record of a color book entry, after the owner.
  f("colorBook", "H", {
    when: (r) => ((fieldOf.enc(r, "color")?.raw ?? 0) & 0x4000 ? true : false),
  }),
  f("layer", "H"),
  f("linetype", "H", { when: is("linetypeFlags", 3) }),
  f("material", "H", { from: R2007, when: is("materialFlags", 3) }),
  f("plotStyle", "H", { when: is("plotStyleFlags", 3) }),
  f("fullVisualStyle", "H", { from: R2010, when: is("hasFullVisualStyle", 1) }),
  f("faceVisualStyle", "H", { from: R2010, when: is("hasFaceVisualStyle", 1) }),
  f("edgeVisualStyle", "H", { from: R2010, when: is("hasEdgeVisualStyle", 1) }),
];

/** An entity: the common head, the common handles, then its own fields. */
export const entity = (...own: Field[]): readonly Field[] => [
  ...ENTITY_HEAD,
  ...ENTITY_HANDLES,
  ...own,
];

/** An object that is not an entity. */
export const object = (...own: Field[]): readonly Field[] => [
  ...OBJECT_HEAD,
  ...OBJECT_HANDLES,
  ...own,
];

/** A symbol table: the count, then the handles of its records, then any fixed records. */
const control = (...fixed: Field[]): readonly Field[] =>
  object(
    f("entryCount", "BL"),
    f("entries", "H", { count: (r) => num(r, "entryCount") }),
    ...fixed,
  );

/** Start of every symbol table record. */
export const RECORD_NAME: readonly Field[] = [
  f("name", "TV"),
  f("flag64", "B", { before: R2007 }),
  // A single zero bitshort occupies two bits here. The spec also lists a 64-flag and an xdep bit.
  f("xrefIndexPlus1", "BS"),
  f("xrefDependent", "B", { before: R2007 }),
];

/** A field of an item that its list's record turns on, such as a bulge of a polyline's point. */
const parentHas = (name: string) => (_r: Rec, c: FieldContext) =>
  c.parent !== undefined && num(c.parent, name) === 1;

/** The previous vertex's coordinate, which is stored under `first` for vertex 0. */
const prevCoord = (first: string, later: string) => (_r: Rec, c: FieldContext) => {
  if (!c.prev) throw new TypeError("no previous vertex");

  return num(c.prev, first in c.prev ? first : later);
};

/** Fixed object type numbers (spec 20.3). */
export const TYPE = {
  TEXT: 1,
  ATTRIB: 2,
  ATTDEF: 3,
  SEQEND: 6,
  INSERT: 7,
  ARC: 17,
  CIRCLE: 18,
  POINT: 27,
  LINE: 19,
  DIMENSION_ORDINATE: 20,
  DIMENSION_LINEAR: 21,
  DIMENSION_ALIGNED: 22,
  DIMENSION_ANG3PT: 23,
  DIMENSION_ANG2LN: 24,
  DIMENSION_RADIUS: 25,
  DIMENSION_DIAMETER: 26,
  SOLID: 31,
  VIEWPORT: 34,
  ELLIPSE: 35,
  SPLINE: 36,
  DICTIONARY: 42,
  MTEXT: 44,
  BLOCK_CONTROL: 48,
  BLOCK_HEADER: 49,
  LAYER_CONTROL: 50,
  LAYER: 51,
  STYLE_CONTROL: 52,
  STYLE: 53,
  LTYPE_CONTROL: 56,
  LTYPE: 57,
  VIEW_CONTROL: 60,
  UCS_CONTROL: 62,
  VPORT_CONTROL: 64,
  VPORT: 65,
  APPID_CONTROL: 66,
  APPID: 67,
  DIMSTYLE_CONTROL: 68,
  DIMSTYLE: 69,
  LWPOLYLINE: 77,
  HATCH: 78,
  LAYOUT: 82,
} as const;

/** What a text, an attribute and an attribute definition share (spec 20.4.3). */
const TEXT_DATA: readonly Field[] = [
  // Each set bit says the field it guards is left out, at its default.
  f("dataFlags", "RC"),
  f("elevation", "RD", { when: not("dataFlags", 0x01) }),
  f("insertion", "2RD"),
  f("alignmentX", "DD", {
    when: not("dataFlags", 0x02),
    def: (r) => fieldOf.numbers(r, "insertion")![0]!,
  }),
  f("alignmentY", "DD", {
    when: not("dataFlags", 0x02),
    def: (r) => fieldOf.numbers(r, "insertion")![1]!,
  }),
  // TEXT can store the default extrusion (0, 0, 1) in full as a zero flag and three bitdoubles.
  f("extrusionIsDefault", "B"),
  f("extrusion", "3BD", { when: is("extrusionIsDefault", 0) }),
  f("thickness", "BT"),
  f("oblique", "RD", { when: not("dataFlags", 0x04) }),
  f("rotation", "RD", { when: not("dataFlags", 0x08) }),
  f("height", "RD"),
  f("widthFactor", "RD", { when: not("dataFlags", 0x10) }),
  f("text", "TV"),
  f("generation", "BS", { when: not("dataFlags", 0x20) }),
  f("horizontalAlignment", "BS", { when: not("dataFlags", 0x40) }),
  f("verticalAlignment", "BS", { when: not("dataFlags", 0x80) }),
];

export const TEXT_FIELDS = entity(...TEXT_DATA, f("style", "H"));

export const SEQEND_FIELDS = entity();

export const INSERT_FIELDS = entity(
  f("insertion", "3BD"),
  // 3: every scale is 1. 1: X is 1, Y and Z are stored. 2: X is stored and the others equal
  // it. 0: all three are stored.
  f("scaleFlags", "BB"),
  f("scaleX", "RD", { when: (r) => (num(r, "scaleFlags") & 1) === 0 }),
  f("scaleY", "DD", {
    when: (r) => (num(r, "scaleFlags") & 2) === 0,
    def: (r) => (num(r, "scaleFlags") === 1 ? 1 : num(r, "scaleX")),
  }),
  f("scaleZ", "DD", {
    when: (r) => (num(r, "scaleFlags") & 2) === 0,
    def: (r) => (num(r, "scaleFlags") === 1 ? 1 : num(r, "scaleX")),
  }),
  f("rotation", "BD"),
  f("extrusion", "3BD"),
  f("hasAttributes", "B"),
  f("attributeCount", "BL", { from: R2004, when: is("hasAttributes", 1) }),
  f("block", "H"),
  f("firstAttribute", "H", { before: R2004, when: is("hasAttributes", 1) }),
  f("lastAttribute", "H", { before: R2004, when: is("hasAttributes", 1) }),
  f("attributes", "H", {
    from: R2004,
    count: (r) => ("attributeCount" in r ? num(r, "attributeCount") : 0),
  }),
  f("sequenceEnd", "H", { when: is("hasAttributes", 1) }),
);

export const ARC_FIELDS = entity(
  f("center", "3BD"),
  f("radius", "BD"),
  f("thickness", "BT"),
  f("extrusion", "BE"),
  f("startAngle", "BD"),
  f("endAngle", "BD"),
);

/** A point and the rotation of its symbol in radians, `xAngle` (spec 20.4.31, DXF group 50). */
export const POINT_FIELDS = entity(
  f("at", "3BD"),
  f("thickness", "BT"),
  f("extrusion", "BE"),
  f("xAngle", "BD"),
);

export const CIRCLE_FIELDS = entity(
  f("center", "3BD"),
  f("radius", "BD"),
  f("thickness", "BT"),
  f("extrusion", "BE"),
);

/**
 * An ellipse or an arc of one (spec 20.4.39): its center and the end of its major axis from the
 * center, both in world coordinates, its plane, its minor over its major radius, and the
 * parameters it runs between, in radians.
 */
export const ELLIPSE_FIELDS = entity(
  f("center", "3BD"),
  f("majorAxis", "3BD"),
  f("extrusion", "3BD"),
  f("ratio", "BD"),
  f("startParameter", "BD"),
  f("endParameter", "BD"),
);

/**
 * When flag 8 is set and the knot parameter is not custom (15), the record holds fit data even if
 * the scenario indicates control points.
 */
const fitData = (r: Rec): boolean =>
  "splineFlags" in r
    ? (num(r, "splineFlags") & 8) !== 0 && num(r, "knotParameter") !== 15
    : num(r, "scenario") === 2;

const controlData = (r: Rec): boolean => !fitData(r);

/**
 * An R2018 spline (spec 20.4.40). Scenario 2 holds the tolerance, tangents and fit points.
 * Scenario 1 holds knots and control points with a BD weight after each weighted point. Flags 1, 4
 * and 8 indicate fit points, closure and a knot parameter respectively. Knot parameters are chord
 * (0), square root (1), uniform (2) and custom (15).
 */
export const SPLINE_FIELDS = entity(
  f("scenario", "BL"),
  f("splineFlags", "BL", { from: R2013 }),
  f("knotParameter", "BL", { from: R2013 }),
  f("degree", "BL"),
  f("fitTolerance", "BD", { when: fitData }),
  f("startTangent", "3BD", { when: fitData }),
  f("endTangent", "3BD", { when: fitData }),
  f("fitCount", "BL", { when: fitData }),
  f("rational", "B", { when: controlData }),
  f("closed", "B", { when: controlData }),
  f("periodic", "B", { when: controlData }),
  f("knotTolerance", "BD", { when: controlData }),
  f("controlTolerance", "BD", { when: controlData }),
  f("knotCount", "BL", { when: controlData }),
  f("controlCount", "BL", { when: controlData }),
  f("weighted", "B", { when: controlData }),
  f("knots", "BD", { when: controlData, count: (r) => num(r, "knotCount") }),
  {
    name: "controls",
    type: [f("point", "3BD"), f("weight", "BD", { when: parentHas("weighted") })],
    when: controlData,
    count: (r) => num(r, "controlCount"),
  },
  f("fitPoints", "3BD", { when: fitData, count: (r) => num(r, "fitCount") }),
);

export const LINE_FIELDS = entity(
  f("zIsZero", "B"),
  f("startX", "RD"),
  f("endX", "DD", { def: (r) => num(r, "startX") }),
  f("startY", "RD"),
  f("endY", "DD", { def: (r) => num(r, "startY") }),
  f("startZ", "RD", { when: is("zIsZero", 0) }),
  f("endZ", "DD", { when: is("zIsZero", 0), def: (r) => num(r, "startZ") }),
  f("thickness", "BT"),
  f("extrusion", "BE"),
);

/**
 * What every kind of dimension starts with (spec 20.4.22). The text's middle point and the
 * insertion point of the dimension's block are in the dimension's own plane, at `elevation`.
 */
const DIMENSION_DATA: readonly Field[] = [
  f("version", "RC", { from: R2010 }),
  f("extrusion", "3BD"),
  f("textMidpoint", "2RD"),
  f("elevation", "BD"),
  // Bit 0 means automatic text placement, the opposite of DXF group 70 bit 128. Bit 1 means the
  // dimension has its own block, as in group 70 bit 32.
  f("flags", "RC"),
  f("text", "TV"),
  f("textRotation", "BD"),
  f("horizontalDirection", "BD"),
  f("blockScale", "3BD"),
  f("blockRotation", "BD"),
  f("attachment", "BS"),
  f("lineSpacingStyle", "BS"),
  f("lineSpacingFactor", "BD"),
  f("measurement", "BD"),
  f("unknownBit", "B", { from: R2007 }),
  f("flipArrow1", "B", { from: R2007 }),
  f("flipArrow2", "B", { from: R2007 }),
  f("blockInsertion", "2RD"),
];

/** A linear dimension (spec 20.4.24): it measures along `rotation`, whatever line its points make. */
export const DIMENSION_LINEAR_FIELDS = entity(
  ...DIMENSION_DATA,
  f("firstPoint", "3BD"),
  f("secondPoint", "3BD"),
  f("definitionPoint", "3BD"),
  f("extensionLineRotation", "BD"),
  f("rotation", "BD"),
  f("style", "H"),
  f("block", "H"),
);

/** An aligned dimension (spec 20.4.25): it measures along the line its two points make. */
export const DIMENSION_ALIGNED_FIELDS = entity(
  ...DIMENSION_DATA,
  f("firstPoint", "3BD"),
  f("secondPoint", "3BD"),
  f("definitionPoint", "3BD"),
  f("extensionLineRotation", "BD"),
  f("style", "H"),
  f("block", "H"),
);

/**
 * An ordinate dimension (spec 20.4.23): its origin, its feature and its leader's end, and in its
 * second flags 1 where it gives X, 64 of DXF group 70.
 */
export const DIMENSION_ORDINATE_FIELDS = entity(
  ...DIMENSION_DATA,
  f("origin", "3BD"),
  f("feature", "3BD"),
  f("leaderEnd", "3BD"),
  f("flags2", "RC"),
  f("style", "H"),
  f("block", "H"),
);

/**
 * An angular dimension by three points (spec 20.4.26): a point of its arc, a point of each of its
 * lines, and the vertex where they meet.
 */
export const DIMENSION_ANG3PT_FIELDS = entity(
  ...DIMENSION_DATA,
  f("arcPoint", "3BD"),
  f("firstPoint", "3BD"),
  f("secondPoint", "3BD"),
  f("vertex", "3BD"),
  f("style", "H"),
  f("block", "H"),
);

/**
 * An angular dimension by two lines (spec 20.4.27): a point of its arc in its plane, the two points
 * of its first line, and the two of its second.
 */
export const DIMENSION_ANG2LN_FIELDS = entity(
  ...DIMENSION_DATA,
  f("arcPoint", "2RD"),
  f("firstStart", "3BD"),
  f("firstEnd", "3BD"),
  f("secondStart", "3BD"),
  f("secondEnd", "3BD"),
  f("style", "H"),
  f("block", "H"),
);

/** A radius dimension (spec 20.4.28): its center, the point of its circle, and a leader length. */
export const DIMENSION_RADIUS_FIELDS = entity(
  ...DIMENSION_DATA,
  f("definitionPoint", "3BD"),
  f("chordPoint", "3BD"),
  f("leaderLength", "BD"),
  f("style", "H"),
  f("block", "H"),
);

/**
 * A diameter dimension (spec 20.4.29): the point of its circle its text stands by, the point
 * opposite, and a leader length.
 */
export const DIMENSION_DIAMETER_FIELDS = entity(
  ...DIMENSION_DATA,
  f("chordPoint", "3BD"),
  f("definitionPoint", "3BD"),
  f("leaderLength", "BD"),
  f("style", "H"),
  f("block", "H"),
);

/**
 * A jogged radius dimension, of the class LARGE_RADIAL_DIMENSION (spec 20.4.30): its center, the
 * point of its arc, a value of 0, where its line starts and the middle of its jog.
 */
export const LARGE_RADIAL_DIMENSION_FIELDS = entity(
  ...DIMENSION_DATA,
  f("definitionPoint", "3BD"),
  f("chordPoint", "3BD"),
  f("leaderLength", "BD"),
  f("start", "3BD"),
  f("jog", "3BD"),
  f("style", "H"),
  f("block", "H"),
);

/**
 * An arc length dimension, of the class ARC_DIMENSION (spec 20.4.19): a point of its own arc, the
 * arc's two ends and its center, whether it measures part of the arc, the arc's angles, whether it
 * has a leader, and the leader's two points.
 */
export const ARC_DIMENSION_FIELDS = entity(
  ...DIMENSION_DATA,
  f("definitionPoint", "3BD"),
  f("firstPoint", "3BD"),
  f("secondPoint", "3BD"),
  f("center", "3BD"),
  f("partial", "B"),
  f("startAngle", "BD"),
  f("endAngle", "BD"),
  f("hasLeader", "B"),
  f("leaderStart", "3BD"),
  f("leaderEnd", "3BD"),
  f("style", "H"),
  f("block", "H"),
);

/** A filled shape of three or four corners (spec 20.4.35), such as a closed arrowhead. */
export const SOLID_FIELDS = entity(
  f("thickness", "BT"),
  f("elevation", "BD"),
  f("corner1", "2RD"),
  f("corner2", "2RD"),
  f("corner3", "2RD"),
  f("corner4", "2RD"),
  f("extrusion", "BE"),
);

/** Whether a multiline text has a background, which brings three fields (spec 20.4.46). */
const hasBackground = (r: Rec): boolean => (num(r, "backgroundFlags") & 0x11) !== 0;

/** What a multiline text that is not annotative holds once more (spec 20.4.46, R2018). */
const notAnnotative = is("notAnnotative", 1);
const hasColumns = (r: Rec): boolean => notAnnotative(r) && num(r, "columnType") !== 0;

/** R2018 multiline text (spec 20.4.46). Column data adds fields to the basic record. */
const MTEXT_DATA: readonly Field[] = [
  f("insertion", "3BD"),
  f("extrusion", "3BD"),
  f("xAxis", "3BD"),
  f("rectWidth", "BD"),
  f("rectHeight", "BD", { from: R2007 }),
  f("textHeight", "BD"),
  f("attachment", "BS"),
  f("drawingDirection", "BS"),
  f("extentsHeight", "BD"),
  f("extentsWidth", "BD"),
  f("text", "TV"),
  f("style", "H"),
  f("lineSpacingStyle", "BS"),
  f("lineSpacingFactor", "BD"),
  f("unknownBit", "B"),
  // Bit 0 a mask, bit 1 in the drawing's background, bit 4 a frame: DXF group 90.
  f("backgroundFlags", "BL", { from: R2004 }),
  // For masked MTEXT the scale is a bitdouble even though the spec lists a bitlong.
  f("backgroundScale", "BD", { from: R2004, when: hasBackground }),
  f("backgroundColor", "CMC", { from: R2004, when: hasBackground }),
  f("backgroundTransparency", "BL", { from: R2004, when: hasBackground }),
  f("notAnnotative", "B", { from: R2018 }),
  f("version", "BS", { from: R2018, when: notAnnotative }),
  f("defaultFlag", "B", { from: R2018, when: notAnnotative }),
  f("application", "H", { from: R2018, when: notAnnotative }),
  f("attachmentAgain", "BL", { from: R2018, when: notAnnotative }),
  f("xAxisAgain", "3BD", { from: R2018, when: notAnnotative }),
  f("insertionAgain", "3BD", { from: R2018, when: notAnnotative }),
  f("rectWidthAgain", "BD", { from: R2018, when: notAnnotative }),
  f("rectHeightAgain", "BD", { from: R2018, when: notAnnotative }),
  f("extentsWidthAgain", "BD", { from: R2018, when: notAnnotative }),
  f("extentsHeightAgain", "BD", { from: R2018, when: notAnnotative }),
  f("columnType", "BS", { from: R2018, when: notAnnotative }),
  // The columns, when it has them (spec 20.4.46): a count, the width and gutter, two bits, and the
  // height of each dynamic column not sized by one height.
  f("columnHeightCount", "BL", { from: R2018, when: hasColumns }),
  f("columnWidth", "BD", { from: R2018, when: hasColumns }),
  f("gutter", "BD", { from: R2018, when: hasColumns }),
  f("autoHeight", "B", { from: R2018, when: hasColumns }),
  f("flowReversed", "B", { from: R2018, when: hasColumns }),
  f("columnHeights", "BD", {
    from: R2018,
    when: (r) => hasColumns(r) && num(r, "autoHeight") === 0 && num(r, "columnType") === 2,
    count: (r) => num(r, "columnHeightCount"),
  }),
];

export const MTEXT_FIELDS = entity(...MTEXT_DATA);

/**
 * Fields after the text of an attribute or attribute definition (spec 20.4.4). Type 1 is
 * single-line. Types 2 and 4 are a multiline attribute and definition respectively. Each includes
 * an MTEXT starting at the entity mode, then the size of its annotative data. The text style
 * handle precedes the paragraph style handle.
 */
/** An attribute of paragraph text: of type 2 or 4, which R2018 is the first to hold. */
const multiline = (r: Rec): boolean => (fieldOf.number(r, "attributeType") ?? 0) > 1;

const ATTRIBUTE_DATA: readonly Field[] = [
  f("version", "RC", { from: R2010 }),
  f("attributeType", "RC", { from: R2018 }),
  f("style", "H"),
  {
    name: "paragraph",
    type: entity(...MTEXT_DATA).slice(3),
    when: (r) => multiline(r),
  },
  f("annotativeSize", "BS", { when: (r) => multiline(r) }),
  f("annotativeData", "RC", {
    when: (r) => multiline(r),
    count: (r) => num(r, "annotativeSize"),
  }),
  f("annotativeApp", "H", {
    when: (r) => multiline(r) && num(r, "annotativeSize") > 0,
  }),
  f("annotativeFlag", "BS", {
    when: (r) => multiline(r) && num(r, "annotativeSize") > 0,
  }),
  f("tag", "TV"),
  f("fieldLength", "BS"),
  // Bit 0 invisible, 1 constant, 2 verify, 3 preset.
  f("flags", "RC"),
  f("lockPosition", "B", { from: R2007 }),
];

export const ATTRIB_FIELDS = entity(...TEXT_DATA, ...ATTRIBUTE_DATA);

export const ATTDEF_FIELDS = entity(
  ...TEXT_DATA,
  ...ATTRIBUTE_DATA,
  f("definitionVersion", "RC", { from: R2010 }),
  f("prompt", "TV"),
);

export const DICTIONARY_FIELDS = object(
  f("entryCount", "BL"),
  f("cloning", "BS"),
  f("hardOwner", "RC"),
  f("names", "TV", { count: (r) => num(r, "entryCount") }),
  f("entries", "H", { count: (r) => num(r, "entryCount") }),
);

export const BLOCK_CONTROL_FIELDS = control(f("modelSpace", "H"), f("paperSpace", "H"));

export const BLOCK_HEADER_FIELDS = object(
  ...RECORD_NAME,
  f("anonymous", "B"),
  f("hasAttributes", "B"),
  f("isXref", "B"),
  f("isOverlaidXref", "B"),
  f("loaded", "B"),
  // An xref's record owns nothing in the file and has no count.
  f("ownedCount", "BL", { from: R2004, when: is("isXref", 0) }),
  f("basePoint", "3BD"),
  f("xrefPath", "TV"),
  // One non-zero byte for each insert of the block, and a zero byte after them.
  f("insertMarks", "RC", { zeroEnded: true }),
  f("description", "TV"),
  f("previewSize", "BL"),
  f("insertUnits", "BS", { from: R2007 }),
  f("explodable", "B", { from: R2007 }),
  f("scaling", "RC", { from: R2007 }),
  f("nullHandle", "H"),
  f("blockEntity", "H"),
  f("firstEntity", "H", { before: R2004, when: is("isXref", 0) }),
  f("lastEntity", "H", { before: R2004, when: is("isXref", 0) }),
  f("ownedEntities", "H", {
    from: R2004,
    count: (r) => ("ownedCount" in r ? num(r, "ownedCount") : 0),
  }),
  f("endBlock", "H"),
  f("inserts", "H", { count: (r) => fieldOf.numbers(r, "insertMarks")!.length }),
  f("layout", "H"),
);

export const LAYER_CONTROL_FIELDS = control();

export const LAYER_FIELDS = object(
  ...RECORD_NAME,
  // Bit 0 frozen, 1 off, 2 frozen in new viewports, 3 locked, 4 plots, 5 to 9 lineweight.
  f("values", "BS"),
  f("color", "CMC"),
  f("xrefBlock", "H"),
  f("plotStyle", "H"),
  f("material", "H", { from: R2007 }),
  f("linetype", "H"),
  f("unknownHandle", "H", { from: R2013 }),
);

export const STYLE_CONTROL_FIELDS = control();

export const STYLE_FIELDS = object(
  ...RECORD_NAME,
  // The style for shapes in a complex linetype has no name and uses a shape file as its font.
  f("shxFile", "B"),
  f("vertical", "B"),
  f("fixedHeight", "BD"),
  f("widthFactor", "BD"),
  f("oblique", "BD"),
  f("generation", "RC"),
  f("lastHeight", "BD"),
  f("fontName", "TV"),
  f("bigFontName", "TV"),
  f("xrefBlock", "H"),
);

// The count leaves out ByBlock and ByLayer, which follow the counted records.
export const LTYPE_CONTROL_FIELDS = control(f("byBlock", "H"), f("byLayer", "H"));

/**
 * Linetype dashes include shape and text fields (spec 20.4.58). A simple dash keeps the defaults
 * 0, 0, 0, 1, 0 and 0. If any dash sets text flag 2, a 512-byte text area follows the dashes.
 */
export const LTYPE_FIELDS = object(
  ...RECORD_NAME,
  f("description", "TV"),
  f("patternLength", "BD"),
  f("alignment", "RC"),
  f("dashCount", "RC"),
  {
    name: "dashes",
    type: [
      f("length", "BD"),
      f("glyphNumber", "BS"),
      f("offsetX", "RD"),
      f("offsetY", "RD"),
      f("scale", "BD"),
      f("rotation", "BD"),
      f("elementFlags", "BS"),
    ],
    count: (r) => num(r, "dashCount"),
  },
  // Before R2007 the area is 256 bytes of 8-bit text, there whatever the dashes hold.
  f("textArea", "RC", { before: R2007, count: () => 256 }),
  f("textArea", "RC", {
    from: R2007,
    count: (r) =>
      fieldOf.records(r, "dashes")!.some((d) => (num(d, "elementFlags") & 2) !== 0) ? 512 : 0,
  }),
  f("xrefBlock", "H"),
  // The shape file of each dash, a null handle for a plain dash.
  f("shxFiles", "H", { count: (r) => num(r, "dashCount") }),
);

export const VIEW_CONTROL_FIELDS = control();
export const UCS_CONTROL_FIELDS = control();
export const VPORT_CONTROL_FIELDS = control();

export const VPORT_FIELDS = object(
  ...RECORD_NAME,
  f("viewHeight", "BD"),
  // The aspect ratio times the view height.
  f("viewWidth", "BD"),
  f("viewCenter", "2RD"),
  f("viewTarget", "3BD"),
  f("viewDirection", "3BD"),
  f("viewTwist", "BD"),
  f("lensLength", "BD"),
  f("frontClip", "BD"),
  f("backClip", "BD"),
  f("viewModeBit0", "B"),
  f("viewModeBit1", "B"),
  f("viewModeBit2", "B"),
  f("viewModeNotBit4", "B"),
  f("renderMode", "RC"),
  f("useDefaultLights", "B", { from: R2007 }),
  f("defaultLightingType", "RC", { from: R2007 }),
  f("brightness", "BD", { from: R2007 }),
  f("contrast", "BD", { from: R2007 }),
  f("ambientColor", "CMC", { from: R2007 }),
  f("lowerLeft", "2RD"),
  f("upperRight", "2RD"),
  f("ucsFollow", "B"),
  f("circleZoom", "BS"),
  f("fastZoom", "B"),
  f("ucsIconBit0", "B"),
  f("ucsIconBit1", "B"),
  f("gridOn", "B"),
  f("gridSpacing", "2RD"),
  f("snapOn", "B"),
  f("snapStyle", "B"),
  f("snapIsoPair", "BS"),
  f("snapRotation", "BD"),
  f("snapBase", "2RD"),
  f("snapSpacing", "2RD"),
  f("unknownBit", "B"),
  f("ucsPerViewport", "B"),
  f("ucsOrigin", "3BD"),
  f("ucsXAxis", "3BD"),
  f("ucsYAxis", "3BD"),
  f("ucsElevation", "BD"),
  f("ucsOrthoType", "BS"),
  f("gridFlags", "BS", { from: R2007 }),
  f("gridMajor", "BS", { from: R2007 }),
  f("xrefBlock", "H"),
  f("background", "H", { from: R2007 }),
  f("visualStyle", "H", { from: R2007 }),
  f("sun", "H", { from: R2007 }),
  f("namedUcs", "H"),
  f("baseUcs", "H"),
);

export const APPID_CONTROL_FIELDS = control();

export const APPID_FIELDS = object(...RECORD_NAME, f("unknown", "RC"), f("xrefBlock", "H"));

/** After the records, a byte counts the hard pointers that follow (DXF groups 71 and 340). */
export const DIMSTYLE_CONTROL_FIELDS = object(
  f("entryCount", "BL"),
  f("pointerCount", "RC"),
  f("entries", "H", { count: (r) => num(r, "entryCount") }),
  f("pointers", "H", { count: (r) => num(r, "pointerCount") }),
);

const dimensionVariables = (
  type: "B" | "BS" | "BD" | "TV" | "CMC" | "H",
  names: string,
  from?: number,
): Field[] => names.split(" ").map((name) => f(name, type, from === undefined ? {} : { from }));

/** Dimension style variables (spec 20.4.68). The last four R2010 fields follow header order. */
export const DIMSTYLE_FIELDS = object(
  ...RECORD_NAME,
  ...dimensionVariables("TV", "DIMPOST DIMAPOST"),
  ...dimensionVariables("BD", "DIMSCALE DIMASZ DIMEXO DIMDLI DIMEXE DIMRND DIMDLE DIMTP DIMTM"),
  ...dimensionVariables("BD", "DIMFXL DIMJOGANG", R2007),
  f("DIMTFILL", "BS", { from: R2007 }),
  f("DIMTFILLCLR", "CMC", { from: R2007 }),
  ...dimensionVariables("B", "DIMTOL DIMLIM DIMTIH DIMTOH DIMSE1 DIMSE2"),
  ...dimensionVariables("BS", "DIMTAD DIMZIN DIMAZIN"),
  f("DIMARCSYM", "BS", { from: R2007 }),
  ...dimensionVariables(
    "BD",
    "DIMTXT DIMCEN DIMTSZ DIMALTF DIMLFAC DIMTVP DIMTFAC DIMGAP DIMALTRND",
  ),
  f("DIMALT", "B"),
  f("DIMALTD", "BS"),
  ...dimensionVariables("B", "DIMTOFL DIMSAH DIMTIX DIMSOXD"),
  ...dimensionVariables("CMC", "DIMCLRD DIMCLRE DIMCLRT"),
  ...dimensionVariables(
    "BS",
    "DIMADEC DIMDEC DIMTDEC DIMALTU DIMALTTD DIMAUNIT DIMFRAC DIMLUNIT DIMDSEP DIMTMOVE DIMJUST",
  ),
  ...dimensionVariables("B", "DIMSD1 DIMSD2"),
  ...dimensionVariables("BS", "DIMTOLJ DIMTZIN DIMALTZ DIMALTTZ"),
  f("DIMUPT", "B"),
  f("DIMATFIT", "BS"),
  f("DIMFXLON", "B", { from: R2007 }),
  f("DIMTXTDIRECTION", "B", { from: R2010 }),
  f("DIMALTMZF", "BD", { from: R2010 }),
  f("DIMALTMZS", "TV", { from: R2010 }),
  f("DIMMZF", "BD", { from: R2010 }),
  f("DIMMZS", "TV", { from: R2010 }),
  ...dimensionVariables("BS", "DIMLWD DIMLWE"),
  f("unknownBit", "B"),
  f("xrefBlock", "H"),
  ...dimensionVariables("H", "DIMTXSTY DIMLDRBLK DIMBLK DIMBLK1 DIMBLK2"),
  ...dimensionVariables("H", "DIMLTYPE DIMLTEX1 DIMLTEX2", R2007),
);

/** The dimension variables a dimension style holds in its data, which the header holds too. */
export const DIMSTYLE_VARIABLES: readonly string[] = DIMSTYLE_FIELDS.map((field) => field.name)
  .filter((name) => name.startsWith("DIM"))
  .slice(0, -8);

export const LWPOLYLINE_FIELDS = entity(
  // Bit 0 extrusion, 1 thickness, 2 constant width, 3 elevation, 4 bulges, 5 widths,
  // 9 closed, 8 linetype generation, 10 vertex ids.
  f("flag", "BS"),
  f("constantWidth", "BD", { when: (r) => (num(r, "flag") & 4) !== 0 }),
  f("elevation", "BD", { when: (r) => (num(r, "flag") & 8) !== 0 }),
  f("thickness", "BD", { when: (r) => (num(r, "flag") & 2) !== 0 }),
  f("extrusion", "3BD", { when: (r) => (num(r, "flag") & 1) !== 0 }),
  f("pointCount", "BL"),
  f("bulgeCount", "BL", { when: (r) => (num(r, "flag") & 16) !== 0 }),
  f("vertexIdCount", "BL", { when: (r) => (num(r, "flag") & 1024) !== 0 }),
  f("widthCount", "BL", { when: (r) => (num(r, "flag") & 32) !== 0 }),
  {
    name: "points",
    type: [
      f("x", "RD", { when: (_r, c) => c.index === 0 }),
      f("y", "RD", { when: (_r, c) => c.index === 0 }),
      f("dx", "DD", { when: (_r, c) => c.index > 0, def: prevCoord("x", "dx") }),
      f("dy", "DD", { when: (_r, c) => c.index > 0, def: prevCoord("y", "dy") }),
    ],
    count: (r) => num(r, "pointCount"),
  },
  f("bulges", "BD", { count: (r) => ("bulgeCount" in r ? num(r, "bulgeCount") : 0) }),
  f("vertexIds", "BL", { count: (r) => ("vertexIdCount" in r ? num(r, "vertexIdCount") : 0) }),
  f("widths", "2BD", { count: (r) => ("widthCount" in r ? num(r, "widthCount") : 0) }),
);

/**
 * A viewport of a layout (spec 20.4.38): a rectangle on the paper, and the view of model space
 * it shows. The view is stored as a VPORT's is, with the height of the view where a scale
 * would be: the viewport's height over the view's height is the scale.
 */
export const VIEWPORT_FIELDS = entity(
  f("center", "3BD"),
  f("width", "BD"),
  f("height", "BD"),
  f("viewTarget", "3BD"),
  f("viewDirection", "3BD"),
  f("viewTwist", "BD"),
  f("viewHeight", "BD"),
  f("lensLength", "BD"),
  f("frontClip", "BD"),
  f("backClip", "BD"),
  f("snapAngle", "BD"),
  f("viewCenter", "2RD"),
  f("snapBase", "2RD"),
  f("snapSpacing", "2RD"),
  f("gridSpacing", "2RD"),
  f("circleZoom", "BS"),
  f("gridMajor", "BS", { from: R2007 }),
  f("frozenLayerCount", "BL"),
  // DXF group 90. 0x4000 locks the view against zooming.
  f("status", "BL"),
  f("styleSheet", "TV"),
  f("renderMode", "RC"),
  f("ucsAtOrigin", "B"),
  f("ucsPerViewport", "B"),
  f("ucsOrigin", "3BD"),
  f("ucsXAxis", "3BD"),
  f("ucsYAxis", "3BD"),
  f("ucsElevation", "BD"),
  f("ucsOrthoType", "BS"),
  f("shadePlotMode", "BS", { from: R2004 }),
  f("useDefaultLights", "B", { from: R2007 }),
  f("defaultLightingType", "RC", { from: R2007 }),
  f("brightness", "BD", { from: R2007 }),
  f("contrast", "BD", { from: R2007 }),
  f("ambientColor", "CMC", { from: R2007 }),
  f("frozenLayers", "H", { count: (r) => num(r, "frozenLayerCount") }),
  f("clipBoundary", "H"),
  f("viewportEntityHeader", "H", { before: R2004 }),
  f("namedUcs", "H"),
  f("baseUcs", "H"),
  f("background", "H", { from: R2007 }),
  f("visualStyle", "H", { from: R2007 }),
  f("shadePlot", "H", { from: R2007 }),
  f("sun", "H", { from: R2007 }),
);

/**
 * A layout (spec 20.4.84): the page setup of a sheet, then the sheet itself. Lengths of the
 * page setup are in millimetres, whatever the paper's units.
 */
export const LAYOUT_FIELDS = object(
  f("pageSetupName", "TV"),
  f("printer", "TV"),
  f("plotFlags", "BS"),
  f("leftMargin", "BD"),
  f("bottomMargin", "BD"),
  f("rightMargin", "BD"),
  f("topMargin", "BD"),
  f("paperWidth", "BD"),
  f("paperHeight", "BD"),
  f("paperSize", "TV"),
  f("plotOrigin", "2BD"),
  f("paperUnits", "BS"),
  f("plotRotation", "BS"),
  f("plotType", "BS"),
  f("windowMin", "2BD"),
  f("windowMax", "2BD"),
  f("plotViewName", "TV", { before: R2004 }),
  f("realWorldUnits", "BD"),
  f("drawingUnits", "BD"),
  f("styleSheet", "TV"),
  f("scaleType", "BS"),
  f("scaleFactor", "BD"),
  f("paperImageOrigin", "2BD"),
  f("shadePlotMode", "BS", { from: R2004 }),
  f("shadePlotResolution", "BS", { from: R2004 }),
  f("shadePlotDpi", "BS", { from: R2004 }),
  f("name", "TV"),
  f("tabOrder", "BL"),
  f("flags", "BS"),
  f("ucsOrigin", "3BD"),
  f("limitsMin", "2RD"),
  f("limitsMax", "2RD"),
  f("insertionBase", "3BD"),
  f("ucsXAxis", "3BD"),
  f("ucsYAxis", "3BD"),
  f("elevation", "BD"),
  f("ucsOrthoType", "BS"),
  f("extentsMin", "3BD"),
  f("extentsMax", "3BD"),
  // The layout stores a bitlong here even though the spec lists a raw long.
  f("viewportCount", "BL", { from: R2004 }),
  f("plotView", "H", { from: R2004 }),
  f("visualStyle", "H", { from: R2007 }),
  f("blockRecord", "H"),
  f("lastActiveViewport", "H"),
  f("baseUcs", "H"),
  f("namedUcs", "H"),
  f("viewports", "H", { from: R2004, count: (r) => num(r, "viewportCount") }),
);

/**
 * R2010 and later multileader styles (spec 20.4.87). The annotative bit precedes the
 * property-changed bit and an extra bit follows the bottom attachment (DXF group 298).
 */
export const MLEADERSTYLE_FIELDS = object(
  f("version", "BS", { from: R2010 }),
  f("contentType", "BS"),
  f("drawOrder", "BS"),
  f("leaderOrder", "BS"),
  f("maxPoints", "BL"),
  f("firstAngle", "BD"),
  f("secondAngle", "BD"),
  f("leaderType", "BS"),
  f("leaderColor", "CMC"),
  f("leaderLinetype", "H"),
  f("leaderLineweight", "BL"),
  f("landingEnabled", "B"),
  f("landingGap", "BD"),
  f("doglegEnabled", "B"),
  f("doglegLength", "BD"),
  f("description", "TV"),
  f("arrowhead", "H"),
  f("arrowSize", "BD"),
  f("textDefault", "TV"),
  f("textStyle", "H"),
  f("leftAttachment", "BS"),
  f("rightAttachment", "BS"),
  f("textAngleType", "BS"),
  f("textAlignment", "BS"),
  f("textColor", "CMC"),
  f("textHeight", "BD"),
  f("textFrame", "B"),
  f("alwaysAlignLeft", "B"),
  f("alignSpace", "BD"),
  f("block", "H"),
  f("blockColor", "CMC"),
  f("blockScale", "3BD"),
  f("blockScaleEnabled", "B"),
  f("blockRotation", "BD"),
  f("blockRotationEnabled", "B"),
  f("blockConnection", "BS"),
  f("scale", "BD"),
  f("annotative", "B"),
  f("propertyChanged", "B"),
  f("breakSize", "BD"),
  f("attachmentDirection", "BS", { from: R2010 }),
  f("topAttachment", "BS", { from: R2010 }),
  f("bottomAttachment", "BS", { from: R2010 }),
  f("extendToText", "B", { from: R2013 }),
);

/**
 * One leader line of a multileader (spec 20.4.86): its points from the arrowhead's tip, and the
 * properties of its own, which the line holds even when its override flags are 0.
 */
const LEADER_LINE: readonly Field[] = [
  f("pointCount", "BL"),
  f("points", "3BD", { count: (r) => num(r, "pointCount") }),
  f("breakCount", "BL"),
  {
    name: "breaks",
    type: [
      f("segment", "BL"),
      f("pairCount", "BL"),
      {
        name: "pairs",
        type: [f("start", "3BD"), f("end", "3BD")],
        count: (r) => num(r, "pairCount"),
      },
    ],
    count: (r) => num(r, "breakCount"),
  },
  f("index", "BL"),
  f("leaderType", "BS", { from: R2010 }),
  f("color", "CMC", { from: R2010 }),
  f("linetype", "H", { from: R2010 }),
  f("lineweight", "BL", { from: R2010 }),
  f("arrowSize", "BD", { from: R2010 }),
  f("arrowhead", "H", { from: R2010 }),
  f("overrides", "BL", { from: R2010 }),
];

/** A leader root of a multileader (spec 20.4.86): where its lines meet, and its landing. */
const LEADER_ROOT: readonly Field[] = [
  f("contentValid", "B"),
  f("unknownBit", "B"),
  f("connection", "3BD"),
  f("direction", "3BD"),
  f("breakCount", "BL"),
  {
    name: "breaks",
    type: [f("start", "3BD"), f("end", "3BD")],
    count: (r) => num(r, "breakCount"),
  },
  f("index", "BL"),
  f("landing", "BD"),
  f("lineCount", "BL"),
  { name: "lines", type: LEADER_LINE, count: (r) => num(r, "lineCount") },
  f("attachmentDirection", "BS", { from: R2010 }),
];

const hasText = is("hasText", 1);
const hasBlock = (r: Rec): boolean => num(r, "hasText") === 0 && num(r, "hasBlock") === 1;

/**
 * The content of a multileader (spec 20.4.86, MLeaderAnnotContext), as the entity holds it: its
 * leader roots, its sizes, and a text or a block. Inside the entity it has no header of a context
 * object and no scale.
 */
const LEADER_CONTEXT: readonly Field[] = [
  f("rootCount", "BL"),
  { name: "roots", type: LEADER_ROOT, count: (r) => num(r, "rootCount") },
  f("scale", "BD"),
  f("contentBase", "3BD"),
  f("textHeight", "BD"),
  f("arrowSize", "BD"),
  f("landingGap", "BD"),
  f("leftAttachment", "BS"),
  f("rightAttachment", "BS"),
  f("textAlign", "BS"),
  f("attachmentType", "BS"),
  f("hasText", "B"),
  f("text", "TV", { when: hasText }),
  f("normal", "3BD", { when: hasText }),
  f("textStyle", "H", { when: hasText }),
  f("location", "3BD", { when: hasText }),
  f("direction", "3BD", { when: hasText }),
  f("rotation", "BD", { when: hasText }),
  f("boundaryWidth", "BD", { when: hasText }),
  f("boundaryHeight", "BD", { when: hasText }),
  f("lineSpacingFactor", "BD", { when: hasText }),
  f("lineSpacingStyle", "BS", { when: hasText }),
  f("textColor", "CMC", { when: hasText }),
  f("alignment", "BS", { when: hasText }),
  f("flow", "BS", { when: hasText }),
  f("backgroundColor", "CMC", { when: hasText }),
  f("backgroundScale", "BD", { when: hasText }),
  f("backgroundTransparency", "BL", { when: hasText }),
  f("backgroundFill", "B", { when: hasText }),
  f("backgroundMask", "B", { when: hasText }),
  f("columnType", "BS", { when: hasText }),
  f("autoHeight", "B", { when: hasText }),
  f("columnWidth", "BD", { when: hasText }),
  f("columnGutter", "BD", { when: hasText }),
  f("columnFlowReversed", "B", { when: hasText }),
  f("columnSizeCount", "BL", { when: hasText }),
  f("columnSizes", "BD", { when: hasText, count: (r) => num(r, "columnSizeCount") }),
  f("wordBreak", "B", { when: hasText }),
  f("unknownBit", "B", { when: hasText }),
  f("hasBlock", "B", { when: is("hasText", 0) }),
  f("block", "H", { when: hasBlock }),
  f("blockNormal", "3BD", { when: hasBlock }),
  f("blockLocation", "3BD", { when: hasBlock }),
  f("blockScale", "3BD", { when: hasBlock }),
  f("blockRotation", "BD", { when: hasBlock }),
  f("blockColor", "CMC", { when: hasBlock }),
  f("blockMatrix", "BD", { when: hasBlock, count: () => 16 }),
  f("base", "3BD"),
  f("baseDirection", "3BD"),
  f("baseVertical", "3BD"),
  f("normalReversed", "B"),
  f("topAttachment", "BS", { from: R2010 }),
  f("bottomAttachment", "BS", { from: R2010 }),
];

/** A multileader (spec 20.4.48) has a zero bitlong after its annotative bit. */
export const MULTILEADER_FIELDS = entity(
  f("version", "BS", { from: R2010 }),
  { name: "context", type: LEADER_CONTEXT },
  f("style", "H"),
  f("overrides", "BL"),
  f("leaderType", "BS"),
  f("leaderColor", "CMC"),
  f("leaderLinetype", "H"),
  f("leaderLineweight", "BL"),
  f("landingEnabled", "B"),
  f("doglegEnabled", "B"),
  f("doglegLength", "BD"),
  f("arrowhead", "H"),
  f("arrowSize", "BD"),
  f("contentType", "BS"),
  f("textStyle", "H"),
  f("leftAttachment", "BS"),
  f("rightAttachment", "BS"),
  f("textAngleType", "BS"),
  f("textAlignment", "BS"),
  f("textColor", "CMC"),
  f("textFrame", "B"),
  f("block", "H"),
  f("blockColor", "CMC"),
  f("blockScale", "3BD"),
  f("blockRotation", "BD"),
  f("blockConnection", "BS"),
  f("annotative", "B"),
  // Before R2010 a list of arrowheads comes first (spec 20.4.48).
  f("arrowheadCount", "BL", { before: R2010 }),
  {
    name: "arrowheads",
    type: [f("isDefault", "B"), f("arrowhead", "H")],
    before: R2010,
    count: (r) => num(r, "arrowheadCount"),
  },
  // For a block in place of a note, read the attribute count, then each definition's handle,
  // value, index and width.
  f("unknownCount", "BL"),
  {
    name: "labels",
    type: [f("definition", "H"), f("text", "TV"), f("index", "BS"), f("width", "BD")],
    count: (r) => num(r, "unknownCount"),
  },
  f("textDirectionNegative", "B"),
  f("ipeAlign", "BS"),
  f("justification", "BS"),
  f("scale", "BD"),
  f("attachmentDirection", "BS", { from: R2010 }),
  f("topAttachment", "BS", { from: R2010 }),
  f("bottomAttachment", "BS", { from: R2010 }),
  f("extendToText", "B", { from: R2013 }),
);

/**
 * A raster image (spec 20.4.80): its lower-left corner, the vectors of one pixel along its bottom
 * and up its side, the pixels it states, its display flags, its clip and how it shows.
 */
export const IMAGE_FIELDS = entity(
  f("classVersion", "BL"),
  f("at", "3BD"),
  f("u", "3BD"),
  f("v", "3BD"),
  f("pixels", "2RD"),
  // Bit 0 shows the image, 1 shows it when not square to the screen, 2 clips it, 3 transparency.
  f("display", "BS"),
  f("clipOn", "B"),
  f("brightness", "RC"),
  f("contrast", "RC"),
  f("fade", "RC"),
  // 1 shows the image outside its clip: DXF group 290.
  f("clipMode", "B", { from: R2010 }),
  // 1 a rectangle by two corners, 2 a polygon.
  f("clipType", "BS"),
  f("clipCorners", "2RD", { when: is("clipType", 1), count: () => 2 }),
  f("clipCount", "BL", { when: (r) => num(r, "clipType") !== 1 }),
  f("clipPoints", "2RD", {
    when: (r) => num(r, "clipType") !== 1,
    count: (r) => num(r, "clipCount"),
  }),
  f("definition", "H"),
  f("reactor", "H"),
);

/** A wipeout uses the image layout with one clipped pixel and no definition or reactor. */
export const WIPEOUT_FIELDS = IMAGE_FIELDS;

/**
 * A PDF underlay stores a plane, corner, rotation, scales, flags, contrast, fade, a clip in page
 * inches and the definition handle.
 */
export const PDFUNDERLAY_FIELDS = entity(
  f("extrusion", "3BD"),
  f("at", "3BD"),
  f("rotation", "BD"),
  f("scaleX", "BD"),
  f("scaleY", "BD"),
  f("scaleZ", "BD"),
  // 1 clips it, 2 shows it, 4 monochrome, 8 adjusts for the background, 16 inverts the clip.
  f("flags", "RC"),
  f("contrast", "RC"),
  f("fade", "RC"),
  f("clipCount", "BL"),
  f("clip", "2RD", { count: (r) => num(r, "clipCount") }),
  f("definition", "H"),
);

/** The definition of a PDF's page an underlay shows: the file's path and the page's name. */
export const PDFDEFINITION_FIELDS = object(f("path", "TV"), f("page", "TV"));

/** The drawing's setting for wipeouts' frames, which the leading CAD app ignores. */
export const WIPEOUTVARIABLES_FIELDS = object(f("frame", "BS"));

/** A variable of the dictionary `AcDbVariableDictionary` (spec 20.4.74): its value is a text. */
export const DICTIONARYVAR_FIELDS = object(f("schema", "RC"), f("value", "TV"));

/**
 * A scale of the list a drawing offers, a SCALE of `ACAD_SCALELIST`: DXF group 70, its name, the
 * paper units that show the drawing units, and whether it is the unit scale (290). The ODA
 * converter's SCALE records of a drawing made for the purpose decode to the values of its DXF with
 * this layout and encode back to their bytes.
 */
export const SCALE_FIELDS = object(
  f("flags", "BS"),
  f("name", "TV"),
  f("paperUnits", "BD"),
  f("drawingUnits", "BD"),
  f("unitScale", "B"),
);

/** One of an edge's kinds: 1 a line, 2 a circular arc, 3 an elliptical arc, 4 a spline. */
const edgeIs =
  (...types: number[]) =>
  (r: Rec): boolean =>
    types.includes(num(r, "type"));

const isPolylinePath = (r: Rec): boolean => (num(r, "flags") & 2) !== 0;

/** Hatch path edge (spec 20.4.75). Only splines with fit points have tangents after the points. */
const HATCH_EDGE: readonly Field[] = [
  f("type", "RC"),
  f("start", "2RD", { when: edgeIs(1) }),
  f("end", "2RD", { when: edgeIs(1) }),
  f("center", "2RD", { when: edgeIs(2, 3) }),
  f("radius", "BD", { when: edgeIs(2) }),
  f("majorEnd", "2RD", { when: edgeIs(3) }),
  f("ratio", "BD", { when: edgeIs(3) }),
  f("startAngle", "BD", { when: edgeIs(2, 3) }),
  f("endAngle", "BD", { when: edgeIs(2, 3) }),
  f("counterclockwise", "B", { when: edgeIs(2, 3) }),
  f("degree", "BL", { when: edgeIs(4) }),
  f("rational", "B", { when: edgeIs(4) }),
  f("periodic", "B", { when: edgeIs(4) }),
  f("knotCount", "BL", { when: edgeIs(4) }),
  f("controlCount", "BL", { when: edgeIs(4) }),
  f("knots", "BD", { when: edgeIs(4), count: (r) => num(r, "knotCount") }),
  {
    name: "controls",
    type: [f("point", "2RD"), f("weight", "BD", { when: parentHas("rational") })],
    when: edgeIs(4),
    count: (r) => num(r, "controlCount"),
  },
  // From R2010 a spline edge holds its fit points and tangents too (spec 20.4.75).
  f("fitCount", "BL", { from: R2010, when: edgeIs(4) }),
  f("fitPoints", "2RD", { from: R2010, when: edgeIs(4), count: (r) => num(r, "fitCount") }),
  f("startTangent", "2RD", {
    from: R2010,
    when: (r) => edgeIs(4)(r) && num(r, "fitCount") > 0,
  }),
  f("endTangent", "2RD", { from: R2010, when: (r) => edgeIs(4)(r) && num(r, "fitCount") > 0 }),
];

/**
 * A path of a hatch (spec 20.4.75): its flags (DXF group 92), then a polyline's points and bulges
 * where flag 2 is set and edges otherwise, then the handles of what it bounds.
 */
const HATCH_PATH: readonly Field[] = [
  f("flags", "BL"),
  f("edgeCount", "BL", { when: (r) => !isPolylinePath(r) }),
  {
    name: "edges",
    type: HATCH_EDGE,
    when: (r) => !isPolylinePath(r),
    count: (r) => num(r, "edgeCount"),
  },
  f("bulged", "B", { when: isPolylinePath }),
  f("closed", "B", { when: isPolylinePath }),
  f("pointCount", "BL", { when: isPolylinePath }),
  {
    name: "points",
    type: [f("point", "2RD"), f("bulge", "BD", { when: parentHas("bulged") })],
    when: isPolylinePath,
    count: (r) => num(r, "pointCount"),
  },
  f("boundaryCount", "BL"),
  f("boundaries", "H", { count: (r) => num(r, "boundaryCount") }),
];

/** A line of a hatch's pattern (spec 20.4.75): its angle, a point it runs through and its dashes. */
const PATTERN_LINE: readonly Field[] = [
  f("angle", "BD"),
  f("through", "2BD"),
  f("offset", "2BD"),
  f("dashCount", "BS"),
  f("dashes", "BD", { count: (r) => num(r, "dashCount") }),
];

const patterned = is("solid", 0);

/**
 * An R2018 hatch (spec 20.4.75) holds its gradient with a BD and CMC per color, its plane, pattern
 * name, paths, style, pattern and seed points.
 */
export const HATCH_FIELDS = entity(
  f("gradient", "BL", { from: R2004 }),
  f("gradientReserved", "BL", { from: R2004 }),
  f("gradientAngle", "BD", { from: R2004 }),
  f("gradientShift", "BD", { from: R2004 }),
  f("gradientSingleColor", "BL", { from: R2004 }),
  f("gradientTint", "BD", { from: R2004 }),
  f("gradientColorCount", "BL", { from: R2004 }),
  {
    name: "gradientColors",
    type: [f("value", "BD"), f("color", "CMC")],
    count: (r) => num(r, "gradientColorCount"),
    from: R2004,
  },
  f("gradientName", "TV", { from: R2004 }),
  f("elevation", "BD"),
  f("extrusion", "3BD"),
  f("name", "TV"),
  f("solid", "B"),
  f("associative", "B"),
  f("pathCount", "BL"),
  { name: "paths", type: HATCH_PATH, count: (r) => num(r, "pathCount") },
  // 0 the parity of every loop, 1 the outermost, 2 the external alone: DXF group 75.
  f("style", "BS"),
  // 0 a pattern of the user's, 1 predefined, 2 custom: DXF group 76.
  f("patternType", "BS"),
  f("patternAngle", "BD", { when: patterned }),
  f("patternScale", "BD", { when: patterned }),
  f("patternDouble", "B", { when: patterned }),
  f("patternLineCount", "BS", { when: patterned }),
  {
    name: "patternLines",
    type: PATTERN_LINE,
    when: patterned,
    count: (r) => num(r, "patternLineCount"),
  },
  // The pixel size, where a path is derived from what it bounds: DXF group 47.
  f("pixelSize", "BD", {
    when: (r) => fieldOf.records(r, "paths")!.some((path) => (num(path, "flags") & 4) !== 0),
  }),
  f("seedCount", "BL"),
  f("seeds", "2RD", { count: (r) => num(r, "seedCount") }),
);

/** The definition of an image's file (spec 20.4.81): its pixels, its path and a pixel's size. */
export const IMAGEDEF_FIELDS = object(
  f("classVersion", "BL"),
  f("pixels", "2RD"),
  f("path", "TV"),
  f("loaded", "B"),
  // 0 none, 2 centimeters, 5 inches: DXF group 281.
  f("resolutionUnits", "RC"),
  f("pixelSize", "2RD"),
);

/** The reactor that ties an image to its definition (spec 20.4.82), owned by the image. */
export const IMAGEDEF_REACTOR_FIELDS = object(f("classVersion", "BL"));

/** The drawing's settings for images (spec 20.4.91): the frame, the quality and the units. */
export const RASTERVARIABLES_FIELDS = object(
  f("classVersion", "BL"),
  f("frame", "BS"),
  f("quality", "BS"),
  f("units", "BS"),
);

const nonzero = (name: string) => (r: Rec) => num(r, name) !== 0;
const counted = (name: string) => ({ count: (r: Rec) => num(r, name) });

/**
 * From R2007, bit 0 of the value flags omits the data (spec 20.4.99). Text stays in the data
 * stream as a byte count followed by zero-terminated UTF-16, as in FIELD (`./schemas.ts`).
 */
const holds =
  (...kinds: number[]) =>
  (r: Rec): boolean =>
    (num(r, "flags") & 1) === 0 && kinds.includes(num(r, "dataType"));

export const TABLE_VALUE: readonly Field[] = [
  f("flags", "BL"),
  f("dataType", "BL"),
  f("long", "BL", { when: holds(1) }),
  f("double", "BD", { when: holds(2) }),
  f("size", "BL", { when: holds(4, 8, 16, 32, 512) }),
  f("bytes", "RC", { when: holds(4, 8, 512), ...counted("size") }),
  f("point", "2RD", { when: holds(16) }),
  f("point3", "3RD", { when: holds(32) }),
  f("object", "H", { when: holds(64) }),
  f("unitType", "BL"),
  f("format", "TV"),
  f("valueString", "TV"),
];

/** Named values a cell, a row or a column may carry (spec 20.4.100). */
const CUSTOM_DATA: readonly Field[] = [
  f("count", "BL"),
  {
    name: "items",
    type: [f("name", "TV"), { name: "value", type: TABLE_VALUE }],
    ...counted("count"),
  },
];

/** How a cell's content is drawn, and which of it overrides its cell style (spec 20.4.101.3). */
const CONTENT_FORMAT: readonly Field[] = [
  f("overrides", "BL"),
  f("propertyFlags", "BL"),
  f("valueDataType", "BL"),
  f("valueUnitType", "BL"),
  f("valueFormat", "TV"),
  f("rotation", "BD"),
  f("blockScale", "BD"),
  f("alignment", "BL"),
  f("color", "CMC"),
  f("textStyle", "H"),
  f("textHeight", "BD"),
];

/** One border of a cell style (spec 20.4.101.4), whose fields follow a non-zero edge. */
const hasEdge = nonzero("edge");

const CELL_BORDER: readonly Field[] = [
  f("edge", "BL"),
  f("overrides", "BL", { when: hasEdge }),
  f("type", "BL", { when: hasEdge }),
  f("color", "CMC", { when: hasEdge }),
  f("lineweight", "BL", { when: hasEdge }),
  f("linetype", "H", { when: hasEdge }),
  f("invisible", "BL", { when: hasEdge }),
  f("spacing", "BD", { when: hasEdge }),
];

/** A cell style (spec 20.4.101.4): with its data flags 0, a type and nothing more. */
const hasData = nonzero("dataFlags");

export const CELL_STYLE: readonly Field[] = [
  f("type", "BL"),
  f("dataFlags", "BS"),
  f("overrides", "BL", { when: hasData }),
  f("mergeFlags", "BL", { when: hasData }),
  f("background", "CMC", { when: hasData }),
  f("contentLayout", "BL", { when: hasData }),
  { name: "format", type: CONTENT_FORMAT, when: hasData },
  f("marginFlags", "BS", { when: hasData }),
  // Its top, left, bottom and right margins, then the room between contents across and down.
  f("margins", "BD", {
    when: (r) => hasData(r) && (num(r, "marginFlags") & 1) === 1,
    count: () => 6,
  }),
  f("borderCount", "BL", { when: hasData }),
  { name: "borders", type: CELL_BORDER, when: hasData, ...counted("borderCount") },
];

/** A content of a cell (spec 20.4.97): a value, a field or a block, and its own format. */
const CELL_CONTENT: readonly Field[] = [
  f("type", "BL"),
  { name: "value", type: TABLE_VALUE, when: is("type", 1) },
  f("field", "H", { when: is("type", 2) }),
  f("block", "H", { when: is("type", 4) }),
  f("attributeCount", "BL"),
  {
    name: "attributes",
    type: [f("definition", "H"), f("value", "TV"), f("index", "BL")],
    ...counted("attributeCount"),
  },
  f("hasFormat", "BS"),
  { name: "format", type: CONTENT_FORMAT, when: nonzero("hasFormat") },
];

/**
 * Placement of content within a table cell (spec 20.4.98). The field described as a flag gives the
 * number of placements.
 */
const CONTENT_GEOMETRY: readonly Field[] = [
  f("topLeft", "3BD"),
  f("center", "3BD"),
  f("contentWidth", "BD"),
  f("contentHeight", "BD"),
  f("width", "BD"),
  f("height", "BD"),
  f("flags", "BL"),
];

const hasGeometry = nonzero("hasGeometry");

/** A cell of a table's content (spec 20.4.97). */
const TABLE_CELL: readonly Field[] = [
  f("state", "BL"),
  f("tooltip", "TV"),
  f("customData", "BL"),
  { name: "custom", type: CUSTOM_DATA },
  f("hasLink", "BL"),
  f("link", "H", { when: nonzero("hasLink") }),
  f("linkRows", "BL", { when: nonzero("hasLink") }),
  f("linkColumns", "BL", { when: nonzero("hasLink") }),
  f("linkUnknown", "BL", { when: nonzero("hasLink") }),
  f("contentCount", "BL"),
  { name: "contents", type: CELL_CONTENT, ...counted("contentCount") },
  { name: "style", type: CELL_STYLE },
  f("styleId", "BL"),
  f("hasGeometry", "BL"),
  f("geometryKind", "BL", { when: hasGeometry }),
  f("neededWidth", "BD", { when: hasGeometry }),
  f("neededHeight", "BD", { when: hasGeometry }),
  f("geometryCount", "BL", { when: hasGeometry }),
  f("geometryOwner", "H", { when: hasGeometry }),
  {
    name: "geometry",
    type: CONTENT_GEOMETRY,
    when: hasGeometry,
    ...counted("geometryCount"),
  },
];

/** A column of a table's content (spec 20.4.97). */
const TABLE_COLUMN: readonly Field[] = [
  f("name", "TV"),
  f("customData", "BL"),
  { name: "custom", type: CUSTOM_DATA },
  { name: "style", type: CELL_STYLE },
  f("styleId", "BL"),
  f("width", "BD"),
];

/** A row of a table's content (spec 20.4.97): its cells, then its cell style, which says its kind. */
const TABLE_ROW: readonly Field[] = [
  f("cellCount", "BL"),
  { name: "cells", type: TABLE_CELL, ...counted("cellCount") },
  f("customData", "BL"),
  { name: "custom", type: CUSTOM_DATA },
  { name: "style", type: CELL_STYLE },
  f("styleId", "BL"),
  f("height", "BD"),
];

/** A table's content (spec 20.4.97), as the R24 table holds it, without an object's head. */
const TABLE_CONTENT: readonly Field[] = [
  f("name", "TV"),
  f("description", "TV"),
  f("columnCount", "BL"),
  { name: "columns", type: TABLE_COLUMN, ...counted("columnCount") },
  f("rowCount", "BL"),
  { name: "rows", type: TABLE_ROW, ...counted("rowCount") },
  f("fieldCount", "BL"),
  f("fields", "H", counted("fieldCount")),
  { name: "style", type: CELL_STYLE },
  f("mergedCount", "BL"),
  {
    name: "merged",
    type: [f("top", "BL"), f("left", "BL"), f("bottom", "BL"), f("right", "BL")],
    ...counted("mergedCount"),
  },
  f("tableStyle", "H"),
];

const hasBreaks = nonzero("hasBreaks");

/**
 * A table starts with the fields it inherits from an insert (spec 20.4.96 and 20.4.96.2, R24 and
 * later). A bitlong follows the three unknown R2010 fields.
 */
export const ACAD_TABLE_FIELDS = entity(
  ...INSERT_FIELDS.slice(entity().length),
  f("unknownChar", "RC"),
  f("unknownHandle", "H"),
  f("unknownLong", "BL"),
  f("unknownBit2010", "B", { from: R2010, before: R2013 }),
  f("unknownLong2013", "BL", { from: R2013 }),
  { name: "content", type: TABLE_CONTENT },
  f("unknownShort", "BS"),
  f("direction", "3BD"),
  f("hasBreaks", "BL"),
  f("breakOptions", "BL", { when: hasBreaks }),
  f("breakFlow", "BL", { when: hasBreaks }),
  f("breakSpacing", "BD", { when: hasBreaks }),
  f("breakFlags1", "BL", { when: hasBreaks }),
  f("breakFlags2", "BL", { when: hasBreaks }),
  f("breakHeightCount", "BL", { when: hasBreaks }),
  {
    name: "breakHeights",
    type: [f("at", "3BD"), f("height", "BD"), f("flags", "BL")],
    when: hasBreaks,
    ...counted("breakHeightCount"),
  },
  f("rangeCount", "BL"),
  {
    name: "ranges",
    type: [f("at", "3BD"), f("start", "BL"), f("end", "BL")],
    ...counted("rangeCount"),
  },
);

/** A cell style of a table style, with its number, its class and its name (spec 20.4.101.2). */
const NAMED_CELL_STYLE: readonly Field[] = [
  { name: "style", type: CELL_STYLE },
  f("id", "BL"),
  f("class", "BL"),
  f("name", "TV"),
];

/**
 * In an R24 table style (spec 20.4.101.2), each cell style after the table's own repeats its
 * number at the start.
 */
export const TABLESTYLE_FIELDS = object(
  f("unknownChar", "RC"),
  f("description", "TV"),
  f("unknownLong", "BL"),
  f("nextStyleId", "BL"),
  f("unknownOwned", "H"),
  { name: "table", type: NAMED_CELL_STYLE },
  f("styleCount", "BL"),
  { name: "styles", type: [f("lead", "BL"), ...NAMED_CELL_STYLE], ...counted("styleCount") },
);

/** Layouts of class-based objects by class name. */
export const FIELDS_BY_CLASS: FieldsByClass = {
  MLEADERSTYLE: MLEADERSTYLE_FIELDS,
  MULTILEADER: MULTILEADER_FIELDS,
  IMAGE: IMAGE_FIELDS,
  IMAGEDEF: IMAGEDEF_FIELDS,
  IMAGEDEF_REACTOR: IMAGEDEF_REACTOR_FIELDS,
  RASTERVARIABLES: RASTERVARIABLES_FIELDS,
  LARGE_RADIAL_DIMENSION: LARGE_RADIAL_DIMENSION_FIELDS,
  WIPEOUT: WIPEOUT_FIELDS,
  WIPEOUTVARIABLES: WIPEOUTVARIABLES_FIELDS,
  PDFUNDERLAY: PDFUNDERLAY_FIELDS,
  PDFDEFINITION: PDFDEFINITION_FIELDS,
  DICTIONARYVAR: DICTIONARYVAR_FIELDS,
  SCALE: SCALE_FIELDS,
  ARC_DIMENSION: ARC_DIMENSION_FIELDS,
  ACAD_TABLE: ACAD_TABLE_FIELDS,
  TABLESTYLE: TABLESTYLE_FIELDS,
};

/** Layouts by fixed object type. */
export const FIELDS_BY_TYPE: FieldsByType = {
  [TYPE.TEXT]: TEXT_FIELDS,
  [TYPE.ATTRIB]: ATTRIB_FIELDS,
  [TYPE.ATTDEF]: ATTDEF_FIELDS,
  [TYPE.SEQEND]: SEQEND_FIELDS,
  [TYPE.INSERT]: INSERT_FIELDS,
  [TYPE.ARC]: ARC_FIELDS,
  [TYPE.CIRCLE]: CIRCLE_FIELDS,
  [TYPE.POINT]: POINT_FIELDS,
  [TYPE.LINE]: LINE_FIELDS,
  [TYPE.DIMENSION_ORDINATE]: DIMENSION_ORDINATE_FIELDS,
  [TYPE.DIMENSION_LINEAR]: DIMENSION_LINEAR_FIELDS,
  [TYPE.DIMENSION_ALIGNED]: DIMENSION_ALIGNED_FIELDS,
  [TYPE.DIMENSION_ANG3PT]: DIMENSION_ANG3PT_FIELDS,
  [TYPE.DIMENSION_ANG2LN]: DIMENSION_ANG2LN_FIELDS,
  [TYPE.DIMENSION_RADIUS]: DIMENSION_RADIUS_FIELDS,
  [TYPE.DIMENSION_DIAMETER]: DIMENSION_DIAMETER_FIELDS,
  [TYPE.SOLID]: SOLID_FIELDS,
  [TYPE.ELLIPSE]: ELLIPSE_FIELDS,
  [TYPE.SPLINE]: SPLINE_FIELDS,
  [TYPE.MTEXT]: MTEXT_FIELDS,
  [TYPE.LWPOLYLINE]: LWPOLYLINE_FIELDS,
  [TYPE.HATCH]: HATCH_FIELDS,
  [TYPE.VIEWPORT]: VIEWPORT_FIELDS,
  [TYPE.LAYOUT]: LAYOUT_FIELDS,
  [TYPE.DICTIONARY]: DICTIONARY_FIELDS,
  [TYPE.BLOCK_CONTROL]: BLOCK_CONTROL_FIELDS,
  [TYPE.BLOCK_HEADER]: BLOCK_HEADER_FIELDS,
  [TYPE.LAYER_CONTROL]: LAYER_CONTROL_FIELDS,
  [TYPE.LAYER]: LAYER_FIELDS,
  [TYPE.STYLE_CONTROL]: STYLE_CONTROL_FIELDS,
  [TYPE.STYLE]: STYLE_FIELDS,
  [TYPE.LTYPE_CONTROL]: LTYPE_CONTROL_FIELDS,
  [TYPE.LTYPE]: LTYPE_FIELDS,
  [TYPE.VIEW_CONTROL]: VIEW_CONTROL_FIELDS,
  [TYPE.UCS_CONTROL]: UCS_CONTROL_FIELDS,
  [TYPE.VPORT_CONTROL]: VPORT_CONTROL_FIELDS,
  [TYPE.VPORT]: VPORT_FIELDS,
  [TYPE.APPID_CONTROL]: APPID_CONTROL_FIELDS,
  [TYPE.APPID]: APPID_FIELDS,
  [TYPE.DIMSTYLE_CONTROL]: DIMSTYLE_CONTROL_FIELDS,
  [TYPE.DIMSTYLE]: DIMSTYLE_FIELDS,
};
