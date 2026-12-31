import type { Verdict } from "./stamps";

type Trick = { name: string; means: string; rules: string[] };

/** The ways a free tool turns out not to be free, by the rule that caught it. */
const TRICKS: Trick[] = [
  {
    name: "The late email",
    means: "You ask for your file, and it wants your email first.",
    rules: ["wall-email"],
  },
  {
    name: "The late sign-up",
    means: "You ask for your file, and it wants you to make an account first.",
    rules: ["wall-account", "wall-phone"],
  },
  {
    name: "The bill at the end",
    means: "The file is ready, and it costs money.",
    rules: ["wall-payment", "wall-card"],
  },
  {
    name: "The middleman",
    means: "Your QR code opens their address first. If they switch it off, your code is dead.",
    rules: ["check-destination"],
  },
  {
    name: "The stamp on your work",
    means: "You get the file, with their name or logo on it.",
    rules: ["check-clean", "check-untouched"],
  },
  {
    name: "The small version",
    means: "You get the file, but smaller or worse than what you gave them.",
    rules: ["check-size", "check-bigger"],
  },
];

/** Groups the receipts by the trick that was used, the most common one first. */
export function tricksIn<T extends { verdict: Verdict }>(receipts: readonly T[]) {
  return TRICKS.map(({ name, means, rules }) => ({
    name,
    means,
    met: receipts.filter(
      ({ verdict: { stamp, rule } }) =>
        (stamp === "WALL" || stamp === "FREE_BUT") && rules.includes(rule),
    ),
  }))
    .filter(({ met }) => met.length > 0)
    .toSorted((a, b) => b.met.length - a.met.length);
}
