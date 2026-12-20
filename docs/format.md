# The Drawing format

A `Drawing` is plain data. It holds units, layers, linetypes, text styles and entities without
methods. `lint`, `toDXF` and `toSVG` all accept it.

To save a copy, call `toJSON`. Load it with `fromJSON` using the same tsdraft version. The example
checks that both drawings produce identical DXF.

```ts
import { createDrawing, fromJSON, toDXF, toJSON } from "tsdraft";

const d = createDrawing({ units: "ft" });
d.layer("A-WALL", { color: 1 }, () => d.line([0, 0], [10, 0], { id: "wall-north" }));
const drawing = d.build();

const json = toJSON(drawing);
// {"dxf":"R2018","entities":[{"from":[0,0],"id":"wall-north","kind":"line","layer":"A-WALL","to":[10,0]}],"format":0,…}
const read = fromJSON(json);
toDXF(read) === toDXF(drawing); // true
```

## Format 0

**Keep the code that builds the drawing.** Format 0 can change between releases. A later version of
tsdraft may add, rename or remove fields and fail to read earlier JSON.

Use JSON for same-version copies until a stable format above 0 supports round trips with blocks and
layouts.

| Field       | Meaning                                                             |
| ----------- | ------------------------------------------------------------------- |
| `format: 0` | Required shape of the `Drawing` data, even for hand-written objects |
| `dxf`       | DXF version for output                                              |
| `date`      | Optional day as YYYY-MM-DD the file states as created and updated   |
| `settings`  | Optional header variables a CAD standard sets: see below            |

### Settings

`createDrawing({ settings })` sets up CAD for whoever opens the drawing, R2018 only. Each key is
one header variable, and a key left out keeps CAD's default.

| Key                          | Variable         | Values                                                                 |
| ---------------------------- | ---------------- | ---------------------------------------------------------------------- |
| `lengthUnits`                | `$LUNITS`        | `"scientific"`, `"decimal"`, `"engineering"`, `"architectural"`, ...   |
| `lengthPrecision`            | `$LUPREC`        | 0 to 8                                                                 |
| `angleUnits`                 | `$AUNITS`        | `"degrees"`, `"degrees-minutes-seconds"`, `"grads"`, ... `"surveyors"` |
| `anglePrecision`             | `$AUPREC`        | 0 to 8                                                                 |
| `angleBase`                  | `$ANGBASE`       | Degrees from 0 up to 360                                               |
| `angleDirection`             | `$ANGDIR`        | `"counterclockwise"` or `"clockwise"`                                  |
| `polylineLinetypeGeneration` | `$PLINEGEN`      | `true` or `false`                                                      |
| `showLineweights`            | `$LWDISPLAY`     | `true` or `false`                                                      |
| `paperLinetypeScale`         | `$PSLTSCALE`     | `true` or `false`. The preview draws viewports either way.             |
| `newLinetypeScale`           | `$CELTSCALE`     | Greater than 0                                                         |
| `textStyle`                  | `$TEXTSTYLE`     | `"Standard"` or a text style of the drawing                            |
| `textHeight`                 | `$TEXTSIZE`      | Greater than 0                                                         |
| `dimensionStyle`             | `$DIMSTYLE`      | A dimension style of the drawing. The header takes its variables.      |
| `mirrorText`                 | `$MIRRTEXT`      | `true` or `false`                                                      |
| `fill`                       | `$FILLMODE`      | `true`                                                                 |
| `attributeDisplay`           | `$ATTMODE`       | `"normal"` or `"all"`                                                  |
| `retainXrefLayers`           | `$VISRETAIN`     | `true`                                                                 |
| `extendedNames`              | `$EXTNAMES`      | `true`                                                                 |
| `proxyGraphics`              | `$PROXYGRAPHICS` | `true` or `false`                                                      |
| `currentLinetype`            | `$CELTYPE`       | `"ByLayer"` or `"Continuous"`, the linetype of a new object            |

Values that would change what tsdraft draws are refused, such as hollow fills or hidden attributes.
`lint` reports a style the drawing lacks. `continuousDescription` sets the description of
`Continuous`, `"Solid line"` unless given.

