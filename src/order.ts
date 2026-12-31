import type { Verdict } from "../convex/lib/stamps";
import { pressed } from "./words";

type Sortable = {
  verdict: Verdict;
  lines: { text: string }[];
  trackers: { names: string[] } | null;
};

/** Best news first, so the tools worth using are at the front. */
const ORDER = ["FREE", "FREE_BUT", "WALL", "COULDNT_TELL", "NO_ROBOTS"];

export const ORDERS = {
  best: "Free first",
  presses: "Fewest presses",
  trackers: "Fewest trackers",
};
export type Order = keyof typeof ORDERS;

/** A tool with fewer presses is no use when it hides a wall, so the stamp always counts first. */
export function sorted<T extends Sortable>(receipts: T[], order: Order): T[] {
  const less = (one: T) =>
    order === "presses" ? pressed(one.lines) : (one.trackers?.names.length ?? Infinity);
  return receipts.toSorted((a, b) => {
    const stamps = ORDER.indexOf(a.verdict.stamp) - ORDER.indexOf(b.verdict.stamp);
    if (stamps !== 0 || order === "best") return stamps;
    // Two tools we never counted are equal, not "Infinity minus Infinity".
    return less(a) === less(b) ? 0 : less(a) - less(b);
  });
}
