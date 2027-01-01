import type { Verdict } from "./stamps";

type Side = { name: string; verdict: Verdict; presses: number };

const BEST = ["FREE", "FREE_BUT", "WALL"];

/** Says which of two tools for one job we would press Download on, and why. It never guesses. */
export function versus(a: Side, b: Side): string {
  const unsure = [a, b].filter(({ verdict }) => !BEST.includes(verdict.stamp));
  if (unsure.length === 2) return "We could not tell for either of them, so nobody wins.";
  const [odd] = unsure;
  if (odd) return `We could not tell what ${odd.name} does, so there is no fair winner.`;

  const [first, second] = [a, b].toSorted(
    (one, two) => BEST.indexOf(one.verdict.stamp) - BEST.indexOf(two.verdict.stamp),
  ) as [Side, Side];
  if (first.verdict.stamp === second.verdict.stamp) {
    if (first.verdict.stamp === "WALL") return "Neither. Both stopped us before the download.";
    if (first.verdict.stamp === "FREE_BUT") return "Both give you the file, and both have a catch.";
    if (a.presses === b.presses) return "A tie. Both are free, with the same number of presses.";
    const quick = a.presses < b.presses ? a : b;
    return `Both are free. ${quick.name} takes fewer presses.`;
  }
  if (first.verdict.stamp === "FREE") {
    return second.verdict.stamp === "WALL"
      ? `${first.name}. It gave us the file for nothing, and ${second.name} stopped us first.`
      : `${first.name}. It gave us the file with no catch, and ${second.name} had one.`;
  }
  return `${first.name}, just. It has a catch, but ${second.name} stopped us before the download.`;
}
