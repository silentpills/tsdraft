// The shape of a `Drawing` as plain data: the fields of each object and the type of each field.
// `fromJSON` checks all of it. `lint` checks what its rules need to read a drawing, and leaves a
// field to the rule that reports it.
import type {
  AlignedDimension,
  Arc,
  ParagraphAttributeDefinition,
  TextAttributeDefinition,
  Block,
  Circle,
  ControlSpline,
  DimensionStyle,
  Ellipse,
  FitSpline,
  Drawing,
  Entity,
  Hatch,
  AttributePlacement,
  HatchEdge,
  HatchEdgeLoop,
  HatchPolylineLoop,
  HatchPattern,
  Image,
  Underlay,
  Insert,
  Layer,
  Layout,
  SheetLink,
  Leader,
  LeaderStyle,
  Table,
  TableStyle,
  Line,
  LinearDimension,
  RadiusDimension,
  DiameterDimension,
  JoggedRadiusDimension,
  AngularDimension,
  ArcLengthDimension,
  OrdinateDimension,
  Linetype,
  LinetypeGlyph,
  LinetypeText,
  Paragraph,
  PatternLine,
  Point,
  PointEntity,
  Polyline,
  Text,
  TextStyle,
  Viewport,
  Wipeout,
  Xref,
} from "./drawing.ts";
import { shown, XREF_REFUSED_FIELDS, xrefFieldProblem } from "./rules.ts";
import { isBoolean, isNumber, isPlainRecord, isRecord, isString } from "./guards.ts";

/**
 * Adds what is wrong with `value`, which is at the path `at` in the drawing, to `problems`. A
 * field nobody knows goes to `extra` when one is given, since `lint` still reads an object
 * that has one.
 */
export type Check = (value: unknown, at: string, problems: string[], extra?: string[]) => void;

/** Adds what is wrong with the fields of a plain object, which is at the path `at`. */
type FieldsCheck = (
  value: Readonly<Record<string, unknown>>,
  at: string,
  problems: string[],
  extra?: string[],
) => void;

/** The check of each field of an object, by the field's name. */
interface CheckTable {
  readonly [field: string]: Check;
}

type OptionalKeys<T> = { [K in keyof T]-?: object extends Pick<T, K> ? K : never }[keyof T];

type Checks<T, K extends keyof T> = { readonly [F in K]-?: Check };

export const PLAIN_OBJECT = "must be a plain object, with no getter, setter or hidden field";

/** What is wrong with an entity whose kind tsdraft does not know, given every kind it knows. */
function unknownKindProblem(kind: unknown, kinds: readonly string[]): string {
  return `unknown entity kind ${shown(kind)}. An entity's kind is ${kinds
    .map(shown)
    .join(", ")
    .replace(/, ([^,]*)$/, " or $1")}`;
}

/**
 * What is wrong with `value` as an array of plain data, or undefined: it must be an array with
 * the methods of `Array`, each index its own plain value, and no key but its indexes. Stopping
 * at the first empty slot keeps an array that is all slots, such as `new Array(1e9)`, cheap to
 * refuse. No item is read.
 */
function plainArrayProblem(value: unknown, at: string): string | undefined {
  if (!Array.isArray(value) || !(value instanceof Array)) return `${at} must be an array`;

  for (let i = 0; i < value.length; i++) {
    const item = Object.getOwnPropertyDescriptor(value, i);

    if (!item) return slotProblem(at, i);

    if (!("value" in item)) return `${at}[${i}] must be a plain value, not a getter or setter`;
  }

  // Its indexes and `length` are all the keys a plain array has.
  return Reflect.ownKeys(value).length === value.length + 1
    ? undefined
    : `${at} must have no key but its indexes`;
}

/** What is wrong with `value` as an array with the methods of `Array`, whatever it holds. */
export function arrayProblem(value: unknown, at: string): string | undefined {
  return Array.isArray(value) && value instanceof Array ? undefined : `${at} must be an array`;
}

/** A pair of finite coordinates with no extra keys or indexed getters. */
export function isFinitePoint(value: unknown): value is Point {
  if (!Array.isArray(value) || value.length !== 2 || Reflect.ownKeys(value).length !== 3)
    return false;

  for (let i = 0; i < 2; i++) {
    const item = Object.getOwnPropertyDescriptor(value, i);

    if (!item || !("value" in item) || !Number.isFinite(item.value)) return false;
  }

  return true;
}

/**
 * An array of length 2 whose two indexed slots hold finite numbers as plain values, whatever other
 * keys it has. It reads three fields, never all the keys, so a walk can read a point that many
 * places share at a constant cost.
 */
export function isFinitePair(value: unknown): value is Point {
  if (!Array.isArray(value) || value.length !== 2) return false;

  for (let i = 0; i < 2; i++) {
    const item = Object.getOwnPropertyDescriptor(value, i);

    if (!item || !("value" in item) || !Number.isFinite(item.value)) return false;
  }

  return true;
}

/**
 * Whether an image's or an underlay's clip can be drawn: absent, or a plain array of two points or
 * more. Many entities may share one list, so a call that passes `checked` reads each list once and
 * keeps the answer, `false` included.
 */
