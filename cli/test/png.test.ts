import assert from "node:assert/strict";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { capHeightOf, createDrawing, FONTS, measureText, toSVG, type Font } from "tsdraft";
import {
  capHeight,
  faces,
  familyName,
  findFaces,
  pdfFiles,
  pngFonts,
  shippedCap,
  SHIPPED,
  suppliedFaces,
  type Face,
} from "../src/fonts.ts";
import { RendererCrashed } from "../src/png-errors.ts";
import { standardFontFiles } from "../src/font-files.ts";
import { pngUnavailable, toPNG } from "../src/png.ts";
import { decode, ink } from "./pixels.ts";

test("a standard lists plain file names and does not invoke getters or proxies", () => {
  const fail = (): never => assert.fail("called user code");
  assert.deepEqual(standardFontFiles({ fontFiles: ["office/type.ttf"] }), ["office/type.ttf"]);
  assert.deepEqual(standardFontFiles({ fontFiles: ["office/type.otf"] }), ["office/type.otf"]);
  assert.deepEqual(standardFontFiles(Object.defineProperty({}, "fontFiles", { get: fail })), []);
  assert.deepEqual(
    standardFontFiles({ fontFiles: Object.defineProperty([], 0, { get: fail }) }),
    [],
  );
  assert.deepEqual(standardFontFiles({ fontFiles: new Proxy([], { get: fail }) }), []);
  assert.deepEqual(standardFontFiles(new Proxy({}, { getOwnPropertyDescriptor: fail })), []);
});

test("project fonts come first, and the search skips bad files and links", () => {
  const dir = mkdtempSync(join(tmpdir(), "tsdraft-faces-"));
  const before = process.env.TSDRAFT_FONTS;

  try {
    const own = join(dir, "fonts");
    const other = join(dir, "other");
    mkdirSync(own);
    mkdirSync(other);
    const bytes = readFileSync(SHIPPED.file);
    const later = join(other, "later.ttf");
    const byStandard = join(dir, "Named.ttf");
    writeFileSync(byStandard, bytes);
    const first = join(own, "measured.TTF");
    writeFileSync(later, bytes);
    writeFileSync(join(own, "bad.ttf"), "not a font");
    // A PostScript (CFF) OpenType font and a collection are skipped by their bytes, whatever
    // their names.
    writeFileSync(join(own, "postscript.otf"), sfnt(0x4f54544f, ["CFF ", "head"]));
    writeFileSync(join(own, "cff.ttf"), sfnt(0x00010000, ["CFF2", "head"]));
    writeFileSync(join(own, "collection.ttf"), sfnt(0x74746366, []));
    writeFileSync(join(own, "collection.ttc"), bytes);
    writeFileSync(join(dir, "Postscript.otf"), sfnt(0x4f54544f, ["CFF ", "head"]));
    symlinkSync(other, join(own, "earlier"), "dir");
    symlinkSync(later, join(dir, "link.ttf"));
    mkdirSync(join(dir, "folder.ttf"));
    writeFileSync(join(dir, "folder.ttf", "not-named.ttf"), bytes);
    delete process.env.TSDRAFT_FONTS;
    assert.deepEqual(
      suppliedFaces(dir, [
        "fonts/earlier/later.ttf",
        "link.ttf",
        "folder.ttf",
        "other/../Named.ttf",
        "other\\later.ttf",
        "C:/other/later.ttf",
        "Postscript.otf",
        later,
      ]),
      [],
    );
    process.env.TSDRAFT_FONTS = [other, SHIPPED.file].join(delimiter);
    assert.deepEqual(
      suppliedFaces(dir, ["missing.ttf", "Named.ttf"]).map((f) => f.path),
      [byStandard],
    );
    assert.deepEqual(
      suppliedFaces(dir).map((f) => f.path),
      [later],
    );
    writeFileSync(first, bytes);
    assert.deepEqual(
      suppliedFaces(dir, ["Named.ttf"]).map((f) => f.path),
      [first],
    );
    process.env.TSDRAFT_FONTS = SHIPPED.file;
    assert.deepEqual(
      suppliedFaces(other).map((f) => f.path),
      [SHIPPED.file],
    );

    // An OpenType .otf of TrueType outlines is the same data as a .ttf, and counts as one, in
    // the standard's files and in the project's fonts folder.
    delete process.env.TSDRAFT_FONTS;
    const opentype = join(dir, "Open.OTF");
    writeFileSync(opentype, bytes);
    rmSync(first);
    assert.deepEqual(
      suppliedFaces(dir, ["Postscript.otf", "Open.OTF"]).map((f) => [f.path, f.font.file]),
      [[opentype, "Open.OTF"]],
    );
    const inFolder = join(own, "measured.otf");
    writeFileSync(inFolder, bytes);
    assert.deepEqual(
      suppliedFaces(dir).map((f) => f.path),
      [inFolder],
    );
  } finally {
    if (before === undefined) delete process.env.TSDRAFT_FONTS;
    else process.env.TSDRAFT_FONTS = before;
    rmSync(dir, { recursive: true, force: true });
  }
});

