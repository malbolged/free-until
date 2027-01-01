import type { Verdict } from "../convex/lib/stamps";

type Askable = { slug: string; verdict: Verdict; moment: { photo: string } | null };

/** How many photos one game has. */
export const ROUNDS = 10;

/**
 * Ten receipts with a photo, as many free ones as not when there are enough. Most tools we tried
 * are free, so without this "always say free" would win every game.
 */
export function pickRounds<T extends Askable>(
  receipts: readonly T[],
  random: () => number = Math.random,
): T[] {
  const shuffled = receipts
    .filter(({ moment, verdict }) => moment && ["FREE", "FREE_BUT", "WALL"].includes(verdict.stamp))
    .map((receipt) => ({ receipt, at: random() }))
    .toSorted((a, b) => a.at - b.at)
    .map(({ receipt }) => receipt);
  const caught = shuffled.filter(({ verdict }) => verdict.stamp !== "FREE").slice(0, ROUNDS / 2);
  const free = shuffled
    .filter(({ verdict }) => verdict.stamp === "FREE")
    .slice(0, ROUNDS - caught.length);
  const picked = new Set([...caught, ...free]);
  return shuffled.filter((receipt) => picked.has(receipt));
}

export function praise(score: number, rounds: number): string {
  if (score === rounds) return "Nobody fools you.";
  if (score > rounds / 2) return "You have been on the internet before.";
  return "Don’t worry. They are built to look free.";
}
