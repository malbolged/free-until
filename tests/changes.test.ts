import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { api, internal } from "../convex/_generated/api";
import type { Stamp } from "../convex/lib/stamps";
import schema from "../convex/schema";

const JANUARY = Date.UTC(2027, 0, 10);
const DAY = 24 * 60 * 60 * 1000;

async function after(...stamps: [Stamp, number, boolean?][]) {
  const t = convexTest(schema, import.meta.glob("../convex/**/*.ts"));
  await t.mutation(internal.runs.syncCatalog, {});
  await t.run(async (ctx) => {
    const tool = await ctx.db
      .query("tools")
      .withIndex("by_slug", (q) => q.eq("slug", "goqr"))
      .unique();
    if (!tool) throw new Error("No tool");
    for (const [stamp, decidedAt, published = true] of stamps) {
      const verdict = { stamp, step: null, rule: stamp, because: `Because ${stamp}.` };
      await ctx.db.insert("verdicts", {
        toolId: tool._id,
        ...verdict,
        runIds: [],
        published,
        decidedAt,
      });
    }
  });
  const changes = await t.query(api.changes.recent, {});
  return changes.map(({ before, now }) => `${before.stamp} to ${now.stamp}`);
}

test("tells when a free tool stops being free", async () => {
  expect(
    await after(["FREE", JANUARY], ["FREE", JANUARY + DAY], ["WALL", JANUARY + 2 * DAY]),
  ).toEqual(["FREE to WALL"]);
});

test("our own bad day is not a change", async () => {
  expect(
    await after(["FREE", JANUARY], ["COULDNT_TELL", JANUARY + DAY], ["FREE", JANUARY + 2 * DAY]),
  ).toEqual([]);
});

test("a stamp that waits for review stays a secret", async () => {
  expect(await after(["FREE", JANUARY], ["WALL", JANUARY + DAY, false])).toEqual([]);
});

test("nothing counts from the days we were still changing our checks", async () => {
  expect(await after(["FREE", JANUARY - 20 * DAY], ["WALL", JANUARY - 15 * DAY])).toEqual([]);
});
