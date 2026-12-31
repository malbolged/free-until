import { expect, test } from "vitest";
import { spells } from "../../convex/lib/history";

const check = (stamp: "FREE" | "WALL", at: number, step: number | null = null) => ({
  stamp,
  step,
  at,
});

test("joins checks that said the same", () => {
  expect(spells([check("FREE", 30), check("FREE", 20), check("FREE", 10)])).toEqual([
    { stamp: "FREE", step: null, at: 30, from: 10, times: 3 },
  ]);
});

test("starts a new line when the stamp changes, and when it changes back", () => {
  const found = spells([check("FREE", 30), check("WALL", 20, 4), check("FREE", 10)]);
  expect(found.map(({ stamp }) => stamp)).toEqual(["FREE", "WALL", "FREE"]);
});

test("a wall that moved one step is the same wall", () => {
  expect(spells([check("WALL", 20, 5), check("WALL", 10, 4)])).toMatchObject([
    { step: 5, times: 2 },
  ]);
});

test("nothing checked, nothing said", () => expect(spells([])).toEqual([]));
