import { describe, expect, test } from "vitest";
import type { Listed } from "../../convex/lib/page";
import {
  demandIn,
  findNewQuote,
  findQuote,
  isBotCheck,
  isUsedUp,
  isCloseButton,
  pictureType,
  freeWayLeft,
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

describe("a free way that is still open", () => {
  const control = (label: string, more: Partial<Listed> = {}): Listed => ({
    index: 0,
    tag: "div",
    label,
    type: "",
    hints: "",
    href: null,
    onScreen: true,
    covered: false,
    top: 0,
    holds: "",
    ...more,
  });
  const preview = control("Preview resolution 1080×810 Free");
  const full = control("Full resolution 1200×900 Free with sign in");

  test("the smaller free file counts, the one behind a sign-in does not", () => {
    expect(freeWayLeft([full, preview], [])).toBe(preview.label);
    expect(freeWayLeft([full], [])).toBeNull();
  });
  test("once pressed, it no longer stands in the way of a wall", () => {
    expect(freeWayLeft([preview], [`click “${preview.label}”`])).toBeNull();
    expect(freeWayLeft([preview], [`not accepted: “${preview.label}” still says free`])).toBe(
      preview.label,
    );
  });
  test("menus, hidden buttons and account offers don't count", () => {
    const others = [
      control("Free tools", { href: "https://tool.example/free" }),
      control("Free download", { covered: true }),
      control("Create a free account"),
      control("Start free trial"),
    ];
    expect(freeWayLeft(others, [])).toBeNull();
  });
});

test("a used-up allowance is told apart from a price", () => {
  for (const quote of [
    "Your daily limit of 10 conversion credits exceeded. You can buy credits to continue using this service.",
    "You have reached your free limit. Subscribe for more.",
  ]) {
    expect(isUsedUp(quote)).toBe(true);
  }
  for (const quote of [
    "To download your QR code you need to create a free account.",
    "Upgrade to download without limits",
  ]) {
    expect(isUsedUp(quote)).toBe(false);
  }
});
