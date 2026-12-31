import { expect, test } from "vitest";
import { priceIn } from "../../convex/lib/price";

test.each([
  ["Upgrade to download. $4.99 / month, cancel anytime", "$4.99 / month"],
  ["Free $0 or Pro €9 per month", "€9 per month"],
  ["Pay 1,95 € now", "1,95 €"],
  ["Only US$12/yr", "US$12/yr"],
  ["Get it for £3 a download today", "£3 a download"],
])("%s", (text, price) => expect(priceIn(text, "")).toBe(price));

test("a price that was on the page from the start is not the price of our file", () => {
  expect(priceIn("Plans from $5. Now pay $7 to download", "Plans from $5.")).toBe("$7");
  expect(priceIn("Plans from $5.", "Plans from $5.")).toBeNull();
});

test.each(["Free, $0 forever", "Rated 4.9 by 200 people", "Over 5,000 files", "Room A 5 a day"])(
  "finds no price in: %s",
  (text) => expect(priceIn(text, "")).toBeNull(),
);