/** An sfnt of the tag and tables given, each table empty, as a file's bytes tell what it holds. */
function sfnt(version: number, tags: readonly string[]): Uint8Array {
  const out = new Uint8Array(12 + 16 * tags.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, version);
  view.setUint16(4, tags.length);

  for (const [i, tag] of tags.entries()) {
    for (let k = 0; k < 4; k++) out[12 + 16 * i + k] = tag.charCodeAt(k);
    view.setUint32(12 + 16 * i + 8, out.length);
  }

  return out;
}

/** A font's family and the height of its capitals, as a face of it has them. */
const faceOf = (font: "Arial" | "Times New Roman") => ({
  family: FONTS[font].family,
  capHeight: FONTS[font].capHeight,
});

test(
  "a renderer whose process cannot start gives each picture the reason, and the command lives",
  { skip: pngUnavailable() ?? false },
  async () => {
    const node = process.execPath;
    // `fork` starts the renderer with this program.
    process.execPath = "/nowhere/node";

    try {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>`;

      for (const outcome of await Promise.allSettled([toPNG(svg, 10), toPNG(svg, 10)])) {
        assert.ok(outcome.status === "rejected");
        const { reason } = outcome;

        assert.ok(reason instanceof RendererCrashed);
        assert.match(reason.message, /^No PNG: the renderer's process could not start \(.*ENOENT/);
      }
    } finally {
      process.execPath = node;
    }

    const { png } = await toPNG(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>`, 10);
    assert.equal(png.subarray(1, 4).toString(), "PNG");
  },
);

