# Text

Use `d.text` for a single label. For a note that wraps or includes inline formatting, use
[a paragraph](paragraphs.md). To check the printed sheet, jump to
[plotting problems](#find-plotting-problems).

## Styles and fonts

Set the font, width factor and slant once with `textStyle()` and the height on each label. The first
label below uses a named style. The second defines its style in place.

```ts
import { createDrawing, FONTS } from "tsdraft";

const d = createDrawing({ units: "ft" });
d.textStyle({ name: "NOTES", font: "Arial" });
d.textStyle({ name: "NARROW", font: "romans.shx", widthFactor: 0.8, obliqueAngle: 15 });
d.text([0, 0], "GENERAL NOTES", { height: 1, style: "NOTES" });
d.text([0, 2], "TITLE", { height: 2, style: { name: "TITLE", font: "Arial" } });
```

Without `style`, the drawing uses `Standard` in `txt.shx`. For a different face, choose an SHX
filename or a TrueType family name from `FONTS`. The type of those names is `Font`.

| Kind     | Fonts                                                                                                                                                  |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| SHX      | `txt.shx`, `monotxt.shx`, `simplex.shx`, `romans.shx`, `romand.shx`, `romanc.shx`, `romant.shx`, `complex.shx`, `italic.shx`, `isocp.shx`, `isoct.shx` |
| TrueType | `Arial`, `Calibri`, `Consolas`, `Courier New`, `Georgia`, `Segoe UI`, `Tahoma`, `Times New Roman`, `Trebuchet MS`, `Verdana`                           |

The SHX drafting alphabets ship with the 2025 release of the leading CAD app. The TrueType faces
ship with Windows.

CAD can silently substitute a missing font without an `AUDIT` warning. TypeScript rejects unlisted
literals. The builder and `lint` check dynamic names too.

### Adjust width and slant

| Setting        | Written range | Effect                                                               |
| -------------- | ------------- | -------------------------------------------------------------------- |
| `widthFactor`  | 0.01–100      | Widens or narrows characters before applying slant. Matches `STYLE`. |
| `obliqueAngle` | −85° to 85°   | Positive angles lean forward. Negative angles lean back.             |

Check both values at six decimals. `AUDIT` flags excessive slant and invalid factors such as 0,
0.0001 and 1000000.

For a height of 1 the top moves by the tangent of the angle, regardless of width factor. `toSVG`
and the drawing extents include that lean. A label takes its style's width and slant when written,
so changing a style with `textStyle()` changes subsequent files.

**Measuring capitals.** TrueType uses the capital `A` for height. An `H` can be slightly shorter
in Times New Roman, Georgia and Trebuchet MS.

## Using a TrueType file

For labels, paragraphs and multileader notes **in an existing drawing**, supply the regular face.
The [command](command.md#supplying-a-projects-fonts) searches the project's `fonts` folder, the
standard's `fontFiles` and `TSDRAFT_FONTS`.

In a script, pass the bytes to `readTextFont` and use the copy returned by `withTextFonts`.

```ts
import { readFileSync } from "node:fs";
import {
  measureParagraph,
  measureText,
  pictureDrawing,
  readDXF,
  readTextFont,
  withTextFonts,
} from "tsdraft";

const face = readTextFont("notes.ttf", readFileSync("fonts/notes.ttf"));
const file = await readDXF(readFileSync("plan.dxf"), { geometry: true });
const read = withTextFonts(file, [face]);
const picture = pictureDrawing(read);
const size = measureText({ value: "LEVEL 2", height: 0.125, fileFont: face });
const note = measureParagraph({ value: "SEE PLAN ABOVE", height: 0.125, width: 1, fileFont: face });
```

1. Match both family and filename when present. Paths and case do not matter. Use a static,
   regular `.ttf` or `.otf` face of TrueType outlines that permits subset embedding.
2. Build, check and write from `read` in the example. The original drawing and global font list stay
   unchanged.
3. For PDF, pass the same bytes in `fonts` under `face.family`. An SVG viewer needs the font. A
   new text style takes a `FONTS` name or a [registered face](#a-firms-own-faces).

The copy retains measurements only. Supply the faces again after another read or a JSON reload.

### When a supplied font gives an estimate

**Label position.** A stored start wins. Otherwise the preview flags the calculated start, which
may differ from CAD by a few font units. A capital A sets height, the Windows descent sets bottom
alignment and the actual letters set Middle.

`textStartOffset` returns the first point relative to the alignment point before rotation. It
returns `undefined` for unreliable placement. Look for missing glyphs, control codes, spaces
around centered text or a spacing accent in a Middle label.

**Wrapping.** Pass the returned style to `layoutMtext` or `measureMtext`. The file supplies
advances, end-letter bounds, underline descent and line and column heights. A font code in the
note can still select a different face.

Check `notes.approximate` for notes laid out with a supplied file. A letter's stored bounds can
extend past its ink and move the last word to another line. Stacks such as `\S1/2;` are estimates.

## A firm's own faces

A new drawing can set its text styles in any static `.ttf` or `.otf` face of TrueType outlines, of
any weight. Measure each face with `readFontFace` and register the list with
`createDrawing({ fonts })`. R2018 only.

```ts
import { readFileSync } from "node:fs";
import { createDrawing, fontFaceKey, readFontFace, toPDF } from "tsdraft";

const files = ["IBMPlexSansCondensed-Regular.ttf", "IBMPlexSansCondensed-Bold.ttf"];
const bytes = files.map((file) => readFileSync(`fonts/${file}`));
const fonts = files.map((file, i) => readFontFace(file, bytes[i]!));
const d = createDrawing({ units: "ftUS", fonts });
d.textStyle({ name: "PSR081-001X", font: "IBMPlexSansCondensed-Regular.ttf", height: 0.0805 });
d.text([0, 0], "HT1863", { style: "PSR081-001X" });
const pdf = toPDF(d.build(), {
  fonts: Object.fromEntries(fonts.map((face, i) => [fontFaceKey(face), bytes[i]!])),
});
```

| Part of the style | What the file holds                                                                     |
| ----------------- | --------------------------------------------------------------------------------------- |
| `font`            | The face's file name, which the style names as its font                                 |
| Extended data     | The family, and its pitch and family with 0x02000000 for bold and 0x01000000 for italic |
| `height`          | A fixed height. A text or paragraph without its own height takes it                     |

Measurements, wrapping, `toSVG` and `lint` use the face's own metrics. `toPDF` embeds each face
given under its `fontFaceKey`: the family, with ` Bold`, ` Italic` or ` Bold Italic` after it.

Install the same files beside the leading CAD app's fonts. A file it lacks plots in a stand-in.

The leading CAD app sets text only in an OpenType font of TrueType outlines, its tables `glyf` and
`loca`. `readFontFace` reads the outlines from the file's bytes, whatever its name, and refuses
these with a `RangeError`:

| File                                                                  | What to use instead                          |
| --------------------------------------------------------------------- | -------------------------------------------- |
| PostScript (CFF) outlines: tagged `OTTO`, or a table `CFF ` or `CFF2` | The build of the font with TrueType outlines |
| A collection, `.ttc` or `.otc`, of several faces                      | The `.ttf` or `.otf` file of one face        |

A style holds the file name as given, `.otf` included, and `toPDF` embeds a `.otf` as it does a
`.ttf`.

### A bold run in a paragraph

A paragraph in such a style can set a run in another registered face of its family with a `\f`
code. `b1` picks the bold face and `i1` the italic. `c` and `p` are kept as written.

```ts
const note: string =
  "\\pxqj;THE STATION IS A DISK. {\\fIBM Plex Sans Condensed|b1|i0|c0|p34;GEOMETRIC DATUMS:} NAD 83";
d.paragraph(note, { at: [0, 10], width: 6, style: "PSR081-001X", align: "left", valign: "top" });
```

The written MTEXT carries the codes as given. A family the drawing registers is no type the
compiler knows, so pass such a value as a `string`. `lint` refuses it in a style set in another font.

## Justification

Use `align` to choose the point along the label and `valign` for its vertical position.

```ts
d.text([50, 20], "LOT 12", { height: 2, align: "center", valign: "middle" });
d.text([100, 0], "CENTERLINE", { height: 1, align: "right" });
d.text([50, 10], "Dog", { height: 1, style: "NOTES", align: "middle" });
```

| `align`    | The point is                                    |
| ---------- | ----------------------------------------------- |
| `"left"`   | The left end of the text. The default           |
| `"center"` | Half way along the text                         |
| `"right"`  | The right end of the text                       |
| `"middle"` | Half way along the text and half way up its ink |

- **Keep the point in the letters as the words change.** Use `align: "middle"` alone. Omit
  `valign` or keep its default.
- **Keep one baseline through a row.** Use `align: "center", valign: "middle"` even if the labels
  contain different letters.

| `valign`     | The point is                                     |
| ------------ | ------------------------------------------------ |
| `"baseline"` | On the line the letters stand on. The default    |
| `"bottom"`   | At the bottom of the letters that reach below it |
| `"middle"`   | Half way up a capital                            |
| `"top"`      | At the top of a capital                          |

CAD receives the alignment point, so centering or right alignment needs no width estimate.

The builder omits the CAD modes "aligned" and "fit", which stretch a label between two points.

## How long a text is

Use `measureText` for column widths and line breaks. A capital in `txt.shx` advances a full
height, while an Arial capital advances about 0.9 heights.

```ts
import { measureText } from "tsdraft";

measureText({ value: "GENERAL NOTES", height: 0.125 }).length; // 1.583 in txt.shx
const { length, corners, descent, approximate } = measureText({
  value: "LOT 12",
  height: 2,
  font: "Arial",
  widthFactor: 0.9,
  obliqueAngle: 15,
  at: [50, 20],
  rotation: 30,
  align: "center",
  valign: "middle",
});
```

The second label, `LOT 12`, measures about **8.386 drawing units** along its rotated baseline. Its
`approximate` flag is `false`.

Only `value` and `height` are required, and the font defaults to `txt.shx`. To include the other
fields, spread a `Text` and its `TextStyle` into one object.

Extents, `toSVG` and `inspectText` all use the resulting box.

| Result        | How to read it                                                                                   |
| ------------- | ------------------------------------------------------------------------------------------------ |
| `length`      | Sum of advances minus trailing blank space, scaled by height and width factor. Excludes kerning. |
| `corners`     | Rotated capital box in order from baseline start to end, then top end to start.                  |
| `descent`     | Distance below the baseline, such as the tail of `g`. Excluded from the capital box.             |
| `approximate` | Check for unmeasured characters, control codes or outer spaces.                                  |

### Place the measured box

A centered point lies halfway along the baseline and a right-justified point lies at its end. Slant
shifts the top by height times the tangent of the angle.

| Vertical alignment | Offset from the baseline |
| ------------------ | ------------------------ |
| `top`              | One height up            |
| `middle`           | Half a height up         |
| `bottom`           | The font's descent below |

### Recognize an estimate

- `FONT_METRICS` covers U+0020–U+007E and U+00A0–U+00FF. Other characters use the width of `?`.
- `%%d`, `%%p` and `%%c` count as one character each (degree, plus-or-minus and diameter). Any
  `%%` sequence makes the result approximate.
- Leading or trailing spaces make centered and right-justified measurements approximate.

## Text as it plots

`toSVG` preserves spaces, starts each text at the measured position and sets `textLength`. Look
for `data-height` to see the requested height. Control codes `%%d`, `%%p` and `%%c` draw as their
symbols.

| Font                                     | What the preview preserves                                                                                                          |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| TrueType                                 | First point and character advances as in CAD PDF. A final overhanging `f` adds no stretch. CSS can use a generic fallback.          |
| SHX                                      | Drawn start and stroke length. A generic screen font assumes capitals are 0.7 of its size, so letter shapes and heights can differ. |
| [Command PNG](command.md#fonts-in-a-png) | Sizing based on the actual typeface used to draw each label                                                                         |

### Find plotting problems

Use `inspectText(drawing)` for conditions a valid file can still plot badly. These warnings do not
appear in `lint` and do not block `toDXF`.

| Rule                     | When it warns                                                   |
| ------------------------ | --------------------------------------------------------------- |
| `text-too-small`         | Below 3/32 in at full size with `checkTextSize: true`           |
| `text-overlaps-text`     | Overlap exceeds a tenth of the smaller height.                  |
| `text-leaves-boundary`   | A label extends past the closed polyline containing its point.  |
| `text-off-paper`         | A layout label extends off its paper.                           |
| `text-crossed-by-leader` | A leader shaft penetrates more than a tenth of the text height. |
| `leader-crosses-leader`  | Two shafts cross away from their ends.                          |

For drawings without a standard, call `inspectText(drawing, { checkTextSize: true })`. This checks
paper at 1:1, every
viewport showing the text and model space at a supplied `scale`. One warning per entity names the
smallest printed line and the required height.

With a standard, use `lint(drawing, { standard })` for role heights and minima.

### Check where an arrow lands

Set `checkLeaderTips: true` on `inspectText` or `inspectReadText`. A miss of more than **0.05 in
on paper** gives `leader-tip-off-target`. Change the distance with `leaderTipTolerance` in inches.

- A model arrow has to land at the supplied `scale` and in every viewport showing its tip.
- A paper arrow can land on its layout or through a viewport.
- Each tip can get its own warning. The `bounds` mark the tip.

By default any visible entity except the leader and its note counts. At 1:12, an arrow an inch
short of a switch might hit the symbol beside it. Give the switch an ID to check that specific
connection.

```ts
d.rect([1, -3], 6, 6, { id: "switch" });
d.leader("DISCONNECT", { style: "NOTES", at: [-12, 10], to: [1, 0], target: "switch" });
```

The tip at `[1, 0]` lies on the switch's left edge. For an edit or `over`, use the file handle as
`target`. The hint applies to source and edit previews and disappears on reopening the file.

The check follows insert strokes, hatch outlines and fills, and letter boxes. It skips off, frozen
and nonplotting layers. It ignores individual dashes, hatch gaps, image pixels and masks placed
later.

### Trace a collision

#### Boundaries and paper

The boundary is the smallest closed polyline around the text point. A sheet border, room or cell
can qualify. Four separate lines do not.

Text may cross a boundary or paper edge by a tenth of its height. Measure square to the baseline
at top and bottom and along it at each end. Text wholly outside always warns.

#### Leader shafts

Trace from tip through bends to the landing or note. The same checks apply to `leader()` output
and file geometry.

| Situation                   | Decision                                                                                                                     |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Shaft enters a text box     | Warn beyond a tenth of text height. Exempt a leader pointing within that tolerance of the whole paragraph, label or cell.    |
| Leader meets its own note   | Ignore. An old leader with separate note text may also end inside another text.                                              |
| Two shafts meet             | Warn beyond a tenth of the larger text height from all four ends. Shared tips and arrows aimed at another shaft are allowed. |
| Branches of one leader meet | Ignore crossings within a single leader.                                                                                     |
| No note to set height       | Use arrowhead size, or 1/100 of shaft length if there is no arrowhead.                                                       |

For each crossing pair, the later leader gets the warning. `other` names the earlier one. `bounds`
encloses the crossing with the relevant text height around it.

#### Read the warning location

- `bounds` encloses the plotted text, both overlapping texts or the text and intersecting shaft
  segment in the same space.
- `other` identifies the other text, polyline or leader.
- `entity` indexes model space or the named `layout`. Dimension labels use the dimension index.
  Inserted text uses the insert index and `attribute` gives the tag when relevant.

### Check text through a viewport

Only plotted geometry counts. Off and frozen layers stay out. Use `drawNoPlot` to include
nonplotting layers as in `toSVG`.

Model space and layouts are checked separately, with one exception. Each line of a paper
multileader note is checked against text, lines, polylines, circles and arcs visible through
rectangular viewports. Scale, twist and frozen layers apply.

- `text-overlaps-text` and `text-over-linework` identify the paper leader, zero-based `viewport`
  and model entity in `other`. Bounds are on paper. File reads can also carry `viewportHandle` and
  `otherHandle`.
- A mask hides linework. To flag strokes covered even by the margin, set `warnOnScreening: true`
  on either inspector. Look for `text-mask-covers-linework`.

#### If checks stop early

Whitespace-only labels are skipped. Expect at most one warning per text per rule in its space and
one per viewport. A leader can report each crossing separately.

**`text-check-capped` marks incomplete checks.** Look at where the warning says work stopped.
Later entities were skipped. Crowded text and closed polylines, deeply repeated inserts and
warnings quoting large amounts of text all count.

An insert walk follows text with ink, dimensions, closed polylines, attributes and the inserts
leading to them. A block of linework with one label costs two steps. Each visited block and
relevant item counts, and text counts by length.

Each insert gets 64 free steps. Together the walks also get the cost of visiting each block and
xref once, so a large xref placed once can be checked in full. `inspectText` accepts the same
`xrefs` as `toSVG` and can throw on an invalid drawing.

### Check additions to an existing drawing

Read with `geometry` and call `inspectReadText(read, { handles })`. This covers paragraphs,
attributes, dimension labels, multileader notes and both new and old leaders.

| Input                  | What gets checked                                                                                                                                           |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `handles`              | Problems involving a named text or leader. A pre-existing collision cannot hide a new one. Unselected entities are compared only with selected ones.        |
| `drawn`                | Include internal collisions for the listed inserts, such as new ones. Normally a block's own labels, leaders and outlines are exempt unless named directly. |
| `scale` with `handles` | Also report `text-over-linework` for model text. `otherHandle` gives the earliest nearby linework.                                                          |
| `added` with `handles` | Check printed size for new entities among the selection, including insert attributes.                                                                       |

For example, `inspectReadText(read, { handles, added })` checks printed size only for new entities
in the selection.

The result identifies the text with `handle` and the other text or leader with `otherHandle`.
Attributes count with their insert unless selected directly. Leader crossings count if either
leader is selected.

Edit renders supply the handles, additions and edit units. Use
[`placeCallouts`](editing.md#callouts-placed-clear) to find clear positions.

#### Compare new notes with existing ones

- `text-too-small` checks for print below 3/32 in on a layout, through a visible viewport or at
  the given model `scale`. For unitless models, supply `units` directly or in `scale`.
- `text-smaller-than-notes` can warn even without a known scale. It compares the first line of each
  existing single-line text, paragraph or multileader note.

The comparison excludes block labels, attributes, tables and dimensions.

A height must occur in more than half the notes on the same layer in the same space. With fewer
than two samples on that layer, the check uses all layers in that space. Ties and a single example
set no height.

#### Draw over a separate file

For a plan over a survey, use `inspectText(drawing, { over: { read, skipLayers } })` or `--over`
in [`tsdraft render`](command.md#the-json).

1. Read the underlying file with `geometry`. If its `$INSUNITS` disagrees with the drawing, the
   check throws `RangeError`.
2. Exclude whole file layers such as contours in `skipLayers`.
3. Read `overHandle` for the file entity. If your leader approaches the file's text, the warning
   belongs to your leader.

The check compares model text and leaders against file text, leaders, linework and symbols. It skips
collisions internal to the file.

### Treat linework as leaders

In `leaderLayers`, name layers where lines and open polylines form leaders directly in model space
or on a layout. Join consecutive segments only where exactly two written ends meet.

Exclude closed chains such as triangular arrowheads, polylines over 64 points or with bulges, and
lines or polylines with invalid coordinates. The remaining chains count for
`text-crossed-by-leader` and `leader-crosses-leader`. Without a scale either end can meet text.

### Clear on paper, under a plot scale

Supply the model plot `scale` in the form `fromPaper` takes. At 1" = 20' in feet,
`{ ratio: 240, units: "ft" }` turns 1/32 in on paper into **0.625 ft** in the model. Half that
clearance, 1/64 in, is 0.3125 ft.

```ts
inspectReadText(read, { handles, scale: { ratio: 240, units: "ft" } });
```

A line or polyline more than a tenth of the text height inside a dimension label triggers
`text-over-linework`. The warning names the dimension and identifies the stroke in `other`. Break
the grid line around the number to clear it.

With a scale, `inspectText` and `inspectReadText` also report how far the model falls short of
these paper clearances.

| Rule                     | Check on paper                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `text-overlaps-text`     | Keep 1/32 in between boxes.                                                                                   |
| `text-crossed-by-leader` | Keep 1/32 in from text along the whole leader, including tip, bends and landing. Only its own note is exempt. |
| `leader-crosses-leader`  | Warn on crossings more than 1/64 in from all four ends, or over 1/64 in of total collinear overlap.           |
| `text-over-linework`     | With `handles`, keep 1/32 in from file and edit linework. With `over`, check the underlying file only.        |

#### Identify a leader's own note

A multileader carries its note. For an old leader, use the text in group 340 regardless of
group 73. Otherwise look for the nearest relevant unclaimed text box within its own height of the
end.

A chain from `leaderLayers` has no designated tip. Use the closest text or paragraph at either end
that belongs directly to that space. An inserted symbol's name cannot become its note.

#### What counts as linework

- Lines, polylines, arcs, circles, splines, ellipses and dimension lines count. Spline and ellipse
  chords stay within 1/2048 in on paper.
- Use the symbol's rotated linework box for an insert. If a side exceeds 1/2 in on paper, test
  actual linework. Exempt the label's own insert.
- Table grids, hatches and leaders are excluded. A mask behind text does not hide linework from
  this clearance check.

Measure the nearest distance, including overlap. A paragraph uses one box around all its lines,
including for `text-leaves-boundary`. A short line below a long one inherits the same footprint.

#### Check units and scope

Layouts keep their usual rules. Without `scale` the ordinary checks still include
`leader-crosses-leader`.

Use `PLOT_RATIOS` from 0.01 to 1,000,000 and match drawing units to avoid `RangeError`. On a read
with missing, zero or unsupported `$INSUNITS` (such as 3 for miles), scale units apply. In an edit
file set `ratio` in the source for [the render](command.md#the-json).

## Escapes

To draw a degree sign, write `°`. To draw all seven characters of `\U+00B0`, write the literal
sequence.

To preserve the label on first open, the writer escapes carets and the backslash starting `\U+XXXX`
or `\M+NXXXX`.

**Recheck after a CAD save.** The leading CAD app can remove those escapes. After a DWG save and
reopen, `\M+18140` becomes U+3000. After a DXF save and reopen, `\U+00B0` also becomes a degree
sign.
