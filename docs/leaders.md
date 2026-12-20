# Leaders

Use `d.leader` to point a note at one or more features. The arrow tips go in `to`. The shafts meet
at `at`, where a short horizontal line called the landing leads to the note.

Use R2018 to keep each note editable as one CAD multileader. The first note below points to one
wall. The second shares a note between two arrows.

```ts
const d = createDrawing({ units: "ft" });
d.layer("A-WALL", { color: 7 });
d.layer("A-ANNO-NOTE", { color: 2, lineweight: 0.18 });
d.textStyle({ name: "NOTES", font: "Arial" });

d.leaderStyle({
  name: "NOTE-10",
  textStyle: "NOTES",
  textHeight: 3 / 32,
  arrowSize: 1 / 8,
  landing: 1 / 8,
  gap: 1 / 16,
  scale: fromPaper(1, "in", { ratio: 120, units: "ft" }),
});

d.layer("A-WALL", {}, () => d.rect([0, 0], 52, 30));
d.layer("A-ANNO-NOTE", {}, () => {
  d.leader("WALL", { style: "NOTE-10", at: [62, 38], to: [52, 26] });
  d.leader(["EXISTING", "WALLS TO", "REMAIN"], {
    style: "NOTE-10",
    at: [-10, 40],
    to: [
      [0, 24],
      [12, 30],
    ],
  });
});
```

## A leader style

Define each leader style once with `d.leaderStyle(definition)`. Give it a unique name before drawing
any leader that uses it. Every leader names a style.

| Field                | What it sets                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------- |
| `name`               | The style's name, held to the rules of a dimension style's name.                                  |
| `textStyle`          | The text style of the note. `"Standard"` unless given.                                            |
| `textHeight`         | The height of the note's capitals. Greater than 0.                                                |
| `arrowhead`          | `"closed-filled"`, the default, `"open"`, `"dot"` or `"none"`. `LEADER_ARROWHEADS` lists them.    |
| `arrowSize`          | The length of an arrowhead. 0 draws none.                                                         |
| `landing`            | The length of the level line from where the shafts meet toward the note. 0 draws none.            |
| `gap`                | The gap between the end of the landing and the note.                                              |
| `attachment`         | Where the landing meets the side of the note: one of `LEADER_ATTACHMENTS`, below.                 |
| `direction`          | `"horizontal"`, the default, or `"vertical"`: the landing meets the note's top or bottom.         |
| `verticalAttachment` | Where it meets a note above or below: `"center"`, the default, or `"line"`, with a line under it. |
| `frame`              | `true` for a frame around each note, one gap outside it. `false` unless given.                    |
| `shaft`              | `"straight"`, the default, or `"curved"`: each shaft a curve through its points.                  |
| `block`              | A block of the drawing its leaders hold in place of a note.                                       |
| `blockConnection`    | How the block meets the landing: `"extents"`, the default, or `"insertion"`.                      |
| `blockScale`         | What the block is scaled by, times `scale`. 1 unless given.                                       |
| `alignSpace`         | The spacing CAD's MLEADERALIGN offers, times `scale`. 0.18 unless given.                          |
| `breakGap`           | The size of a break CAD's DIMBREAK makes, times `scale`. 0.125 unless given.                      |
| `textColor`          | `"ByBlock"`, the default, or `"ByLayer"`: the note of a leader drawn in CAD.                      |
| `lineColor`          | The same for the shafts and landing.                                                              |
| `lineweight`         | The shafts' lineweight in millimetres, `"ByLayer"` or `"ByBlock"`, the default.                   |
| `asStandard`         | `true` gives CAD's own `Standard` style this style's values. One style at most.                   |
| `scale`              | What every size above is multiplied by. 1 unless given.                                           |

A leader tsdraft draws keeps its own colors and lineweight, ByBlock, whatever its style gives.

### Attach the landing

Choose the line the landing meets. `LEADER_ATTACHMENTS` lists these values in order.

