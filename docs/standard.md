# Standards

Use a standard to share a firm's layer settings, pens, linetypes, text roles, scales, dimension
styles, title blocks and sheet formats. Each drawing selects entries by name and inherits their
properties.

**Export the standard with the drawing** so the [command](#the-command) can check it. The builder
checks calls while you draw. For existing data, use
[`lint` with the standard](#lint-and-the-standard).

CAD file rules always apply. A firm's extra rules can fail even when `toDXF` writes the file and
the leading CAD app opens it.

## A standard of your own

Extend the built-in standard with the entries your drawing needs.

```ts
import { BUILT_IN_STANDARD, createDrawing, defineStandard } from "tsdraft";

export const standard = defineStandard({
  id: "acme",
  version: "2026.1",
  extends: BUILT_IN_STANDARD,
  disciplines: { A: { title: "Architectural" } },
  layers: {
    "A-WALL": { color: 2, pen: "bold", discipline: "A" },
    "C-ROAD-CNTR": null,
  },
  textRoles: { note: { font: "romans.shx", height: 0.1 } },
});

const d = createDrawing({ units: "ft", standard });
d.layer("A-WALL", () => d.rect([24, 30], 52, 44));

export default d.build();
```

A child can add entries, replace an **entire** entry by reusing its name or remove it with `null`.
Export the result for [the command](#the-command) to check.

For a complete sheet, [`examples/site-plan.ts`](../examples/site-plan.ts) adds `V-TREE` and
`C-ANNO-REVS` to the built-in standard.

## `defineStandard`

Pass a TypeScript literal or a parsed JSON document to `defineStandard(document, options?)`. It
checks the document against its parent and returns a frozen `Standard`.

The result contains resolved defaults and title block drawings as `Drawing` objects. It omits
`$schema`, `extends` and `null`. Its `chain` lists every parent's ID, version and hash, nearest
first.

### Diagnose a definition error

Look for `DrawingError` diagnostics with rule `standard`. Each `item` identifies a path such as
`layers["A-WALL"].pen`. The message lists the first ten problems.

For literals, TypeScript also checks for these errors.

- Invalid layer names, colors outside 1–255 and unsupported lineweights
- Fonts outside `FONTS` and paper outside `PAPERS`
- Missing references to disciplines, pens, linetypes, roles, dimension styles, title blocks or sheet
  formats

Use the exact spelling in TypeScript. If you declare `C-PROP`, TypeScript rejects `"c-prop"`.
Runtime lookup accepts it like the leading CAD app and preserves the declared spelling.

### Supply referenced files

The library opens no files. In TypeScript, pass a `Standard` as `extends`. For string references,
use `options.files` keyed by the **exact string** in the document.

| Reference                                                               | Value to supply                 |
| ----------------------------------------------------------------------- | ------------------------------- |
| `extends`                                                               | Resolved `Standard`             |
| Title block `block` or `preview`                                        | Drawing data from `JSON.parse`  |
| `"tsdraft/standard.json"` or `"tsdraft/title-blocks/plain-arch-d.json"` | Already supplied by the package |

### Compare standards by hash

`hash` is the SHA-256 of the values used in checks. It excludes `id`, `version`, `title`,
discipline titles and descriptions on pens, layers, text roles and dimension styles.

A linetype's `description` counts because the CAD `LINETYPE` command displays it.

To save a TypeScript standard as standalone JSON, omit `hash` and `chain`. It resolves to the same
hash without a parent.

For a `Standard` from another copy of tsdraft, `defineStandard` (for `extends`), `createDrawing` and
`lint` validate its contents and reject hash mismatches.

### Get completions in a JSON editor

Set `$schema` to `https://cdn.jsdelivr.net/npm/tsdraft@<version>/standard.schema.json` for the
installed version. The package ships `standard.schema.json` for unresolved documents and
`standard.json` for the resolved built-in standard.

Use `defineStandard` as well to check cross-references, names that collide in CAD and whether one
box fits inside another.

## The document

Write a standard as one JSON object. Use `paperUnits` for paper lengths and a plain number for each
ratio, such as `120` for 1" = 10'.

Always choose a lineweight from the leading CAD app's millimetre values, even when the standard uses
inches.

| Field                   | What it holds                                                                  | Default                    |
| ----------------------- | ------------------------------------------------------------------------------ | -------------------------- |
| `$schema`               | The JSON Schema of the document                                                | none                       |
| `id`                    | 1 to 128 letters, digits, `.`, `-`, `_`, `@` and `/`, so a package name is one | required                   |
| `version`               | 1 to 64 characters                                                             | required                   |
| `title`                 | For people                                                                     | the `id`                   |
| `extends`               | The parent                                                                     | none                       |
| `paperUnits`            | `"in"` or `"mm"`. A child keeps its parent's                                   | required without `extends` |
| `minTextHeight`         | The general minimum text height on the full-size sheet, in paper units         | required without `extends` |
| `issueSize`             | `"full"` or `"half"` for the issued set                                        | optional                   |
| `fontFiles`             | Paths to regular `.ttf` or `.otf` files in the project, in lookup order        | optional                   |
| `linetypeScale`         | A dash plots its pattern's length times this, at every scale                   | `1`                        |
| `plotStyle`             | The plot style table of each layout, one of `PLOT_STYLE_TABLES`                | `"monochrome.ctb"`         |
| `sheetFiles`            | `"one-drawing"` or `"sheet-per-file"`                                          | `"one-drawing"`            |
| `defaultSheetFormat`    | The sheet format of a layout that names none                                   | none                       |
| `defaultDimensionStyle` | The dimension style of a dimension that names none                             | none                       |
| `disciplines` and on    | The sections below, each an object of entries by name                          | `{}`                       |

### Supply project fonts

List up to 64 `fontFiles` paths relative to the project root. Use `/` between folders and at most
512 characters per path, for example `"type/Notes.ttf"`.

The [command](command.md#supplying-a-projects-fonts) tries these paths after the project's `fonts/`
folder. Definitions store no font bytes. Roles still select from `FONTS`.

A child inherits or replaces the entire list. Use `[]` to clear it.

### Validate names and comments

Unknown fields cause errors at every level. Resolution removes the optional `$comment` string. Omit
it from maps such as `layers`, where every key names an entry.

- Keep control characters and characters above U+FFFF out of `id` and `version`.
- Discipline, pen, role, scale, dimension style, title block, format and zone IDs take 1–64
  letters, digits, `.`, `-` or `_`. Case-only differences within a section conflict.
- Layer and linetype names follow R2018 layer naming rules. Avoid pairs `AUDIT` would merge. Layer
  `0` cannot belong to a standard.

### Sections

#### Disciplines, pens and linetypes

| Section       | Example                                                                | Meaning                                                                                   |
| ------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `disciplines` | `"C": { "title": "Civil" }`                                            | Groups entries by drawing type. Omit `discipline` for shared entries.                     |
| `pens`        | `"heavy": { "lineweight": 0.7 }`                                       | Named lineweight with optional `description`                                              |
| `linetypes`   | `"DASHED": { "description": "Dashed __ __", "pattern": [0.5, -0.25] }` | Multiply lengths by `linetypeScale` on paper in every viewport. `Continuous` is implicit. |

#### Layers

For example, `"C-PROP": { "color": 7, "linetype": "PHANTOM", "pen": "heavy", "discipline": "C" }`
is an entry in `layers`.

- `color` is a required index from 1 to 255.
- `linetype` defaults to `Continuous`. Omitting `pen` gives the CAD application's `Default`
  lineweight.
- `plot` defaults to `true`. Set off, frozen and locked states in the drawing.

#### Text roles and minimum sizes

In `textRoles`, define an entry such as `"note": { "font": "Arial", "height": 0.09375 }`. Choose a
font from `FONTS` and optionally set `widthFactor` and `obliqueAngle`.

A capital prints at `height`, at least `minTextHeight`. The role ID becomes an uppercase style
name such as `NOTE`. Avoid `standard` because every drawing already has `Standard`.

To allow smaller revision entries, set `minTextHeight` on that role alone. For example,
`"revision": { "font": "Arial", "height": 0.0625, "minTextHeight": 0.0625 }` permits 1/16 in entries
under a 3/32 in minimum.

The main minimum still applies elsewhere, including fixed title block captions. Each discipline's
height must meet the minimum it inherits or sets.

Record a half-size issue with `issueSize: "half"`. A 3/32 in note prints at 3/64 in on that set. Run
`tsdraft docs text-sizes report.json` to see both heights.

Specify all heights at full size. The drawing, exported PDF and `lint` checks stay at full size.

#### Scales and dimension styles

A `scales` entry such as `"1in-10ft": { "label": "1\" = 10'", "ratio": 120 }` needs a positive
`ratio` and a `label` of at most 64 characters.

For `dimensionStyles`, select the text role and settings below.

| Setting                                                 | Fields                                                                                                                        |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Text and marks                                          | `role`, `arrowhead` and paper lengths `arrowSize`, `extensionOffset`, `extensionBeyond` and `textGap`                         |
| [Text position](dimensions.md#a-text-that-does-not-fit) | `textPlacement`, `textFit`, `textMove`                                                                                        |
| Pens                                                    | `dimensionLineweight`, `extensionLineweight`                                                                                  |
| `writing` per drawing unit                              | `precision`, `prefix`, `suffix`, `suppressZeros`, `measurementScale` and, for feet and inches, `fraction` and `fractionScale` |

A style only works with drawing units listed in `writing`.

On layouts, the style name is its uppercase ID, such as `DIMS`. Model-space names add the scale, as
in `DIMS-1in-10ft`. Reserve `standard` and avoid collisions across styles and scales.

#### Title blocks and sheet formats

Each entry in `titleBlocks` describes a generated block or a referenced drawing, the fields to
fill, `drawingArea` and `box`. See [Title blocks](title-blocks.md#the-title-block-of-a-standard).

An entry in `sheetFormats` selects paper, a title block, optional `plotStyle` and named zones. Use
`[left, bottom, right, top]` boxes inside the drawing area.

Every paper in `PAPERS` uses inches,
so millimetre standards cannot supply a sheet format.

For example,
`"arch-d": { "paper": "ARCH D", "titleBlock": "plain", "zones": { "views": [0.5, 2, 27.5, 23.5] } }`
reserves a zone for viewports.

#### Overrides by discipline

With `sheetFiles: "sheet-per-file"`, `layers`, `textRoles` and `dimensionStyles` can set
`byDiscipline` overrides. Each discipline has a drawing attached by xref and keeps its own layers.

With `"one-drawing"` a layer has one set of properties. `defineStandard` refuses `byDiscipline` in
that mode.

### `extends` and `null`

Use `extends` for a single parent. In TypeScript, pass a `Standard`. In JSON, use a path relative to
the document or a package specifier.

Cycles in `extends` cause an error.

| Child definition             | Result                                                                                                             |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Entry with an inherited name | Replaces the whole entry and keeps the parent's spelling. A child's `c-prop` replaces `C-PROP` and keeps `C-PROP`. |
| Field outside a section      | Replaces the parent's value, except that the child keeps the parent's `paperUnits`.                                |
| `null` entry                 | Removes the inherited entry. Removing a nonexistent entry causes an error.                                         |

After removing an entry, update any references to it. For example, a layer that names a removed pen
causes an error.

If you remove the parent's default sheet format or dimension style, set your own
`defaultSheetFormat` or `defaultDimensionStyle`.

## The built-in standard

`BUILT_IN_STANDARD` has the id `tsdraft` and the version `4`. Its version goes up when what it
states changes, and the CHANGELOG says so. Its layer names follow the layer name format of the
National CAD Standard.

| Setting                 | Value                              |
| ----------------------- | ---------------------------------- |
| `paperUnits`            | `in`                               |
| `minTextHeight`         | 0.09375 (3/32 in)                  |
| `linetypeScale`         | 0.5                                |
| `plotStyle`             | `monochrome.ctb`                   |
| `defaultSheetFormat`    | `arch-d`                           |
| `defaultDimensionStyle` | `dims`                             |
| `disciplines`           | `G` General, `C` Civil, `V` Survey |

### Built-in pens

| Pen      | Lineweight, mm |
| -------- | -------------- |
| `heavy`  | 0.7            |
| `bold`   | 0.5            |
| `medium` | 0.35           |
| `light`  | 0.25           |
| `fine`   | 0.18           |

### Built-in layers

| Layer         | Color | Linetype   | Pen      | Plots |
| ------------- | ----- | ---------- | -------- | ----- |
| `C-PROP`      | 7     | PHANTOM    | `heavy`  | yes   |
| `C-PROP-ADJC` | 8     | PHANTOM    | `fine`   | yes   |
| `C-PROP-MONU` | 7     | Continuous | `light`  | yes   |
| `C-SETB`      | 1     | DASHED     | `light`  | yes   |
| `C-BLDG`      | 5     | Continuous | `heavy`  | yes   |
| `C-PAVE`      | 8     | Continuous | `medium` | yes   |
| `C-ROAD-CNTR` | 8     | CENTER     | `fine`   | yes   |
| `C-ANNO-DIMS` | 8     | Continuous | `fine`   | yes   |
| `C-ANNO-TEXT` | 7     | Continuous | `light`  | yes   |
| `C-ANNO-SYMB` | 7     | Continuous | `medium` | yes   |
| `C-ANNO-TITL` | 7     | Continuous | `bold`   | yes   |
| `G-ANNO-TTLB` | 7     | Continuous | `medium` | yes   |
| `G-ANNO-NPLT` | 8     | Continuous | none     | no    |

The `C-` layers belong to `C` and `G-` to `G`. The library exports six linetypes, `DASHED`,
`HIDDEN`, `CENTER`, `PHANTOM`, `DASHDOT` and `DOT`.

### Built-in text and scales

| Arial role          | Printed height |
| ------------------- | -------------- |
| `note`, `dimension` | 3/32 in        |
| `label`             | 1/8 in         |
| `heading`           | 3/16 in        |
| `title`             | 1/4 in         |

Scales range from `1in-10ft` to `1in-100ft` (labels such as `1" = 10'`) and `1-8in-1ft` to
`3in-1ft` (such as `1/8" = 1'-0"`).

### Built-in dimensions and sheets

| Style                     | Result                                                                                                           |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `dims`                    | Tenths of feet with `'`, whole inches with `"`, whole millimetres. Architectural ticks with text above the line. |
| `feet-inches`             | Feet and inches to the nearest 1/16 in                                                                           |
| `arrows` (from version 2) | Hundredths of feet. Closed filled arrows and text centered in a break in the line.                               |

For ARCH D, see the
[`plain` title block and `arch-d` sheet format](title-blocks.md#the-title-block-of-a-standard).

## Drawing to a standard

Use `createDrawing({ standard })` for an R2018 drawing with the standard's linetype scale. Without a
standard, the builder works as before.

- Set `fields` for title block values shared across sheets.
- Under `"sheet-per-file"`, set `discipline` to the drawing's discipline for entries with
  `byDiscipline`.

### Layers and pens

Call `d.layer(name, draw)` to use a standard layer. The builder adds it on first use with the
standard's color, linetype, pen and plot flag.

Set drawing-specific states with `d.layer(name, { off, frozen, locked }, draw)`.

On an entity, use `pen` to name a standard pen. The only allowed `lineweight` values are `"ByLayer"`
and `"ByBlock"`.

### Text

Every text needs a `role`. Pass it to `text()` and `attribute()` in place of `height` and `style`.

| Location        | How the builder sizes text                                                      |
| --------------- | ------------------------------------------------------------------------------- |
| Layout or block | Uses the role's height directly.                                                |
| Model space     | Also requires a `view`. Scales text to print at the role's height in that view. |

For the plotted length of a label, use `measureText({ value, ...standard.textRoles.label }).length`.

### Views and annotation

Name a view at a standard scale with `const plan = d.view("plan", { scale: "1in-10ft" })`.

Use `plan.paper(length)` to convert paper lengths to model units. Like `fromPaper`, it returns zero
for zero or a result rounded to zero at six decimals. Text heights must stay positive.

| Situation                           | What to do                                                                                                                               |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Several viewports at the same scale | Reuse the view. One viewport can omit `id` to take the view's ID. Give each additional viewport its own ID.                              |
| Plan split at a match line          | Use [one view on two sheets](layouts.md#one-plan-on-two-sheets). Freeze side-specific notes in the other viewport where windows overlap. |
| Two elevations at one scale         | Give each a view and its own model area. Viewports show everything inside their windows.                                                 |

Viewports and annotation store the view ID in `view`. Writers omit it. `lint` warns
`viewport-shows-other-view` if a viewport shows annotation for another view at the same scale.

### Linework and symbols

To reserve linework for one view, use `d.line(from, to, { view: south })`. This records intent
without changing model coordinates.

If another view shows that wall, `lint` reports `viewport-shows-other-view` even at a different
scale. Omit `view` for shared geometry. Freeze its layer to hide it in a viewport.

### Inserts

For a block in paper units, such as a symbol with text roles, name the view when inserting it in
model space.

Use `d.insert(name, at, { view: plan })` to preserve its plotted size. For other blocks, use
`scale`.

### Dimensions

Name a standard dimension style by ID or use `defaultDimensionStyle`. In model space, name the view
too.

On first use, the builder creates the drawing's dimension style from these settings.

- The standard's sizes and the role's text style and height
- The `writing` settings for the drawing's units
- The view's scale in model space

### Layouts

Use `d.layout(name, { sheetFormat }, draw)` for a named sheet format or `d.layout(name, draw)` for
`defaultSheetFormat`.

Get a zone with `sheet.zone(name)`. Place and fill the
[title block](title-blocks.md#the-title-block-of-a-standard) with `sheet.titleBlock(fields)`.

### What the builder refuses

TypeScript rejects these calls for literals. At runtime the builder throws a `DrawingError`
identifying the call. For a missing name, the message explains how to add it.

`Layer "A-WALL" is not a layer of the standard "acme" version 2026.1. Add it to the standard, as layers: { "A-WALL": { color: 7 } } in defineStandard, or use one of its layers`.

| Call                                                                                       | Rule                               |
| ------------------------------------------------------------------------------------------ | ---------------------------------- |
| `layer()` with a name the standard lacks, or `layer("0")`                                  | `layer-outside-standard`           |
| `layer()` with `color`, `linetype`, `lineweight` or `plot`                                 | `layer-differs-from-standard`      |
| `linetype()`, or a linetype the standard lacks                                             | `linetype-outside-standard`        |
| A numeric `lineweight`, or a pen the standard lacks                                        | `pen-outside-standard`             |
| `textStyle()`, a text's `height` or `style`, or a text without a `role`                    | `text-style-outside-standard`      |
| A role the standard lacks, a text of model space with no view, or one elsewhere with one   | `role`                             |
| An insert in model space of a block whose texts have roles without `view`, or with `scale` | `role`                             |
| `view()` at a scale the standard lacks                                                     | `scale-outside-standard`           |
| A viewport with `ratio`, or with a view this drawing did not declare                       | `viewport`                         |
| `dimensionStyle()`, or a dimension style the standard lacks                                | `dimension-style-outside-standard` |
| A dimension in a unit its style's `writing` lacks                                          | `dimension-style`                  |
| A layout with `paper` or `plotStyle`, or a sheet format the standard lacks                 | `sheet-format-outside-standard`    |
| A layout whose name the leading CAD app's `AUDIT` takes for another layout's               | `duplicate-layout`                 |
| A title block's block or text style the drawing has with another definition                | `duplicate-block`                  |
| `createDrawing` with `linetypeScale` or for R12, or a discipline under `"one-drawing"`     | `standard`                         |
| A second layout, or a sheet without a number, under `"sheet-per-file"`                     | `sheet-per-file`                   |

Outside `layer()`, entities go on layer `0`. The builder allows that because blocks use layer `0`.
In model space or on a layout, `lint` reports it.

## `lint` and the standard

Use `lint(drawing, { standard })` for data from any source, including JSON. It checks the standard
after the CAD file rules.

For a plain standard from any copy of tsdraft, `lint` validates it and recomputes the hash. An
invalid standard produces one `standard` error.

- Without `standard`, the extra checks do not run. `toDXF` omits it, so a drawing can export
  despite violating the standard.
- Set `discipline` for `byDiscipline` entries. Omitting it skips all their forms and triggers
  `discipline-unknown`.

See [Rules](rules.md#a-drawings-standard) for the full diagnostic list.

## The command

Export the standard alongside the drawing to enable command checks.

```ts
export { standard };
export default d.build();
```

`tsdraft render` and `tsdraft dev` pass both exports to `lint` in the copy of tsdraft the drawing
imports. Standard errors give exit code 2. Warnings leave it unchanged.

Without the export, the command skips standard checks even if you built the drawing with a standard.

### Read the check result

In the JSON, `drawing.standard` gives the export's `id`, `version`, `hash` and `checked` flag.

| Result                   | Meaning                                                                                                                               |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| `checked: true`          | `lint` checked the drawing against the export.                                                                                        |
| `checked: false`         | The command warns `standard-unchecked`. Update the copy of tsdraft the drawing imports. It predates standards.                        |
| `drawing.standard: null` | The export is absent or lacks a readable string `id`, `version` or `hash`. For invalid exports, see the `standard` error from `lint`. |

The `tsdraft dev` page shows the ID and version beside the filename. It shows “not checked” when
`checked` is false.

### Preview a title block

For an xref title block, the command leaves the firm's file unopened. If the `xrefs` export supplies
a drawing under any capitalization of the xref name, pictures use that drawing.

Otherwise, if the standard passed its check and the title block supplies a `preview`, pictures use
that preview. The xref's `shown` is then true.
