// Identifies changes that affect measurements or text so a preview can report the
// warnings introduced by an edit.
import type {
  DrawingRead,
  Edit,
  PaperScale,
  ReadEntity,
  Units,
  UnderlayPageSizes,
  XrefReads as GivenXrefReads,
} from "tsdraft";
import type { BuildDiagnostic } from "../state.ts";
import { isFunction, isNumber } from "../guards.ts";
import type { CoreLibrary } from "./library.ts";

/**
 * The inserts and multileaders of model space and the layouts that place a block the edit changed
 * in more than how it looks, whose text and shafts move with the block's definition.
 */
export function ofChangedBlocks(
  library: CoreLibrary,
  read: DrawingRead,
  after: DrawingRead,
): string[] {
  // A block's base and its entities, each less how it looks.
  const placed = (b: DrawingRead["blocks"][number]) =>
    JSON.stringify([
      b.base,
      (b.entities ?? []).map((e) => Object.entries(e).filter(([key]) => !LOOKS.has(key))),
    ]);

  // A block's name is compared as CAD programs compare it.
  const was = new Map(read.blocks.map((b) => [library.layerKey(b.name), b]));

  const changed = new Set(
    after.blocks.flatMap((b) => {
      const before = was.get(library.layerKey(b.name));

      return before !== undefined && before !== b && placed(before) !== placed(b)
        ? [library.layerKey(b.name)]
        : [];
    }),
  );

  if (changed.size === 0) return [];

  return [after.model.entities, ...after.layouts.map((l) => l.entities)].flatMap((list) =>
    (list ?? []).flatMap((e) => {
      if (e.handle === undefined) return [];

      if (e.kind === "insert") return changed.has(library.layerKey(e.block)) ? [e.handle] : [];

      return e.kind === "multileader" &&
        e.block !== undefined &&
        changed.has(library.layerKey(e.block.name))
        ? [e.handle]
        : [];
    }),
  );
}

/** The handles of the entities of model space and the layouts that an edit changed in place. */
export function changedInPlace(read: DrawingRead, after: DrawingRead): string[] {
  const byHandle = (r: DrawingRead) => {
    const out = new Map<string, ReadEntity>();

    for (const list of [r.model.entities, ...r.layouts.map((l) => l.entities)]) {
      for (const e of list ?? []) if (e.handle !== undefined) out.set(e.handle, e);
    }

    return out;
  };

  const was = byHandle(read);

  return [...byHandle(after)].flatMap(([handle, now]) => {
    const before = was.get(handle);

    return before !== undefined && before !== now && JSON.stringify(before) !== JSON.stringify(now)
      ? [handle]
      : [];
  });
}

/** What an entity holds that changes how it looks, and not where it plots or what it reads. */
// A layer is not among them: moving a text to another layer may show what was hidden.
const LOOKS = new Set([
  "color",
  "trueColor",
  "linetype",
  "linetypeScale",
  "lineweight",
  "transparency",
  "plotStyle",
]);

/**
 * The handles to judge, less those of the entities the edit changed only in how they look, as a
 * text given another color or layer: its place is the file's, and so are its collisions.
 */
export function placedOnly(
  read: DrawingRead,
  after: DrawingRead,
  handles: Set<string>,
): Set<string> {
  const byHandle = (r: DrawingRead) => {
    const out = new Map<string, ReadEntity>();

    for (const list of [r.model.entities, ...r.layouts.map((l) => l.entities)]) {
      for (const e of list ?? [])
        if (e.handle !== undefined && handles.has(e.handle)) out.set(e.handle, e);
    }

    return out;
  };

  // The entity's own fields less how it looks; an attribute's look changes with its insert's.
  const placed = (e: ReadEntity) =>
    JSON.stringify(Object.entries(e).filter(([key]) => !LOOKS.has(key)));

  const [was, is] = [byHandle(read), byHandle(after)];

  return new Set(
    [...handles].filter((h) => {
      const before = was.get(h);
      const now = is.get(h);

      return before === undefined || now === undefined || placed(before) !== placed(now);
    }),
  );
}