| `attachment`             | Landing position               |
| ------------------------ | ------------------------------ |
| `"top-of-first"`         | Top of the note                |
| `"first-line"` (default) | Middle of the first line       |
| `"middle"`               | Middle of the note             |
| `"last-line"`            | Middle of the last line        |
| `"bottom-of-last"`       | Bottom of the note             |
| `"underline-last"`       | Continues under the last line  |
| `"underline-first"`      | Continues under the first line |
| `"bottom-of-first"`      | Bottom of the first line       |
| `"underline-all"`        | Underlines every line          |

### Set sizes for paper or model space

Give the plotted sizes as for a [dimension style](dimensions.md#sizes-and-the-scale).

- On a layout, omit `scale`.
- In a viewport at ratio 120, use `scale: fromPaper(1, "in", { ratio: 120, units: "ft" })` for a
  model in feet.

The file stores each size multiplied by the scale and sets the stored scale to 1.

## A leader

For `d.leader(text, options)`, pass a string for one line or an array of paragraphs from top to
bottom. Set `width` to wrap them. For a tag or keynote bubble, use `{ block, attributes }`
instead, overriding attribute defaults by tag.

```ts
d.leader(
  { block: "KEYNOTE", attributes: { NUM: "7" } },
  { style: "KEYNOTES", at: [62, 38], to: [52, 26] },
);
```

### Position the tips and note

| Option  | Meaning                                                                                                               |
| ------- | --------------------------------------------------------------------------------------------------------------------- |
| `style` | Leader style name                                                                                                     |
| `at`    | Point where the shafts meet and the landing starts                                                                    |
| `to`    | One point for a straight shaft or a list with one entry per shaft                                                     |
| `side`  | Note position relative to `at`. Use `"left"` or `"right"` for horizontal styles, `"above"` or `"below"` for vertical. |
| `id`    | Unique [entity ID](format.md#ids)                                                                                     |

For a shaft with bends, list the points from the tip to the last bend before `at`.

By default, the note extends away from the first shaft. Compare `at` with the preceding point on
that shaft.

| Style      | Default position                                                 |
| ---------- | ---------------------------------------------------------------- |
| Horizontal | Right if `at` is at or to the right of the point, otherwise left |
| Vertical   | Above if `at` is at or above the point, otherwise below          |

For a second set of shafts, supply `toFarSide` in the same form as `to`. The second root mirrors
the distance to the note on the opposite side, including above or below. Both roots follow when a
drafter moves the note.

### Override one style

- `attachment`, `verticalAttachment`, `frame` and `shaft` replace their style settings.
- `width` sets a positive wrap width multiplied by the style scale.
- `mask: true` clears the background. For `{ color, offsetFactor }` use index 1–255 or 256 for the
  layer, with a factor from 1 to 5, default 1.5.
- `textStyle`, `textHeight`, `arrowSize`, `landing` and `gap` override style values. Sizes use the
  style scale. The file keeps overrides when a drafter edits the style.

Draw leaders in model space or on a [layout](layouts.md). They use the current layer's color by
default and its lineweight. They cannot go in a block or set a linetype or lineweight of their
own.

### How a leader is drawn

#### Shafts and arrowheads

Each shaft runs from tip through bends to `at`. The arrow points along the first segment. The
shaft reaches the tip, with the arrowhead drawing its final arrow length when present.

| Arrowhead     | Shape                                                       |
| ------------- | ----------------------------------------------------------- |
| Closed filled | Triangle of length `arrowSize` and one third that width     |
| Open          | Two long sides of that triangle                             |
| Dot           | Filled disk centered on the tip with radius `arrowSize / 2` |
| `"none"`      | Shaft alone                                                 |

A curved shaft follows a cubic through the arrowhead base, bends and landing end. It meets the end
horizontally without a separate landing. If the first stretch is shorter than the arrowhead, the
curve extends to the tip without an arrowhead.

#### Notes and frames

- **Horizontal.** The landing runs from `at` toward the note by `landing`. Leave `gap` beyond it.
  Right-side notes align left. Left-side notes align right.
- **Vertical.** Center the note one gap above or below `at`, without a landing. `"line"` draws a
  note-width line through `at`.
- **Wrapping.** Lines use [paragraph layout](paragraphs.md) and wrap at `width`.
- **Attachment.** With `"first-line"`, the first line's midpoint aligns with `at`. Line height
  includes the capitals and the last line's descent.
- **Underline.** Continue the landing beneath the selected line to the note edge, stopping before
  any frame.
- **Frame and mask.** The frame sits one gap outside the note. The mask draws first, extending by
  `(offsetFactor - 1) × text height` on each side.

A block stays level with `at`. With `"extents"` the box edge meets the landing end. With
`"insertion"` the block slides along the line through `at` until its outline meets the landing
end.

#### Inspect the result

| Call                                      | Result                                                                                   |
| ----------------------------------------- | ---------------------------------------------------------------------------------------- |
| `leaderPicture(leader, style, textStyle)` | Shafts, arrowheads, landing, placed paragraph, underlines, frame, mask and saved numbers |
| `leaderSizes(leader, style)`              | Effective sizes                                                                          |
| `findLeaderStyle(drawing, name)`          | Named style                                                                              |

## Under a standard

Choose a style ID from `leaderStyles` or omit `style` to use `defaultLeaderStyle`. The built-in
default, `notes`, uses the `note` role, a 1/8 in closed filled arrowhead, a 1/8 in landing and a
1/16 in gap. The landing meets the middle of the first line.

A standard style requires `role` for text style and height, plus paper sizes for `arrowSize`,
`landing` and `gap`. Optional settings include `arrowhead`, `attachment`, `direction`,
`verticalAttachment`, `frame` and `shaft`.

```ts
const standard = defineStandard({
  id: "my-firm",
  version: "1",
  extends: BUILT_IN_STANDARD,
  leaderStyles: { notes: { role: "note", arrowSize: 1 / 8, landing: 1 / 8, gap: 1 / 16 } },
  defaultLeaderStyle: "notes",
});
const d = createDrawing({ units: "ft", standard });
const plan = d.view("plan", { scale: "1in-10ft" });
d.layer("C-ANNO-TEXT", () =>
  d.leader(["EXISTING OAK", "TO REMAIN"], { view: plan, at: [35, 20], to: [30, 14] }),
);
```

Under a standard, the drawing cannot define its own leader styles. The builder creates each style on
first use.

| Where you use `notes` | Style the builder creates                   |
| --------------------- | ------------------------------------------- |
| View at `1in-10ft`    | `NOTES-1in-10ft` with scale `view.paper(1)` |
| Layout                | `NOTES`                                     |

To give one leader another role's text style and height, set `role` on the leader. Specify
individual sizes as lengths on paper.

## The preview

`toSVG` includes leaders in model space, viewports and layouts. Extents include notes, frames and
masks.

| SVG attribute                                         | Where to look                                                                        |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `data-layer`, `data-entity`, `data-id`, `data-leader` | Leader group `<g>`. The note has a line break between lines.                         |
| `data-part`                                           | Child marked `mask`, `shaft`, `landing`, `arrowhead`, `underline`, `frame` or `text` |
| `data-mask="background"`                              | Background mask filled white, available for viewers with another background          |

`inspectText` checks each note line at its plotted position and warns if it overlaps other text.

## What lint reports

The builder and `lint` report invalid leaders as `leader-style`, `duplicate-leader-style`,
`undefined-leader-style` or `leader`. Check the definition before changing a placed note.

### Names and sizes

Use a unique name that follows dimension style naming rules. The leading CAD app must treat each
name as distinct.

- Reserve `Standard`. The writer includes it with the app's defaults alongside other leader styles.
  The app skips redefinitions. Choose another style for leaders.
- Define every text style a leader or leader style uses so its handle resolves.
- Set text height and scale above 0. Arrow size, landing and gap can be 0 or greater.

### Note content and options

For a block leader, name a block in the drawing and use strings for its attributes. Omit `text`,
`attachment`, `verticalAttachment`, `width`, `frame`, `mask`, `textStyle` and `textHeight`.

For a note, include at least one line with a character other than a space. Omit `\`, `{` and `}`
from every paragraph because the leading CAD app reads them as formatting.

| Option               | Valid values                                                     |
| -------------------- | ---------------------------------------------------------------- |
| `arrowhead`          | `LEADER_ARROWHEADS`                                              |
| `attachment`         | `LEADER_ATTACHMENTS`                                             |
| `side`               | `LEADER_SIDES`                                                   |
| `direction`          | `LEADER_DIRECTIONS`                                              |
| `verticalAttachment` | `LEADER_VERTICAL_ATTACHMENTS`                                    |
| `frame`              | `true` or `false`                                                |
| `width`              | Greater than 0                                                   |
| `mask`               | `true`, `false` or the color and offset settings described above |

### Geometry and placement

Draw each leader in model space or on a layout so a drafter can move it as one object. Blocks and
R12 drawings cannot contain leaders.

Give the leader at least one shaft. Start each shaft at its tip. The next point, or `at` for a
straight shaft, must remain distinct from the tip after rounding to six decimals.

Without that separation, CAD has no direction for the arrowhead.

| Check         | Requirement                                                                                                  |
| ------------- | ------------------------------------------------------------------------------------------------------------ |
| Style         | Name a leader style the drawing defines.                                                                     |
| Numeric range | Keep every picture coordinate and every scaled size from the style or leader below 1e100 in magnitude.       |
| Rounding      | Scaled text height and any nonzero arrow size must stay nonzero when written.                                |
| Block names   | Reserve `_Open`, `_Dot` and `_None` in every case. The leading CAD app uses those blocks to draw arrowheads. |

`lint` warns when a note line contains `%%`. The leading CAD app treats it as the start of a control
code in any text.

### Standard diagnostics

| Rule                                       | What to check                                                                           |
| ------------------------------------------ | --------------------------------------------------------------------------------------- |
| `leader-style-outside-standard`            | The style belongs to the standard.                                                      |
| `leader-style-differs-from-standard`       | Compare text style, sizes, arrowhead, attachment and scale with the standard.           |
| `leader-off-scale`                         | Match viewport ratio to style scale. Avoid model-space styles on a layout.              |
| `height-off-role`, `height-below-standard` | At the intended scale, check each line against its role height and minimum text height. |
| `text-style-outside-standard`              | Use a text style that belongs to a role.                                                |

## Handles

These handle functions return stable values across edits and versions.

| Call                                | Object                                                                      |
| ----------------------------------- | --------------------------------------------------------------------------- |
| `leaderStyleHandle(name)`           | Style by name, A–Z lowercased                                               |
| `leaderStyleDictionaryHandle()`     | Style dictionary                                                            |
| `idHandle(id)`                      | Leader with an ID                                                           |
| `leaderArrowheadHandles(arrowhead)` | Record and strokes of an open, dot or no-arrowhead block, based on its name |

## What a file holds

With a leader style, the file includes the `ACAD_MLEADERSTYLE` dictionary with `Standard` and the
drawing's styles. Arrowhead blocks are `_Open`, `_Dot` and `_None`.

CAD draws each multileader from its records. There is no saved picture.

- A root where the shafts meet and a second root for far-side shafts.
- A line per shaft.
- Multiline text with width, mask and placement, or a placed block with attributes saved as
  multileader labels.

## What is not drawn yet

For block leaders, the preview centers attribute labels by their ink. CAD programs use character
advances. For a `1` that is 0.1 inch high, the centers differ by 0.0055 inch.
