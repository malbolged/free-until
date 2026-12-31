import type { Verdict } from "./stamps";

type Said = { name: string; says: { quote: string } | null; verdict: Verdict };

/** The most telling quotes are about signing up or watermarks, because we can check those. */
const CLEAR = /sign.?up|sign.?in|account|registration|watermark/i;

/**
 * Puts what tools say next to what happened. A quote held up when the tool got a FREE stamp.
 * The rest are gaps: we show both sides and leave the judging to the reader. When we don't know
 * what happened, the quote is not counted at all.
 */
export function compare<Receipt extends Said>(receipts: Receipt[]) {
  const said = receipts.filter(
    ({ says, verdict }) => says && ["FREE", "FREE_BUT", "WALL"].includes(verdict.stamp),
  );
  const missed = said
    .filter(({ verdict }) => verdict.stamp !== "FREE")
    .toSorted((a, b) => Number(isClear(b)) - Number(isClear(a)));
  // One tool can do several jobs. Showing it three times would be piling on.
  const gaps = missed.filter(({ name }, n) => missed.findIndex((one) => one.name === name) === n);
  return { total: said.length, held: said.length - missed.length, gaps };
}

const isClear = ({ says }: Said) => CLEAR.test(says?.quote ?? "");
