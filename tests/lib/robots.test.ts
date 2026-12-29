import { describe, expect, test } from "vitest";
import { readRobots, robotsAllow } from "../../convex/lib/robots";

const at = (path: string) => `https://tool.example${path}`;

describe("robotsAllow", () => {
  test("an empty file or an empty Disallow allows everything", () => {
    expect(robotsAllow("", at("/a"))).toBe(true);
    expect(robotsAllow("User-agent: *\nDisallow:", at("/a"))).toBe(true);
  });

  test("the longest matching path wins, and allow wins a tie", () => {
    const text = "User-agent: *\nDisallow: /pdf\nAllow: /pdf/compress";
    expect(robotsAllow(text, at("/pdf/merge"))).toBe(false);
    expect(robotsAllow(text, at("/pdf/compress"))).toBe(true);
    expect(robotsAllow("User-agent: *\nDisallow: /a\nAllow: /a", at("/a"))).toBe(true);
  });

  test("rules for our name replace the general ones", () => {
    const text =
      "User-agent: *\nDisallow:\n\nUser-agent: Other\nUser-agent: freeuntilbot\nDisallow: /";
    expect(robotsAllow(text, at("/a"))).toBe(false);
    expect(robotsAllow(text, at("/a"), "SomeoneElse")).toBe(true);
  });

  test("another robot's ban is not ours", () => {
    expect(robotsAllow("User-agent: GPTBot\nDisallow: /", at("/a"))).toBe(true);
  });

  test.each([
    ["/*.php$", "/x/save.php", true],
    ["/*.php$", "/x/save.php?a=1", false],
    ["/*?token=", "/file?token=1", true],
    ["/a*b*c", "/a-b-c-d", true],
    ["/a*b*c", "/a-c-b", false],
    ["/a*a$", "/a", false],
    ["/exact$", "/exact/more", false],
  ])("pattern %s on %s blocks: %s", (pattern, path, blocked) => {
    expect(robotsAllow(`User-agent: *\nDisallow: ${pattern}`, at(path))).toBe(!blocked);
  });

  test("comments, odd case and Windows line endings are handled", () => {
    const text = "# hi\r\nUSER-AGENT: * # all\r\nDISALLOW: /private # keep out\r\n";
    expect(robotsAllow(text, at("/private/x"))).toBe(false);
  });
});

describe("readRobots", () => {
  test.each([
    [404, "", "allowed"],
    [403, "", "refused"],
    [429, "", "unknown"],
    [503, "", "unknown"],
    [200, "<!DOCTYPE html><title>Home</title>", "unknown"],
    [200, "User-agent: *\nDisallow: /", "refused"],
    [200, "User-agent: *\nAllow: /", "allowed"],
  ])("status %i reads as expected", (status, text, answer) => {
    expect(readRobots(status, text, at("/"))).toBe(answer);
  });
});
