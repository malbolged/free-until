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

type Named = { name: string; verdict: Verdict };

/** Tells someone how their bet went. */
export function betResult({ name, verdict }: Named): string {
  switch (verdict.stamp) {
    case "FREE":
      return `You were right. ${name} is free all the way.`;
    case "FREE_BUT":
      return `Not quite. ${name} gave us the file, with a catch.`;
    case "WALL":
      return `Not this one. ${name} asked for ${asked(verdict)} before the download.`;
    case "COULDNT_TELL":
      return `No result. Our robot could not finish on ${name}.`;
    case "NO_ROBOTS":
      return `No result. ${name} asks robots to stay out.`;
  }
}

/** The useful answer: which tools to go and use. */
export function freeOnes(receipts: Named[], ran: string): string {
  const names = receipts.filter(({ verdict }) => verdict.stamp === "FREE").map(({ name }) => name);
  const list = new Intl.ListFormat("en-GB").format(names);
  return `Free all the way to the download on ${ran}: ${list}.`;
}

export const day = (time: number) =>
  new Date(time).toLocaleDateString("en-GB", { day: "numeric", month: "long" });

export function timeLeft(ms: number): string {
  const hours = Math.floor(ms / 3_600_000);
  const count = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;
  if (hours < 1) return "Less than an hour";
  if (hours < 24) return count(hours, "hour");
  return `${count(Math.floor(hours / 24), "day")} ${count(hours % 24, "hour")}`;
}

/** "39 of 44 (89%)". Never rounds a miss away: only a full score is 100%. */
export function share(part: number, whole: number): string {
  if (whole === 0) return "none yet";
  const percent = part === whole ? 100 : Math.min(99, Math.round((part / whole) * 100));
  return `${part} of ${whole} (${percent}%)`;
}
