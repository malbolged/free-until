const DAY = 86_400_000;
const KEY = "free-until-days";

export type Answer = "right" | "wrong" | "unsure";
export type Days = Record<string, Answer>;

/** A day starts at the same moment for everyone, whatever their clock says. */
export const dayOf = (now: number) => new Date(now).toISOString().slice(0, 10);

/** Always the same number for the same words. */
function mix(words: string) {
  let sum = 2166136261;
  for (const letter of words) sum = Math.imul(sum ^ letter.charCodeAt(0), 16777619);
  sum = Math.imul(sum ^ (sum >>> 15), 2246822507);
  return (sum ^ (sum >>> 13)) >>> 0;
}

const first = (jobs: readonly string[], day: string) =>
  jobs.toSorted((a, b) => mix(day + b) - mix(day + a))[0];

/**
 * The same job for everybody, all day long. Each job draws a number and the highest wins, so when
 * another race comes or goes during the day, the pick almost never changes.
 */
export function raceOfTheDay(jobs: readonly string[], now: number): string | undefined {
  const yesterday = first(jobs, dayOf(now - DAY));
  const others = jobs.filter((job) => job !== yesterday);
  return first(others.length ? others : jobs, dayOf(now));
}

/** Days in a row with an answer. Today may still be open. */
export function streak(days: Days, now: number): number {
  let at = days[dayOf(now)] ? now : now - DAY;
  let count = 0;
  for (; days[dayOf(at)]; at -= DAY) count += 1;
  return count;
}

const SQUARES: Record<Answer, string> = { right: "🟩", wrong: "🟥", unsure: "⬜" };

/** Something to send to friends. It never says which tools were free, so they can still play. */
export function card(title: string, days: Days, now: number, link: string): string {
  const week = Array.from({ length: 7 }, (_, n) => days[dayOf(now - (6 - n) * DAY)]);
  const played = week.flatMap((answer) => (answer ? [SQUARES[answer]] : []));
  const row = streak(days, now);
  return [
    `Free Until, race of the day: ${title}`,
    `${played.join("")}${row > 1 ? ` ${row} days in a row` : ""}`,
    link,
  ].join("\n");
}

/** "5 hours" until everybody gets a new race. */
export function untilNext(now: number): string {
  const minutes = Math.ceil((DAY - (now % DAY)) / 60_000);
  if (minutes < 60) return minutes === 1 ? "1 minute" : `${minutes} minutes`;
  const hours = Math.round(minutes / 60);
  return hours === 1 ? "1 hour" : `${hours} hours`;
}

export function knownDays(): Days {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Days;
  } catch {
    // Storage is blocked or broken. Then every day is the first one.
    return {};
  }
}

/** Kept on this device only. The first answer of a day counts. */
export function keep(answer: Answer, now: number): Days {
  const days = { [dayOf(now)]: answer, ...knownDays() };
  try {
    localStorage.setItem(KEY, JSON.stringify(days));
  } catch {
    // Nothing to do. The card still works for today.
  }
  return days;
}
