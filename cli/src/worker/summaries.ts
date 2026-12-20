// Describes the drawing and its pictures for the command, using the drawing's own
// library for names, measurements, fonts and colors.
import type { Block, Drawing, Entity, Layout, PaperInfo, Units, Xref } from "tsdraft";
import type {
  BlockSummary,
  Box,
  DimensionSummary,
  DrawingSummary,
  InsertSummary,
  LayerSummary,
  LayoutSummary,
  XrefSummary,
} from "../state.ts";
import { isString } from "../guards.ts";
import type { Swatches } from "./protocol.ts";
import type { Library, Dimension } from "./library.ts";
import { blockNamed, xrefNamed, type Given } from "./exports.ts";

/** What the drawing's copy of tsdraft knows of a layout's paper: one of its papers, or a custom size. */
function paperOf(library: Library, layout: Layout): PaperInfo | undefined {
  const paper = layout.paper;

  return isString(paper) ? library.PAPERS?.[paper] : library.paperInfo?.(paper);
}

/** The rectangle of a viewport on its sheet and the box of model space it shows. */
export function viewportBox(
  library: Library,
  drawing: Drawing,
  layout: Layout,
  index: number,
): { rectangle: Box; shows: Box } | undefined {
  const paper = paperOf(library, layout);
  const viewport = layout.viewports[index];

  if (!paper || !viewport || !library.viewportView) return undefined;

  try {
    const view = library.viewportView(viewport, paper.units, drawing.units);
    const [x, y] = view.paperCenter;

    return {
      rectangle: {
        min: [x - view.width / 2, y - view.height / 2],
        max: [x + view.width / 2, y + view.height / 2],
      },
      shows: { min: [view.box[0], view.box[1]], max: [view.box[2], view.box[3]] },
    };
  } catch {
    // The viewport breaks a rule, which the diagnostics say.
    return undefined;
  }
}

/**
 * Gives, for a picture, the fonts of the drawings that its text is set in: each font of a text
 * style, or of the `Standard` style, whose font family the picture has.
 */
export function fontsIn(library: Library, drawings: readonly Drawing[]): (svg: string) => string[] {
  const fonts = new Set(["txt.shx"]);
  const supplied = new Map<string, string>();

  for (const drawing of drawings) {
    for (const style of Array.isArray(drawing.textStyles) ? drawing.textStyles : []) {
      if (isString(style?.font)) fonts.add(style.font);
      const face = library.textFontOf?.(style);

      if (face) supplied.set(face.family, `"${face.family}", sans-serif`);
    }
  }

  const families = [...fonts].flatMap((font) => {
    const family = library.FONTS?.[font]?.family;

    return family === undefined ? [] : [[font, family] as const];
  });

  for (const entry of supplied) families.push(entry);

  return (svg) => {
    const drawn = new Set<string>();

    for (const [, family] of svg.matchAll(/ font-family="([^"]*)"/g)) {
      drawn.add(family!.replaceAll("&quot;", '"').replaceAll("&amp;", "&"));
    }

    return families.flatMap(([font, family]) => (drawn.has(family) ? [font] : [])).sort();
  };
}

/** Each layout whose paper tsdraft knows, with each of its viewports that can be worked out. */
export function layoutSummaries(library: Library, drawing: Drawing): LayoutSummary[] {
  return (drawing.layouts ?? []).flatMap((layout) => {
    const paper = paperOf(library, layout);

    if (!paper || !Array.isArray(layout.viewports) || !Array.isArray(layout.entities)) return [];
    // toSVG finds a viewport's layer as CAD does, whatever the case of its name, and draws
    // the border when that layer plots. So the sheet is drawn once more with nothing on it but
    // its viewports, and each border it has is one that plots.
    let borders = "";

    try {
      const bare = { ...drawing, entities: [], layouts: [{ ...layout, entities: [] }] };
      borders = library.toSVG(bare, { layout: layout.name });
    } catch {
      // A viewport breaks a rule, which the diagnostics say.
    }

    return [
      {
        name: layout.name,
        paper: isString(layout.paper) ? layout.paper : String(layout.paper?.name),
        paperUnits: paper.units,
        width: paper.width,
        height: paper.height,
        plotStyle: layout.plotStyle ?? "monochrome.ctb",
        entities: layout.entities.length,
        inserts: insertSummaries(library, drawing, layout.entities),
        dimensions: dimensionSummaries(library, drawing, layout.entities),
        viewports: layout.viewports.flatMap((viewport, index) => {
          const box = viewportBox(library, drawing, layout, index);

          if (!box) return [];

          return [
            {
              id: viewport.id ?? null,
              ...(viewport.view !== undefined && { view: viewport.view }),
              layer: viewport.layer,
              border: borders.includes(`data-viewport-border="${index}"`),
              rectangle: box.rectangle,
              ratio: viewport.ratio,
              center: viewport.center,
              shows: box.shows,
            },
          ];
        }),
      },
    ];
  });
}

