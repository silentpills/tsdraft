// What tsdraft's R2018 DXF works out for a layout and does not export: the sizes of its page setup,
// its limits, and the view of the viewport the leading CAD app keeps for the sheet as a whole. They
// are stated here, and the writer's tests hold them to what toDXF prints.
import { paperInfo, paperName, type PaperInfo } from "../../papers.ts";
import type { Layout } from "../../drawing.ts";
import { capped, dxfDouble } from "./numbers.ts";

const MM_PER_INCH = 25.4;

/** What tsdraft knows of a layout's paper, which `lint` has checked is one of its papers. */
export function paperOf(layout: Layout): PaperInfo {
  const paper = paperInfo(layout.paper);

  if (paper === undefined) {
    throw new RangeError(`paper ${paperName(layout.paper)} is not one of tsdraft's`);
  }

  return paper;
}

/**
 * A paper length in millimetres as a page setup holds it. The leading CAD app keeps the nearest
 * number that fits in four bytes, 914.4000244140625 for 36 inches, and tsdraft's DXF prints that
 * with 6 decimals.
 */
function millimetres(length: number, paper: PaperInfo): number {
  return Math.fround(paper.units === "in" ? length * MM_PER_INCH : length);
}

/**
 * The lengths of a layout's page setup, in millimetres as tsdraft's DXF prints them, and the
 * plot's rotation. The margins and the size are the medium's, in its own orientation.
 */
export interface PageSetup {
  /** The strip at each edge of the medium that the plotter does not print: left, bottom, right, top. */
  margins: [number, number, number, number];
  width: number;
  height: number;
  /** The plot's rotation onto the medium, as DXF group 73 holds it. */
  rotation: number;
  /** The part of the sheet that prints, in paper units: the layout's limits. */
  limits: { min: [number, number]; max: [number, number] };
}

export function pageSetup(paper: PaperInfo): PageSetup {
  const [left, bottom, right, top] = paper.printable;
  const mm = (length: number): number => millimetres(length, paper);

  const back = (length: number): number =>
    dxfDouble(capped(paper.units === "in" ? length / MM_PER_INCH : length));

  const layout = [left, bottom, paper.width - right, paper.height - top] as const;

  // A plot turned onto a medium held upright puts the layout's bottom edge on the medium's left.
  const margins: readonly [number, number, number, number] =
    paper.medium.rotation === 0 ? layout : [layout[1], layout[2], layout[3], layout[0]];

  const [first, second, third, fourth] = margins;

  const written = (margin: number): number => dxfDouble(mm(margin));

  return {
    margins: [written(first), written(second), written(third), written(fourth)],
    width: dxfDouble(mm(paper.medium.width)),
    height: dxfDouble(mm(paper.medium.height)),
    rotation: paper.medium.rotation,
    limits: {
      min: [back(mm(left)), back(mm(bottom))],
      max: [
        back(mm(paper.width) - mm(paper.width - right)),
        back(mm(paper.height) - mm(paper.height - top)),
      ],
    },
  };
}

/** Width over height of a sheet's own viewport, as the core writes it. */
const ASPECT = 1.6;

/** A sheet's own viewport: its center on the paper, and its size. */
export interface SheetView {
  center: [number, number];
  width: number;
  height: number;
}

/**
 * The viewport the leading CAD app keeps for a sheet as a whole: centered on the paper, and a tenth
 * larger than the paper needs at that aspect, so the layout opens on its sheet.
 */
export function sheetView(paper: PaperInfo): SheetView {
  const height = Math.max(paper.height, paper.width / ASPECT) * 1.1;

  return {
    center: [dxfDouble(paper.width / 2), dxfDouble(paper.height / 2)],
    width: dxfDouble(height * ASPECT),
    height: dxfDouble(height),
  };
}

/** In a viewport's status: the view is locked against zooming. */
export const VIEW_LOCKED = 0x4000;

/**
 * In a viewport's status: a bit the leading CAD app sets on every viewport, and the UCS icon's two.
 */
export const VIEW_STATUS = 0x8000 | 0x40 | 0x20;

/**
 * A page setup's flags, DXF group 70: 16 a standard scale, 32 plot with plot styles, 128 plot
 * with lineweights, 512 draw the viewports first. The model tab's setup also has 1024, which
 * marks it as the model's, and 8192, which marks a setup no plotter has been given to.
 */
export const PLOT_FLAGS = 16 | 32 | 128 | 512;
export const MODEL_PLOT_FLAGS = PLOT_FLAGS | 1024 | 8192;

/**
 * The flags of a page setup the drawing gives the model tab: 32, 128, 512 and 1024, without 16, so
 * it plots at its custom scale.
 */
export const MODEL_SETUP_FLAGS = 32 | 128 | 512 | 1024;
