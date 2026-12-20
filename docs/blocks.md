# Blocks, inserts and attributes

Use a **block** to draw a symbol once, an **insert** to place it and an **attribute** to give each
copy its own editable label. Blocks require R2018.

The first tree below gets tag `T-1`. The second rotates 30° and keeps the default tag `T-0`.

```ts
const d = createDrawing({ units: "ft" });
d.layer("L-PLNT", { color: 3 });

d.block("TREE", {}, () => {
  d.circle([0, 0], 1);
  d.line([-0.15, 0], [0.15, 0]);
  d.attribute("TAG", [0, 1.2], { value: "T-0", prompt: "Tree tag", height: 0.3, align: "center" });
});

d.layer("L-PLNT", {}, () => {
  d.insert("TREE", [15, 112], { scale: 5, attributes: { TAG: "T-1" }, id: "tree-1" });
  d.insert("TREE", [50, 130], { scale: [6, 5], rotation: 30 });
});
```

Place a block in model space, in another block or on a [layout](layouts.md). For a field per
sheet, see [Title blocks](title-blocks.md). To insert an external drawing, see [Xrefs](xrefs.md).

## Defining a block

Use `d.block(name, options, draw)` to define a block once, outside other blocks. The `draw` callback
adds entities to the block in its own coordinates.

- Set `options.base` to the point that should land at the insertion point. It defaults to `[0, 0]`.
- Set `options.unitless: true` for a symbol drawn at its plotted size. Its BLOCK_RECORD then
  states no units, and CAD inserts it at the scale given.
- Draw entities and insert previously defined blocks inside `draw`. Keep dimensions, leaders and
  tables in model space or on a layout.
- The current layer starts at `0`. Use `layer()` to assign other layers as usual.

If `draw` throws, the builder discards the block and releases its name, ids and contents. Layers,
linetypes, text styles and xrefs defined in `draw` stay in the drawing.

## Layers in a block

Layer `0` passes the insert's layer through to block entities. This applies to color, linetype and
lineweight, and follows nested inserts on layer `0` to the outer layer. Other layers keep their
own settings.

| Insert layer    | What the block shows                                                       |
| --------------- | -------------------------------------------------------------------------- |
| Off             | Layer `0` content disappears. Entities on other visible layers still draw. |
| Frozen          | Everything disappears.                                                     |
| Set not to plot | Nothing from the insert plots.                                             |

Attributes stay on the definition's layer. The leading CAD app's `INSERT` keeps a layer `0`
attribute on `0` but draws it as the insert layer does. For `"ByBlock"` linetype or lineweight,
the insert supplies its layer's value.

## Attributes

1. Inside `d.block`, call `d.attribute(tag, at, options)`. Set `height`, `rotation`, `style`,
   `align` and `valign` as for `text()`.
2. Set the default `value` and the `prompt` a drafter sees when inserting the block manually.
3. Override values by tag in an insert's `attributes`. Each insert carries every definition,
   including defaults for omitted tags.

A drafter can edit the result with `-ATTEDIT` in the leading CAD app. Changes persist on save in
both model space and layouts.

### Attributes of paragraph text

Use `kind: "paragraph"` in R2018 for a multiline attribute. Defaults and overrides both accept
[paragraph codes](paragraphs.md).

Writers turn line feeds into `\P`. Since attributes have no columns, `\N` also breaks the line and
triggers a lint warning.

| Option                            | Behavior                                    |
| --------------------------------- | ------------------------------------------- |
| `width`                           | Wrap text to this width                     |
| `align`                           | `"left"`, `"center"` or `"right"`           |
| `valign`                          | `"top"` (default), `"middle"` or `"bottom"` |
| `lineSpacing`, `lineSpacingStyle` | Space lines as in `paragraph()`             |

```ts
d.block("NOTE", {}, () =>
  d.attribute("NOTE", [0, 0], {
    kind: "paragraph",
    value: "ALL WORK SHALL COMPLY\nWITH THE CODES",
    width: 3,
    height: 0.1,
    valign: "middle",
  }),
);
d.insert("NOTE", [10, 5], { attributes: { NOTE: "VERIFY IN THE FIELD" } });
```

#### How the paragraph scales

Each insert stores a separate paragraph at its transformed point, size and rotation. Under uneven
scaling, the paragraph takes the height of a single-line attribute. Its wrap width changes by the
same factor.

A leading `\W` code sets the attribute width factor to four decimals in place of the style's
factor. The paragraph keeps the style's oblique angle. An uneven insert adds no extra slant to its
letters.

#### Inspect the placement

`placeAttribute` returns the placed paragraph in `paragraph`. `attributeParagraph(placed)` returns
the `Paragraph` used for `toSVG`, `toPDF`, `inspectText` and extents.

The file also stores an empty single-line text for each paragraph attribute and definition.
`attributeTextStart(definition, style, placed)` returns its DXF start point to 15 significant
digits. Omit `placed` for a definition.

| Vertical alignment | Empty text starts                  |
| ------------------ | ---------------------------------- |
| Top                | One text height below the point    |
| Middle             | Half a text height below           |
| Bottom             | The font's descent above the point |

## Inserting a block

`d.insert(block, at, options)` places a block with its base point at `at`, on the current layer.

