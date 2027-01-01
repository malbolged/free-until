import { expect, test } from "vitest";
import { badge } from "../../convex/lib/badge";

const ranAt = Date.UTC(2027, 0, 1, 9);

test("a badge names the stamp and the day", () => {
  const free = badge({ verdict: { stamp: "FREE", step: null }, ranAt });
  expect(free).toContain('aria-label="Free Until: Free, 1 Jan 2027"');
  expect(badge({ verdict: { stamp: "WALL", step: 4 }, ranAt })).toContain("Wall at step 4");
});

test("without a public stamp it says so, and shows no day", () => {
  expect(badge(null)).toContain('aria-label="Free Until: Being checked"');
});
