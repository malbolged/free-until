import { expect, test } from "vitest";
import { DEMANDS, type Stamp } from "../convex/lib/stamps";
import { raceLength, shownAt } from "../src/replay";
import { asked, betResult, freeOnes, stampText, timeLeft } from "../src/words";

test("a wall names its step", () => {
  expect(stampText({ stamp: "WALL", step: 4 })).toBe("Wall at step 4");
  expect(stampText({ stamp: "WALL", step: null })).toBe("Wall");
});

test("every demand the judge can report has its own words", () => {
  for (const demand of DEMANDS) {
    expect(asked({ stamp: "WALL", rule: `wall-${demand}` })).not.toBe("something");
  }
});

test("we never say nothing was asked for when we don't know", () => {
  expect(asked({ stamp: "COULDNT_TELL", rule: "no-file" })).toBe("unknown");
  expect(asked({ stamp: "NO_ROBOTS", rule: "bot-check" })).toBe("unknown");
  expect(asked({ stamp: "FREE", rule: "all-checks-passed" })).toBe("nothing");
});

const named = (name: string, stamp: Stamp, rule = "") => ({
  name,
  verdict: { stamp, rule, step: null, because: "" },
});

test("a bet is only right when the tool is free, and our own failures are no result", () => {
  expect(betResult(named("A", "FREE"))).toMatch(/^You were right/);
  expect(betResult(named("A", "WALL", "wall-account"))).toContain("asked for an account");
  expect(betResult(named("A", "FREE_BUT"))).toMatch(/^Not quite/);
  for (const stamp of ["COULDNT_TELL", "NO_ROBOTS"] as const) {
    expect(betResult(named("A", stamp))).toMatch(/^No result/);
  }
});

test("only free tools are recommended", () => {
  const all = [named("A", "FREE"), named("B", "WALL"), named("C", "FREE"), named("D", "FREE_BUT")];
  expect(freeOnes(all, "30 December")).toContain(": A and C.");
});

test("the replay never shows a stamp before that run ended", () => {
  const receipt = { lines: [{ after: 0 }, { after: 5000 }], stampedAfter: 9000 };
  expect(shownAt(receipt, 4999)).toEqual({ lines: [{ after: 0 }], stamped: false });
  expect(shownAt(receipt, 8999)).toMatchObject({ stamped: false });
  expect(shownAt(receipt, 9000)).toEqual({ lines: receipt.lines, stamped: true });
  expect(raceLength([receipt, { lines: [], stampedAfter: 12_000 }])).toBe(12_000);
});

test("the countdown reads like speech", () => {
  const hour = 3_600_000;
  expect(timeLeft(167.5 * hour)).toBe("6 days 23 hours");
  expect(timeLeft(25 * hour)).toBe("1 day 1 hour");
  expect(timeLeft(hour)).toBe("1 hour");
  expect(timeLeft(hour - 1)).toBe("Less than an hour");
});