`lint` checks plain data without throwing. Like [`fromJSON`](#fromjson), it identifies invalid
values by path. `toDXF` refuses invalid data.

The `format` rule covers unsupported versions, unknown `kind` values, lists that aren't arrays and
missing, unexpected or mistyped fields.

### Fields omitted at defaults

Empty optional collections and default settings generally have no key. Drawings that use none of a
new feature's settings keep their earlier representation.

| Feature                            | When the field appears                                                        |
| ---------------------------------- | ----------------------------------------------------------------------------- |
| `textStyles`                       | A style besides `Standard` exists.                                            |
| Text `style`, `align` and `valign` | Values differ from `"Standard"`, `"left"` and `"baseline"` respectively.      |
| Linetype `marks`                   | The pattern includes text or a shape.                                         |
| Polyline `linetypeGeneration`      | The value is `true`.                                                          |
| [`color`](colors.md)               | Override with an index 1–255, `"ByBlock"` or true color `[red, green, blue]`. |
| [`transparency`](transparency.md)  | Override with a whole percent 0–90 or `"ByBlock"`.                            |

Color and transparency apply to all entities except tables, including inserts, leaders and
dimensions. ByLayer is the implicit default.

### Blocks and references

See [Blocks](blocks.md) and [Xrefs](xrefs.md) for placement and inheritance.

| Record               | Fields                                                                                                                                            |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `blocks` entry       | `name` and `entities`. Nondefault `base` point and `attributes`, and `unitless: true`, when present.                                              |
| Attribute definition | `tag`, `value`, `layer` and text fields. `prompt` appears if different from the tag.                                                              |
| `xrefs` entry        | `name` and `path`. An attachment can also set `attach`.                                                                                           |
| `"insert"` entity    | `layer`, `block` and `at`. Optional `scale` as `[x, y]`, `rotation`, `attributes` by tag and `attributePlacement` by tag, each `{ at?, layer? }`. |

An insert names a block or xref in `block`. Look in `drawing.entities`, a block or a sheet.
Inserts have no linetype or lineweight of their own.

### Layouts and viewports

Each entry in [`layouts`](layouts.md) holds `name`, `paper`, `viewports` and sheet `entities`.
`plotStyle` appears when different from `"monochrome.ctb"`.

`links` appears when the sheet has [links to other sheets](plotting.md#links-between-sheets).
Each link holds `at`, a rectangle `[x0, y0, x1, y1]` in paper units or an entity `id`. It also
holds the target `layout`, and can carry a `view` rectangle of that sheet and a `title`.

Each viewport has a `layer`, paper-space `corner`, `width` and `height`, model-space `center` and
a `ratio`. It can also carry an `id`, `frozenLayers` and `twist`.

### Dimension records

See [Dimensions](dimensions.md) for all dimension kinds. The `dimensionStyles` collection stores
these settings.

| Group               | Fields                                                                                                |
| ------------------- | ----------------------------------------------------------------------------------------------------- |
| Required            | `name`, `textHeight`, `arrowSize`, `extensionOffset`, `extensionBeyond`, `textGap`, `precision`       |
| Optional appearance | `textStyle`, `arrowhead`, `scale`, `dimensionLineweight`, `extensionLineweight`                       |
| Optional values     | `prefix`, `suffix`, `suppressZeros`, `feetInchZeros`, `measurementScale`, `fraction`, `fractionScale` |
| Optional placement  | `textPlacement`, `textFit`, `textMove`                                                                |

Dimension entities in model space and layouts share `layer` and `style`. They have no entity
linetype or lineweight.

Optional overrides include `text`, `textBelow`, `textAt`, `textMove`, `textPlacement` and `scale`.

| Kind                   | Geometry                                                                                      |
| ---------------------- | --------------------------------------------------------------------------------------------- |
| `"linear-dimension"`   | `from`, `to` and a point `line` on the dimension line. Use `angle` to measure off the X axis. |
| `"aligned-dimension"`  | `from`, `to` and `offset`                                                                     |
| `"ordinate-dimension"` | `axis`, `origin`, `feature` and `leaderEnd`                                                   |

For a linear dimension, `angle` accepts −360° to 360°. The builder normalizes it to at least 0° and
less than 360°.

### Leader records

[Leaders](leaders.md) use `leaderStyles`. Find `"leader"` entities in model space or on layouts.
Like dimensions, they omit their own linetype and lineweight.

| Style group             | Fields                                                                                      |
| ----------------------- | ------------------------------------------------------------------------------------------- |
| Required                | `name`, `textHeight`, `arrowSize`, `landing`, `gap`                                         |
| Optional note and line  | `textStyle`, `arrowhead`, `attachment`, `direction`, `verticalAttachment`, `frame`, `shaft` |
| Optional block and size | `block`, `blockConnection`, `blockScale`, `scale`                                           |

A leader has `layer`, `style`, `at` where the shafts meet, and `shafts` as lists of points
starting at each tip.

- A note stores `text` as paragraphs from the top. A block leader replaces `text` with `block` and
  optional `attributes`.
- The far root's shafts appear as `farShafts` when set.
- Overrides include `side`, `attachment`, `verticalAttachment`, `width`, `frame`, `mask`, `shaft`,
  `textStyle`, `textHeight`, `arrowSize`, `landing` and `gap`.

### Tables and paragraphs

A [`"table"`](tables.md) belongs to model space or a layout. Blocks cannot hold tables.

| Record                  | Fields                                                                                                  |
| ----------------------- | ------------------------------------------------------------------------------------------------------- |
| Table                   | `layer`, `style`, `at`, `columns` and `rows`                                                            |
| Row                     | One entry per column. String, cell object or `null` for a position covered by a span.                   |
| Optional table settings | `rotation`, `title`, `titleHeight`, `header`, `headerHeight` and `rowHeights`                           |
| `drawing.tableStyles`   | `name` and `textHeight` with optional `textStyle`, margins and cell styles `title`, `header` and `data` |

A [`"paragraph"`](paragraphs.md) can appear in model space, a block or a layout. It stores
`layer`, `at`, `height`, `value` and `rotation`, plus any `linetype` and `lineweight`. Paragraph
breaks in `value` use `\P`.

Optional keys include `width` and `style`, `align` for `"center"` or `"right"`, `valign` for
`"middle"` or `"bottom"`, `lineSpacing` other than 1 and `lineSpacingStyle` set to `"exactly"`.

### Images and underlays

Both carry `layer`, file `path`, lower-left `at` and any frame `linetype` and `lineweight`. Other
placement settings include `rotation`, a `clip` point list and `invertClip`.

| Kind                         | Size and visibility                                                                                       |
| ---------------------------- | --------------------------------------------------------------------------------------------------------- |
| [`"image"`](images.md)       | File `pixels` and drawing `width` and `height`. Optional `transparent` and `invertClip` appear when true. |
| [`"underlay"`](underlays.md) | `pageSize` in inches. Optional `page`, `scale`, `fade`, `contrast`, `monochrome` and `on`.                |

Images can appear in model space, blocks or layouts. Set `imageFrame: false` on the drawing to hide
all image frames. When present, the drawing's `underlayFrame` is `false` or `"screen"`.

### Hatches, wipeouts and masks

A `"hatch"` has `layer`, `loops` and any `linetype` and `lineweight`. Each loop contains
`{ points }` with one entry in `bulges` per side if it has arcs. A loop may hold `{ edges }`
instead, as [Loops of edges](fills.md#loops-of-edges) lists them.

A nonsolid hatch adds `pattern` or `gradient`. A hatch whose island style is not normal adds
`style`, `"outer"` or `"ignore"`.

| Choice             | Representation                                                                                                                 |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| Named pattern      | `{ name }` with optional `scale`, `angle` and `origin`                                                                         |
| Spaced lines       | `{ spacing }` with optional `angle`, `crossed` and `origin`                                                                    |
| Drawing `patterns` | Each definition has `name`, optional `description` and `lines`. Each line has `angle`, `base`, `offset` and optional `dashes`. |
| Gradient           | `colors` as two RGB triples, or `color` and `tint`, plus `name`, `angle` and `centered` where set                              |

A `"wipeout"` carries `layer` and `points`. Set `wipeoutFrame: false` to hide all wipeout frames.

For text backgrounds, paragraphs can set `mask` and dimension styles can set `textMask`. See [Fills,
wipeouts and masks](fills.md).

### Curves and points

These entities carry `layer` and can have `linetype` and `lineweight`. See
[Ellipses and splines](curves.md) and [Points](points.md).

| Kind                      | Geometry                                                                                        |
| ------------------------- | ----------------------------------------------------------------------------------------------- |
| `"ellipse"`               | `center`, `majorAxis`, `ratio`. An arc adds `startParameter` and `endParameter`.                |
| `"spline"` through points | `fitPoints` with optional `startTangent`, `endTangent` and `closed`                             |
| `"spline"` by controls    | `controlPoints`, `degree` and `knots`, with optional `weights` and `closed`                     |
| `"point"`                 | `at` and optional `rotation` and `elevation`. The drawing's `pointStyle` applies to all points. |

## Ids

To name an entity, pass `id` to the call that draws it.

```ts
d.circle([5, 5], 2, { id: "column-A1" });
```

An id stays with the entity even if edits change its index in `drawing.entities`. Diagnostics
include the id. In SVG, look for `data-id` beside `data-entity` on the entity's element.

- Use 1 to 64 characters from A–Z, a–z, digits, `.`, `-` and `_`.
- Choose a unique id across the drawing. The builder preserves case but treats `Door-1` and `door-1`
  as the same id.
- If you omit the id, the builder leaves it unset.

An invalid literal id causes a compile error. The builder checks every id at runtime, and `lint`
reports problems under `id` and `duplicate-id`. DXF writers omit ids.

### An id gives a handle

The leading CAD app identifies each object in an R2018 DXF by its handle, a hexadecimal number
unique to the drawing.

Suppose another drawing attaches yours as an xref. A dimension in that drawing stores only the
handle of the entity it measures in yours.

#### What stays linked

With an id, the entity's handle depends on that id alone.

```ts
import { idHandle } from "tsdraft";

idHandle("column-A1"); // "1C53484D4C9BAB"
```

The entity keeps its handle even when you change the entity itself. Adding, removing or reordering
other entities, layers, linetypes or text styles also leaves the handle unchanged.

| Change               | Effect on the handle                                                                                 |
| -------------------- | ---------------------------------------------------------------------------------------------------- |
| Rename the id        | The entity gets a new handle.                                                                        |
| Change only the case | `Door-1` and `door-1` give the same handle.                                                          |
| Assign the first id  | The id replaces the counted handle with a stable one. Other drawings lose their links to the entity. |

The leading CAD app decides where to place linked dimensions after an xref reload. Dimensions on
line ends or circle quadrants follow the entity when it moves.

A dimension may lose its target if the entity changes kind or a polyline gains, loses or reorders
vertices.

**Without an id**, the entity gets the next handle in a sequence that starts at 1 and counts the
tables first. Adding a layer or an earlier entity changes that handle.

The app may leave a dimension in place or attach it to the new owner of the old handle. Neither case
triggers a warning.

If no entity has an id, the writer counts every handle and sets `$HANDSEED` to the next one.

#### Derive a stable handle

To reproduce `idHandle`, start with the lowercase id.

1. Hash its ASCII bytes with 64-bit FNV-1a. Use `cbf29ce484222325` as the offset basis and
   `100000001b3` as the prime.
2. Substitute the hash `h` into this formula for the handle.

```text
2^52 + ((h AND (2^52 - 1)) XOR (h >> 52))
```

For `column-A1`, `h` is the hash of `column-a1` and the handle is `1C53484D4C9BAB`.

Future versions of tsdraft will keep returning the same handle because other drawings may depend on
it. For an invalid id, `idHandle` throws.

These objects also derive stable handles from names.

| Reference                           | Objects                                                                                     |
| ----------------------------------- | ------------------------------------------------------------------------------------------- |
| [Blocks](blocks.md#handles)         | A block's own objects, its attribute definitions and the attributes of an insert with an id |
| [Dimensions](dimensions.md#handles) | Dimension styles and the blocks that hold dimension pictures                                |
| [Leaders](leaders.md#handles)       | Leader styles and arrowhead blocks                                                          |

#### Handle ranges and collisions

Handles from ids range from `10000000000000` to `1FFFFFFFFFFFFF`, well above counted handles.
Drawings with ids use `20000000000000` as `$HANDSEED`. The leading CAD app assigns new handles from
that seed upward.

Among a million ids, the chance of two sharing a handle is about 1 in 10,000. The app discards
drawings with duplicate handles.

The builder refuses the second id. If `lint` reports `id-handle`, change one of the two ids it
names.

The R12 writer writes no handles. The rule holds for a drawing made for R12 all the same, because
`toDXF` can write any drawing as R2018.

## toJSON

`toJSON(drawing)` returns the drawing as canonical JSON, so that equal drawings give the same
string:

- No whitespace between tokens.
- Object keys sorted by UTF-16 code unit, independent of insertion order.
- The shortest round-tripping number, as in `JSON.stringify`, except negative zero stays `-0`.
- Fields with `undefined` values omitted.

It writes the drawing as it is and does not run `lint`. It throws when the drawing holds a value
JSON cannot, such as `NaN`.

## fromJSON

Pass a JSON string or the value from `JSON.parse` to `fromJSON(json)`. It returns a valid
`Drawing` directly, without copying it. A `DrawingError` lists each problem in `diagnostics`.

| Check                    | Causes of rejection                                                                                                                   |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| Version                  | `format` is anything other than the number 0.                                                                                         |
| Shape                    | Missing, unknown or mistyped fields at any level, or an unknown entity `kind`. For example, `entities[3]: unknown field "thickness"`. |
| Object supplied directly | Non-plain object, inherited or hidden field, getter or setter. Arrays with gaps, non-index keys or missing `Array` methods.           |
| Drawing validity         | Every lint error, plus `check-capped` when lint could not finish. `toDXF` refuses that case too.                                      |

The first three checks use the `format` rule. `fromJSON` neither drops fields nor fills in defaults.

A `toJSON` and `fromJSON` round trip preserves the DXF. The drawing matches the original except that
`toJSON` omits fields with `undefined` values.

Like `JSON.parse`, `fromJSON` keeps the last value of a repeated key in JSON text. For example,
`{"format":1,"format":0, …}` means format 0.

## What a diagnostic carries

Every `Diagnostic` from `lint` has a `rule`, a `severity` and a `message`. Entity diagnostics also
identify the affected entity.

| Field    | Meaning                                                                     |
| -------- | --------------------------------------------------------------------------- |
| `entity` | Index in `drawing.entities` or the containing block's or layout's entities  |
| `block`  | Name of the containing block, if any                                        |
| `layout` | Name of the containing layout, if any                                       |
| `id`     | Entity id, if set                                                           |
| `call`   | Builder call that drew the entity, as `{ file, line, column }`, if recorded |

```ts
const d = createDrawing({ recordCalls: true });
d.line([1, 1], [1, 1], { id: "stub" });
lint(d.build());
// [{ rule: "zero-length", severity: "warning", message: "line #0: the line has no length",
//    entity: 0, id: "stub", call: { file: "file:///home/you/plan.ts", line: 2, column: 3 } }]
```

### Record the source location

Recording every call more than doubles builder time, so it defaults to off. An explicit drawing
option takes precedence.

- For one drawing, use `createDrawing({ recordCalls: true })`.
- For a tool, set `globalThis.TSDRAFT_RECORD_CALLS = true` before running files.

`callOf(list, index)` returns the recorded call or `undefined`. For example, use
`callOf(drawing.entities, 12)` or `callOf(drawing.layouts[0].viewports, 1)`.

| Problem location     | Diagnostic fields                          |
| -------------------- | ------------------------------------------ |
| Block definition     | `block`                                    |
| Attribute definition | `block` and `attribute` tag                |
| Layout               | `layout`                                   |
| Viewport             | `layout`, `viewport` index and `id` if set |

### Trace a failed call

When a call breaks a rule, the builder throws a `DrawingError` describing the problem. This applies
to `layer`, `linetype`, `textStyle`, `block`, `attribute`, `layout`, `viewport` and entity methods.

The error carries one diagnostic with the `rule` and the `id` or `layer` the call named. Even with
recording off, the builder looks up `call` on failure at no cost to successful calls.

`call` points to the line that invoked `d.line()` or another builder method. If a helper or package
drew the entity, look inside that helper or package.

The builder reads the JavaScript stack through `Error.captureStackTrace` when available. Otherwise
it reads a new error's `stack`.

| Environment    | `file` from the stack |
| -------------- | --------------------- |
| Node ES module | `file://` URL         |
| CommonJS       | Path                  |
| Browser        | URL                   |

The builder omits `call` if the stack is unusable or it can't distinguish the caller's line from its
own.

Recorded calls contain local paths, so the builder stores them separately from drawing data.
`toJSON` omits them, `fromJSON` restores none and copying `drawing.entities` loses them.
