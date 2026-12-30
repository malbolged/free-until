import { HOUR, MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { ConvexError, v } from "convex/values";
import { components, internal } from "./_generated/api";
import { internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { cleanLink } from "./lib/link";
import { printRun } from "./receipts";
import { movesFor } from "./routes";
import { openRun } from "./runs";

/** The job visitors may try with a link of their own. */
const JOB = "qr";
/** Two browsers stay free for our own runs. */
const AT_ONCE = 3;
const KEEP_FOR = HOUR;

const limits = new RateLimiter(components.rateLimiter, {
  livePerVisitor: { kind: "token bucket", rate: 3, period: HOUR },
  /** Visitor ids can be made up, so this is the limit that protects the budget. */
  livePerDay: { kind: "fixed window", rate: 40, period: 24 * HOUR },
});

export const tools = query({
  args: {},
  handler: async (ctx) => {
    const job = await ctx.db
      .query("jobs")
      .withIndex("by_slug", (q) => q.eq("slug", JOB))
      .unique();
    if (!job) return [];
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_job", (q) => q.eq("jobId", job._id))
      .take(20);
    return tools.filter((tool) => !tool.hidden).map(({ slug, name }) => ({ slug, name }));
  },
});

/** Sends a robot off with a visitor's own link. */
export const start = mutation({
  args: { visitor: v.string(), tool: v.string(), link: v.string() },
  handler: async (ctx, { visitor, tool: slug, link: typed }) => {
    if (!/^[0-9a-f-]{36}$/.test(visitor)) throw new ConvexError("Bad visitor id");
    if (process.env.LIVE_RUNS === "off") {
      throw new ConvexError("Live runs are paused. The race is still here.");
    }
    const link = cleanLink(typed);
    if (!link) throw new ConvexError("That does not look like a web address.");

    const recent = await ctx.db
      .query("runs")
      .withIndex("by_started", (q) => q.gte("startedAt", Date.now() - 6 * MINUTE))
      .take(100);
    if (recent.filter((run) => run.status === "running" && run.visitor).length >= AT_ONCE) {
      throw new ConvexError("All our robots are busy. Try again in a minute.");
    }
    const mine = await limits.limit(ctx, "livePerVisitor", { key: visitor });
    if (!mine.ok) throw new ConvexError("You have used your three tries for this hour.");
    const all = await limits.limit(ctx, "livePerDay");
    if (!all.ok) throw new ConvexError("Today's live runs are used up. The race is still here.");

    const { runId, job } = await openRun(ctx, slug, { visitor, link });
    if (job.slug !== JOB) throw new ConvexError("That tool can't be tried live.");
    await ctx.scheduler.runAfter(0, internal.anchor.live, { runId });
    await ctx.scheduler.runAfter(KEEP_FOR, internal.live.forget, { runId });
    return runId;
  },
});

/** One live run, shown only to the visitor who started it. */
export const watch = query({
  args: { runId: v.id("runs"), visitor: v.string() },
  handler: async (ctx, { runId, visitor }) => {
    const run = await ctx.db.get("runs", runId);
    const tool = run && (await ctx.db.get("tools", run.toolId));
    if (!run || !tool || run.visitor !== visitor) return null;
    const receipt = await printRun(ctx, tool, run, run.outcome?.verdict ?? null);
    return { status: run.status, receipt };
  },
});

export const load = internalQuery({
  args: { runId: v.id("runs") },
  handler: async (ctx, { runId }) => {
    const run = await ctx.db.get("runs", runId);
    const tool = run && (await ctx.db.get("tools", run.toolId));
    const job = tool && (await ctx.db.get("jobs", tool.jobId));
    if (!run?.link || !tool || !job) throw new Error("Not a live run");
    const route = await movesFor(ctx, tool._id);
    return { runId, tool, job: { ...job, values: { link: run.link } }, route };
  },
});

/** Deletes the visitor's link, every photo of it and the code made from it. The cost stays counted. */
export const forget = internalMutation({
  args: { runId: v.id("runs") },
  handler: async (ctx, { runId }) => {
    const run = await ctx.db.get("runs", runId);
    if (!run?.visitor) return;
    const steps = await ctx.db
      .query("steps")
      .withIndex("by_run_and_number", (q) => q.eq("runId", runId))
      .take(50);
    for (const step of steps) {
      if (step.screenshot) await ctx.storage.delete(step.screenshot);
      await ctx.db.delete("steps", step._id);
    }
    const picture = run.outcome?.file?.picture;
    if (picture) await ctx.storage.delete(picture);
    await ctx.db.patch("runs", runId, { visitor: "forgotten", link: undefined, outcome: null });
  },
});