export function layerSummaries(drawing: Drawing): LayerSummary[] {
  const counts = new Map<string, number>();

  for (const e of drawing.entities) counts.set(e.layer, (counts.get(e.layer) ?? 0) + 1);

  return drawing.layers.map((l) => ({
    name: l.name,
    color: l.color,
    linetype: l.linetype ?? "Continuous",
    lineweight: l.lineweight ?? "Default",
    off: l.off === true,
    frozen: l.frozen === true,
    plot: l.plot !== false,
    entities: counts.get(l.name) ?? 0,
  }));
}

/** The entities of each layout whose list of them can be read. */
function sheetEntities(drawing: Drawing): (readonly Entity[])[] {
  return (drawing.layouts ?? []).flatMap((layout) =>
    Array.isArray(layout?.entities) ? [layout.entities] : [],
  );
}

export function blockSummaries(library: Library, drawing: Drawing): BlockSummary[] {
  const blocks = drawing.blocks ?? [];
  const placed = new Map<unknown, number>();

  for (const entities of [
    drawing.entities,
    ...blocks.map((b) => b.entities),
    ...sheetEntities(drawing),
  ]) {
    for (const e of entities) {
      if (e.kind !== "insert") continue;
      const block = blockNamed(library, drawing, e.block);
      placed.set(block, (placed.get(block) ?? 0) + 1);
    }
  }

  return blocks.map((b) => ({
    name: b.name,
    entities: b.entities.length,
    attributes: (b.attributes ?? []).map((a) => a.tag),
    inserts: placed.get(b) ?? 0,
  }));
}

/** One row per scale, including the one given for model space on the command line. */
export function textSizes(
  library: Library,
  units: Units,
  layouts: readonly LayoutSummary[],
  ratio: number | undefined,
  paperUnits: string | undefined,
  minimum: number | undefined,
  issueSize: string | undefined,
): DrawingSummary["textSizes"] {
  const convert = library.fromPaper;

  if (
    !convert ||
    (paperUnits !== "in" && paperUnits !== "mm") ||
    minimum === undefined ||
    !Number.isFinite(minimum) ||
    minimum <= 0
  )
    return undefined;
  const ratios = new Set<number>();

  if (ratio !== undefined) ratios.add(ratio);

  for (const layout of layouts) for (const v of layout.viewports) ratios.add(v.ratio);

  try {
    const model = [...ratios]
      .sort((a, b) => a - b)
      .map((ratio) => ({
        ratio,
        height: convert(minimum, paperUnits, { ratio, units }),
      }));

    return {
      paperUnits,
      minimum,
      model,
      ...((issueSize === "full" || issueSize === "half") && {
        issueSize,
        issuedMinimum: issueSize === "half" ? minimum / 2 : minimum,
      }),
    };
  } catch {
    // A scale or a length which cannot be written must not cost the drawing its pictures.
    return undefined;
  }
}

/**
 * Each xref of the drawing. For a drawing drawn inside another, `referenced`, only what its
 * model space reaches is drawn, directly or through its blocks, so only those inserts count.
 */
export function xrefSummaries(
  library: Library,
  drawing: Drawing,
  given: ReadonlyMap<Xref, Given>,
  referenced = false,
  counts = new Map<Drawing, Map<unknown, number>>(),
): XrefSummary[] {
  // A drawing given at many places is counted once, and each name in it looked up once: one
  // drawn inside another has passed lint, so its names are short.
  let placed = referenced ? counts.get(drawing) : undefined;

  if (!placed) {
    placed = new Map<unknown, number>();
    const named = new Map<string, Xref | undefined>();

    const xrefOf = (name: string): Xref | undefined => {
      if (!referenced) return xrefNamed(library, drawing, name);

      if (!named.has(name)) named.set(name, xrefNamed(library, drawing, name));

      return named.get(name);
    };

    const lists = referenced
      ? reached(library, drawing)
      : [
          drawing.entities,
          ...(drawing.blocks ?? []).map((b) => b.entities),
          ...sheetEntities(drawing),
        ];

    for (const entities of lists) {
      for (const e of entities) {
        if (e.kind !== "insert") continue;
        const xref = xrefOf(e.block);
        placed.set(xref, (placed.get(xref) ?? 0) + 1);
      }
    }

    if (referenced) counts.set(drawing, placed);
  }

  return (drawing.xrefs ?? []).map((x) => {
    const found = given.get(x);
    const inserts = placed.get(x) ?? 0;
    const shown = found?.errors.length === 0;

    return {
      name: x.name,
      path: x.path,
      attach: x.attach === true,
      inserts,
      shown,
      units: found?.drawing.units ?? null,
      xrefs: shown ? xrefSummaries(library, found.drawing, found.nested, true, counts) : [],
    };
  });
}