// Each case runs in a process of its own, whose first picture goes to a renderer's process that
// is a stand-in: one that never answers, and one that ends as it gets the picture. The two
// pictures after it go to a new process, and the script ends of itself.
test(
  "the picture a renderer never finishes or dies on fails alone, and the next ones are drawn",
  { skip: pngUnavailable() ?? (process.platform === "win32" && "needs a shell script") },
  (t) => {
    const dir = mkdtempSync(join(tmpdir(), "tsdraft-renderer-"));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const png = JSON.stringify(new URL("../src/png.ts", import.meta.url).href);

    const stub = (name: string, onMessage: string): string => {
      const script = join(dir, `${name}.js`);
      writeFileSync(script, `process.on("message", () => { ${onMessage} });\n`);
      const program = join(dir, name);
      writeFileSync(
        program,
        `#!/bin/sh\nexec ${JSON.stringify(process.execPath)} ${JSON.stringify(script)}\n`,
        { mode: 0o755 },
      );

      return program;
    };

    const outcomes = (program: string): string[] => {
      const script = join(dir, "case.ts");
      writeFileSync(
        script,
        `import { renderLimits, toPNG } from ${png};
renderLimits.deadlineMs = 500;
const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>';
const node = process.execPath;
// \`fork\` starts the renderer with this program, as the first picture is asked for.
process.execPath = ${JSON.stringify(program)};
const first = toPNG(svg, 10);
const rest = [toPNG(svg, 10), toPNG(svg, 10)];
process.execPath = node;
const settled = await Promise.allSettled([first, ...rest]);
process.stdout.write(JSON.stringify(settled.map((o) => o.status === "fulfilled" ? "drawn" : o.reason.message)));
`,
      );

      const run = spawnSync(process.execPath, [script], {
        encoding: "utf8",
        timeout: 30_000,
        killSignal: "SIGKILL",
      });

      assert.equal(run.signal, null, "it ended of itself");
      assert.equal(run.status, 0, run.stderr);

      return JSON.parse(run.stdout);
    };

    // It heeds no SIGTERM, and ends when the script's channel closes, should the script be ended.
    assert.deepEqual(outcomes(stub("never", "process.on('SIGTERM', () => {});")), [
      "No PNG: the renderer @resvg/resvg-js did not finish this picture within 0.5 s, and was " +
        "ended. Use the SVG. Other pictures are not affected",
      "drawn",
      "drawn",
    ]);
    assert.deepEqual(outcomes(stub("dies", "process.exit(3);")), [
      "No PNG: the renderer @resvg/resvg-js stopped while it drew this picture (exit code 3). " +
        "Use the SVG. Other pictures are not affected",
      "drawn",
      "drawn",
    ]);
  },
);

test(
  "a picture the renderer answers it cannot draw gets the reason, and the next one is drawn",
  { skip: pngUnavailable() ?? false },
  async () => {
    // One unit wide at a place where single precision cannot tell its two sides apart.
    const far =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="100000000 -1 1 1">` +
      `<line x1="100000000" y1="0" x2="100000001" y2="-1" stroke="#000"/></svg>`;

    await assert.rejects(toPNG(far, 10), (error: Error) => {
      assert.ok(error instanceof RendererCrashed);
      assert.match(error.message, /^No PNG: the renderer @resvg\/resvg-js could not draw this/);

      return true;
    });
    const { png } = await toPNG(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>`, 10);
    assert.equal(png.subarray(1, 4).toString(), "PNG");
  },
);

test("a font file is a face of the font only when it names itself so", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "tsdraft-fonts-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const shipped = readFileSync(SHIPPED.file);
  assert.equal(familyName(shipped), "JetBrains Mono");
  assert.equal(familyName(shipped.subarray(0, 40)), undefined);
  // The file states how tall its capitals are, which sizes a text set in it.
  assert.equal(capHeight(shipped), 0.73);
  assert.equal(shippedCap(), 0.73);
  assert.equal(capHeight(shipped.subarray(0, 40)), undefined);
  // Files under the names of Arial and of a font made to its widths, which hold another font.
  mkdirSync(join(dir, "deeper"));
  writeFileSync(join(dir, "arial.ttf"), shipped);
  writeFileSync(join(dir, "deeper", "LiberationSans-Regular.ttf"), shipped);
  const none = findFaces([dir, join(dir, "missing")]);
  assert.equal(none.size, 0);

  const svg = (family: string): string =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 12"><text y="10" font-size="10" ` +
    `font-family="${family.replaceAll('"', "&quot;")}" fill="#fff">WIDTH</text></svg>`;

  const [arialText, timesText] = [svg(FONTS.Arial.family), svg(FONTS["Times New Roman"].family)];
  assert.deepEqual(pngFonts(["Arial", "romans.shx"], arialText, none), [
    { font: "Arial", face: "JetBrains Mono" },
    { font: "romans.shx", face: "JetBrains Mono" },
  ]);
  const arial = { ...faceOf("Arial"), face: "Liberation Sans", file: "/fonts/a.ttf" };
  const times = { ...faceOf("Times New Roman"), face: "Times New Roman", file: "/t" };

  const both = new Map<string, Face>([
    ["Arial", arial],
    ["Times New Roman", times],
  ]);

  assert.deepEqual(pngFonts(["Arial"], arialText, both), [
    { font: "Arial", face: "Liberation Sans" },
  ]);
  assert.deepEqual(pngFonts(["Times New Roman"], timesText, both), [
    { font: "Times New Roman", face: "Times New Roman" },
  ]);
});

