import { expect, test } from "vitest";
import { compare } from "../../convex/lib/promise";
import type { Stamp } from "../../convex/lib/stamps";

const tool = (name: string, stamp: Stamp, quote: string | null) => ({
  name,
  says: quote === null ? null : { quote },
  verdict: { stamp, step: null, rule: "", because: "" },
});

test("counts the promises that held up", () => {
  const { held, total, gaps } = compare([
    tool("A", "FREE", "Free, no account"),
    tool("B", "WALL", "Free for everyone"),
  ]);
  expect([held, total]).toEqual([1, 2]);
  expect(gaps.map(({ name }) => name)).toEqual(["B"]);
});

test("leaves out tools that promise nothing", () => {
  expect(compare([tool("A", "WALL", null)])).toEqual({ held: 0, total: 0, gaps: [] });
});

test.each(["COULDNT_TELL", "NO_ROBOTS"] as const)("never holds %s against a tool", (stamp) => {
  expect(compare([tool("A", stamp, "Free")]).total).toBe(0);
});

test("shows a tool once, but counts every promise", () => {
  const { gaps, total } = compare([
    tool("A", "FREE_BUT", "Free online tool"),
    tool("A", "FREE_BUT", "Free, no sign-up"),
  ]);
  expect(total).toBe(2);
  expect(gaps.map(({ says }) => says?.quote)).toEqual(["Free, no sign-up"]);
});

test("puts promises we can check first", () => {
  const { gaps } = compare([
    tool("Vague", "WALL", "The free tool you love"),
    tool("Clear", "FREE_BUT", "No watermark"),
  ]);
  expect(gaps.map(({ name }) => name)).toEqual(["Clear", "Vague"]);
});
