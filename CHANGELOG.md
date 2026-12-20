# Changelog

## Unreleased

Draw to a firm's own CAD standard: its TrueType faces, paper, plot style tables, named plot
styles, scales and the model tab's page setup. If you handle every `LintRule`, add
`"plot-style"` and `"scale-list"`.

- Set a text style in any static TrueType face, of any weight. `readFontFace(file, bytes)`
  measures it, `createDrawing({ fonts })` registers the list, and `textStyle({ font: file })`
  names a face by its file. The STYLE record holds the file, and its extended data the family
  and its pitch and family with the bold and italic flags. Measurements, `toSVG` and `lint` use
  the face's metrics, and `toPDF` embeds it under `fontFaceKey(face)`. See
  [A firm's own faces](docs/text.md#a-firms-own-faces).
- A face may come from an OpenType `.otf` file of TrueType outlines as well as a `.ttf`:
  `readFontFace`, `readTextFont`, `lint`, the style's file, `toSVG` and `toPDF` take either, and
  the style holds the `.otf` name. `readFontFace` reads the outlines from the file's bytes and
  refuses, with a `RangeError`, a face of PostScript (CFF or CFF2) outlines, which the leading CAD
  app cannot use, and a collection (`.ttc` or `.otc`). See
  [A firm's own faces](docs/text.md#a-firms-own-faces).
- A standard's `fontFiles` may name a `.otf` file, and the command takes a `.otf` from the
  project's `fonts/` folder and `TSDRAFT_FONTS` as it takes a `.ttf`. It skips a font of
  PostScript (CFF) outlines and a collection by their bytes, whatever their names. See
  [Supplying a project's fonts](docs/command.md#supplying-a-projects-fonts).
- Give a text style a fixed height with `textStyle({ height })`. A text or paragraph without a
  height of its own takes it.
- Set a run of a paragraph in another registered face of its style's family with `\f`, such as
  `{\fIBM Plex Sans Condensed|b1|i0|c0|p34;GEOMETRIC DATUMS:}`. The MTEXT keeps the codes as
  given, and the preview and the PDF set the run in the bold face.
- Draw in US survey feet with `units: "ftUS"`, stored as `$INSUNITS` 21.
- Give a layout a paper of the firm's own size, such as
  `paper: { name: "APOLLO 18X26", width: 26, height: 18 }`. It plots full bleed on
  `DWG To PDF.pc3` with the media `APOLLO 18X26_(26.00_x_18.00_Inches)`, or the `media` given.
  `paperInfo` and `paperName` read either kind of paper. See
  [A paper of the firm's own](docs/layouts.md#a-paper-of-the-firms-own).
- Name a firm's own plot style table, `.ctb` or `.stb`, as a layout's `plotStyle`, or for model
  space and every layout with `createDrawing({ plotStyles: { table } })`.
- Plot with named plot styles: `plotStyles: { table: "Apollo.stb", named: [...] }` sets
  `$PSTYLEMODE` 0 and writes each style to the `ACAD_PLOTSTYLENAME` dictionary. A layer's and
  an entity's `plotStyle` names its style. See [Named plot styles](docs/layouts.md#named-plot-styles).
- Give a layer a `description`, which the leading CAD app's layer manager shows.
- `lint` reports a plot style the drawing does not list, or a table of the other mode, with the
  new rule `plot-style`. Breaking: exhaustive checks of `LintRule` need `"plot-style"`.
- Give a hatch loops of edges: `{ edges }`, each a `line`, an `arc` of a circle or a `spline`
  by its controls. DXF and DWG write them as edge boundary paths with the numbers given, the
  readers return them, and the pictures, extents, `lint` and edits draw and check each edge.
  An arc with `clockwise: true` holds its angles measured clockwise, as the file does. See
  [Loops of edges](docs/fills.md#loops-of-edges).
- Set a hatch's island style with `d.hatch(loops, { style: "outer" })` or `"ignore"`, group 75.
  Such a hatch marks each loop external or outermost by where it lies, and the pictures fill
  what the leading CAD app does. `lint` holds its loops times their sides to 1,000,000, an arc
  side counting as its chords, and the pictures pay for that work before they nest the loops.
  See [Islands](docs/fills.md#islands).
- Give a point an elevation with `d.point(at, { elevation })`, its Z in DXF and DWG.
- Move an attribute of an insert to its own point and layer with
  `attributePlacement: { TAG: { at, layer } }`. See
  [Place an attribute of an insert](docs/blocks.md#place-an-attribute-of-an-insert).
- Define a block that states no units with `d.block(name, { unitless: true }, draw)`.
- State the day a drawing was created and updated with `createDrawing({ date: "2026-12-20" })`:
  `$TDCREATE`, `$TDUCREATE`, `$TDUPDATE` and `$TDUUPDATE` in DXF, and the DWG header's dates.
  Without it, a DXF states none and a DWG 1 January 2000 as before.
- Set up the leading CAD app as a firm's standard does with `createDrawing({ settings })`: how it
  shows lengths and angles (`$LUNITS`, `$LUPREC`, `$AUNITS` with surveyor's units, `$AUPREC`,
  `$ANGBASE`, `$ANGDIR`), `$PLINEGEN`, `$LWDISPLAY`, `$PSLTSCALE`, `$CELTSCALE`, the current
  text style and height (`$TEXTSTYLE`, `$TEXTSIZE`), the current dimension style (`$DIMSTYLE`,
  with the style's dimension variables in the header), `$MIRRTEXT`, `$FILLMODE`, `$ATTMODE`,
  `$VISRETAIN`, `$EXTNAMES`, `$PROXYGRAPHICS` and the linetype of a new object (`$CELTYPE`
  ByLayer), in DXF and DWG. A value that would change what
  tsdraft draws is refused. See [Settings](docs/format.md#settings).
- Give a dimension style the values a firm's template sets: `dimensionLineColor`,
  `extensionLineColor` and `textColor` ByLayer, `dimensionLineweight` and `extensionLineweight`
  ByLayer, and `centerMark`, `baselineSpacing` and `fixedExtensionLength`. The picture, `toSVG`
  and `toPDF` draw a part ByLayer in its layer's color and lineweight.
- Give a leader style `alignSpace`, `breakGap`, `textColor`, `lineColor` and `lineweight`. A
  leader tsdraft draws holds its own colors and lineweight, ByBlock, in place of its style's.
- `asStandard: true` on one dimension style and one leader style gives the leading CAD app's own
  `Standard` style of each kind that style's values.
- `createDrawing({ continuousDescription: "" })` sets the description of `Continuous`.
- List a firm's scales with `createDrawing({ scales: [{ name, paper, drawing }] })`, such as
  `{ name: '1" = 20\'', paper: 1, drawing: 20 }`. DXF and DWG hold them as `ACAD_SCALELIST`, keyed
  `A0` and on, with a `SCALE` object for each at the handle of its name, `scaleHandle(name)`, and
  the `SCALE` class. The first of 1:1 is the unit scale. `lint` reports a scale without a name,
  with a size of 0 or less, or listed twice, with the new rule `scale-list`. Breaking: exhaustive
  checks of `LintRule` need `"scale-list"`. See [The scale list](docs/layouts.md#the-scale-list).
- Name the model tab's page setup with `createDrawing({ modelSetup: { name, paper? } })`, in a
  drawing with a layout. It plots the extents of model space on `DWG To PDF.pc3` at a custom
  1:1 with the drawing's plot style table, flags 1696. See [The model tab](docs/layouts.md#the-model-tab).
- Set the model limits, `$LIMMIN` and `$LIMMAX` and the model tab's, with
  `createDrawing({ modelLimits: "extents" })` or `[minX, minY, maxX, maxY]`.
- Drawings without these options are written byte for byte as before.
- The DWG reader and editor decode an entity that has a plot style of its own. In a DWG of 2007
  or later its plot style flags follow its shadow flags. They were read before its material flags.

## 0.9.0

Write and edit DWG files with tsdraft alone, under the MIT license, and link sheets to each
other in the PDF. If you handle every `LintRule`, add `"link"`.

- Write a DWG. `toDWG(drawing)` returns the drawing as a DWG of the 2018 format (`AC1032`), and
  `lintDWG(drawing)` lists what it would refuse first: the errors of `lint` for R2018, a text
  longer than 65,534 characters, and a centered or right-justified text with characters a DWG
  cannot place. It runs in Node and in a browser, and the same drawing always gives the same
  bytes. See [DWG](README.md#dwg).
- Save edits of a DWG. `tsdraft write` edits a DWG of the 2018 format with the core's own editor
  when no installed package reads DWG files, so an edit file of a DWG needs nothing but tsdraft.
  `editDWG(bytes, edit, read)` and `dwgEditor` do the same in code, as `editDXF` and `dxfEditor`
  do for a DXF. A package that reads DWG files and names its own editor is still used first.
- Make a view title, a callout or an index row go to another sheet in the PDF with
  `sheet.link(at, { layout, view, title })`. Give `at` as a rectangle in paper units or as
  the `id` of an entity on the sheet. A click shows the whole target sheet, or zooms to the
  `view` rectangle of its paper. `toPDF`, `svgToPDF` and `tsdraft render --pdf` write each
  link as a link annotation. A drawing with no links plots byte for byte as before. See
  [Links between sheets](docs/plotting.md#links-between-sheets).
- `lint` warns with the new rule `link` when a link goes to a sheet the drawing lacks, names
  an entity the sheet lacks, or reaches past the paper. For a set of files, pass the other
  sheets' names as `lint(drawing, { sheets })`.
- Breaking: exhaustive checks of `LintRule` need `"link"`.
- Add to a DWG that `toDWG` wrote. The DWG editor refused an edit that adds a line, text, a
  revision cloud or a block to such a file, with an error that the DWG of the additions holds no
  record. It now writes the additions, and a new layer in such a file names no plot style, as the
  file's own layers do.

## 0.8.1

This is the first 0.8 release on npm. The 0.8.0 release passed verification but stopped before
publication because the package output directory was missing. The workflow now creates that
directory. The library and command have the changes listed under 0.8.0 below.

The docs are easier to read. Paragraphs are short, rule lists are tables, and walkthroughs are
numbered steps. Headings, links and code examples are unchanged. The reading page shows how to
preview a DWG and inspect a sheet from the command line.

## 0.8.0

Read a DWG locally, look up builder options from the command line and check the printed
size of text on a sheet. If you use a custom standard or handle every diagnostic, review
the breaking changes below before upgrading.

- Find a drawing task in the [docs index](docs/README.md), compare options in tables
  and check the result against an example. Existing section links still work.
- Run `tsdraft docs d.leader` to look up a builder call. Run `tsdraft --help` to pick
  a command, then add `--help` to that command for its options.

- Build, render and check TypeScript drawing files from Node with
  [`createSession` from `tsdraft/node`](README.md#drawing-files-from-node).
  Calls return reports and tagged failures and accept an AbortSignal.

- Read a DWG locally with `readDWG`, `tsdraft shows`, `render`, `dev` or the MCP server.
  The built-in reader supports the 2000, 2004, 2007, 2010, 2013 and 2018 file formats.
  Existing reader packages still take precedence. Writing a DWG requires a separate editor.

- Place an ordinate measurement with `textAt` in a drawing or an edit. The leader follows
  the text by default. Use `textMove: "free"` to keep its original end.

- Install the local `draw` skill and MCP server in Claude Code or Codex
  [from GitHub or a checkout](https://github.com/Surfside-Software/tsdraft#claude-code-and-codex).
- Linux environments that present a child process with an empty input stream
  can now read a drawing, finish an edit and exchange MCP messages over the
  original pipes.

- A reader package now gets only `PATH`, `PATHEXT`, `SYSTEMROOT`, `WINDIR`, `TZ`,
  `LANG`, `LANGUAGE` and `LC_*` from the command's environment, so tokens, keys and
  proxy settings no longer reach it. A reader that read another variable must take
  it another way.
- A PNG the renderer has not finished in two minutes fails with a `RendererCrashed`
  that says so, and the next picture is drawn in a new process. The renderer's heap
  is capped at 4096 MB.
- npm releases are published from a job that installs nothing and runs no package
  script, and every action the release and CI workflows use is pinned to a commit.

- Breaking: if you handle every text alignment, include `"middle"` in `TextAlign`.
  If you use the values of `DIMENSION_TEXT_FITS`, include `"outside"` alongside
  `"inside"` and `"leader"`.
- Breaking: exhaustive checks of `TextRule` need `"leader-tip-off-target"`,
  `"text-mask-covers-linework"`, `"text-too-small"` and `"text-smaller-than-notes"`.
  Checks of `LintRule` need `"paragraph-code-in-text"` and `"unknown-option"`.
- Breaking: a `ParagraphMeasure` you construct must include `box`, `height` and
  `bottom`. The paragraph measurer supplies all three.
- Breaking: if you implement or mock `EditBuilder`, add `stale(frame, note)`
  and `unchanged(frame)` for workbook reviews. The builder that `editDrawing`
  passes to your callback already has them.
- Breaking: builder inputs such as `BlockOptions.base` and `LeaderTargets`
  accept coordinate pairs from number arrays. If you read these options,
  check for exactly two finite numbers before using a pair as a `Point`.
  The coordinates in a finished drawing are still tuples.
- Breaking: `PaperLength<0>` and a rectangle radius of zero are now valid.
  A zero radius gives square corners. Use `Positive<N>` and check the value
  at runtime if your own helper needs a strictly positive length.

- Under a standard, give model linework a `view` to hear when another
  view shows it. Leave the option out for geometry the views share.

- A text role can set a `minTextHeight` of its own. Use it for a smaller
  revision entry while keeping the minimum elsewhere. Set `issueSize` to
  `"half"` or `"full"` on a standard to include the issued height in
  `drawing.textSizes`. The model and PDF keep their full-size geometry.

- `render` checks the printed size of new text in an edit. A new note can
  also be smaller than the notes already on its layer or in the same space.
  Pass the new handles as `added` to `inspectReadText` to run these checks.

- `toSVG` and `toPNG` accept `background` and `ink` as RGB triples for model space.
  To rasterize a saved picture with the same fonts and pen widths, import
  `svgToPNG` from `tsdraft/png` and give it the SVG from `toSVG` or `readPicture`.
- Give `createDrawing` a `linetypes` array or chain `d.linetype(definition)` to
  use the declared names on layers and entities. The compiler compares literal
  names by the same rules as the drawing, including their letter case.
- Breaking: a builder call now refuses an unknown top-level option, including an extra key
  in a variable or a spread. Pass only the options for that call. For example,
  `d.leader` has no `pen` option. Run `tsdraft docs d.leader` for the list.
- Breaking: the built-in standard is now version 4. Its minimum printed height and the fixed
  captions of the plain title block rise from 1/16 in to 3/32 in. If your standard
  extends it and needs a smaller role, set `minTextHeight` on that role.
  Regenerate sheets that use the built-in block before checking them against version 4.
- For a drawing script without a standard, `tsdraft render` warns about text that
  prints below 3/32 in on the full-size sheet. It also checks model space at
  `--ratio`. Use `inspectText(drawing, { checkTextSize: true })` for this check in
  a program.

## 0.7.0

This release helps you revise an existing drawing and check the sheet before you send it.
`drawCallouts` places notes and labels around the drawing's text and linework. An edit can
read the backgrounds the preview shows, resize a viewport, repath an xref and route a revision
cloud around text. `tsdraft render` can check the TypeScript, give a short report and write a
DXF in one run.

**Upgrading from 0.6**

- If you handle every `ReadEntity.kind`, add cases for `"ray"` (including construction lines)
  and `"mline"`. A switch over `EditStatement.kind` also needs `"xref"`.
- If you save reads or construct them yourself, read the original file again or update the
  multileaders. Each needs `textDirection`, `lineSpacing`, `lineSpacingStyle` and
  `overallScale`. Each root needs one entry in `shaftColors` per shaft, with `null` for
  a shaft without its own color. `checkDrawingRead` rejects a read missing these fields.
- Pass each command only its own flags. `render`, `write` and `shows` now reject misplaced
  options with exit code 64. An edit that tried to add a layout now reports an error where
  earlier versions silently dropped the layout.
- The built-in standard remains at version 3. If an older drawing records version 1, keep
  its original standard to reproduce it. To adopt the current one, rebuild the drawing and
  check it with the new standard. Version 2 added the `arrows` dimension style and version 3
  added the `notes` leader style.

**Changes in detail**

- `e.stretch` moves the loop points inside the window for a named hatch with no boundary.
  A partial hatch stretch refuses a loop whose stored lines do not join end to start or that has
  an arc, ellipse or spline edge.
  A partial dimension stretch still refuses, but gives a `d.linearDimension` or
  `d.alignedDimension` replacement call when it can keep the dimension's own properties.
- When `placeCallouts` and `drawCallouts` place the callouts again after a first pass left some
  out, and the work left is three times what the first pass took, they hold each note clear of
  the tip of each callout still to be placed whose tip has only one place, so a note no longer
  takes the point a later callout's tip must touch and leaves it `tip-on-text`. Of two placed callouts that the checks warn of together, only the later in the
  list comes back `warned`; before, both did. Their refusals of a curved leader style and of one
  that draws no leader lines say what to do instead.
- `hatchPatternOf` turns a read hatch's pattern into a definition and choice for drawing it again,
  or just a choice for a hatch with lines of its own.
- `uprightTurns` plans half turns for upside-down labels in a viewport of a read drawing. The
  guide lists sheet checks for cut text, upside-down labels and additions over viewport content.
- An edit refuses a leader in a file style that draws no leader lines. A multileader read
  with its shaft set to `none` no longer previews a landing. Refusals for file-held dimension
  and leader styles that cannot be drawn explain why and suggest a different style.
  `placeCallouts` and `drawCallouts` no longer accept an empty object as an xref read, and a
  missing-xref refusal names at most three xrefs and counts the rest. If the file freezes layer
  `0`, the result says why the measurement preview cannot be written.
- `tsdraft write` plots changed layouts whose paper names are not in `PAPERS`, using the
  read paper's units and medium rotation.
- `e.viewport(handle, { corner, width, height })` resizes or moves a viewport's frame on its paper,
  in both the DXF and the DWG editor. The view keeps its center and its ratio, and a viewport an
  entity clips is refused a new frame. An edit refuses `d.layout` inside `e.model` and
  `sheet.viewport` inside `e.layout`, and says to draw such a sheet as a new drawing that attaches
  the file as an xref. Before, `d.layout` passed `lintEdit` and the layout was dropped from the
  copy with everything drawn on it, and `sheet.viewport` was not a function.
- `rev.row` fills a drawn empty row above the top filled row when a revision grid grows upward.
  Revision clouds nudge their outlines clear of text, including text shown through a sheet's
  viewports. If a small nudge cannot clear the text, the original rectangle stays and
  `lintEdit` warns. Pass `route: rectangleRoute` to keep a fixed rectangle.
- `inspectReadText` with `handles` warns when a layout's text lies over or within 1/32 in of
  linework drawn on that layout.
- Under a standard, several viewports can show the same view. One may take the view's id;
  the others give their own `id`. A plan split across sheets can use one view and draw shared
  annotation once.

- `readDXF` caps an attribute's paragraph text and a solid's modeler text at 1,048,576
  characters, as it already caps an MTEXT. It settles a streamed header's encoding as the
  header's lines arrive, so nothing after `ENDSEC` can decide it. A linetype table entry whose
  handle or name another entry has is counted as malformed, and entries of the image, PDF and style
  dictionaries are read as those dictionaries' own before keys of the root dictionary. A table
  whose rows' style-driven heights add up to 1e100 or more is refused, as is one whose turned
  corners reach it. A text wholly off a layout's paper warns even when it is narrow enough to
  fit within the edge tolerance, and a linetype conflict message names marks beside the pattern
  and description.

- An edit's leader in a curved leader style the file holds is written curved; before, it was
  written straight and drawn straight in the preview. Under a standard, a leader in the firm's own
  style of the file refuses a view the builder did not declare, or any view on a sheet, as a
  leader in any other style does; before, the view was dropped without a word. `placeCallouts`
  and `drawCallouts` need no read for an xref model space inserts on a frozen layer, or on a layer
  that does not plot unless `drawNoPlot` is given, since the render draws none of it; refuse an
  xref given as `null` as one not given; cut a long xref name to 255 characters in the refusal,
  and say so; and refuse a
  file's leader style that draws no leader lines as `bad-input`. A copy whose block's sort table
  names its block twice writes one table, and a copy counts the sort tables of a block record
  whose handle is its group 105 against what a read keeps, as a read does. The command reads a
  read file's xrefs down a chain as far as the pictures follow one, 16 drawings, where it read
  only the file's own xrefs and theirs.
- An edit file's build reads the DXF or DWG it edits, and its xrefs, with as long as the build of
  that file has, at least 150 s, where `--timeout`'s 10 s ended a first read of a large file as a
  loop that never ends. The edit's own code still has `--timeout`, counted without the reads. An xref whose path leads through a link to the file that holds it is not drawn in
  it, as one named by that file's own path is not. `tsdraft mcp` ends the programs it runs before
  it exits when its client closes its output, as it does on a signal.
- `tsdraft write` holds its copies and pictures to more. It reads a source through the one open
  file it takes the file's identity from, and never replaces the file its edit read, though the
  source's path led elsewhere when the job began. A record whose `pictures` are not each a SHA-256
  and a sheet is no record, and a write takes away no old picture through a link, nor saves its
  record over a link made at the record's path as it ran. A sheet whose PDF cannot be written
  leaves no PNG of it behind, and a picture whose write fails part way is taken away with its
  record entry, so the next write is not refused. A picture or file written whole keeps the mode
  of the file it replaces, and one whose name is up to 255 bytes long is written again, where its
  temporary file's longer name failed. A sheet's
  pictures take a number after their name, `-2`, where the out folder holds pictures of another
  file by that name, such as `A-101.dwg` beside `A-101.dxf`, which a write replaced before.
  `render --dxf` says why an edit that is not the same on each run, as one that reads the time,
  is always refused. `tsdraft write` and `tsdraft shows` refuse a flag of another command, and
  `shows` a second file, with exit code 64, as `render` does.
- `tsdraft write` records the sheet a picture is of by its path from the out folder, so a project
  folder copied with its out folder keeps its pictures' names in the copy. A record written before
  this change, which names the sheet by its absolute path, still reads as before.
- `tsdraft render` and `tsdraft write` write each picture, the SVG, the PNG and the PDF, to a file
  of its own beside it and rename that over the path, as the JSON and the DXF already were. A write
  that fails partway leaves the file at the path as it was, with no part of the picture and no file
  of its own beside it. `render` replaces a link at a picture's path, where before it wrote the
  picture into the file the link named.

- An edit's function that names a third parameter, `(e, read, xrefs)`, is given the reads of the
  file's xrefs that `render`, `dev` and `write` draw, ready for `drawCallouts(d, read, callouts,
  { xrefs })`, so an edit over a DWG background needs no reader of its own. An xref whose file is
  not found or not read is left out, and `drawCallouts` refuses it. In `write` the xref reads
  share one deadline inside the edit's time limit, keeping 30 s or a quarter of it, whichever is
  more, for the edit and its checks. A read that runs out of that shared time is skipped with a
  warning and the edit goes on without that xref, rather than one slow read ending the whole edit
  as too slow. A
  function of two parameters reads nothing more, and in one with a default or a rest parameter
  among its first three, a look into `xrefs` throws, saying to name all three with no defaults.
  `EditFile.build` takes the xrefs as its second argument.
- A point whose extrusion is 0, 0, -1 reads its figure's turn as its group 50, which it holds in
  its own coordinates, where it read the turn the other way. A turn or a mirror of such a point
  changes group 50 in those coordinates, as CAD programs do. An insert that mirrors its block
  turns its paragraph attributes' direction as it turns any other: `editedRead` turned it the
  other way, and the DXF editor wrote it so.
- `tsdraft write` and `render --dxf` hold a copy to more. Two writes into one folder at once each
  keep their copy in `.tsdraft-write.json`, where one could drop the other's, which a later write
  then refused. A link at a copy's path or at the record's is not the write's to replace, and a
  record whose `copies` are not each a SHA-256 is no record. `render --dxf` writes only the edit
  its build previewed, of the file its build read: an edit file that gives another edit when it is
  loaded again, or whose source now leads to another file, is refused with "build it again". A
  copy that would land on the source names `--out <another folder>`, in write's refusal and in the
  `tsdraft write` command `render --dxf` gives for a DWG.

- `placeCallouts` and `drawCallouts` refuse an xref the sheet shows with no read given wherever
  the render draws one: inserted in a block, or attached inside a given xref's read, whose read
  goes under its host's, `{ CHILD: { read, xrefs: { SUB: read } } }`. An xref's overlays are not
  loaded inside it, and need none. The error names the chain and the `xrefs` to pass, and says to
  give the read of an empty drawing for an xref whose file cannot be found. A curved leader style
  the file holds is refused as `bad-input`, as the edit's or the standard's already was; before,
  it was placed as if straight. A note or label given as more than 64 lines is `bad-input`.
  `drawCallouts` no longer declares a callout's view on the builder it is given: a view that
  builder did not declare is that callout's `bad-input`, where drawing it threw.
- A table whose column widths or row heights add up to 1e100 or more is refused, as one such
  value already was. Bold text in a standard font plots in a PDF at the bold face's widths, no
  longer stretched to the regular face's. A PNG whose zlib checksum is wrong is refused as
  broken. An inline linetype whose marks list the same fields in another order is the same
  linetype. `inspectText` measures a leaning or turned text against an upright outline or the
  paper by its plotted box less a tenth of its height on each side: a text leaning past 45° and
  turned along an upright edge no longer warns while inside, and a text turned near 45° now warns
  a tenth of its height past the edge, where before it took about 0.14.
- The readers keep more of a multileader, an old leader and a dimension style. A multileader a
  file spells `MLEADER` reads as a multileader; before, it was only counted. A multileader has its
  `overallScale`, its note's `textDirection`, `lineSpacing`, `lineSpacingStyle` and `textColor`,
  its block's color, and `stated`: what it states after its content, `shaft`, `dogleg`,
  `shaftColor`, `shaftLinetype`, `shaftLineweight`, `textColor` and `blockColor`. Each root has
  `shaftColors`, each shaft's own color or `null`, and `hasDirection`, `vertical` and
  `directionZ`. A leader style has `shaft` and `dogleg`. A dimension style has `rounding`,
  `alternateUnits`, `tolerances`, `limits`, `tickSize`, `separateArrows`, `lineColor`,
  `firstArrowheadBlock`, `secondArrowheadBlock` and `lineLinetype`. Each kind of dimension and an
  old leader has `overrides`, what it sets of its style for itself, by the style's fields, an
  arrowhead's block of `""` for closed filled; a value of another type than its field's ends the
  list. A table's style name is now charged to the read's limits before a multileader's names.
  An old leader has `annotationType`, `hook`,
  `hookWithHorizontal` and `horizontal`. `readColor` decodes the 32 bits a file holds for a
  color, signed or not, and gives undefined for a number they cannot hold.
  `checkDrawingRead` holds a root to one of `shaftColors` for each shaft.
  `DIMENSION_STYLE_CODES` names the style's field of each group code, and `ReadLeader`,
  `ReadLeaderRoot`, `ReadColor`, `ReadMultileaderStated` and `ReadDimensionStyleOverrides` are
  exported. A mark's hash is as before: it does not hold the new fields.
- Which entities a read keeps at its limit can differ from before, as the readers now charge more
  to the read's limits: a multileader a file spells `MLEADER`, charged as a multileader where it
  was charged as an entity not read; what an entity's `overrides` hold as text, the suffix or
  prefix of group 3, and the names of the text style, the arrowheads' blocks and the dimension
  line's linetype it gives; and a multileader's shaft linetype. `readDXF` counts a table's cell
  text, as it reads the table, as the read holds it, with its escapes worked out, where it counted
  the characters the file holds, so a table whose text the file escapes, such as a caret, can now
  be kept where it was past the limit. A record now keeps an extended-data group of binary data,
  group 1004, with its value emptied, and the group counts toward the 1,000,000 groups a record
  may keep, so a record that holds one and was within a few groups of that many is now left out.
  A DXF that `readDXF` read whole and that holds none of the charges above and no such record
  still reads whole, and one that holds any of them can now come to its limit.
- `placeCallouts` and `drawCallouts` place labels too: a text with no leader, `kind: "label"`,
  near a point or along a path, such as a run's length and slope or a station beside its tick,
  turned along the path or level, never upside down. It keeps the clearances a note keeps, may keep
  its middle nearer its own path than the other labels' (`nearest`), may sit on its own path's line
  (`onPath`), and may break into lines (`maxLines`). The labels are placed first and the callouts
  clear of them, in one call. A leader with no room straight or bent once is now routed around the
  texts on a lattice, with up to three bends. Before, a run label or a station text was placed by
  hand, apart from the callouts, and a callout in a crowded spot was left with no room.
- `placeCallouts` and `drawCallouts` take `tryLongerReaches`, off by default. With it, a callout
  left with no room that gave no `reachInches` is tried alone at 6 in and then 8 in, and where some
  are still left with no room, all are placed again at those reaches, keeping the result that
  places more. A callout given its own `reachInches` keeps it, and a placement the search
  lengthened says so by `reachInches`. Without it, such a callout comes back `no-room`, as before.
- A callout of `placeCallouts` and `drawCallouts` may give `within`, a distance in drawing units up
  to 1 in on paper: its tip may land that near `to`, tried first, where a text covers `to` or a
  leader from it finds no room. A `tip-on-text` reason now says how far the nearest clear point is.
- `inspectText` takes `over`, a file read with geometry that a new drawing is drawn over and does
  not include, such as a survey under a plan, with `skipLayers` to leave its contours out: the
  drawing's texts and leaders are held against the file's texts, leaders, linework and symbols as
  an edit's are against the file it edits, and the file's own never against each other. A warning
  about the file names its entity by `overHandle`. It also takes `leaderLayers`: the lines and open
  polylines of up to 64 points with no bulge on those layers, joined end to end, are leaders, whose
  note is the text nearest one of
  their ends. `tsdraft render` gives a drawing file these as `--ratio`, `--over`, `--over-skip` and
  `--leader-layers`, so a new drawing's text is held to 1/32 in on paper clear, as an edit's is.
  Before, a new drawing had no scale to give, and its text warned only where it overlapped.
- An edit's leader that names its own text style, and a table style whose cells name one, now
  write that style with the edit's additions. Before, the style was left out, the writer refused
  the leader or table, and an edit could not draw a note in a style of its own.
- A paragraph's `\p` code lays out its reset forms: `i*`, `l*` and `r*` reset those indents,
  `b*` and `a*` the room before and after the paragraph, `q*` the justification it inherits,
  `s*` its spacing, and `t` alone or `t*` its tab stops. Before, one made the paragraph
  approximate and centered or indented text after a heading kept the heading's justification.
- `drawCallouts(d, read, callouts)`, new, places an edit's notes clear of a crowded sheet at the
  edit's `ratio` and draws each as a multileader: every note 1/32 in on paper from the file's text,
  symbols, linework and leaders and from what the edit has drawn, read as the file will hold it,
  every leader clear of every text but its note, and no two leaders crossing, as the render warns.
  Each callout names the point its tip touches, `to`, or a path it may touch anywhere along,
  `along`, its text and its leader style as `d.leader` names it, and may prefer a side, limit the
  leader's length on paper through its landing, `reachInches`, 3 in by default, the usual guide for
  a note's distance from what it names, and let its note break into lines,
  `maxLines`. A leader is straight or bent once. `placeCallouts(read, callouts, options)` gives the
  places alone, ready for `d.leader`. A callout with no clear place, or one `d.leader` would refuse,
  comes back with a `code` and the reason: `no-room` rather than a leader across the sheet, or
  `work-limit` where the search stopped at its limit of work first. The cheapest clear straight leader wins; a bent one is
  taken only where no straight one is clear. Where a style's landing has no room, a short landing,
  or none, is tried. A curved style of the edit or the standard is refused; one only the file
  holds is not detected, and is placed as if straight. Under a standard a callout takes `view` and `role`. Each note is measured and
  each placement checked as the edit writes it and the render reads it again, with the xrefs' reads
  given as `xrefs`. The search is the same for the same input, and is bounded. Both need the file
  read with geometry, and a read for each xref model space inserts; an xref attached inside another
  needs its read given under its host's, `{ CHILD: { read, xrefs: { SUB: read } } }`.
- `drawCallouts` places a new drawing's notes too, over a file it is drawn over and does not
  include, given a `ratio`. With `as: "lines"` it draws each callout as a paragraph text and an
  open polyline, on `leaderLayer` if given, at the places and clearance of the multileaders,
  checked as drawn with the polylines read as leaders, and no two sharing a tip, nor a tip with a
  line already drawn on `leaderLayers`. A style the drawing and the file both define, `Standard`
  among the text styles and one a standard's role makes on first use, is measured as the
  drawing's, in its blocks too, and so is a layer or a block both name: the notes keep clear of the
  drawing's texts on a layer the file turns off and the drawing shows, and of its own block of a
  name the file holds too. Each
  placement gives its `note` and `path`, to draw by hand. `placeCallouts` and `drawCallouts` take
  `leaderLayers`: the lines the drawing has drawn on them are leaders to the search, read as
  `inspectText` reads them, which a new leader may not cross. `leaderLayer` is one of them, so a
  second call keeps its leaders off the first's.

- A sheet's picture shows the sheet's own file name and layout in the fields of a title block,
  as CAD programs plot them. `readPicture` and `toSVG` of a read take `file`, the name of the file
  without folders, and the layout drawn works out each field of its xrefs' paragraph text, at any
  depth and through viewports: `\AcVar Filename` under `%fn2` and `%tc1%fn2`, and the layout's name
  by `\AcVar ctab` and the DIESEL expressions `$(getvar,ctab)` and `$(substr,$(getvar,ctab),1)`.
  Before, every field drew the value its file saved, which is another sheet's when a title block
  is shared. Every other field still draws its saved value, and the notes count those that may
  plot otherwise. `tsdraft render` and the preview pass each file's name. The read model's
  `mtext` gains `fieldText`, its template and each field's code, saved value and evaluation
  options; `readDXF` gives it, and a reader of another format gives it when
  `ReadOptions.fieldText` asks. An edit refuses to copy a text that has it, and drops it with a new
  value.
- `FONTS` now holds Baskerville Old Face, and text measurement, paragraphs, standards and the
  writers know it by the file and pitch and family the leading CAD app stores for it. Before, a
  paragraph code that named it was refused unless an edit's file already held the same code. It
  has no bold face, so `|b1` in it is refused, and `%%c` in it is a TrueType diameter sign.
- `tsdraft render <edit file> --dxf <path>`, and `dxf` in the MCP `render` tool, write the edited
  copy of an edit file of a DXF to the path once the build has no error, made by `tsdraft write`'s
  own code: the same checks, refusals and bytes, of the source and SHA-256 the build drew. It
  replaces a file at the path only when the `.tsdraft-write.json` in its folder lists it, so a
  render and `tsdraft write --out` there replace each other's copies, and never another file. A
  refusal is `outputs.dxfError`, and the run exits 1. The path is left as it was whenever no copy
  is written. Before, an edit file refused `--dxf` and the run exited 1. An edit of a DWG still
  writes no DXF, since its copy is a DWG: `outputs.dxfError` gives the `tsdraft write` command that
  writes it.
- `tsdraft write` removes its temporary copies, and ends its edits' processes, when SIGINT, SIGTERM
  or SIGHUP ends it. Before, a temporary copy was left beside the copy's path.
- An erasure in a DWG is no longer refused for an `XRECORD` whose data does not read to its end,
  such as data with a group code no DXF group code type covers, where all three hold: every other
  reference the record holds reads, the file's data storage holds none of its data, and the data
  holds none of the handles the erasure takes out in any form the erasure looks for. It looks for
  each handle as 8 bytes, lowest or highest byte first, at any byte, and for its hexadecimal digits,
  in its shortest form and either case, anywhere in the data read as 8-bit text or as UTF-16 text
  lowest byte first, whatever is beside them. Text stored highest byte first is not looked for. Past
  where such data stops, its groups cannot be told apart, so this one rule holds for all of it, and
  it refuses more than the data forbids: a short handle's digits can occur by chance in binary data.
  This holds only where the record's data gives no reference before the point where it stops
  reading; where it gives one there, the record refuses every erasure, as before. Any other record
  whose references do not all read still refuses every erasure, and the refusal now names the
  record, the part of it that does not read and why.
- In an `XRECORD` of a DWG that reads, a group 1005 whose text is a handle refers to that handle,
  as it does in a DXF, so an erasure of what it names is refused. Both formats take the text by
  `handleText(value, below?)`, new: the handle a group's text names, past white space of ASCII and
  U+00A0 at its ends, which a DXF's reader took off before too, or nothing, as for text that names
  a handle from `below` on. A handle past what a DWG can hold names nothing in one. Text under
  another group code names nothing, such as an edit's own record of its additions, which keeps
  their handles as text.
- `lintEdit` now refuses a change of a text the file holds that a DWG cannot store when the read
  says the file is one, by its new `fileFormat`, or when a writer passes `format: "dwg"`, whatever
  the edit calls the file: a new value or height for a justified single-line text or attribute
  whose start or size tsdraft does not work out, and a value past the 65,534 characters,
  `MOST_STORED_TEXT`, a DWG holds in a text as it stores it (`storedLength`). The refusal shows
  when the edit is checked, not only when the copy is written. The message names the text's style
  and font, whether its value or its height changed, and why, and says what to do instead: erase
  the text and add one justified left in its place, or, for an attribute, that an edit cannot
  change it. A paragraph value the edit gives is held to the length whether it changed or not, as
  the copy stores it again. The writer can still refuse a change after `lintEdit` passes it; a text
  seen from below whose backward flag hides that from the read, when the change moves its start or
  changes its width factor, is one case. A DXF's start is written where tsdraft works it out, and left as the
  file stores it elsewhere, which CAD programs work out again when they read it.
- `tsdraft write`, `render` and `shows` find the package that reads or edits a DWG from a folder
  whose `package.json` resolves `tsdraft` to another copy than the one running, where `write`
  refused with "No installed package edits .dwg files" and `render` and `shows` with "no installed
  reader reads" and the file's name. They take
  `--reader` alone when it is given. Otherwise they look at the project's own packages, then for
  each package a `package.json` lists where the running tsdraft finds it: from its own folder, as
  Node does, or, for an unscoped name, in the folder of that name directly beside it, as in a
  workspace, when that folder's own `tsdraft` is the running one. A file no package reads is
  refused with a message that names each place looked and says `--reader`. The command does not
  check which `tsdraft` a reader would load. A reader denied reading a file as it loads, outside
  its own folder and the running tsdraft's, is skipped with a message that names the file and,
  for a file of a `node_modules/tsdraft`, says to link the reader's tsdraft directly to the
  running one. `shows` gives that reason too, and exits 1 when the drawing it was asked for cannot
  be read and 0 when only an xref it was given is skipped. The warning for a direct xref of the
  host that the pictures leave out gives it, in place of the count of xrefs not given.
- `edit.moved` in the JSON of an edit file is documented as what it counts: the file's own entities
  at the top of model space or a layout that the edit moves, stretches or changes in any other
  way, so an edit that changes seven texts' values and moves nothing gives 7. The picture of
  changes marks in amber where each was that the picture before the edit shows. `erased` and
  `moved` are 0 when the edit is not applied.
- `tsdraft dev` ends with exit code 0 and writes nothing more to stderr when the reader of its log
  closes the pipe, as `head` does, and keeps serving when a warning cannot be written to stderr.
  Any other failed write to stdout, such as a full disk, still ends it with exit code 1, now with
  the error on one line of stderr. It ended with 1 and a stack trace in each case.
- `inspectText` and `inspectReadText` take a `scale`, the `PaperScale` model space plots at, and
  under it hold model space's text 1/32 in on paper clear: `text-overlaps-text`,
  `text-crossed-by-leader` and `text-over-linework` warn of what comes within that, saying by how
  much on paper, a leader's tip and landing included and only its own note exempt. An old
  leader's note is the text its group 340 names, whatever group 73 says, or else the text nearest
  its end, within that text's height, of those that concern the caller and no other leader has.
  Two leaders cross by more than 1/64 in on paper, or run together that far along one line. An
  insert is its symbol, the box around its linework, turned with it, or that linework past 1/2 in;
  a dimension's lines, a spline and an ellipse are linework; and a mask hides nothing. A
  paragraph's lines are one box around them all, which `text-leaves-boundary` holds to its outline
  too. A ratio from 0.01 to 1,000,000, `PLOT_RATIOS`, and the drawing's units are taken; any other
  throws a `RangeError`, and a read whose `$INSUNITS` is missing, 0 or a unit tsdraft does not draw
  in is taken to be in the scale's units. A layout's text, and every call without `scale`, keeps the rules before,
  apart from `leader-crosses-leader`, which is new on every call, below. An edit file's source
  takes `ratio` in the same range, as 240 for 1" = 20', which the render holds its text to, and
  `ReadLeader` keeps the handle group 340 names as `annotation` where group 73 says there is no
  note.
- `inspectText` warns of two leaders whose shafts cross away from their ends,
  `leader-crosses-leader`, on every call, and with a plot scale the render of an edit file warns of
  a text the edit adds or moves laid over linework, `text-over-linework`: the file's lines,
  polylines, arcs, circles, splines and ellipses, the symbols its inserts draw, and the edit's own.
  `TextRule` gains both.
- The render of an edit file warns of the text the edit adds or moves that plots over the file's
  text or over other text it adds, and of a leader through a text, the edit's through the firm's
  or the firm's through the edit's: a note, a schedule's cells, a tag, a dimension's label or a
  multileader's note, laid over the firm's notes, dimensions or labels. Filling in an attribute
  is judged by the attribute alone. It never warns of the file's own text or leaders. It gave no
  text warnings for an edit before. `inspectReadText(read, { handles })` makes the check for any
  read file.
- `inspectText` has a new rule, `text-crossed-by-leader`: a leader's line passes through a text
  that is not its own note. A leader pointing into the text it names does not warn. `TextRule`
  gains it, and `render` and the preview give it for every drawing.

- A read keeps a `RAY` and an `XLINE` as a `ray`, a `MLINE` as an `mline` with its elements, and a
  `MINSERT` as an `insert` with its `array`. The picture draws a multiline's elements and each
  copy of an array, and leaves a ray out as the leading CAD app leaves it out of the extents. A
  dimension may measure each of them. A space whose dimensions the check does not judge says so
  and why, with one `dimension-not-judged` warning.
- `inspectReadDimensions(read, { handles })` judges the dimensions of a read file, by handle, with
  each one's text height from its picture's text, so an annotative or rescaled style is judged at
  the size it plots. The render of an edit file now warns of a dimension the edit adds or moves
  that measures blank paper, and never of the file's own, since a firm's drawing keeps its
  template's sample dimensions, which measure nothing. A dimension may measure geometry on a layer
  that does not plot, such as a construction line, and a point just past the end of a line along
  its extension line, between it and the dimension line, measures that line.
  A space holding what the reader keeps no place for and a dimension may measure, such as an
  MLINE, a RAY or a proxy object, judges none of its dimensions.
- `inspectDimensions(drawing)` warns of a dimension that measures blank paper: a point it
  measures that lands on nothing drawn, as when a number missed the wall it was meant to
  measure. `dimension-off-geometry` names the field that missed in `point`, where it is in `at`,
  and gives `bounds` to look at. A point may stop short of what it measures along its extension
  line, as a drafter leaves a gap, and may measure the middle of an opening.
  `dimension-check-capped` says the check stopped short, and judges nothing past there. `render`
  and the preview give its warnings after `inspectText`'s, and the JSON's `timings.dimensions`
  how long it took. In the plan set example, the building height now runs from the D.F.E. line
  to the roof's slope at the mean roof height, and the two overhang dimensions from the fascia
  to the wall, so that each extension line reaches what it measures.
- `tsdraft dev` hands the agent what you point at. Click an entity to copy one line such as
  `plan.ts:42:7 entities[12] id "wall-n" layer A-WALL`: the call that drew it, its path as a
  diagnostic's `item` gives it, and its id and layer. Shift-drag a box to copy
  `view [x0, y0, x1, y1]`, with `layout "<name>"` on a sheet, which `render --view` takes. The page
  shows what it copied. `/calls.json` gives the call of every entity and viewport on screen, and the
  library exports `callOf`, which reads one from a drawing built with `recordCalls`, and
  `findLayout`, which finds a layout by its name as `toSVG` does.
- `tsdraft mcp`: a cancelled `render` starts no PNG or PDF after the one in flight, so the next
  render waits less for it; it drew and plotted every one it was asked for before.
- `tsdraft render --brief` prints the brief the MCP server's `render` answers with, in place of
  the whole JSON: whether it built, the exit code, the counts, the diagnostics counted by rule and
  the first of them, and the path of each picture, from the working folder.
- `tsdraft render --dxf <path>` also writes the drawing's DXF there, as `toDXF` writes it, in
  `outputs.dxf`. The path ends in `.dxf` and is not the drawing file, and a DXF or a DWG given to
  `render` is refused with it. When a drawing file's build reports an error, none is written,
  `outputs.dxfError` says why, and the file at the path is removed, so it never holds an older
  build's DXF; a build that fails leaves the path alone. A run that would exit 0 and writes no DXF
  exits 1. The MCP `render` tool
  and `execute`'s `render` take `dxf` too.
- `tsdraft render --check` runs the project's own TypeScript as `tsc --noEmit` while it builds, in
  the nearest folder with a `tsconfig.json` from the drawing file's up to its project's, and gives
  what it reports in `typescript`, and in the brief. An option name the types lack, such as
  `{ colour: 3 }`, is dropped when the drawing file runs, so only tsc sees it: a tsc error makes a
  run that would exit 0 exit 2. Without TypeScript or a `tsconfig.json`, `typescript.error` says
  why and the exit code is the build's. The MCP `render` tool and `execute`'s `render` take
  `check` too.
- An edit gives an xref a new path: `e.xref(name, { path })` writes the path as given, relative or
  absolute, with either slash, into the xref the file holds under that block name, in a DXF and in
  a DWG. A relative path is read from the edited file's folder. Its inserts, the host's overrides
  of its layers, its clip and whether it is attached or overlaid stay as they are, and every other
  record of the drawing is kept byte for byte. A DWG's list of the files it depends on is among
  them, so that list still names the old path; CAD programs load the xref from the path its block
  holds. A DWG's container is written anew, as for any edit of a DWG.
  `lintEdit` refuses, with `edit-xref`, a name the file holds as no xref or holds twice, an xref
  nested in another, whose path belongs to the file that attaches it, an xref whose block record
  another xref or block holds too, one for which the file holds no path or two, an empty path, one
  that does not end in `.dwg`, and one with a character CAD programs find no file by; two
  statements for one xref are refused with `edit-twice`, and a path longer than 32,000 characters
  with `edit-malformed`. A new path is an edit of its own: `lintEdit` refuses, with `edit-xref`,
  any other statement, addition or revision beside `e.xref`. `before-after` lets such an edit
  change those paths alone, to the paths given: a DXF's copy must be the source's bytes with those
  values replaced and no other byte changed, and a DWG's every record but the xrefs' block records
  the source's, each of those the source's with only its path changed. Where every path is the one
  the file already holds, either writer gives the source's bytes. The DXF writer finds the xref's
  `BLOCK` where its owner handle is padded with spaces, as the reader does. The new path is checked
  in the file's bytes, and tsdraft draws no picture for the edit: such an edit names no `sheets`,
  which `lintEdit` refuses with `edit-xref`; `tsdraft write`'s changed sheets' check draws nothing
  for it and passes, and the preview draws the file as it is, each with an `edit-xref` warning that
  says so. Render the written copy, as any file, to look at it. A relative path is read from the
  copy's folder, so the copy is written where its path finds the file, with `--in-place` or an
  `--out` folder beside the source's folder, and rendered there. A `tsdraft write` job that gives an
  xref a new path holds only such edits: where one edit gives a new path and another makes any other
  change, `write` writes neither. An edit refused before it is built, for a changed SHA-256 or a
  file that does not read, does not count. Within such a job each edit stands alone, and
  `--in-place` still writes every file of its job or none. A new path that
  finds no file, or finds the file itself, is a warning of `write`, not a refusal, so a sheet may
  be repathed to a model that is not copied in yet. In a picture, one xref name draws one file, so
  where a tree attaches one name to two files, a picture shows one of them; names scoped to the
  file that attaches them are planned.
- The pictures of a read file match xref names without regard to case, as CAD programs match block
  names, when they draw one file for each name. A host whose own `MODEL` and an xref's nested
  `model` name different files now draws the host's own file where it drew the nested one.
- The fonts a picture of a read file reports, and so `pngFonts`, include those of its xrefs'
  drawings.
- The pictures find the file of an xref whose path is a drive and a file name, `C:plan.dwg`, by
  that file name beside the drawing, where they looked for `C:plan.dwg`.
- A text that holds half of a surrogate pair is refused with a message that says so, where the
  message spoke of characters above U+FFFF.
- `d.polyline(points, { closed: true })` is refused at the call, with the form it takes:
  `d.polyline(points, true, { ... })`, with the `closed` the options held. The second argument is `closed`, true or false, and an
  options object there built a polyline that only `lint` refused, as `closed must be true or
  false`, with no word of where the options go.
- A view of model space far from the origin draws as one near it. `toSVG` wrote a `view` in the
  drawing's own coordinates, and the PNG renderer, like a browser, keeps numbers in single
  precision, which near 37,000,000 units steps by 4: the texts of a title block there drew on top
  of each other and its lines out of place. A `view` of model space is now written from its
  lower-left corner, which is 0,0 in the picture, model space in a viewport from the view's
  center, and a text in an insert from where the insert puts it. The pictures look the same near
  the origin; their numbers change. The SVG of a view of model space starts at `box.min`, and
  `outputs.view.box` and a diagnostic's `bounds` stay in the drawing's coordinates. Each point is
  rounded where the drawing puts it before it is moved, so a picture holds the same points it did.
  The whole of model space keeps the drawing's coordinates, and `render` warns
  `picture-far-from-origin` when the step of single precision at model space's farthest
  coordinate is more than half a pixel of the PNG as it is drawn; `--view` draws true there. A
  text in a scaled insert is rounded once, where the insert puts it, so it may sit up to about a
  millionth of a unit times the insert's scale from where it did, nearer its true place.
- The command prints the whole of its JSON into a pipe. `shows`, `write`, `feedback` and a misuse
  ended the process before a pipe had taken more than 64 KB, so `tsdraft shows file.dwg | jq` read
  a cut answer. They now end once their output has left them, and so does `mcp` when its client
  closes stdin, once its last answers have left stdout. A command whose stdout cannot be written,
  as to a full disk, now exits 1 with the error on stderr; a reader that closes the pipe early, as
  `head` does, still ends it quietly. A failure to write stderr alone never changes the exit code,
  and a warning to a closed stderr no longer costs the JSON on stdout, or ends `tsdraft mcp`.
  `tsdraft dev` keeps its own way: a failed write to either stream ends it with exit code 1.
- A file can store a bare line feed (U+000A, `^J` in a DXF) in paragraph text in place of `\P`, and
  a read now ends the line there, as `\P` does: in paragraph text, an attribute of paragraph text,
  and the paragraph text of a dimension's or a table's picture block, which draws their text. Their picture, plot,
  extents and `inspectText` box hold every line, and nothing below such a line feed sits a line too
  high. A carriage return before it draws nothing, so the pair ends one line, and a line feed in a
  stack's parts or in a code's argument draws nothing. `paragraphReads`, a schedule's text and the
  search of an edit's `{ replace: [from, to] }` read it as a line's end too, so `from` may hold
  `"\n"` there. A schedule's text ends a stacked fraction at its first `;` that no backslash escapes,
  as the layout does, and keeps an escaped `#` or `^` inside one as written, where it was read as
  `/`. A replacement in such a text works, where every one was refused before as if it
  would split a pair of surrogates. It keeps each stored line feed, and one that would remove it is
  refused, in a single-line text too, which keeps one in the place the file gives it. A whole new
  value is written as given, and replaces the stored line feeds with the rest. A replacement is
  checked as it will be written, so one whose line's end would split a pair of surrogates is
  refused.
- A replacement of the text alone in paragraph text whose columns the file gives one height, and
  whose text holds a column break, `\N`, is taken when its replaced part holds no break, and keeps
  each break; every change whose text after it held a break was refused before. It is refused when
  it flows the text into more columns than it took before, and the refusal says how many it took
  and would take, or when either layout reaches 1000 columns. Any other change whose text after it
  holds a break is refused, as before.
- A replacement whose replaced part holds a column break, `\N`, is refused in any paragraph text,
  a multileader's note and an attribute of paragraph text included, where it turned the break into
  a paragraph break or removed it.
- A whole value of paragraph text may keep a `\p` code that tsdraft does not lay out, such as
  `\pxi-3,l3,q*;`, which a firm's bulleted notes hold, when the text it replaces holds the same code
  in the paragraph of the same number, up to 256 characters between `\p` and its `;`. `lintEdit`
  gives one `edit-paragraph-code` warning for the statement, since the pictures approximate the
  paragraph; it names up to four codes, each cut to 64 characters, and counts the rest. Any other
  `\p` code is held to the rules of a new text.
- A whole value that holds a character from U+0000 to U+001F but a tab, or U+007F, is refused
  with the character's code point, and a form feed is named as what a `\f` in a string that does not escape it gives.
- An edit's whole value of paragraph text may keep a `\f` or `\F` code whose font is not one of
  `FONTS` when the file already holds that code as it is written: the same letter, name and
  options, character for character. A text style's font authorizes no code. Nothing else is taken:
  no other case, folder, extension or name of the same font, and never a code with no name. A name
  of `FONTS` keeps its rules. A refusal says what may be kept, and, where it applies, that the file
  holds the name with other options or under the other letter, that a text style sets that font so
  a text in that style needs no font code, that the name is longer than the scan keeps, or that
  the scan of the file's text stopped at its limit. `lintEdit` gives one warning for the statement with the new rule `edit-font`,
  which names each font and the font of `FONTS` that stands in for it in the pictures. A new
  drawing still takes only `FONTS`.
- Paragraph text a file holds that names a font tsdraft does not have is laid out in a font of
  `FONTS`: in a `\f` code, the one nearest it; in a `\F` code, an SHX font, the one around it when
  that is an SHX font, else `simplex.shx`. Both were laid out in the font around the code. The
  font that stands in decides only how the text is drawn and measured, never what is refused.
  `RunFormat` gains the optional `standIn`, true where a font stands in for one tsdraft does not
  have.
- A character from U+0000 to U+001F but a tab, or U+007F, in a stack's part draws nothing and
  takes no room.
- `lintEdit`'s `edit-limit`, which counts the diagnostics past `most`, is an error only when an
  error is among them, so a full list of warnings no longer refuses an edit.
- `tsdraft write` gives what `lintEdit` gives for each file's edit in its `diagnostics`: its
  warnings for a copy it made or one the writer refused after `lintEdit` passed it, and its errors
  and warnings for one its errors refused. A warning does not change the exit code.
- Where the job's before-and-after check finds that the written file reads otherwise than the
  edit says, and either read counts entities past its limit of items, the problem names the first
  difference as before and then gives a possible cause and what to do. An edit that changes what
  an entity costs, such as a text made shorter or longer, an erasure or an addition, changes which
  entities the read of the copy keeps, so the reads can differ though the copy is right. Reading
  only the part the edit works on, with the edit's `only` by `areas` or `layouts`, settles a
  difference in model space or a layout. Where the difference is in a block's entities, the
  file's blocks are past their limit, and `only` does not change that.
- `tsdraft render --view` leaves the whole pictures of an earlier run in the default `out/`
  folder, where it removed them, so the paths an earlier JSON gave still hold them. It removes
  only an earlier view.
- A picture too thin for any PNG, as a `--view` of a narrow strip, gets its SVG with
  `"png": null` and a `pngError` that says why. Before, the render failed with exit code 1.
- A DXF or a DWG whose folder also holds a drawing file, a DXF or a DWG of the same name, such as
  `plan.dxf` beside `plan.ts`, names its pictures with its extension, `plan.dxf.svg`, so the two
  no longer write over each other's pictures. A file alone in its name keeps `plan.svg`.
- The command's cache of reads keeps apart byte-identical files that one reader reads with a
  module for each extension.
- `tsdraft dev --port` above 65535, a second file to `render` or `dev`, `--port` to `render`, and
  `--out` or `--width` to `dev` are misuse, with exit code 64, where they failed with a stack or
  were ignored.
- `tsdraft dev` counts a preload flag in `NODE_OPTIONS` written with quotes or a backslash inside
  its name as a preload, and so names a call's place by the formatter it sets.
- `render --view` of an edit file with `--layout "<sheet>/<layout>"`, for a sheet the edit names
  that has no such layout, says so and lists the sheet's layouts.

## 0.6.2

This release has a breaking change, though its number is a patch's. A project that depends on
`^0.6.0` gets it on its next install. It brings editing a firm's own file in place: `tsdraft write
--in-place`, copy, mirror, a multileader's note changed in place and the revision kit. It also
reads OLE frames and traces, gives `tsdraft mcp`'s programs `check()` and `edit()`, and ships the
docs in the package.

- Breaking: `ReadUnreadEntity` no longer has `box`. An OLE frame and a `TRACE`, the entities it
  gave a box for, are read as kinds of their own, `ole-frame` and a `solid` marked `trace`, and are
  no longer listed under `unread`, so a read lists fewer unread entities.
- `tsdraft write --in-place` writes each edited file into the firm's own file, once every file of
  the job has passed the checks of every job. The file it replaces is kept beside it as
  `<name>.bak`, as CAD programs keep their last copy, and an older `.bak` is replaced. The job
  writes every file or none. A lock beside a source (`.dwl` or `.dwl2`) refuses it, and so do a
  symlink, a file with several names, a read-only file, and a `.bak` that is not a plain file. Just
  before the renames, each source's lock and SHA-256 are checked again, so a file opened or saved
  while the edit ran is left as it was. Each refusal says which check made it in
  `files[].refusedBy`: `lock`, `sha256`, `path` or `job`. Each written file gives its `backup`.
  Without `--in-place`, `write` still writes copies to `--out` and never touches the source.
- An edit mirrors: `e.mirror(handles, line)` mirrors each entity in place across a line, keeping
  its handle, as the leading CAD app's `MIRROR` does with `MIRRTEXT` 0, and a move or a copy takes
  `{ mirror: line }` in its transform, a copy keeping the source. An insert takes a negative X
  scale, so a door's hand or swing changes with its block, its attributes and a dynamic block's
  state kept; each text and attribute stays readable, placed by its ink; an arc swaps its ends, and a
  polyline's bulges turn the other way. `lintEdit` refuses with `edit-mirror` a mirror of a dimension, a
  leader, a hatch, a wipeout, an image, a table, a viewport, an xref, a clipped insert, a slanted
  text and paragraph text in columns, and warns with `edit-mirror-text` of a text whose place its
  font's widths do not give exactly. A missing handle that is an insert in rows and columns says so.
- An edit changes a multileader's note in place: `e.change(handle, { text })` takes a whole value
  or one replacement, as paragraph text does, and `height` and `width` change its text height and
  the width it wraps at. The multileader keeps its style, font, leader lines, arrowheads, landing,
  attachments, mask and frame. Its note moves as the leading CAD app moves a note it changes: a
  left-hand note keeps its right side, a note moves up or down as its attachment needs for its
  new lines, and a note above or below its landing keeps its middle. Its box is fitted to its text.
  Where the note's font is not one tsdraft measures, the copy keeps the place the file stores, with
  the warning `edit-multileader`. `lintEdit` refuses with `edit-multileader` a multileader whose
  content is a block, with attributes or without, one with no note, and one with landings on both
  sides of its note, and a note with a line of more than 5,000 characters, which the leading CAD
  app stops on when it opens the file. The writers refuse an annotative one, a note in columns, a turned note and one
  whose line spacing is not 1. Before, a note's words changed only by erasing the multileader and
  adding another.
- `notePlacement(before, after, read)` gives how far a changed note's place and its content base
  move. `MOST_NOTE` is the most characters a note holds, and `MOST_NOTE_LINE` the most a line of
  it holds.
- A program of `tsdraft mcp`'s `execute` can run a whole turn of the loop in one call. `check()`
  runs the project's own TypeScript as `tsc --noEmit` and gives its diagnostics as data, each with
  its file, line, column and code. `edit({ file, find, replace })` changes text found exactly once in
  a file, and throws otherwise. With `render` and `show`, one program can edit a drawing, check
  it, build it and look closer at each diagnostic.
- An edit copies: `e.copy(handles, transform)` leaves each entity where it is and adds a copy of
  it, transformed as `e.move` would transform it, as the leading CAD app's `COPY` makes one: an
  insert with its attributes, a 2D polyline with its vertices, a dimension with a picture of its
  own, each with its extension dictionary, and an insert of an anonymous `*U` block, such as an
  associative array, with a copy of the block. A copy refers to what the same statement copies by
  that one's copy and joins no group; an associative hatch stays associative only where the
  statement copies what it is tied to, and a dimension or a multileader is copied with no
  association. Each copy
  takes the next handle from the file's `$HANDSEED`, before the edit's additions, and `editedRead`,
  `lintEdit`, both checks and the preview hold it. `lintEdit` refuses with `edit-copy` a copy of an
  entity of a block's definition, a viewport, an image, an underlay, a table, and a text or an
  attribute that shows a field the read lists, and with `edit-twice` a copy of an earlier addition
  the edit replaces. The writer lists every copy it refuses at once, an annotative entity among
  them.
- A read gives each loop of an associative hatch its `boundaries`, the handles of the entities it
  is made from.
- A read gives a `TRACE` as a `solid` marked `trace`, and an OLE frame, such as an embedded
  spreadsheet, as the kind `ole-frame` with its upper-left and lower-right `corners`, where it was
  listed under `unread`. Both readers read a frame by the corners its data holds, as CAD programs
  place it, and leave under `unread` one whose data does not start with its mark and four corners
  within 1e15 or is not exactly as long as it says, which an edit may still erase. The picture draws a frame's
  outline. An edit erases, moves, scales and copies both, and stretches a trace; a copy of an OLE
  frame keeps its object and moves the corners its data holds with groups 10 and 11. `lintEdit`
  refuses a turn of a frame with `edit-transform`, since CAD programs keep one upright, and a
  stretch of one with `edit-stretch`, which CAD programs make a resize. A space's `unread` list no
  longer gives a box.
- `tsdraft mcp` serves how to use its tools with them: the skill `draw`, the loop of a drawing with
  `render` and `execute`, with this package's guide beside it, through MCP's skills extension.
  A harness that loads skills from MCP servers, as Claude Code does, offers it as
  `tsdraft:draw`. The server speaks MCP 2026-07-28, which the extension needs, beside the versions
  it spoke, and an older client can read the same files as resources.
- An edit marks a revision of a firm's sheet. `e.revision({ number, date, description, by })`
  declares it and returns its `cloud`, `delta` and `row`; `e.cloud` and `e.delta` do the same.
  `rev.cloud(around, options)` draws a cloud around entities by handle or around `{ window }`, on
  the sheet's paper through its viewport's view, twisted ones too, around the part each viewport
  shows, a viewport clipped by an outline too, or in model space with `model: true`. It is drawn
  once the edit's function returns, around each entity as the edit leaves it, on the sheet that
  then shows it, and around where a changed, stretched or reshaped entity was too, so a shrink is
  clouded. The cloud is the closed polyline of 110-degree arcs the leading CAD app's `REVCLOUD`
  writes, 3/8 in arcs 1/8 in outside as plotted, on the firm's revision layer: the one given, or
  else the one layer named for revisions by `REV`, `REVISION`, `REVCLOUD` or `DELTA` as a word that
  holds the file's clouds, or that holds its deltas; else the one layer named `CLOUD` that holds
  clouds, when no layer is named for revisions; else the one empty layer named for revisions. A
  layer that looks like landscape, starting `L-` or naming plants, trees or shrubs, is never
  picked, and a layer that is off, frozen or does not plot is refused. `route` replaces the
  rectangle it follows. `rev.delta(at | { cloud })` inserts the firm's delta block
  with the number set, at a point or just outside a cloud's upper right corner, and refuses a
  file with no delta block. `rev.row(where)` writes the revision's row in a grid of closed cells,
  with or without a title band above its heading or a footer below its rows, into its drawn empty
  row or as a row added with `e.row`, or in a title block's attributes, such
  as `REV2`, `DATE2`, `DESC2` and `BY2`, with `e.change`. Where the file does not make the layer,
  the block's tag, the row or a field's cell clear, it refuses with an `EditError` that names the
  option to give. `lintEdit` warns, as `edit-revision-cloud`, of each entity a statement changes
  that no cloud of the revision encloses on a sheet that shows it, judging a copy where its copy
  is. Only the clouds `rev.cloud` draws count, and a cloud in model space covers nothing through a
  viewport that freezes its layer. The `Edit` records
  `revision: { number, statements }`.
- Fixed: after `e.change` set an attribute that was empty, a layout's list of inserts still said
  the tag was unset.

- The README opens with what tsdraft is for and answers whether it writes DXF from TypeScript
  and whether it writes DWG. Its status lists ellipses, splines, points, tables, PDF underlays,
  images, fills, transparency and every kind of dimension with what tsdraft draws, says which
  of them an R12 drawing has, and names what it does not have yet: overlines in paragraph text,
  viewports that are not rectangles, hidden or constant attributes, papers in portrait and
  colors of a color book. The guide no
  longer lists a viewport's own frozen layers, its twist or an attribute of paragraph text with
  what tsdraft cannot draw.
- The guide for agents works through the MCP server: setup connects `tsdraft mcp`, the loop is
  `render` and its brief, with a real brief shown, `execute` has a section of its own, and the
  command's loop follows as the way to work without MCP. The README says how to connect the
  server, and `docs/command.md` names its shell loop the loop without MCP.
- The docs ship in the package: `docs/` holds the guide for agents, now `docs/guide.md`, an index,
  `docs/README.md`, and every reference page, and `node_modules/tsdraft/docs/` has them all, so
  the guide's links work offline. `GUIDE.md` at the root only points there. The MCP server's
  instructions and its skill `draw` serve `docs/guide.md`. The README's reference list is the
  index now, and the notes on development moved to `DEVELOPMENT.md`.

## 0.6.1

This release has breaking changes, though its number is a patch's. A project that depends on
`^0.6.0` gets them on its next install. It adds `tsdraft mcp`, the command as an MCP server for an
agent whose harness speaks MCP, `toPNG` from `tsdraft/png`, and `render --drawing-json`.

- Breaking: a layer or an entity that names one of the library's linetypes, `DASHED`, `HIDDEN`,
  `CENTER`, `PHANTOM`, `DASHDOT` or `DOT`, defines it when the drawing does not have it, as
  passing the definition does: `d.layer("A", { linetype: "HIDDEN" })` draws and writes `HIDDEN`,
  where it threw `undefined-linetype`. Any other linetype name written as a literal is a compile
  error: pass the definition, as `linetype: FENCE`, which defines it on first use. A name known
  only when the code runs is checked then, as before, and its error says to pass the definition.
  `Continuous`, `ByLayer` and `ByBlock` stay as they were. Under a standard nothing changes. In an
  edit of a firm's file a literal may still name the file's own linetypes, and a library name the
  file lacks adds the library's definition. `KnownLinetype` is the type of the rule.
- Breaking: `render` and `dev` take the reader of a DWG only from the project they run in or from
  `--reader`, never from the folder of the drawing: a drawing from elsewhere no longer chooses the
  code that reads it. A DWG whose project names no reader is not read, and says so.
- Breaking: a read refuses with a `ReadError` a file of more than `CENSUS_LIMIT` layers,
  linetypes, text styles, dimension styles, block records, blocks, xrefs, spaces or layouts, where
  it used to hold each however many the file made. Where layouts name one paper space, the first
  in the file shows it, and each other shows nothing and is counted under `unread.malformed`,
  where each copied the space's viewports again. An edit's record is found in a file that writes
  its handles in lower case.
- `tsdraft mcp` serves the command as an MCP server, for an agent whose harness speaks MCP. Its
  `render` tool builds a drawing file as `tsdraft render` does and answers with a brief of the
  build, the counts, the first diagnostics at the calls that made them and the pictures as
  images, in place of the whole JSON, which for a set of sheets can pass a hundred thousand
  characters. It rasterizes only the PNGs it attaches, and attaches a sheet that holds nothing,
  such as the unused layout a DXF file carries, only after model space; such a sheet is marked
  `blank`, in the brief and in `outputs.layouts`. Its `execute` tool runs a JavaScript program over
  builds and read files in a process of its own, and answers with only what the program returns.
  The server's instructions tell an agent to run `tsc --noEmit` before its first render.
- `toPNG(drawing, options)` from `tsdraft/png` draws a PNG on Node without the command: the
  bytes `tsdraft render` writes of the same picture, with the same fonts, from `toSVG`'s options
  and a `width`. It draws in a process of its own that does not keep a script from ending, and
  rejects with a `PngUnavailable` without the renderer, a `RendererCrashed` for a picture the
  renderer stops on and a `PngTooLarge` for one too tall to draw at any width. The main entry,
  `tsdraft`, still runs in a browser and loads no renderer.
- `tsdraft render <file> --drawing-json` also writes `<name>.drawing.json` to the out folder and
  gives its path in `outputs.drawingJson`: the whole drawing as `toJSON` writes it, which `fromJSON`
  reads back as the same drawing. The JSON is canonical, so the same drawing always gives the same
  bytes. It is written only when it reads back as it is: the build reported no error, every value
  is plain data, and every file the drawing names has a relative path inside the project. For a
  DXF, a DWG, an edit file, a failed build or a drawing that fails those, `outputs.drawingJson` is
  `null` and `outputs.drawingJsonError` says why. The MCP server's `render` takes the same option
  as `drawingJson`.
- A file a drawing names, as an image, an underlay's PDF or a shape file, is read only when it is a
  plain file of at most 1 GB: a pipe or a device beside a drawing no longer holds its build
  forever. An image or an underlay without one draws as missing, with its warning.
- A build that answered is drawn, though its process was ended at the time limit after it; it was
  reported as a timeout. A PNG too narrow for its height to fit 16 million pixels at any width is
  refused, with its `pngError`, where it was drawn far past the limit.
- `tsdraft dev` keeps running when a folder of a file the drawing loads cannot be watched, as at
  the system's limit of watches, and `/state.json` still finds a change to it.
- `tsdraft mcp`: a cancelled `render`, or one a program left running when it ended, stops its
  build, and the next render no longer waits for it; a waiting program process that died is no
  longer handed the next `execute`, which then waited for its time limit; a brief lists errors
  before warnings. A waiting build process whose answer came after its builder was closed, as
  when `render` is given other options, no longer starts two more that never end.
- `tsdraft shows` says `xrefsCapped` when an xref given lies more than 16 deep, as it does past 64
  reads.
- `tsdraft write` takes away no file outside its out folder that a record there names, and a copy
  whose record cannot be written is taken away again and reported as not written.
- The read cache tells a reader apart by its WebAssembly and native files too, and a kept read that
  fails its check is removed, so the next build reads the file again.
- A dimension's text is cut at a `\X` only where no backslash escapes it, and a text of `<>`
  alone reads as the measurement. A solid's edge whose parameters are a whole turn apart draws as
  a whole circle or ellipse, where it drew as nothing.
- The picture of a read finds an xref's read by its name in any case and under any name, such as
  `__proto__`, counts a read given for an xref that is not a `DrawingRead`, and a solid's spline
  edge of a degree over 11, as drawing nothing, and gives a viewport an id only from a
  hexadecimal handle. `checkDrawingRead` names an entity's kind such as `constructor` as no
  entity's kind.
- `toDXF` writes `$HANDSEED` above every handle in a drawing whose only named objects are its
  table styles, so a CAD program that adds objects to the file numbers none of them as a handle
  the file already holds.
- `toSVG` draws the block a leader holds in place of its note when the leader is in a drawing
  given for an xref, and finds that block among the referenced drawing's blocks.
- `toSVG` places a text inside a scaled or turned insert where the insert's lines put it, to the
  digits a point is written with. A block in millimetres inserted into a drawing in feet moved a
  text far from the block's origin by as much as twice its height.
- `toSVG` keeps a layer name that holds `$$`, `$&` or `$'` as it is on a polyline with arcs or
  widths, which it wrote changed.
- `toSVG` skips a layer, linetype or style that is not an object with a name, which threw a
  `TypeError`. A dashed arc of radius 0 draws no `NaN`, and a `NaN` in one entity no longer makes
  the whole picture's `viewBox` `NaN`.
- The picture of a read file keeps the gradients and clips an xref uses when its insert also
  holds attributes.
- `svgToPDF` refuses an empty number, a hexadecimal one and a negative `stroke-width`, and a
  gradient without every attribute `toSVG` writes, where it drew them as 0, 16 or a default.
- `lint` and `toSVG` count the work of boxing the blocks of tables in referenced drawings against
  their limits, which each such drawing had multiplied.
- `splinePoint`, `splineBox`, `clamped` and the other spline functions throw a `RangeError` for a
  spline `lint` refuses for its degree or its lists, in place of a crash or a run without end, and
  `fitSpline` takes a tangent of no length as none. `controlSpline()` refuses a degree past
  `SPLINE_DEGREE_MOST` before it makes knots for it.
- `toSVG` draws nothing for an entity of a block that is no object, an insert that names its block
  with no string, and a paragraph attribute of an insert of scale 0, where it threw or wrote NaN.
- A refused insert keeps none of the handles of its attributes, so the same call can be made again,
  and a refused `titleBlock()` leaves no xref. A long run of soft hyphens in a name no longer slows
  `lint` down, and a lone surrogate in a justified paragraph no longer shifts what follows it.
- An edit's additions refuse a file whose `$HANDSEED` is missing, not a handle, or not above a
  handle the file holds, so a new handle is never one the file has. The DXF writer reads every
  record's handle for it, and writes the seed again when the edit also changes the header, as a
  change of an xref's layer sets `$VISRETAIN`.
- An erased dimension or table keeps its picture block where another record names that block too,
  and a move of a dimension whose picture is not its alone is refused. The picture of a dimension
  in a block's definition is that dimension's, as one in a space is.
- An entity of a block's definition is refused an edit when the read leaves entities out and the
  censuses do not show every insert of the block, and in a block of an xref named in another case
  or with `|`.
- A change that sets a color to ByLayer and adds a linetype now leaves the color out, and a
  viewport's changed frozen layers are the ones it freezes after the edit: the first one it froze
  was written back before.
- The picture of an edit's changes draws what it adds, as `data-change="added"`, from
  `editPreview`'s new `added`, which `changesPicture` takes.
- A replacement in paragraph text that would read as a `%%` code, such as `45%%d`, is refused, and
  an aligned or fit text whose two points are one takes no size from a change.
- `markOf` gives a mark only for five strings of format 1 with a handle, and `recordAdditions`
  leaves out an addition with no id or no handle, and gives each handle in capitals and with no
  leading zero. A later edit takes each handle of an earlier one's record once, for the id its
  mark holds.
- The DXF writer refuses to write again a record the additions change that is not UTF-8, as a 2018
  file holds its text, where it would have replaced the bytes.
- `lintEdit` ends a list past its `most` with `edit-limit` for a malformed edit too, `checkEdit`
  refuses an addition that is not an object, and the before and after check compares the header
  of a copy whose edit sets `$VISRETAIN`, but for that value and the seed.
- The edited read keeps a census's counts right when an erased entity is past where its list
  stops, and a census list at its limit when additions join it. A dimension of the additions in
  any kind is held to a file style's font as a linear one is.
- `lint` judges a viewport's twist as written, so one such as 359.9999999, which a file holds as
  a whole turn, is refused. A field nobody knows inside an object, such as a hatch's loop, is
  reported as one at the top is, and the rest of the entity is still checked. A leader that takes
  its block from a style with an error of its own gets no error for a missing note. A text style
  or block of the wrong shape no longer makes every viewport "show none of the drawing". The
  message for an unknown entity kind lists every kind.
- Under a standard, `lint` holds a text that inserts within inserts scale to nothing to the least
  height, and layouts that share one list pay for it, so the checks stop at their limit in place
  of growing with each layout. A title block's text style is held against a role's `styleName`,
  where one is given, rather than its id. A dimension style's `scaleNames` is spelled as its scales
  are, so the case a key is written in no longer changes the standard's hash. A standard's
  `$schema` names the later tsdraft it was written for only when it is a URL of the schema of
  256 characters at most, with a version of digits and a short tag, and is read in a bounded time.
- `inspectText` checks the cells of a table in an xref's model space, and passes over a text whose
  value is no string, where it threw.

- Agent feedback, off unless the user turns it on with `tsdraft feedback mode on`: `tsdraft feedback`
  and a `feedback` tool of `tsdraft mcp` let an agent report where tsdraft got in its way, as a kind
  and a subject from lists, with three short texts in its own words. Only the report's id, kind,
  subject and tsdraft version are sent. The texts never leave the machine: they stay in the copy
  of each report saved there, which `tsdraft feedback list` shows. A report is sent once, as it is
  filed, with no retry, and the copy records whether it was sent, not sent and why, or failed.
  `DO_NOT_TRACK`, `TSDRAFT_TELEMETRY=0` and CI stop all sending.
- An edit changes an xref layer's linetype in its host, as `e.layer("SURVEY|BOUNDARY", { linetype:
  "SURVEY|PHANTOM2" })`, to a linetype the host holds. Both writers mark it as the host's override,
  so a reload of the xref keeps it.
- An edit's additions may use a text style of the file whose font tsdraft does not hold, such as a
  firm's Baskerville Old Face, for a text justified left and a paragraph of one column, which the
  leading CAD app lays out itself. What tsdraft would lay out from the font's widths is refused in
  such a style: a justified text or attribute, a paragraph in columns, a multileader, a dimension
  and a table. A file's style is now matched to the font it names in any spelling, such as
  `ROMANS.SHX`, or `cour.ttf` with no family.
- `e.change(handle, { boxHeight: 0 })` fits a multileader's note box to its text. A file can
  store a box taller than its note, and the leading CAD app sizes the note's mask by that height,
  so the mask can hide what lies below the note. 0 is what the app writes for a new note that does
  not wrap. A multileader with no note, an annotative one, a note in columns and an entity of
  another kind are refused. The picture draws the mask as tall as the note, so the change shows in
  no picture.
- A read multileader's note gives `boxHeight`, the height of its box as the file stores it, when
  above 0.

## 0.6.0

tsdraft edits a firm's own drawings, with no CAD program: an edit file erases, moves, stretches,
changes and adds by handle, in the file's own layers and styles, and `tsdraft write` writes an
edited copy only once the five checks of every job pass. The copy reads back, its structure holds
as the leading CAD app's `AUDIT` would find it, every record the edit does not reach is the
source's byte for byte, `lint` passes on what it adds, and each sheet it changes is drawn as it
plots. A DXF is edited by the library itself, and a file of another format by a package that edits
it. tsdraft also draws a read file, reads a file as its layouts show it, and answers what a sheet
shows. It has breaking changes, each listed below: the names of shape files and their shapes, the
read format, and `FileEditor.read`.

- `tsdraft write` runs its fifth check, the changed sheets. Once every copy of a job has passed
  the other four, it draws each layout of each file the job edits, and of each sheet the edits
  name, as it plots from the project and again with those copies in place of their sources, and
  each layout whose picture differs is written as a PNG and a PDF beside the copies,
  `<name>.layout-<layout>.png` and `.pdf`, listed in the check's `sheets` with its `file`,
  `layout`, `png` and `pdf`. A sheet's references are found in the project, and a file the job
  edits is read from its copy; an xref of a sheet's model space is read by the areas its layouts
  show. A layout the copies cannot draw fails the check and its copy is not written. The out
  folder's record keeps the pictures too, and a picture no written copy lists, or of a layout that
  no longer changes, is taken away. A machine with no PNG renderer writes nothing.
- The preview of a model file's edit draws through each sheet its `sheets` names, with the edited
  read in place of the sheet's xref, as `outputs.layouts` entries named
  `<sheet's file name>/<layout>` that give the sheet's `file`.
- `ReadOptions.blocks` names blocks by handle that a read keeps in a room of their own, a second
  `BLOCK_ITEMS`, while every other block is kept as without it, and the read gives them back as
  `blocksAsked`. `MOST_OWN_BLOCKS` is the most it takes, and `ownBlocks` checks a list. The checks
  of an edit read the copy with the blocks it adds named, `addedBlocks`, so a file read in part
  compares them whole and `notCompared` stays empty. `FileEditor.read` takes the blocks as its third
  argument. `layerKey` is exported.
- The picture of a read file draws a multileader with no leader, such as the notes under a
  schedule, as its note where the file places it. It was left out and counted as not drawn.
- In the preview's JSON, a `change` statement gives the handle it names and the box of its entity,
  so `--view` goes to it.
- A dimension's own `scale` sizes the room its closed filled arrowheads and text need. The check
  took its style's scale, so a dimension drawn at a smaller scale than its style was refused.
- The job's before-and-after check holds a block the copy's read counts past its limit, such as
  a new dimension's picture in a file read in part by `only`, to the edit's count of its entities,
  and lists it in the check's `notCompared`: its geometry is not compared. Such a file wrote the
  addition correctly and failed the check.
- A row added to a schedule. `readSchedule(read, { window })` reads a schedule drawn as text in
  boxes, lines or a polyline for each cell, as a grid of columns, rows and cells, a merged cell
  once, with the texts of each. `e.row(schedule, { after, cells })` adds a row below another: what
  lies below moves down, what crosses the row's bottom edge stretches, and the row's boxes, lines,
  circles and texts are drawn again in the new row in their own layers, styles and pens, each text
  with the value given. Its cases are held to the leading CAD app's own move, stretch and copy of
  the same rows, in both formats.
- An edit adds. `e.model(draw)` and `e.layout(name, draw)` give the drawing builder over the file's
  own layers, styles and blocks, in the file's or the layout's units: a name the file holds is the
  file's, used as the file defines it, and another definition of it is refused with the new rule
  `file-definition`. `editDXF`, and an editor of another format, writes each addition with a handle
  counted from the file's `$HANDSEED` and a mark, extended data under `TSDRAFT` that holds the
  edit's name, the addition's id, its handle and `markHash` of what it held, and keeps a record of
  the edit's additions in the dictionary `TSDRAFT`. A later edit of the same name writes an
  unchanged addition over itself, in place and with its handle, erases one it drops, all of them
  when it adds none, and is refused
  where a person changed or erased one, `edit-mark-changed` and `edit-mark-erased`.
  `markUnchanged`, `replacement` and `withReplacement` say what a later edit sees. `lintEdit`
  refuses what the writers cannot add, an image or an underlay among them for now, and warns, `edit-addition-layer`, of an addition on a layer
  that hides it or does not plot it. The preview draws what an edit adds.
- An entity's own `linetypeScale`, group 48, a dimension's own `scale`, `DIMSCALE`, written as its
  override of its style's, and a dimension style's `lineExtension`, `DIMDLE`, which defaults to
  the arrow size as before.
- Under a standard, a text role and a leader style take `styleName`, the name of the firm's style
  it stands for, which an edit of a file that holds it draws in.
- The read holds more of what an edit needs: each entity's `mark`, the file's `edits`, the
  header's `handseed`, the multileader styles, `leaderStyles`, a layout's `plotScale`, and of a
  dimension style its `extensionOffset`, `extensionBeyond`, `textGap`, `lineExtension`, `zeros`,
  `textLevelInside`, `textLevelOutside` and `lineInside`.
- An edit changes texts and properties in place: `e.change(handle, changes)` gives a text, a
  paragraph or an insert's attributes by tag a whole value or one replacement, keeping every
  format it does not replace, a text a height and paragraph text a width, and any entity its own
  layer, color, true color, linetype, lineweight and linetype scale. A whole value takes a text's
  field out. `e.layer(name, changes)` changes a layer's state, an xref's layer in its host among
  them, and `e.viewport(handle, changes)` re-aims a viewport, turns it on or off and freezes and
  thaws layers in it. Both writers make each in place, `lintEdit` refuses what the read tells is
  wrong, `editedRead` and the preview hold the changes, and `changedEntity`, `changedLayer`,
  `changedViewport`, `changedParagraph`, `placedText`, `paragraphReads`, `layerNamed`,
  `linetypeNamed` and `matchedIndex` are exported.
- A read's `header` gives `clayer`, the current layer, which an edit never freezes.
- Breaking: the names of shape files and their shapes are SHX names. Rename these in your code;
  what they do is unchanged:
  - `ShapeFile` is `ShxFile`, and its `shapes` is `glyphs`.
  - `ShapeFiles` is `ShxFiles`.
  - `ShapeDefinition` is `ShxGlyph`.
  - `ShapeOutline` is `ShxOutline`.
  - `parseShapes` is `parseShx`.
  - `shapeFileKey` is `shxFileKey`.
  - `SHAPE_FILE_LENGTH`, `SHAPE_POINTS` and `SHAPE_STEPS` are `SHX_FILE_LENGTH`, `SHX_POINTS`
    and `SHX_STEPS`.
  - `LinetypeShape` is `LinetypeGlyph`, and its `shape` is `glyph`: a mark is
    `{ after, glyph, file, scale }`. A drawing saved with `toJSON` before this release names
    `shape` in such a mark, and `fromJSON` refuses it until the mark says `glyph`, with the
    message `linetypes[0].marks[0]: "shape" is now "glyph"`. A text mark with a stray `shape`
    is refused as any unknown field.
  - The `shapes` option of `toSVG`, `toPDF`, `lint` and `parseLinetypes` is `shx`.
  - In a read drawing, a linetype mark's `shape` is `glyph`, and a text style's `shapes` is
    `glyphFile`.
  - An error about a mark's shape names the field `glyph`, as in "its mark 0: glyph must be a whole
    number from 1 to 65535", where it said `shape`.
- Breaking for readers of other formats: `READ_FORMAT` is 1, the read format with the names above.
  A reader built for this release gives `format: 1`, a mark's `glyph` and a style's `glyphFile`,
  and `checkDrawingRead` passes only format 1. The `tsdraft` command still takes an answer in
  format 0 from a reader built for an older tsdraft, and renames its `shape` and `shapes` before
  it checks the answer. It skips an answer in any other format, and says which format it gave.
- `Json`, the type of a value JSON can hold, is exported.
- `StandardOptions.files` is typed by default as a record of `StandardFile`, a `Standard`, a
  `Drawing` or a `Json` value, where it took any value; `StandardFile` is exported. What
  `defineStandard` accepts at run time is unchanged.
- `leaderArrowheadInfo` takes a `string`, `gradientWritten` a `HatchGradient` or `undefined`, and
  `maskOf` a `TextMask` or `undefined`, where each took `unknown`. What each does with a value of
  another type at run time is unchanged.
- When code that the builder or the checks of an edited copy run throws a value that is not an
  `Error`, the message names the value, where it said `undefined`.
- Under a standard, `lint` warns `viewport-shows-other-view` of a text, an insert, a dimension or
  a leader drawn for one view that a viewport of another view shows at the same scale, such as two
  elevations at one scale drawn too close in model space. The builder keeps the view an annotation
  was drawn for in its new `view` field, which the writers leave out.
- `readDXF` takes the file's bytes as one `Uint8Array`, such as a `Buffer` from `fs.readFileSync`,
  as `readDWG` does.
- The picture of a read file. `toSVG` draws a `DrawingRead` read with `geometry` as the leading
  CAD app shows the file: model space, or a layout as it plots, with every kind the readers keep.
  A dimension and a table draw from the block of their picture, a multileader from its own
  points, a text from where that app starts it, in the nearest font of `FONTS` where tsdraft lacks
  its own. `readPicture` gives the picture with notes of what it could not draw as the file holds
  it, and in fragments, one for each entity at the top of a space, which `joinPicture` joins.
  `pictureDrawing` gives the `Drawing` it draws.
- `tsdraft render` and `tsdraft dev` draw a DXF, and a DWG through a reader the project installs
  or `--reader` names, as they draw a drawing file.
- `sheetShows`, `spaceShows` and `nearPoint` answer what a sheet of a read file shows, what a space
  draws and what is near a point: through inserts and the xrefs whose reads are given, with each
  layer's state as the sheet holds it, `XREF|LAYER` among them, each viewport's frozen layers,
  its outline or the entity that clips it, and an insert's clip. `xrefAreas` gives the parts of
  an xref's model a host's layout shows.
- Both `ReadViewport.clipBy`, the handle of the entity that clips a viewport, and
  `ReadInsert.clip`, the outline of an insert's spatial filter in its block's coordinates, are
  read from a DXF.
- `tsdraft shows` prints what a sheet of a drawing file shows, or what is near a point, as JSON.
- The command keeps each read of a drawing file, one for each hash of the file's bytes, its
  reader and what is read, in memory and in the project's `node_modules/.cache/tsdraft`.
- `eachDrawn` can give each placement the inserts the walk came through.
- `ReadOptions.only` reads a file as named layouts show it: each layout's paper whole, and of
  model space what its viewports' windows meet, or areas of model space given as two corners. A
  detail file whose model space holds far more than `GEOMETRY_ITEMS` reads whole one sheet at a
  time. What model space leaves out is counted under `outside what was read`, a layout not named
  keeps no `entities`, and `DrawingRead.only` gives back what the read kept. `viewportWindow` gives
  the corners in model space of what a viewport shows, and `partFilter` is how a reader of another
  format reads `only` as `readDXF` does.

- Editing a firm's drawing begins with the copy and its checks. An edit file's default export is
  `editDrawing({ file, sha256, name })`, which names the file by its path and the SHA-256 of the
  bytes it was planned on, and gives an `Edit`, a value that goes through JSON and that `checkEdit`
  checks. `editDXF` makes the edited copy of a DXF of the 2018 format, each record the edit does
  not change copied as the file holds it, and throws only an `EditError`: for other bytes than the
  edit's, another format, or a statement or an addition, none of which this release makes.
  `dxfStructure` is the structure check of a DXF, as the leading CAD app's `AUDIT` would find a
  fault, and `checkEditedCopy` runs the checks of every job on a copy against its source.
  `tsdraft write <edit file>...` writes each edited copy under `out/`, at the source's path from
  the job's root, only once those checks pass, refuses a stale hash, warns of a lock, and never
  writes the source's path. A package edits another format as it reads one, named under
  `"tsdraft": { "editors" }`. [Editing a firm's drawing](docs/editing.md) has the rest.
- An edit erases and moves. `e.erase(...handles)` erases each entity with what it owns, and takes
  every reference to it out of groups, sort tables, reactors and a block's list of its inserts;
  `e.move(handles, { by, about, rotate, scale })` moves, turns and scales each entity of every
  kind the readers read, an insert with its attributes and a dimension, moved only, with its
  picture among them, the way the leading CAD app's own `SCALE`, `ROTATE` and `MOVE` leave it. `editDXF` makes
  both, writing again only the values that change. `lintEdit(edit, read)` gives the refusals the
  read can tell, each with the call of its statement, and `editedRead(read, edit)` the read of the
  file after the edit. The checks of every job hold a copy to it, and `FileEditor` gains `links`.
- An edit stretches and sets a polyline's vertices. `e.stretch(handles, { window, by })` moves
  each point of a named entity inside the window, its edge among it, by `by`, as the leading CAD
  app's `STRETCH` does by a crossing window: a side of a polyline or an arc whose one end moves
  keeps its arc's height, an insert, a text, paragraph text, a circle and a point move whole by the
  point they are placed by, an associative hatch is stretched with its boundary, and an entity
  wholly inside moves as `e.move` moves it, a dimension with its picture. What it would leave as it
  is gets the warning `edit-stretch-unchanged`, and what it cannot stretch, such as a dimension
  with only some of its points inside, the error `edit-stretch`.
  `e.vertices(handle, { points, bulges })` sets a light or a 2D polyline's points, each side
  keeping its bulge and its widths unless `bulges` gives them; a light polyline may take another
  number of points. Its refusals are `edit-vertices`. Both writers make both, and `editedRead`
  reads them; `stretchedEntity` and `stretchPlan` say what a stretch makes of each entity.
- The entity that clips a viewport moves only with its viewport: a move of it alone, a stretch or
  vertices of it is refused with `edit-part`. A handle an earlier statement reaches takes nothing
  with it again, so an edit that names one insert or dimension in many statements lints in time
  of its names, before `edit-twice` refuses it.
- `tsdraft render` and `tsdraft dev` take an edit file: they draw the file as it will plot after
  the edit, and a second picture of what it changes, and `tsdraft write` refuses an edit
  `lintEdit` gives an error for.
- With `geometry`, each space and layout of a read lists in `unread` each entity of a kind the
  reader does not read, by its handle, kind and layer, such as an `OLE2FRAME` with its corners, so
  an edit can name it. A 2D polyline, whose vertices are records of their own, reads with
  `heavy: true`.

## 0.5.4

This release has breaking changes, though its number is a patch's. A project that depends on
`^0.5.0` gets them on its next install. Most are new members of unions that code may switch over
in full. It adds every 2D kind of entity CAD programs draw that tsdraft lacked, and the DWG
reader's formats from 2004 to 2013.

- Breaking: `LintRule` gained `entity-color`, `entity-transparency`, `paragraph`, `image`,
  `underlay`, `hatch`, `hatch-pattern`, `hatch-gradient`, `duplicate-hatch-pattern`, `wipeout`,
  `table`, `table-style`, `duplicate-table-style`, `undefined-table-style` and `linetype-shape`.
  Code that switches over every rule needs them.
- Breaking: `Entity` gained `PointEntity`, `Ellipse`, `Spline`, `Paragraph`, `RadiusDimension`,
  `DiameterDimension`, `JoggedRadiusDimension`, `AngularDimension`, `ArcLengthDimension`,
  `OrdinateDimension`, `Image`, `Underlay`, `Hatch`, `Wipeout` and `Table`. Code that switches
  over every kind needs them.
- Breaking: `ReadEntity` gained `point`, `ellipse`, `spline`, `mtext`, `dimension`,
  `radial-dimension`, `angular-dimension`, `arc-length-dimension`, `ordinate-dimension`,
  `multileader`, `leader`, `solid`, `image`, `underlay`, `hatch`, `wipeout`, `table` and the
  modeler kinds `3dsolid`, `region` and `body`, which a block now keeps where it counted them
  under `other`, and `unread.entities` no longer counts a `MULTILEADER` or a `SOLID`. Code that
  switches over every kind needs them.
- Breaking: a text, an attribute definition and an attribute have `at`, where the text starts to
  draw, beside `stored`, `alignAt`, `align`, `valign`, `startFrom`, its width factor and oblique
  angle, and `backward` and `upsideDown`. For a justified text of tsdraft's own DXF, `at` was its
  alignment point and is now its start. A text of a block seen from below is read as backward,
  where it was counted.
- The built-in standard is version 3, with the leader style `notes`, so a drawing to it writes
  that style.

- 3D solids, regions and bodies are read. `readDXF` and `readDWG` read each as a `3dsolid`,
  `region` or `body` with its `edges` in 3D, from the modeler data a file before 2013 holds in the
  entity, as text or binary; a file of 2013 or later keeps the data apart from the entity, and a
  read of one says `dataUnread` until a later release reads it. `edgesInPlan` turns a read solid
  into the lines, arcs, ellipses and splines it shows from above, which `toSVG` and `toPDF` draw.
  `satEdges`, `sabEdges` and `decipherSat` read the data on its own. Neither writer writes a
  solid, and the lines CAD programs draw along curved faces are not drawn yet.
- `readDWG` reads drawings saved in the 2004, 2007, 2010 and 2013 formats as well as 2018's, into
  the same read model, as CAD programs read them when they open the file: a 2004 file's text in its
  code page, each `\U+XXXX` in it as its character, a table of the 2004 or 2007 format as one of
  the later formats, and what a newer format holds that an older one cannot, such as attributes of
  paragraph text, paragraph text in columns, a strike-through, an image's inverted clip and a
  multileader's attachments, from the data an older save keeps for it. A read names the file's
  `version`, and for 2004 its `codepage`.
- An entity's own transparency, in R2018 drawings. Every entity but a table takes
  `transparency`: a whole percent from 0 to 90, `"ByLayer"`, the default, or `"ByBlock"`, which
  an entity of a block takes from its insert. `toDXF` writes it in group 440 as CAD programs store
  it, and a dimension's picture holds every part transparent ByBlock. `toSVG` and `toPDF` draw
  every entity opaque, as CAD programs plot the page setups tsdraft writes, and with
  `plotTransparency: true` each entity at its transparency, composed first so its overlapping
  parts are no darker, in a group with an `opacity` and a PDF transparency group. `lint` and the
  builder refuse any other value under the rule `entity-transparency`, a transparency on a table,
  a percent on an entity of a block a leader places, and one in an R12 drawing. `readDXF` and
  `readDWG` read it as `alpha`, from 0 to 255, or `"ByBlock"`. A block a leader places holds
  every entity ByBlock, as CAD programs read it, and the writers write it so; the leader draws
  it opaque.
- Points, in R2018 drawings. `d.point(at, { rotation })` marks a location, and
  `createDrawing({ pointStyle })` gives the figure every point plots as: a dot, nothing, a +, a ×
  or a tick, with a circle or a square around it, at a `size` in drawing units or a `{ percent }`
  of half the view it is seen in, as CAD programs plot it. `toDXF` writes each point and the style
  as `$PDMODE` and `$PDSIZE`, and `toSVG` and `toPDF` draw the figure in the thinnest line, solid,
  turned with the point, and under an insert placed as the block's lines are. The extents hold a
  point's location. `readDXF` reads points and the two header variables, and `pointStyleOf` gives
  the style they plot as. `lint` and the builder refuse a figure that is not one of the five, a
  size not above 0, a rotation outside 0 to 360, and a point or a point style in an R12 drawing.

- Linetypes with shapes: a fence with its circles along it, and batt insulation. `parseShapes`
  reads a firm's compiled shape file (`.shx`) into each shape's outlines, and `toSVG`, `toPDF`
  and `lint` take the files' bytes as `shapes`, found by name as CAD programs find them, without
  regard to case and with or without `.shx`. The plot draws each shape where it draws a text,
  turned and scaled alike, in the line's pen, and a shape of a negative scale turned half a turn;
  `lint` warns `linetype-shape` only of a shape it cannot draw from the files given.
  `parseLinetypes(text, { shapes })` numbers a shape given by its name. The `tsdraft` command
  reads each shape file from the drawing file's folder. A pattern that ends with a dash is now
  fitted to its own first dash, which runs on from that last one, and a pattern of dashes alone
  draws its marks along a solid line, as CAD programs plot them.

- PDF underlays, in R2018 drawings: an architect's plan under a sheet. `d.underlay(path, at,
  options)` places a page of a PDF by its path from the drawing's folder, its `page` and its
  `pageSize` in inches, which `pdfPageSize` reads, at one drawing unit to an inch of the page
  times `scale`, turned by `rotation`, with a `clip` of a rectangle or a polygon, `invertClip`,
  `fade`, `contrast`, `monochrome` and `on`. `underlayFrame` on the drawing shows and plots every
  underlay's frame, hides it, or with `"screen"` shows it and does not plot it. Both writers write
  each page once as a definition every underlay of it shares, and `readDXF` and `readDWG` read
  underlays back and list every definition in `underlays`, which every read now holds, so a reader
  the command runs answers with it too. `toSVG` and `toPDF` draw an underlay from a picture of its
  page given as `underlays`, in its fade, contrast and monochrome and in its own colors whatever
  the plot style, and write that the file is missing where no picture is given, as CAD programs
  do. The `tsdraft` command reads each page's picture from `<file>.page<N>.png` beside its PDF and
  gives the `pdftocairo` command that draws one. `lint` and the builder refuse, under the rule
  `underlay`, a path, page, page size, scale, fade, contrast or clip that cannot be written.
- Tables, in R2018 drawings. `d.tableStyle(style)` defines a table style: the text style and
  height of its cells, its margins, and the cell style of its title, header and data rows, each
  with its own text style, height, alignment, text color, fill and border lineweight.
  `d.table(options)` draws a table at its upper left corner: `columns` gives each column's width,
  `title` a cell across them all, `header` and `rows` a cell for each column, each a string or an
  object with `text`, a `block` scaled to fit or by `blockScale`, `columnSpan` and `rowSpan`, and
  its own `align`, `valign`, `textHeight`, `color` and `fill`; a cell another spans is `null`.
  Both writers write one table entity and its style as CAD programs hold them, so a drafter adds
  a row, resizes a column and edits a cell, with the picture CAD programs draw for it: text
  wrapped at its column, a word too long for it broken, each row as tall as its cells need,
  fills, borders and blocks. Each style lists its tables, so a change to the style in a CAD
  program reaches them. `toSVG`, `toPDF` and `inspectText` draw and check it as it plots, and
  `measureTable` gives the size it takes. `readDXF` and `readDWG` read a table's rows, columns and
  cells and each table style into `tableStyles`, which every read now holds, so a reader the
  command runs answers with it too. `lint` and the builder refuse, under the rules
  `table-style`, `duplicate-table-style`, `undefined-table-style` and `table`, a style or a table
  that cannot be written, a row of the wrong length, a span past the table or over another cell, a
  `null` that nothing spans, a block its fit would scale to 0, a table in a block and more than
  100,000 cells. `tableBox` gives the box of what a table draws, its cells' blocks included.

- Linetypes with text, in R2018 drawings: a pipe with its letters along it. A linetype's `marks`
  draw a text, such as `W`, at the end of a length of its pattern, by `after`, in one of the
  drawing's text styles, turned with the line, from the X axis, or `upright` so it reads from the
  left, and moved by `offset` along the line and to its left. `parseLinetypes(text)` reads a firm's
  linetype file. A polyline's `linetypeGeneration` runs the pattern on past its vertices as one
  stretch, so a side shorter than the pattern is not drawn solid without its letters. Both
  writers write them, `readDXF` and `readDWG` read them back, and `toSVG` and `toPDF` draw the
  letters where CAD programs plot them: with each whole pattern, along the side they land on, at
  the size of the paper in a viewport or an insert. A linetype's shapes are written and read as
  their numbers in a shape file.

- Ellipses and splines, in R2018 drawings. `d.ellipse(center, majorAxis, ratio)` draws an
  ellipse, or an arc of one with `startParameter` and `endParameter`. `d.spline(fitPoints)` draws
  the cubic CAD programs fit through the points, with `startTangent`, `endTangent` or `closed`,
  and `d.controlSpline(controlPoints)` a B-spline of its `degree`, from 1 to 11, `knots`, which
  default to clamped uniform ones, and `weights`, or periodic with `closed`. `toDXF` writes each
  as CAD programs save it, a spline through fit points with the knots and control points
  `fitSpline` gives and one by control points clamped, and `toSVG` and `toPDF` draw them, with
  dashes along the whole curve. The extents hold the curve, not its control points. `readDXF`
  reads both. `lint` and the builder refuse a ratio outside 0 to 1, an axis of no length, one
  parameter without the other, fewer than 2 fit points or two side by side that are one, a
  tangent of no direction or on a closed spline, a degree out of range, too few control points,
  knots of the wrong count or that decrease, weights not above 0, and more than 32,767 knots.
  `ellipsePoint`, `ellipseBox`, `splinePoint`, `splineBox`, `fitSpline` and `clamped` give their
  geometry.
- An entity's own color, in R2018 drawings. Every entity but a table, an insert, a dimension and a
  leader included, takes `color`: an index from 1 to 255, `"ByLayer"`, the default, `"ByBlock"`, or a
  true color `[red, green, blue]`. `toDXF` writes an index in group 62, and a true color in
  group 420 with the index the leading CAD app matches it to in group 62. `toSVG` and `toPDF` plot an index
  through the layout's plot style table and a true color as it is under each table, and an
  entity of a block set ByBlock in its insert's color. A paragraph's `\c` code sets a true color,
  with its blue first, and `\C0;` and `\C256;` plot ByBlock and in the layer's color. `lint` and
  the builder refuse any other color under the rule `entity-color`, and a color in an R12
  drawing. `readDXF` and `readDWG` read a color of a color book as `colorBook`, with its true
  color in `trueColor`.
- Solid fills, wipeouts and masks, in R2018 drawings. `d.hatch(boundary)` fills the area inside
  one outline, or inside a list of loops `{ points, bulges? }`, solid in its layer's color: the
  area inside an odd number of loops is filled, so a loop inside another is a hole, whichever
  way each runs, as CAD programs fill one. `d.wipeout(points)` draws a polygon in the paper's
  color, which hides what is drawn before it, with its frame in its pen unless
  `Drawing.wipeoutFrame` is `false`. A paragraph's `mask` hides what is drawn before it behind its
  box grown by `offsetFactor`, and a dimension style's `textMask` masks every dimension's text, its
  box grown by a quarter of the text's height. Both writers write each as CAD programs hold it, and
  `toSVG` and `toPDF` draw it where it plots. `lint` and the builder refuse a hatch with no loop
  or a loop of fewer than 3 points, or 2 joined by an arc; a wipeout of fewer than 3 points, on
  one line or with sides that cross; and a mask of another shape. `LeaderMask` is now
  `TextMask`, which a leader's and a paragraph's mask share.
- Hatch patterns, in R2018 drawings. tsdraft has no patterns of its own: `parsePatterns(text)`
  reads a firm's pattern file, and `d.patterns()` adds its patterns, or definitions given as data,
  to the drawing's `patterns`. A hatch's `pattern` names one, with its `scale`, `angle` and
  `origin`, or draws lines of its own `spacing` apart at its `angle`, `crossed` by as many more.
  `toDXF` writes the lines each hatch draws, and `toSVG` and `toPDF` draw them and their dashes cut
  to its loops, as CAD programs plot them. `readDXF` and `readDWG` read a hatch's `patternType`,
  `patternAngle`, `patternScale`, `crossed` and `patternLines`, so a firm's patterns can be read
  back from its drawings. `lint` and the builder refuse, under the rule `hatch-pattern`, a hatch
  that names a pattern the drawing does not have, a scale or spacing not greater than 0, a
  pattern's definition that cannot be written, and a hatch whose pattern would draw more than
  1,000,000 lines across its loops; two patterns of one name are a `duplicate-hatch-pattern`.
- Gradient hatches, in R2018 drawings. A hatch's `gradient` fills it from one color to another:
  `linear`, `cylinder`, `spherical`, `hemispherical` or `curved`, or the `inverted-` form of the
  last four, turned by `angle` and moved off the middle unless `centered`, with two `colors` or one
  `color` and its `tint`. A color is an `Rgb`, `[red, green, blue]`, each a whole number from 0
  to 255. Both writers write it as CAD programs hold it, black as `[0, 0, 1]`, which a file can
  hold, and `toSVG` and `toPDF` draw it as CAD programs plot it, in its own colors whatever the plot
  style table: a `linearGradient` or `radialGradient`, and a shading. `gradientPicture` gives what
  a gradient draws. `readDXF` and `readDWG` read a hatch's `gradient`. `lint` and the builder
  refuse, under the rule `hatch-gradient`, a gradient with a pattern, a name of another kind, a
  field it does not know, an angle that is not a finite number under 1e100, a color that is not
  three whole numbers from 0 to 255 and a tint outside 0 to 1. `toSVG`'s pictures
  of layouts are now of format 2, which `svgToPDF` reads.
- `readDXF` and `readDWG` read a hatch, its loops of polylines or of lines and arcs as points and
  bulges, its pattern and its island style; a wipeout; an `MTEXT`'s background mask; the order a
  file's sort table draws a space or a block in, `drawOrder`; and whether wipeouts' frames show,
  `header.wipeoutFrame`.

- Attributes of paragraph text. `d.attribute(tag, at, { kind: "paragraph", width, ... })` defines
  one, as CAD programs' multiple-line attributes: its value and each insert's hold the codes of
  paragraph text, checked as a paragraph's value is, wrap at its width and break at each line
  feed, and its box is placed by `align`, `valign`, `lineSpacing` and `lineSpacingStyle` as a
  paragraph's is. `AttributeDefinition` is `TextAttributeDefinition` or
  `ParagraphAttributeDefinition`, told apart by `kind`. Each insert holds the attribute as CAD
  programs' own insert does: at its height in the insert, wrapped at the width times the same
  share, and, where the insert scales its block unevenly, with its characters widened by a code
  of the attribute's width factor before its value, in place of the style's. `placeAttribute`
  gives that paragraph in `paragraph`, `attributeParagraph` the `Paragraph` drawn, and
  `attributeTextStart` where the attribute's text of no value starts, which CAD programs hold
  with it and keep from a DXF. The R2018 DXF writes it, `readDXF` reads it back as `ReadAttributeParagraph`, and `toSVG`, `toPDF`,
  `inspectText`, the extents and `lint` lay it out where CAD programs plot it. `lint` and the
  builder refuse a width, a line spacing or a style of paragraph text on a definition of one
  line, and R12 holds no blocks.
- A leaned line of paragraph text wraps a word as CAD programs do: as if its ink reached twice its
  last character's lean further, whatever its width factor. A line in a style with an oblique
  angle, or after `\Q`, may wrap a word earlier than before.
- `lint` no longer throws on an attribute definition whose value is not a string when an insert
  of its block sets no value for it.

- Leaders' notes, as CAD programs draw them. A note is laid out as paragraph text is, each line
  set by the ink of its letters, so its lines move where they plot by up to a quarter of their
  height from where earlier versions drew them. `attachment` takes every place CAD programs
  attach a landing, `LEADER_ATTACHMENTS`: `"top-of-first"`, `"first-line"`, `"middle"`,
  `"last-line"`, `"bottom-of-last"`, `"underline-last"`, `"underline-first"`, `"bottom-of-first"`
  and `"underline-all"`, which underline the line they meet by running the landing on under it.
  The middle of a line runs from its top as far down as its capitals and the last line's letters
  below the baseline, as CAD programs measure it, so `"first-line"` and `"last-line"` notes sit a
  little higher than before. A leader style's `direction: "vertical"` puts the note above or
  below its point, `side` takes `"above"` and `"below"`, and `verticalAttachment` is `"center"` or
  `"line"`, a line as wide as the note through the point. A leader's `width` wraps its note, each
  item of its text a paragraph; `frame` on a style or a leader draws a frame one gap outside the
  note; and a leader's `mask` hides what is drawn before it behind its note, `true` for the
  drawing's background or `{ color, offsetFactor }`. Both writers write each of these as the
  multileader CAD programs make, and `toSVG` and `toPDF` draw them where they plot. `lint` and
  the builder refuse a width not greater than 0, a mask of another shape, and a value of
  `attachment`, `side`, `direction` or `verticalAttachment` not in its list.
- Leaders with two roots, curved shafts and a block in place of the note. `toFarSide` gives the
  shafts of a second root on the note's far side, whose point tsdraft works out from the note as
  CAD programs do. `shaft: "curved"`, on a style or a leader, draws each shaft as the cubic CAD
  programs draw through its tip, its bends and the end of its landing. `d.leader({ block,
  attributes }, options)` holds a block of the drawing in place of the note, such as a keynote
  bubble; a style may name the `block`, and `blockConnection` and `blockScale` say how it meets
  the landing and how large it is. `Leader.text` is optional, since a leader whose content is a
  block has none, and `leaderPicture` takes a fourth argument that finds a block by its name.
  `lint` and the builder refuse a block the drawing lacks, a leader whose content is a block
  that sets an option only a note has, and far shafts that are no shafts.
- The built-in standard, version 3, has the leader style `notes`, its `defaultLeaderStyle`: the
  role `note`, a closed filled arrow 1/8 inch long, a landing of 1/8 and a gap of 1/16. A
  standard's leader style takes a `direction`, a `verticalAttachment`, a `frame` and a `shaft`.
- `readDXF` and `readDWG` read a multileader whole: each of its roots, its kind of shaft, the
  attachment of each side, its note's width and where it is held, its frame, its mask, and a
  block in place of its note with its attributes; and the old `LEADER`, as the read model's
  `leader`.

- Paragraph text lays out the codes that change the characters after them, as the leading CAD
  app does: `\H` a height in drawing units or, with `x`, times the last; `\W` a width factor and
  `\Q` an oblique angle, each in the place of the style's; `\A` the characters on the baseline,
  centered on the line's tallest run, or at its top; and `\C` a color by its index, which moves
  nothing. A line's spacing grows with its tallest run. `lint`, the builder and a literal value's
  type refuse a number a code does not take, with one grammar for each. Each run of a laid-out
  line gives its `widthFactor`, `obliqueAngle` and `color`, which the preview draws it in, and
  `RunFormat` gains `height`, `widthFactor`, `obliqueAngle` and `color`. `\T`, the spacing of the
  characters, `\c`, a true color, and `\O`, an overline, are still refused.

- Raster images, in R2018 drawings: `d.image(path, at, { pixels, width })` draws a PNG or a JPEG
  with its lower-left corner at `at`, `width` drawing units wide, and `height`, `rotation`,
  `clip`, `invertClip` and `transparent` where given; its height defaults to the file's
  proportions. `path` starts from the drawing file's folder and the writers write it with `\`.
  `pixels` are the file's, which the new `rasterSize` reads from a PNG's or a JPEG's header, and
  two images of one file must give it the same. `clip` is two corners of a rectangle along the
  image's sides, or a polygon of three points or more, in the drawing's coordinates, and may reach
  past the image. Both writers write each file once as an image definition, with its reactor, the
  dictionary of images and the drawing's image variables, and the four classes counted, without
  which CAD programs draw nothing of an image. `imageFrame: false` on a drawing hides every
  image's frame. `lint` and the builder refuse an image in an R12 drawing, an empty or absolute
  path or one with `* ? < > | : "`, pixels that are not two whole numbers from 1 to 2^31-1, a
  width or height not greater than 0, a clip of fewer than 2 points or more than 10,000, a
  rectangle of no size along the image's sides, a polygon of fewer than 3 points that differ,
  and `invertClip` with no clip; a literal path is a compile error. `toSVG` and `toPDF` take the
  files' bytes as `images`, by the image's path as the drawing gives it, and draw each image as
  CAD programs plot it: the file's pixels mapped onto its corners, cut to its clip, opaque unless
  it is `transparent`, then its frame, its outline or its clip's, in its pen. The picture holds
  each file once, a JPEG without its EXIF and a PNG that plots opaque without its transparency
  up to 4,194,304 pixels, and the PDF holds a JPEG and a PNG of no transparency
  to show as their own data and decodes any other PNG. An image whose file is not given is its
  frame with its path inside it, and one whose file has other pixels is refused with a
  `RangeError`. An xref's images take their files from `{ drawing, images }` among `xrefs`,
  never from the sheet's. `tsdraft render` and `tsdraft dev` read each image's file from the drawing file's
  folder, warn of one missing, and report an error for one of other pixels. `readDXF` reads each
  image, with `u` and `v`, the vectors of one of its pixels, and its clip in the world's
  coordinates, and lists the file's image definitions in `images`, with how many images name each,
  one that none names among them. The example sheet has a vicinity map above its key plan.
  [docs/images.md](docs/images.md) describes them.
- `pdfPageSize(bytes, page)` reads a PDF page's size in inches, the first part of PDF underlays,
  which are coming: the page's CropBox cut to its MediaBox, from the page tree where the page has
  none, times its `UserUnit`, and turned where its `Rotate` is 90 or 270. `page` is its number from
  1, as `"2"` or `2`. It reads cross-reference tables and streams, incremental updates, object
  streams and FlateDecode with or without a predictor, scans a file whose cross-reference is broken,
  and gives undefined for anything else, never a throw. [Underlays](docs/underlays.md) has the
  rules.
- Ordinate dimensions: `ordinateDimension(feature, leaderEnd, { axis, origin })` gives the X or the
  Y of a feature from an origin, `[0, 0]` unless given, without its sign, on a leader to
  `leaderEnd` with its text beyond, drawn as the leading CAD app draws it: the leader jogs where
  the end is off the feature's line, except by no more than 1e-10 of the feature's X or Y in the
  drawing, which it draws straight. `toDXF` writes them, and `readDXF` reads them as `ordinate-dimension`.
- Arc length dimensions: `arcLengthDimension(center, radius, startAngle, endAngle, at, options)`
  measures the length of an arc, as `arc` takes it, with its own arc through `at`, drawn as the
  leading CAD app draws it: from a right angle up about the center with extension lines along radii,
  and under one with extension lines parallel to the arc's bisector. A dimension style's
  `arcSymbol` puts the arc symbol `"before"` the text, `"above"` it, or `"none"`. `toDXF` writes
  them, and `readDXF` reads them as `arc-length-dimension`.
- Angular dimensions: `angularDimension(vertex, from, to, at, options)` measures the angle at
  `vertex` between the lines to `from` and `to`, its arc through `at`, which picks the angle as the
  leading CAD app does: the one between the lines that holds `at`, or the rest of the turn. Drawn as
  that app draws them, with the text above the arc or centered in it, words below as a second
  line, and the marks turned outward where a centered text leaves them no room. A dimension style's
  `angleUnits` (`"degrees"`, `"degrees-minutes-seconds"`, `"grads"` or `"radians"`),
  `anglePrecision` and `suppressAngleZeros` write the angle. `toDXF` writes them, and `readDXF`
  reads them as `angular-dimension`, by three points or by two lines, with the angle in degrees.
- Radius, diameter and jogged radius dimensions: `radiusDimension(center, point, options)`,
  `diameterDimension(center, point, options)` and `joggedRadiusDimension(center, point, start,
  jog, options)`, drawn as the leading CAD app draws them, with the R and the diameter sign it
  writes before the measurement. The text stands outside the circle past the arrowhead, or along
  the line where `textFromCenter` places it. A dimension style's `radialText: "horizontal"` levels
  their text, and `jogAngle` sets the jog's angle. `toDXF` writes them, and `readDXF` reads them
  as `radial-dimension`. The font tables hold the diameter sign, with the advance a paragraph
  gives it in a font that lacks it; every other number is as it was. `toPDF` plots the diameter
  sign as Ø in a font that lacks it, as the leading CAD app plots it.
- Columns in paragraph text. `columns: { count, height }` flows a paragraph's lines through that
  many columns, the last taking what the others leave; `{ height }` through as many as the text
  takes; and `{ heights }` through a column of each height, then one for the rest. Each column is
  the paragraph's `width` wide and `gutter` apart, five heights by default, and `\N` in the value
  starts the next column. `layoutParagraph` lays them out where the leading CAD app plots them: a
  line starts the next column when its box reaches below the height, and the attachment places
  each column on its own. Its layout gives each line's `column` and each column's box in
  `columns`, and `measureParagraph` each line's column. `lint` and the builder refuse columns that
  are not one of those, and `lint` warns of a `\N` in a paragraph without columns. Both writers
  write columns as the leading CAD app saves them, and `readDXF` reads them back with each
  column's width. A distributed line wider than its room is no longer squeezed, and stands
  centered. `ParagraphColumns`, `ParagraphColumnsHeld`, `paragraphColumnsHeld` and
  `paragraphGutter` are new.
- What a dimension style sets of how its dimensions look. In architectural units, `fraction`
  stacks the fraction of an inch over a bar, `"stacked"`, or beside a slash, `"diagonal"`, at
  `fractionScale` of the text's height, as `4'-1` and a stacked `7/16`. `textPlacement:
  "centered"` puts the text in a break of the dimension line, and `textFit: "leader"` moves a text
  with no room between the extension lines out on a leader. `dimensionLineweight` and
  `extensionLineweight` set the pens of the dimension line and of the extension lines, and the
  arrowhead `"oblique"` is a thin tick. A dimension's `textBelow` writes words under its line, as
  `WINDOW HEAD HT.` under `6'-8"`. `dimensionPicture` draws each as the leading CAD app does: the
  text's box from the top of its tallest letter or stack to the foot of its lowest, ticks that
  turn outward where the text does not fit, the line in pieces, and the leader. It takes the
  dimension style's text style. `lint` and the builder refuse a value outside each field's list,
  a stacked fraction outside architectural units, and what is not laid out yet: a text centered
  in a line it is wider than, words below a text that moves out, a leader beside arrowheads twice
  the text's height, and closed filled arrowheads round a centered text with a leader.
  `readDXF` reads a dimension's words below into `textBelow`, and a dimension style's
  `textVertical`, `textInside`, `textMove`, `fraction`, `fractionScale`, lineweights and
  arrowheads' block. The built-in standard, version 2, adds the dimension style `arrows`, with
  closed filled arrows and the text centered, and a standard's dimension style takes the new
  fields, with `fraction` and `fractionScale` in its writing.
- A stacked part of a paragraph stands by its own ink, top less bottom, as the leading CAD app sets
  it, from the font tables' new column `stackTops`: a 7 over a 16 stands lower than a capital.
  A slash stack stands its top part on its bottom part's ink, and its gap is not widened with
  the letters. Every other number of the tables is as it was.
- Lists, tab stops and a paragraph's own format in paragraph text. `list(items, options)` writes a
  numbered or lettered list in two levels, each item hanging under its mark as CAD programs write
  one, and `paragraphFormat(properties)` a `\p` code: a paragraph's first-line, left and right
  indents, tab stops, justification left, centered, right, justified or distributed, room before
  and after it, and its own line spacing, by a factor or exactly. A value may hold a tab and
  `\p` codes, in heights after `x` and in drawing units without, as a firm's drawing holds them;
  a code sets the paragraph it stands in and each after it until another changes it.
  `layoutParagraph` lays them out as the leading CAD app does: indents, tab stops from the left
  of the box and every four heights past the last, the next letter's ink on its stop and the words
  after it wrapped as a line that starts there, justified lines grown at each space and
  distributed ones at each gap, each word and space or letter then a run of its own, and the
  spacing, the room and the box of a paragraph's own. `lint` and the builder refuse a `\p` option they do not
  know, a tab stop that aligns by its right, its center or a decimal point, and spacing at least
  a size, `sa`, as the type of a literal value does. Both writers write a tab, as `^I` in DXF,
  and `readDXF` reads it back. `ParagraphPiece` gains a `properties` piece, which
  `ParagraphProperties` describes. The example sheet's general notes are one numbered list.
- `readDXF` leaves out of a block's and a space's `entities` an entity the file marks invisible,
  group 60, and counts it under `other` as `invisible`. A dynamic block's definition and each `*U`
  block that holds one of its states keep the entities of every state, with those of the states
  it does not show marked invisible, so an insert of one now reads as the state it shows. An
  attribute or attribute definition marked so is `invisible`, as one whose own flag hides it is,
  and a space counts such a definition under `other`.
- Paragraph text, in R2018 drawings: `d.paragraph(value, options)` draws one text whose lines wrap
  at `width` and break at each line feed, held as an `MTEXT` that a CAD user edits as one. Its
  box is placed by `at`, the point `align` and `valign` name, its upper left corner by default,
  and it takes a `height`, a `rotation`, a `style`, a `lineSpacing` factor from 0.25 to 4 and a
  `lineSpacingStyle`, and under a standard a `role` and a `view`, as a text does. Its value holds
  the inline codes of an `MTEXT`: underline, strike-through, bold in a TrueType font, stacked
  fractions, slash stacks and tolerances, a superscript and a subscript, `%%d`, `%%p`, `%%c`,
  `\U+XXXX` and the escapes; `underline`, `bold`, `stack`, `superscript`, `subscript` and `plain`
  write them, and `parseParagraph` reads them. `lint` and the builder refuse a value with a brace
  never closed, a code it does not know or does not lay out yet, such as a tab, a list's indents,
  columns, a change of height or an overline, a stacked part of lower-case letters, a stack in
  underlined text, a font that is not one of `FONTS`, italic, bold in an SHX font, a font option
  other than `b0`, `b1`, `i0`, and `c` or `p` with digits, or one given twice, and a paragraph in
  an R12 drawing; a literal value with one of these is a compile error. They also refuse `%%c` in
  an SHX font, which draws a diameter sign of its own that is not laid out yet; a literal value's
  type refuses it in a font a `\f` or `\F` code sets, and leaves a character above U+FFFF to them.
  `layoutParagraph` and `measureParagraph` lay a paragraph out as the leading CAD app does: each
  line set by the ink of its first and last letters, broken where the next word's ink would pass
  the width, spaced by what its letters and stacks reach, with each run, bold face, underline,
  bar and stack part where that app draws it, from the font tables' new columns and the numbers as
  the writers write them. The extents, `toSVG`, `toPDF` and `inspectText` take a paragraph's lines
  and its box from them, and a long value many paragraphs share is laid out once in each of its
  settings. A paragraph's rotation is taken within a turn and to 6 decimals, and
  `paragraphDirection` gives the one direction both writers write and its layout is placed by.
  `FONTS` names
  each TrueType font's bold file, `capHeightOf` gives the height of a face's capital `A`, `toPDF`
  sets a bold run in the file `fonts` gives under the font's name and ` Bold`, and `tsdraft render`
  and `tsdraft dev` find the bold files as they find the regular ones. `readDXF` reads an
  `MTEXT`'s line spacing as `lineSpacing` and `lineSpacingStyle`, and its group 50 in degrees, and
  `layoutMtext` and `measureMtext` lay a read one out. [docs/paragraphs.md](docs/paragraphs.md)
  describes them.
- `toSVG` draws a text in a TrueType font from its first point, held to its characters' advances,
  and `toPDF` sets it at 100 `Tz` there, as the leading CAD app plots it: a text that ended in a
  letter whose ink passes its advance, as an `f` does, was stretched to its ink. `layoutText`
  gives the advances alone as `advances`.
- `measureText` turns a text by its rotation as the writers write it, to 6 decimals, so a tall
  text turned by less than a millionth of a degree is measured as the file draws it.
- `FONT_METRICS` holds, for each character of each font, where its ink starts and ends, how far
  it reaches above and below the baseline, the room each font leaves after a stack, and for each
  TrueType font its bold face's own numbers.
- The example sheet's general notes are paragraphs that wrap at the width of its column of notes.
- Attachments, and the xrefs of a referenced drawing in the preview and the plot.
  `d.xref(name, path, { attach: true })` writes an attachment, which a drawing that references
  this one draws too, where an xref is an overlay by default, and `Xref` holds `attach`. `toSVG`
  and `toPDF` take a drawing in `xrefs` as `{ drawing, xrefs }`, with the drawings its own xrefs
  stand for, and draw its attachments, and none of its overlays, as the leading CAD app draws
  them, 16 drawings down at most, `XREF_DEPTH`; a drawing given alone draws no xref of
  its own, as before. A circular reference is broken where the chain would draw a drawing it
  already draws, and past 4,096 names given inside referenced drawings none is drawn.
  `lint(drawing, { xrefs })` warns of each drawing given there that is not drawn, and why, and
  `drawnXrefs(drawing, xrefs)` gives what a picture draws of them. `inspectText` takes the same
  `xrefs`, and checks the texts of the drawings given for the drawing's own xrefs, not of their
  attachments. `tsdraft render` and
  `tsdraft dev` take the same in the export `xrefs`, lint each drawing given that they draw, at
  any depth, and `drawing.xrefs` gives each xref's `attach` and, for one shown, the `xrefs` of
  the drawing drawn for it. [docs/xrefs.md](docs/xrefs.md) describes them.
- Polyline arcs and widths, in R2018 drawings. A `Polyline` holds `bulges`, one for each side,
  where 0 is straight and 1 a half circle, and `width`, one width for every side, or `widths`,
  the width at each side's start and end. `d.polyline(points, closed, options)` takes all three,
  and `radius`, which rounds each corner with an arc tangent to both sides, as a bar's hook is
  bent; `d.rect` takes `radius` too. `d.cloud(outline, { arc })` draws a revision cloud along an
  outline, one closed polyline of arcs that each turn 110 degrees and bulge out of it, so a cloud
  drawn around a note crosses none of it; an outline with a notch narrower than an arc bulges is
  refused. `d.donut(center, outside, { inside })` draws a filled
  ring, or a dot. `bulgeThrough(from, through, to)` gives the bulge of the arc through a point,
  and `polylineBox` the box a polyline covers. `toDXF` writes them, `readDXF` reads them from a
  lightweight polyline and from a 2D one, and `lint` refuses a list of bulges or widths that does
  not have one for each side, a bulge or a width that is not a number, a negative width, `width`
  and `widths` together, and either in an R12 drawing. `toSVG`, `toPDF` and `tsdraft render` draw
  a side of width 0 with its pen and fill a wide one with no pen, as the leading CAD app plots
  them: two straight sides meet in a miter up to a turn of 151 degrees, a straight side meets an
  arc along the line from the arc's center, two arcs each end square, and each dash of a wide
  side is filled. `checkIntent` leaves a footprint or a property line with an arc unchecked, and
  says so. [docs/polylines.md](docs/polylines.md) describes them.
- The example sheet has a revision cloud around the driveway, with a delta, on the layer
  `C-ANNO-REVS` of its standard, and its north arrow's head is one polyline that widens from its
  tip, which CAD programs fill.
- The README lists a viewport's own frozen layers and its twist with what tsdraft draws, and no
  longer with what it does not have yet.
- The README and the package's description name what tsdraft does now: plotting to PDF,
  reading DXF, leaders and standards. The README says any release before 1.0 can break code,
  and lists what tsdraft does not draw yet.
- Docs, comments, error messages and the package's keywords describe CAD programs without naming
  a vendor. A rule one program holds is said of "the leading CAD app".
- Fonts in a PDF. `toPDF(drawing, { fonts })` takes the TrueType file of each font by its name,
  such as `{ Arial: bytes }`, and embeds it cut to the letters the pages use, so every
  character, `°`, `±`, `½` and `≥` included, plots in the font's own letters. A text in an SHX
  font, or in a font with no file, is set in Helvetica, Times or Courier, which no PDF embeds.
  `pdfFace(font, file)` names the face a font is set in.
- `tsdraft render --pdf` and `tsdraft dev` embed the file the machine has for each TrueType
  font, the one the PNG is set in, and `pdfFonts` names it: `ArialMT`, or `LiberationSans` for a
  font made to Arial's widths, where it named `Helvetica`.
- The outdoor kitchen example, `examples/outdoor-kitchen.ts`, draws its dimensions with
  `linearDimension`, in feet and inches with architectural ticks, and its notes with `d.leader`. Its
  helpers that drew them from lines and text, `dimensionChain`, `dimension`, `leader` and
  `textWidth`, are gone from `examples/lib/drafting.ts`.
- A viewport's own frozen layers, and its twist, in R2018 drawings. `sheet.viewport(…)` takes
  `frozenLayers`, the layers that show nothing in that viewport alone, and `twist`, which turns
  its view in degrees counterclockwise, and `Viewport` holds both. `toDXF` writes them, and
  `toSVG`, `toPDF` and `tsdraft render` draw the viewport without its frozen layers and with its
  view turned. The builder and `lint` refuse a frozen layer the drawing does not have, as
  `undefined-layer`, and a twist of a turn or more either way. `viewportView` gives a
  view's `twist` and `displayCenter`, and the `box` of a turned view is the box around the turned
  rectangle. [docs/layouts.md](docs/layouts.md) describes them.
- `readDXF` reads a viewport's frozen layers from group 331, where the leading CAD app writes them,
  in place of group 341.
- Under a standard, `lint`'s checks of the height a text plots at in a viewport leave out what
  the viewport freezes. They no longer stop for a drawing with a malformed leader style, which
  `lint` reports on its own.
- The example sheet has a key plan: a second viewport at 1" = 40', turned 30 degrees, which
  freezes the plan's annotation and the lines that run to the plan's edges, beside a narrower
  plan. Its title block's scale reads AS NOTED.

What changes for a read of a DXF, whose model is format 0 and not settled:

- `readDXF(input, { geometry: true })` keeps what model space and each layout draws, in
  `entities` beside each space's census, with `other` for what it leaves out, and the attributes
  of each insert. A read without it keeps what it kept. `readDrawingFile` takes the same
  `ReadOptions` as a third argument.
- An entity keeps the color, true color, linetype, lineweight and linetype scale it sets itself,
  an insert and a dimension name their block's record by `blockHandle`, and `opensAt` gives the
  tab and the view a file opens at. `GEOMETRY_ITEMS`, 400,000, bounds what the spaces keep.
- A string holds what the leading CAD app holds after reading the file: a caret and a space is a
  caret, `^J` a line feed, a text's `\U+XXXX` is decoded twice and `\M+NXXXX` once, and an `MTEXT`'s
  once. A name with a caret read as two characters before.
- An entity with a number that is not finite, and a record whose kind, layer, block name or tag
  is longer than a DXF value holds, is counted under `unread.malformed`.

## 0.5.3

This release has breaking changes, though its number is a patch's. A project that depends on
`^0.5.0` gets them on its next install. A drawing without a standard, a leader style or a turned
insert writes the same DXF as before, unless its inserts reach more blocks through nesting than
its extents walk, about half a million and 16 for each entity it holds.

- Breaking: `LintRule` gained `standard`, `discipline-unknown`, `layer-outside-standard`,
  `layer-differs-from-standard`, `linetype-outside-standard`, `linetype-differs-from-standard`,
  `pen-outside-standard`, `role`, `scale-outside-standard`, `text-style-outside-standard`,
  `text-style-differs-from-standard`, `dimension-style-outside-standard`,
  `dimension-style-differs-from-standard`, `sheet-format-outside-standard`,
  `sheet-format-ambiguous`, `sheet-per-file`, `height-below-standard`, `height-off-role`,
  `dimension-off-scale`, `viewport-outside-drawing-area`, `title-block-missing`,
  `title-block-differs-from-standard`, `title-block-field-unset`, `title-block-field-overflow`,
  `standard-check-capped`, `check-capped`, `leader-style`, `duplicate-leader-style`,
  `undefined-leader-style`, `leader`, `leader-style-outside-standard`,
  `leader-style-differs-from-standard` and `leader-off-scale`. Code that switches over every
  rule needs them.
- Breaking: past its limit, 500,000 units of work and 16 more for each entity and attribute
  definition the drawing holds, `lint` ends with the warning `check-capped`, which says where it
  stopped, and `toDXF` and `fromJSON` refuse a drawing with it, as they refuse an error. A
  drawing reaches it only when it draws millions of entities through its blocks or shares far
  more than it holds.
- Breaking: a drawing with a block named `_Open`, `_Dot` or `_None`, in any case of their
  letters, is refused. CAD draws a leader's arrowheads with the blocks of those names.
- Breaking: `Paper` gained `"ARCH E"`, `PlotStyleTable` gained `"Grayscale.ctb"` and
  `"DWF Virtual Pens.ctb"`, and `PaperInfo` gained `medium`. Code that switches over every
  paper or table needs them.
- Breaking: `TextOptions`, `AttributeOptions` and `InsertOptions` are type aliases now, not
  interfaces, so a declaration that merges into one stops compiling. An interface that extends
  one still compiles.
- Breaking: `toSVG` fits a dash pattern to each line, side of a polyline and arc: it holds as
  many whole patterns as fit, and its first and last dash are each half of the pattern's first
  dash and of what is left over. A pattern that starts with a dot has a dot at each end, and
  what is left over lengthens the gaps beside them. A circle holds the whole number of patterns
  nearest its length, stretched alike to go round it from a dash at its angle 0. One shorter
  than its pattern is solid. A dash of an entity in a block is as long whatever the insert's
  scale, where it grew with the insert. Dashes started at the start of each stretch before, so
  the pictures of dashed lines change.
- Breaking: a picture of a layout ends and joins its lines round, as a plotted pen does, and is
  stamped with its format, `data-picture`, the font of each text, `data-font`, and the lines
  drawn as the thinnest the printer draws, `data-thinnest`.
- Breaking: in the example, `sitePlan(scale)` takes a scale of the example's standard, such as
  `"1in-20ft"`, in place of a ratio.

Standards, which are new:

- A standard describes a firm's drawings: its disciplines, pens, linetypes, layers, text roles,
  scales, dimension and leader styles, title blocks and sheet formats, as one JSON document or
  as a TypeScript literal. `defineStandard(document, { files })` checks one and returns it
  resolved and frozen, with every default filled in. A literal mistake is a compile error with
  the message the check gives when the code runs, such as a layer name AutoCAD refuses or a pen
  the standard does not have. At run time a name is compared as AutoCAD compares it, so `c-prop`
  finds `C-PROP`. A problem is a `DrawingError` with the rule `standard` and its path, such as
  `layers["A-WALL"].pen`.
- `extends` takes a parent. A child's entry replaces its parent's whole, and `null` removes one.
  The library reads no file: a string `extends`, or a title block's drawing given as a string,
  is looked up in `files`.
- Each standard has a `hash`, the SHA-256 of what it states for a check: descriptions, comments,
  its id and version, a default written out and a name written in another case leave it as it
  is. `chain` gives each parent's id, version and hash.
- `BUILT_IN_STANDARD`, version 1, holds layers in the National CAD Standard's format, five pens,
  the six linetypes, five text roles, the engineering and architectural scales, a dimension
  style in decimal units and one in feet and inches, `feet-inches`, to the nearest 1/16", and a
  plain ARCH D title block. The package ships it as `tsdraft/standard.json`, and the standard's
  JSON Schema as `tsdraft/standard.schema.json`.
- `createDrawing({ standard })` draws to a standard, and the builder refuses what the standard
  does not give, as a compile error for a literal with the message it throws when the code
  runs. A message about a missing name says how to add it. `d.layer(name, draw)` names a layer
  of the standard, which gives its color, linetype, lineweight and plot flag, and an entity's
  `pen` gives it that pen's lineweight. The linetype scale is the standard's, and the drawing is
  R2018. `createDrawing({ standard, discipline })` names the discipline whose fields a layer
  with `byDiscipline` takes.
- Under a standard, every text and attribute names a `role`, which gives its text style and the
  height it plots at, and in model space the `view` it is read in. `d.view(id, { scale })`
  declares a view at a scale of the standard and returns a `View`, whose `paper(length)` turns a
  length on paper into drawing units. `sheet.viewport(corner, width, height, { view, center })`
  shows a view, and `insert(name, at, { view })` scales a symbol drawn in paper units to plot at
  its size. A dimension or a leader names a style of the standard by its id, and the drawing
  gets the style on first use with the standard's sizes: `DIMS-1in-10ft` for the style `dims` in
  a view at `1in-10ft`, and `DIMS` on a layout.
- `d.layout(name, { sheetFormat }, draw)` puts a layout on a sheet format of the standard, which
  gives its paper and its plot style table, and `d.layout(name, draw)` on the standard's
  `defaultSheetFormat`. The sheet has `drawingArea`, the part of the paper inside the border, and
  `zone(name)`, a zone of the sheet format, each a `Zone` in paper units.
  `sheet.titleBlock(fields)` places the title block: a block tsdraft draws, or the firm's own
  drawing attached as an xref with the block of the sheet's fields over it. A field is filled
  from the `fields` given to `titleBlock()`, then from `createDrawing({ fields })`, then by the
  builder, which gives the sheet's number and its scale. `sheetFiles` says whether a set is one
  drawing or a file per sheet. [docs/title-blocks.md](docs/title-blocks.md) describes both.
- `lint(drawing, { standard, discipline })` holds a drawing to its standard as the builder does,
  so a drawing made by other code or read from JSON is held to it too, under the builder's rule
  names. It also checks what only the whole drawing shows: a layer, linetype, text style or
  dimension style whose values are not the standard's, a layout's plot style table, a viewport
  past its drawing area or into the title block, a title block that is not the standard's, a
  text that plots at another height than its role's or below the standard's least height, and a
  dimension shown at another ratio than its style's. Warnings say when a layout has no title
  block, or a field is unset or runs past its box. `lint` takes the standard as plain data and
  works out its hash again, and a standard that does not check is one `standard` error. Without
  `standard`, `lint` reports what it did before. [docs/rules.md](docs/rules.md) lists each rule.
- `tsdraft render` and `tsdraft dev` check a drawing file's export `standard` with `lint` on each
  build. A rule of the standard that the drawing breaks is a diagnostic, and its errors give exit
  code 2. `drawing.standard` in the JSON gives the standard's `id`, `version` and `hash`, and
  `checked`, and the page of `tsdraft dev` shows its id and version. When the project's copy of
  tsdraft is from before standards, the build warns with `standard-unchecked`. A title block
  attached as an xref is drawn from its `preview` unless the file's `xrefs` export gives a
  drawing for it. `schema` stays 3.
- A drawing without a standard is built, linted and written as before. `d.layer(name, draw)` is
  a new form for every drawing, the same as `d.layer(name, {}, draw)`, and `layout()` takes its
  `draw` last, with options of `undefined` taken as none. `DrawingBuilder`, `DrawingOptions`,
  `EntityOptions`, `TextOptions`, `AttributeOptions`, `InsertOptions` and `Sheet` gain type
  parameters with defaults. [docs/standard.md](docs/standard.md) describes standards, and
  GUIDE.md shows how to extend the built-in one.

Plotting:

- `toPDF(drawing, { layouts, xrefs, deflate })` plots a drawing's layouts to one PDF, a page for
  each, in the drawing's order or the order of `layouts`: a sheet alone, or the set. Each page is
  the picture `toSVG` draws of the sheet: the paper at its size, each viewport at its scale and
  clipped to its rectangle, each pen in the color its plot style table gives it and as wide as
  its lineweight, with round ends, each layer a layer of the PDF, and each text where it plots in
  Helvetica, Times or Courier, as high and as long as it plots. `svgToPDF` plots pictures
  `toSVG` drew of layouts, for a set whose sheets are files of their own. The same drawing gives
  the same bytes. [docs/plotting.md](docs/plotting.md) describes it.
- `tsdraft render --pdf` writes the set and each sheet as PDFs, listed as `outputs.pdf` and
  `outputs.layouts[].pdf`, and `tsdraft dev` serves them at `/drawing.pdf` and links them on its
  page.
- `PLOT_STYLE_TABLES`, now exported, lists two more tables. `Grayscale.ctb` plots each color in a
  gray of its own and 7 in black. `DWF Virtual Pens.ctb` plots each color in its pen's own
  color, which is not always the index's, and every line 0.254 mm wide, whatever its
  lineweight, a viewport's border too. `toSVG` draws a sheet in the colors and widths its table
  plots.
- `PAPERS` has `"ARCH E"`, 48 by 36 on its layout. `DWG To PDF.pc3` holds that paper upright, so
  its page setup stores the paper as the plotter holds it, which `PaperInfo.medium` gives, and
  turns the plot a quarter turn onto it. The PDF shows the page 48 by 36, with the drawing
  upright. A drawing on any other paper is written as before.

Dimensions and leaders:

- Feet and inches. A dimension style with `units: "architectural"` takes a length times its
  `measurementScale` as inches and writes `4'-1 7/16"`. Its `precision` is the least fraction of
  an inch, 1 over 2 to that power, so 4 writes sixteenths. `feetInchZeros` says which zeros it
  writes: `"inches"`, the default, writes `4'-0"` and `6"`; `"feet"` writes `4'` and `0'-6"`;
  `"both"` writes both zeros and `"neither"` writes neither. The dimension holds no text of its
  own, so CAD measures it again in feet and inches when its points move, and a `text` such as
  `"<> CLR."` adds words to what it measures. The fraction is on the line. `suppressZeros` stays
  for decimal units, and a style has only the zeros of its own units.
- A standard's dimension style can take the names a firm's drawings already give it:
  `layoutName` on a layout, and `scaleNames`, by a scale's id, in model space. A dimension placed
  in the firm's drawing is then drawn by the firm's own definition of that style there.
  `defineStandard` refuses a name that CAD would take for another style of the standard, and the
  name `Standard`.
- Leaders, in R2018 drawings. `d.leaderStyle(definition)` defines a style with a text style, a
  text height, an arrowhead (`"closed-filled"`, `"open"`, `"dot"` or `"none"`), an arrow size, a
  landing, a gap, an attachment to the note's first or last line, and a scale.
  `d.leader(text, { style, at, to })` points a note of one line, or of the lines of an array, at
  one or more shafts that meet at `at`, each straight or bending through points of its own. The
  note goes on the side away from the first shaft unless `side` says otherwise, and a leader may
  set its own text style, text height, arrow size, landing, gap and attachment. Each is a
  multileader in the file, which a drafter edits with CAD's multileader commands. A leader goes
  in model space or on a layout, and not in a block. [docs/leaders.md](docs/leaders.md)
  describes them.
- `toSVG`, a drawing's extents and `inspectText` draw, measure and inspect each leader as CAD
  draws it. `leaderPicture(leader, style, textStyle)` gives what that is, and `leaderSizes`,
  `leaderSide`, `leaderAttachment`, `leaderOwnFlags` and `findLeaderStyle` the parts of it.
  `leaderArrowheadInfo` and `DEFAULT_LEADER_ARROWHEAD` say what each arrowhead is, and
  `leaderCount(drawing)` how many leaders a drawing has. `lineSpacing(height)` is the distance
  between the lines of a note.
- Handles: `leaderStyleHandle(name)`, `leaderStyleDictionaryHandle()` and
  `leaderArrowheadHandles(arrowhead)`, from names, as a dimension style's are.
- A standard lists leader styles in `leaderStyles`, each with a role and its sizes on paper, and
  names one in `defaultLeaderStyle`. Under a standard a leader names the style by its id, and in
  model space the view it is read in. The builder defines `NOTES-1in-10ft` for the style `notes`
  in a view at `1in-10ft`, and `NOTES` on a layout. `lint` holds each line of a leader's note to
  its role's height and to the least height, as it does a text.

Reading:

- `readDXF(input)` reads a DXF, given as a string or as its bytes in an
  `AsyncIterable<Uint8Array>`, as the bytes arrive and without holding the whole file. It gives
  a `DrawingRead`: the file's SHA-256, version and header, its layers, linetypes, text styles and
  dimension styles, its blocks with their attribute definitions and their lines, polylines,
  circles, arcs, texts and inserts, its xrefs, each layout with its paper, plot style table,
  viewports and inserts, the fields of its `MTEXT`, a census of what each space draws, and counts
  of what it did not understand. It keeps no text of model space or a layout. Text is decoded as
  UTF-8 from the 2007 format on and by `$DWGCODEPAGE` before it. A binary DXF is refused with a
  `ReadError`. [docs/reading.md](docs/reading.md) describes the model, and what it gains next.
- A package can add a reader of another format by naming it in its `package.json` under
  `"tsdraft": { "readers": { ".dwg": "./dist/read.js" } }`, with a module that exports
  `readDrawingFile(chunks, name)`. `checkDrawingRead(value)` lists what is wrong with a reader's
  answer. The `tsdraft` command finds the readers of the project whose tsdraft is running, and
  reads each file in a process of its own, within the limits
  [docs/command.md](docs/command.md#reading-drawing-files) gives. No command reads a file yet.

Bounded on any data:

- `lint`, `inspectText`, `toSVG` and `toDXF` take time in proportion to what a drawing holds, not
  to what it draws, whatever data they are given. Blocks may nest to any depth: a chain of 20,000
  blocks no longer overflows the stack, and no longer gives a viewport a false warning that it
  shows none of the drawing. Every list is read up to its first empty slot, where `lint` reports
  it, so a list such as `new Array(2 ** 32 - 1)` no longer hangs any of them.
- The extents take in the box of what each block's own entities draw, in the block's
  coordinates, where the inserts on the way put the box's corners. An insert that is not turned
  counts for what it draws, as before. A turned one may count for a little more, so `$EXTMAX` and
  `$EXTMIN` in the DXF and the frame `toSVG` gives model space can be larger, and they never
  leave out what is drawn. A block placed many times costs one read of it: a block of 800,000
  entities placed twice is boxed as fast as one placed once. Past the blocks the extents walk,
  an insert counts for the box of all its block draws, widened by what rounding can move a
  number on the way, which can move the last decimal the DXF writes. `lint` works the extents
  out as `toDXF` does, so `toDXF` refuses nothing `lint` passed.
- A list, an object or a long string that a drawing made in code shares among many places is
  read once by the extents, `toSVG` and `inspectText`. `lint` pays again for each place it reads
  it, as `toDXF` writes it again for each, and so it does for a string of 256 characters or more
  that many entities, definitions or values share, since `lint` quotes and `toDXF` writes it
  again for each. It also pays for the attributes each insert places past its first 64, an
  attribute definition's value by its length for each insert that repeats it, what each
  dimension reads from its style, and each block of a cycle. Its `check-capped` message names
  the lists that many places share. An object of the wrong shape that many places share, such as
  one with a long field name nobody knows or a long `kind`, is reported where it is first met,
  and not read again. Once `lint` or `inspectText` stops, it reads no entity past there. With a
  standard, the checks of layers, pens and text styles pay for a shared list and each error they
  give from it, and end with `standard-check-capped`.
- `inspectText` walks only what it checks: a text with something to draw, a dimension, a closed
  polyline, an attribute, and the inserts that lead to one. It pays for a text by its length
  before it reads it, and for each character of the texts, tags and layout names a warning
  quotes, so a drawing whose warnings would quote more text than it checks ends with
  `text-check-capped`, which now says where it stopped.
- `toSVG` throws a `RangeError` that names the insert or the viewport it stopped at when a
  picture would be longer than 500,000,000 characters, near the most a JavaScript string holds,
  or when its inserts would reach more than 2,000,000 blocks and entities that draw nothing, such
  as those on a layer that is off. Draw a part of such a drawing with `view`. A layout that holds
  more than about 120,000 entities no longer overflows the stack.
- A text is measured by its own value, height, point and justification, and by its style's font,
  width factor and oblique angle alone. A text style that holds other fields, which `lint`
  reports as an error, no longer changes how its texts measure.
- An item of a block's `attributes` that is not an object, such as `undefined` or a value beside
  an empty slot, draws nothing in the extents, `toSVG` and `inspectText`, where they threw a
  `TypeError`. `lint` reports it, as before.
- `lint` finds the field that a long unknown field name may be meant for without comparing it
  letter by letter with each field, which took seconds for a name of millions of characters.
- The library reads a `Proxy` as the data its traps give, calling them in proportion to what it
  reads. A trap that throws or never returns does so inside the call.
  [docs/rules.md](docs/rules.md), [docs/blocks.md](docs/blocks.md) and
  [docs/text.md](docs/text.md) state the limits.

The examples:

- `examples/plan-set` is a permit set for a made-up two-story house on a Florida canal lot: 15
  sheets on ARCH D, from the cover with the sheet index and code data through the site plan,
  floor and roof plans, elevations, sections, schedules, foundation and framing plans,
  structural details, and mechanical, electrical and plumbing sheets. It is one drawing with a
  layout for each sheet, and every sheet reads one house model, `model/house.ts`. The firm's
  border is a drawing of its own, placed on each layout as an xref, with the sheet's fields as
  the attributes of a block over it. Its leader notes are leaders, and its dimensions measure
  themselves in feet and inches. `node examples/plan-set/set.ts` writes the set's DXF, the
  border's DXF and an SVG of each sheet to `examples/out/plan-set/`. The project, owner, address
  and firm are fictional, and the set is an illustration, not a design to build from.
- The example sheet draws its layers, pens, text, symbols and dimensions from a standard of its
  own, which extends the built-in one with `V-TREE`, on the built-in sheet format `arch-d` with
  the standard's title block. It dimensions its building's west wall in feet and inches, and has
  two leaders, one with two shafts.

## 0.5.2

Every R2018 DXF changes by one value, group 340 of the dimension style `Standard`; nothing
else a drawing writes changes. The rest is new.

- `checkIntent(drawing, intent)` checks a drawing against what it is meant to hold to, given
  as data beside it, and returns warnings. Its one check is setbacks: `intent.setbacks` names
  a property line and its footprints by their ids, as closed polylines of model space, with
  one setback for every side or one for each side in the order of the property line's points.
  `footprint-in-setback` warns of a footprint nearer a side than its setback, with the `side`,
  the `required` setback and the distance `provided`, measured in drawing units from the side
  itself to the footprint's outline, from the points as the drawing holds them and with a
  tolerance for the arithmetic alone. `footprint-off-property` warns of a footprint not wholly
  inside its property line, and `intent-unchecked` says what part of the intent could not be
  checked and why, such as an id that names nothing, a field it does not know or an outline
  that crosses or touches itself, worked out exactly for the doubles held, so a lot with a
  hole is not checked. A point that repeats the one before it is the same corner. Each warning
  about a setback gives `item`, its path in the intent, such as `setbacks[0]`. The work and
  the number of warnings are bounded. It never changes what `lint` reports or what `toDXF`
  writes. [docs/intent.md](docs/intent.md) describes it.
- `tsdraft render` and `tsdraft dev` check a drawing file's export `intent` on each build and
  put the warnings in `diagnostics` after those of `inspectText`, with `item`, `side`,
  `required` and `provided` where they apply. They never change the exit code, and
  `timings.intent` gives the time the check took. `schema` stays 3. The example sheet exports
  the setbacks of its residence, and its lot and residence have the ids `lot` and
  `residence`.
- The dimension style `Standard`, which every R2018 DXF holds, names the text style
  `Standard`. It named none, and AutoCAD draws no text for a dimension in a style with no
  text style: once `Standard` was made current, a dimension a drafter drew in it with
  `DIMLINEAR` had no text. That one value, group 340 of the style, is new in every R2018 DXF.

## 0.5.1

This release has breaking changes, though its number is a patch's. A project that depends on
`^0.5.0` gets them on its next install:

- Breaking: `LintRule` gained `layout`, `duplicate-layout`, `viewport`, `dimension-style`,
  `duplicate-dimension-style`, `undefined-dimension-style` and `dimension`. Code that switches
  over every rule needs them.
- Breaking: a drawing with a block named `_ArchTick`, in any case of its letters, is refused.
- Breaking: the `tsdraft` command's JSON has `schema` 3, and an entry of `pngFonts` has no
  `sameWidths`.
- Breaking: `toSVG` writes each `<text>` differently: with a `textLength`, with no
  `text-anchor`, and with an SHX text sized as a TrueType text is. Times New Roman, Georgia,
  Trebuchet MS and Calibri are drawn smaller, and `FONTS[font].capHeight` moves for them. A
  drawing's extents move for every drawing with a text, and with them the `viewBox`,
  `$EXTMIN`, `$EXTMAX` and the view a DXF opens on.
- Breaking: `sitePlan(ratio)` in the example returns where the parts of the sheet lie on the
  paper, and the view title's attributes are tagged `VIEW_TITLE` and `VIEW_SCALE`.

The rest:

- Linear and aligned dimensions, in R2018 drawings. `d.linearDimension(from, to, line,
  { style })` measures between two points along X, along Y with `along: "y"`, or along an
  angle, with its dimension line through `line`. `d.alignedDimension(from, to, offset,
  { style })` measures along the two points. Each is a dimension in the file, which AutoCAD
  measures again when its points move, and takes a `text` in which `<>` stands for the
  measurement, and an `id`. A dimension goes in model space or on a layout. The angle of a
  linear dimension is from -360 to 360, and is kept as the one from 0 up to 360 that gives the
  same direction. [docs/dimensions.md](docs/dimensions.md) describes all of it.
- The file holds each dimension's picture in a block of its own, as AutoCAD draws it: its
  extension lines, its dimension line, its arrowheads and its text. AutoCAD shows that
  picture, and so does a drawing that attaches the file as an xref or inserts it as a block,
  where AutoCAD draws nothing for a dimension that has none. AutoCAD draws a new picture when
  the dimension changes. `dimensionPictureHandles({ id, layout, index })` gives the handles of
  the block and of what it holds, which come from the dimension's id, or from its place for one
  without an id.
- `d.dimensionStyle({ name, textStyle, textHeight, arrowhead, arrowSize, extensionOffset,
  extensionBeyond, textGap, scale, precision, prefix, suffix, suppressZeros,
  measurementScale })` defines the style a dimension names. Its sizes are the sizes that
  plot, and `scale` multiplies them for the view, as `fromPaper(1, "in", view)` gives it.
  `ARROWHEADS` lists the two arrowheads, `"closed-filled"` and `"architectural-tick"`. The
  text is above the dimension line, between the extension lines, and the measurement is a
  decimal number.
- `toSVG` draws each dimension as AutoCAD does, in model space, through a viewport and on a
  sheet, with the string AutoCAD writes, and a drawing's extents take dimensions in.
  `dimensionPicture(dimension, style)` gives the lines, the arrowheads, the string and its
  place, `findDimensionStyle(drawing, name)` the style, and `dimensionAngle(dimension)` the
  angle a linear dimension measures along, from 0 up to 360. A measurement is rounded half up,
  and a value a little under the half is taken as on it: within a ten-billionth of itself
  under 1, and from 1 up within a ten-billionth and one and a half units in the 16th
  significant digit, so 1234567.15 is written `1234567.2`, as AutoCAD writes it. The command's JSON lists each
  dimension under `drawing.dimensions` and under a layout's `dimensions`, with its `id`, the
  `measurement` and the `text`. `inspectText` takes a dimension's text for a text where its
  picture puts it, so it warns of a text over it.
- New rules, each a compile error for a literal where it can be, an error at the builder's
  call, and a `lint` error under `dimension-style`, `duplicate-dimension-style`,
  `undefined-dimension-style` or `dimension`. A style's name follows a layer's rules, and no
  two styles have names AutoCAD takes for one. `Standard` is neither defined nor named. A
  style's text style is defined, its text height is greater than 0, its arrow size, extension
  lengths and gap are 0 or more, its scales are greater than 0 and its precision is a whole
  number from 0 to 8: AutoCAD's `AUDIT` reports most of the others, and draws a box around
  the text for a negative gap. A prefix, a suffix and a dimension's text have none of `\`,
  `{` and `}`, which AutoCAD reads as formatting. A dimension names a style the drawing
  defines, since AutoCAD discards a drawing with one that does not. It measures something,
  writes a number under 100,000,000 with no more than 15 digits once rounded, since
  AutoCAD works the 16th out from its own arithmetic, and with closed filled arrowheads has
  room for the widest its text can be in any font, and for the lean of a slanted style, since
  AutoCAD turns the arrowheads outward by the width of the text in its font. Every size of a
  style times its scale, and every number a dimension draws, is under 1e100, and a text
  height or an arrow size other than 0 times the scale is not written as 0. A linear
  dimension measures along an angle from -360 to 360. It is not in a block, where AutoCAD
  draws nothing for it. An R12 drawing with a dimension is refused.
- A block cannot be named `_ArchTick`, in any case of its letters. AutoCAD draws a
  dimension's architectural tick with the block of that name. A drawing that has such a
  block is now refused.
- `Drawing` gains `dimensionStyles`, and its entities the kinds `"linear-dimension"` and
  `"aligned-dimension"`. `toJSON` and `fromJSON` carry them. A drawing with no dimension has
  the DXF, the JSON and the SVG it had.
- `dimensionStyleHandle(name)` gives the handle of a dimension style, which comes from its
  name, and `arrowheadHandles(arrowhead)` those of an arrowhead's block.
- The example sheet, `examples/site-plan.ts`, draws its dimensions as dimensions, in a style
  with the scale of its view.
- `measureText` gives the length a text plots at and the box its capitals fill, from its
  value, height, font, width factor, oblique angle, point, rotation and justification:
  `measureText({ value: "GENERAL NOTES", height: 0.125 }).length`. It reads `FONT_METRICS`,
  also exported, which holds the widths of each font's characters from U+0020 to U+007E and
  U+00A0 to U+00FF. Any other character is taken to be as wide as `?`, `%%d`, `%%p` and
  `%%c` count as the one character each draws, and the result then has `approximate: true`.
  Lay out columns and break lines with it: a capital of `txt.shx` moves a text on by its whole
  height, not by the 0.6 of it a screen's monospaced font takes.
  [docs/text.md](docs/text.md#how-long-a-text-is) has the rest.
- `toSVG` draws every text as long as it plots. A `<text>` starts where `measureText` starts
  it and has a `textLength` with `lengthAdjust="spacingAndGlyphs"`, so a renderer draws it to
  that length in whatever typeface it has, and `xml:space="preserve"`, so its spaces are
  kept. It has no `text-anchor` any more: a centered or right-justified text is moved back
  along its line in its `transform`. An SHX text was drawn at a font size equal to its height,
  which made its capitals about 0.7 of that: it is now sized as a TrueType text is, so that
  its capitals are the text's height in a font whose capitals are 0.7 of its size. Each
  `<text>` has that height in `data-height`. `%%d`, `%%p` and `%%c` are drawn as the degree,
  plus-or-minus and diameter signs AutoCAD draws for them.
- A drawing's extents take a text's box from `measureText`, in place of 0.6 of its height for
  each character, and count what its font draws below the baseline. The `viewBox` of `toSVG`,
  `$EXTMIN` and `$EXTMAX` and the view a DXF opens on move for every drawing with a text.
  Nothing else in a DXF changes.
- `inspectText(drawing)` warns about text that plots badly, which no rule of the file forbids:
  `text-overlaps-text` for two texts that lie over each other, `text-leaves-boundary` for a
  text that starts inside a closed polyline and runs past it, such as a note past the sheet's
  border or a value out of its cell, and `text-off-paper` for a text that runs off a layout's
  paper. Each warning has the box of the text as it plots and names the other text or the
  polyline. A text inside a block is named by its insert, and by its tag when it is an
  attribute. `lint` and `toDXF` are as they were.
  [docs/text.md](docs/text.md#text-as-it-plots) has the rest.
- `toSVG(drawing, { view: [x0, y0, x1, y1] })` draws one rectangle of model space, or of a
  layout with `layout`, in place of the whole. A layout's viewports are cut to it.
- `tsdraft render <file> --view x0,y0,x1,y1 [--layout <name>]` writes that one rectangle as
  `<name>.view.svg` and `<name>.view.png`, listed in `outputs.view`, and no other picture. Use
  it to read small text: a whole ARCH D sheet at 1600 px draws a 3/32 inch note 4 px high.
- The `tsdraft` command's JSON has `schema` 3. `diagnostics` holds the warnings of
  `inspectText` after what `lint` reported, each with its `bounds` and with `other`, and they
  do not change the exit code. `outputs` has `view`, which is `null` without `--view`. An entry
  of `pngFonts` has `font` and `face` and no `sameWidths`: a text is now as long in a PNG as it
  plots in every typeface, and its capitals are as tall, because the renderer sizes each text
  by the cap height of the typeface it draws it in, read from the font's file. `timings` has
  `inspect`.
- The example sheet lays out its columns and line breaks with `measureText`, and `textWidth`
  in `examples/lib/drafting.ts` takes a font in place of a width per character.
- A drawing's extents take in the lean of a slanted text. AutoCAD draws the top of a text
  whose style has an oblique angle further along the text by its height times the tangent
  of the angle, and what it draws below the baseline further back. The extents left that
  out, so the `viewBox` of `toSVG`, `$EXTMIN` and `$EXTMAX` and the view a DXF opens on cut
  the lean off, and `lint` warned that a viewport shows none of the drawing when a slanted
  text leaned into it. Those numbers move for a drawing with a slanted text, and for no
  other.
- `toSVG` slants a text after it widens it, as AutoCAD does. It widened the lean by the
  style's width factor, so a text with both an oblique angle and a width factor other than
  1 leaned too far or not far enough. Its `transform` now has `skewX` before `scale`.
- `toSVG` draws Times New Roman, Georgia, Trebuchet MS and Calibri at the size AutoCAD does.
  AutoCAD makes a font's capital `A` as tall as the text's height, and tsdraft sized these
  four by a lower capital, so their text was 2.3%, 1.4%, 1.4% and 0.4% too large. The
  `font-size` of a text in one of them moves, and so does `FONTS[font].capHeight`. The other
  six TrueType fonts were within 0.05%, and stay as they were.
- Layouts, in R2018 drawings. `d.layout(name, { paper, plotStyle }, draw)` adds a sheet of
  paper that AutoCAD shows as a tab and plots as one page, and what `draw` draws goes on it,
  in paper units: lines, circles, arcs, polylines, texts and inserts of blocks and of xrefs.
  `draw` is given the sheet, and `sheet.viewport(corner, width, height, { center, ratio, id })`
  shows model space on it in a locked rectangle, at the ratio `fromPaper` takes. A drawing
  has any number of layouts and opens on the first. Each has a page setup: `DWG To PDF.pc3`,
  its paper, the layout at 1:1, lineweights plotted, and `monochrome.ctb` or `acad.ctb`.
  [docs/layouts.md](docs/layouts.md) describes all of it.
- `PAPERS` lists the papers a layout may have, with the name AutoCAD stores for each, its
  size and the part of it that prints: `ARCH A` to `ARCH D` and `ANSI A` to `ANSI D`, full
  bleed and landscape.
- New rules, each a compile error for a literal, an error at the builder's call, and a `lint`
  error under `layout`, `duplicate-layout` or `viewport`: a layout's name is not empty, not
  `Model`, at most 255 characters, with none of `< > / \ " : ; ? * | , =` and the backtick
  and no space at either end, as AutoCAD's `LAYOUT` command holds one; no two layouts have
  names AutoCAD takes for one, since its `AUDIT` then reports a layout as missing; a paper is
  one of `PAPERS` and a plot style table one of the two; a viewport has a size and a ratio
  greater than 0; a layout is not defined inside a block or a layout, nor a block inside a
  layout. `lint` warns of a viewport that reaches past the paper and of one that shows none
  of the drawing. An R12 drawing with a layout is refused.
- `toSVG(drawing, { layout: name })` draws a sheet as it plots: the paper, each viewport's
  view of model space at its scale and clipped to its rectangle, and what is on the sheet,
  with every line as wide as its lineweight and the colors its plot style table plots.
  Without `layout`, `toSVG` draws model space as before.
- `viewportView` gives the box of model space a viewport shows and its scale, and
  `layoutHandles` the handles of a layout's own objects, which come from its name. A viewport or an entity of a sheet with an id has the handle `idHandle`
  gives.
- `Drawing` gains `layouts`, each a `name`, a `paper`, `viewports` and `entities`. `toJSON`
  and `fromJSON` carry them. A drawing with no layout has the DXF, the JSON and the SVG it
  had before. `Diagnostic` gains `layout` and `viewport`.
- `lint` reports a layout, a viewport or an entity of a sheet that does not have its shape, as
  it reports any other value: under `layout`, `viewport` or `format`, with the path to the
  value, a hint for a field nobody knows, and `item`, such as `layouts[0].viewports[1]`. The
  command leaves such an item out of the pictures and lists it in `drawing.omitted`: a layout
  whole, or one viewport or one entity of it.
- `tsdraft render` and `tsdraft dev` draw each layout as well as model space. The JSON gains
  `drawing.layouts`, with each layout's paper and size and each viewport's rectangle, ratio,
  center and the box of model space it shows, `drawing.counts.layouts`, and
  `outputs.layouts`, a picture of each sheet. `render` writes `<name>.layout-<layout>.svg`
  and `.png`. The page of `dev` has a tab for each layout and opens on the first. `schema`
  stays 2: no field changed its meaning.
- The command draws PNGs in a process of its own, so a fault in the renderer no longer ends
  the command. The picture the renderer stopped on has `"png": null` and a `pngError` that
  says so, `outputs.pngError` for model space and the `pngError` of its entry in
  `outputs.layouts` for a sheet. Every other picture, the diagnostics and the exit code are
  as they would have been. The same holds when the renderer's process cannot start.
- Fixed: the extents of a text turned by an angle that is not a multiple of 90 degrees left
  out its far corner, the one above the end of its line. A drawing whose outermost entity is
  such a text, or an insert that turns one, now has an `$EXTMIN` and `$EXTMAX` that reach
  that corner, opens zoomed to a slightly larger view, and has a slightly larger `viewBox`
  in `toSVG`. Nothing else in its files changes.
- The example sheet is laid out in two spaces. Model space holds the site at its true size,
  with the bearings, dimensions and labels that are read in the plan. The layout `C-101`, on
  `ARCH D`, holds the sheet in inches: the border, a title block, the column of notes, the
  legend, the view's title, the north arrow and the graphic scale, and one viewport that
  shows the plan at 1" = 10'. Its linetype scale is a length of paper, 1/2, because AutoCAD
  sizes dashes on the paper in a viewport. `sitePlan(ratio)` now returns where the parts of
  the sheet lie on the paper and what its viewport shows, in place of the three rectangles
  in drawing units.
- The example's title block is a block, `TITLE BLOCK`, with an attribute for each field: the
  project, the sheet's title and number, the date, the scale, and who drew and checked it,
  beside a table for revisions and an area for a seal. The insert on the layout gives each
  field its value, and AutoCAD's `-ATTEDIT` changes one. The view title's attributes are now
  tagged `VIEW_TITLE` and `VIEW_SCALE`, so no tag names two fields of the sheet. [docs/title-blocks.md](docs/title-blocks.md)
  shows how to draw one, and how to put a firm's own border under a sheet as an xref on its
  layout, with the sheet's fields over it and what the border's file may hold.
- `tsdraft render` and `tsdraft dev`: each layout of `drawing.layouts` gains `inserts`, the
  inserts on its sheet with the value of each attribute, so the fields of a title block are
  in the JSON. The `inserts` count of a block and of an xref now counts inserts on layouts.
- A PNG from the command sets a TrueType font in its own letters where the machine has the
  font, or one made to its widths: Liberation Sans for Arial, Liberation Serif for Times New
  Roman, Liberation Mono for Courier New. Before, every text was in the renderer's own
  monospaced typeface, wider than it plots. `outputs.pngFonts`, and the `pngFonts` of each
  entry of `outputs.layouts`, say which typeface the PNG sets each font of the picture in,
  and whether a text in it is as wide as it plots. An SHX font never is. `schema` stays 2.
- `tsdraft dev` redraws sooner after a save, in about half the time for the example sheet
  and less for a small drawing, when the drawing imports the tsdraft the command is part of.
  A process that waits for a save now loads that library ahead, and a build uses it only
  after the library's files are checked against the disk. A drawing that imports another
  copy of tsdraft builds as before. Each build still runs in a process of its own and reads
  the drawing file and its imports as saved. The JSON, the pictures, the diagnostics and
  the exit codes are unchanged, and so is `tsdraft render`.
  [docs/command.md](docs/command.md#speed) has the details and the memory this takes.

## 0.5.0

- `lint` takes any plain data and never throws. It threw a `TypeError` for a drawing written
  by hand with a list that is not an array, a `null` layer or entity, or a field of the wrong
  type, such as a line with `from: 5`, and reported nothing for an entity of an unknown `kind`,
  a `dxf` that is not a version, or a list with an empty slot. Each is now an error with the
  path to the value, such as `entities[3].from must be a point, [x, y]`, in the words
  `fromJSON` uses, and the message for an unknown `kind` lists the kinds. So `toDXF` refuses
  such a drawing with a `DrawingError`. The rule is `format`, or `linetype`, `text-style`,
  `block` or `attribute` for a value in that list.
- A wrong type in a geometry field now reports under `format` with its path, where it reported
  under `geometry`: a `radius`, `height`, `rotation` or angle that is not a number, and a point
  such as `[1, "x"]`. A missing one says the field is missing. A number that is `NaN` or too
  large still reports under `geometry`.
- `lint` reports a field no object of its type has, such as `colour` on a layer or `thickness`
  on an entity, which the writers would drop. The message names the field it is closest to:
  `layers[1]: unknown field "colour". Did you mean "color"?` A field of another kind of
  object, such as `scale` on a text, gets no hint. `fromJSON` gives the same hint.
- A diagnostic about the shape of a value has `item`, the path of the item that holds it, such
  as `entities[3]` or `blocks[0]`. A diagnostic's `linetype`, `textStyle` and `block` are set
  only when the name is a string, and a message shows a value that is not a string by its
  type.
- `toSVG` draws dashes at a scale of 1 when the drawing's `linetypeScale` is not a positive
  finite number, as AutoCAD reads a scale of 0 or less as 1. With a negative scale and a dashed
  linetype it never finished, and ran out of memory.
- `tsdraft render` and `tsdraft dev` give these diagnostics where the build failed with none.
  When the drawing cannot be drawn with an item `lint` reports, the pictures show the rest,
  and `drawing.omitted` in the JSON lists what they leave out.
- An R2018 DXF has `$XEDIT` 0 in its header. A DWG that AutoCAD saves from the file keeps the
  setting, so a drawing that references that DWG cannot edit it in place and lose the edit
  when the file is written again. Setting `XEDIT` to 1 and saving allows the edit, in a file
  you no longer write from a script. Every R2018 DXF changes by this one variable. An R12 DXF
  does not state it, so AutoCAD opens one with `XEDIT` 1, and a DWG saved from it can still be
  edited in place.
- Xrefs, in R2018 drawings. `d.xref(name, path)` references another drawing's DWG file, and
  `d.insert(name, at, options)` places it as it places a block, with a scale, a rotation and
  an id, any number of times. AutoCAD loads the file each time it opens the drawing. The path
  leads from the folder of the drawing's file, and the xref is written as an overlay.
  [docs/xrefs.md](docs/xrefs.md) describes all of it.
- New rules, each a compile error for a literal, an error at the builder's call, and a `lint`
  error under `xref`: an xref's name is a block name that no block and no other xref has,
  since AutoCAD discards a drawing with two such names or makes one xref of them; its path is
  not empty, does not end in `.dxf` or in a dot, is not absolute, holds none of
  `* ? < > | : "`, no `\M+` escape and no character a text cannot hold, and is at most 32,000
  characters; an xref has no entities, base point
  or attribute definitions; and an insert of one sets no attributes. `lint` warns of an xref
  that no insert places, which AutoCAD purges. An R12 drawing with an xref is refused.
- `toSVG` takes the drawings that xrefs stand for, as `toSVG(drawing, { xrefs: { BASE: base } })`,
  and draws each where its inserts put it, on its own layers. An xref with no drawing given
  draws nothing. `findXref` gives the xref an insert places.
- `Drawing` gains `xrefs`, each a `name` and a `path`. `toJSON` and `fromJSON` carry them. A
  drawing with no xref has the DXF, the JSON and the SVG it had before. `Diagnostic` gains
  `xref`.
- `tsdraft render` and `tsdraft dev` report `drawing.xrefs`, with whether the pictures show
  each one and the units of the drawing given for it, and `drawing.counts.xrefs`. A drawing
  file's named export `xrefs` gives the drawings to draw. Each is checked by `lint`, and one
  with an error is reported and not drawn.
- `lint` reports a drawing whose `blocks` or `xrefs` is not an array.

- Blocks, inserts and attributes, in R2018 drawings. `d.block(name, options, draw)` defines a
  block from what `draw` draws, with a base point. `d.insert(block, at, options)` places one,
  with a scale along X and along Y, a rotation, an id and a value for each attribute it sets.
  `d.attribute(tag, at, options)` adds an attribute definition to the block being drawn: a
  tag, a prompt, a default value, and the height, rotation, style and justification of a
  text. A block may hold inserts of blocks defined before it. AutoCAD holds an insert's
  attributes as attributes, which a drafter edits there. [docs/blocks.md](docs/blocks.md)
  describes all of it.
- An entity on layer `0` of a block draws as the layer of each insert does, and an entity on
  any other layer as its own, as in AutoCAD. An insert on a frozen layer draws nothing, and
  neither does one on a layer that does not plot.
- New rules, each a compile error for a literal, an error at the builder's call, and a `lint`
  error: block names follow the rules of layer names; no two blocks have names AutoCAD takes
  for one, since it would put the entities of both in one block and report nothing; an insert
  names a defined block; a block holds no insert of itself; a scale is not 0, which AutoCAD
  reads as 1; a tag is not empty and is in capitals; a block has one definition for a tag; an
  insert sets only tags its block defines; and an uneven scale may not slant or widen an
  attribute past what AutoCAD's `AUDIT` takes. The rules are `block`, `duplicate-block`,
  `undefined-block`, `block-cycle`, `attribute`, `duplicate-attribute` and
  `undefined-attribute`. An R12 drawing with a block is refused.
- A block's own objects, its attribute definitions, and the attributes of an insert that has
  an id take handles from their names, so they keep them when the drawing around them
  changes. `blockHandle`, `attributeDefinitionHandle`, `attributeHandle` and
  `attributesEndHandle` give them, and `findBlock` gives the block an insert places. Ids are unique across the whole drawing, in blocks and out.
- `toSVG` draws an insert as a group with its block's entities where the insert puts them, and
  its attributes as text, and the extents take inserts in. `placeAttribute` gives the text an
  insert makes of an attribute definition.
- `Drawing` gains `blocks`, and the entity kind `"insert"`. `toJSON` and `fromJSON` carry
  them. A drawing with no block has the DXF and the JSON it had before. `Diagnostic` gains
  `block` and `attribute`.
- `tsdraft render` and `tsdraft dev` report `drawing.blocks`, `drawing.inserts` and
  `drawing.counts.blocks`.
- The example sheet draws its trees, property corners, north arrow and view title as blocks,
  with the view title's text and scale as attributes.

- The example sheet, `examples/site-plan.ts`, is laid out as a landscape ARCH D
  sheet. The sheet, 24 by 36 inches and landscape, with a 1/2 inch margin, is a
  parameter, and its rectangle and drawing area are worked out in drawing units
  through `fromPaper`. The plan is centered in the left 27 inches of the
  drawing area, with the north arrow, view title and graphic scale under it at
  the lower left. A column 7 inches wide at the right holds the site data,
  general notes, legend and abbreviations. The lower right corner, 6 1/2 by 3
  inches, is kept clear for a title block. The sheet holds the plan at 1" = 10'
  and at 1" = 20'. At a larger scale the plan is taller than the sheet.
  `sitePlan(ratio)` builds the sheet at a ratio, and the picture in
  `examples/README.md` is framed on the sheet.
- The package now has a command, `tsdraft`. `npx tsdraft render <file>` builds a drawing
  file once, writes its SVG and PNG, and prints the build as JSON with what `lint` found.
  `npx tsdraft dev <file>` serves a live preview that redraws on every save, and the same JSON
  and pictures over HTTP. The command needs Node 22.18 or later, which runs the drawing file by
  stripping its types, and says so on an older Node. The library still needs Node 22.
  [docs/command.md](docs/command.md) describes it.
- [GUIDE.md](GUIDE.md), which ships in the package, tells an agent how to work with tsdraft.
- The package has one dependency, `@resvg/resvg-js`, which draws the command's PNG. It is
  optional and the library never loads it. Without it the command still writes the SVG and the
  JSON, and `outputs.pngError` in the JSON says why there is no PNG.
- The library is unchanged: `import "tsdraft"` loads no Node module and nothing of the command.
- An entity's id gives its handle in an R2018 DXF. AutoCAD names an object by
  its handle, and a dimension that another drawing puts on an entity through
  an xref holds that handle and nothing else. An entity with an id now keeps
  its handle when entities, layers, linetypes and text styles are added,
  removed or reordered, and when the entity itself changes. A dimension on
  the ends of a line or the quadrants of a circle then follows the entity
  when it moves and the xref is reloaded. An entity with no id is numbered in
  file order as before, and a drawing in which no entity has an id is written
  byte for byte as before. Giving an id to an entity that had none moves its
  handle once. [docs/format.md](docs/format.md#an-id-gives-a-handle) has the
  formula.
- `idHandle(id)` returns the handle an id gives, as DXF writes it, and throws
  on a string that is not a valid id. What it returns for an id will not
  change in any later version.
- New rule `id-handle`, a builder error and a `lint` error: two ids that give
  one handle. AutoCAD discards a drawing in which two objects have one handle.
  Among a million ids the chance is about 1 in 10,000, and the message names
  both ids.
- Text styles. `d.textStyle({ name, font, widthFactor, obliqueAngle })` defines
  one, and a text names it in `style` or is given the definition in its place.
  `Standard` is in every drawing, with the font `txt.shx`. A style has no height
  of its own, so each text keeps its height. R2018 only.
- Fonts. `FONTS` lists the fonts a style may have, by the name AutoCAD stores:
  an SHX font by its file name, a TrueType font by its typeface. It holds
  eleven SHX fonts that AutoCAD 2025 installs, such as `txt.shx`, `romans.shx`
  and `isocp.shx`, and ten TrueType fonts that Windows installs, such as
  `Arial`, `Calibri` and `Times New Roman`. [docs/text.md](docs/text.md) lists
  them. A font outside the list is a compile error as a literal, a builder
  error and a `lint` error, because AutoCAD draws text in a font it does not
  have in another font, and its `AUDIT` reports nothing.
- New rules for text styles, each a builder error and a `lint` error, and a
  compile error where the literal shows it. A style name follows the rules of
  a layer name: AutoCAD discards a drawing over a name it refuses, and its
  `AUDIT` reports two names it takes for one. `Standard` cannot be defined:
  AutoCAD keeps the first style of a name. A width factor is from 0.01 to 100,
  the range AutoCAD's `STYLE` command takes: `AUDIT` reports a style with a
  width factor of 0 or less, of 0.0001 or of 1000000. An oblique angle is from
  -85 to 85 degrees: `AUDIT` reports a style or a text slanted further. A text
  names a style the drawing defines: AutoCAD puts a text in a
  style it does not have in `Standard`, and reports nothing.
- Justification. A text takes `align`, `"left"`, `"center"` or `"right"`, and
  `valign`, `"baseline"`, `"bottom"`, `"middle"` or `"top"`, and `at` is then
  the point it is justified to. R2018 only.
- `toSVG` anchors a text at its justification point, draws its style's width
  factor and oblique angle, and sets a CSS font family for its font, ending in
  a generic family. A TrueType text is drawn at the size that makes its
  capitals the text's height. The extents `toSVG` frames, and the ones
  `toDXF` writes, follow a text's justification and its style's width factor.
- Breaking: `LintRule` gained `text-style`, `duplicate-text-style`,
  `undefined-text-style` and `text-align`, and a `Diagnostic` about a style's
  definition names it in `textStyle`.
- A `Drawing` has `textStyles`, and a text has `style`, `align` and `valign`,
  each left out at its default. `toJSON` and `fromJSON` carry them. A drawing
  that uses none of them is written to JSON and DXF as before.
- `examples/site-plan.ts` draws its text in a text style with the font Arial,
  and justifies centered and right-aligned text where it used to place it from
  an estimated width.
- [docs/text.md](docs/text.md) describes styles, fonts and justification.
- `toSVG` draws a layer in the color AutoCAD plots its index in, for every index
  from 1 to 255. It knew 1 to 6 and drew the rest in `currentColor`. Index 7
  stays `currentColor`: it is black on paper and white on a dark screen.
- Breaking: `toSVG` leaves out a layer whose `plot` is false, as it leaves out
  one that is off or frozen, so the picture is the drawing as it plots.
  `toSVG(drawing, { drawNoPlot: true })` draws those layers too.

## 0.4.0

- `fromPaper(length, "in" | "mm", { ratio, units })` turns a length on paper
  into drawing units, to size text, symbols and dashes by how large they plot:
  `fromPaper(3 / 32, "in", { ratio: 96, units: "ft" })` is 0.75. A wrong unit,
  and a length or ratio of 0 or less, are compile errors as literals and thrown
  errors otherwise. A result that would be written as 0, or is 1e100 or more,
  throws.
- `examples/site-plan.ts` is now the example sheet: a permit-style site plan for
  an ARCH D sheet at 1" = 10', with property lines, setbacks, a building
  footprint, dimensions, labels, site data, notes and a legend. Every text
  height and annotation offset comes from `fromPaper`. Its default export is the drawing.
- Breaking: a `Drawing` has `format: 0`, its format version, which is separate
  from `dxf`. The builder sets it. A drawing written by hand needs it, and
  `lint` reports one without it under the new rule `format`. Format 0 carries
  no promise of stability.
- Breaking: `LintRule` gained `format`, `id` and `duplicate-id`. Code that
  switches over every rule, or uses `Record<LintRule, …>`, needs the three.
- `toJSON(drawing)` writes a drawing as canonical JSON: the same drawing gives
  the same string, whatever order its keys were set in.
- `fromJSON(json)` reads a drawing from a JSON string or a parsed value. It
  refuses a format version, a field or an entity kind it does not know, naming
  each, then runs `lint`, and throws a `DrawingError`.
- Entities take an `id` in their options: 1 to 64 letters, digits, `.`, `-` and
  `_`. A malformed id and a second entity with the same id are builder errors
  and `lint` errors, under the new rules `id` and `duplicate-id`. `toSVG` writes
  the id as `data-id`.
- A `Diagnostic` about an entity carries its `id`, and `call`, the file, line
  and column of the call that drew it, when the drawing was built with
  `createDrawing({ recordCalls: true })`. Setting
  `globalThis.TSDRAFT_RECORD_CALLS = true` before a drawing's code runs turns
  recording on for every builder that does not set the option, which is how a
  tool that runs drawing files asks for it.
- The builder's `layer`, `linetype` and entity methods now throw a
  `DrawingError` with the same message as before. Its diagnostic has the rule,
  the `id` and the `call` that broke it.
- [docs/format.md](docs/format.md) describes all of the above.

## 0.3.0

- Breaking: `createDrawing()` now targets DXF R2018. Pass `{ dxf: "R12" }` for
  R12, which gets no new features.
- Linetypes. `d.linetype({ name, description, pattern })` defines one, with
  dashes as positive lengths, gaps as negative ones and dots as 0. `DASHED`,
  `HIDDEN`, `CENTER`, `PHANTOM`, `DASHDOT` and `DOT` are exported with the
  patterns AutoCAD loads from its `acad.lin`. `Continuous`, `ByLayer` and
  `ByBlock` are in every drawing. `createDrawing({ linetypeScale })` sets
  `$LTSCALE`.
- Lineweights in millimetres, from AutoCAD's 24.
- Layers take a `linetype`, a `lineweight`, and `off`, `frozen`, `locked` and
  `plot`. Entities take a `linetype` and a `lineweight` of their own, and draw
  ByLayer otherwise, as before.
- `toSVG` draws dashes and pen weights, and leaves out layers that are off or
  frozen. Its `strokeWidth` is now the width of a 0.25 mm line.
- `toSVG` marks each entity's element with `data-entity`, its index in
  `drawing.entities`, beside `data-layer`.
- New rules, each a builder error and a `lint` error, and a compile error where
  the literal shows it:
  - a lineweight outside AutoCAD's list, which makes AutoCAD discard the drawing
    when an entity has it;
  - a linetype the drawing does not define, which makes AutoCAD discard it;
  - a pattern of one length, which `AUDIT` reports, or more than 12, which makes
    AutoCAD discard the drawing;
  - a pattern length that is not 0 but is written as 0, which would turn a dash
    or a gap into a dot, and a pattern whose lengths add up to 1e100 or more,
    because the total is written too;
  - defining `Continuous`, `ByLayer` or `ByBlock`, a layer whose linetype is
    `ByLayer` or `ByBlock`, and freezing layer `0`, which is the current layer;
  - a linetype scale of 0 or less, or one written as 0, which AutoCAD reads as
    1, and a description over 249 characters, where AutoCAD cuts it;
  - linetype names follow the rules of layer names, which AutoCAD holds them to,
    and a name that `AUDIT` would report as a duplicate of `Continuous`,
    `ByLayer` or `ByBlock`, such as one with a soft hyphen in it;
  - a description with a control character, an emoji or a private-use
    character from U+E800 to U+E8FF, as for text;
  - an R12 drawing that defines a linetype, sets a linetype scale, or gives a
    layer a linetype other than `Continuous`, a lineweight or a state, and an R12
    entity with a linetype or lineweight of its own. Each message says to use
    R2018.
- A layer or an entity can be given a definition in place of a linetype name.
  It is checked as `linetype()` checks one, and is defined if the drawing does
  not have the name. If the drawing has the name with another pattern or
  description, the builder throws: change a linetype with `linetype()`.
- `lint` has the rules `linetype`, `duplicate-linetype`, `undefined-linetype`,
  `lineweight` and `layer-state`, and a diagnostic names its `linetype`.

## 0.2.2

- Fixed: AutoCAD keeps two layers such as `straße` and `STRASSE` apart, but its
  `AUDIT` reports them as a duplicate name. `lint` now reports the second layer
  as a duplicate, and the builder throws at the `layer()` call. It does so for
  these kinds of pair, in either letter case and inside longer names:
  - a letter and the letters it stands for, such as `ß` and `ss`, `æ` and `ae`,
    `œ` and `oe`, `ĳ` and `ij`, `ﬁ` and `fi`, `ǆ` and `dž`, and `þ` and `th`;
  - a composed character and its decomposed form, such as `é`;
  - a name with a soft hyphen inside it or in front of it and the same name
    without.

  This is not all that `AUDIT` reports. The README lists what is covered and
  what is left out.

- When an entity names its layer by the other spelling of such a pair, the
  undefined-layer error now says which declared layer AutoCAD does not take it
  for. AutoCAD adds a layer for the entity, and `AUDIT` reports a duplicate name.

## 0.2.1

- Fixed: text holding `\U+XXXX` or `\M+NXXXX` came out in AutoCAD as the
  character those escapes stand for, so `\U+00B0` became a degree sign and
  `\U+000A` put a line feed inside a single-line text. Both DXF versions now
  write such a backslash so that AutoCAD holds the text as the drawing has it
  when it opens the file. AutoCAD decodes the text after all once it has saved
  the drawing itself and opened it again: `\M+NXXXX` after a save as DWG, and
  `\U+XXXX` too after a save as DXF.
- Fixed: a size too small for the 6 decimals tsdraft writes was written as 0.
  AutoCAD gave such a text its default height, and held such a circle or arc
  with radius 0. A radius, text height or rectangle size that would be written
  as 0 is now an error, in the compiler for a literal and when the code runs.
  `rect()` also throws when a side is lost because two corners round together.
- Fixed: AutoCAD reads only two exponent digits from DXF, so it took a number
  written as `1e+100` for `1e+10`, with no `AUDIT` error. A coordinate, size or
  text rotation of 1e100 or more is now an error, in the compiler for a size
  written as a literal and when the code runs. The R2018 writer also caps the
  extents and the view height it works out, which could pass 1e100 for a
  drawing whose own numbers are all smaller.
- Fixed: an arc within 0.000001 degrees of a full turn was written with equal
  angles, which AutoCAD holds as an arc of no length. It is now an error. An arc
  angle that rounds up to 360 is written as 0.
- Fixed: `toDXF` wrote layer `0` wherever the drawing listed it, and `AUDIT`
  reported "Layer zero name found at incorrect index" when another layer came
  first. Layer `0` is now written first.
- Fixed: `lint` matched layer names with JavaScript's `toLowerCase()`, which
  AutoCAD does not use. It accepted an entity on `οδος` for a layer `ΟΔΟΣ`,
  where AutoCAD makes a second layer. `lint` and the builder now compare names
  as AutoCAD does. The README lists the pairs that differ.
- Fixed: two layers such as `ΟΔΟΣ` and `οδος`, which AutoCAD keeps apart but
  its `AUDIT` reports as a duplicate name, are now an error.
- Fixed: AutoCAD discarded a drawing whose layer name had a zero-width space,
  another invisible formatting character, a letterlike symbol such as the ohm
  sign U+2126, or a Glagolitic, Coptic, Tifinagh, Georgian Supplement, Latin
  Extended-C or Ethiopic Extended letter. Those names are now errors, in the
  compiler for a literal and when the code runs. The README lists them.
- Fixed: `lint` threw a `RangeError` on a polyline of about 100,000 points or
  more.
- Fixed: a layer name that starts or ends with a no-break space, or another
  space outside ASCII, threw when the code ran, though the compiler accepted
  the literal and AutoCAD accepts the name. Only an ASCII space is refused now.
- Fixed: AutoCAD replaced the private-use characters U+E800 to U+E8FF in text
  and layer names. They are now errors.
- Fixed: `toSVG` drew nothing for an arc so close to a full turn that its ends
  rounded to one point, and ignored a layer's color when an entity spelled the
  layer's name in another case.
- Changed: a `DrawingError` message starts "The drawing has 3 problems:" and no
  longer names DXF, because code other than `toDXF` uses it to refuse a drawing.
- Changed: `lint` messages for a bad radius or height read "radius: This value
  must be greater than 0", the wording the compiler uses for a literal.
- `lint` warns about a polyline or an arc with no length, as it does for a line,
  and about a line, polyline or arc that loses its length to rounding.
- `lint` warns about text that contains `%%`, which AutoCAD stores as written
  but draws as a control code: `%%d` is drawn as a degree sign.

## 0.2.0

0.1.1 was never published, so its changes ship here too.

- `createDrawing({ dxf: "R2018" })` targets AC1032, the DXF version AutoCAD has
  used since 2018. It writes handles, owner links, the standard tables, model
  and paper space blocks, plot styles and `$INSUNITS`. R12 stays the default.
  `toDXF(drawing)` writes the drawing's version, and
  `toDXF(drawing, { version })` writes another.
- Layer names, layer colors, radii, text heights and rectangle sizes written as
  literals are checked by the compiler. The same checks run when the code runs.
- `lint(drawing, { version })` returns every problem in a drawing. `toDXF`
  throws a `DrawingError` listing the errors instead of writing a file AutoCAD
  would reject.
- Fixed: AutoCAD discarded R12 drawings whose layer names had spaces, dots or
  other punctuation, or more than 31 characters. Those names are now errors in
  an R12 drawing and allowed in an R2018 drawing.
- Fixed: a layer name containing a line break wrote extra records into the
  file. Commas, carets and leading or trailing spaces are rejected too.
- Fixed: AutoCAD discarded any drawing with a `^` in its text. A caret is now
  escaped.
- Fixed: R12 text outside ASCII came out garbled. It is now written as
  `\U+XXXX` escapes.
- Fixed: arc angles outside 0 to 360 failed `AUDIT`. Angles are now stored from
  0 up to 360.
- Fixed: `wall` and `WALL` were two layers, and AutoCAD kept only the first.
  They are now one layer.
- Text with control characters, or with emoji and other characters above
  U+FFFF, is rejected, because AutoCAD cannot read it.
- Unknown units, and rectangle sizes of 0 or less, are rejected.
- Breaking: a `Drawing` now has a required `dxf` field, and R12 layer names
  AutoCAD rejects now throw (see above).
- Published from GitHub Actions through npm trusted publishing, with a
  provenance attestation linking the package to its source commit.
- `tsdraft/package.json` can be imported or resolved.
- The package now includes this changelog.

## 0.1.0

First release.

- `createDrawing()` builds a drawing with layers (AutoCAD Color Index colors),
  lines, polylines, rectangles, circles, arcs and single-line text.
- `toDXF()` writes ASCII DXF R12 (AC1009) with layer and linetype tables.
- `toSVG()` writes an SVG preview with model Y pointing up.
