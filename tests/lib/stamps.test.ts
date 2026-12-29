import { expect, test } from "vitest";
import { STAMPS } from "../../convex/lib/stamps";

test("there are exactly five stamps", () => {
  expect(new Set(STAMPS).size).toBe(5);
});