/**
 * The handles to judge, with each insert the edit changed only in its attributes standing as the
 * attributes it changed: filling in a title block's revision moves nothing else of it.
 */
export function attributesOnly(
  read: DrawingRead,
  after: DrawingRead,
  handles: Set<string>,
): Set<string> {
  const inserts = (r: DrawingRead) => {
    const out = new Map<string, ReadEntity & { readonly kind: "insert" }>();

    for (const list of [r.model.entities, ...r.layouts.map((l) => l.entities)]) {
      for (const e of list ?? [])
        if (e.kind === "insert" && e.handle !== undefined) out.set(e.handle, e);
    }

    return out;
  };

  const [was, is] = [inserts(read), inserts(after)];
  const out = new Set(handles);

  for (const handle of handles) {
    const before = was.get(handle);
    const now = is.get(handle);

    if (before === undefined || now === undefined) continue;

    const { attributes: a, ...restBefore } = before;
    const { attributes: b, ...restNow } = now;

    // Its look may change with its attributes: an insert given a color is still where it was.
    const unlooked = (rest: typeof restNow) =>
      JSON.stringify(Object.entries(rest).filter(([k]) => !LOOKS.has(k)));

    // Only an insert whose attributes are all that changed: one the edit left as it was, as an
    // insert of a block it redefined, is judged whole.
    if (unlooked(restBefore) !== unlooked(restNow)) continue;

    if (JSON.stringify(a ?? []) === JSON.stringify(b ?? [])) continue;

    out.delete(handle);
    const old = new Map((a ?? []).map((x) => [x.handle, JSON.stringify(x)]));

    for (const x of b ?? []) {
      if (x.handle !== undefined && old.get(x.handle) !== JSON.stringify(x)) out.add(x.handle);
    }
  }

  return out;
}

/** The dimensions of a read's spaces, by handle. */
export function dimensionsByHandle(read: DrawingRead): Map<string, ReadEntity> {
  const out = new Map<string, ReadEntity>();

  for (const list of [read.model.entities, ...read.layouts.map((l) => l.entities)]) {
    for (const e of list ?? []) {
      if (e.handle !== undefined && /dimension/.test(e.kind)) out.set(e.handle, e);
    }
  }

  return out;
}

/** The points a read dimension measures. */
export function measuredOf(e: ReadEntity): readonly unknown[] {
  switch (e.kind) {
    case "dimension":
      return [e.from, e.to];
    case "radial-dimension":
      return [e.center, e.point];
    case "angular-dimension":
      return [e.vertex, e.from, e.to, e.first, e.second];
    case "ordinate-dimension":
      return [e.feature, e.origin];
    case "arc-length-dimension":
      return [e.center, e.radius, e.startAngle, e.endAngle];
    default:
      return [];
  }
}

/**
 * What `inspectReadDimensions` warns of the dimensions an edit adds or moves, by their handles in
 * the read after the edit. A throw from it, as from a drawing it cannot read, gives no warnings.
 */
export function editDimensionWarnings(
  library: CoreLibrary,
  after: DrawingRead,
  handles: ReadonlySet<string>,
  options: {
    readonly drawNoPlot?: boolean | undefined;
    readonly xrefs?: GivenXrefReads | undefined;
    readonly pageSizes?: UnderlayPageSizes | undefined;
  },
): BuildDiagnostic[] {
  try {
    return library
      .inspectReadDimensions(after, {
        handles,
        ...(options.drawNoPlot !== undefined && { drawNoPlot: options.drawNoPlot }),
        ...(options.xrefs !== undefined && { xrefs: options.xrefs }),
        ...(options.pageSizes !== undefined && { pageSizes: options.pageSizes }),
      })
      .map((w): BuildDiagnostic => ({
        rule: w.rule,
        severity: w.severity,
        message: w.message,
        ...(w.handle !== undefined && { handle: w.handle }),
        ...(w.layout !== undefined && { layout: w.layout }),
        ...(w.layer !== undefined && { layer: w.layer }),
        ...(w.point !== undefined && { point: w.point }),
        ...(w.at !== undefined && { at: w.at }),
        ...(w.bounds !== undefined && { bounds: w.bounds }),
      }));
  } catch (thrown) {
    const reason = thrown instanceof Error ? thrown.message : String(thrown);

    // A check that could not run judged nothing, and says so.
    return [
      {
        rule: "dimension-check-capped",
        severity: "warning",
        message: `inspectReadDimensions stopped with an error, so the dimensions the edit adds or moves were not judged: ${reason}`,
      },
    ];
  }
}

