import { asked, type Verdict } from "./stamps";

type Receipt = { verdict: Verdict; presses: number; trackers: { names: string[] } | null };
type Job = { title: string; receipts: readonly Receipt[] };
export type Bar = { label: string; count: number; of: number };
export type Chart = { title: string; short: string; bars: Bar[]; tools: number };

/** With fewer tools than this, a share says more about luck than about tools. */
export const FEW = 5;
const SURE = ["FREE", "FREE_BUT", "WALL"];

/** What all the receipts say together. Tools we could not judge are never counted against anyone. */
export function numbersFrom(board: readonly Job[]): Chart[] {
  const sure = (receipts: readonly Receipt[]) =>
    receipts.filter(({ verdict }) => SURE.includes(verdict.stamp));
  const all = sure(board.flatMap(({ receipts }) => receipts));
  const free = all.filter(({ verdict }) => verdict.stamp === "FREE");
  const walls = all.filter(({ verdict }) => verdict.stamp === "WALL");
  const counted = all.filter(({ trackers }) => trackers !== null);

  const byJob = board
    .map(({ title, receipts }) => {
      const known = sure(receipts);
      const good = known.filter(({ verdict }) => verdict.stamp === "FREE").length;
      return { label: title, count: good, of: known.length };
    })
    .filter(({ of }) => of > 0)
    .toSorted((a, b) => b.count / b.of - a.count / a.of || b.of - a.of);
  const [worst] = byJob.toReversed();
  const byDemand = tally(walls, ({ verdict }) => asked(verdict));
  const byStep = spread(walls, ({ verdict }) => verdict.step ?? 0, "step");
  const byPresses = spread(free, ({ presses }) => presses, "press", "presses");
  const noTrackers = counted.filter(({ trackers }) => trackers?.names.length === 0).length;

  const charts: Chart[] = [
    {
      title: "Which jobs are really free?",
      short: `${free.length} of ${all.length} tools gave us the file for nothing.${
        worst && worst.count < worst.of
          ? ` The hardest job was “${worst.label}”, with ${worst.count} of ${worst.of}.`
          : ""
      }`,
      bars: byJob,
      tools: all.length,
    },
    {
      title: "What do the walls ask for?",
      short: byDemand[0]
        ? `Most often ${byDemand[0].label}: ${byDemand[0].count} of ${walls.length} walls.`
        : "We met no walls.",
      bars: byDemand,
      tools: walls.length,
    },
    {
      title: "How far do you get before the wall?",
      short: `All ${walls.length} let us start first. This is the step where each one stopped us.`,
      bars: byStep,
      tools: walls.length,
    },
    {
      title: "How many presses does a free file take?",
      short: "Only tools that are free all the way are counted here.",
      bars: byPresses,
      tools: free.length,
    },
    {
      title: "How many trackers does the page call?",
      short: `${noTrackers} of ${counted.length} pages called none of the companies on our list.`,
      bars: spread(counted, ({ trackers }) => Math.min(6, trackers?.names.length ?? 0), "", "", 6),
      tools: counted.length,
    },
  ];
  return charts.filter(({ bars }) => bars.length > 0);
}

function tally<T>(things: readonly T[], name: (thing: T) => string): Bar[] {
  const names = [...new Set(things.map(name))];
  return names
    .map((label) => ({
      label,
      count: things.filter((thing) => name(thing) === label).length,
      of: things.length,
    }))
    .toSorted((a, b) => b.count - a.count);
}

/** One bar for every number in between, also the empty ones, so the shape is honest. */
function spread<T>(
  things: readonly T[],
  value: (thing: T) => number,
  one: string,
  more = one,
  most?: number,
): Bar[] {
  if (!things.length) return [];
  const values = things.map(value);
  const low = Math.min(...values);
  return Array.from({ length: Math.max(...values) - low + 1 }, (_, n) => n + low).map((n) => ({
    label:
      n === most
        ? `${n} or more`
        : one === "step"
          ? `step ${n}`
          : `${n} ${n === 1 ? one : more}`.trim(),
    count: values.filter((found) => found === n).length,
    of: things.length,
  }));
}
