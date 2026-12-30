import { describe, expect, test } from "vitest";
import {
  demandIn,
  findNewQuote,
  findQuote,
  isBotCheck,
  isCloseButton,
  pictureType,
} from "../../convex/lib/words";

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

describe("demandIn", () => {
  test.each([
    ["To download your QR code you need to create a free account.", "account"],
    ["Sign up with your email to download", "account"],
    ["Your free QR code will be sent to your email", "email"],
    ["Enter your card number to start your free trial", "card"],
    ["Upgrade to Premium to download", "payment"],
    ["Confirm your phone number", "phone"],
  ])("%s", (quote, demand) => {
    expect(demandIn(quote)).toBe(demand);
  });
  test("finds nothing when nothing is asked for", () => {
    expect(demandIn("No sign up needed")).toBeNull();
    expect(demandIn("Download without an account")).toBeNull();
    expect(demandIn("Something went wrong")).toBeNull();
  });
});

test("isCloseButton only matches buttons that do nothing else", () => {
  for (const label of ["close", "×", " Close dialog ", "No thanks", "X"]) {
    expect(isCloseButton(label)).toBe(true);
  }
  for (const label of ["Close account", "Copy Code", "Close and subscribe", "X (Twitter)", ""]) {
    expect(isCloseButton(label)).toBe(false);
  }
});

describe("pictureType", () => {
  test("trusts the bytes, not the name", () => {
    expect(pictureType(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe("image/png");
    expect(pictureType(new Uint8Array([0xff, 0xd8, 0xff]))).toBe("image/jpeg");
    expect(pictureType(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(pictureType(new Uint8Array())).toBeNull();
  });
});