| Option               | Meaning                                                                     |
| -------------------- | --------------------------------------------------------------------------- |
| `scale`              | One factor for both axes, or `[x, y]`. A negative factor mirrors the block. |
| `rotation`           | Degrees counterclockwise around `at`                                        |
| `id`                 | Name of this insert                                                         |
| `attributes`         | Tag and value overrides                                                     |
| `attributePlacement` | An attribute's own point and layer, by tag                                  |

To reverse an existing door's hand or swing, [`e.mirror`](editing.md#mirror) gives it a negative X
scale while keeping its handle, attributes and dynamic block state.

### Place an attribute of an insert

Each attribute lands where its definition sits in the block, on the definition's layer.
`attributePlacement` moves one by its tag to `at`, in the insert's space, and onto `layer`, a
layer of the drawing. Give either or both.

```ts
d.insert("TITLE-BLOCK", [0, 0], {
  attributes: { SHEET: "19", NAME: "RECORD OF SURVEY" },
  attributePlacement: {
    SHEET: { at: [33.25, 1.5], layer: "G-ANNO-TTLB" },
    NAME: { layer: "G-ANNO-TTLB" },
  },
});
```

- `at` is the point the attribute is justified to: a left-justified one's start, or a justified
  one's alignment point. For paragraph text, it is the corner.
- The other point comes from the font, and the insert still gives the height and angle.
- Under a mirrored insert, the point given is where the attribute's mirrored text lands.
- The builder and `lint` refuse a tag the block lacks and a layer the drawing lacks. They also
  refuse other fields, and any placement on an xref.

### Check a stretched label

`placeAttribute(definition, style, insert, base)` returns the separate text CAD stores for each
attribute. The insert, block and definition values used in the calculation have six decimals, as
saved in the file.

Scale and rotation affect height, rotation, width factor and oblique angle. Uneven scaling can
stretch and slant a label.

Reduce the distortion if the slant exceeds 85° or the width factor falls outside 0.01 to 100. The
builder refuses either result.

## Names

Use the exact spelling of the definition. Block names follow [layer name rules](layer-names.md)
and allow up to 255 characters.

| Operation                                            | Which names match                                                                                                                                                         |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Defining a block                                     | `TREE` and `tree`, `straße` and `strasse`, and composed and decomposed `é` each collide. The builder rejects the second definition.                                       |
| Looking up an insert with `findBlock(drawing, name)` | `tree` finds `TREE`. `strasse` misses `straße` even though the leading CAD app would find it.                                                                             |
| Checking with `lint`                                 | Catches the [duplicate pairs reported by `AUDIT`](layer-names.md). Some newer Unicode letters such as `Ԥ` (U+0524) can still distinguish names that the CAD app combines. |

The leading CAD app silently combines the entities of blocks with colliding names.

## Handles

Named objects keep their handles as the surrounding drawing changes. Without an ID, entities,
inserts and their attributes use sequential handles. IDs must be unique across the whole drawing,
including blocks.

| Object                   | Function                                | Key                                  |
| ------------------------ | --------------------------------------- | ------------------------------------ |
| Block record             | `blockHandle(name)`                     | `block:NAME`                         |
| Definition boundaries    | Derived from the name                   | `block-begin:NAME`, `block-end:NAME` |
| Attribute definition     | `attributeDefinitionHandle(block, tag)` | `attdef:NAME/TAG`                    |
| Named entity or insert   | `idHandle(id)`                          | Entity ID                            |
| Insert attribute         | `attributeHandle(id, tag)`              | `attrib:ID/TAG`                      |
| End of insert attributes | `attributesEndHandle(id)`               | `attrib-end:ID`                      |

The block keys use prefixes that cannot be IDs. The hash uses UTF-8 bytes.

- `NAME` lowercases only A–Z. `TREE` and `tree` share a handle. Changing the case of another
  letter can change the handle.
- `TAG` keeps its spelling. `ID` is lowercase.
- A collision triggers `id-handle`. Invalid names, tags and IDs cause these functions to throw a
  `RangeError`.

A drawing that has a block has a `$HANDSEED` of `20000000000000`, as one that has an id does.

## The preview

`toSVG` emits a `<g data-entity data-layer data-block>` group per insert. Each entity gets its own
element at the inserted position with its effective `data-layer`.

Each attribute displays its insert value. Uneven scaling turns circles into ellipses.

### Dashes that differ on paper

Dash length normally stays the same inside and outside a scaled block. Two cases can differ from a
CAD plot.

| Insert                 | Preview                                            | Plot                                |
| ---------------------- | -------------------------------------------------- | ----------------------------------- |
| Unevenly scaled circle | Cuts the dashes on the circle, then stretches them | Spaces dashes evenly on the ellipse |
| Mirrored arc           | Fits dashes from both ends                         | Fits from the start in the block    |

For exact dash placement in these cases, use a solid symbol or draw the entities individually.

### Extents and large inserts

To calculate extents, tsdraft transforms each block's bounding box corners through nested inserts.
It reads each block's contribution once, with no nesting depth limit.

An unrotated insert contributes exactly what it draws. Rotation can add a little space.

Rendering stops if the picture would exceed 500 million characters or visit more than 2,000,000
invisible blocks and entities. The `RangeError` names the insert or viewport. Use `view` to draw a
smaller area.
