import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { api, internal } from "../convex/_generated/api";
import type { Stamp } from "../convex/lib/stamps";
import schema from "../convex/schema";
import { share } from "../src/words";

const modules = import.meta.glob("../convex/**/*.ts");

async function setUp() {
  const t = convexTest(schema, modules);
  await t.mutation(internal.runs.syncCatalog, {});
  const run = async (stamp: Stamp | null) => {
    const { runId } = await t.mutation(internal.runs.begin, { slug: "goqr" });
    const verdict = stamp && { stamp, step: null, rule: `rule-${stamp}`, because: "Because." };
    const outcome = verdict && {
      robots: "allowed" as const,
      ended: "file",
      file: null,
      checks: [],
      verdict,
    };
    await t.mutation(internal.runs.finish, { runId, dollars: 0.01, outcome });
  };
  const look = (agrees: boolean) =>
    t.mutation(internal.accuracy.review, { slug: "goqr", agrees, saw: "The file." });
  return { t, run, look, report: () => t.query(api.accuracy.report) };
}

describe("the accuracy report", () => {
  test("starts at nothing", async () => {
    const { report } = await setUp();
    expect(await report()).toMatchObject({ answered: 0, stuck: 0, pairs: 0, tools: [] });
  });

  test("counts stuck runs, crashes and pairs that disagree", async () => {
    const { run, report } = await setUp();
    for (const stamp of ["FREE", "FREE", "COULDNT_TELL", null] as const) await run(stamp);
    expect(await report()).toMatchObject({
      answered: 2,
      stuck: 1,
      crashed: 1,
      pairs: 2,
      agreed: 1,
    });
  });

  test("leaves visitors' own runs out", async () => {
    const { t, run, report } = await setUp();
    await run("FREE");
    await t.run(async (ctx) => {
      const mine = await ctx.db.query("runs").first();
      if (mine) await ctx.db.patch("runs", mine._id, { visitor: "someone" });
    });
    expect((await report()).answered).toBe(0);
  });

  test("shows a second look that disagrees", async () => {
    const { run, look, report } = await setUp();
    await run("FREE");
    await run("FREE");
    expect((await report()).tools[0]?.review).toBeNull();
    await look(false);
    expect((await report()).tools[0]?.review).toMatchObject({ agrees: false, saw: "The file." });
  });

  test("drops a second look once the stamp changes", async () => {
    const { run, look, report } = await setUp();
    await run("FREE");
    await run("FREE");
    await look(true);
    // One bad day of ours changes nothing about the tool.
    await run("COULDNT_TELL");
    expect((await report()).tools[0]?.review).toMatchObject({ agrees: true });
    // Two walls do. They wait for a person, so nothing is shown at all.
    for (const stamp of ["WALL", "WALL"] as const) await run(stamp);
    expect((await report()).tools).toEqual([]);
  });

  test("cannot look at something that is not published", async () => {
    const { look } = await setUp();
    await expect(look(true)).rejects.toThrow("Nothing published");
  });
});

test("a share never rounds a miss away", () => {
  expect(share(39, 44)).toBe("39 of 44 (89%)");
  expect(share(999, 1000)).toBe("999 of 1000 (99%)");
  expect(share(7, 7)).toBe("7 of 7 (100%)");
  expect(share(0, 0)).toBe("none yet");
});
