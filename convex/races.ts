import { MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { ConvexError, v } from "convex/values";
import { components, internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  internalMutation,
  mutation,
  type MutationCtx,
  query,
  type QueryCtx,
} from "./_generated/server";
import { printReceipt, runBehind, sameStamp, standing } from "./receipts";

/** Runs further apart than this were not in the same race. */
const RACE_WINDOW = 15 * MINUTE;

/** Bets need no sign-in, so this is what stops a script from filling the table. */
const limits = new RateLimiter(components.rateLimiter, {
  bet: { kind: "token bucket", rate: 120, period: MINUTE },
});

/** Sends every tool of one job off at the same moment. Anchor lets us open five at once. */
export const start = internalMutation({
  args: { job: v.string() },
  handler: async (ctx, { job: slug }) => {
    const job = await ctx.db
      .query("jobs")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (!job) throw new Error(`No such job: ${slug}`);
    const tools = await runnersOf(ctx, job._id);
    for (const { slug } of tools) await ctx.scheduler.runAfter(0, internal.anchor.run, { slug });
    return tools.map((tool) => tool.name);
  },
});

/**
 * Opens a race once every tool of the job has a published result from the same quarter of an hour.
 * Called whenever a result is published.
 */
export async function openRace(ctx: MutationCtx, toolId: Id<"tools">) {
  const jobId = (await ctx.db.get("tools", toolId))?.jobId;
  if (!jobId) return null;
  const runners = [];
  const starts: number[] = [];
  const stamps = new Set<string>();
  for (const tool of await runnersOf(ctx, jobId)) {
    const verdict = await standing(ctx, tool);
    const run = verdict && (await runBehind(ctx, verdict));
    if (!run) return null;
    runners.push({ toolId: tool._id, verdictId: verdict._id, bets: 0 });
    starts.push(run.startedAt);
    stamps.add(verdict.stamp);
  }
  const ranAt = Math.min(...starts);
  if (Math.max(...starts) - ranAt > RACE_WINDOW) return null;
  // There is nothing to guess when every tool got the same stamp, or when none is free.
  if (!stamps.has("FREE") || stamps.size < 2) return null;

  const newest = await ctx.db
    .query("races")
    .withIndex("by_job", (q) => q.eq("jobId", jobId))
    .order("desc")
    .first();
  const known = new Set(newest?.runners.map((runner) => runner.verdictId));
  if (runners.every((runner) => known.has(runner.verdictId))) return null;
  return await ctx.db.insert("races", { jobId, ranAt, runners });
}

const runnersOf = async (ctx: QueryCtx, jobId: Id<"jobs">) =>
  (
    await ctx.db
      .query("tools")
      .withIndex("by_job", (q) => q.eq("jobId", jobId))
      .take(20)
  ).filter((tool) => !tool.hidden);

/** The newest race whose every result still stands, and this visitor's bet on it. */
export const latest = query({
  args: { voter: v.string() },
  handler: async (ctx, { voter }) => {
    for (const race of await ctx.db.query("races").order("desc").take(5)) {
      const job = await ctx.db.get("jobs", race.jobId);
      const runners = await Promise.all(race.runners.map((runner) => runnerOf(ctx, runner)));
      const ready = runners.filter((runner) => runner !== null);
      if (!job || ready.length < runners.length) continue;
      const bet = await betOf(ctx, race._id, voter);
      return {
        id: race._id,
        job: job.slug,
        title: job.title,
        ranAt: race.ranAt,
        runners: ready,
        bet: bet?.toolId ?? null,
      };
    }
    return null;
  },
});

async function runnerOf(ctx: QueryCtx, runner: Doc<"races">["runners"][number]) {
  const tool = await ctx.db.get("tools", runner.toolId);
  const verdict = await ctx.db.get("verdicts", runner.verdictId);
  const now = tool && (await standing(ctx, tool));
  // A tool that has changed since, or is being checked again, should not be raced on old news.
  if (!tool || !verdict || !now || !sameStamp(verdict, now)) return null;
  const receipt = await printReceipt(ctx, tool, verdict);
  return receipt && { toolId: tool._id, bets: runner.bets, receipt };
}

const betOf = (ctx: QueryCtx, raceId: Id<"races">, voter: string) =>
  ctx.db
    .query("bets")
    .withIndex("by_race_and_voter", (q) => q.eq("raceId", raceId).eq("voter", voter))
    .unique();

/** One bet per visitor per race. The first one counts, and it can't be changed. */
export const bet = mutation({
  args: { raceId: v.id("races"), voter: v.string(), toolId: v.id("tools") },
  handler: async (ctx, { raceId, voter, toolId }) => {
    if (!/^[0-9a-f-]{36}$/.test(voter)) throw new ConvexError("Bad visitor id");
    const race = await ctx.db.get("races", raceId);
    if (!race?.runners.some((runner) => runner.toolId === toolId)) {
      throw new ConvexError("That tool is not in this race");
    }
    if (await betOf(ctx, raceId, voter)) return;
    await limits.limit(ctx, "bet", { throws: true });
    await ctx.db.insert("bets", { raceId, voter, toolId });
    await ctx.db.patch("races", raceId, {
      runners: race.runners.map((runner) =>
        runner.toolId === toolId ? { ...runner, bets: runner.bets + 1 } : runner,
      ),
    });
  },
});

/** Checks one job for a race by hand, for results that were published before races existed. */
export const open = internalMutation({
  args: { tool: v.string() },
  handler: async (ctx, { tool: slug }) => {
    const tool = await ctx.db
      .query("tools")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    return tool && (await openRace(ctx, tool._id));
  },
});
