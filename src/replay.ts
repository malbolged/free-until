import type { FunctionReturnType } from "convex/server";
import type { api } from "../convex/_generated/api";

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
