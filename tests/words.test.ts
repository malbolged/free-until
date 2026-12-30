import { expect, test } from "vitest";
import { DEMANDS } from "../convex/lib/stamps";
import { asked, stampText } from "../src/words";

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
