// A drawing's settings: the header variables a CAD standard sets for whoever opens the drawing in
// the leading CAD app, such as the units it shows a length or an angle in and the current styles.
// None of them changes what tsdraft draws, and the values that would are refused.

import { isBoolean, isNumber, isPlainRecord, isString } from "./guards.ts";
import { isOneOf, shown, sizeProblem } from "./rules.ts";

/** How the leading CAD app shows a length, `$LUNITS`, in the order of its codes from 1. */
export const SETTINGS_LENGTH_UNITS = [
  "scientific",
  "decimal",
  "engineering",
  "architectural",
  "fractional",
] as const;

/** How the leading CAD app shows an angle, `$AUNITS`, in the order of its codes from 0. */
export const SETTINGS_ANGLE_UNITS = [
  "degrees",
  "degrees-minutes-seconds",
  "grads",
  "radians",
  "surveyors",
] as const;

/** A number of decimals the leading CAD app shows, from 0 to 8. */
export type SettingsPrecision = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

/**
 * What the leading CAD app sets up for whoever opens the drawing, as a CAD standard gives it: how
 * it shows lengths and angles, the styles new text and dimensions take, and a few switches of its
 * display. Each is a header variable, named beside it, and each left out is left as the leading CAD
 * app's default. R2018 only.
 *
 * None changes what tsdraft draws: the values that would, such as a fill mode that leaves fills
 * hollow, are refused.
 *
 * ```ts
 * { lengthUnits: "decimal", lengthPrecision: 4, angleUnits: "surveyors", anglePrecision: 4 }
 * ```
 */
export interface DrawingSettings {
  /** How a length is shown, `$LUNITS`. */
  readonly lengthUnits?: (typeof SETTINGS_LENGTH_UNITS)[number];
  /** The decimals of a length, `$LUPREC`, from 0 to 8. */
  readonly lengthPrecision?: SettingsPrecision;
  /** How an angle is shown, `$AUNITS`: `"surveyors"` shows a bearing, such as `N 45d0'0" E`. */
  readonly angleUnits?: (typeof SETTINGS_ANGLE_UNITS)[number];
  /** The decimals of an angle, `$AUPREC`, from 0 to 8. */
  readonly anglePrecision?: SettingsPrecision;
  /**
   * The direction an angle the user types is measured from, `$ANGBASE`, in degrees counterclockwise
   * from the X axis, from 0 up to 360. tsdraft's own angles are always from the X axis.
   */
  readonly angleBase?: number;
  /** Which way an angle the user types turns, `$ANGDIR`. tsdraft's own turn counterclockwise. */
  readonly angleDirection?: "counterclockwise" | "clockwise";
  /** Whether a new polyline's linetype runs on through its vertices, `$PLINEGEN`. */
  readonly polylineLinetypeGeneration?: boolean;
  /** Whether the leading CAD app shows lineweights on screen, `$LWDISPLAY`. A plot always has them. */
  readonly showLineweights?: boolean;
  /**
   * Whether a viewport's linetypes are scaled to the paper, `$PSLTSCALE`: true, the default, gives
   * a dash the same length on every sheet whatever the view's scale, and false scales it with
   * the view. `toSVG` and `toPDF` draw a sheet's viewports either way.
   */
  readonly paperLinetypeScale?: boolean;
  /** The linetype scale of each new object, `$CELTSCALE`, greater than 0. */
  readonly newLinetypeScale?: number;
  /** The text style of new text, `$TEXTSTYLE`: `"Standard"` or a text style of the drawing. */
  readonly textStyle?: string;
  /** The height of new text, `$TEXTSIZE`, greater than 0. */
  readonly textHeight?: number;
  /**
   * The dimension style of new dimensions, `$DIMSTYLE`: a dimension style of the drawing. The
   * header's dimension variables are then the style's, so it is not shown as overridden.
   */
  readonly dimensionStyle?: string;
  /** Whether a mirrored text is mirrored too, `$MIRRTEXT`, or kept reading. */
  readonly mirrorText?: boolean;
  /** Fills are shown filled, `$FILLMODE` 1: the only value, since tsdraft draws them filled. */
  readonly fill?: true;
  /**
   * Which attributes are shown, `$ATTMODE`: `"normal"`, as each is set, or `"all"`. Off is
   * refused, since tsdraft draws them.
   */
  readonly attributeDisplay?: "normal" | "all";
  /**
   * An xref's layers keep this drawing's settings for them, `$VISRETAIN` 1: the only value,
   * since a viewport's frozen layers of an xref need it.
   */
  readonly retainXrefLayers?: true;
  /** Names may be long, `$EXTNAMES` 1: the only value, since tsdraft writes names past 31 characters. */
  readonly extendedNames?: true;
  /** Whether the drawing saves the picture of an object of another program, `$PROXYGRAPHICS`. */
  readonly proxyGraphics?: boolean;
  /**
   * The linetype a new object takes, `$CELTYPE`: `"ByLayer"`, its layer's, or `"Continuous"`,
   * tsdraft's own unless given.
   */
  readonly currentLinetype?: "ByLayer" | "Continuous";
}

