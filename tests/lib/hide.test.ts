import { expect, test } from "vitest";
import { hide } from "../../convex/lib/hide";

const link = "https://example.com/my page?id=1&b=2";

test("hides a link, plain or inside an address", () => {
  const text = `Timed out on https://tool.example/?data=${encodeURIComponent(link)} after ${link}`;
  expect(hide(text, [link])).toBe("Timed out on https://tool.example/?data=[typed] after [typed]");
});

test("leaves short values alone, so a report stays readable", () => {
  expect(hide("Step 1 of 12", ["1"])).toBe("Step 1 of 12");
});
