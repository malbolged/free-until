import { expect, test } from "vitest";
import { questionsAbout } from "../../convex/lib/questions";
import type { Stamp } from "../../convex/lib/stamps";
import { tricksIn } from "../../convex/lib/tricks";

const tool = (name: string, stamp: Stamp, rule: string) => ({
  name,
  verdict: { stamp, step: null, rule, because: "" },
});
const tools = [
  tool("Good", "FREE", "all-checks-passed"),
  tool("Mail", "WALL", "wall-email"),
  tool("Logo", "FREE_BUT", "check-clean"),
  tool("Label", "FREE_BUT", "check-untouched"),
  tool("Lost", "COULDNT_TELL", "no-file"),
];

test("groups tools by trick, the most common first, and leaves out tricks nobody used", () => {
  const found = tricksIn(tools).map(({ name, met }) => [name, met.map((one) => one.name)]);
  expect(found).toEqual([
    ["The stamp on your work", ["Logo", "Label"]],
    ["The late email", ["Mail"]],
  ]);
});

test("a run that got stuck is never called a trick", () => {
  expect(tricksIn([tool("Lost", "COULDNT_TELL", "check-clean")])).toEqual([]);
});

test("answers name only the tools the receipts back up", () => {
  const answers = questionsAbout(tools).map(({ answer }) => answer);
  expect(answers[0]).toMatch(/^Good\./);
  expect(answers[1]).toMatch(/^Mail stopped us/);
  expect(answers[2]).toMatch(/^Logo and Label put/);
  expect(answers[3]).toMatch(/^Lost\./);
});

test("says so when nothing is wrong, and leaves out the doubts", () => {
  const answers = questionsAbout(tools.slice(0, 1)).map(({ answer }) => answer);
  expect(answers).toHaveLength(3);
  expect(answers[1]).toContain("None of these stopped us");
});