/** Every key of the settings, in the order the writers write them. */
export const SETTINGS_KEYS = [
  "lengthUnits",
  "lengthPrecision",
  "angleUnits",
  "anglePrecision",
  "angleBase",
  "angleDirection",
  "polylineLinetypeGeneration",
  "showLineweights",
  "paperLinetypeScale",
  "newLinetypeScale",
  "textStyle",
  "textHeight",
  "dimensionStyle",
  "mirrorText",
  "fill",
  "attributeDisplay",
  "retainXrefLayers",
  "extendedNames",
  "proxyGraphics",
  "currentLinetype",
] as const satisfies readonly (keyof DrawingSettings)[];

/** What each value of a setting must be, by its key, for a message. */
const SETTING_VALUES: Readonly<Record<keyof DrawingSettings, string>> = {
  lengthUnits: `one of ${SETTINGS_LENGTH_UNITS.map((u) => JSON.stringify(u)).join(", ")}`,
  lengthPrecision: "a whole number from 0 to 8",
  angleUnits: `one of ${SETTINGS_ANGLE_UNITS.map((u) => JSON.stringify(u)).join(", ")}`,
  anglePrecision: "a whole number from 0 to 8",
  angleBase: "a number of degrees from 0 up to 360",
  angleDirection: '"counterclockwise" or "clockwise"',
  polylineLinetypeGeneration: "true or false",
  showLineweights: "true or false",
  paperLinetypeScale: "true or false",
  newLinetypeScale: "a number greater than 0",
  textStyle: "the name of a text style",
  textHeight: "a number greater than 0",
  dimensionStyle: "the name of a dimension style",
  mirrorText: "true or false",
  fill: "true: tsdraft draws fills filled, so the leading CAD app must show them so",
  attributeDisplay:
    '"normal" or "all": tsdraft draws each attribute, so the leading CAD app must show them',
  retainXrefLayers:
    "true: a viewport's frozen layers of an xref are kept only while the drawing keeps its own settings for them",
  extendedNames: "true: tsdraft writes names longer than 31 characters",
  proxyGraphics: "true or false",
  currentLinetype: '"ByLayer" or "Continuous"',
};

/** True for a whole number of decimals from 0 to 8. */
function isPrecision(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= 8;
}

/** True for a size greater than 0 that the writers can write. */
function positive(value: number): boolean {
  return Number.isFinite(value) && sizeProblem(value) === undefined;
}

/** The settings as given, each of any type. */
interface GivenSettings {
  readonly lengthUnits?: unknown;
  readonly lengthPrecision?: unknown;
  readonly angleUnits?: unknown;
  readonly anglePrecision?: unknown;
  readonly angleBase?: unknown;
  readonly angleDirection?: unknown;
  readonly polylineLinetypeGeneration?: unknown;
  readonly showLineweights?: unknown;
  readonly paperLinetypeScale?: unknown;
  readonly newLinetypeScale?: unknown;
  readonly textStyle?: unknown;
  readonly textHeight?: unknown;
  readonly dimensionStyle?: unknown;
  readonly mirrorText?: unknown;
  readonly fill?: unknown;
  readonly attributeDisplay?: unknown;
  readonly retainXrefLayers?: unknown;
  readonly extendedNames?: unknown;
  readonly proxyGraphics?: unknown;
  readonly currentLinetype?: unknown;
}

