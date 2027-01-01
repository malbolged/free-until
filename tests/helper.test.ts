import { afterEach, describe, expect, test, vi } from "vitest";
import { CATALOG } from "../convex/lib/catalog";
import { manifest } from "../convex/lib/helper";
import { freeInstead, short, stampsFor } from "../helper/match.js";
import { allStamps } from "../helper/stamps.js";

const one = (tool: string, address: string, stamp = "FREE", job = "Shrink a PDF") => ({
  tool,
  address,
  stamp,
  job,
});
const STAMPS = [
  one("Good", "https://www.good.example/shrink/"),
  one("Bad", "https://bad.example/shrink", "WALL"),
  one("Both", "https://both.example/", "FREE"),
  one("Both", "https://both.example/", "WALL", "Make a CV"),
];

describe("which page gets which stamp", () => {
  test("the tested page does, however it is written", () => {
    for (const address of [
      "https://www.good.example/shrink/",
      "https://good.example/shrink?from=search#top",
    ]) {
      expect(stampsFor(address, STAMPS).map(({ tool }: { tool: string }) => tool)).toEqual([
        "Good",
      ]);
    }
  });
  test("look-alikes and other pages of the same site do not", () => {
    for (const address of [
      "https://good.example.evil.example/shrink",
      "https://notgood.example/shrink",
      "https://good.example/shrink/more",
      "https://good.example/",
    ]) {
      expect(stampsFor(address, STAMPS)).toEqual([]);
    }
  });
  test("one page with two jobs shows the worse stamp", () => {
    expect(short(stampsFor("https://both.example", STAMPS))?.[0]).toBe("wall");
    expect(short([])).toBeNull();
  });
  test("only a tool with a catch gets others suggested, for the same job", () => {
    const [good, bad] = STAMPS;
    expect(freeInstead(bad, STAMPS).map(({ tool }: { tool: string }) => tool)).toEqual([
      "Good",
      "Both",
    ]);
    expect(freeInstead(good, STAMPS)).toEqual([]);
  });
});

describe("the list", () => {
  afterEach(() => vi.unstubAllGlobals());

  function browser(kept: object, answer: () => Promise<Response>) {
    const set = vi.fn(async () => undefined);
    const fetched = vi.fn(answer);
    vi.stubGlobal("chrome", { storage: { local: { get: async () => kept, set } } });
    vi.stubGlobal("fetch", fetched);
    return { set, fetched };
  }
  const DAY = 24 * 60 * 60 * 1000;

  test("is fetched whole, once a day, and never says which page is open", async () => {
    const { fetched, set } = browser({}, async () => Response.json({ stamps: STAMPS }));
    expect(await allStamps(DAY)).toEqual(STAMPS);
    expect(fetched.mock.calls).toEqual([
      ["https://giant-snake-344.convex.site/api/stamps.json", { credentials: "omit" }],
    ]);
    expect(set).toHaveBeenCalledWith({ stamps: STAMPS, at: DAY });
  });
  test("is not fetched again on the same day", async () => {
    const { fetched } = browser({ stamps: STAMPS, at: 5 }, async () => Response.error());
    expect(await allStamps(DAY)).toEqual(STAMPS);
    expect(fetched).not.toHaveBeenCalled();
  });
  test("stays in use when we can't be reached", async () => {
    browser({ stamps: STAMPS, at: 0 }, () => Promise.reject(new Error("offline")));
    expect(await allStamps(DAY * 3)).toEqual(STAMPS);
  });
});

test("the helper may only look at pages we tested, and asks for little else", () => {
  const { permissions, content_scripts } = manifest(CATALOG, "1.0.0");
  expect(permissions).toEqual(["storage", "activeTab"]);
  const pages = content_scripts[0]?.matches ?? [];
  expect(pages.length).toBeGreaterThan(50);
  for (const page of pages) expect(page).toMatch(/^https:\/\/[a-z0-9.-]+\/[^*]*\*$/);
});
