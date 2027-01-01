import { asked, type Verdict } from "../convex/lib/stamps";

export { asked, stampText } from "../convex/lib/stamps";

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

/** A race needs something to guess. This says why a job has none. */
export function whyNoRace(receipts: Named[]): string {
  if (receipts.length > 1 && receipts.every(({ verdict }) => verdict.stamp === "FREE")) {
    return `All ${receipts.length} tools gave us a clean file for nothing, so there is nothing to bet on. Use any of them.`;
  }
  return "We don’t have a race for this job right now. This is what each tool did.";
}

export const day = (time: number) =>
  new Date(time).toLocaleDateString("en-GB", { day: "numeric", month: "long" });

/** "30 to 31 December", or one day when it started and ended on the same one. */
export const between = (from: number, to: number) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long" }).formatRange(from, to);

/** Days, hours, minutes and seconds, ready for the display. */
export function countdown(ms: number): [string, string][] {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const two = (n: number) => String(n).padStart(2, "0");
  return [
    [String(Math.floor(seconds / 86_400)), "days"],
    [two(Math.floor(seconds / 3600) % 24), "hrs"],
    [two(Math.floor(seconds / 60) % 60), "min"],
    [two(seconds % 60), "sec"],
  ];
}

/** The short answer at the top of a job's page. Tools we are not sure about are never held against anyone. */
export function oneIn(free: number, tried: number, unsure = 0): string {
  if (unsure > 0) {
    const sure = tried > unsure ? `${oneIn(free, tried - unsure)} ` : "";
    return `${sure}We couldn’t tell for ${unsure}${sure ? " more" : ""}.`;
  }
  if (free === 0) return `None of the ${tried} tools we tried is free all the way.`;
  if (free === tried) {
    return tried === 1
      ? "Yes. The one tool we tried is free all the way."
      : `Yes. All ${tried} tools we tried are free all the way.`;
  }
  return `Sometimes. ${free} of the ${tried} tools we tried ${free === 1 ? "is" : "are"} free all the way.`;
}

export const pressed = (lines: { text: string }[]) =>
  lines.filter(({ text }) => text.startsWith("Pressed")).length;

/** How many buttons a person has to press, read from the receipt itself. */
export function presses(lines: { text: string }[]): string {
  const count = pressed(lines);
  return count === 1 ? "1 press" : `${count} presses`;
}

/** "39 of 44 (89%)". Never rounds a miss away: only a full score is 100%. */
export function share(part: number, whole: number): string {
  if (whole === 0) return "none yet";
  const percent = part === whole ? 100 : Math.min(99, Math.round((part / whole) * 100));
  return `${part} of ${whole} (${percent}%)`;
}
