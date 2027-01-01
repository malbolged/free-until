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
import { inOrder } from "./lib/catalog";
import { racing } from "./lib/receipt";
import { printReceipt, runBehind, sameStamp, standing } from "./receipts";

/** Runs further apart than this were not in the same race. */
const RACE_WINDOW = 15 * MINUTE;
/** Two robots are not a race. */
const FEWEST = 3;

/** Bets need no sign-in, so this is what stops a script from filling the table. */
const limits = new RateLimiter(components.rateLimiter, {
  bet: { kind: "token bucket", rate: 120, period: MINUTE },
});

/** Anchor lets us open five browsers a minute. One stays free for a visitor. */
const AT_ONCE = 4;
const PAUSE = 3 * MINUTE;

/** Sends every tool of one job off, a few at a time, and returns when the last ones have left. */
export async function sendOff(ctx: MutationCtx, job: Doc<"jobs">, wait = 0) {
  const tools = await runnersOf(ctx, job._id);
  for (const [n, { slug }] of tools.entries()) {
    const later = wait + Math.floor(n / AT_ONCE) * PAUSE;
    await ctx.scheduler.runAfter(later, internal.anchor.run, { slug, again: true });
  }
  const left = wait + Math.ceil(tools.length / AT_ONCE) * PAUSE;
  // One tool with a bad day should not cost everybody the race.
  await ctx.scheduler.runAfter(left + 2 * MINUTE, internal.races.open, { job: job.slug });
  return left;
}

/** Runs one job on all its tools right now. */
export const start = internalMutation({
  args: { job: v.string() },
  handler: async (ctx, { job }) => await sendOff(ctx, await jobBy(ctx, job)),
});

async function jobBy(ctx: QueryCtx, slug: string) {
  const job = await ctx.db
    .query("jobs")
    .withIndex("by_slug", (q) => q.eq("slug", slug))
    .unique();
  if (!job) throw new Error(`No such job: ${slug}`);
  return job;
}

/**
 * Opens a race once every tool of the job has a published result from the same quarter of an hour.
 * Called whenever a result is published. With `some`, tools without a fresh result sit it out.
 */
export async function openRace(ctx: MutationCtx, jobId: Id<"jobs">, some = false) {
  const tools = await runnersOf(ctx, jobId);
  const found = await Promise.all(
    tools.map(async (tool) => {
      const verdict = await standing(ctx, tool);
      const run = verdict && (await runBehind(ctx, verdict));
      return run ? { verdict, startedAt: run.startedAt } : null;
    }),
  );
  const known = found.filter((one) => one !== null);
  const last = Math.max(...known.map((one) => one.startedAt));
  const fresh = known.filter((one) => last - one.startedAt <= RACE_WINDOW);
  if (fresh.length < (some ? FEWEST : tools.length)) return null;
  // There is nothing to guess when every tool got the same stamp, or when none is free.
  const stamps = new Set(fresh.map(({ verdict }) => verdict.stamp));
  if (!stamps.has("FREE") || stamps.size < 2) return null;

  const newest = await ctx.db
    .query("races")
    .withIndex("by_job", (q) => q.eq("jobId", jobId))
    .order("desc")
    .first();
  const raced = new Set(newest?.runners.map((runner) => runner.verdictId));
  if (fresh.every(({ verdict }) => raced.has(verdict._id))) return null;
  // While tools are being run again, every new result would start another race and split the bets.
  const reused = fresh.some(({ verdict }) => raced.has(verdict._id));
  if (newest && reused && (await stillOn(ctx, newest))) return null;
  return await ctx.db.insert("races", {
    jobId,
    ranAt: Math.min(...fresh.map((one) => one.startedAt)),
    runners: fresh.map(({ verdict }) => ({
      toolId: verdict.toolId,
      verdictId: verdict._id,
      bets: 0,
    })),
  });
}

/** True while every tool in a race still has the stamp it raced with. */
async function stillOn(ctx: QueryCtx, race: Doc<"races">) {
  const same = race.runners.map(async ({ toolId, verdictId }) => {
    const tool = await ctx.db.get("tools", toolId);
    const verdict = await ctx.db.get("verdicts", verdictId);
    const now = tool && !tool.hidden && (await standing(ctx, tool));
    return Boolean(verdict && now && sameStamp(verdict, now));
  });
  return (await Promise.all(same)).every(Boolean);
}

const runnersOf = async (ctx: QueryCtx, jobId: Id<"jobs">) =>
  (
    await ctx.db
      .query("tools")
      .withIndex("by_job", (q) => q.eq("jobId", jobId))
      .take(20)
  ).filter((tool) => !tool.hidden);

/** The jobs that have a race right now. The race itself is only sent to those who look at it. */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const jobs = inOrder(await ctx.db.query("jobs").take(40));
    const races = await Promise.all(jobs.map((job) => newestRace(ctx, job)));
    return jobs.filter((_, n) => races[n]).map(({ slug, title }) => ({ job: slug, title }));
  },
});

/** One job's race, with this visitor's bet on it. */
export const latest = query({
  args: { job: v.string(), voter: v.string() },
  handler: async (ctx, { job: slug, voter }) => {
    const job = await ctx.db
      .query("jobs")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    const found = job && (await newestRace(ctx, job));
    if (!found) return null;
    const printed = await Promise.all(
      found.runners.map(async ({ tool, verdict, bets }) => {
        const receipt = await printReceipt(ctx, tool, verdict);
        return receipt && { toolId: tool._id, bets, receipt: racing(receipt) };
      }),
    );
    const runners = printed.filter((runner) => runner !== null);
    if (runners.length < printed.length) return null;
    const { _id, ranAt } = found.race;
    const bet = await betOf(ctx, _id, voter);
    return { id: _id, job: slug, title: job.title, ranAt, runners, bet: bet?.toolId ?? null };
  },
});

/** The newest race whose every result still stands. */
async function newestRace(ctx: QueryCtx, job: Doc<"jobs">) {
  const newest = await ctx.db
    .query("races")
    .withIndex("by_job", (q) => q.eq("jobId", job._id))
    .order("desc")
    .take(5);
  for (const race of newest) {
    const found = await Promise.all(race.runners.map((runner) => runnerOf(ctx, runner)));
    const runners = found.filter((runner) => runner !== null);
    if (runners.length === found.length) return { race, runners };
  }
  return null;
}

async function runnerOf(
  ctx: QueryCtx,
  { toolId, verdictId, bets }: Doc<"races">["runners"][number],
) {
  const tool = await ctx.db.get("tools", toolId);
  const verdict = await ctx.db.get("verdicts", verdictId);
  const now = tool && (await standing(ctx, tool));
  // A tool that has changed since, or is being checked again, should not be raced on old news.
  return tool && verdict && now && sameStamp(verdict, now) ? { tool, verdict, bets } : null;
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

/** Opens a race with the tools that have a fresh result, if there are enough of them. */
export const open = internalMutation({
  args: { job: v.string() },
  handler: async (ctx, { job }) => await openRace(ctx, (await jobBy(ctx, job))._id, true),
});