export function drawableClip(clip: unknown, checked?: WeakMap<object, boolean>): boolean {
  if (clip === undefined) return true;

  if (!Array.isArray(clip) || clip.length < 2) return false;
  const known = checked?.get(clip);

  if (known !== undefined) return known;
  let sound = Reflect.ownKeys(clip).length === clip.length + 1;

  for (let i = 0; sound && i < clip.length; i++) {
    const item = Object.getOwnPropertyDescriptor(clip, i);
    sound = item !== undefined && "value" in item && isFinitePoint(item.value);
  }

  checked?.set(clip, sound);

  return sound;
}

/**
 * The longest string V8 hashes by its characters. It hashes a longer one by its length alone, so
 * a `Map` keyed by many long strings of one length compares each it looks up with all the others.
 */
export const KEYED = 16_383;

/**
 * Values by strings, which stays fast for strings longer than `KEYED`. It keys each of those by
 * its length and 80 of its characters from its start, its middle and its end, and keeps one
 * string for each such key, which a string looked up is compared with. So a long string it does
 * not keep is one it never held, or one that took the place of another that agrees with it at
 * those characters, which `clashes` says, and a walk pays for reading such a one again.
 */
export class Strings<T> {
  readonly #short = new Map<string, T>();
  readonly #long = new Map<string, readonly [string, T]>();

  get(key: string): T | undefined {
    if (key.length <= KEYED) return this.#short.get(key);
    const kept = this.#long.get(sampled(key));

    return kept !== undefined && kept[0] === key ? kept[1] : undefined;
  }

  set(key: string, value: T): void {
    if (key.length <= KEYED) this.#short.set(key, value);
    else this.#long.set(sampled(key), [key, value]);
  }

  /** True for a string longer than `KEYED` whose place another string holds. */
  clashes(key: string): boolean {
    if (key.length <= KEYED) return false;
    const kept = this.#long.get(sampled(key));

    return kept !== undefined && kept[0] !== key;
  }
}

/** A short key for a long string: its length and 80 of its characters. */
function sampled(key: string): string {
  const middle = Math.floor(key.length / 2);

  return `${key.length}:${key.slice(0, 24)}${key.slice(middle - 16, middle + 16)}${key.slice(-24)}`;
}

/** What is wrong with the array at `at`, which has no item at `index`. */
export function slotProblem(at: string, index: number): string {
  return `${at} has no item at index ${index}. An array cannot have empty slots`;
}

/**
 * The items of a list up to its first empty slot, where `lint` stops it, or none when it is not
 * a list. A list with no empty slot is given itself, so `callOf` finds its calls.
 */
export function filled<T>(list: readonly T[] | undefined): readonly T[];
export function filled(list: unknown): readonly unknown[];
export function filled(list: unknown): readonly unknown[] {
  if (arrayProblem(list, "") !== undefined) return [];
  // SAFETY: arrayProblem found it an Array.
  const items = list as readonly unknown[];

  for (let i = 0; i < items.length; i++) {
    if (items[i] === undefined && !(i in items)) return items.slice(0, i);
  }

  return items;
}

/**
 * How many letters must be changed, added, dropped or swapped with the next to make one word
 * of the other.
 */
function distance(a: string, b: string): number {
  let before: number[] = [];
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);

  for (let i = 1; i <= a.length; i++) {
    const next = [i];

    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(
        next[j - 1]! + 1,
        row[j]! + 1,
        row[j - 1]! + Number(a[i - 1] !== b[j - 1]),
      );

      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        next[j] = Math.min(next[j]!, before[j - 2]! + 1);
      }
    }

    before = row;
    row = next;
  }

  return row[b.length]!;
}

/** Every field some object of a drawing has, in lower case, filled as the tables are made. */
const EVERY_FIELD = new Set<string>();

/**
 * True when `short` shortens `long`: its letters are in `long` in their order, and the two
 * start with one letter or end alike, as `ltype` and `weight` do for `linetype` and
 * `lineweight`.
 */
function shortens(short: string, long: string): boolean {
  if (short.length < 4 || (short[0] !== long[0] && !long.endsWith(short))) return false;
  let at = 0;

  for (const letter of long) if (letter === short[at]) at++;

  return at === short.length;
}

/** The one item of `found`, or undefined when it has none or several. */
const only = (found: readonly string[]): string | undefined =>
  found.length === 1 ? found[0] : undefined;

/**
 * The one field of `known` that `key` is most likely meant for, or undefined. In order: the
 * field it is but for its capitals or a final `s`; none, when it is a field of another kind of
 * object, which is not a slip of the pen; the field one letter from it, or the field it
 * shortens, and none when those are two fields; the field two letters from it, when both have
 * more than four.
 */