/** A copy of a TrueType file whose Windows names give `family`, no longer than its own, as its family. */
function renamed(bytes: Uint8Array, family: string): Uint8Array {
  const copy = new Uint8Array(bytes);
  const view = new DataView(copy.buffer);

  for (let i = 0; i < view.getUint16(4); i++) {
    const entry = 12 + i * 16;

    if (String.fromCharCode(...copy.subarray(entry, entry + 4)) !== "name") continue;
    const table = view.getUint32(entry + 8);
    const strings = table + view.getUint16(table + 4);

    for (let n = 0; n < view.getUint16(table + 2); n++) {
      const record = table + 6 + n * 12;

      if (view.getUint16(record) !== 3 || view.getUint16(record + 6) !== 1) continue;
      const offset = strings + view.getUint16(record + 10);

      for (let k = 0; k < family.length; k++) view.setUint16(offset + 2 * k, family.charCodeAt(k));
      view.setUint16(record + 8, family.length * 2);
    }
  }

  return copy;
}

test("a TrueType font's bold file is found beside its own, and the PDF is given it", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "tsdraft-fonts-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const arial = renamed(readFileSync(SHIPPED.file), "Arial");
  assert.equal(familyName(arial), "Arial");
  writeFileSync(join(dir, "arial.ttf"), arial);
  // No bold yet: the face has none.
  assert.equal(findFaces([dir]).get("Arial")?.bold, undefined);
  writeFileSync(join(dir, "arialbd.ttf"), arial);
  const found = findFaces([dir]);
  // The font's own bold is sized as the leading CAD app sizes it.
  assert.deepEqual(found.get("Arial")?.bold, {
    file: join(dir, "arialbd.ttf"),
    capHeight: capHeightOf("Arial", true),
  });
  assert.deepEqual(pdfFiles(found), {
    Arial: join(dir, "arial.ttf"),
    "Arial Bold": join(dir, "arialbd.ttf"),
  });
});

/** Pixels to a drawing unit in the pictures below, which are 60 units wide. */
const SCALE = 50;

/**
 * Draws one text in the strip from 0, 0 to 60, 6 and gives the box of its ink in drawing
 * units, as `[left, bottom, right, top]`.
 */
async function drawn(
  value: string,
  options: { font?: Font; widthFactor?: number; align?: "left" | "center" | "right" },
  known?: ReadonlyMap<string, Face>,
): Promise<[number, number, number, number]> {
  const d = createDrawing();
  const { font = "txt.shx", widthFactor = 1, align = "left" } = options;
  d.text([30, 2], value, { height: 1, align, style: { name: "S", font, widthFactor } });
  const svg = toSVG(d.build(), { view: [0, 0, 60, 6] });
  const { png } = await toPNG(svg, 60 * SCALE, known);
  const [left, top, right, bottom] = ink(decode(png));

  return [left / SCALE, 6 - bottom / SCALE, right / SCALE, 6 - top / SCALE];
}

test(
  "a txt.shx text is as long and as tall in the PNG as measureText says it plots",
  { skip: pngUnavailable() ?? false },
  async () => {
    // Capitals with flat tops and feet, which start and end with an upright.
    const value = "HIT THE LINE H";

    for (const widthFactor of [1, 0.6, 1.5]) {
      for (const align of ["left", "center", "right"] as const) {
        const what = `${align} at ${widthFactor}`;

        const { corners, length } = measureText({
          value,
          height: 1,
          at: [30, 2],
          widthFactor,
          align,
        });

        const [left, bottom, right, top] = await drawn(value, { widthFactor, align });
        // The stand-in's letters sit inside their cells, so its ink ends within a fifth of a
        // character of where the text does, and never outside it.
        const slack = (0.2 * length) / value.length + 1 / SCALE;
        assert.ok(left >= corners[0][0] - 1 / SCALE && left <= corners[0][0] + slack, what);
        assert.ok(right <= corners[1][0] + 1 / SCALE && right >= corners[1][0] - slack, what);
        // Its capitals stand on the baseline and are the text's height.
        assert.ok(Math.abs(bottom - 2) <= 1.5 / SCALE, `${what}: bottom ${bottom}`);
        assert.ok(Math.abs(top - 3) <= 1.5 / SCALE, `${what}: top ${top}`);
      }
    }
  },
);

