import type { Verdict } from "../convex/lib/stamps";

const DEMANDS: Record<string, string> = {
  "wall-account": "an account",
  "wall-email": "your email",
  "wall-phone": "your phone number",
  "wall-card": "your card",
  "wall-payment": "money",
};

export function stampText({ stamp, step }: Pick<Verdict, "stamp" | "step">): string {
  switch (stamp) {
    case "FREE":
      return "Free";
    case "FREE_BUT":
      return "Free, but";
    case "WALL":
      return step === null ? "Wall" : `Wall at step ${step}`;
    case "COULDNT_TELL":
      return "Couldn’t tell";
    case "NO_ROBOTS":
      return "No robots";
  }
}

/** The bottom line of the receipt. We only say "nothing" when a file really came back. */
export function asked({ stamp, rule }: Pick<Verdict, "stamp" | "rule">): string {
  if (stamp === "WALL") return DEMANDS[rule] ?? "something";
  return stamp === "FREE" || stamp === "FREE_BUT" ? "nothing" : "unknown";
}