export function meant(key: string, known: readonly string[]): string | undefined {
  const typed = key.toLowerCase();
  const named = known.map((name): [string, string] => [name, name.toLowerCase()]);

  const same = named.find(
    ([, name]) => name === typed || name === `${typed}s` || `${name}s` === typed,
  );

  if (same) return same[0];

  if (EVERY_FIELD.has(typed)) return undefined;

  // Two words whose lengths differ by more than `letters` are further apart, which spares a long
  // key the comparison with each field.
  const away = (letters: number): string | undefined =>
    only(
      named.flatMap(([name, lower]) =>
        Math.abs(typed.length - lower.length) <= letters && distance(typed, lower) === letters
          ? [name]
          : [],
      ),
    );

  const one = away(1);
  // Of fields it shortens, one that begins each of the others is the one meant: `linetype` of
  // `linetype` and `linetypeScale`.
  const shortened = named.flatMap(([name, lower]) => (shortens(typed, lower) ? [name] : []));
  const root = shortened.find((n) => shortened.every((m) => m.startsWith(n)));
  const short = root ?? only(shortened);

  if (one !== undefined && short !== undefined && one !== short) return undefined;

  if (one ?? short) return one ?? short;
  const two = away(2);

  return two !== undefined && Math.min(typed.length, two.length) > 4 ? two : undefined;
}

/** What is wrong with a field `key` that the object at `at` does not have. */
function unknownFieldProblem(at: string, key: string, known: readonly string[]): string {
  const name = meant(key, known);
  const hint = name === undefined ? "" : `. Did you mean ${shown(name)}?`;

  return `${at || "The drawing"}: unknown field ${JSON.stringify(key)}${hint}`;
}

/** True while `isSound` asks, when a path would be built for nothing. */
let asking = false;
const asked: string[] = [];
const unasked: string[] = [];

/**
 * True when `check` finds nothing wrong with `value`. A field nobody knows counts as wrong
 * unless `unknownFields` is false. It builds no path, so `lint` can ask it of every item of a
 * drawing.
 */
export function isSound(check: Check, value: unknown, unknownFields = true): boolean {
  asking = true;

  // A check that throws, as a getter or a proxy may, leaves nothing for the next call.
  try {
    check(value, "", asked, unknownFields ? asked : unasked);

    return asked.length === 0;
  } finally {
    asking = false;
    asked.length = 0;
    unasked.length = 0;
  }
}

const inside = (at: string, key: string): string => (asking ? "" : at ? `${at}.${key}` : key);

/** A check that `ruled` left to a rule of `lint`. */
const LEFT: Check = () => {};

export interface FormChecks {
  readonly drawing: FieldsCheck;
  readonly point: Check;
  readonly layer: Check;
  readonly linetype: Check;
  readonly pattern: Check;
  readonly patternLine: Check;
  readonly textStyle: Check;
  readonly dimensionStyle: Check;
  readonly leaderStyle: Check;
  readonly tableStyle: Check;
  readonly block: Check;
  readonly attribute: Check;
  readonly xref: Check;
  readonly layout: Check;
  readonly viewport: Check;
  readonly link: Check;
  readonly entity: Check;
}

/** An attribute definition, every field of each kind at once, as its shape is checked. */
type AttributeForm = Omit<TextAttributeDefinition, "kind"> &
  Omit<ParagraphAttributeDefinition, "kind" | "align" | "valign"> & { readonly kind?: string };

/** A paragraph's columns, every field of each kind at once, as their shape is checked. */
interface ColumnsForm {
  readonly height?: number;
  readonly heights?: readonly number[];
  readonly count?: number;
  readonly gutter?: number;
}

/**
 * The checks of each object in a drawing, with one message for a problem whichever is asked.
 *
 * With `all`, every field has its type, a number is finite, an object and an array are plain,
 * and a list is checked through to its last item. Without it, the checks are the ones `lint`
 * makes before its rules read an object: a list of objects is an array, whose items `lint`
 * checks as it comes to them, a number may be `NaN`, and a field under `ruled` is skipped,
 * because a rule reports it with a message of its own. With `typed`, a field under `ruled` is
 * checked all the same. Either way a field nobody knows is refused.
 */
