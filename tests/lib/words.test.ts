import { describe, expect, test } from "vitest";
import { findQuote, isBotCheck } from "../../convex/lib/words";

describe("findQuote", () => {
  const page = "Your file is ready.\n  Create a free\taccount to download it.";
  test("returns the page's wording, whatever the spacing and case", () => {
    expect(findQuote("create a FREE account to download", page)).toBe(
      "Create a free account to download",
    );
  });
  test("refuses words the model made up", () => {
    expect(findQuote("Pay $9 to download", page)).toBeNull();
    expect(findQuote("", page)).toBeNull();
  });
});

describe("isBotCheck", () => {
  test("spots a challenge page", () => {
    expect(isBotCheck("Just a moment...", "")).toBe(true);
    expect(isBotCheck("", "Please verify you are human to continue")).toBe(true);
  });
  test("ignores the same words deep in a normal page", () => {
    expect(isBotCheck("Compress PDF", "Upload a file. ".repeat(200) + "just a moment")).toBe(false);
  });
});
