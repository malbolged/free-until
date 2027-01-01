import { HOUR, MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { ConvexError, v } from "convex/values";
import { components, internal } from "./_generated/api";
import { internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { inOrder } from "./lib/catalog";
import { cleanLink } from "./lib/link";
import { printRun } from "./receipts";
import { movesFor } from "./routes";
import { openRun } from "./runs";

/** Two browsers stay free for our own runs. */
const AT_ONCE = 3;
const KEEP_FOR = HOUR;

const limits = new RateLimiter(components.rateLimiter, {
  livePerVisitor: { kind: "token bucket", rate: 3, period: HOUR },
  /** Visitor ids can be made up, so this is the limit that protects the budget. */
  livePerDay: { kind: "fixed window", rate: 40, period: 24 * HOUR },
});

/** Every job a visitor can send the robot on. Files are always our own sample. */
export const jobs = query({
  args: {},
  handler: async (ctx) => {
    const jobs = inOrder(await ctx.db.query("jobs").take(40));
    const all = await Promise.all(
      jobs.map(async ({ _id, slug, title, values, file }) => {
        const tools = await ctx.db
          .query("tools")
          .withIndex("by_job", (q) => q.eq("jobId", _id))
          .take(20);
        return {
          slug,
          title,
          file,
          takesLink: "link" in values,
          tools: tools.filter((tool) => !tool.hidden).map(({ slug, name }) => ({ slug, name })),
        };
      }),
    );
    return all.filter((job) => job.tools.length > 0);
  },
});

/** Sends a robot off for one visitor. Only a QR code needs something of theirs: the link. */
export const start = mutation({
  args: { visitor: v.string(), tool: v.string(), link: v.optional(v.string()) },
  handler: async (ctx, { visitor, tool: slug, link: typed }) => {
    if (!/^[0-9a-f-]{36}$/.test(visitor)) throw new ConvexError("Bad visitor id");
    if (process.env.LIVE_RUNS === "off") {
      throw new ConvexError("Live runs are paused. The race is still here.");
    }
    const link = typed === undefined ? undefined : cleanLink(typed);
    if (link === null) throw new ConvexError("That does not look like a web address.");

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

    const { runId, job } = await openRun(ctx, slug, { visitor, ...(link ? { link } : {}) });
    if ("link" in job.values !== (link !== undefined)) {
      throw new ConvexError(link ? "That tool doesn't need a link." : "Please type a link first.");
    }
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
    if (!run?.visitor || !tool || !job) throw new Error("Not a live run");
    const route = await movesFor(ctx, tool._id);
    return { runId, tool, job: run.link ? { ...job, values: { link: run.link } } : job, route };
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
