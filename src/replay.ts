import type { FunctionReturnType } from "convex/server";
import type { api } from "../convex/_generated/api";
import type { Verdict } from "../convex/lib/stamps";

export type Race = NonNullable<FunctionReturnType<typeof api.races.latest>>;
type Timed = { lines: { after: number }[]; stampedAfter: number };

/** The replay runs this much faster than the real thing. */
export const SPEED = 4;

/** What one receipt shows at this moment of the race, in milliseconds of real time. */
export function shownAt<T extends Timed>(receipt: T, clock: number) {
  return {
    lines: receipt.lines.filter((line) => line.after <= clock) as T["lines"],
    stamped: clock >= receipt.stampedAfter,
  };
}

export const raceLength = (receipts: Timed[]) =>
  Math.max(0, ...receipts.map((receipt) => receipt.stampedAfter));

/** One square per step, and one more for the finish line. */
export const trackLength = (receipts: Timed[]) =>
  Math.max(1, ...receipts.map((receipt) => receipt.lines.length)) + 1;

/** How far along its lane a robot is, from 0 to 1. Only a returned file crosses the line. */
export function placeAt(
  receipt: Timed & { verdict: Pick<Verdict, "stamp"> },
  clock: number,
  squares: number,
): number {
  const done = shownAt(receipt, clock).lines.length;
  const gotFile = receipt.verdict.stamp === "FREE" || receipt.verdict.stamp === "FREE_BUT";
  if (gotFile && done === receipt.lines.length) return 1;
  return done / squares;
}