/** Model space and each block it reaches through its inserts, once each. */
function reached(library: Library, drawing: Drawing): (readonly Entity[])[] {
  const lists: (readonly Entity[])[] = [drawing.entities];
  const seen = new Set<Block>();
  // Each name is looked up once: the drawing has passed lint, so its names are short.
  const named = new Map<string, Block | undefined>();

  for (let at = 0; at < lists.length; at++) {
    for (const e of lists[at]!) {
      if (e.kind !== "insert") continue;

      if (!named.has(e.block)) named.set(e.block, blockNamed(library, drawing, e.block));
      const block = named.get(e.block);

      if (!block || seen.has(block)) continue;
      seen.add(block);
      lists.push(block.entities);
    }
  }

  return lists;
}

export function insertSummaries(
  library: Library,
  drawing: Drawing,
  entities: readonly Entity[] = drawing.entities,
): InsertSummary[] {
  return entities.flatMap((e, entity): InsertSummary[] => {
    if (e.kind !== "insert") return [];
    const definitions = blockNamed(library, drawing, e.block)?.attributes ?? [];

    return [
      {
        entity,
        block: e.block,
        xref: xrefNamed(library, drawing, e.block) !== undefined,
        layer: e.layer,
        id: e.id ?? null,
        at: e.at,
        scale: e.scale ?? [1, 1],
        rotation: e.rotation ?? 0,
        attributes: Object.fromEntries(
          definitions.map((a) => [a.tag, e.attributes?.[a.tag] ?? a.value]),
        ),
      },
    ];
  });
}

/** The kind a dimension summary names for each kind of dimension. */
const SUMMARY_KINDS = {
  "linear-dimension": "linear",
  "aligned-dimension": "aligned",
  "radius-dimension": "radius",
  "diameter-dimension": "diameter",
  "jogged-radius-dimension": "jogged-radius",
  "angular-dimension": "angular",
  "arc-length-dimension": "arc-length",
  "ordinate-dimension": "ordinate",
} as const;

/** Whether an entity is a dimension of a kind a summary names. */
function isSummarized(e: Entity): e is Dimension {
  return Object.hasOwn(SUMMARY_KINDS, e.kind);
}

/** Each dimension among some entities, with what the library the drawing loaded says it reads. */
export function dimensionSummaries(
  library: Library,
  drawing: Drawing,
  entities: readonly Entity[] = drawing.entities,
): DimensionSummary[] {
  return entities.flatMap((e, entity): DimensionSummary[] => {
    if (!isSummarized(e)) return [];
    const dimension = e;
    let read: { measurement: number; text: string } | undefined;

    try {
      const style = isString(dimension.style)
        ? library.findDimensionStyle?.(drawing, dimension.style)
        : undefined;

      const picture = style && library.dimensionPicture?.(dimension, style);

      if (picture && Number.isFinite(picture.measurement)) {
        // An angle in degrees, as every angle of a drawing is.
        const degrees = dimension.kind === "angular-dimension";
        const measurement = degrees ? (picture.measurement * 180) / Math.PI : picture.measurement;
        read = { measurement, text: picture.label.value };
      }
    } catch {
      // A dimension or a style that breaks a rule, which the diagnostics say.
    }

    return [
      {
        entity,
        id: e.id ?? null,
        layer: dimension.layer,
        kind: SUMMARY_KINDS[dimension.kind],
        style: dimension.style,
        measurement: read?.measurement ?? null,
        text: read?.text ?? null,
      },
    ];
  });
}

/** The drawing's layers, all on, thawed and plotting, so `toSVG` draws what is on each. */
export function shownLayers(drawing: Drawing): Drawing["layers"] {
  return drawing.layers.map((l) => ({ ...l, off: false, frozen: false, plot: true }));
}

/** Asks `toSVG` for each layer's color by drawing one short line on every layer. */
export function swatches(library: Library, drawing: Drawing): Swatches {
  const probe: Drawing = {
    ...drawing,
    layers: shownLayers(drawing),
    entities: drawing.layers.map((l) => ({
      kind: "line",
      layer: l.name,
      from: [0, 0],
      to: [1, 0],
    })),
  };

  const out: Swatches = {};

  for (const match of library.toSVG(probe).matchAll(/stroke="([^"]+)"[^>]*data-layer="([^"]*)"/g)) {
    out[unescape(match[2]!)] = match[1]!;
  }

  return out;
}

function unescape(value: string): string {
  return value
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&amp;", "&");
}