test(
  "a picture that fits the most pixels at no width is refused",
  { skip: pngUnavailable() ?? false },
  async () => {
    for (const box of ["0 0 1 100000000", "0 0 x 1"]) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}"/>`;
      await assert.rejects(toPNG(svg, 1600), /within \d+ pixels at any width/);
    }
  },
);

test("the PNG keeps a text's spaces", { skip: pngUnavailable() ?? false }, async () => {
  const d = createDrawing();
  d.text([2, 2], "H      H", { height: 1 });
  const { png } = await toPNG(toSVG(d.build(), { view: [0, 0, 40, 6] }), 40 * SCALE);
  const pixels = decode(png);
  const [left, , right] = ink(pixels);
  // Two uprights seven characters apart, with nothing between them.
  assert.ok((right - left) / SCALE > 7);

  for (let x = left + 1.2 * SCALE; x < right - 1.2 * SCALE; x++) {
    for (let y = 0; y < pixels.height; y++) assert.ok(pixels.at(Math.round(x), y) < 128);
  }
});

test(
  "a text is as tall as it plots in whichever face draws it",
  { skip: pngUnavailable() ?? false },
  async () => {
    const value = "HIT THE LINE H";
    const { corners, length } = measureText({ value, height: 1, font: "Arial", at: [30, 2] });

    const check = ([left, bottom, right, top]: number[], what: string): void => {
      const slack = (0.2 * length) / value.length + 1 / SCALE;
      assert.ok(left! >= corners[0][0] - 1 / SCALE && left! <= corners[0][0] + slack, what);
      assert.ok(right! <= corners[1][0] + 1 / SCALE && right! >= corners[1][0] - slack, what);
      assert.ok(Math.abs(bottom! - 2) <= 1.5 / SCALE, `${what}: bottom ${bottom}`);
      assert.ok(Math.abs(top! - 3) <= 1.5 / SCALE, `${what}: top ${top}`);
    };

    // With no face for Arial, the renderer's own stands in, whose capitals are taller for
    // their size than Arial's.
    check(await drawn(value, { font: "Arial" }, new Map()), "the shipped face");
    // The machine's face for Arial, when it has one: Arial itself, or a font made to its widths.
    const own = faces().get("Arial");

    if (own) check(await drawn(value, { font: "Arial" }), own.face);
    // A face that says its capitals are half as tall as they are is drawn twice too tall.
    const wrong = new Map([["Arial", { ...faceOf("Arial"), ...SHIPPED, capHeight: 0.73 / 2 }]]);
    const [, bottom, , top] = await drawn(value, { font: "Arial" }, wrong);
    assert.ok(Math.abs(top - bottom - 2) <= 3 / SCALE);
  },
);

test(
  "the face the JSON names for Arial is the face the PNG is in",
  { skip: pngUnavailable() ?? false },
  async () => {
    const svg = (family: string): string =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 12"><text y="10" font-size="10" ` +
      `font-family="${family.replaceAll('"', "&quot;")}" fill="#fff">WIDTH</text></svg>`;

    const arial = svg(FONTS.Arial.family);
    // The same text in a family no machine has a face for is in the renderer's own typeface.
    const [inArial, inOwn] = await Promise.all([toPNG(arial, 240), toPNG(svg("monospace"), 240)]);
    const [named] = pngFonts(["Arial"], arial);
    assert.equal(named!.face !== SHIPPED.face, !inArial.png.equals(inOwn.png));
  },
);