function formChecks(all: boolean, typed = all): FormChecks {
  const object = all ? isPlainRecord : isRecord;
  const array = all ? plainArrayProblem : arrayProblem;

  const isNumeric = all
    ? (value: unknown): boolean => isNumber(value) && Number.isFinite(value)
    : (value: unknown): boolean => isNumber(value);

  const ruled = (check: Check): Check => (typed ? check : LEFT);

  const string: Check = (value, at, problems) => {
    if (!isString(value)) problems.push(`${at} must be a string`);
  };

  const number: Check = (value, at, problems) => {
    if (!isNumeric(value)) problems.push(`${at} must be a number`);
  };

  const boolean: Check = (value, at, problems) => {
    if (!isBoolean(value)) problems.push(`${at} must be true or false`);
  };

  const numberOrName: Check = (value, at, problems) => {
    if (!isString(value)) number(value, at, problems);
  };

  const pair =
    (what: string): Check =>
    (value, at, problems) => {
      // SAFETY: read only once `array` has found it an Array.
      const items = value as readonly unknown[];

      if (array(value, at) || items.length !== 2 || !isNumeric(items[0]) || !isNumeric(items[1])) {
        problems.push(`${at} must be ${what}`);
      }
    };

  const point = pair("a point, [x, y]");

  /** A rectangle of paper, `[x0, y0, x1, y1]`. */
  const rect: Check = (value, at, problems) => {
    // SAFETY: read only once `array` has found it an Array.
    const items = value as readonly unknown[];

    if (array(value, at) || items.length !== 4 || ![0, 1, 2, 3].every((i) => isNumeric(items[i]))) {
      problems.push(`${at} must be a rectangle, [x0, y0, x1, y1]`);
    }
  };

  const rectOrName: Check = (value, at, problems) => {
    if (!isString(value)) rect(value, at, problems);
  };

  const scale = pair("a scale along each axis, [x, y]");
  const sideWidths = pair("the widths at a side's start and end, [start, end]");

  const oneOf =
    (...values: readonly string[]): Check =>
    (value, at, problems) => {
      if (!(isString(value) && values.includes(value))) {
        problems.push(`${at} must be ${values.map(shown).join(" or ")}`);
      }
    };

  // `plainArrayProblem` has refused an empty slot already. Otherwise the first one ends the list.
  const list =
    (item: Check): Check =>
    (value, at, problems, extra) => {
      const problem = array(value, at);

      if (problem) problems.push(problem);
      else {
        // SAFETY: `array` has found it an Array.
        const items = value as readonly unknown[];

        for (let i = 0; i < items.length; i++) {
          if (items[i] === undefined && !(i in items)) {
            problems.push(slotProblem(at, i));
            break;
          }

          item(items[i], asking ? "" : `${at}[${i}]`, problems, extra);
        }
      }
    };

  /** A list of objects. `lint` checks each as its rules come to it, so only that it is a list. */
  const table = (item: Check): Check =>
    all
      ? list(item)
      : (value, at, problems) => {
          const problem = array(value, at);

          if (problem) problems.push(problem);
        };

  /**
   * The fields of an object with exactly the fields of `T`. The two tables must name every
   * field of `T`, so a field added to a type is a compile error here until it has a check.
   */
  function fields<T>(
    required: Checks<T, Exclude<keyof T, OptionalKeys<T>>>,
    optional: Checks<T, OptionalKeys<T>>,
  ): FieldsCheck {
    const needed: Readonly<Record<string, Check>> = required;
    const known: CheckTable = { ...required, ...optional };
    const names = Object.keys(known);

    for (const name of names) EVERY_FIELD.add(name.toLowerCase());

    const missing = (at: string, key: string) =>
      `${at || "The drawing"}: the field "${key}" is missing`;

    if (!all) {
      // One pass over the object's own keys finds a field nobody knows and checks the others.
      const checks: Record<string, Check> = Object.assign(Object.create(null), known);
      const musts = Object.keys(needed).filter((key) => needed[key] !== LEFT);
      const isMust: Record<string, true> = Object.create(null);

      for (const key of musts) isMust[key] = true;

      return (value, at, problems, extra = problems) => {
        let found = 0;

        for (const key in value) {
          const check = checks[key];

          // `isSound` reads no message, and the hint compares the key with every field's name.
          if (check === undefined) extra.push(asking ? "" : unknownFieldProblem(at, key, names));
          else if (check !== LEFT) {
            const field = value[key];

            if (field === undefined) continue;

            if (isMust[key]) found++;
            check(field, inside(at, key), problems, extra);
          }
        }

        if (found === musts.length) return;

        for (const key of musts) if (value[key] === undefined) problems.push(missing(at, key));
      };
    }

    return (value, at, problems) => {
      for (const key of Object.keys(needed)) {
        if (!Object.hasOwn(value, key) || value[key] === undefined) {
          problems.push(missing(at, key));
        }
      }

      for (const [key, field] of Object.entries(value)) {
        if (!Object.hasOwn(known, key)) {
          problems.push(asking ? "" : unknownFieldProblem(at, key, names));
        } else if (field !== undefined) known[key]!(field, inside(at, key), problems);
      }
    };
  }

  /** An object with the fields `check` knows. */
  const record =
    (check: FieldsCheck): Check =>
    (value, at, problems, extra) => {
      if (object(value)) check(value, at, problems, extra);
      else problems.push(`${at} ${PLAIN_OBJECT}`);
    };

  /** An object whose every field passes `item`, whatever its keys. */
  const map =
    (item: Check): Check =>
    (value, at, problems, extra) => {
      if (!object(value)) problems.push(`${at} ${PLAIN_OBJECT}`);
      else {
        for (const [key, field] of Object.entries(value)) {
          item(field, `${at}[${JSON.stringify(key)}]`, problems, extra);
        }
      }
    };

  const kind: Check = LEFT;

  // An index or a name, or a true color's three numbers, which the rule of an entity's color reads.
  const entityColor: Check = (value, at, problems) => {
    if (isNumber(value) || isString(value)) return;

    // Only a list of three is read, so a long list costs no more than three.
    if (!Array.isArray(value) || value.length !== 3) {
      problems.push(`${at} must be a number, a string or a list of three numbers`);
    } else list(number)(value, at, problems);
  };

  const polylineLoop = fields<HatchPolylineLoop>({ points: list(point) }, { bulges: list(number) });

  const EDGES = {
    line: fields<Extract<HatchEdge, { kind: "line" }>>({ kind, from: point, to: point }, {}),
    arc: fields<Extract<HatchEdge, { kind: "arc" }>>(
      { kind, center: point, radius: number, startAngle: number, endAngle: number },
      { clockwise: boolean },
    ),
    spline: fields<Extract<HatchEdge, { kind: "spline" }>>(
      { kind, degree: number, knots: list(number), controlPoints: list(point) },
      { weights: list(number) },
    ),
  } satisfies Record<HatchEdge["kind"], FieldsCheck>;

  const edgeKind = oneOf(...Object.keys(EDGES));

  /** An edge of a hatch's loop: the fields of its kind. */
  const edge: Check = (value, at, problems, extra) => {
    if (!object(value)) {
      problems.push(`${at} ${PLAIN_OBJECT}`);

      return;
    }

    const named: unknown = value.kind;

    if (isString(named) && Object.hasOwn(EDGES, named)) {
      // SAFETY: `Object.hasOwn` has found it one of the table's keys.
      EDGES[named as HatchEdge["kind"]](value, at, problems, extra);
    } else edgeKind(named, inside(at, "kind"), problems);
  };

  const edgeLoop = fields<HatchEdgeLoop>({ edges: list(edge) }, {});

  /** A loop is of edges when it has them, and of a polyline's points otherwise. */
  const loop: FieldsCheck = (value, at, problems, extra) =>
    (value.edges === undefined ? polylineLoop : edgeLoop)(value, at, problems, extra);

  const attributePlacement = fields<AttributePlacement>({}, { at: point, layer: string });

  const shared = {
    id: ruled(string),
    view: string,
    color: ruled(entityColor),
    transparency: ruled(numberOrName),
    linetype: ruled(string),
    lineweight: ruled(numberOrName),
    linetypeScale: ruled(number),
    plotStyle: ruled(string),
  } as const;

  const justified = { style: ruled(string), align: ruled(string), valign: ruled(string) } as const;

  const fitSpline = fields<FitSpline>(
    { kind, layer: string, fitPoints: list(point) },
    {
      ...shared,
      startTangent: point,
      endTangent: point,
      closed: boolean,
    },
  );

  const controlSpline = fields<ControlSpline>(
    { kind, layer: string, controlPoints: list(point), degree: number, knots: list(number) },
    { ...shared, weights: list(number), closed: boolean },
  );

  /** A spline is through fit points when it has them, and by its control points otherwise. */
  const splineFields: FieldsCheck = (value, at, problems, extra) =>
    (value.fitPoints === undefined ? controlSpline : fitSpline)(value, at, problems, extra);

  const ENTITIES = {
    line: fields<Line>({ kind, layer: string, from: point, to: point }, shared),
    polyline: fields<Polyline>(
      { kind, layer: string, points: list(point), closed: boolean },
      {
        ...shared,
        bulges: list(number),
        width: number,
        widths: list(sideWidths),
        linetypeGeneration: boolean,
      },
    ),
    circle: fields<Circle>({ kind, layer: string, center: point, radius: number }, shared),
    point: fields<PointEntity>(
      { kind, layer: string, at: point },
      { ...shared, rotation: number, elevation: number },
    ),
    arc: fields<Arc>(
      { kind, layer: string, center: point, radius: number, startAngle: number, endAngle: number },
      shared,
    ),
    ellipse: fields<Ellipse>(
      { kind, layer: string, center: point, majorAxis: point, ratio: number },
      { ...shared, startParameter: number, endParameter: number },
    ),
    spline: splineFields,
    text: fields<Text>(
      { kind, layer: string, at: point, height: number, value: string, rotation: number },
      { ...shared, ...justified },
    ),
    paragraph: fields<Paragraph>(
      { kind, layer: string, at: point, height: number, value: string, rotation: number },
      {
        ...shared,
        ...justified,
        width: number,
        lineSpacing: number,
        lineSpacingStyle: ruled(string),
        columns: ruled(
          record(
            fields<ColumnsForm>(
              {},
              { height: number, heights: list(number), count: number, gutter: number },
            ),
          ),
        ),
        // true, false or an object: the rule reports any other.
        mask: LEFT,
      },
    ),
    insert: fields<Insert>(
      { kind, layer: string, block: ruled(string), at: point },
      {
        id: ruled(string),
        color: ruled(entityColor),
        transparency: ruled(numberOrName),
        scale: ruled(scale),
        plotStyle: ruled(string),
        rotation: number,
        attributes: ruled(map(string)),
        attributePlacement: ruled(map(record(attributePlacement))),
        view: string,
      },
    ),
    "linear-dimension": fields<LinearDimension>(
      { kind, layer: string, style: ruled(string), from: point, to: point, line: point },
      {
        id: ruled(string),
        color: ruled(entityColor),
        transparency: ruled(numberOrName),
        view: string,
        scale: number,
        textPlacement: ruled(string),
        angle: number,
        textAt: point,
        textMove: ruled(string),
        text: ruled(string),
        textBelow: ruled(string),
      },
    ),
    "aligned-dimension": fields<AlignedDimension>(
      { kind, layer: string, style: ruled(string), from: point, to: point, offset: number },
      {
        id: ruled(string),
        color: ruled(entityColor),
        transparency: ruled(numberOrName),
        view: string,
        scale: number,
        textPlacement: ruled(string),
        textAt: point,
        textMove: ruled(string),
        text: ruled(string),
        textBelow: ruled(string),
      },
    ),
    "radius-dimension": fields<RadiusDimension>(
      { kind, layer: string, style: ruled(string), center: point, point },
      {
        id: ruled(string),
        color: ruled(entityColor),
        transparency: ruled(numberOrName),
        view: string,
        scale: number,
        textPlacement: ruled(string),
        text: ruled(string),
        textBelow: ruled(string),
        textFromCenter: number,
      },
    ),
    "diameter-dimension": fields<DiameterDimension>(
      { kind, layer: string, style: ruled(string), center: point, point },
      {
        id: ruled(string),
        color: ruled(entityColor),
        transparency: ruled(numberOrName),
        view: string,
        scale: number,
        textPlacement: ruled(string),
        text: ruled(string),
        textBelow: ruled(string),
        textFromCenter: number,
      },
    ),
    "jogged-radius-dimension": fields<JoggedRadiusDimension>(
      { kind, layer: string, style: ruled(string), center: point, point, start: point, jog: point },
      {
        id: ruled(string),
        color: ruled(entityColor),
        transparency: ruled(numberOrName),
        view: string,
        scale: number,
        textPlacement: ruled(string),
        text: ruled(string),
        textBelow: ruled(string),
      },
    ),
    "arc-length-dimension": fields<ArcLengthDimension>(
      {
        kind,
        layer: string,
        style: ruled(string),
        center: point,
        radius: number,
        startAngle: number,
        endAngle: number,
        at: point,
      },
      {
        id: ruled(string),
        color: ruled(entityColor),
        transparency: ruled(numberOrName),
        view: string,
        scale: number,
        textPlacement: ruled(string),
        text: ruled(string),
        textBelow: ruled(string),
      },
    ),
    "ordinate-dimension": fields<OrdinateDimension>(
      {
        kind,
        layer: string,
        style: ruled(string),
        axis: ruled(string),
        origin: point,
        feature: point,
        leaderEnd: point,
      },
      {
        id: ruled(string),
        color: ruled(entityColor),
        transparency: ruled(numberOrName),
        view: string,
        scale: number,
        textPlacement: ruled(string),
        textAt: point,
        textMove: ruled(string),
        text: ruled(string),
        textBelow: ruled(string),
      },
    ),
    "angular-dimension": fields<AngularDimension>(
      {
        kind,
        layer: string,
        style: ruled(string),
        vertex: point,
        from: point,
        to: point,
        at: point,
      },
      {
        id: ruled(string),
        color: ruled(entityColor),
        transparency: ruled(numberOrName),
        view: string,
        scale: number,
        textPlacement: ruled(string),
        text: ruled(string),
        textBelow: ruled(string),
      },
    ),
    // A rule of `lint` reports the note, the shafts and the leader's own fields, whatever their type.
    leader: fields<Leader>(
      {
        kind,
        layer: string,
        style: ruled(string),
        at: point,
        shafts: ruled(list(list(point))),
      },
      {
        target: ruled(string),
        id: ruled(string),
        color: ruled(entityColor),
        transparency: ruled(numberOrName),
        view: string,
        text: ruled(list(string)),
        block: ruled(string),
        attributes: ruled(map(string)),
        side: ruled(string),
        attachment: ruled(string),
        verticalAttachment: ruled(string),
        width: ruled(number),
        frame: ruled(boolean),
        // true, false or an object: the rule reports any other.
        mask: LEFT,
        shaft: ruled(string),
        farShafts: ruled(list(list(point))),
        textStyle: ruled(string),
        textHeight: ruled(number),
        arrowSize: ruled(number),
        landing: ruled(number),
        gap: ruled(number),
      },
    ),
    // A rule of `lint` reports the path, the pixels, the clip and the flags, whatever their type.
    image: fields<Image>(
      {
        kind,
        layer: string,
        path: ruled(string),
        pixels: ruled(point),
        at: point,
        width: number,
        height: number,
      },
      {
        ...shared,
        rotation: number,
        clip: ruled(list(point)),
        invertClip: ruled(boolean),
        transparent: ruled(boolean),
      },
    ),
    // A rule of `lint` reports the path, the page, its size, the clip and the settings, whatever
    // their type.
    underlay: fields<Underlay>(
      {
        kind,
        layer: string,
        path: ruled(string),
        pageSize: ruled(point),
        at: point,
      },
      {
        ...shared,
        page: ruled(string),
        scale: ruled(number),
        rotation: number,
        clip: ruled(list(point)),
        invertClip: ruled(boolean),
        fade: ruled(number),
        contrast: ruled(number),
        monochrome: ruled(boolean),
        on: ruled(boolean),
      },
    ),
    // A rule of `lint` reports the pattern and the gradient, whatever their types.
    hatch: fields<Hatch>(
      { kind, layer: string, loops: list(record(loop)) },
      { ...shared, pattern: LEFT, gradient: LEFT, style: oneOf("normal", "outer", "ignore") },
    ),
    wipeout: fields<Wipeout>({ kind, layer: string, points: list(point) }, shared),
    // A rule of `lint` reports the columns, the cells and the heights, whatever their type.
    table: fields<Table>(
      { kind, layer: string, style: ruled(string), at: point, columns: LEFT, rows: LEFT },
      {
        id: ruled(string),
        color: ruled(entityColor),
        transparency: ruled(numberOrName),
        rotation: number,
        title: LEFT,
        titleHeight: ruled(number),
        header: LEFT,
        headerHeight: ruled(number),
        rowHeights: LEFT,
      },
    ),
  } satisfies Record<Entity["kind"], FieldsCheck>;

  const kinds = Object.keys(ENTITIES);

  const isKind = (named: unknown): named is Entity["kind"] =>
    isString(named) && Object.hasOwn(ENTITIES, named);

  const entity: Check = (value, at, problems, extra) => {
    if (!object(value)) {
      problems.push(`${at} ${PLAIN_OBJECT}`);

      return;
    }

    const named: unknown = !all || Object.hasOwn(value, "kind") ? value.kind : undefined;

    if (isKind(named)) {
      ENTITIES[named](value, at, problems, extra);
    } else {
      problems.push(asking ? "" : `${at}: ${unknownKindProblem(named, kinds)}`);
    }
  };

  const xrefFields = fields<Xref>({ name: string, path: string }, { attach: boolean });

  /**
   * An xref, which is told why it cannot have a field of a block. `lint` has a rule for each of
   * its fields, so there it is checked only for a field nobody knows.
   */
  const xref: FieldsCheck = all
    ? (value, at, problems) => {
        const known = { ...value };

        for (const field of XREF_REFUSED_FIELDS) {
          if (!Object.hasOwn(value, field)) continue;
          problems.push(`${at}: ${xrefFieldProblem(field)}`);
          delete known[field];
        }

        xrefFields(known, at, problems);
      }
    : fields<Xref & Partial<Pick<Block, (typeof XREF_REFUSED_FIELDS)[number]>>>(
        { name: ruled(string), path: ruled(string) },
        { attach: boolean, entities: LEFT, base: LEFT, attributes: LEFT },
      );

  const layer = record(
    fields<Layer>(
      { name: string, color: ruled(number) },
      {
        linetype: ruled(string),
        lineweight: ruled(numberOrName),
        off: ruled(boolean),
        frozen: ruled(boolean),
        locked: ruled(boolean),
        plot: ruled(boolean),
        description: ruled(string),
        plotStyle: ruled(string),
      },
    ),
  );

  // A rule of `lint` reports every field of a hatch pattern and of its lines, whatever its type,
  // and reads at most as many lines and dashes as a file holds.
  const patternLine = record(
    fields<PatternLine>(
      { angle: ruled(number), base: ruled(point), offset: ruled(point) },
      { dashes: ruled(list(number)) },
    ),
  );

  const pattern = record(
    fields<HatchPattern>(
      { name: ruled(string), lines: ruled(list(patternLine)) },
      { description: ruled(string) },
    ),
  );

  const markFields = {
    rotation: ruled(number),
    orient: ruled(string),
    offset: ruled(point),
  } as const;

  const textMark = fields<LinetypeText>(
    { after: ruled(number), text: ruled(string), height: ruled(number) },
    { ...markFields, style: ruled(string) },
  );

  const glyphMark = fields<LinetypeGlyph>(
    { after: ruled(number), glyph: ruled(numberOrName), file: ruled(string), scale: ruled(number) },
    markFields,
  );

  // A mark with a glyph is a glyph, and any other a text. Read from JSON, a mark that names a
  // `shape` and neither a glyph nor a text is told the field's name in one message.
  const mark: Check = (value, at, problems, extra) => {
    if (!object(value)) problems.push(`${at} ${PLAIN_OBJECT}`);
    else if ("glyph" in value) glyphMark(value, at, problems, extra);
    else if (all && Object.hasOwn(value, "shape") && !Object.hasOwn(value, "text"))
      problems.push(`${at}: "shape" is now "glyph"`);
    else textMark(value, at, problems, extra);
  };

  const linetype = record(
    fields<Linetype>(
      { name: ruled(string), description: ruled(string), pattern: ruled(list(number)) },
      { marks: ruled(list(mark)) },
    ),
  );

  const textStyle = record(
    fields<TextStyle>(
      { name: ruled(string), font: ruled(string) },
      { widthFactor: ruled(number), obliqueAngle: ruled(number), height: ruled(number) },
    ),
  );

  // A rule of `lint` reports every field of a dimension style, whatever its type.
  const dimensionStyle = record(
    fields<DimensionStyle>(
      {
        name: ruled(string),
        textHeight: ruled(number),
        arrowSize: ruled(number),
        extensionOffset: ruled(number),
        extensionBeyond: ruled(number),
        textGap: ruled(number),
        precision: ruled(number),
      },
      {
        textStyle: ruled(string),
        arrowhead: ruled(string),
        scale: ruled(number),
        lineExtension: ruled(number),
        prefix: ruled(string),
        suffix: ruled(string),
        units: ruled(string),
        suppressZeros: ruled(string),
        feetInchZeros: ruled(string),
        measurementScale: ruled(number),
        fraction: ruled(string),
        fractionScale: ruled(number),
        textPlacement: ruled(string),
        textFit: ruled(string),
        textMove: ruled(string),
        dimensionLineweight: ruled(numberOrName),
        extensionLineweight: ruled(numberOrName),
        radialText: ruled(string),
        jogAngle: ruled(number),
        angleUnits: ruled(string),
        anglePrecision: ruled(number),
        suppressAngleZeros: ruled(string),
        // true, false or an object: the rule reports any other.
        textMask: LEFT,
        arcSymbol: ruled(string),
        dimensionLineColor: ruled(string),
        extensionLineColor: ruled(string),
        textColor: ruled(string),
        centerMark: ruled(number),
        baselineSpacing: ruled(number),
        fixedExtensionLength: ruled(number),
        asStandard: ruled(boolean),
      },
    ),
  );

  // A rule of `lint` reports every field of a leader style, whatever its type.
  const leaderStyle = record(
    fields<LeaderStyle>(
      {
        name: ruled(string),
        textHeight: ruled(number),
        arrowSize: ruled(number),
        landing: ruled(number),
        gap: ruled(number),
      },
      {
        textStyle: ruled(string),
        arrowhead: ruled(string),
        attachment: ruled(string),
        direction: ruled(string),
        verticalAttachment: ruled(string),
        frame: ruled(boolean),
        shaft: ruled(string),
        block: ruled(string),
        blockConnection: ruled(string),
        blockScale: ruled(number),
        scale: ruled(number),
        alignSpace: ruled(number),
        breakGap: ruled(number),
        textColor: ruled(string),
        lineColor: ruled(string),
        lineweight: ruled(numberOrName),
        asStandard: ruled(boolean),
      },
    ),
  );

  // A rule of `lint` reports each cell style, whatever its type.
  const tableStyle = record(
    fields<TableStyle>(
      { name: ruled(string), textHeight: ruled(number) },
      {
        textStyle: ruled(string),
        horizontalMargin: ruled(number),
        verticalMargin: ruled(number),
        title: LEFT,
        header: LEFT,
        data: LEFT,
      },
    ),
  );

  const attribute = record(
    fields<AttributeForm>(
      {
        tag: ruled(string),
        value: ruled(string),
        layer: string,
        at: point,
        height: number,
        rotation: number,
      },
      {
        prompt: string,
        ...justified,
        kind: ruled(string),
        width: number,
        lineSpacing: number,
        lineSpacingStyle: ruled(string),
      },
    ),
  );

  const block = record(
    fields<Block>(
      { name: ruled(string), entities: table(entity) },
      { base: point, attributes: table(attribute), unitless: boolean },
    ),
  );

  // A rule of `lint` reports every field of a viewport, whatever its type.
  const viewport = record(
    fields<Viewport>(
      {
        layer: ruled(string),
        corner: ruled(point),
        width: ruled(number),
        height: ruled(number),
        center: ruled(point),
        ratio: ruled(number),
      },
      {
        id: ruled(string),
        frozenLayers: ruled(list(string)),
        twist: ruled(number),
        view: string,
      },
    ),
  );

  // A rule of `lint` reports each rectangle of a link, whatever its type.
  const link = record(
    fields<SheetLink>(
      { at: ruled(rectOrName), layout: string },
      { view: ruled(rect), title: string },
    ),
  );

  const layout = record(
    fields<Layout>(
      {
        name: ruled(string),
        // lint judges the paper whole: a name, or a custom size.
        paper: LEFT,
        viewports: table(viewport),
        entities: table(entity),
      },
      { plotStyle: ruled(string), links: table(link) },
    ),
  );

  const drawing = fields<Drawing>(
    {
      format: LEFT,
      units: ruled(string),
      dxf: oneOf("R12", "R2018"),
      layers: ruled(table(layer)),
      entities: ruled(table(entity)),
    },
    {
      linetypes: ruled(table(linetype)),
      linetypeScale: ruled(number),
      textStyles: ruled(table(textStyle)),
      blocks: ruled(table(block)),
      xrefs: ruled(table(record(xref))),
      layouts: ruled(table(layout)),
      dimensionStyles: ruled(table(dimensionStyle)),
      leaderStyles: ruled(table(leaderStyle)),
      tableStyles: ruled(table(tableStyle)),
      imageFrame: ruled(boolean),
      underlayFrame: LEFT,
      wipeoutFrame: ruled(boolean),
      patterns: ruled(table(pattern)),
      // lint judges the style whole, as the builder does.
      pointStyle: LEFT,
      date: ruled(string),
      // lint judges the list whole: each face is the reader's.
      fonts: LEFT,
      // lint judges them whole.
      plotStyles: LEFT,
      // lint judges them whole, each key and value.
      settings: LEFT,
      continuousDescription: ruled(string),
      scales: LEFT,
      modelSetup: LEFT,
      modelLimits: LEFT,
    },
  );

  return {
    drawing,
    point,
    layer,
    linetype,
    pattern,
    patternLine,
    textStyle,
    dimensionStyle,
    leaderStyle,
    tableStyle,
    block,
    attribute,
    xref: record(xref),
    layout,
    viewport,
    link,
    entity,
  };
}

/** Everything `fromJSON` holds a drawing to. */
export const readDrawing = formChecks(true).drawing;

/** What `lint` needs of each object before its rules read it. */
export const WALKABLE = formChecks(false);

/** The type of every field of each object, for `lint` to tell a wrong type from another error. */
export const TYPED = formChecks(false, true);
