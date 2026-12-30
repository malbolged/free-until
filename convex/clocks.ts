import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction, internalMutation, internalQuery, query } from "./_generated/server";
import { endingOf, type Hop, readHop } from "./lib/hop";
import { robotsAllow, ROBOT_NAME } from "./lib/robots";
import { hop } from "./schema";

const HOUR = 60 * 60 * 1000;
/** The code allows ten scans, and each check may use one. So we look rarely, then twice at the end. */
const CHECK_AFTER_HOURS = [48, 96, 144, 170, 194];

/** Starts the test on a code that a person made by hand. The link stays private until it ends. */
export const start = internalMutation({
  args: {
    tool: v.string(),
    source: v.string(),
    link: v.string(),
    leadsTo: v.string(),
    madeAt: v.number(),
    days: v.number(),
    scans: v.number(),
    /** When we first saw the code work. */
    seenAt: v.number(),
  },
  handler: async (ctx, { seenAt, days, ...clock }) => {
    const endsAt = clock.madeAt + days * 24 * HOUR;
    const clockId = await ctx.db.insert("clocks", { ...clock, endsAt });
    await ctx.db.insert("clockChecks", { clockId, at: seenAt, result: "working" });
    for (const hours of CHECK_AFTER_HOURS) {
      const at = clock.madeAt + hours * HOUR;
      await ctx.scheduler.runAt(at, internal.clocks.check, { clockId });
    }
    return clockId;
  },
});

export const read = internalQuery({
  args: { clockId: v.id("clocks") },
  handler: async (ctx, { clockId }) => await ctx.db.get("clocks", clockId),
});

export const record = internalMutation({
  args: { clockId: v.id("clocks"), result: hop },
  handler: async (ctx, check) => {
    await ctx.db.insert("clockChecks", { ...check, at: Date.now() });
  },
});

/** Follows the code's link one step, the way a phone would, and notes where it goes. */
export const check = internalAction({
  args: { clockId: v.id("clocks") },
  handler: async (ctx, { clockId }): Promise<Hop | null> => {
    const clock = await ctx.runQuery(internal.clocks.read, { clockId });
    if (!clock) return null;
    const headers = {
      "user-agent": `${ROBOT_NAME}/0.1 (+https://github.com/malbolged/free-until)`,
    };
    const get = (url: string | URL) =>
      fetch(url, { headers, redirect: "manual", signal: AbortSignal.timeout(20_000) });
    const result: Hop = await (async () => {
      const robots = await get(new URL("/robots.txt", clock.link));
      if (robots.status >= 500) return "unclear";
      if (robots.ok && !robotsAllow(await robots.text(), clock.link)) return "unclear";
      const answer = await get(clock.link);
      return readHop(answer.status, answer.headers.get("location"), clock.leadsTo);
    })().catch(() => "unclear" as const);
    await ctx.runMutation(internal.clocks.record, { clockId, result });
    return result;
  },
});

/** The countdown for the home page. The link is left out while scans could still spoil the test. */
export const latest = query({
  args: {},
  handler: async (ctx) => {
    const clock = await ctx.db.query("clocks").order("desc").first();
    if (!clock) return null;
    const checks = await ctx.db
      .query("clockChecks")
      .withIndex("by_clock", (q) => q.eq("clockId", clock._id))
      .order("desc")
      .take(20);
    const ending = endingOf(checks, clock.endsAt);
    const { tool, source, madeAt, endsAt, scans } = clock;
    return {
      tool,
      source,
      madeAt,
      endsAt,
      scans,
      ending,
      link: ending === "running" ? null : clock.link,
      checks: checks.map(({ at, result }) => ({ at, result })),
    };
  },
});
