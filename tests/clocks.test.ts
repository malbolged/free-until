import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { api, internal } from "../convex/_generated/api";
import { endingOf, type Hop, readHop } from "../convex/lib/hop";
import schema from "../convex/schema";

const OURS = "https://ours.example/invite";

describe("readHop", () => {
  test.each([
    [302, OURS, "working"],
    [302, "https://tool.example/expired", "elsewhere"],
    [200, null, "elsewhere"],
    [404, null, "gone"],
    [410, null, "gone"],
    [429, null, "unclear"],
    [503, null, "unclear"],
  ] as const)("%s to %s is %s", (status, location, result) => {
    expect(readHop(status, location, OURS)).toBe(result);
  });
});

describe("endingOf", () => {
  const ending = (...results: Hop[]) =>
    endingOf(
      results.map((result, n) => ({ at: n * 10, result })),
      20,
    );
  test("one bad check is not enough", () => {
    expect(ending("working", "working", "gone")).toBe("running");
    expect(ending("working", "gone", "elsewhere")).toBe("stopped");
  });
  test("an unclear check counts for nothing", () => {
    expect(ending("working", "gone", "unclear")).toBe("running");
  });
  test("outliving the limit also needs two checks after it", () => {
    expect(ending("working", "working", "working")).toBe("running");
    expect(ending("working", "working", "working", "working")).toBe("outlived");
  });
});

test("the link stays private until the test is over", async () => {
  const t = convexTest(schema, import.meta.glob("../convex/**/*.ts"));
  const clockId = await t.mutation(internal.clocks.start, {
    tool: "Tool",
    source: "https://tool.example/faq",
    link: "https://short.example/secret",
    leadsTo: OURS,
    madeAt: Date.now(),
    days: 7,
    scans: 10,
    seenAt: Date.now() - 1000,
  });
  expect(JSON.stringify(await t.query(api.clocks.latest))).not.toContain("secret");
  for (let n = 0; n < 2; n++) await t.mutation(internal.clocks.record, { clockId, result: "gone" });
  expect(await t.query(api.clocks.latest)).toMatchObject({
    ending: "stopped",
    link: "https://short.example/secret",
  });
});
