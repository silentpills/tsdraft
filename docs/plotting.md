# Plotting

To write the whole set and a PDF for each sheet, run
[`tsdraft render plan.ts --pdf`](#the-command). From TypeScript, use `toPDF` with a drawing that
has at least one layout. Both work without a CAD program.

## Write a set from TypeScript

```ts
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { toPDF } from "tsdraft";

const deflate = (bytes: Uint8Array) => deflateSync(bytes);
writeFileSync("set.pdf", toPDF(drawing, { xrefs, deflate })); // every layout, in order
writeFileSync("A-101.pdf", toPDF(drawing, { layouts: ["A-101"], xrefs, deflate }));
```

`set.pdf` contains every layout in tab order. `A-101.pdf` contains just the A-101 sheet.
`toPDF(drawing, options)` returns PDF bytes for the preview contents without running `lint`.

### Select pages and assets

| Option             | What to supply                                                                                                              |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| `layouts`          | Layout names in page order. Omit for all tabs.                                                                              |
| `xrefs`            | Each reference by name, as a `Drawing` or `{ drawing, xrefs }` for nested attachments. A missing drawing plots nothing.     |
| `plotTransparency` | Set to `true` to [plot transparency](transparency.md). The default page setup plots every entity opaque.                    |
| `fonts`            | TrueType files keyed by names in `FONTS`. See [Text](#text).                                                                |
| `missing`          | Callback for sheets with missing characters. It gets the layout name, characters printed as `?` and zero-based page number. |
| `title`            | Document title shown by a viewer in place of the filename                                                                   |

### Compress a PDF

Pass a synchronous `deflate` function that returns zlib bytes, such as Node's `zlib.deflateSync`.
The writer calls it for each page. An asynchronous `CompressionStream` won't work.

Without compression, the file can be several times larger.

The same drawing, options and compressor give identical bytes. The file contains no date and takes
its ID from a content hash.

### If the plot throws RangeError

Check for an unknown layout name, an empty `layouts` list or a drawing with no sheets. If a page
would exceed 1,000,000,000 bytes or the whole file would exceed 2,000,000,000 bytes, the error
names the page.

## What a page holds

Start with the sheet shown by `toSVG(drawing, { layout })`. Each PDF page has its layout name as a
bookmark and page label. PDF layers use the picture's names, including `XREF|LAYER`, so you can
hide them individually in a viewer.

### Paper and viewports

ARCH D measures 36 × 24 in. ARCH E uses a 36 × 48 in page with `/Rotate 270`, so it displays 48 in
wide.

| Feature                               | What plots                                                                                                                                              |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Viewport                              | Scaled model space clipped to the viewport rectangle and the paper, with the viewport's [frozen layers and twist](layouts.md#frozen-layers-and-a-twist) |
| Border                                | The printer's thinnest line when the border layer is on, thawed and set to plot                                                                         |
| Layers                                | Off, frozen and nonplotting layers drop out, including content placed by inserts and xrefs on those layers.                                             |
| [Nested xrefs](xrefs.md#nested-xrefs) | A referenced drawing plots its supplied attachments. Its own overlays stay with that drawing.                                                           |

### Pens and geometry

Lines use their paper lineweight with round ends and joins. A zero lineweight uses the thinnest
printable line.

- `monochrome.ctb` plots indexed colors in black.
- `DWF Virtual Pens.ctb` sets every line to 0.254 mm.

| Feature                                     | What to expect                                                                                        |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| [Dashes](layouts.md#linetypes-on-a-sheet)   | Sized on paper. Fitted per line, polyline side, arc or circle, and along the whole ellipse or spline. |
| [Curves](curves.md#how-it-plots)            | Arcs stay within 1/1000 in on paper. Ellipses and elliptical arcs draw exactly.                       |
| Splines                                     | Nonrational splines through degree 3 draw exactly. Other splines use 32 steps per knot span.          |
| [Points](points.md#how-it-plots)            | Solid point-style figure with the thinnest pen                                                        |
| [Wide polylines](polylines.md#how-it-plots) | Filled to their specified width, independent of the pen, with joins and dashes                        |

### Backgrounds and fills

- [Images](images.md#plotting) use the file bytes in `images`. The PDF keeps each file once,
  applies the clip and draws the frame in its pen.
- [Underlays](underlays.md#plotting) take page pictures from `underlays`. They keep their own
  colors under any plot style, with fade, contrast, monochrome, clip and `underlayFrame` settings.
- [Fills, wipeouts and masks](fills.md) cover earlier content. Wipeouts and masks use paper white or
  the mask's own color.
- Hatches use loop parity or clip pattern lines and dashes to the loops.

## Links between sheets

Call `sheet.link(at, { layout, view, title })` inside a layout's `draw` to make a place on the
sheet clickable in the PDF. A click goes to the sheet `layout` names, or zooms to the `view`
rectangle of that sheet's paper, such as a detail's panel.

```ts
d.layout("G-001", { paper: "ARCH D" }, (sheet) => {
  d.text([2, 20], "3 / S-6", { height: 0.125, id: "ref-s6-3" });
  // The box where the text plots, to the detail's panel on S-6.
  sheet.link("ref-s6-3", { layout: "S-6", view: [24, 12, 35, 23], title: "3 / S-6  Connections" });
  // A rectangle of the sheet, in paper units, to the whole of S-6.
  sheet.link([1, 1, 4, 1.5], { layout: "S-6" });
});
d.layout("S-6", { paper: "ARCH D" }, (sheet) => {
  // ...
});
```

| Argument | What to give                                                                                                      |
| -------- | ----------------------------------------------------------------------------------------------------------------- |
| `at`     | `[x0, y0, x1, y1]` in paper units, lower-left corner first, or the `id` of an entity already drawn on this sheet. |
| `layout` | The target sheet's name. It may be this sheet or one drawn later.                                                 |
| `view`   | Optional. `[x0, y0, x1, y1]` on the target's paper. Without it, the link shows the whole page.                    |
| `title`  | Optional. The text a viewer shows for the link.                                                                   |

An entity's box comes from `extents`. For a text it covers the plotted length and the part below
the baseline. An entity on a layer that does not plot has no box and gets no link.

The PDF writes each link as a borderless link annotation. The same drawing gives the same bytes,
and a drawing with no links plots exactly as it did before links existed.

- **A sheet the PDF lacks.** A link to a sheet outside the PDF is left out. `toPDF(drawing,
  { layouts: ["G-001"] })` has no links to other sheets.
- **A set of files.** Give `toPDF` the list of sheets. A link finds its target there by name.
  Tell `lint` the other sheets with `lint(drawing, { sheets })`.
- **The command.** `tsdraft render plan.ts --pdf` writes the links in the set's PDF.
- **DXF and DWG.** The links stay out of both files.

`lint` warns with the rule `link` about each of these:

- a target sheet it doesn't know
- an `at` that names no entity on the sheet
- a rectangle that is empty or reaches past its paper

## Text

Text plots at the position and length given by `measureText`. Capital letters reach the specified
text height.

In `fonts`, supply each TrueType file under its name in `FONTS`. A [registered
face](text.md#a-firms-own-faces) goes under its `fontFaceKey`.

```ts
const fonts = { Arial: readFileSync("arial.ttf"), "Times New Roman": readFileSync("times.ttf") };
writeFileSync("set.pdf", toPDF(drawing, { xrefs, deflate, fonts }));
```

For bold paragraph runs, use `boldFontKey` to append ` Bold` to the font name. For example, supply
`{ "Arial Bold": readFileSync("arialbd.ttf") }`. `FONTS` names each bold file.

### Embed a font

The set embeds each font once, limited to the glyphs on its pages. This keeps symbols such as `°`,
`±`, `½` and `≥` when the file includes them.

- Supply a TrueType file with `glyf` outlines and license bits permitting embedding and
  subsetting.
- PostScript outlines, collections, truncated files and cyclic glyph definitions fall back to a
  standard face.
- Missing glyphs and control characters print as `?` and go to `missing`.

The plotter stretches both original and substitute fonts to the plotted length. The font determines
how the plotter measures capital height.

| Font                                                           | Height used                                |
| -------------------------------------------------------------- | ------------------------------------------ |
| Original                                                       | Height of its capital `A`                  |
| Width-compatible substitute, such as Liberation Sans for Arial | Stated cap height, as in the command's PNG |

### If the font is missing

For SHX or a TrueType font without an embeddable file, the viewer supplies one of three unembedded
faces.

| A style's font                                                                        | The face    |
| ------------------------------------------------------------------------------------- | ----------- |
| Arial, Calibri, Segoe UI, Tahoma, Trebuchet MS, Verdana, and the sans-serif SHX fonts | Helvetica   |
| Times New Roman, Georgia, `romanc.shx`, `romant.shx` and `complex.shx`                | Times-Roman |
| Courier New, Consolas, `txt.shx` and `monotxt.shx`                                    | Courier     |

Helvetica, Times and Courier match the widths of Arial, Times New Roman and Courier New
respectively. Other known fonts use the face of their kind, scaled to the capital height and text
length. An unknown font outside `FONTS` uses Courier, like the picture's `Standard` style.

### Diagnose a question mark

The built-in faces replace characters outside Windows-1252, such as `≥`, with `?` and report them
to `missing`. Windows-1252 characters in 0x80–0x9F, such as `–` and `“`, retain their shapes. Both
cases use the width `measureText` assigns to `?`.

Call `pdfFace(font, file)` with the file from `fonts`. For an embedded font it returns the
PostScript name, such as `ArialMT`. Otherwise it returns `Helvetica`, `Times-Roman` or `Courier`.

## A set of files

If each sheet has its own file, pass `toPDF` a list of sheets in the order you want them to appear.

```ts
const sheets = [
  { drawing: siteDrawing, layout: "C-101", xrefs },
  { drawing: planDrawing, layout: "A-101", xrefs },
];
writeFileSync("set.pdf", toPDF(sheets, { deflate }));
```

Use `svgToPDF(pictures, options)` to plot the layout pictures returned by `toSVG`, one page per
picture. The command reuses its pictures this way.

Generate the pictures with the same tsdraft version. `svgToPDF` checks `data-picture` against its
own format. A `RangeError` names the first unsupported element, attribute or format.

## The command

Run `tsdraft render plan.ts --pdf`. Look beside the pictures for these outputs.

| File or report field       | Contents                                       |
| -------------------------- | ---------------------------------------------- |
| `plan.pdf`                 | Whole set. Path in `outputs.pdf`.              |
| `plan.layout-<layout>.pdf` | Single sheet. Path in `outputs.layouts[].pdf`. |
| `pdfFonts`                 | Actual faces used for the sheet                |
| `pdfMissing`               | Characters the faces lack                      |

The CLI uses the PNG's TrueType files from the operating system or Liberation Sans, Serif or Mono
for Arial, Times New Roman and Courier New. If no file is available, check `pdfFonts` for the
standard face used.

In `tsdraft dev`, open `/drawing.pdf` for the set or `/drawing.pdf?layout=<name>` for a sheet.
Both are linked from the preview.

**If there is no PDF**, check for `--draw-no-plot` or a build that omitted items refused by
`lint`. Neither command plots those pictures. See [The command](command.md).