/** True when the value given for `key` is what the setting takes. */
function settingFits(given: GivenSettings, key: keyof DrawingSettings): boolean {
  const value = given[key];

  switch (key) {
    case "lengthUnits":
      return isOneOf(SETTINGS_LENGTH_UNITS, value);
    case "angleUnits":
      return isOneOf(SETTINGS_ANGLE_UNITS, value);
    case "lengthPrecision":
    case "anglePrecision":
      return isNumber(value) && isPrecision(value);
    case "angleBase":
      return isNumber(value) && value >= 0 && value < 360;
    case "angleDirection":
      return value === "counterclockwise" || value === "clockwise";
    case "newLinetypeScale":
    case "textHeight":
      return isNumber(value) && positive(value);
    case "textStyle":
    case "dimensionStyle":
      return isString(value);
    case "fill":
    case "retainXrefLayers":
    case "extendedNames":
      return value === true;
    case "attributeDisplay":
      return value === "normal" || value === "all";
    case "currentLinetype":
      return value === "ByLayer" || value === "Continuous";
    case "polylineLinetypeGeneration":
    case "showLineweights":
    case "paperLinetypeScale":
    case "mirrorText":
    case "proxyGraphics":
      return isBoolean(value);
  }
}

/**
 * What is wrong with a drawing's settings, of any shape, or an empty list: a key that is no
 * setting, and a value of the wrong type or outside its range. Whether the drawing has the styles
 * they name is the caller's to check, since it depends on the drawing.
 */
export function settingsProblems(drawing: { readonly settings?: unknown }): string[] {
  const settings = drawing.settings;

  if (!isPlainRecord(settings)) return ["settings must be an object of the drawing's settings"];
  const problems: string[] = [];

  for (const key of Object.keys(settings)) {
    if (!isOneOf(SETTINGS_KEYS, key)) {
      problems.push(
        `settings has no setting ${shown(key)}. The settings are ${SETTINGS_KEYS.join(", ")}`,
      );
      continue;
    }

    const value = settings[key];

    if (value !== undefined && !settingFits(settings, key)) {
      problems.push(`settings.${key} must be ${SETTING_VALUES[key]}, not ${shown(value)}`);
    }
  }

  return problems;
}

/**
 * A setting as the header of a DXF holds it: the variable, its group code and its value. A style
 * is held by its name, and an angle in degrees.
 */
export interface HeaderValue {
  readonly name: string;
  readonly code: number;
  readonly value: string | number;
}

/** `$ATTMODE` for each attribute display a drawing may set. */
const ATTRIBUTE_MODES = { normal: 1, all: 2 } as const;

/**
 * The header variables the settings give, in the order the DXF writes them, but for `$VISRETAIN`,
 * which the writer also writes for a drawing with xrefs, and the dimension style, which it writes
 * with the style's variables. A boolean is 1 or 0.
 */
export function headerValues(settings: DrawingSettings): HeaderValue[] {
  const s = settings;

  const flag = (on: boolean | undefined): number | undefined =>
    on === undefined ? undefined : on ? 1 : 0;

  const out: HeaderValue[] = [];

  const add = (name: string, code: number, value: string | number | undefined) => {
    if (value !== undefined) out.push({ name, code, value });
  };

  add("$LUNITS", 70, s.lengthUnits && SETTINGS_LENGTH_UNITS.indexOf(s.lengthUnits) + 1);
  add("$LUPREC", 70, s.lengthPrecision);
  add("$AUNITS", 70, s.angleUnits && SETTINGS_ANGLE_UNITS.indexOf(s.angleUnits));
  add("$AUPREC", 70, s.anglePrecision);
  add("$ANGBASE", 50, s.angleBase);
  add("$ANGDIR", 70, s.angleDirection && flag(s.angleDirection === "clockwise"));
  add("$PLINEGEN", 70, flag(s.polylineLinetypeGeneration));
  add("$LWDISPLAY", 290, flag(s.showLineweights));
  add("$PSLTSCALE", 70, flag(s.paperLinetypeScale));
  add("$CELTSCALE", 40, s.newLinetypeScale);
  add("$TEXTSTYLE", 7, s.textStyle);
  add("$TEXTSIZE", 40, s.textHeight);
  add("$MIRRTEXT", 70, flag(s.mirrorText));
  add("$FILLMODE", 70, flag(s.fill));
  add("$ATTMODE", 70, s.attributeDisplay && ATTRIBUTE_MODES[s.attributeDisplay]);
  add("$EXTNAMES", 290, flag(s.extendedNames));
  add("$PROXYGRAPHICS", 70, flag(s.proxyGraphics));
  add("$CELTYPE", 6, s.currentLinetype);

  return out;
}
