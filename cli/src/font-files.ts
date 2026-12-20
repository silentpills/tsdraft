// A standard can name a file inside its own project. An imported drawing can
// supply a style and a family name but never tells the command what to open.
import { lstatSync } from "node:fs";
import { join } from "node:path";
import { types } from "node:util";
import type { Standard } from "tsdraft";
import { isObject, isString } from "./guards.ts";

/** Take only an ordinary list of strings, never an accessor or a proxy from a module. */
export function standardFontFiles(standard: Pick<Standard, "fontFiles"> | undefined): string[] {
  if (!isObject(standard) || types.isProxy(standard)) return [];
  const files: unknown = Object.getOwnPropertyDescriptor(standard, "fontFiles")?.value;

  if (!isObject(files) || types.isProxy(files) || !Array.isArray(files) || files.length > 64)
    return [];
  const paths: string[] = [];

  for (let i = 0; i < files.length; i++) {
    const path: unknown = Object.getOwnPropertyDescriptor(files, i)?.value;

    if (!isString(path) || path.length > 512) return [];
    paths.push(path);
  }

  return paths;
}

/** Check the path again in each process that reads a file. No links, even in its parents. */
export function projectFontPath(root: string, file: string): string | undefined {
  if (
    !isString(file) ||
    file.length > 512 ||
    !/\.(ttf|otf)$/i.test(file) ||
    /[\\:*?"<>|]/.test(file)
  )
    return undefined;
  let path = root;

  try {
    for (const part of file.split("/")) {
      if (!part || /^[ .]+$/.test(part)) return undefined;
      path = join(path, part);

      if (lstatSync(path).isSymbolicLink()) return undefined;
    }
  } catch {
    return undefined;
  }

  return path;
}
