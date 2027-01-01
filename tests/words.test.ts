import { expect, test } from "vitest";
import { pressed } from "../convex/lib/receipt";
import { DEMANDS, type Stamp } from "../convex/lib/stamps";
import { placeAt, raceLength, shownAt } from "../src/replay";
import {
  asked,
  betResult,
  freeOnes,
  countdown,
  stampText,
  whyNoRace,
  oneIn,
  presses,
} from "../src/words";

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

test("we only call every tool free when every tool was", () => {
  const free = [named("A", "FREE"), named("B", "FREE")];
  expect(whyNoRace(free)).toMatch(/^All 2 tools/);
  expect(whyNoRace([...free, named("C", "COULDNT_TELL")])).not.toContain("All");
  expect(whyNoRace([named("A", "FREE")])).not.toContain("All");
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

test("the countdown never goes below zero", () => {
  const digits = (ms: number) => countdown(ms).map(([number]) => number);
  expect(digits(6 * 86_400_000 + 3_723_000)).toEqual(["6", "01", "02", "03"]);
  expect(digits(-5)).toEqual(["0", "00", "00", "00"]);
});

test("only a robot with a file crosses the finish line", () => {
  const at = (stamp: Stamp, clock: number) =>
    placeAt(
      { lines: [{ after: 0 }, { after: 100 }], stampedAfter: 200, verdict: { stamp } },
      clock,
      5,
    );
  expect(at("FREE", -1)).toBe(0);
  expect(at("FREE", 50)).toBe(0.2);
  expect(at("FREE", 100)).toBe(1);
  expect(at("FREE_BUT", 100)).toBe(1);
  expect(at("WALL", Infinity)).toBe(0.4);
  expect(at("COULDNT_TELL", Infinity)).toBe(0.4);
});

test.each([
  [0, 4, "None of the 4 tools we tried is free all the way."],
  [1, 3, "Sometimes. 1 of the 3 tools we tried is free all the way."],
  [5, 6, "Sometimes. 5 of the 6 tools we tried are free all the way."],
  [7, 7, "Yes. All 7 tools we tried are free all the way."],
  [1, 1, "Yes. The one tool we tried is free all the way."],
])("answers %i free of %i in one sentence", (free, tried, answer) => {
  expect(oneIn(free, tried)).toBe(answer);
});

test("never counts a tool we are not sure about as one that is not free", () => {
  expect(oneIn(4, 5, 1)).toBe(
    "Yes. All 4 tools we tried are free all the way. We couldn’t tell for 1 more.",
  );
  expect(oneIn(0, 2, 2)).toBe("We couldn’t tell for 2.");
});

test("counts only what a person has to press", () => {
  const lines = ["Opened the page", "Gave it our sample file", "Pressed “Go”"].map((text) => ({
    text,
  }));
  expect(presses(pressed(lines))).toBe("1 press");
  expect(presses(pressed([...lines, { text: "Pressed “Download”" }]))).toBe("2 presses");
});
