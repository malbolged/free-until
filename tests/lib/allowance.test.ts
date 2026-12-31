import { expect, test } from "vitest";
import { renewedAt } from "../../convex/lib/allowance";

test.each([
  ["2026-12-31T19:20:00Z", "2026-12-31T08:00:00Z"],
  ["2026-12-31T07:59:59Z", "2026-12-30T08:00:00Z"],
  ["2027-01-01T08:00:00Z", "2027-01-01T08:00:00Z"],
  ["2027-07-01T12:00:00Z", "2027-07-01T07:00:00Z"],
])("at %s it was last renewed at %s", (now, renewed) => {
  expect(new Date(renewedAt(Date.parse(now))).toISOString()).toBe(new Date(renewed).toISOString());
});
