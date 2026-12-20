# The `tsdraft` command

Use `tsdraft` to preview a drawing, check it or write a file. Install the package in your project
and run the commands from there.

| I want to                           | Start with                                                            |
| ----------------------------------- | --------------------------------------------------------------------- |
| Build once and see the checks       | [`tsdraft render`](#render-a-drawing)                                 |
| See each change as I save           | [`tsdraft dev`](#start-a-live-preview)                                |
| Find what appears on one sheet      | [`tsdraft shows`](#inspect-a-sheet)                                   |
| Write an edited copy                | [`tsdraft write`](#writing-an-edited-copy)                            |
| Connect an agent                    | [`tsdraft mcp`](#the-mcp-server) and the [guide for agents](guide.md) |
| Look up a builder call offline      | [`tsdraft docs`](#look-up-a-call)                                     |
| Parse a build or diagnose a failure | [The JSON](#the-json)                                                 |

## Before you run a file

**Only build files you trust.** Each build runs in a fresh child process with your permissions and
environment. This isolates crashes and reloads your code without sandboxing it.

| Requirement            | Details                                                                                                                                |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Node.js 22.18 or later | Node strips types from drawing files. Older versions report the CLI requirement. The library itself runs on Node 22.                   |
| ES modules             | For `.ts`, set `"type": "module"` in `package.json`. If `npm init` set `"commonjs"`, change it or use `.mts` so Node accepts `import`. |
| Platform               | We have tested the CLI only on Linux.                                                                                                  |

Run `tsdraft` to list commands, `tsdraft render --help` for options and `tsdraft docs command` for
this page offline.

## A drawing file

Save this example as `plan.ts` in a module project. The default export can be a `Drawing` or a
synchronous or asynchronous function that returns one. The same example is in
[`cli/examples/lot.ts`](../cli/examples/lot.ts).

```ts
import { createDrawing, PHANTOM } from "tsdraft";
const d = createDrawing({ units: "ft", linetypeScale: 4 });
d.layer("C-PROP", { color: 7, linetype: PHANTOM, lineweight: 0.35 }, () =>
  d.rect([0, 0], 100, 140),
);
export default d.build();
```

In the same folder, install the command and build the file. Start the preview to see each change
as you save, without opening a CAD program.

```sh
npm i -D tsdraft
npx tsdraft render plan.ts
npx tsdraft dev plan.ts
```

Two optional exports add checks to every build.

- [`intent`](intent.md) describes constraints such as the setbacks around a footprint.
- [`standard`](standard.md#the-command) names the firm's drawing standard.

## Commands

### Look up a call

`tsdraft docs` works offline and prints Markdown. You need neither a drawing nor an installed copy
of TypeScript.

| Command                                                            | Result                                             |
| ------------------------------------------------------------------ | -------------------------------------------------- |
| `tsdraft docs`                                                     | Guide sections and builder calls                   |
| `tsdraft docs setup`                                               | One section of the installed guide                 |
| `tsdraft docs guide`                                               | The whole guide                                    |
| `tsdraft docs linearDimension` or `tsdraft docs d.linearDimension` | Arguments and options, including inherited options |
| `tsdraft docs sheet.viewport`                                      | The same information for a sheet method            |

The tables use this build's R2018 types and comments. A dash forbids the option in that column.
“Required” means the type requires it.

Other requirements depend on the drawing. Under a standard, a dimension in model space needs a view.
A dimension on paper takes none.

If the builder reports `unknown-option`, check the top-level keys, even in objects passed through
a variable. The error names the command for that call's table. Check your particular call with the
project's type checker and `render`.

### Find the model height for a printed note

For a 3/32 in note at the built-in scales, run `tsdraft docs text-sizes`. To use your drawing's
scales and minimum instead, follow these steps.

1. Save the full report with `tsdraft render plan.ts > report.json`.
2. Run `tsdraft docs text-sizes report.json`. It reads `drawing.textSizes` without rebuilding.
3. Use the largest ratio that shows the text. Each viewport ratio and any `--ratio` value appears
   once.

| Condition                 | Which minimum applies                                                                                             |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Checked standard          | `minTextHeight` in the standard's paper units, at full size. A role can set its own minimum.                      |
| Standard with `issueSize` | `issuedMinimum` gives the printed general minimum. Half-size printing halves it. Model heights stay the same.     |
| No standard               | For drawing scripts, `render` warns below 3/32 in on a layout, in a viewport showing the letters or at `--ratio`. |

A read or edit has no table. Neither does a build with an invalid or unchecked standard, or a
library too old to convert a paper length.

### Render a drawing

`tsdraft render <file>` builds once, writes pictures and prints [one JSON object](#the-json). For
`plan.ts`, open `out/plan.svg` or `out/plan.png`.

For a drawing script, `render` runs `lint` with any exported `standard`, then `inspectText`. If the
script exports `intent`, it also runs `checkIntent`.

#### Choose the pictures

| Option                      | Effect                                                                                 |
| --------------------------- | -------------------------------------------------------------------------------------- |
| `--out <dir>`               | Write pictures here. The default is `out/` beside the input file.                      |
| `--width <px>`              | Set the PNG width. The default is 1600 px.                                             |
| `--draw-no-plot`            | Include layers marked not to plot. Also works with `dev`.                              |
| `--view x0,y0,x1,y1`        | Draw just [one rectangle](#a-closer-look).                                             |
| `--layout <name>`           | Use sheet coordinates for `--view`.                                                    |
| `--reader <package or dir>` | Select a DWG reader for [an existing file](#open-a-dxf-or-dwg). Also works with `dev`. |

#### Request other files

| Option           | Output                                                              |
| ---------------- | ------------------------------------------------------------------- |
| `--pdf`          | [One PDF per sheet and a set](#plot-pdf-files)                      |
| `--drawing-json` | [The complete drawing as data](#save-the-drawing-as-json)           |
| `--dxf <path>`   | [A new DXF](#write-a-dxf) or [an edited copy](#write-an-edited-dxf) |

#### Configure the build and checks

| Option                     | Effect                                                                                                                                              |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--timeout <ms>`           | Fail builds that exceed this time. The default is 10000 ms (10 seconds) and the maximum is 2147483647 ms.                                           |
| `--brief`                  | Print [a shorter report](#read-a-brief-report).                                                                                                     |
| `--check`                  | [Type-check the project](#check-types) alongside the build.                                                                                         |
| `--ratio <n>`              | Check text at this [viewport ratio](#find-the-model-height-for-a-printed-note).                                                                     |
| `--over <file.dxf>`        | [Check annotations over another drawing](editing.md#notes-over-a-file-you-do-not-deliver). See [plot-scale checks](#check-clearance-at-plot-scale). |
| `--over-skip <layers>`     | Skip these comma-separated layer names. Requires `--over`.                                                                                          |
| `--leader-layers <layers>` | Treat lines on these comma-separated layers as leaders.                                                                                             |

#### Find the current pictures

Use the paths in `outputs` to find this run's pictures. A DXF or DWG keeps its extension if another
drawing script, DXF or DWG shares its base name in that folder.

For example, with both `plan.ts` and `plan.dxf` in one folder, `render` writes `plan.svg` and
`plan.dxf.svg`.

`render` writes each picture to a temporary file beside its destination, then renames it so readers
get a complete file. This replaces any link at the destination.

| Output location              | What happens to a picture skipped on this run                                                 |
| ---------------------------- | --------------------------------------------------------------------------------------------- |
| Default `out/`               | The command removes stale pictures, including after a failed build or a missing PNG renderer. |
| Default `out/` with `--view` | Only the previous view is removed. The whole pictures stay.                                   |
| A folder set with `--out`    | Files stay untouched. Check `outputs` for `null`.                                             |

Pictures use plot colors. Dark pens can look faint against the dark preview. Layers that are off,
frozen or set not to plot are normally absent.

#### Exit codes and streams

| Code | Meaning                                                                                          |
| ---- | ------------------------------------------------------------------------------------------------ |
| `0`  | The drawing built without lint errors.                                                           |
| `1`  | The build failed before lint could report, or a picture or standard output could not be written. |
| `2`  | The checks reported errors. Inspect the diagnostics and, with `--check`, the TypeScript result.  |
| `64` | Wrong usage. The message and help hint go to standard error.                                     |

`render` reserves standard output for JSON and waits for writes to finish. `tsdraft dev` normally
serves until you stop it.

If a write to standard output fails, for example on a full disk, both commands report it on standard
error and exit 1. Two exceptions apply.

| Stream failure                          | `render`                        | `dev`                                              |
| --------------------------------------- | ------------------------------- | -------------------------------------------------- |
| A reader such as `head` closes the pipe | Exits quietly with its own code | Exits 0 without further messages on standard error |
| Only standard error fails               | Exits quietly with its own code | Keeps serving                                      |

### Open a DXF or DWG

Pass the file directly to `render` or `dev`. Both read geometry within the
[reader limits](#reading-drawing-files) and draw
[model space and each layout](reading.md#the-picture-of-a-read-file). They look for images,
underlay pages and shape files relative to the input file's own folder.

A `read-picture` warning identifies a difference between the preview and the file. See
[reader selection](#which-reader) and [time limits](#files-and-time-limits) for both commands.

### Preview an edit

Pass a file that exports `editDrawing(...)` as its default. Both `render` and `dev` use
`editedRead` to show model space and each layout as they will plot after the edit.

**Check the hash first.** If the source SHA-256 differs, the preview shows the unchanged source and
the report includes `edit-hash`.

`lintEdit` diagnostics come first in `diagnostics`. Its errors give exit code 2.

#### Read the change picture

| Item                        | Appearance                                                     |
| --------------------------- | -------------------------------------------------------------- |
| Unchanged                   | Faint                                                          |
| Erased                      | Red dashes at the old position                                 |
| Moved, stretched or changed | Amber dashes at the old position, full strength at the new one |
| Copied or added             | Full strength                                                  |

Find these files in `outputs.changes`. Model space uses `<name>.changes.svg` and `.png`. Each of
the file's own sheets uses `<name>.layout-<layout>.changes.svg` and `.png`.

To preview an edit in other sheets that reference the model file, list them in `sheets`. Each
preview substitutes the edited read for the xref.

1. In `outputs.layouts`, find the sheet's `file` and its name, `<sheet's file name>/<layout>`.
2. Use that name with `--view` and `--layout`.

#### Files and time limits

The [read cache](#the-read-cache) respects the edit's `only`. The picture uses the file's own pens
and the xrefs, images and pages beside it.

The edit function receives xref reads as its third parameter, including in `write`. To preview edits
in another format, supply its reader.

| Command                             | Time for reads                                                                                          |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `render` or `dev`                   | At least 150 seconds for a source file or edit. The usual `--timeout` applies to the rest of the build. |
| [`write`](editing.md#tsdraft-write) | Reads share the edit process's time.                                                                    |

See the [edit preview](editing.md#the-preview) for the full workflow.

### Plot PDF files

Use `--pdf` on a drawing with layouts. It cannot be combined with `--view` or `--draw-no-plot`.
Without `--pdf`, every PDF field is `null`.

| What to open                      | Filename                     | Report field            |
| --------------------------------- | ---------------------------- | ----------------------- |
| One sheet                         | `<name>.layout-<layout>.pdf` | `outputs.layouts[].pdf` |
| Set, one page per layout in order | `<name>.pdf`                 | `outputs.pdf`           |

Each PDF uses the same sheet picture as the PNG. The plotter embeds just the letters used from
each TrueType file. See [Plotting](plotting.md).

| Field        | What to check                                                                                                                                                   |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pdfFonts`   | PostScript names such as `ArialMT` or `LiberationSans`. For SHX or missing TrueType files, the plotter uses unembedded `Helvetica`, `Times-Roman` or `Courier`. |
| `pdfMissing` | Characters the faces lack. They print as `?`.                                                                                                                   |
| `pdfError`   | Why a sheet's PDF is `null`. If a sheet fails, `render` skips the set and continues with the same exit code.                                                    |

When `drawing.omitted` lists objects rejected by `lint`, `render` skips plotting. Otherwise it plots
one PDF at a time, each in its own process with a two-minute limit.

### Save the drawing as JSON

**Check the contents before sharing.** Even with `--view`, `--drawing-json` saves the whole
drawing, including file paths, notes and title block fields.

Find `<name>.drawing.json` in `outputs.drawingJson`. It contains the default export without source
code. Identical drawings produce identical bytes for storage, comparisons or conversion.

The command writes [canonical JSON](#conditions-for-a-reusable-file) to a temporary file beside the
destination, then renames it.

#### Conditions for a reusable file

`render` saves a drawing only if it passes all four checks.

| Check      | Requirement                                                                                                           |
| ---------- | --------------------------------------------------------------------------------------------------------------------- |
| Build      | No errors. `lint` checked the whole drawing without `check-capped`.                                                   |
| Plain data | No getters, proxies, symbol keys, class instances, fields missing from `Object.keys` or extra properties on lists.    |
| Assets     | Every image, underlay, xref and linetype shape file stays inside the project, both as written and through every link. |
| Round trip | The drawing's copy of tsdraft reads the bytes with `fromJSON` and writes them unchanged with `toJSON`.                |

The plain data check prevents JSON from losing fields or capturing just one reading. The asset check
covers every name the imported library uses for a mark’s shape.

Resolve paths from the drawing file's folder. The project root is the nearest enclosing folder with
a `package.json`, or the drawing file's folder if none exists.

`render` refuses absolute paths, drives and URLs such as `file:` and `https:`.

#### Missing JSON and cleanup

If `outputs.drawingJson` is `null`, read `outputs.drawingJsonError`. This happens for failed checks,
failed builds, DXFs, DWGs and edit files. Only a write failure overrides the build's exit code with 1.

| Option                   | What happens to an earlier `<name>.drawing.json`                                           |
| ------------------------ | ------------------------------------------------------------------------------------------ |
| With `--drawing-json`    | If this run writes no JSON, `render` removes the old file even in a custom `--out` folder. |
| Without `--drawing-json` | `render` cleans only the default `out/` folder and omits both report fields.               |

Use the version of tsdraft that wrote the file or a later version that still reads its format.
Since 0.6.0, `fromJSON` refuses the old `shape` key of a linetype mark. The current key is
`glyph`.

### Write a DXF

**Use a dedicated output path.** When a drawing builds but reports an error, the command removes
the file at that path to prevent stale output. If the build fails outright, it leaves the path
alone.

Pass `--dxf <path>` relative to the working folder. Use a `.dxf` extension and a destination that
cannot lead back to the drawing file. A DXF or DWG input cannot be converted this way.

| Result                                     | What to check                                                                                                              |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Error-free build with complete lint checks | `outputs.dxf` names the file. The imported library writes it with `toDXF`, first to a temporary name, then by renaming it. |
| No DXF written                             | `outputs.dxf` is `null`. Read `outputs.dxfError`. A run that would exit 0 exits 1 instead.                                 |
| Write failure                              | Exit 1. Otherwise the build determines the exit code.                                                                      |
| No `--dxf` flag                            | Both fields are absent.                                                                                                    |

### Write an edited DXF

For an edit file, `--dxf <path>` uses the same checks and writes the same bytes as
[`tsdraft write`](#writing-an-edited-copy). The build must report no errors and finish writing its
other outputs first.

`render` discards the changed-sheet previews it used for checks. Inspect the edit in the
[change picture](#read-the-change-picture).

#### When replacement is allowed

The destination folder's `.tsdraft-write.json` must list the existing copy with its current bytes.
Both commands record their copies there, so either can replace the other's unchanged output. A
render leaves any earlier pictures from `tsdraft write --out` alone.

The command refuses to replace an unlisted or unreadable file, a modified copy, a link, the source
or a sheet named by the edit. A link or other non-record at the record path also prevents writing.

#### If the copy fails

Read `outputs.dxfError`. A refusal exits 1. On **every** load, the source, SHA-256 and edit must
match the build, and the source path must still resolve to the same file.

| Failure                        | What happens next                                                |
| ------------------------------ | ---------------------------------------------------------------- |
| No copy written                | The destination stays unchanged.                                 |
| Copy written but record failed | The file remains. Later writes will refuse to replace it.        |
| DWG edit                       | Use the command in `outputs.dxfError` to keep the source format. |

The DWG copy goes into an output folder beside the edit file. If that would overwrite the source,
use `--out <another folder>`.

For multiple edits or explicit `--in-place` writes, see
[Writing an edited copy](#writing-an-edited-copy).

### Read a brief report

`--brief` prints the [MCP render brief](#the-mcp-server) with paths relative to the working folder.
See [Fields in the brief](#fields-in-the-brief) for counts, diagnostics and picture paths.

The flag leaves the exit code and files unchanged.

### Check types

`--check` runs the project's own `tsc --noEmit` alongside the build. It searches from the
drawing's folder up to the nearest `package.json` for the closest `tsconfig.json`.

The check covers the whole project, including other files. A TypeScript error changes exit 0 to 2.
Type checking also catches unsupported options that a runtime call can ignore.

| Field                    | Meaning                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------ |
| `typescript.ok`          | Whether type checking passed                                                                           |
| `typescript.diagnostics` | All diagnostics with absolute file paths, or the first 12 in the brief with `at` as `file:line:column` |
| `typescript.more`        | Count omitted from the brief                                                                           |
| `typescript.error`       | Why the check could not run, such as a missing TypeScript install or `tsconfig.json`                   |

### Start a live preview

Run `tsdraft dev <file> [--port <n>]`. Open the printed address. The default is
`http://127.0.0.1:4610` or the next free port.

| When you save                                                                                  | Rebuild? |
| ---------------------------------------------------------------------------------------------- | -------- |
| The drawing or an imported file, even outside the project                                      | Yes      |
| A missing import you just created                                                              | Yes      |
| A linked workspace package under `node_modules` or a symlink's target, including package links | Yes      |
| An installed package under `node_modules` or a file read with `fs`                             | No       |

While a build runs, the status reads “building N…”. On failure, the page dims the last good
drawing and shows the error.

#### Find the call behind a mark

Pan, zoom and toggle layers to inspect the drawing. The page marks off, frozen and nonplotting
layers and normally hides their entities.

| Action                             | Result                                                                                                                              |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Click a diagnostic                 | Locate its entity and the call that drew it.                                                                                        |
| Click an entity or viewport border | Copy its reference. If the browser blocks copying, select the displayed line. Clicking inside an insert selects the insert.         |
| Shift-drag                         | Copy `view [x0, y0, x1, y1]` for `render --view` in drawing units. On sheets, get paper units and `layout "<name>"` for `--layout`. |

Read `plan.ts:42:7 entities[12] id "wall-n" layer A-WALL` as the call location, entity path (the
diagnostic's `item`), ID and layer.

References can include a block. On a sheet, model entities also name their viewport, such as
`in layouts[0].viewports[1]`.

The page uses `toSVG` linetypes, pen weights and text styles. The browser uses the style's font when
available. Text has its plotted length, but use the [PNG](#fonts-in-a-png) for exact heights.

#### Read the preview without a browser

| Path                                 | What it is                                                                |
| ------------------------------------ | ------------------------------------------------------------------------- |
| `/state.json`                        | The same JSON `render` prints, for the latest finished build              |
| `/state.json?after=<n>`              | The same, once a build newer than `n` has finished and none is due        |
| `/drawing.svg?session=<s>&build=<n>` | The drawing on screen; 409 when build `n` of session `s` is not on screen |
| `/drawing.png?width=<px>`            | The same, as a PNG, rasterized only when asked for                        |
| `/drawing.svg?layout=<name>`         | The sheet of a layout as it plots. The PNG takes `layout` too             |
| `/drawing.pdf`                       | The set: a page for each layout, in order, made when asked for            |
| `/drawing.pdf?layout=<name>`         | The sheet of that layout alone, as a PDF                                  |
| `/drawing.svg?changes=1`             | For an edit file, the picture of changes, drawn when asked for            |
| `/calls.json?session=<s>&build=<n>`  | The call that drew each entity and viewport of the drawing on screen      |
| `/events`                            | Server-Sent Events: `hello`, then `start` and `build` per build           |

#### Decode `/calls.json`

| Field            | Contents                                                                                                    |
| ---------------- | ----------------------------------------------------------------------------------------------------------- |
| `entities`       | A `file:line:column` or `null` for each model-space entity                                                  |
| `layouts`        | Each `name`, `entities` and `viewports` in `drawing.layouts` order, with the same reference format          |
| `drawnViewports` | When `drawing.omitted` lists a skipped viewport, map each drawn `data-viewport` to its index in `viewports` |
| `sheets`         | The picture's `name` and the `layout` index into `layouts`                                                  |

Project files use project-relative paths. A DXF, DWG, edit file or library without `callOf` supplies
no calls.

Without a call, a reference starts at the path. For example, `layout "<name>" entities[3]` refers to
a sheet entity.

| Response header     | When to read it                                                                    |
| ------------------- | ---------------------------------------------------------------------------------- |
| `x-tsdraft-session` | Every response identifies the session.                                             |
| `x-tsdraft-build`   | State and picture responses identify the build.                                    |
| `x-tsdraft-width`   | If the server narrows a PNG to fit 16 million pixels, this gives the actual width. |

The page links the current sheet and set PDFs. Their URLs are in `/state.json` under
`outputs.layouts[].pdf` and `outputs.pdf`.

### Inspect a sheet

`tsdraft shows <drawing file>` reads a DXF, DWG or another format with an installed reader. It
prints [what the drawing shows](reading.md#what-a-sheet-shows) as JSON.

| Option                                      | Scope                                                                                |
| ------------------------------------------- | ------------------------------------------------------------------------------------ |
| Neither `--sheet` nor `--layout`            | Model space                                                                          |
| `--sheet <layout>`                          | Paper plus the model space visible in each enabled viewport, with boxes on the paper |
| `--layout <layout>`                         | Paper alone                                                                          |
| `--near <x,y>` with optional `--within <d>` | Entities within the distance, nearest first, with `distance`                         |
| `--xref <name>=<file>`                      | Follow this reference by name at any depth. Repeat for other names.                  |
| `--reader <package>`                        | Select a reader.                                                                     |

**Check for partial results.** `shows` follows only the xrefs you supply. Inside an xref it follows
attachments and skips overlays.

Each attachment site counts toward the 64-read limit. Depth stops at 16. Beyond either limit, look
for `xrefsCapped`.

| Result field              | What to check                                                   |
| ------------------------- | --------------------------------------------------------------- |
| `file`, `reader`, `xrefs` | The input, reader and references followed                       |
| `entities`, `capped`      | What the drawing shows and whether the result reached its limit |
| `from`, `skipped`         | Read source (`memory`, `disk` or `file`) and unreadable xrefs   |
| `object.kind`             | For an OLE frame, a workbook, picture or other object           |
| `object.source`           | Linked path, which `shows` reports without opening              |

| Exit code | Meaning                                                                  |
| --------- | ------------------------------------------------------------------------ |
| `0`       | The command returned an answer.                                          |
| `1`       | The file was unreadable or the layout was missing.                       |
| `64`      | Wrong usage, such as a second input file or a flag from another command. |

The first example includes the referenced floor plan. The second narrows it to a point.

```sh
tsdraft shows A-102.dwg --sheet A-102 --xref "FLOOR PLAN=../1_Model/FLOOR PLAN.dwg"
tsdraft shows A-102.dwg --sheet A-102 --near 12.5,8 --within 0.25 --xref "FLOOR PLAN=../1_Model/FLOOR PLAN.dwg"
```

## The MCP server

Start `tsdraft mcp` from the project folder. Both [MCP](https://modelcontextprotocol.io) tools
resolve paths from there and communicate with the client over standard input and output.

Run this command to register the server in Claude Code.

```sh
claude mcp add tsdraft -- npx tsdraft mcp
```

Closing standard input lets the server finish sending its last answers. If the client leaves
standard output unread, the server waits for it to read or close the stream. Closing that stream
ends the server immediately.

### Build once with `render`

The MCP tool writes the same pictures to `out/` as [`tsdraft render`](#render-a-drawing) and returns
a JSON brief with images.

A brief typically takes hundreds to a few thousand characters. The full JSON for a set can exceed
100,000 characters.

Set `images` to 0–8 (default 2). The server chooses pictures in this order.

1. The requested view.
2. An edit's change pictures.
3. Each layout with content.
4. Model space.
5. Empty sheets marked `blank`, including unused DXF layouts.

Only those first pictures get a PNG. Each remaining picture has an SVG, `png: null` and a
`pngError` in the full `BuildState` explaining the skip.

The tool accepts `view`, `layout`, `pdf`, `drawingJson`, `dxf`, `check`, `drawNoPlot`, `width`,
`timeout` and `reader` with the same rules as the CLI flags.

#### Fields in the brief

| Field         | What it is                                                                                                   |
| ------------- | ------------------------------------------------------------------------------------------------------------ |
| `ok`, `code`  | Whether the file built and the [`render` exit code](#exit-codes-and-streams) (`0`, `2` or `1`)               |
| `error`       | Why the build failed, with `at`, the line to fix, as `file:line:column`                                      |
| `counts`      | `drawing.counts`, with `units` and `extents` beside it                                                       |
| `layouts`     | Each layout, its paper and its number of viewports                                                           |
| `rules`       | Every diagnostic, counted by its rule                                                                        |
| `diagnostics` | The first 12, errors first, each with `at`, the call that made it, `where` and `bounds`                      |
| `more`        | How many diagnostics `diagnostics` leaves out                                                                |
| `pictures`    | What each picture `shows`, its `svg` and `png` paths, `attached` for an image and `blank` for an empty sheet |
| `pdf`, `log`  | The set's PDF with `pdf`, and the end of the drawing file's output                                           |
| `drawingJson` | With `drawingJson`, the drawing's JSON path or `drawingJsonError` explaining why the file is missing         |
| `dxf`         | With `dxf`, the DXF path or `dxfError` explaining why the file is missing                                    |
| `typescript`  | With `check`, the [type-check result](#check-types)                                                          |

### Combine steps with `execute`

**Only enable this server for an agent you trust to run code.** Like a drawing file, the program
runs with the server user's permissions.

Pass JavaScript as the body of an async function. One program can edit a file, type-check it, build
the drawing and zoom in on diagnostics.

The agent receives only the return value, logs and selected images. A large set stays out of context
unless you return it.

| Inside the program              | What it does                                                                                                                |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `render(file, options)`         | Return the full [`BuildState`](#the-json). Set `pngs` to draw that many of the first pictures as PNGs. The default is none. |
| `brief(state)`                  | Summarize a state returned by `render`.                                                                                     |
| `shows(file, options)`          | Get the JSON from `tsdraft shows`. Options are `sheet`, `layout`, `near`, `within`, `xrefs` and `reader`.                   |
| `check()`                       | Run the project's `tsc --noEmit` with the server folder's `tsconfig.json`. This call never searches above that folder.      |
| `edit({ file, find, replace })` | Replace exactly one match. Zero or multiple matches throw.                                                                  |
| `show(png)`                     | Attach a PNG to the answer. Limit 8.                                                                                        |
| `tsdraft`                       | Use the library directly.                                                                                                   |

`check()` returns `{ ok, typescript, diagnostics }`. Each diagnostic has `severity`, `code` and
`message`. File diagnostics add `file`, `line` and `column`.

#### Results and limits

Read `ok` first. On success, `ok` is true and `value` holds the result. Look in `logs` for printed
text.

On failure, `ok` is false. Check `error.kind`, `message`, `line` and `column`. A failed program or
build sets `isError`.

Possible kinds are `SyntaxError`, `Uncaught`, `NotJSON`, `TooLarge`, `Timeout` and `Exit`.

| Limit                       | Behavior                                                                                                                |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| 40,000 JSON characters      | The server rejects larger results in full. The error describes the contents so you can return just the fields you need. |
| Two minutes per program     | Raise `timeout` to allow up to ten minutes.                                                                             |
| One minute for the compiler | The compiler stops sooner if the program ends.                                                                          |

Each program runs in its own process. When it answers, timers stop and its queued renders never
start. Globals do not carry over.

#### Return a picture and a summary

```js
const s = await render("plan.ts", { pngs: 1 });
show(s.outputs.layouts[0].png);
return s.drawing.layouts.map((l) => ({ name: l.name, scales: l.viewports.map((v) => v.ratio) }));
```

```js
edit({ file: "plan.ts", find: "d.circle([10, 5], 2)", replace: "d.circle([10, 5], 3)" });
const types = await check();
if (!types.ok) return types.diagnostics;
const s = await render("plan.ts", { pngs: 1 });
show(s.outputs.layouts[0]?.png ?? s.outputs.png);
// A diagnostic in a block has its bounds in the block's own coordinates, which no view draws.
for (const d of s.diagnostics.filter((d) => d.bounds && !d.block).slice(0, 3)) {
  const { min, max } = d.bounds;
  const view = [min[0] - 1, min[1] - 1, max[0] + 1, max[1] + 1];
  const close = await render("plan.ts", { view, layout: d.layout, pngs: 1 });
  show(close.outputs.view.png);
}
return brief(s);
```

The server runs one build at a time. Like `tsdraft dev`, it keeps a process waiting with the library
loaded between calls.

While [agent feedback](#agent-feedback) is on, the server lists a third tool, `feedback`, and its
instructions say when to call it.

### Load the drawing skill

The [MCP skills extension](https://modelcontextprotocol.io/extensions/skills/overview) exposes
`draw`. Its `SKILL.md` is [the guide](guide.md) with frontmatter. The other pages keep their
names, such as `dimensions.md`, so relative links work.

Clients that load server skills offer it alongside their own. For example, Claude Code calls it
`tsdraft:draw` if the server is named `tsdraft`.

| Client version                       | How to read the skill                                                 |
| ------------------------------------ | --------------------------------------------------------------------- |
| MCP 2026-07-28                       | Use the skills extension. This version has no `initialize`.           |
| 2025-11-25, 2025-06-18 or 2024-11-05 | Read the same files as resources starting at `skill://draw/SKILL.md`. |

## Agent feedback

**Feedback is off by default.** If enabled, agents can report confusing rules or messages,
misleading docs, missing capabilities, bugs and workarounds.

Only four fields can leave the machine. Reports exclude the agent's prose and information about
your firm, project and drawings. The built-in endpoint is not available yet, so reports currently
stay local.

### What leaves the machine

| Field     | What it is                                                                                 |
| --------- | ------------------------------------------------------------------------------------------ |
| `id`      | A new random UUID for each report, so reports cannot be tied to a machine or to each other |
| `kind`    | `bug`, `confusing`, `missing_capability`, `wrong_docs` or `other`                          |
| `subject` | A command, tool, library feature or `general`                                              |
| `tsdraft` | Version as `major.minor.patch`, such as `0.6.0`, without suffixes such as `-beta.1`        |

| Subject type | Values                                                              |
| ------------ | ------------------------------------------------------------------- |
| Command      | `render`, `dev`, `shows`, `write`, `mcp`, `feedback`                |
| Tool         | `execute`                                                           |
| Library      | `lint`, `toSVG`, `toDXF`, `standard`, `edit`, `read`, `measureText` |
| Other        | `general`                                                           |

A version must start with three numbers of at most three digits each. Otherwise, `tsdraft` is
`unknown`.

One function builds and validates these four fields. It rejects extra fields, unlisted kinds or
subjects and IDs that tsdraft didn't generate.

The command generates the ID at filing time and never posts saved copies.

The payload contains no stable ID, runtime, operating system, client, machine name or username. A
send has no cookie, authorization or header identifying the machine. The receiving server can see
the connection's IP address.

### What stays on the machine

The agent's `expected`, `actual` and `workaround` text stays local, exactly as written, up to 300
characters per field. The command drops any other fields the agent supplies.

Users can read the local copies. Maintainers can collect reports from their own machines.

The command saves `<id>.json` before sending. It uses `TSDRAFT_FEEDBACK_DIR` first, then
`$XDG_STATE_HOME/tsdraft/feedback`, then the platform default.

| Platform | Default folder                                   |
| -------- | ------------------------------------------------ |
| macOS    | `~/Library/Application Support/tsdraft/feedback` |
| Windows  | `%LOCALAPPDATA%\tsdraft\feedback`                |
| Other    | `~/.local/state/tsdraft/feedback`                |

Run `tsdraft feedback list` to list copies or `tsdraft feedback list --json` to see each one in
full.

Each copy records the time, whether the command or server filed it, and the `status`. A successful
send records `sent`. For `not sent` or `failed`, read `reason`.

### Modes

| Mode  | Command                                                                 | MCP server                                                                           |
| ----- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `off` | `tsdraft feedback` explains how to enable feedback and exits 1.         | The server loads no feedback code and omits the tool from its list and instructions. |
| `on`  | `tsdraft feedback` saves each report and tries to send its four fields. | The `feedback` tool does the same.                                                   |

Use `tsdraft feedback mode on` or `tsdraft feedback mode off`. These commands write
`feedback.json` to `$XDG_CONFIG_HOME/tsdraft` if set. Otherwise they use the platform default.

- macOS uses `~/Library/Application Support/tsdraft`.
- Windows uses `%APPDATA%\tsdraft`.
- Other platforms use `~/.config/tsdraft`.

`TSDRAFT_FEEDBACK=on` or `TSDRAFT_FEEDBACK=off` overrides the file. Other values count as off.

The server reads the mode at startup and rechecks the mode and opt-outs before posting. Switch it
off during a session to keep subsequent reports as `not sent`.

#### Opt-outs and limits

These conditions prevent sending. Reports still save locally.

- `DO_NOT_TRACK` has a value other than empty, `0` or `false`.
- `TSDRAFT_TELEMETRY=0`.
- The process runs in CI, for example with `CI` set to a value other than empty, `false` or `0`.

Each command run or server session can file up to three reports. The machine limit is about ten per
hour.

Timestamps stay in tsdraft's state folder under the user's home regardless of environment overrides.
Concurrent runs can exceed the hourly limit because tsdraft reads and replaces the file without
locking it.

### Sending

After saving, tsdraft attempts one JSON POST without retrying. Until the built-in endpoint exists,
the receipt says `not sent` and explains why.

For tests, `TSDRAFT_FEEDBACK_URL` accepts only `http://127.0.0.1` or `http://[::1]`, optionally
with a port and path. It refuses user information, queries, fragments, `localhost`, HTTPS and all
other addresses.

The request goes directly to that address with a ten-second timeout. It ignores proxies and
follows no redirects. A failed request records `failed` and the error in the saved copy.

```sh
tsdraft feedback mode on
tsdraft feedback --kind confusing --subject lint --expected "..." --actual "..."
tsdraft feedback list
```

## A closer look

Use `--view` to draw a smaller rectangle at full width. In a 1600 px preview of an ARCH D sheet, a
3/32 in note is only 4 px high.

For a diagnostic, start just outside its `bounds`. For a title block or notes, give the layout name
too.

```sh
tsdraft render plan.ts --view 20,30,80,70                  # model space, in drawing units
tsdraft render plan.ts --layout C-101 --view 29,0.5,35.5,3.5   # a sheet, in paper units
```

Use `x0,y0,x1,y1` from the lower-left to the upper-right corner. If the first number is negative,
write `--view=-5,0,10,10`.

| Input                    | Coordinates and contents                                                                                               |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `--view` alone           | Model space, in drawing units                                                                                          |
| `--view` with `--layout` | Sheet in paper units. Only the visible parts of viewports appear. Miss every viewport and you see only sheet entities. |
| Unknown layout           | Build fails with exit code 1.                                                                                          |

### Find the cropped output

Find the paths, `layout` and `box` in `outputs.view`. The only pictures are `<name>.view.svg` and
`<name>.view.png`, both without margins.

| Field                        | With `--view`                                                                                                     |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `outputs.view.png`           | If the rectangle is too thin for a PNG within 16 million pixels, expect `null`. Check `pngError` and use the SVG. |
| `outputs.svg`, `outputs.png` | `null`                                                                                                            |
| `outputs.layouts`            | Empty                                                                                                             |

See [picture cleanup](#find-the-current-pictures) for earlier files. A later run without `--view`
removes view files from the default `out/` folder.

The rest of the JSON, `--drawing-json` and `--dxf` still describe the whole drawing. In
`tsdraft dev`, pan and zoom instead of passing `--view`.

### Convert picture coordinates

`outputs.view.box` and diagnostic `bounds` stay in the original drawing coordinates or the
layout's paper units.

- A model SVG starts at `box.min`. For a drawing point `x,y`, use `x - box.min[0], y - box.min[1]`
  in the SVG.
- A sheet SVG keeps paper units. Inside a viewport, model space starts at the view's center.

### Fix a picture far from the origin

If lines shift or text overlaps in a small drawing with large coordinates, use `--view`. Current
versions draw each view from its own corner, so views and sheets work at any distance.

If the view also gets `picture-far-from-origin`, update the copy the drawing imports. Older versions
kept drawing coordinates even for a view.

The CLI and browser renderers use single precision. The gap between adjacent 32-bit numbers grows
with distance, reaching 1/16 at 1,000,000 and 4 near 37,000,000.

Whole model pictures keep the original coordinates. Large sites usually draw correctly even on state
plane coordinates.

To check whether the gap matters, compare it with the size of a PNG pixel.

1. Find the actual pixel width. This is `--width` unless the renderer narrowed a tall picture to
   stay within 16 million pixels.
2. Divide the picture width including its margin by the actual pixel width.
3. Expect a warning if the gap at the farthest coordinate exceeds half that pixel size.

| Drawing                        | Gap and pixel size in feet | Warning |
| ------------------------------ | -------------------------- | ------- |
| 10 ft at 900,000               | Gap 1/16, pixel 0.0065     | Yes     |
| 600 × 450 ft site at 1,300,000 | Gap 1/8, pixel 0.39        | No      |

## Images

Previews and PDFs read external images and underlay pictures once per build. `tsdraft dev`
rebuilds when an image, PDF or page picture changes.

### Raster images

Resolve each [image path](images.md#plotting) from the drawing file's folder using `\` or `/`. The
combined read limit is 1 GB per build.

For xrefs, resolve the xref path from the drawing, then its images from the xref's own folder.

| Symptom                                | What to check                            |
| -------------------------------------- | ---------------------------------------- |
| Frame and path with an `image` warning | File missing or neither PNG nor JPEG     |
| Same frame with an `image` error       | Pixel dimensions differ from the drawing |

### PDF underlays

Put `<file>.page<N>.png` beside the PDF. See [Plotting underlays](underlays.md#plotting).

| `underlay` diagnostic | What to check                                                                                                                |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Warning               | The preview marks a missing PDF or page picture. For a missing picture, run the warning's `pdftocairo` command to create it. |
| Error                 | `pageSize` differs from the PDF page size or the picture has the wrong aspect ratio.                                         |

## The JSON

Read `ok` first. If it is false, check `error` before trusting a picture. The preview can still
show an earlier build.

The full report follows `BuildState` in [`cli/src/state.ts`](../cli/src/state.ts). Its `schema` is 3
and increases when a field disappears or changes meaning. With `--brief`, use the
[shorter field list](#fields-in-the-brief).

### Identify a failed build

In this excerpt, build 4 failed at line 36. The preview still shows build 3.

```json
{
  "ok": false,
  "build": 4,
  "shownBuild": 3,
  "error": {
    "name": "SyntaxError",
    "message": "Expected ',', got ';'",
    "file": "/work/lot.ts",
    "line": 36,
    "column": 24
  }
}
```

### Find a field in a successful build

| What you need                             | Full report                                                                                                   |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Units and opposite corners of the drawing | `drawing.units`, `drawing.extents.min`, `drawing.extents.max`                                                 |
| Totals                                    | `drawing.counts` with `layers`, `entities`, `blocks`, `xrefs`, `layouts`, `errors` and `warnings`             |
| Layer settings                            | `drawing.layers`                                                                                              |
| Standard                                  | `drawing.standard` gives `id`, `version`, `hash` and `checked`. It is `null` if the file exports no standard. |
| Reusable geometry and placements          | [`drawing.blocks` and `drawing.inserts`](#blocks-and-inserts)                                                 |
| Measurements                              | [`drawing.dimensions`](#measurements)                                                                         |
| External references                       | [`drawing.xrefs`](#references-in-the-preview)                                                                 |
| Sheets, viewports and title blocks        | [`drawing.layouts`](#sheets-and-viewports)                                                                    |
| Model-space pictures                      | `outputs.svg` and `outputs.png`, even if the drawing has layouts                                              |
| Sheet pictures                            | [`outputs.layouts`](#sheet-pictures)                                                                          |
| What to fix                               | [`diagnostics`](#locate-a-diagnostic)                                                                         |

#### Blocks and inserts

`drawing.blocks` gives each block's name, entity count, attribute tags and number of inserts. Look
up a particular placement in `drawing.inserts`.

Each model-space insert has its `entity` index, `block`, `layer`, `id`, `at`, `scale`, `rotation`
and the value shown for each attribute. When `xref` is true, the insert places an external
reference.

#### Measurements

Look in `drawing.dimensions` for model space or a layout's `dimensions` for paper space.

| Field                            | How to read it                                                                                    |
| -------------------------------- | ------------------------------------------------------------------------------------------------- |
| `entity`, `id`, `layer`, `style` | Index, identifier, layer and dimension style                                                      |
| `kind`                           | `linear`, `aligned`, `radius`, `diameter`, `jogged-radius`, `angular`, `arc-length` or `ordinate` |
| `measurement`                    | Length in drawing units or an angular measurement in degrees                                      |
| `text`                           | String the leading CAD app draws                                                                  |

If the drawing does not define the dimension's style, both `measurement` and `text` are `null`.

### References in the preview

**`shown` describes the picture.** The command cannot verify that a supplied drawing matches the
file at `path` or what a CAD program will load.

Each entry in `drawing.xrefs` gives `name`, `path`, whether it is an attachment (`attach`) or
overlay, `inserts`, `shown`, `units` and nested `xrefs`.

| To show                             | Supply in your TypeScript file                                                  |
| ----------------------------------- | ------------------------------------------------------------------------------- |
| One reference called `BASE`         | `export const xrefs = { BASE: base }`                                           |
| `MODEL` and its attachment `SURVEY` | `export const xrefs = { MODEL: { drawing: model, xrefs: { SURVEY: survey } } }` |

The object maps names to a `Drawing` or to `{ drawing, xrefs }`. Each nested drawing loads its own
attachments and skips overlays.

`lint` warns when it skips a supplied nested overlay, circular reference or drawing beyond
`XREF_DEPTH` (16 drawings). The warning identifies the parent `xref`.

#### Why a reference is missing

1. Check `shown`. An unshown reference contributes neither a picture nor bounds to
   `drawing.extents`. Its nested `xrefs` list is empty.
2. Check `diagnostics`. The command runs `lint` at every depth it draws. Errors hide the reference,
   set `shown` to false and count in `counts.errors`.
3. Check `units`. It is `null` when no drawing was shown. For different units, each insert needs a
   scale factor to convert between them.

Each diagnostic gives the parent `xref` and names the chain in its message.

**Title block exception.** If a checked, error-free standard specifies a title block border, you can
omit the drawing for its xref. The picture then uses the title block's `preview` and sets `shown` to
true.

At the top level, `inserts` counts placements in model space, blocks and layouts. Inside a shown
reference it counts only placements reachable from model space, directly or through blocks. A CAD
program draws only those placements.

### Sheets and viewports

Each entry in `drawing.layouts` gives `name`, `paper`, `paperUnits`, `width`, `height`,
`plotStyle`, the count of sheet `entities` and the viewports.

| Viewport field          | What to check                                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------- |
| `id`, `layer`, `border` | Which viewport this is and whether its frame plots                                          |
| `rectangle`             | Where it sits on the sheet                                                                  |
| `ratio`, `center`       | Scale and center of the model view                                                          |
| `shows`                 | Model-space box inside the frame. Compare with `drawing.extents` to find what gets clipped. |
| `view`                  | The view ID for a viewport showing a named view under a standard                            |

To read a title block, find its insert in the layout's `inserts` and look up each tag in
`attributes`. The structure matches `drawing.inserts`, but `entity` counts within the sheet and
`at` uses paper units.

#### Sheet pictures

Look up a sheet by `name` in `outputs.layouts`. `render` writes `<name>.layout-<layout>.svg` and
`.png` beside the other pictures, replacing forbidden filename characters with `_`.

If a PNG is missing, `pngError` says why. Otherwise it is `null`. `tsdraft dev` opens the first
layout, with tabs for each layout and model space.

Sheet pictures use paper units and plotted lineweights. Only when the default pen would be narrower
than one pixel does the PNG widen all lines proportionally.

A layout with a lint error still draws if readable, just like model space. For exceptions, inspect
`item` and `drawing.omitted`.

### Find open space on a sheet

If the layout has a PNG, use `outputs.layouts[].coverage` to find areas worth inspecting. It
estimates how much paper contains ink.

Fine lines and small gaps can change with PNG width. Missing references may leave space that the
finished plot will fill.

| Field             | What it measures                                                  |
| ----------------- | ----------------------------------------------------------------- |
| `columns`, `rows` | A grid of nearly square cells, up to 48 on the long side          |
| `occupiedPercent` | Share of cells touched by ink, including borders and title blocks |
| `empty`           | Up to three clear rectangles, largest first                       |

One pixel with any red, green or blue value below 245 marks a cell occupied. A line crossing it
counts as much as a solid fill.

For each clear rectangle, `min` and `max` are corners in paper units from the lower left.
`percent` is its share of the whole sheet. For example,
`{"min":[18,0],"max":[36,24],"percent":50}` is the right half of an ARCH D sheet.

Each choice takes the largest rectangle without reusing cells already taken. It covers at least 3%
of the sheet and spans three cells in each direction, or the whole span when fewer are available.

### Locate a diagnostic

`diagnostics` starts with the results of `lint`, errors first. Each has a `rule`, `severity` and
`message`. A layer issue names its `layer`.

| Where the problem is | How to interpret it                                                                                |
| -------------------- | -------------------------------------------------------------------------------------------------- |
| Model space          | `entity` is the index. Check `kind`, `layer`, optional `id` and the `bounds` box in drawing units. |
| Inside a block       | `block` identifies it. Both the `entity` index and `bounds` are local to that block.               |
| On a sheet           | `layout` identifies the sheet. Read its `entity` or `viewport` index and `bounds` in paper units.  |

For a drawing script, look for `call`. Its absolute path, line and column point to the code that
drew the entity. The command enables `recordCalls` automatically.

#### Standards and picture warnings

When the file exports `standard`, `lint` applies [its rules](rules.md#a-drawings-standard). An
error exits 2. These additional warnings do not change the exit code.

- `standard-unchecked` means the imported library predates `defineStandard`. The drawing was never
  checked against the exported standard. Look for `drawing.standard.checked` set to false.
- `picture-far-from-origin` warns that a small model can appear misplaced. Try
  [`--view`](#a-closer-look) with the warning's `bounds`.

For a whole picture, `bounds` gives the model extents. For a view, it gives the requested rectangle.
Only [older libraries using drawing coordinates for views](#fix-a-picture-far-from-the-origin) warn
on a view.

#### Text and leader warnings

After lint, `inspectText` checks the plotted text. See [Text](text.md#text-as-it-plots) for each
rule.

| What to inspect         | Rules                                                                                     |
| ----------------------- | ----------------------------------------------------------------------------------------- |
| Printed height          | `text-too-small` for scripts without a standard. Under a standard, `lint` checks heights. |
| Text collisions and fit | `text-overlaps-text`, `text-leaves-boundary`, `text-off-paper`, `text-over-linework`      |
| Leaders                 | `text-crossed-by-leader`, `leader-crosses-leader`, `leader-tip-off-target`                |

On scripts and edits, an arrow should land within 0.05 in on paper of visible geometry. For a
particular target, pass `target` to `d.leader`. Use an ID within the drawing or a handle in a file
you edit or draw over.

The check needs a viewport showing the model tip, a model ratio or a tip in paper space.

#### Check an edit's plot style

[`edit-addition-layer`](editing.md#will-the-addition-plot-too-lightly) flags additions that would
be too faint on paper or explains why the plot style table could not be checked.

For each layout, the command looks up the `.ctb` filename without regard to case. Put the table
beside the drawing first, or at the project root. Otherwise use a single file with that name in
the project.

The search descends four levels from both locations, skipping hidden folders, links and
`node_modules`. It inspects up to 4,096 entries and reads at most 1 MiB per file and 16 MiB in
total.

#### Locate a text collision

Text warnings count toward `drawing.counts.warnings` and leave the exit code unchanged. A library
from before `inspectText` supplies none.

| Field                     | How to find the objects                                                                                                              |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `bounds`                  | Box of the rotated, justified text as plotted, or both texts in an overlap. Use model coordinates unless a `layout` names the sheet. |
| `entity`, `kind`, `layer` | Index in that space, type and layer of the object drawing the text                                                                   |
| `attribute`               | Attribute tag when applicable. For block text, `entity` names the insert and `block` is unset, so placements stay distinct.          |
| `other`                   | The other text, the closed polyline the text leaves or the leader that crosses it, using the same fields                             |
| `viewport`                | For a paper multileader over model text or linework, the warning names the leader and the viewport showing the model entity.         |

For edits, `inspectReadText` identifies objects by `handle`. It checks new or moved text against the
original and the edit, ignoring collisions entirely within the original.

It also reports added leaders through existing text and crossing leaders when at least one belongs
to the edit.

The edit checks [new text height](text.md#text-as-it-plots) on paper, in every viewport showing it
and at the edit's `ratio` if supplied.

| Change                                           | Size warning              |
| ------------------------------------------------ | ------------------------- |
| Add text below 3/32 in                           | `text-too-small`          |
| Add a note smaller than the usual existing notes | `text-smaller-than-notes` |
| Move an existing note                            | None                      |

#### Check clearance at plot scale

In an edit, set `ratio` on the source. For example, 240 means 1 in = 20 ft. Using the file's
units, `inspectReadText` applies [paper clearances](text.md#clear-on-paper-under-a-plot-scale) in
model space.

Keep added or moved text and leaders 1/32 in clear on paper. Warnings give the shortfall on paper.
The check counts leaders crossing by more than 1/64 in.

Only edits with `ratio` get `text-over-linework`. The check includes the edit's own linework.

In the original file, it checks lines, polylines, arcs, circles, splines, ellipses, dimension lines
and inserted symbols. Masks hide nothing from the check.

For a drawing script, supply the scale and background file as `render` flags. These affect the
checks and leave the exit code unchanged.

```sh
tsdraft render plan.ts --ratio 480 --over inputs/survey.dxf --over-skip TOPO-1FT,TOPO-5FT \
  --leader-layers C-SSWR-LEAD
```

On a drawing or a reopened DXF, `--ratio` also reports `text-over-linework` for a model-space line
or polyline through a dimension figure. Break the stroke around the figure to clear it.

| Option            | What the check sees                                                                                                |
| ----------------- | ------------------------------------------------------------------------------------------------------------------ |
| `--ratio`         | The `fromPaper` ratio in drawing units, such as 480 for 1 in = 40 ft. Model text needs 1/32 in of paper clearance. |
| `--over`          | Text and leaders in a separate background DXF, such as a survey. With `--ratio`, also linework and symbols.        |
| `--over-skip`     | Comma-separated background layers to ignore entirely, such as contours                                             |
| `--leader-layers` | Drawing layers whose lines and open, unbulged polylines of up to 64 points count as leaders                        |

A background never warns about collisions with itself. `overHandle` replaces `other` to identify a
background entity. A warning for a drawing leader near background text identifies the line that
starts the leader.

The check chains segments where exactly two ends meet. Its note is the nearest text or paragraph
within one text height of an end. It warns for proximity to other text (`text-crossed-by-leader`)
and crossings with another leader.

**If checks are missing**, look for `text-check-capped`. An unreadable background or a ratio
refused by `inspectText` gives one warning with the reason and no text warnings. An older imported
library gives a warning for each unsupported `--over` or `--leader-layers` option.

The background and leader-layer flags have no effect for an edit, DXF or DWG.

#### Dimension and intent warnings

These checks run after text inspection. They add to `drawing.counts.warnings` without changing the
exit code.

**Dimensions.** [`inspectDimensions`](dimensions.md#a-dimension-that-measures-blank-paper) reports
`dimension-off-geometry`, `dimension-check-capped` or `dimension-not-judged`.

- Find the dimension by `entity` in its space, with `kind`, `layer`, `id` and `call`.
- Look at `point` for the field that missed its target and `at` for its location. `bounds`
  encloses the points with extra space in picture coordinates.
- For edits, `inspectReadDimensions` checks only added or moved dimensions and identifies them by
  `handle`.
- A raw DXF or DWG gets no dimension warnings. Neither does a drawing using a library from before
  `inspectDimensions`.

**Intent.** If the file exports `intent`, [`checkIntent`](intent.md) can report
`footprint-in-setback`, `footprint-off-property` or `intent-unchecked`. A missing or throwing
`checkIntent` gives one `intent-unchecked` warning with the reason.

| Field                          | Meaning for an intent warning                                                                            |
| ------------------------------ | -------------------------------------------------------------------------------------------------------- |
| `entity`                       | Model-space index of the footprint or entity named by the ID. Includes `kind`, `layer`, `id` and `call`. |
| `other`                        | Property line                                                                                            |
| `item`                         | Path in the intent, such as `setbacks[0]`. A lint error uses a path in the drawing instead.              |
| `bounds`                       | Footprint warning box in drawing units                                                                   |
| `side`, `required`, `provided` | Side and clearances for `footprint-in-setback`                                                           |

### Find missing geometry

Use `item` to locate the object containing an unknown entity kind or a field of the wrong type. An
empty slot points to the whole list.

Look for `item` on layouts with paper outside `PAPERS` and viewports whose size or ratio leaves them
without a view.

| Path                                                              | Where to look                    |
| ----------------------------------------------------------------- | -------------------------------- |
| `entities[3]`                                                     | Model-space entity               |
| `blocks[0]`, `blocks[0].attributes[1]`                            | Block or one of its attributes   |
| `layouts[0]`, `layouts[0].viewports[1]`, `layouts[0].entities[2]` | Layout, viewport or sheet entity |
| `xrefs`                                                           | Entire reference list            |

If the command cannot draw an item, it tries to draw the rest. Check `drawing.omitted` for missing
paths. If `omitted` is absent, nothing was omitted.

Omissions affect pictures, `drawing.extents` and the lists of layers, blocks, inserts, dimensions,
xrefs and layouts. **`drawing.counts` still counts the original drawing.**

| Omission                                       | Effect                                                                                                                 |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Unreadable layout                              | Its picture disappears from `outputs.layouts`.                                                                         |
| Unreadable viewport or entity                  | Only that item drops out. Other entities keep their indexes.                                                           |
| Entity omitted alone or with its block or list | Its diagnostic lacks `kind`, `layer` and `bounds`. Other entity diagnostics include all three, with or without `item`. |

If the rest cannot be drawn, `ok` is false, `drawing` is `null` and `diagnostics` contains the
lint findings. The command exits 2.

### Trace a warning to the source

This example identifies the line named `walk`. Its two corners are identical. Open the path and
line in `call`.

```json
{
  "rule": "zero-length",
  "severity": "warning",
  "message": "line #1: the line has no length",
  "entity": 1,
  "id": "walk",
  "call": { "file": "/home/you/site/lot.ts", "line": 31, "column": 5 },
  "kind": "line",
  "layer": "C-PAVE",
  "bounds": { "min": [30, 40], "max": [30, 40] }
}
```

When a builder call breaks a rule, the build fails, and `diagnostics` holds that one problem with
its `rule` and the `call` that threw.

`error.file` and `error.line` point to the innermost line of project code in the stack. If a helper
threw, open its line. If tsdraft threw, open your call.

A diagnostic's `call` points directly to the builder method call, even inside a helper or package
outside your project.

### Read an edit report

For an edit file, start with `edit.applied`. A mismatch between the expected `sha256` and the
file's current digest (`read`) leaves the edit unapplied. Both counts are then zero.

| Field under `edit` | Meaning                                                                                                             |
| ------------------ | ------------------------------------------------------------------------------------------------------------------- |
| `source`, `name`   | Original file and edit name                                                                                         |
| `erased`           | Original top-level model or sheet entities removed                                                                  |
| `moved`            | Original entities moved, stretched or otherwise changed. Changing seven strings counts as 7 even if nothing moves.  |
| `statements`       | Each operation's `kind`, originating `call`, affected `handles` and `box` in model space and on sheets in `layouts` |

Use `box` with `--view`. For a move it covers the old and new positions. For a change it describes
the original entity.

The [change picture](#read-the-change-picture) marks previous positions only for entities visible
before the edit. An entity on an off layer gets no mark.

`lintEdit` rules start with `edit-`. Look for `statement`, `call`, `handle` and `bounds` where the
entity draws.

Changing an xref path produces no picture in `outputs.changes`. Other drawing files have no `edit`
and `outputs.changes` is `null`.

### Track a preview build

Each `tsdraft dev` restart changes `session`. Read `pending` for the queued or running build number.
A value of `null` means the state is current.

## The loop without MCP

Use this sequence from the shell. With MCP, use the [agent loop](guide.md#the-loop).

1. Record `build` and `session` from the last state.
2. Save the drawing file or an import.
3. Fetch `/state.json?after=<build>&session=<session>` from `tsdraft dev`. Wait for a build
   started after the save to finish with no other build due.
4. If `ok` is false, fix `error.file` at `error.line`. Work through `diagnostics`, errors first.
   For `text-` warnings, inspect each `bounds` with `tsdraft render --view`.
5. Open `outputs.png` and check the drawing by eye. Its URL names the session and build. A
   mismatched picture is refused, including after a restart. Repeat from step 1.

### If the preview still shows an old build

A plain `/state.json` request can return the previous build with `pending` set just after a save.
Use `?after=` to wait for the build timeout plus 5 seconds. Set `&timeout=<ms>` to change that
wait, up to 120 seconds.

| HTTP 202 with   | Next action                                                                                                     |
| --------------- | --------------------------------------------------------------------------------------------------------------- |
| `pending` set   | A build is due or running. Ask again.                                                                           |
| `pending: null` | The server saw no watched change. Check for a file read with `fs` or an installed package under `node_modules`. |

### If no preview server is running

Run `tsdraft render`. Use `--brief` for `error.at`, each diagnostic's `at` and the PNG paths in
`pictures`. Add `--check` for `tsc --noEmit` and `--dxf <path>` to write a DXF or an edited DXF
copy in the same run.

## Supplying a project's fonts

If tsdraft lacks a text style's font, put its regular `.ttf` or `.otf` file in the project's
`fonts/` folder. Keep the filename the style names, such as `notes.ttf`.

The command uses the first usable regular file for a family, searching in this order.

1. The project's `fonts/` folder.
2. The [standard](standard.md#the-document)'s `fontFiles`, in order.
3. `TSDRAFT_FONTS`, a file or folder, or a list of them separated as for `PATH`.

A drawing script exports `standard`. An edit passes it to `editDrawing` in the source options. For
multiple edits, their standards' files apply to the whole job in edit order.

For example, keep the office's fonts under `assets/lettering/` and name the regular face in the
standard.

```ts
import { BUILT_IN_STANDARD, defineStandard } from "tsdraft";

export const standard = defineStandard({
  id: "office",
  version: "1",
  extends: BUILT_IN_STANDARD,
  fontFiles: ["assets/lettering/notes.ttf"],
});
```

`render`, `dev` and `write` use these font measurements to place labels, wrap paragraphs and
position multileader notes in the file's style. The drawing retains only the style name.

A changed sheet's PNG and PDF use the same files. The PDF embeds only the glyphs it needs. Use files
licensed for embedding and subsetting.

| Folder search        | Limit                                                                                                                                     |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Depth and size       | Four folder levels, 4,096 entries and 64 MiB of font data                                                                                 |
| Files                | Regular `.ttf` and `.otf` files only. The command skips links, collections, variable fonts and files that forbid embedding or subsetting. |
| Outlines             | TrueType only, read from the file's bytes. The command skips a PostScript (CFF) font, which the leading CAD app cannot use.               |
| Paths in the drawing | The command never uses them to open fonts.                                                                                                |

Check `pngFonts` and `pdfFonts` for the faces used. See
[text measurements](text.md#using-a-truetype-file) for what still needs a substitute.

## Fonts in a PNG

`toSVG` sets the font family from the text style and preserves the plotted length with any typeface.
A browser uses that font if available.

The PNG renderer never asks the system for a font by name. At startup it searches the machine's font
folders once for each TrueType font's own file, such as `arial.ttf`.

It accepts a file only if the family name inside matches. It can also use a substitute with the same
width for each letter.

| Font            | Width-compatible substitute |
| --------------- | --------------------------- |
| Arial           | Liberation Sans             |
| Times New Roman | Liberation Serif            |
| Courier New     | Liberation Mono             |

For bold paragraph runs, the renderer looks beside the regular file for the bold file named by
`FONTS`, such as `arialbd.ttf`, or `LiberationSans-Bold.ttf`. The PDF embeds the bold file too.

For SHX or a TrueType font with neither file available, the renderer uses its own JetBrains Mono.

The PNG preserves the plotted start, end, spaces and capital height. The renderer reads the
typeface's cap height from its file and scales each text accordingly. If a note runs past a line
in the PNG, it also runs past it on paper.

A substitute can change individual letter shapes and shift a letter within the text by a fraction
of a character.

Check `outputs.pngFonts` for model space. Each entry in `outputs.layouts` and the cropped picture in
`outputs.view` have their own `pngFonts`.

```json
"pngFonts": [
  { "font": "Arial", "face": "Liberation Sans" },
  { "font": "romans.shx", "face": "JetBrains Mono" }
]
```

| Field  | Meaning                                                                                 |
| ------ | --------------------------------------------------------------------------------------- |
| `font` | Font named by a text style in the drawing or a supplied xref drawing                    |
| `face` | Family name the PNG uses, from the font files supplied to the renderer for this picture |

If `toSVG` assigns two SHX fonts to one family, `pngFonts` lists both when either appears.

## Without the PNG renderer

Check `outputs.pngError` for the reason. It gives the install command if the renderer is missing, or
explains that the installed package has no build that loads on this platform.

Run `npm i -D @resvg/resvg-js` in the project to add the renderer. npm normally installs it unless
you use `--omit=optional` or the platform lacks a build.

The optional renderer `@resvg/resvg-js` is tsdraft's only dependency. Only the command and `toPNG`
from `tsdraft/png` load it. The library itself never does.

Without the renderer, `render` and `dev` report `"png": null` in `outputs` and print the reason to
standard error.

| Caller           | Result                                                                                                              |
| ---------------- | ------------------------------------------------------------------------------------------------------------------- |
| `tsdraft render` | Writes SVG and prints JSON. If the drawing built, `ok` stays true and the drawing determines the exit code, 0 or 2. |
| `tsdraft dev`    | Reports the problem at startup and serves the page, state and SVG. `/drawing.png` returns 501 with the reason.      |
| `toPNG`          | Rejects with `PngUnavailable` and the reason as its message.                                                        |

With a working renderer, `pngError` is `null`. A file write failure, such as an unwritable folder,
sets `ok` to false and `error.name` to `Output`. The command exits 1.

## When the renderer stops on a picture

A renderer fault ends only the renderer process. The command starts that process and `tsdraft dev`
keeps it between pictures.

The renderer has a 4096 MB heap limit and two minutes per picture. A timeout ends the process. On
Linux, low memory makes the kernel stop the renderer before the command.

| Caller                     | Effect of a stopped renderer                                                                                             |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `tsdraft render`           | Sets `png: null` for that picture and keeps the SVG, other pictures, diagnostics and exit code.                          |
| `tsdraft dev`              | Returns 500 with the reason for that picture's `/drawing.png`. A new process draws the next picture.                     |
| `toPNG` from `tsdraft/png` | Also uses a separate process. Rejects with `RendererCrashed` for that picture and starts a new process on the next call. |

For model space, read `outputs.pngError`. For a sheet, find `pngError` in `outputs.layouts`.
`render` also prints the stoppage or refusal reason to standard error.

If the renderer cannot start at all, each picture has a `pngError` explaining why. The same behavior
applies.

## Which copy of the library builds a drawing

The copy of tsdraft that your drawing imports checks and draws it. In a project install, that copy
also supplies the command.

Even a global command uses the project's imported copy for `lint` and `toSVG`, so the project's
version sets the rules. If Node cannot resolve an explicit `tsdraft` import, the build fails.

The command checks the drawing file's direct imports in two passes.

1. Look for the entry of a package named `tsdraft`, imported by name, as source or through an alias.
   By name, this resolves in the project's `node_modules`.
2. Otherwise, look for an import exporting all four of `createDrawing`, `lint`, `toSVG` and `toDXF`.

The second pass finds a renamed copy such as `./source/index.js` or a kit that re-exports the
library. Exporting just `lint` or `toSVG` doesn't qualify.

A package that loads its own copy first doesn't win on that basis. If neither pass finds a direct
import, the command tries these copies in order.

1. The only copy the build loaded, for example through a helper that built the drawing.
2. The project's copy, as an import by name would resolve it, when the build loaded several copies
   or none.
3. The first copy loaded, if the build loaded several and the project has none.
4. The library installed with the command.

## Writing an edited copy

`tsdraft write <edit file>...` checks each planned change and writes the edited copies only when
the job passes.

**Use `--in-place` only to replace the originals.** It keeps the prior files as `<name>.bak` and
writes every file of the job or none.

Other options are `--out <dir>`, `--root <dir>`, `--reader <package>` and `--timeout <ms>`. A flag
from another command exits 64. See [Writing an edit](editing.md#tsdraft-write) for destinations and
limits.

- Check each file's `diagnostics` for `lintEdit` results, errors first. Errors block the write.
  Warnings leave the exit code unchanged.
- Inspect the last check's `sheets` list. For each changed picture, it writes a PNG and PDF beside
  the copies.
- Other formats use the editor named by the reader package selected below, if it provides one.

If a sheet shows a workbook, inspect each edit's [`workbooks`](editing.md#workbook-review) in the
JSON. A workbook may need a new paste even if the sheet picture stayed the same.

Check for unanswered frames. Use each stale frame's labelled PNG and note to update the sheet.

## Reading drawing files

| Format | Reader                                                                          |
| ------ | ------------------------------------------------------------------------------- |
| DXF    | Always the built-in `readDXF`                                                   |
| DWG    | An installed reader when available, otherwise [`readDWG`](reading.md#dwg)       |
| Other  | Install a [reader package](reading.md#readers-of-other-formats) for the format. |

With tsdraft alone, you can query, preview and edit a DWG offline. `tsdraft write` edits it with
the core's editor, or with the editor of the installed package that reads it.

### Which reader

Use `--reader <package or folder>` to select a reader. Node resolves package names from the project.
Without a project, as with a global install, use a folder path.

The package must support the requested format, including DWG. For the DXF exception, see
[Reading drawing files](#reading-drawing-files).

#### Automatic selection

The command never searches an input file's folder just because that file lives there. It checks
two locations in order.

##### Search the project

1. Walk up from the working folder to the nearest `package.json` listing `tsdraft` in `dependencies`
   or `devDependencies`. Skip folders inside paths the command must read.
2. Check where Node resolves `tsdraft`. If the real path differs from the running copy or resolution
   fails, the project search ends with no project.
3. Check dependencies and dev dependencies for readers that name the extension and provide a module
   inside the package.

In a pnpm or npm workspace, the project is the workspace package.

##### Search beside the running library

If no project reader handles the extension, the command checks packages listed in two places.

- The folder that ended the first search.
- The project where the running tsdraft is installed.

Node resolves from the running package's own folder, following links.

For an unscoped name, the command can also try a same-named sibling folder, as in a workspace. It
must meet all these conditions.

- Its real path is directly under the parent of the running tsdraft and outside the input paths.
- Its `package.json` has the expected name.
- Its own `tsdraft` resolves to the running copy.

This can find a reader beside the running copy even when the first search found a different
tsdraft. The command consults only the manifests on the two upward walks, the packages they list
and the explicit `--reader`.

#### Resolve a missing or ambiguous reader

| Result                  | Next step                                                                                           |
| ----------------------- | --------------------------------------------------------------------------------------------------- |
| One match               | The first location with a reader wins.                                                              |
| Several in one location | Choose one with `--reader`. The message names them and includes folders for matches beside tsdraft. |
| No match for DWG        | Use the built-in reader.                                                                            |
| Other unknown extension | The message lists the places searched. Supply `--reader`.                                           |

When a file is skipped, `shows` gives the reason, including load failures. It exits 1 for the
requested file and 0 for a skipped xref alone. For a missing direct xref of the host, inspect the
picture warning.

The command does not generally determine which tsdraft a selected reader would import. The reading
process can access the running package, the reader and its link to that package. See
[What the limits do not enforce](#what-the-limits-do-not-enforce).

Each file read gives the reader's package name and version, or tsdraft's for a built-in read.

### The limits of a read

Each file gets a separate Node process that ends after answering. At most two run at once.

| Input              | What the process receives                                                           |
| ------------------ | ----------------------------------------------------------------------------------- |
| File               | Bytes on standard input and the filename without its folder path                    |
| Environment        | Only `PATH`, `PATHEXT`, `SYSTEMROOT`, `WINDIR`, `TZ`, `LANG`, `LANGUAGE` and `LC_*` |
| Excluded variables | Tokens, keys, proxies and `NODE_OPTIONS`                                            |

| Limit                                         | Default |
| --------------------------------------------- | ------- |
| The file's size, checked before it is read    | 1 GB    |
| The process's heap, as `--max-old-space-size` | 2048 MB |
| The time until it answers                     | 120 s   |
| The size of its answer, as JSON               | 128 MB  |

Where available, `prlimit --core=1:1 --cpu=<seconds> --` prevents core dumps and stops a lost reader
after its time limit plus 30 seconds of CPU.

Without `prlimit`, as on macOS, you may need to stop a looping reader manually. On SIGINT or
SIGTERM, the command ends its readers first.

Returned objects lack a prototype, like the maps from `readDXF`. The command validates plain data
with `checkDrawingRead` and compares `bytes` and `sha256` with the file.

A limit violation, thrown error, terminated process or malformed response skips the file. The
command gives a reason and continues with the next file.

### The read cache

A read is reused for the same file SHA-256, reader and version, tsdraft version and requested
contents.

| Cache  | Where and how long                                                                                                              |
| ------ | ------------------------------------------------------------------------------------------------------------------------------- |
| Memory | Until the command ends                                                                                                          |
| Disk   | `node_modules/.cache/tsdraft/reads` in the project, otherwise the user's cache. Keeps up to 64 recently used reads within 2 GB. |

A second command can use the disk copy. A change in file size, time or inode triggers hashing
again. A save within two seconds of a read also triggers it, since a clock tick may hide the
change.

To detect local patches and linked packages, the cache compares code file sizes and times too.

- For a reader it checks the reader folder, excluding dependencies.
- For tsdraft it checks the built library and CLI, `package.json` and standard files.

Cached answers receive the same `checkDrawingRead`, size and hash checks. A failing entry is
removed and the file is read again.

### What the limits do not enforce

The heap limit covers JavaScript allocations only. Native allocations fall outside it. Where
available, Node's permission model restricts reads to the tsdraft and reader packages.

| Node   | The reading process may not                                                                  |
| ------ | -------------------------------------------------------------------------------------------- |
| 22, 24 | write a file, start a process or a worker, load a native addon, or read outside the packages |
| 26     | do any of those, or reach the network                                                        |

**Install only trusted readers.** The command uses readers declared by project dependencies
without asking. On Node 22 and 24, a reader can send data over the network. Node's permissions
help limit mistakes in trusted code.

Readers should bundle dependencies. They can import only their own files and tsdraft. If a reader
fails to load, use the path in the error to check its installation.

| Message                                                                                                                     | What to inspect                                                            |
| --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| “the reader could not be loaded: it was denied reading `<path>`, which is outside its own folder and the running tsdraft's” | A required file or an intermediate link leads outside the allowed folders. |
| “Link the reader's tsdraft directly to the running tsdraft's folder”                                                        | The denied path is in `node_modules/tsdraft`. Check that link.             |
| Other load failure                                                                                                          | Node's message gives the cause, including a denied write.                  |

## Speed

In a repository checkout, run `pnpm bench` to measure time from writing a file to receiving the
server's `build` event with the new SVG. This excludes browser painting time. The benchmark also
prints a breakdown of build time.

### Why a second build can be faster

Each build gets a separate process. While waiting for a save, `tsdraft dev` keeps two ready.

- The first loads the usual library and exercises two small drawings, including one using
  `defineStandard` with the built-in standard. It has not read your drawing yet.
- The second starts without preloading code.

On save, the command checks that the preloaded library files still match the copies on disk. If
they do, only your file and its imports need to run. A library change or a drawing that imports
another copy always selects a process with nothing preloaded.

The two waiting processes hold about 180 MB between them, as `ps` counts it, for as long as
`tsdraft dev` runs.

### Interpret the timings

`pnpm bench` reports load average and core count for each drawing. When load is at most half the
core count, expect both pictures of `examples/site-plan.ts` within these targets.

| Save pattern                     | Target            |
| -------------------------------- | ----------------- |
| Spaced apart                     | Well under 100 ms |
| Immediately after the last build | Under 150 ms      |

On a busy 16-core machine, spaced saves took 85–90 ms for the sheet, short of the first goal.
Back-to-back saves stayed under 150 ms.

Each row compares a waiting process with the library loaded against a fresh process at the same
load.

| Drawing and load average                  | Preloaded    | Fresh        |
| ----------------------------------------- | ------------ | ------------ |
| Sheet, spaced saves, 13 to 15             | 90 ms        | 181 ms       |
| Sheet, back to back, 13 to 15             | 126 ms       | 167 ms       |
| `examples/lot.ts`, spaced saves, 13 to 15 | 38 ms        | 87 ms        |
| Sheet, spaced saves, about 9              | 85 ms        | 181 ms       |
| Sheet, back to back, about 9              | 104 ms       | 165 ms       |
| `examples/lot.ts`, spaced saves, about 9  | 36 ms        | 83 ms        |
| 3,000 entities, load 9                    | About 165 ms | About 190 ms |

For 3,000 entities, drawing takes most of the time. Use the fresh column for the first build, the
first after a library change and every build with another copy of tsdraft.

`render` builds once, in a new process, and takes about 330 ms from start to exit on
`examples/lot.ts`, PNG included.

The benchmark's generated drawing takes longer than the 3,000-entity example. It has 5,000 entities,
a fifth of them texts.

Read `timings` in the JSON for the build breakdown. The `inspect` check of plotted text takes about
as long as `lint`. With an `intent` export, `intent` gives the time spent checking it.
