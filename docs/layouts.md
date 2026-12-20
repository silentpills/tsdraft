# Layouts

Draw the plan once in model space. Add a layout for each printed sheet and use
[viewports](#a-viewport) to show the model at scale. Each R2018 layout becomes a tab and plots as
one page.

Here the lot measures 100 × 140 ft. Sheet C-101 shows it on ARCH D at 1 inch to 10 ft. The
half-inch margin belongs to the paper.

```ts
import { createDrawing, toDXF, toSVG } from "tsdraft";

const d = createDrawing({ units: "ft" });
d.layer("C-PROP", { color: 2, lineweight: 0.5 }, () => d.rect([0, 0], 100, 140));
d.layer("G-ANNO-NPLT", { color: 8, plot: false });

d.layout("C-101", { paper: "ARCH D" }, (sheet) => {
  // On the sheet, lengths are inches of paper from its lower-left corner.
  d.rect([0.5, 0.5], sheet.width - 1, sheet.height - 1, { lineweight: 0.7 });
  d.text([1, 1], "SITE PLAN", { height: 0.25 });
  // The model at 1" = 10', in a viewport whose border does not plot.
  d.layer("G-ANNO-NPLT", {}, () =>
    sheet.viewport([1, 2], 26, 21, { center: [50, 70], ratio: 120, id: "plan" }),
  );
});

const drawing = d.build();
toDXF(drawing); // opens on the sheet, ready to plot
toSVG(drawing, { layout: "C-101" }); // the sheet as it plots
```

## A layout

With `d.layout(name, { paper, plotStyle }, draw)`, everything in the `draw` callback goes on the
sheet. The current layer starts at `"0"`. Change it with `d.layer(...)`.

1. Add each layout once, in tab order. The leading CAD app opens on the first one. You can add any
   number of layouts.
2. Keep layout calls outside blocks and other layouts. Define blocks before `draw` and insert them
   inside it.
3. Position content using `sheet.name`, `sheet.paper`, `sheet.units`, `sheet.width` and
   `sheet.height`.
4. Make a view title or a callout go to another sheet in the PDF with `sheet.link()`. See
   [Links between sheets](plotting.md#links-between-sheets).

If `draw` throws, the builder releases the layout, its name, IDs and contents. Drawing-wide layers,
linetypes, text styles and xrefs created in the callback remain.

### Use a drawing standard

Call `d.layout(name, { sheetFormat }, draw)` to take paper and plot style from a named format. Or
use `d.layout(name, draw)` for the standard's `defaultSheetFormat`.

The sheet also provides `sheet.drawingArea`, `sheet.zone(name)` and `sheet.titleBlock()`. See
[Title blocks](title-blocks.md#the-title-block-of-a-standard).

Under a standard, names must also pass the leading CAD app's `AUDIT` comparison. For example,
`STRAßE` and `STRASSE` conflict even though the app can keep both tabs.

### Paper

Choose `paper` from `PAPERS`. The leading CAD app's `DWG To PDF.pc3` plotter offers these sizes as
full bleed, with no reserved margin. All layouts use landscape orientation, with the longer side
across.

| Paper    | Inches    |
| -------- | --------- |
| `ARCH A` | 12 by 9   |
| `ARCH B` | 18 by 12  |
| `ARCH C` | 24 by 18  |
| `ARCH D` | 36 by 24  |
| `ARCH E` | 48 by 36  |
| `ANSI A` | 11 by 8.5 |
| `ANSI B` | 17 by 11  |
| `ANSI C` | 22 by 17  |
| `ANSI D` | 34 by 22  |

Measure paper in inches from `[0, 0]` at the lower left. Text with `height: 0.125` prints 1/8 in
high regardless of model units.

**ARCH E orientation.** The plotter stores `ARCH_full_bleed_E_(36.00_x_48.00_Inches)` upright, 36
× 48 in. The landscape setup rotates the plot a quarter turn so the PDF is 48 × 36 in with upright
content. `PaperInfo.medium` includes the stored size and rotation.

Page setups need exact plotter names such as `ARCH_full_bleed_D_(36.00_x_24.00_Inches)`, which is
why the list is fixed. For an unknown name the leading CAD app uses matching dimensions if
available. Otherwise it plots nothing.

#### A paper of the firm's own

Give `paper` as an object for a size the firm adds to its `DWG To PDF.pc3`. It plots full bleed,
landscape, at 1:1.

```ts
d.layout("ROS-1", { paper: { name: "APOLLO 18X26", width: 26, height: 18 } }, (sheet) => {});
```

| Field           | Value                                                                            |
| --------------- | -------------------------------------------------------------------------------- |
| `name`          | 1 to 64 characters. `toSVG` writes it as `data-paper`                            |
| `width, height` | Across and up, above 0 and at most 200 in                                        |
| `units`         | `"in"`, the default, or `"mm"`                                                   |
| `media`         | The plotter's media name. Defaults to `APOLLO 18X26_(26.00_x_18.00_Inches)` here |

Add the same media to the firm's plotter configuration. A plotter without it plots at a size of
the same dimensions, or nothing.

### The page setup

Only the paper and plot style table vary between layouts.

| Setting          | Value                                        |
| ---------------- | -------------------------------------------- |
| Plotter          | `DWG To PDF.pc3`                             |
| What to plot     | The layout                                   |
| Scale            | 1:1                                          |
| Plot style table | One of `PLOT_STYLE_TABLES`, or a firm's own  |
| Lineweights      | Plotted, each line as wide as its lineweight |
| Orientation      | Landscape                                    |

`plotStyle` is one of `PLOT_STYLE_TABLES`, the color-dependent tables the leading CAD app
installs. Each plots a line as wide as its lineweight, apart from `DWF Virtual Pens.ctb`:

| Table                  | Colors                                                           |
| ---------------------- | ---------------------------------------------------------------- |
| `monochrome.ctb`       | Every color in black. The default                                |
| `acad.ctb`             | Each color in its own, and 7 in black                            |
| `Grayscale.ctb`        | Each color in a gray of its own, and 7 in black                  |
| `DWF Virtual Pens.ctb` | Each color in the color of its pen, and every line 0.254 mm wide |

`toSVG` uses the selected table's colors and widths. Under `DWF Virtual Pens.ctb`, all pens and
viewport borders plot at 0.254 mm.

Pen colors in that table can differ from the index. For example, 9 plots as `#c0c0c0` and 12 as
`#a50000`.

If the table is missing in the leading CAD app, it plots each pen in its own color.

#### A firm's own plot style table

Name a firm's color-dependent table, such as `"Apollo.ctb"`, by its file. `plotStyles.table`
gives model space and every layout without its own one table.

```ts
const d = createDrawing({ units: "ftUS", plotStyles: { table: "Apollo.ctb" } });
```

tsdraft does not read the table. `toSVG` and `toPDF` plot every color in black, as `monochrome.ctb`
does. Install the table beside the leading CAD app's own.

#### Named plot styles

Give `plotStyles.named` to plot with named styles of a `.stb` table. Each layer, and any entity
of its own, names its style. `Normal`, the default, is always there.

```ts
const d = createDrawing({
  units: "ftUS",
  plotStyles: { table: "Apollo.stb", named: ["Black", "Color", "Screened_50"] },
});
d.layer("V-CTRL-SYMB-S05A", { color: 1, plotStyle: "Black", description: "Control symbols" });
d.line([0, 0], [10, 0], { plotStyle: "Screened_50" });
```

| What the file holds  | Value                                              |
| -------------------- | -------------------------------------------------- |
| `$PSTYLEMODE`        | 0, named plot styles                               |
| `ACAD_PLOTSTYLENAME` | A placeholder for each style, `Normal` its default |
| A layer's 390        | Its style. An entity's 390 is its own              |
| Page setups          | The `.stb` table, for model space and each layout  |

A drawing that plots by color names a `.ctb` table, and one with named styles a `.stb`. `lint`
reports the other, and a style the drawing does not list, under the rule `plot-style`.

#### The model tab

Give `modelSetup` to name the model tab's page setup, as a firm's template does. It needs a
layout, since the model tab's page setup is held in its layout object.

```ts
const d = createDrawing({
  units: "ftUS",
  plotStyles: { table: "Apollo.ctb" },
  modelSetup: { name: "APOLLO MODEL" },
  modelLimits: "extents",
});
```

| Setting          | Value                                                     |
| ---------------- | --------------------------------------------------------- |
| Name             | `modelSetup.name`, with the rules of a layout's name      |
| Plotter          | `DWG To PDF.pc3`                                          |
| Paper            | `modelSetup.paper`, as a layout's. Missing, none is named |
| What to plot     | The extents of model space                                |
| Scale            | A custom 1:1, flags 1696: plot styles, lineweights, model |
| Plot style table | The drawing's `plotStyles.table`, or `monochrome.ctb`     |

Without `modelSetup`, the model tab keeps a page setup with no plotter. The leading CAD app sets it
up on the first plot.

`modelLimits` sets `$LIMMIN`, `$LIMMAX` and the model tab's limits. Give `"extents"` for the box
of what model space holds, or `[minX, minY, maxX, maxY]` in drawing units. Missing, or the extents
of an empty model space, they are 0,0 to 12,9.

### Names

Choose a unique tab name from 1 to 255 characters. The `LAYOUT` command rejects longer names.

| Avoid                                                           | What the leading CAD app does                                                                                              |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Leading or trailing spaces                                      | `-PLOT` can't find the name. An empty answer selects the current layout.                                                   |
| Control characters, the backtick and `< > / \ " : ; ? * \| , =` | The naming command rejects them even if the app opens an existing file containing them.                                    |
| `Model` in any case                                             | `MODEL` can invalidate the file. With `model` the sheet can disappear. A second `Model` can prevent the file from opening. |
| Case-only differences like `Sheet` and `SHEET` or `É1` and `é1` | The app keeps one tab and `AUDIT` reports a missing dictionary entry.                                                      |

Layout lookup uses a different case table than layer lookup. It includes Ÿ but omits many letters
added since about 2008.

For example, `Ꭰ1` and `ꭰ1` stay distinct, as do `straße` and `STRASSE` and composed and decomposed
é. The [standard](#use-a-drawing-standard) adds a stricter check.

## A viewport

Call `sheet.viewport(corner, width, height, { center, ratio, id, frozenLayers, twist })`. The
viewport is locked against zooming, like a locked `MVIEW` in the leading CAD app.

| Value                       | Coordinate system                                                                            |
| --------------------------- | -------------------------------------------------------------------------------------------- |
| `corner`, `width`, `height` | Lower-left corner and size on paper                                                          |
| `center`                    | Model point at the middle of the viewport, in drawing units                                  |
| `ratio`                     | Model length divided by plotted length in matching units, as for [`fromPaper`](../README.md) |
| `id`                        | Unique across entities and viewports                                                         |
| `frozenLayers`              | [Layers to hide in this view alone](#frozen-layers-and-a-twist), like `VPLAYER`              |
| `twist`                     | Counterclockwise degrees around the view center. Default 0. Stay within one turn either way. |

### Pick the ratio

| Printed scale | `ratio` |
| ------------- | ------- |
| 1 in = 10 ft  | `120`   |
| 1/8 in = 1 ft | `96`    |
| 1:50          | `50`    |

At 1:50, one inch of paper shows 50 inches, or 1,270 mm, in the model.

#### The scale list

Give `scales` to list a firm's scales in place of the leading CAD app's own. It offers them for a
viewport and for annotation, in the order given.

```ts
const d = createDrawing({
  units: "ftUS",
  scales: [
    { name: "1:1", paper: 1, drawing: 1 },
    { name: `1" = 20'`, paper: 1, drawing: 20 },
    { name: `1" = 2,000'`, paper: 1, drawing: 2000 },
  ],
});
```

`paper` units of the paper show `drawing` units of the model. The first scale of 1:1 is the unit
scale, which that app keeps whatever else is deleted.

Without the list, that app offers its own: architectural scales in inches.

The file stores rectangle height and visible model height. The CAD app divides the first by the
second to get the scale. `viewportView(viewport, paperUnits, units)` calculates the model height
and visible box from the ratio and units.

### Frozen layers and a twist

Use multiple viewports to show the same model in different ways. The [example
sheet](../examples/site-plan.ts) pairs a plan with a smaller, rotated key plan of the same lot.

```ts
d.layer("G-ANNO-NPLT", () =>
  sheet.viewport([21, 2], 6.5, 6.5, {
    center: [50, 70],
    ratio: 480,
    twist: 30,
    frozenLayers: ["C-ANNO-TEXT", "C-ANNO-DIMS"],
  }),
);
```

#### Hide a layer in one view

List the layer in `frozenLayers` to hide it without changing the model or other viewports.

Freezing an insert's layer hides its whole block. Layer `0` inside a block follows the insert's
layer.

Use a defined layer or a declared xref layer. For example, `frozenLayers: ["BASE|WALL"]` hides the
`WALL` layer of `BASE` and keeps the host's `WALL`. Names follow layer case rules and duplicates
count once.

The builder and `lint` check the xref and layer spelling. If the layer is missing from the
referenced file, the freeze hides nothing.

The host records the layer with color 7 and linetype Continuous. It sets `VISRETAIN` to 1 to
preserve the freeze.

Thawed CAD views may use these defaults. A supplied preview uses the referenced layer's own
properties.

#### Rotate the plan

At `twist: 30`, an eastbound line rises 30° on the sheet. Model text turns with it. Rotate a
paper-space north arrow by the same angle to keep it true.

The file stores the center after the twist in view coordinates to six decimals. `viewportView`
returns the bounding box around the rotated model rectangle, its `twist` and `displayCenter`.

### One plan on two sheets

In a drawing in feet under the built-in standard, both sheets can show the same plan:

```ts
const plan = d.view("plan", { scale: "1-8in-1ft" });
// Drawn once: the tag at the match line shows on both sheets.
d.layer("C-ANNO-TEXT", () => d.text([1104, 40], "F-2", { role: "label", view: plan }));
d.layout("S-101A", (sheet) =>
  d.layer("G-ANNO-NPLT", () => sheet.viewport([2, 2], 26, 20, { view: plan, center: [1004, 60] })),
);
d.layout("S-101B", (sheet) =>
  d.layer("G-ANNO-NPLT", () =>
    sheet.viewport([2, 2], 26, 20, { view: plan, id: "plan-b", center: [1208, 60] }),
  ),
);
```

If both viewports end at the match line, you're done. In an overlap, an annotation meant for one
viewport can appear in both.

1. Put that annotation on its own layer.
2. Freeze the layer in the other viewport.

An enlarged plan beside the whole plan still needs two views because the scales differ.

### The border

A viewport goes on the current layer. The layer controls the border without changing the view
itself.

| The viewport's layer | The border  | The view |
| -------------------- | ----------- | -------- |
| On, thawed, plots    | Plotted     | Plotted  |
| Off                  | Not plotted | Plotted  |
| Frozen               | Not plotted | Plotted  |
| Set not to plot      | Not plotted | Plotted  |

Offices typically hide the border by putting the viewport on a nonplotting layer. The builder
provides none by default, so create one as in the example above.

The leading CAD app plots a visible border as its thinnest line, regardless of the layer's
lineweight.

### Linetypes on a sheet

Judge dashes on the **layout**. The pattern and `linetypeScale` set a paper length independent of
viewport scale. `DASHED` at 0.5 prints a 1/4 in dash at both 1 in = 10 ft and 1 in = 20 ft.

On the model tab and in `toSVG` without `layout`, that dash measures 1/4 of a drawing unit. On a
100 ft plan, quarter-foot dashes may appear solid.

#### How the pattern fits

| Geometry                    | Fit                                                                                              |
| --------------------------- | ------------------------------------------------------------------------------------------------ |
| Line, polyline side or arc  | Use as many complete patterns as fit. Each end gets half the first dash plus half the remainder. |
| Circle                      | Round to the nearest whole repeat count, scale evenly and start with a dash at angle 0.          |
| Shorter than one repeat     | Solid                                                                                            |
| Pattern starting with a dot | Put a dot at both ends. Split the spare length between the gaps next to the end dots.            |
| Inside a block              | Same dash length except for an [unevenly scaled circle or mirrored arc](blocks.md#the-preview).  |

With `DASHED` at 0.5, each repeat has a 1/4 in dash and 1/8 in gap.

- A 9½ in line fits 25 repeats with 1/8 in left. Its end dashes measure 3/16 in.
- A 4 in diameter circle fits about 33.5 repeats, so it gets 34 slightly shorter ones.

#### Keep pipe labels and symbols on the line

1. Read the firm's linetypes with `parseLinetypes(text)`. A linetype's `marks` repeat its letters
   so they move with the pipe.
2. Set `linetypeGeneration: true` to continue the pattern past polyline vertices. Short segments
   between bends can then carry letters.
3. For shapes such as fence circles or insulation loops, copy the shape file beside the drawing for
   the CLI.
4. Pass the shape file's bytes as `shx` to `toSVG`, `toPDF` and `lint`. Missing shapes leave gaps
   and trigger `linetype-shape`.

## What is drawn on a sheet

Sheets use the same options and rules as model space for lines, circles, arcs, polylines, text,
block inserts and xref inserts.

| Where to draw | What to put there                                                                                |
| ------------- | ------------------------------------------------------------------------------------------------ |
| Sheet         | Border, title block, notes, legends, each view's title and its graphic scale                     |
| Model space   | Dimensions and labels you read in the plan. Size them with `fromPaper` for the viewport's ratio. |

Define a symbol once as a block. Insert it in model space at the plan's scale and in the sheet
legend at its plotted size.

Sheet inserts carry attributes. For a title block, insert a block with attribute definitions. [Title
blocks](title-blocks.md) also shows how to place a firm's border under the sheet as an xref.

Keep the border inside the paper. The leading CAD app clips half the width of lines along the left,
bottom and right edges. It omits lines along the top edge.

An `id` is unique in the whole drawing: model space, every block and every layout share one set of
ids.

## The preview

`toSVG(drawing, { layout: name })` draws a sheet as it plots.

The white sheet uses paper units. Lineweights and dashes keep their plotted sizes through each
viewport. The selected plot table sets colors and widths, including black for indexed colors under
`monochrome.ctb` and 0.254 mm lines under `DWF Virtual Pens.ctb`.

Each `data-viewport` group uses the viewport index. Its contents are scaled, twisted, filtered for
frozen layers and clipped to the intersection of the viewport, paper and picture.

| Preview detail           | Meaning                                                                                       |
| ------------------------ | --------------------------------------------------------------------------------------------- |
| Hidden first rectangle   | Visible part of the viewport, used for positioning                                            |
| Empty group with no clip | No visible area or nothing to draw in it                                                      |
| Only a border            | Check for viewport lint errors                                                                |
| Missing border           | Check that its layer is on, thawed and set to plot. `drawNoPlot` includes nonplotting layers. |

A plotted border uses the thinnest printable line except under `DWF Virtual Pens.ctb`, where it is
0.254 mm.

Without `layout`, `toSVG` draws model space.

## What lint reports

`lint` warns when a viewport extends past the paper or shows none of the model. It also warns
of a broken [link](plotting.md#links-between-sheets). For a rotated view,
it checks whether any model geometry reaches into the rotated rectangle.

| Viewport setting       | Error condition                                                                       |
| ---------------------- | ------------------------------------------------------------------------------------- |
| Ratio, width or height | Zero or less                                                                          |
| Twist                  | One full turn or more in either direction. DXF stores degrees and DWG stores radians. |
| Frozen layer           | The drawing has no such layer.                                                        |

`scale-list` reports a scale with no name, a size of 0 or less, or a name the list already holds
in either case of A–Z. `layout` reports `modelSetup` in a drawing without a layout, and limits
whose minimum is not below their maximum.

## Handles

`layoutHandles(name)` returns stable handles for the layout, its block record, both DXF block
boundaries and the viewport for the whole sheet. It lowercases A–Z in the layout name.

A named viewport or sheet entity uses `idHandle(id)`. These handles survive changes elsewhere in
the drawing.

## What a file holds

A drawing with sheets includes a layout dictionary and model tab. Each sheet gets its own page
setup and block. The block starts with a viewport for the whole sheet.

The leading CAD app discards a file missing its model tab or containing another viewport before
the whole-sheet viewport. `$TILEMODE` is 0, so the drawing opens on its first layout.

With no layouts, the writer keeps the original file structure. The leading CAD app supplies its
usual two empty layouts.

A drawing with `scales` holds the dictionary `ACAD_SCALELIST`, keyed `A0` and on, with a `SCALE`
object for each scale. `scaleListHandle()` and `scaleHandle(name)` give their handles, from the
names, with A–Z in lower case.
