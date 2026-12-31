import { expect, test } from "vitest";
import { claimIn } from "../../convex/lib/claim";
import type { Listed } from "../../convex/lib/page";
import { printed, wayThrough } from "../../convex/lib/receipt";

const box = (label: string): Listed => ({
  index: 0,
  tag: "input",
  type: "text",
  label,
  hints: "",
  href: null,
  holds: "",
  onScreen: true,
  covered: false,
  top: 0,
});

test("made-up values get a name a person would use", () => {
  const type = (label: string, name: string | null) =>
    printed({ kind: "type", control: box(label), text: "x" }, name);
  expect(type("Who is this from?", "from")).toBe("Typed our sender into “Who is this from?”");
  expect(type("", "rate")).toBe("Typed our price");
  expect(type("Your URL", "link")).toBe("Typed our link into “Your URL”");
  expect(type("Notes", null)).toBe("Typed our text into “Notes”");
});

test("a promise from a bulleted list loses its bullet", () => {
  expect(claimIn("- Free to use: No registration or hidden limits.")).toBe(
    "Free to use: No registration or hidden limits.",
  );
});

test("shows which buttons led to the file, but none for a wall", () => {
  const lines = ["Opened x", "Pressed “Convert”", "Closed a pop-up", "Pressed “Get “it” now”"].map(
    (text) => ({ text }),
  );
  expect(wayThrough("FREE", lines)).toEqual(["Convert", "Get “it” now"]);
  expect(wayThrough("WALL", lines)).toEqual([]);
});
