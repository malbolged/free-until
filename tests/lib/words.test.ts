import { describe, expect, test } from "vitest";
import { findNewQuote, findQuote, isBotCheck, pictureType } from "../../convex/lib/words";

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

describe("findNewQuote", () => {
  const help = "Dynamic QR Codes need a free account so you can edit them later.";
  test("accepts words that appeared after we asked for the file", () => {
    const dialog = `${help} Create an account to download`;
    expect(findNewQuote("Create an account to download", help, dialog)).toBe(
      "Create an account to download",
    );
  });
  test("refuses help text that was there from the start", () => {
    expect(findNewQuote("need a free account", help, `${help} Something else`)).toBeNull();
  });
});

describe("pictureType", () => {
  test("trusts the bytes, not the name", () => {
    expect(pictureType(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe("image/png");
    expect(pictureType(new Uint8Array([0xff, 0xd8, 0xff]))).toBe("image/jpeg");
    expect(pictureType(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(pictureType(new Uint8Array())).toBeNull();
  });
});