/** The units of `$INSUNITS` tsdraft draws in. */
const FILE_UNITS = new Map<number, Units>([
  [1, "in"],
  [2, "ft"],
  [4, "mm"],
  [5, "cm"],
  [6, "m"],
  [21, "ftUS"],
]);

/**
 * The scale an edit's text keeps clear on paper by: its ratio, with the file's units, or the
 * edit's own for a file that states none. Undefined without a ratio, or with no units.
 */
export function scaleOf(edit: Edit, read: DrawingRead): PaperScale | undefined {
  const ratio: unknown = edit.ratio;

  if (!isNumber(ratio) || !Number.isFinite(ratio) || !(ratio > 0)) return undefined;
  const units = FILE_UNITS.get(read.header.insunits ?? 0) ?? edit.units;

  return units === undefined ? undefined : { ratio, units };
}

/**
 * What `inspectReadText` warns of the text an edit adds or moves, by their handles in the read
 * after the edit. A copy of tsdraft from before `inspectReadText` gives none; a throw from it
 * gives one warning that the text was not judged.
 */
export function editTextWarnings(
  library: CoreLibrary,
  after: DrawingRead,
  handles: ReadonlySet<string>,
  drawn: ReadonlySet<string>,
  options: {
    readonly added?: ReadonlySet<string>;
    readonly units?: Units;
    readonly drawNoPlot?: boolean | undefined;
    readonly xrefs?: GivenXrefReads | undefined;
    readonly pageSizes?: UnderlayPageSizes | undefined;
    readonly scale?: PaperScale | undefined;
  },
): BuildDiagnostic[] {
  if (handles.size === 0 || !isFunction(library.inspectReadText)) return [];

  try {
    return library
      .inspectReadText(after, {
        handles,
        drawn,
        checkLeaderTips: true,
        ...(options.added !== undefined && { added: options.added }),
        ...(options.units !== undefined && { units: options.units }),
        ...(options.drawNoPlot !== undefined && { drawNoPlot: options.drawNoPlot }),
        ...(options.xrefs !== undefined && { xrefs: options.xrefs }),
        ...(options.pageSizes !== undefined && { pageSizes: options.pageSizes }),
        ...(options.scale !== undefined && { scale: options.scale }),
      })
      .map((w): BuildDiagnostic => ({
        rule: w.rule,
        severity: w.severity,
        message: w.message,
        ...(w.handle !== undefined && { handle: w.handle }),
        ...(w.otherHandle !== undefined && { otherHandle: w.otherHandle }),
        ...(w.viewport !== undefined && { viewport: w.viewport }),
        ...(w.viewportHandle !== undefined && { viewportHandle: w.viewportHandle }),
        ...(w.layout !== undefined && { layout: w.layout }),
        ...(w.layer !== undefined && { layer: w.layer }),
        ...(w.bounds !== undefined && { bounds: w.bounds }),
      }));
  } catch (thrown) {
    const reason = thrown instanceof Error ? thrown.message : String(thrown);

    // A check that could not run judged nothing, and says so.
    return [
      {
        rule: "text-check-capped",
        severity: "warning",
        message: `inspectReadText stopped with an error, so the text the edit adds or moves was not judged: ${reason}`,
      },
    ];
  }
}
