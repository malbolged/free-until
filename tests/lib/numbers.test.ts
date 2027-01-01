import { expect, test } from "vitest";
import { numbersFrom } from "../../convex/lib/numbers";
import type { Stamp } from "../../convex/lib/stamps";

const tool = (stamp: Stamp, presses = 2, step: number | null = null, rule = "") => ({
  verdict: { stamp, step, rule, because: "" },
  presses,
  trackers: { names: Array<string>(presses).fill("Ads") },
});
const board = [
  {
    title: "QR",
    receipts: [tool("FREE", 1), tool("WALL", 2, 4, "wall-email"), tool("COULDNT_TELL")],
  },
  { title: "PDF", receipts: [tool("FREE", 3), tool("FREE", 1)] },
  { title: "Nothing known", receipts: [tool("COULDNT_TELL")] },
];
const chart = (title: string) => numbersFrom(board).find((one) => one.title.startsWith(title));

test("a tool we could not judge is counted nowhere", () => {
  expect(chart("Which jobs")?.bars).toEqual([
    { label: "PDF", count: 2, of: 2 },
    { label: "QR", count: 1, of: 2 },
  ]);
  expect(chart("Which jobs")?.short).toContain("3 of 4 tools");
});

test("the bars of every chart add up to the tools behind it", () => {
  for (const { bars, tools, title } of numbersFrom(board)) {
    const sum = bars.reduce(
      (total, { count, of }) => total + (title.startsWith("Which") ? of : count),
      0,
    );
    expect(sum, title).toBe(tools);
  }
});

test("an empty number in the middle keeps its place", () => {
  expect(chart("How many presses")?.bars.map(({ label, count }) => [label, count])).toEqual([
    ["1 press", 2],
    ["2 presses", 0],
    ["3 presses", 1],
  ]);
  expect(chart("What do the walls")?.bars).toEqual([{ label: "your email", count: 1, of: 1 }]);
});

test("without receipts there is nothing to draw", () => {
  expect(numbersFrom([])).toEqual([]);
});
