# Rules

Find the `rule` in a diagnostic, then check its `severity`, `item` and `call`. See the
[README](../README.md#checks) for where checks run.

| Report                                      | What to do                                                                         |
| ------------------------------------------- | ---------------------------------------------------------------------------------- |
| [File error](#errors)                       | Fix the value before writing DXF.                                                  |
| [Warning](#warnings)                        | Inspect the result. **`check-capped` blocks export** because checks stopped early. |
| [Standard diagnostic](#a-drawings-standard) | Check the firm's standard and the discipline supplied to `lint`.                   |

For a refused option, look up the method with `tsdraft docs`. For example, `tsdraft docs d.leader`
lists supported leader options. A misspelled top-level key can trigger `unknown-option` even if
supplied through a variable.

## Numbers

Check the value **after rounding to six decimals** for DXF and SVG. A positive size that rounds to
zero fails. A line that collapses to a point produces a warning.

Keep magnitudes below 1e100. The leading CAD app reads two exponent digits from DXF and can
silently interpret `1e+100` as `1e+10`.

## Errors

### Layer names and colors

Use a nonempty layer name without leading or trailing spaces. The leading CAD app discards the
drawing if it encounters a forbidden character.

- **Characters.** Exclude line breaks and ``< > / \ " : ; ? * | = ` ^ ,``. See the full list of
  [forbidden characters](layer-names.md#layer-name-characters).
- **Case.** `wall` and `WALL` name one layer. tsdraft keeps the first spelling and follows
  [CAD case rules](layer-names.md#layer-names-and-case), which differ from JavaScript's.
- **R12.** Use up to 31 characters from A–Z, a–z, digits, `$`, `_` or `-`. See
  [DXF versions](../README.md#dxf-versions).
- **Color.** Choose a whole number from 1 to 255.

### Sizes and single-line text

Keep radii, text heights and rectangle sizes positive after rounding. Values of 0.000001 or more
survive rounding. The leading CAD app substitutes its default height for zero-height text.

Keep coordinates, sizes and text rotations below 1e100 in magnitude. Write text on a single line.

| Exclude                                                | What the leading CAD app does |
| ------------------------------------------------------ | ----------------------------- |
| Characters above U+FFFF, including emoji in that range | Cannot read them from DXF     |
| Private-use characters U+E800–U+E8FF                   | Replaces them                 |

### Polylines and arcs

Count one side per point for a closed polyline and one fewer for an open polyline. If you supply
bulges or width pairs, give one per side.

Use a nonnegative constant width or nonnegative per-side widths. CAD treats a negative constant
width as zero but can keep negative per-side widths without an `AUDIT` error. See
[Polylines](polylines.md#checks).

Arc angles normalize from 0 up to 360°, so −90° becomes 270°. Within 0.000001° of a full turn, use a
circle. Equal written angles produce a zero-length arc.

### Paragraph text

For a `paragraph` error, use R2018 and check the
[paragraph rules](paragraphs.md#what-lint-refuses).

| Check      | Requirement                                                                                                        |
| ---------- | ------------------------------------------------------------------------------------------------------------------ |
| Size       | Positive written height and width when set. Line spacing factor 0.25–4.                                            |
| Codes      | Close braces within 16 levels. Use supported codes and terminate with `;` where required.                          |
| Font       | A member of `FONTS`. Bold requires TrueType. Italics are unsupported.                                              |
| Characters | Use the CAD ranges for height, width, slant, placement and color. Character spacing and overlines are unsupported. |
| Stacks     | Digits, capitals, spaces and `.`, `,`, `+` or `-`. Remove underlining or strikethrough before a stack.             |
| Columns    | Provide width plus count and height, a height alone or individual heights. A `\N` without columns warns.           |

### Images and underlays

Both require R2018. Supply a nonempty path relative to the drawing folder without `* ? < > | : "`.
Absolute paths can break on another machine.

| Check                                      | Requirement                                                                                           |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| [Image](images.md#what-lint-refuses)       | Give the same actual `pixels` for every use of a file. Both must be integers from 1 to 2,147,483,647. |
| Image size                                 | Keep width and height positive after rounding.                                                        |
| [Underlay](underlays.md#what-lint-refuses) | Use a page number string starting at `"1"` and two positive `pageSize` values.                        |
| Underlay appearance                        | Use integers from 0 to 80 for fade and 20 to 100 for contrast.                                        |
| Rectangular clip                           | Supply opposite corners of a nonempty rectangle aligned to the image or page.                         |
| Polygon clip                               | Supply at least three distinct points and at most 10,000 points.                                      |
| `invertClip`                               | Provide a clip.                                                                                       |

### Hatches, wipeouts and masks

See [Fills, wipeouts and masks](fills.md) for R2018 examples.

| Object                     | Check                                                                                                       |
| -------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `hatch`                    | At least one loop with three points or two joined by an arc. Supply one bulge per side if set.              |
| `wipeout`                  | At least three points that remain noncollinear when written. Sides cannot cross. `wipeoutFrame` is boolean. |
| Paragraph or leader mask   | Boolean or `{ color?, offsetFactor? }`. Color index 1–256, factor 1–5. Paragraphs must have no columns.     |
| Dimension style `textMask` | Boolean or `{ color }`                                                                                      |

#### Hatch patterns

For `hatch-pattern`, check both the definition in `patterns` and the placed
[pattern](fills.md#patterns).

| Check      | Requirement                                                                                                                      |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Definition | Use a linetype-compatible name, a single-line description and 1–32,767 lines.                                                    |
| Name       | Case-insensitive duplicates trigger `duplicate-hatch-pattern`. The hatch uses the first match.                                   |
| Line       | Keep angle, base point and offset finite and below 1e100 in magnitude. The across-line offset must stay nonzero at six decimals. |
| Dashes     | Supply at most 32,767 values below 1e100 in magnitude. They cannot all be zero.                                                  |
| Fill       | Omit `pattern` for a solid fill. Otherwise choose a name other than `SOLID` or supply `spacing`.                                 |
| Spacing    | Use `crossed` only with `spacing`. Keep `scale` and `spacing` positive after rounding.                                           |
| Placement  | Keep `angle` and `origin` finite and all magnitudes below 1e100. The loop box can span at most 1,000,000 pattern lines.          |

#### Hatch gradients

For `hatch-gradient`, remove `pattern` and any unknown fields. Choose a `name` from
`GRADIENT_KINDS`, a finite `angle` below 1e100 and a boolean `centered`.

Supply two `colors` or one `color` with `tint` from 0 to 1. Each RGB triple needs whole numbers
from 0 through 255. See [Gradients](fills.md#gradients).

### Ellipses, splines and points

Use R2018. Check values after rounding. See [Ellipses and splines](curves.md#checks) and
[Points](points.md#checks).

| Check          | Requirement                                                                                                       |
| -------------- | ----------------------------------------------------------------------------------------------------------------- |
| Ellipse        | Ratio above 0 and at most 1. Major axis different from `[0, 0]`.                                                  |
| Elliptical arc | Supply both parameters or neither. Use distinct angles from 0 up to 360°.                                         |
| Fit points     | At least two, or three when closed. Adjacent points must differ.                                                  |
| Fit tangents   | Exclude `[0, 0]`. Omit tangents for closed splines.                                                               |
| Control spline | Integer degree from 1 to `SPLINE_DEGREE_MOST`. A closed curve must return to the same point and direction.        |
| Control points | Use at least one more point than the degree. If weighted, give one positive weight per point.                     |
| Knot count     | Control point count plus degree plus one, up to `SPLINE_ITEMS` (32,767).                                          |
| Knot values    | Use a nondecreasing sequence with a positive drawn interval.                                                      |
| Point          | Finite coordinates and rotation from 0 up to 360°.                                                                |
| Point display  | Use `"dot"`, `"none"`, `"plus"`, `"cross"` or `"tick"`. Keep size or percent positive as written and below 1e100. |

### Linetypes

Use a defined linetype or `Continuous`. Entities can also use `ByLayer` or `ByBlock`, but layers
cannot. An unknown linetype can invalidate the drawing.

#### Define the name

[Linetype names](layer-names.md#linetype-names) follow layer naming and comparison rules. Under a
standard, choose one of its linetypes.

- **Built-ins.** Reserve `Continuous`, `ByLayer`, `ByBlock` and spellings `AUDIT` considers
  identical, including `Conti` plus a soft hyphen plus `nuous`.
- **First use.** Referencing `DASHED`, `HIDDEN`, `CENTER`, `PHANTOM`, `DASHDOT` or `DOT` defines it
  if missing.
- **Custom literals.** Set `linetypes` in `createDrawing` or keep the builder returned by
  `d.linetype(definition)`. Later calls cannot update an earlier variable's type.
- **Dynamic names.** tsdraft checks these at runtime.
- **Inline definitions.** Use `linetype: FENCE` to define a pattern on first use. Later definitions
  must match its pattern and description. Call `linetype()` to change it.

#### Check the pattern and marks

| Part        | Requirement                                                                                                        |
| ----------- | ------------------------------------------------------------------------------------------------------------------ |
| Pattern     | No lengths for solid, otherwise 2–12. `AUDIT` flags a single length. More than 12 can invalidate the drawing.      |
| Length      | Use 0 for dots. Dashes and gaps must survive rounding. Magnitudes of 0.000001 or more are safe.                    |
| Total       | Keep the sum of absolute lengths below 1e100.                                                                      |
| Description | One line of permitted text, at most 249 characters before CAD truncation                                           |
| `marks`     | Order by `after`, at most one per pattern length end. Marks and polyline `linetypeGeneration` require R2018.       |
| Text        | At least one character, positive written height and a defined text style (default `Standard`).                     |
| Text limit  | 256 characters total, counting one extra per text (512 bytes in DWG).                                              |
| Shape       | Integer `glyph` from 1 to 65535 in a named shape file. Given the file, `parseLinetypes` resolves names to numbers. |
| Shape scale | Must stay nonzero. A negative scale turns the shape 180°.                                                          |
| `orient`    | `relative`, `absolute` or `upright`                                                                                |

### Text styles and alignment

Use `Standard` or a style the drawing defines. To change an existing definition, call `textStyle()`.

| Check         | Requirement                                               | What the leading CAD app does                                      |
| ------------- | --------------------------------------------------------- | ------------------------------------------------------------------ |
| Name          | Follow layer naming rules.                                | Discards the drawing for a forbidden name.                         |
| Duplicate     | Define each name once. `notes` and `NOTES` are one style. | Keeps the first style. `AUDIT` flags the same pairs as for layers. |
| `Standard`    | Every drawing includes it. Never redefine it.             | Silently uses it for text with an unknown style.                   |
| Width factor  | 0.01–100, the `STYLE` range                               | `AUDIT` flags nonpositive values, 0.0001 and 1000000.              |
| Oblique angle | −85° to 85°                                               | `AUDIT` flags styles and text outside this range.                  |

If you supply a definition inline, match the existing font, width factor and oblique angle for that
name.

Choose a font from `FONTS`. These fonts come with Windows or the 2025 release of the leading CAD
app. The app substitutes missing fonts without an `AUDIT` warning.

| Setting       | Values                                          |
| ------------- | ----------------------------------------------- |
| SHX font      | Filename, such as `txt.shx`                     |
| TrueType font | Typeface, such as `Arial`                       |
| `align`       | `"left"`, `"center"` or `"right"`               |
| `valign`      | `"baseline"`, `"bottom"`, `"middle"` or `"top"` |

### Pens, colors and layers

Choose a lineweight in millimetres from the table. The leading CAD app discards a drawing if an
entity uses any other lineweight.

| Range (mm)       | Allowed lineweights (mm)         |
| ---------------- | -------------------------------- |
| Below 0.2        | 0, 0.05, 0.09, 0.13, 0.15, 0.18  |
| 0.2 to below 0.5 | 0.2, 0.25, 0.3, 0.35, 0.4        |
| 0.5 to below 1   | 0.5, 0.53, 0.6, 0.7, 0.8, 0.9    |
| 1 and above      | 1, 1.06, 1.2, 1.4, 1.58, 2, 2.11 |

- **Entity color.** Use an index from 1 to 255 or a true color with three integers from 0 to 255.
- **Inherited color.** Use `"ByBlock"` or `"ByLayer"` by name. CAD stores them as 0 and 256
  respectively.
- **Layer `0`.** Keep it thawed. It's the current layer, which the leading CAD app cannot freeze.
- **Linetype scale.** Apply the same size rules as for a radius. The leading CAD app reads
  nonpositive scales as 1.
- **Description.** Keep a layer's `description` to 255 characters with no control character.
- **Plot style.** `plot-style` reports a style that is not one of the drawing's `plotStyles.named`.
  It also reports a page setup's table of the other mode, `.ctb` against `.stb`.
- **Scale list.** `scale-list` reports a scale without a name, with a size of 0 or
  less, or whose name the list holds already. See [The scale list](layouts.md#the-scale-list).

**R12** supports only `Continuous`, with no linetype scale, lineweights or layer states. Entities
draw ByLayer without individual color, linetype or lineweight. R12 uses `Standard` text, left on the
baseline, with no custom text styles.

### Block names and inserts

Use R2018 for blocks and inserts. Define each block once. See [Names](blocks.md#names) for how CAD
compares names.

| Check         | Requirement                                                    | What the leading CAD app does                                         |
| ------------- | -------------------------------------------------------------- | --------------------------------------------------------------------- |
| Name          | Follow layer naming rules.                                     | Discards the drawing for a forbidden name.                            |
| Length        | At most 255 characters                                         | `BLOCK` refuses longer names.                                         |
| Initial `*`   | Reserved for CAD-generated blocks                              | `AUDIT` flags other blocks with this prefix.                          |
| Duplicate     | Avoid pairs like `TREE` and `tree`, or `straße` and `strasse`. | Silently merges both sets of entities into one block.                 |
| Insert target | Name a defined block.                                          | `AUDIT` flags missing blocks. The app cannot save the drawing as DXF. |
| Recursion     | Never insert a block into itself, even indirectly.             | `AUDIT` reports self-referencing blocks.                              |
| Insert scales | Both must stay nonzero after rounding.                         | Reads zero as 1.                                                      |

### Attributes

Use R2018 for attributes. Each insert sets values by tag. The block's definitions supply each
attribute's position, height and style.

| Check         | Requirement                                                                 | What the leading CAD app does                                    |
| ------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Tag           | Supply a nonempty tag.                                                      | `AUDIT` flags empty tags.                                        |
| Case          | Exclude lowercase `a` through `z`.                                          | `ATTDEF` stores capitals. `-ATTEDIT` cannot find lowercase tags. |
| Duplicate     | Use each tag once per block. The tag determines the definition's handle.    | Discards the drawing if two objects share a handle.              |
| Insert values | Set only defined tags. tsdraft cannot write a value without its definition. | Keeps attributes even if the block lacks their tags.             |

Apply single-line text rules to tags, prompts and values. Check the definition's height, style and
justification as you would for text.

After applying the insert scale, check each attribute again.

- **Slant.** Stay within ±85°. `AUDIT` flags steeper angles.
- **Width factor.** Keep it between 0.01 and 100 inclusive. `AUDIT` flags a factor of 750000.
- **Position.** Keep each coordinate below 1e100 in magnitude.

### Xref names and paths

Use R2018 for xrefs. The leading CAD app treats an xref as a block, so follow block naming rules.
Choose a name unique across both blocks and xrefs.

- **Case-only duplicates.** The app discards the drawing.
- **Other equivalent names.** The app silently combines names like `straße` and `strasse` into one
  xref.

The referenced file supplies the geometry. Omit entities, base point and attribute definitions from
the xref, and set no attributes on its inserts.

#### Check the xref path

Write the path relative to the drawing's folder on one line of valid text. Exclude `* ? < > | : "`
and tabs.

| Check                  | Requirement                                 | What the leading CAD app does                                               |
| ---------------------- | ------------------------------------------- | --------------------------------------------------------------------------- |
| Empty path             | Supply a path.                              | Otherwise looks for a DWG with the xref's name.                             |
| File type              | Reference a DWG. Never end in `.dxf`.       | Reports a load failure for DXF and draws nothing.                           |
| Start                  | Omit leading `/`, `\` or a drive like `C:`. | Accepts absolute paths but may load the wrong file.                         |
| Characters             | Remove forbidden characters and tabs.       | Cannot find the file.                                                       |
| Quotes                 | Omit surrounding quotes.                    | Uses the path inside the quotes.                                            |
| Final dot              | Allowed only after `.dwg`.                  | For `base.`, looks for `base..dwg` and finds nothing.                       |
| Length                 | At most 32,000 characters                   | Cannot find paths exceeding 32,767 characters including the drawing folder. |
| Private-use characters | Follow the text exclusions.                 | Replaces these characters on save.                                          |

**Absolute paths.** If the folder is missing on another machine, the app can load a same-named file
from the drawing folder. It reports the xref as loaded.

**Backslashes.** Before `M+` followed by a digit from 1 to 5 and four hex digits, use `/` instead of
`\`. After saving, CAD reads `\M+10041` as one character and looks for a different file.

### Layouts and viewports

Use R2018 for layouts. Define layouts outside blocks and other layouts, and define blocks outside
layouts.

The leading CAD app's `LAYOUT` command rejects invalid [names](layouts.md#names). Check each part of
the name.

- **Length.** Use 1–255 characters.
- **Characters.** Exclude control characters and `< > / \ " : ; ? * | , =` and the backtick.
- **Spaces.** Remove leading and trailing spaces or `-PLOT` cannot find the layout.
- **Reserved name.** CAD reserves `Model` in every case for the model tab.
- **Duplicates.** `Sheet` and `SHEET` name one layout. CAD keeps one and `AUDIT` reports the other
  missing from the layout dictionary.

| Check            | Requirement                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------------- |
| Paper            | Choose from `PAPERS`, or give a firm's own size. If the plotter recognizes neither, it plots nothing.   |
| Plot style table | Choose from `PLOT_STYLE_TABLES`, or name a `.ctb` or `.stb` file. A missing table plots without one.    |
| Viewport         | Give points for corner and center, valid sizes for width and height, and a positive ratio.              |
| Model height     | The file stores visible model height in place of scale. Keep it nonzero after rounding and below 1e100. |

### Dimensions

Use R2018 and name a defined dimension style. The leading CAD app reserves `Standard` for itself and
discards drawings that reference missing dimension styles.

- **Name.** Use a unique name of up to 255 characters following layer naming rules. Choose a
  defined text style.
- **Sizes.** Text height and both scales must be positive. Arrow size, extensions and gap can be
  zero.
- **Value.** Use integer precision 0–8 and an arrowhead from `ARROWHEADS`. `AUDIT` flags most
  violations. See [Dimensions](dimensions.md#what-lint-reports).

#### Labels and measured values

Round the measured value to the style's precision before checking its magnitude and digit count.

| Check                   | Limit                                                      | What the leading CAD app does               |
| ----------------------- | ---------------------------------------------------------- | ------------------------------------------- |
| Prefix, suffix and text | Exclude `\`, `{` and `}`.                                  | Reads them as formatting.                   |
| Prefix                  | Exclude `<>`.                                              | Uses `<>` for the measurement.              |
| Custom text             | Include a non-space character.                             | Draws nothing for empty or all-space text.  |
| Alternate units         | Never combine `[]` with `<>`.                              | Repeats the measurement in alternate units. |
| Measurement             | Measure a nonzero value.                                   | Labels a zero measurement `0`.              |
| Magnitude               | Below 100,000,000 after rounding                           | Drops decimals for larger values.           |
| Precision               | At most 15 digits after rounding                           | Calculates the 16th digit itself.           |
| Text fit                | Fit text between extension lines for closed filled arrows. | Turns the arrows outward if space runs out. |

- **Scaled sizes.** Keep each scaled style size and every drawn coordinate below 1e100 in magnitude.
  Scaled text height and nonzero arrow size must survive rounding.
- **Linear angle.** tsdraft limits the angle to −360° through 360° to give each direction one angle.
- **Blocks.** Keep dimensions outside blocks. The leading CAD app skips dimensions inside blocks
  when opening the file.
- **Ticks.** Reserve `_ArchTick` and `_Oblique` in every case. CAD uses these blocks to draw ticks.
- **Appearance.** Choose from the style's listed options. Use stacked fractions only for feet and
  inches. Omit [unsupported dimension features](dimensions.md#what-lint-reports).

### Leaders

- Define a unique style following dimension style naming rules. Reserve `Standard`. Both leader
  and style must reference defined text styles.
- Keep text height, scale and note width positive. Arrow size, landing and gap can be zero.
- Use `LEADER_ARROWHEADS` and `LEADER_ATTACHMENTS`. Supply a boolean mask or a color index and
  factor from 1 to 5.
- For a block leader, name a defined block and remove note-only settings. See
  [Leaders](leaders.md#what-lint-reports).
- **Note.** Include at least one paragraph with a non-space character. Exclude `\`, `{` and `}`.
- **Shafts.** Supply at least one shaft. Each shaft's first segment must retain length at six
  decimals. Keep every drawn magnitude below 1e100.
- **Placement.** Use R2018 and keep leaders outside blocks.
- **Arrowheads.** Reserve `_Open`, `_Dot` and `_None` in every case. The leading CAD app uses these
  blocks for leader arrowheads.

### IDs and handles

Give each entity, including each viewport, a unique [ID](format.md#ids). Check uniqueness across
model space, blocks and layouts without regard to case.

Use 1–64 characters. Choose letters (A–Z or a–z), digits, `.`, `-` and `_`.

The leading CAD app discards drawings with duplicate handles. In rare cases, distinct IDs produce
the same handle. Check [entity IDs](format.md#an-id-gives-a-handle) as well as
[block names and attribute tags](blocks.md#handles).

### Drawing data and fields

Set `format: 0`. See [Format 0](format.md#format-0) for the record shapes. `lint` accepts plain
data and reports a missing or mistyped field, an unknown entity `kind`, non-array list, empty slot
or non-object item by path.

For example, `entities[3].from must be a point, [x, y]` identifies the bad value. `item` gives the
containing record to omit, such as `entities[3]` or `layouts[0].viewports[1]`. An unsupported
paper or a viewport with no drawable view also carries `item`.

| Where the bad value occurs                             | Rule                                                         |
| ------------------------------------------------------ | ------------------------------------------------------------ |
| Linetype, text style, block or attribute               | `linetype`, `text-style`, `block` or `attribute`             |
| `xrefs`, `dimensionStyles`, `leaderStyles`, `patterns` | `xref`, `dimension-style`, `leader-style` or `hatch-pattern` |
| Layout or viewport                                     | `layout` or `viewport`                                       |
| Other records, including sheet entities                | `format`                                                     |

An invalid shape skips the rest of the checks for that object. References to it get no additional
error for that failure. An object shared in code is reported where first encountered.

**Unrecognized fields.** The message can suggest a spelling, as in
`layers[1]: unknown field "colour". Did you mean "color"?`. A field from another kind, such as
`scale` on text, gets no hint. Remove unsupported fields such as `thickness`.

**Plain data only.** A `Proxy` runs its own traps on access. Their work, exceptions and failure to
return can affect `lint`.

### Tables and inherited definitions

- For `table` or `table-style` errors, check
  [cell counts, spans, dimensions and style names](tables.md#what-lint-reports). Define each style
  once before use to avoid `duplicate-table-style` and `undefined-table-style`.
- For `file-definition`, an edit is trying to redefine something the original file owns. Reuse its
  definition or choose a new name for the [addition](editing.md#additions).
- For `entity-transparency`, check the [transparency range and exceptions](transparency.md).

## Warnings

A warning normally allows DXF export. The exception is [`check-capped`](#check-capped).

| Rule                     | What to look for                                                                                                                                     |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `zero-length`            | A line, polyline or arc has no length, possibly after rounding.                                                                                      |
| `text`                   | Inspect `%%` codes in text, dimension labels, prefixes, suffixes and leader notes. CAD stores them literally but displays `%%d` as ° and `%%%` as %. |
| `paragraph-code-in-text` | A single-line label contains paragraph formatting. Use `d.paragraph` if formatting was intended.                                                     |
| `xref`                   | An unplaced reference may be purged when the file opens.                                                                                             |
| `viewport`               | The viewport extends beyond the paper or its view contains nothing from model space.                                                                 |
| `link`                   | A [sheet link](plotting.md#links-between-sheets) goes to a missing sheet or entity, or its rectangle is empty or reaches past the paper.             |
| `linetype-shape`         | Check that `shx` includes a readable file containing the specified shape. The drawing stores a filename. A missing shape leaves a gap in the plot.   |

### `check-capped`

**`lint` stopped at the location in the warning.** The remaining entities are unchecked. Like an
error, this warning makes `toDXF` throw `DrawingError`.

Inspect the exception's `diagnostics`. Other code can throw `DrawingError` for its own checks.

The repeated checks allow 500,000 work units plus 16 per entity and attribute definition. A shared
list counts once when calculating that allowance. Look for repeated work in these places.

- Attributes an insert places, handles beyond its first 64 and repeated searches for tags of 256
  characters or more.
- Dimension style prefixes and suffixes read for each dimension.
- Paths back through block cycles when naming their members in errors.
- Model and layout extents used by DXF and viewports.
- In drawings built in code, repeated reads of shared lists, lists of 64 or more points and insert
  values past the first 64.
- Repeated reads of strings of at least 256 characters in those drawings.

Other checks take time proportional to the stored drawing. Even deeply nested blocks are checked
by what they contain.

## A drawing's standard

Use `lint(drawing, { standard })` to apply firm rules to a drawing from any source, including JSON.
Set `discipline` for entries with discipline-specific fields.

Without `standard`, `lint` skips these checks. Standard violations alone allow `toDXF` to write the
file and CAD to open it.

`lint` validates standards from any copy of tsdraft and recomputes the hash. Invalid data or a
mismatch produces a single `standard` error and stops the standard checks.

### Errors in layers, linetypes and pens

| Rule                             | What to check                                                                                                           |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `layer-outside-standard`         | Choose a defined layer. Layer `0` belongs inside blocks for insert inheritance. It fails in model space or on a layout. |
| `layer-differs-from-standard`    | Compare color, linetype, lineweight and plot flag. Each mismatch reports separately.                                    |
| `linetype-outside-standard`      | Use a linetype in the standard.                                                                                         |
| `linetype-differs-from-standard` | Check pattern, marks, description and drawing linetype scale.                                                           |
| `pen-outside-standard`           | Match an allowed pen. `ByLayer` and `ByBlock` are always available.                                                     |

### Errors in styles and text height

| Rule                                    | What to check                                                                                                                                                        |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `text-style-outside-standard`           | Use a role or title block style. Text, attribute definitions and independent leader overrides need a role's style. `Standard` does not qualify.                      |
| `text-style-differs-from-standard`      | Compare font, width factor and oblique angle with the role.                                                                                                          |
| `height-off-role`                       | Compare plotted height with the role, including each line of a leader note shown at the correct scale.                                                               |
| `height-below-standard`                 | Check full-size `minTextHeight`, including leader note lines. A role's own minimum replaces the general minimum.                                                     |
| `dimension-style-outside-standard`      | Check the uppercase style ID on paper (`DIMS`) or the ID with scale in model space (`DIMS-1in-10ft`).                                                                |
| `dimension-style-differs-from-standard` | Check text style, sizes, arrowhead, scale and writing. Each mismatch reports separately. Missing writing rules for drawing or paper units trigger `dimension-style`. |
| `leader-style-outside-standard`         | Use the named style for paper (`NOTES`) or model scale (`NOTES-1in-10ft`).                                                                                           |
| `leader-style-differs-from-standard`    | Check text style, height, arrowhead, sizes, attachment and scale. Each mismatch reports separately.                                                                  |

### Errors in sheets and scales

| Rule                                      | What to check                                                                                            |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `scale-outside-standard`                  | Match the viewport ratio to a listed scale.                                                              |
| `dimension-off-scale`, `leader-off-scale` | Match style scale to viewport ratio. Use a paper style on a layout.                                      |
| `sheet-format-outside-standard`           | Check paper against available formats and plot style against the selected format.                        |
| `viewport-outside-drawing-area`           | Keep the viewport within the drawing area and outside the title block box.                               |
| `title-block-differs-from-standard`       | Check the definition and whether the layout inserts a different sheet format's block.                    |
| `sheet-per-file`                          | For `sheetFiles: "sheet-per-file"`, allow at most one layout and use a sheet number valid as a filename. |
| `layout`                                  | In `"one-drawing"` mode the sheet number must match the layout name.                                     |
| `standard`                                | Check the standard data, use R2018 and choose a known `discipline` only in sheet-per-file mode.          |

### Warnings about a standard

| Rule                         | What it means                                                                                                                                        |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sheet-format-ambiguous`     | Several formats share the paper. No title block matches or plot style cannot distinguish matches. Drawing area, title block and fields go unchecked. |
| `title-block-missing`        | No insert for the chosen format's title block.                                                                                                       |
| `title-block-field-unset`    | An omitted attribute uses the definition's default.                                                                                                  |
| `title-block-field-overflow` | `measureText` puts the field value past its box.                                                                                                     |
| `discipline-unknown`         | Without a discipline, none of the discipline-specific versions of an entry was checked.                                                              |

#### `viewport-shows-other-view`

Move the views apart in model space or freeze the unwanted layer in the affected viewport. For
example, check for adjacent elevations or plan notes on a furniture plan.

You get one warning per affected viewport. For text, inserts, dimensions and leaders, `lint` checks
for content meant for another view at the same scale. It checks tagged linework at every scale.

- **View match.** `lint` compares the entity's `view` with the viewport's `view` or, if missing, its
  ID. It skips entities without `view`.
- **Visibility.** The geometry check accounts for viewport twist and frozen layers. Dash gaps and
  overlaid masks cannot suppress the warning.

#### `standard-check-capped`

One warning identifies where repeated standard checks stopped. Both groups count each error by
message length.

| Check                        | Other work counted                                                                                       |
| ---------------------------- | -------------------------------------------------------------------------------------------------------- |
| Heights and dimension scales | Each text, traversed insert and block item. The first read of each name counts by length.                |
| Dimension labels             | Style name, text, prefix, suffix and text style count toward the height and scale checks.                |
| Layers, pens and styles      | Each reread of a list in another block and each occurrence of a shared string of 256 characters or more. |

Text checks skip blocks that cannot draw text. Walking those blocks adds no work to the text check.

Other checks scale with the drawing, standard and diagnostics. For a standard supplied as data,
each pair of names the leading CAD app considers identical gets its own problem.

### How the standard checks a sheet

**Sheet format.** Match by paper, then by inserted title block and plot style table when several
formats share the paper. If they share a title block, `lint` checks against that block.

**Text height.** Check each viewport where the text box meets the view and the layer is visible,
thawed and plotting. Compare heights at six decimals.

- In a viewport, multiply text height by insert scale and viewport scale.
- On a layout, multiply text height by insert scale alone.

**Title block.** Compare the JSON for the block and nested blocks, text and attribute styles, entity
linetypes, and xref names and paths.

An exact match exempts the contents from pen, text style and role-height checks.
`height-below-standard` still applies. Missing or differing definitions restore all checks.
