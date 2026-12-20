// A drawing's date: the day it states as created and last updated, which the writers give as the
// leading CAD app holds a day, its Julian day number, the count of days from 1 January 4713 BC on
// the Julian calendar, whose day starts at midnight in the leading CAD app's use.

import { isString } from "./guards.ts";

/** The Julian day number of 1 January 1970, the day `Date` counts from. */
const UNIX_DAY = 2_440_588;

/** What is wrong with a drawing's date that is not a day of the calendar as YYYY-MM-DD. */
export const DATE_FORM =
  "date must be a day of the calendar as YYYY-MM-DD, such as 2026-12-20, from year 0001 on";

/**
 * The Julian day number of `date`, a day as YYYY-MM-DD on the Gregorian calendar, or undefined
 * for a string that is not one: 2461395 for 2026-12-20.
 */
export function julianDay(date: string): number | undefined {
  const found = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);

  if (!found) return undefined;
  const [year, month, day] = [Number(found[1]), Number(found[2]), Number(found[3])];

  if (year < 1) return undefined;
  // A year below 100 is set as given, where `Date.UTC` would take it for one of the 1900s.
  const at = new Date(0);
  at.setUTCFullYear(year, month - 1, day);

  if (at.getUTCFullYear() !== year || at.getUTCMonth() !== month - 1 || at.getUTCDate() !== day)
    return undefined;

  return Math.round(at.getTime() / 86_400_000) + UNIX_DAY;
}

/** What is wrong with a drawing's `date`, of any type, or undefined for a day as YYYY-MM-DD. */
export function dateProblem(drawing: { readonly date?: unknown }): string | undefined {
  const date = drawing.date;

  return isString(date) && julianDay(date) !== undefined ? undefined : DATE_FORM;
}
