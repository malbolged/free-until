import { expect, test } from "vitest";
import type { Stamp } from "../../convex/lib/stamps";
import { versus } from "../../convex/lib/versus";

const side = (name: string, stamp: Stamp, presses = 2) => ({
  name,
  presses,
  verdict: { stamp, step: null, rule: "", because: "" },
});

test("the better stamp wins, whichever side it is on", () => {
  const free = side("Ada", "FREE");
  const wall = side("Bob", "WALL");
  expect(versus(free, wall)).toMatch(/^Ada\./);
  expect(versus(wall, free)).toBe(versus(free, wall));
  expect(versus(side("Cat", "FREE_BUT"), wall)).toMatch(/^Cat, just/);
  expect(versus(side("Cat", "FREE_BUT"), free)).toMatch(/^Ada\./);
});

test("two free tools are told apart by presses, or not at all", () => {
  expect(versus(side("Ada", "FREE", 3), side("Bob", "FREE", 1))).toContain("Bob takes fewer");
  expect(versus(side("Ada", "FREE"), side("Bob", "FREE"))).toContain("tie");
  expect(versus(side("Ada", "WALL"), side("Bob", "WALL"))).toMatch(/^Neither/);
});

test("nobody wins against a tool we could not test", () => {
  expect(versus(side("Ada", "FREE"), side("Bob", "COULDNT_TELL"))).toContain("no fair winner");
  expect(versus(side("Ada", "NO_ROBOTS"), side("Bob", "COULDNT_TELL"))).toContain("nobody wins");
});
