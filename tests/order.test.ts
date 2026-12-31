import { expect, test } from "vitest";
import type { Stamp } from "../convex/lib/stamps";
import { sorted } from "../src/order";

const tool = (name: string, stamp: Stamp, presses: number, trackers: number | null) => ({
  name,
  verdict: { stamp, step: null, rule: "", because: "" },
  lines: Array.from({ length: presses }, () => ({ text: "Pressed “Go”" })),
  trackers: trackers === null ? null : { names: Array<string>(trackers).fill("Ads") },
});
const tools = [
  tool("wall", "WALL", 0, 0),
  tool("slow", "FREE", 5, 1),
  tool("nosy", "FREE", 2, 9),
  tool("new", "FREE", 3, null),
];
const names = (order: Parameters<typeof sorted>[1]) => sorted(tools, order).map(({ name }) => name);

test("a wall is never first, whatever we sort by", () => {
  for (const order of ["best", "presses", "trackers"] as const) {
    expect(names(order).at(-1)).toBe("wall");
  }
});

test("sorts by presses, then by trackers", () => {
  expect(names("presses")).toEqual(["nosy", "new", "slow", "wall"]);
  // A tool we never counted goes behind the ones we did.
  expect(names("trackers")).toEqual(["slow", "nosy", "new", "wall"]);
});
