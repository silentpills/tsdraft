<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Surfside-Software/tsdraft/main/docs/assets/tsdraft-logo-dark.svg">
  <img src="https://raw.githubusercontent.com/Surfside-Software/tsdraft/main/docs/assets/tsdraft-logo-light.svg" alt="tsdraft" width="292" height="64">
</picture>

Building design, written as code, so agents can do it and engineers can check it.

tsdraft is the first part: an MIT TypeScript library that writes 2D CAD drawings. It
writes DXF and DWG for CAD programs and SVG for a preview, plots sheets to PDF, and reads
and edits DXF and DWG files. Before it writes a file, it refuses a drawing that breaks a rule
the leading CAD app holds a file to, such as a layer name that makes that app discard
the whole file. `tsdraft dev` redraws the drawing on every save, so you, or an agent,
can see each change.

**Can I generate a DXF from TypeScript?** Yes. `npm install tsdraft`, draw with
`createDrawing`, and `toDXF(drawing)` returns the DXF as a string, R2018 by default or
R12. It needs no CAD program and runs in Node or a browser.

**Can I read a DWG locally?** Yes. The [built-in reader](docs/reading.md#dwg)
in tsdraft 0.8.1 and later supports DWG file formats from 2000 through 2018.
Install tsdraft in your project, then use your drawing path and sheet name.

```sh
npx tsdraft shows plan.dwg --sheet A-101
npx tsdraft render plan.dwg
```

**Does tsdraft write DWG?** Yes, from tsdraft 0.9.0. `toDWG(drawing)` returns a 2018
format DWG as bytes, and `tsdraft write` saves an edit file's changes to a firm's DWG. Both
run locally, with no CAD program, account or upload. See [DWG](#dwg) for what a DWG
cannot hold.

Using Claude Code or Codex? [Install the local plugin](#claude-code-and-codex).
For other agents, connect `npx tsdraft mcp` and read [the guide for agents](docs/guide.md).

[![npm](https://img.shields.io/npm/v/tsdraft?color=1aafc8)](https://www.npmjs.com/package/tsdraft)
[![CI](https://img.shields.io/github/actions/workflow/status/Surfside-Software/tsdraft/ci.yml?branch=main&label=CI)](https://github.com/Surfside-Software/tsdraft/actions/workflows/ci.yml)
[![License](https://img.shields.io/npm/l/tsdraft?color=1aafc8)](LICENSE)

<a href="https://github.com/Surfside-Software/tsdraft/tree/main/examples">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Surfside-Software/tsdraft/main/docs/assets/outdoor-kitchen-dark.svg">
    <img src="https://raw.githubusercontent.com/Surfside-Software/tsdraft/main/docs/assets/outdoor-kitchen-light.svg" alt="An outdoor kitchen drawn by tsdraft at 3/8 inch to the foot. On the left, an elevation of a stucco wall with an undercounter refrigerator, a built-in gas grill under a vent hood, a sink below a window and two shelves, with dimension strings and notes. On the right, a wall section through the grill from the footing to the attic: the reinforced masonry wall on its footing, the patio slab, the cabinet, the grill, the hood and its duct, and the ceilings with insulation." width="100%">
  </picture>
</a>

The picture is what `toSVG` writes for
[`examples/outdoor-kitchen.ts`](examples/outdoor-kitchen.ts), restyled for this
page with a color for each layer. Its dimensions are tsdraft's dimensions, in
feet and inches, and its notes are leaders. The stipple and hatching are small
functions in the example that draw lines, and every size comes from a few
parameters at the top of the file.
[`examples`](examples) has the drawings and how to run them.

A smaller drawing, start to finish:

```ts
import { createDrawing, DASHED, PHANTOM, toDXF, toSVG } from "tsdraft";

const lot = { width: 120, depth: 80 }; // ft
const setbacks = { front: 20, side: 10, rear: 15 };
const house = { width: 56, depth: 32 };
const x = (lot.width - house.width) / 2;
const y = setbacks.front + 5;

// Linetype patterns are in drawing units. At a scale of 4, DASHED draws dashes of 2 ft and
// PHANTOM long dashes of 5 ft.
const d = createDrawing({ units: "ft", linetypeScale: 4 });

d.layer("C-PROP", { color: 3, linetype: PHANTOM, lineweight: 0.5 }, () => {
  d.rect([0, 0], lot.width, lot.depth);
  d.text([2, -6], `LOT ${lot.width}' x ${lot.depth}'`, { height: 3 });
});
d.layer("C-SETB", { color: 4, linetype: DASHED, lineweight: 0.25 }, () => {
  const { front, side, rear } = setbacks;
  d.rect([side, front], lot.width - side * 2, lot.depth - front - rear);
});
d.layer("A-BLDG", { color: 1, lineweight: 0.7 }, () => {
  d.rect([x, y], house.width, house.depth);
  d.text([x + 2, y + house.depth / 2], "PROPOSED RESIDENCE", { height: 3, lineweight: 0.35 });
});
d.layer("C-PAVE", { color: 8, lineweight: 0.25 }, () => {
  d.line([x + 40, y], [x + 40, -12]);
  d.line([x + 52, y], [x + 52, -12]);
});
d.layer("C-ROAD", { color: 2, lineweight: 0.35 }, () => {
  d.line([-10, -12], [lot.width + 10, -12]);
  d.text([lot.width / 2 - 10, -18], "MAIN STREET", { height: 3 });
});
d.layer("V-TREE", { color: 3, lineweight: 0.18 }, () => {
  for (let i = 0; i < 6; i++) d.circle([15 + i * 18, 72], 5);
});

const drawing = d.build();
const dxf = toDXF(drawing);
const svg = toSVG(drawing);
```

A drawing is a program, so dimensions can come from variables, drawings can
share code, and changes show up as diffs. [Copperleaf](examples/copperleaf)
draws a bungalow on 29 sheets. Open the [floor plan](https://tsdraft.com/drawings/copperleaf.pdf#page=9)
and follow the B-5 callout to see the porch in elevation.

[![Copperleaf B-5, east and west elevations with porch columns, dormers and roof pitches](https://raw.githubusercontent.com/Surfside-Software/tsdraft/main/docs/assets/copperleaf-b5.png)](https://tsdraft.com/drawings/copperleaf.pdf#page=13)

For a closer look, [one shower model](examples/shower/shower.ts) draws two
waterproofing systems. Compare the [PVC liner](https://tsdraft.com/drawings/shower-pvc.pdf#page=2)
with the [bonded membrane](https://tsdraft.com/drawings/shower-bonded.pdf#page=2).
Each three-sheet PDF includes a section, enlarged drain and sill details, and a grading plan.

[![PVC liner at the clamping drain and recessed shower sill](https://raw.githubusercontent.com/Surfside-Software/tsdraft/main/docs/assets/shower-pvc.png)](https://tsdraft.com/drawings/shower-pvc.pdf#page=2)

These drawings demonstrate the library. Do not use them for construction.

Coordinates are in drawing units with Y pointing up, as in CAD. Angles are in
degrees, counterclockwise from +X. Layer colors are numbers from the color index CAD programs share.

Drawing units are `"in"`, `"ft"`, `"ftUS"`, `"mm"`, `"cm"` or `"m"`. US survey feet, `"ftUS"`, are
stored as `$INSUNITS` 21. Plot scales take them as international feet, 2 parts per million
shorter.

`toSVG` draws the drawing as it plots, an insert as what its block draws where the insert
puts it. Each layer is drawn in the color the leading CAD app plots its
index in, from 1 to 255. Index 7 is black on paper and white on a dark screen, so it is drawn
in `currentColor`. For black ink on white in model space use
`toSVG(drawing, { background: [255, 255, 255], ink: [0, 0, 0] })`. Both colors
take red, green and blue from 0 to 255. The background fills masks too. Ink
sets index 7 alone. These options leave a paper layout as it plots.
A layer that is off or frozen, or whose `plot` is false, is left out.
`toSVG(drawing, { drawNoPlot: true })` draws the layers that do not plot too, to see
construction lines. The other options are `margin`, in drawing units, and `strokeWidth`, the
width in screen pixels of a line of the default lineweight. A picture too large to write, such
as blocks nested to draw millions of entities, is refused with a `RangeError` that says where
it stopped, as [the preview of blocks](docs/blocks.md#the-preview) says.
Entities go on layer `0` unless they are drawn inside a `layer()` callback.
Linetypes and lineweights are set on a layer, and an entity draws ByLayer unless
it is given its own. `DASHED`, `HIDDEN`, `CENTER`, `PHANTOM`, `DASHDOT` and `DOT`
are the leading CAD app's own definitions, and a layer or an entity may name one, as
`linetype: "HIDDEN"`, or pass it, as `linetype: HIDDEN`: either defines it on first use. A linetype
of your own is a `{ name, pattern }` definition, with dashes as positive lengths, gaps as negative
ones and dots as 0. Pass the definition, as `linetype: FENCE`: a literal name other than the
library's and `Continuous`, `ByLayer` and `ByBlock` is a compile error. Its `marks` draw texts
along the line, such as a water main's letters, and shapes of a firm's shape file, such as a
fence's circles, which `parseShx` reads and the plot takes as `shx`. `parseLinetypes` reads
a firm's linetype file. A polyline's `linetypeGeneration` runs the pattern on past its vertices. A
lineweight is in millimetres.

A text is in the style `Standard` unless it names another. `d.textStyle({ name,
font })` defines one, with a font from `FONTS`: SHX fonts the leading CAD app installs and
TrueType fonts Windows installs. `align` and `valign` justify a text to its
point:

```ts
d.textStyle({ name: "NOTES", font: "Arial" });
d.text([60, 40], "PROPOSED RESIDENCE", { height: 3, style: "NOTES", align: "center" });
```

A symbol that repeats is a block: drawn once, and placed by inserts that scale and turn it.
A block's attributes are texts that each insert sets a value for, and that a drafter can edit
in CAD:

```ts
d.block("TREE", {}, () => {
  d.circle([0, 0], 1);
  d.attribute("TAG", [0, 1.2], { value: "T-0", height: 0.3, align: "center" });
});
d.layer("V-TREE", {}, () => {
  d.insert("TREE", [15, 72], { scale: 5, attributes: { TAG: "T-1" } });
  d.insert("TREE", [33, 72], { scale: [6, 5], rotation: 30 });
});
```

An entity on layer `0` of a block draws as the layer of each insert does.
[Blocks](docs/blocks.md) has the rest.

A drawing can reference another drawing's DWG file as an xref, and place it as it places a
block. A CAD program loads the file each time it opens the drawing:

```ts
d.xref("BASE", "../civil/base.dwg");
d.layer("X-BASE", { color: 8 }, () => d.insert("BASE", [0, 0]));
```

The path leads from the folder of the drawing's file. `toSVG` draws the referenced drawing
when it is given one, as `toSVG(drawing, { xrefs: { BASE: base } })`. [Xrefs](docs/xrefs.md)
has the rest.

A polyline's sides can be arcs and can be drawn wide, and the builder makes a few shapes of
them, each one polyline in the file:

```ts
d.polyline(hook, false, { radius: 1.5, width: 0.625 }); // a bar's hook with its bend
d.cloud(outline, { arc: 3.75 }); // a revision cloud that bulges out of its outline
d.donut([10, 10], 0.5); // a filled dot
```

`bulges` makes any side an arc, and `widths` gives each side a width at each end.
[Polylines](docs/polylines.md) has the rest.

An ellipse is drawn by its center, the end of its major axis and the ratio of its axes, and a
spline through fit points, as a top of bank or a tree line is drawn through located shots, or by
its control points:

```ts
d.ellipse([10, 5], [4, 0], 0.5);
d.spline(bank); // the cubic CAD programs fit through the points
d.controlSpline(controlPoints, { degree: 3 });
```

[Ellipses and splines](docs/curves.md) has arcs of an ellipse, tangents, closed splines, knots
and weights.

A point marks a survey shot or a benchmark. Every point plots as the figure the drawing's point
style gives, at a size in drawing units or as a share of the view:

```ts
const d = createDrawing({ pointStyle: { figure: "cross", circle: true, size: 0.25 } });
d.point([10, 5]);
```

[Points](docs/points.md) has the figures and their sizes.

A paragraph is one text whose lines wrap at a width, which a CAD user edits as one. A line feed
starts a new paragraph, and small helpers write the codes for a numbered list, an underline,
bold, a stacked fraction and a superscript:

```ts
import { list, stack, underline } from "tsdraft";

d.paragraph(
  `GENERAL NOTES\n${list([`${underline("VERIFY")} ALL DIMENSIONS.`, `GAP 3${stack("1", "2")}"`])}`,
  {
    at: [1, 20], // the upper left corner of its box
    width: 4,
    height: 0.1,
  },
);
```

`measureParagraph` gives its lines and its box. [Paragraphs](docs/paragraphs.md) has the codes
it takes and what it refuses.

An image is a PNG or a JPEG drawn at a size in drawing units, such as an aerial under a plan or
a vicinity map on a sheet. The drawing holds the file's path and its pixels, which `rasterSize`
reads, and the plot draws the file from the bytes it is given:

```ts
import { rasterSize } from "tsdraft";

const pixels = rasterSize(readFileSync("aerial.png"))!;
d.image("aerial.png", [0, 0], {
  pixels,
  width: 400,
  clip: [
    [20, 20],
    [380, 260],
  ],
});
toPDF(drawing, { images: { "aerial.png": readFileSync("aerial.png") } });
```

[Images](docs/images.md) has clips, frames and transparency, and what `lint` refuses.

An underlay places a page of a PDF under the sheet, such as an architect's plan, by its path,
its page and the page's size, which `pdfPageSize` reads. The plot draws it from a picture of the
page you give it, since tsdraft draws no PDF. [Underlays](docs/underlays.md) has the rest.

A hatch fills the area inside its loops solid, a loop inside another a hole, draws a pattern
of the firm's pattern file there, or runs from one color to another as a gradient. A wipeout hides what is drawn before it, and a paragraph's mask
hides it behind the text:

```ts
d.hatch([
  {
    points: [
      [0, 0],
      [96, 0],
      [96, 8],
      [0, 8],
    ],
  },
  {
    points: [
      [36, 0],
      [72, 0],
      [72, 8],
      [36, 8],
    ],
  },
]);
d.paragraph("VERIFY IN FIELD", { at: [40, 20], height: 3, mask: true });
```

[Fills, wipeouts and masks](docs/fills.md) has holes and arcs, patterns, gradients, wipeouts' frames, a
dimension style's mask and the draw order.

A dimension measures between two points and writes what it measures. In the file it is a
dimension, which a CAD program measures again when its points move, and a dimension style says how
it is drawn:

```ts
d.dimensionStyle({
  name: "PLAN",
  textHeight: 0.9,
  arrowhead: "architectural-tick",
  arrowSize: 0.6,
  extensionOffset: 0.6,
  extensionBeyond: 1.2,
  textGap: 0.6,
  precision: 1,
  suffix: "'",
});
d.linearDimension([34, 30], [86, 30], [0, 22], { style: "PLAN" }); // 52.0'
```

`alignedDimension` measures along the two points, and a style with `units: "architectural"`
writes feet and inches, as `4'-1 7/16"`, with the fraction on the line or stacked. A style puts
the text above the line or in a break of it and moves a text with no room out on a leader, and
a dimension takes words below its line. [Dimensions](docs/dimensions.md) has the rest.

A layout is a sheet of paper that a CAD program shows as a tab and plots as one page. What is drawn
inside `layout` is on the sheet, in inches of paper, and a viewport shows the model on it at a
scale:

```ts
d.layer("G-ANNO-NPLT", { color: 8, plot: false });
d.layout("C-101", { paper: "ARCH D" }, (sheet) => {
  d.rect([0.5, 0.5], sheet.width - 1, sheet.height - 1);
  d.layer("G-ANNO-NPLT", {}, () =>
    sheet.viewport([1, 1], 34, 22, { center: [50, 70], ratio: 120 }),
  );
});
```

The file opens on the sheet with its page setup: `DWG To PDF.pc3`, the paper, 1:1 and
`monochrome.ctb`. `toSVG(drawing, { layout: "C-101" })` draws the sheet as it plots, and
`toPDF(drawing)` plots every sheet to one PDF, a page each, with no CAD program.
[Layouts](docs/layouts.md) has the rest, [Plotting](docs/plotting.md) the PDF, and
[Title blocks](docs/title-blocks.md) shows a title block whose fields are attributes.

Text, symbols and dashes are sized by how large they plot. `fromPaper` turns a
length on paper into drawing units for one scale, given as a plain ratio:

```ts
import { fromPaper } from "tsdraft";

const view = { ratio: 120, units: "ft" } as const; // 1" = 10'
const note = fromPaper(3 / 32, "in", view); // 0.9375 ft
d.text([0, 0], "PROPERTY LINE", { height: note });
```

A paper unit other than `"in"` or `"mm"`, and a length or a ratio of 0 or less,
are compile errors as literals and thrown errors otherwise. `fromPaper` also
throws when the result would be written as 0 or is 1e100 or more.
[`examples/site-plan.ts`](examples/site-plan.ts) is a whole sheet, and the file
to copy to start a drawing: its plan is in model space, with its annotation
sized this way, and its border, title block and notes are on a layout.

## Status

tsdraft is early, and its API still changes. Until 1.0 any release, a patch
included, can break code written for the one before. [CHANGELOG.md](CHANGELOG.md)
starts each breaking change with `Breaking:`.

It draws layers, lines, polylines with arcs and widths, rectangles, revision clouds, donuts,
circles, arcs, ellipses, splines, points, single-line text and paragraph text that wraps to a
width, with lists, tab stops and columns, linetypes and lineweights, an entity's own color by
index or as a true color and its own transparency, text styles and justification, blocks with
attributes of one line or of paragraph text and inserts of them, references to DWG files as
xrefs, hatches, wipeouts and masks, raster images, PDF underlays, tables, and leaders. Its
dimensions are linear, aligned, radius, diameter, jogged radius, angular, arc length and
ordinate, in decimal units or feet and inches with stacked fractions, with words below the
line and text on a leader. It draws layouts with a page setup and viewports, which can freeze
their own layers or twist the view, and layers that are off, frozen, locked or not plotted. A
firm's [standard](docs/standard.md) sets its layers, pens, text and sheets. The library
writes DXF and DWG.

Most of this is R2018 only, the default. An R12 drawing keeps to layers, lines, straight
polylines, circles, arcs and single-line text, and `lint` refuses the rest.

It does not yet have overlines in paragraph text, viewports that are not rectangles, attributes
that are hidden or constant, papers in portrait, or colors of a color book.
[Dimensions](docs/dimensions.md#what-is-not-drawn-yet) lists what its dimensions do not draw
yet.

Use `readDXF` for ASCII DXF and `readDWG` for DWG. Both return the same model for
[inspection, sheet queries and previews](docs/reading.md).

The rules tsdraft checks are the leading CAD app's. Other CAD programs may hold a drawing to
other rules.

## Install

```sh
npm install tsdraft
```

tsdraft is an ES module and needs Node 22 or later. The library imports nothing at run
time, from npm or from Node.

### Claude Code and Codex

The free plugin gives each client the `draw` skill and runs the tsdraft MCP server on
your machine. With Git, Node 22.18 or later and npm, run the commands for your client.

```sh
# Claude Code
claude plugin install tsdraft --marketplace Surfside-Software/tsdraft

# Codex
codex plugin marketplace add Surfside-Software/tsdraft
codex plugin add tsdraft@surfside-software
```

To install from a [local checkout](https://github.com/Surfside-Software/tsdraft)
instead, run the same commands from its root with `./` in place of `Surfside-Software/tsdraft`.

Start a new session in a trusted drawing folder. Ask the agent to use `draw` to
make a dimensioned plan, check it and show you the sheet. Drawing files run as
code. Your client can send drawing content and previews to its model provider.

The plugin starts the version of tsdraft pinned in [mcp.json](https://github.com/Surfside-Software/tsdraft/blob/main/plugins/tsdraft/mcp.json).
The first run can download it from npm. Skip the manual MCP registration below
if you use the plugin. For a project on another version, use its own CLI and guide.
See [the plugin README](https://github.com/Surfside-Software/tsdraft/tree/main/plugins/tsdraft)
for tool approvals and running without an interactive session.

## The `tsdraft` command and its MCP server

The package comes with a command that runs a drawing file and shows the drawing, with no CAD
program. For an agent, `tsdraft mcp` serves it as an MCP server with two tools: `render` builds
the file and answers with a short brief, each error and warning at the call that made it, and
the pictures as images; `execute` runs a program over builds, so the agent reads only what it
asks for. The server also serves the loop as a skill, `draw`, to a harness that loads skills from
MCP servers.

```sh
claude mcp add tsdraft -- npx tsdraft mcp   # the MCP server, for an agent in Claude Code
npx tsdraft render plan.ts   # writes an SVG and a PNG, and prints JSON with what lint found
npx tsdraft render plan.ts --pdf   # also plots each sheet, and the set, to PDF
npx tsdraft dev plan.ts      # a live preview that redraws on every save
```

A drawing file is a TypeScript module whose default export is a drawing. The command needs
Node 22.18 or later, and the project's `package.json` must say `"type": "module"`.
[docs/command.md](docs/command.md) describes the commands, the MCP server and the JSON, and
[the guide for agents](docs/guide.md) describes the loop to work in.

The PNG is drawn by `@resvg/resvg-js`, the package's one dependency. npm installs it, with a
native build for the platform, unless optional packages are left out. Only the command,
`tsdraft/node` and `tsdraft/png` load it. Installed with `--omit=optional`, the command still writes the SVG and
the JSON, and the JSON says why there is no PNG.

A script on Node draws the same PNG without the command:

```ts
import { toPNG } from "tsdraft/png";

writeFileSync("plan.png", await toPNG(drawing, { width: 800 }));
```

`toPNG(drawing, options)` takes the options of `toSVG`, such as `layout` and `view`, and
`width`, 1600 pixels by default, and gives the bytes of the PNG `tsdraft render` writes of that
picture, with the same fonts. `tsdraft` itself runs in a browser and loads no renderer, so
`toPNG` comes from `tsdraft/png`. It draws in a process of its own, which does not keep the
script from ending, so a picture the renderer stops on rejects with a `RendererCrashed` and
the script goes on. Without the renderer it rejects with a `PngUnavailable` that says why.

For an SVG you already drew with `toSVG` or `readPicture`, import `svgToPNG` from
`tsdraft/png`. Pass the trusted SVG text to `await svgToPNG(svg, { width: 800 })`.
This keeps its frame and margins. It uses the same renderer and pixel limit as `toPNG`.

### Drawing files from Node

Use `tsdraft/node` on Node 22.18 or later to run a **trusted** TypeScript drawing file.
It runs with your permissions. Give the session an absolute working directory. Relative
paths and the drawing's own file operations start there.

```ts
import { createSession } from "tsdraft/node";

const session = createSession(import.meta.dirname);
try {
  const built = await session.build("plan.ts");
  if (built.kind === "ok") {
    const result = await session.render("plan.ts", {
      out: "plots",
      pdf: true,
      signal: AbortSignal.timeout(30_000),
    });
    if ("state" in result) console.log(result.state.outputs.svg);
    if (result.kind !== "ok") console.warn(result.message);
  } else {
    console.warn(built.message);
  }
  const types = await session.check();
  console.log(types.kind === "ok" ? types.check.diagnostics : types.message);
} finally {
  await session.close();
}
```

`build` returns the [render report](docs/command.md) without writing pictures.
`render` runs the file again and writes SVG and PNG, plus the sheets and set with
`pdf: true`. Use `pngs: 0` to skip PNGs. Without the optional renderer you get
`kind: "png-unavailable"` with the SVG paths in `state.outputs`. The default
`out` folder beside the drawing belongs to the renderer, which clears old pictures.

`check` runs the project's TypeScript on the session folder's `tsconfig.json`.
A completed call can report errors. Read `state.diagnostics` for lint and
`check.ok` and `check.diagnostics` for TypeScript.

Calls may overlap. Each build and check has its own process. PNGs run one at a time,
as do PDF plots. Give concurrent renders separate output folders to avoid overwrites.
Pass `signal` to cancel a call or `timeout` in milliseconds to limit the build or compiler.
`close()` cancels and waits for outstanding calls. Files already written can remain.
Closing twice is safe. Further calls return `kind: "closed"`.

## DXF versions

A drawing is written for one DXF version. `createDrawing()` targets R2018, the
newest published version, in use since 2018. `createDrawing({ dxf: "R12" })`
targets R12, the oldest version still in common use, which nearly every CAD program can open. `toDXF(drawing)` writes
the drawing's version, and `toDXF(drawing, { version })` writes another one.

|                           | `"R2018"`, the default                                                  | `"R12"`                                            |
| ------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------- |
| Format code               | AC1032                                                                  | AC1009                                             |
| Drawing units             | Stored in `$INSUNITS`.                                                  | Not stored. Set them in CAD with `UNITS`.          |
| Polylines                 | `LWPOLYLINE`                                                            | `POLYLINE` with `VERTEX` records                   |
| Polyline arcs and widths  | Yes                                                                     | No                                                 |
| Paragraph text            | `MTEXT`                                                                 | No                                                 |
| Text                      | UTF-8                                                                   | ASCII, with `\U+XXXX` escapes for other characters |
| Layer names               | Up to 255 characters, except those in [the rules](docs/rules.md#errors) | Up to 31 letters, digits, `$`, `-` and `_`         |
| Linetypes, lineweights    | Yes                                                                     | No: only `Continuous`, and no lineweights          |
| Layer off, frozen, locked | Yes, and not plotted                                                    | No                                                 |
| Dimensions                | Linear and aligned                                                      | No                                                 |

R12 gets no new features. Choose it only for a program that cannot read R2018.
CAD needs the stored units to scale a drawing inserted into another, and the leading
CAD app shows layer names from an R12 file in upper case.

## DWG

`toDWG(drawing)` writes the drawing as a DWG of the 2018 format, `AC1032`, and returns its
bytes. It takes the drawings `toDXF` takes for R2018, apart from the limits below, and the
same drawing always gives the same bytes.

```ts
import { writeFileSync } from "node:fs";
import { lintDWG, toDWG } from "tsdraft";

if (lintDWG(drawing).length === 0) writeFileSync("plan.dwg", toDWG(drawing));
```

`lintDWG(drawing)` lists what `toDWG` would refuse, without writing. It gives the errors of
`lint` for R2018 and the `check-capped` warning that `toDXF` refuses too. When there are none,
it gives what a DWG cannot hold though a DXF can:

- A text holds at most 65,534 characters.
- A centered or right-justified text holds only the characters U+0020 to U+007E and U+00A0 to
  U+00FF, and no `%%`.
- A centered or right-justified text cannot start or end with a space.

`toDWG` throws a `DrawingError` with the same diagnostics. Attribute values are texts too.

To change a firm's DWG, write an edit file and run `tsdraft write`. It saves the edited copy
with the built-in editor, and `editDWG` does the same in code. See
[Editing a firm's drawing](docs/editing.md).

## Checks

The leading CAD app discards a whole drawing over one bad layer name, and it
reports no line of your code when it does. tsdraft checks that app's rules at
three points, so the mistake shows up where you made it.

1. **In the editor.** Layer names, colors, sizes and fonts written as literals are
   checked by the TypeScript compiler, and the error message says what is wrong.
2. **When the code runs.** The builder throws at the call that breaks a rule.
   This covers values the compiler cannot see, such as a name read from a file.
3. **Before export.** `lint(drawing)` returns every problem in a drawing, and
   `toDXF` throws a `DrawingError` that lists them instead of writing a file
   that app would reject.

```ts
const d = createDrawing({ units: "ft", dxf: "R12" });

d.layer("A WALL");
// error TS2345: Argument of type '"A WALL"' is not assignable to parameter of
// type '"R12 layer names can only use letters, digits, $, - and _. Use DXF
// version \"R2018\" for other characters"'.

createDrawing().layer("A WALL"); // fine

lint(drawing, { version: "R12" }); // check a drawing against another version
```

## Reference

[The docs](docs/README.md) list every page: the guide for agents first, then the drawing, text,
sheets, standards, a firm's files and the command. They ship in the package, in
`node_modules/tsdraft/docs/`, and are published at [tsdraft.com/docs](https://tsdraft.com/docs).

## Development

Contributors need Node 24 or later and pnpm. Node runs the TypeScript source
directly, so tests and examples need no build step.

```sh
pnpm install
pnpm verify          # format check, lint, type check, tests, package smoke test
pnpm example         # writes the examples to examples/out/ as DXF and SVG
pnpm readme:drawing  # redraws the pictures in docs/assets/ from the examples
pnpm bench           # times the command from a save to the redrawn picture
```

[DEVELOPMENT.md](DEVELOPMENT.md) covers the package smoke test, the
TypeScript compilers and releasing.

## Contributing

tsdraft is developed in a private repository and published here through pull
requests from the `export` branch. Issues are welcome.
[`CONTRIBUTING.md`](CONTRIBUTING.md) says how changes arrive.

## License

[MIT](LICENSE)
