import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import { internalMutation, internalQuery, type MutationCtx } from "./_generated/server";
import { CATALOG, TERMS_READ_AT } from "./lib/catalog";
import { settle } from "./lib/judge";
import { openRace } from "./races";
import { latestWaiting } from "./receipts";
import { outcome } from "./schema";

/** We stop starting browsers once a day has cost this much. */
export const DAY_LIMIT_DOLLARS = 3;
/** The job whose tools race each other. */
const RACE_JOB = "qr";
const DAY = 24 * 60 * 60 * 1000;
/** Two runs only count as a pair when they are this close together. */
const PAIR_WINDOW = 3 * DAY;
const KEEP_STAMP = 7 * DAY;

/** Checks every rule for visiting a tool, then opens a new run. */
export const begin = internalMutation({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => await openRun(ctx, slug),
});

export async function openRun(
  ctx: MutationCtx,
  slug: string,
  live: { visitor?: string; link?: string } = {},
) {
  const tool = await ctx.db
    .query("tools")
    .withIndex("by_slug", (q) => q.eq("slug", slug))
    .unique();
  if (!tool || tool.hidden) throw new Error(`No such tool: ${slug}`);
  const cleared = await ctx.db
    .query("clearances")
    .withIndex("by_tool_and_checked", (q) => q.eq("toolId", tool._id))
    .order("desc")
    .first();
  if (!cleared || cleared.terms === "forbidden") throw new Error(`Not cleared: ${slug}`);
  const job = await ctx.db.get("jobs", tool.jobId);
  if (!job) throw new Error(`No job for ${slug}`);

  const now = Date.now();
  const today = await ctx.db
    .query("runs")
    .withIndex("by_started", (q) => q.gte("startedAt", now - DAY))
    .take(500);
  const spent = today.reduce((sum, run) => sum + run.dollars, 0);
  if (spent >= DAY_LIMIT_DOLLARS) throw new Error("Today's browser budget is used up");

  const runId = await ctx.db.insert("runs", {
    toolId: tool._id,
    status: "running",
    startedAt: now,
    endedAt: null,
    dollars: 0,
    outcome: null,
    ...live,
  });
  return { runId, tool, job };
}

/** Prints one line on the receipt. */
export const print = internalMutation({
  args: {
    runId: v.id("runs"),
    number: v.number(),
    text: v.string(),
    screenshot: v.union(v.id("_storage"), v.null()),
  },
  handler: async (ctx, line) => {
    await ctx.db.insert("steps", { ...line, at: Date.now() });
  },
});

/** Closes a run. When the last two runs agree, their stamp becomes the tool's verdict. */
export const finish = internalMutation({
  args: { runId: v.id("runs"), dollars: v.number(), outcome: v.union(outcome, v.null()) },
  handler: async (ctx, { runId, dollars, outcome }) => {
    const run = await ctx.db.get("runs", runId);
    if (!run || run.status !== "running") throw new Error("This run is not open");
    const status = outcome ? "done" : "crashed";
    await ctx.db.patch("runs", runId, { status, endedAt: Date.now(), dollars, outcome });
    return outcome && !run.visitor ? await decide(ctx, run.toolId) : null;
  },
});

async function decide(ctx: MutationCtx, toolId: Id<"tools">) {
  const recent = await ctx.db
    .query("runs")
    .withIndex("by_tool_and_visitor", (q) =>
      q
        .eq("toolId", toolId)
        .eq("visitor", undefined)
        .gte("startedAt", Date.now() - PAIR_WINDOW),
    )
    .order("desc")
    .take(20);
  const [second, first] = recent.filter((run) => run.status === "done");
  if (!first?.outcome || !second?.outcome) return null;

  const verdict = settle(first.outcome.verdict, second.outcome.verdict);
  await ctx.db.insert("verdicts", {
    toolId,
    ...verdict,
    runIds: [first._id, second._id],
    published:
      verdict.stamp === "COULDNT_TELL"
        ? !(await stampedLately(ctx, toolId))
        : !needsReview(verdict) || (await approvedBefore(ctx, toolId, verdict)),
    decidedAt: Date.now(),
  });
  await openRace(ctx, toolId);
  return verdict.stamp;
}

/** While a real stamp is less than a week old, our own bad day does not replace it. */
async function stampedLately(ctx: MutationCtx, toolId: Id<"tools">) {
  const last = await ctx.db
    .query("verdicts")
    .withIndex("by_tool_and_published", (q) => q.eq("toolId", toolId).eq("published", true))
    .order("desc")
    .first();
  return last !== null && last.stamp !== "COULDNT_TELL" && last.decidedAt > Date.now() - KEEP_STAMP;
}

/** The robot never says something bad about a tool without a review of its photos. */
const needsReview = ({ stamp }: Pick<Doc<"verdicts">, "stamp">) =>
  stamp === "WALL" || stamp === "FREE_BUT";

/** A review has already agreed to this stamp on this tool, for exactly the same reason. */
async function approvedBefore(
  ctx: MutationCtx,
  toolId: Id<"tools">,
  { stamp, rule, because }: Pick<Doc<"verdicts">, "stamp" | "rule" | "because">,
) {
  const published = await ctx.db
    .query("verdicts")
    .withIndex("by_tool_and_published", (q) => q.eq("toolId", toolId).eq("published", true))
    .order("desc")
    .take(50);
  return published.some(
    (known) => known.stamp === stamp && known.rule === rule && known.because === because,
  );
}

/** Bad stamps that nobody has reviewed yet. */
export const waiting = internalQuery({
  args: {},
  handler: async (ctx) => {
    const tools = await ctx.db.query("tools").take(100);
    const found = await Promise.all(
      tools.map(async (tool) => {
        const verdict = await latestWaiting(ctx, tool._id);
        if (!verdict || verdict.stamp === "COULDNT_TELL") return null;
        return { tool: tool.name, ...verdict };
      }),
    );
    return found.filter((verdict) => verdict !== null);
  },
});

/** The review compared the receipt with its photos, and agrees. */
export const approve = internalMutation({
  args: { verdictId: v.id("verdicts") },
  handler: async (ctx, { verdictId }) => {
    const verdict = await ctx.db.get("verdicts", verdictId);
    if (!verdict) throw new Error("No such verdict");
    await ctx.db.patch("verdicts", verdictId, { published: true });
    await openRace(ctx, verdict.toolId);
  },
});

/** The photos do not back the stamp up. It stays private, and the last good stamp returns. */
export const reject = internalMutation({
  args: { verdictId: v.id("verdicts"), why: v.string() },
  handler: async (ctx, { verdictId, why }) => {
    const verdict = await ctx.db.get("verdicts", verdictId);
    if (!verdict) throw new Error("No such verdict");
    if (verdict.published) throw new Error("Already published");
    await ctx.db.patch("verdicts", verdictId, { rejected: why });
  },
});

/** Looks at every tool again, once a day. The race job goes first, all at once. */
export const daily = internalMutation({
  args: {},
  handler: async (ctx) => {
    if (process.env.DAILY_RUNS !== "on") return;
    let wait = 0;
    for (const { slug, tools } of CATALOG) {
      if (slug === RACE_JOB) {
        await ctx.scheduler.runAfter(0, internal.races.start, { job: slug });
        continue;
      }
      // One a minute stays well inside what Anchor and the free AI models allow.
      for (const tool of tools) {
        wait += 60_000;
        await ctx.scheduler.runAfter(5 * 60_000 + wait, internal.anchor.run, { slug: tool.slug });
      }
    }
  },
});

/** Copies the reviewed list in `lib/catalog.ts` into the database. Safe to run again. */
export const syncCatalog = internalMutation({
  args: {},
  handler: async (ctx) => {
    // A tool that left the list must not be run or shown again.
    const listed = new Set(CATALOG.flatMap(({ tools }) => tools.map((tool) => tool.slug)));
    for (const tool of await ctx.db.query("tools").take(200)) {
      if (!listed.has(tool.slug)) await ctx.db.patch("tools", tool._id, { hidden: true });
    }
    for (const { tools, ...job } of CATALOG) {
      const known = await ctx.db
        .query("jobs")
        .withIndex("by_slug", (q) => q.eq("slug", job.slug))
        .unique();
      if (known) await ctx.db.patch("jobs", known._id, job);
      const jobId = known?._id ?? (await ctx.db.insert("jobs", job));

      for (const { termsUrl, ...tool } of tools) {
        const listed = await ctx.db
          .query("tools")
          .withIndex("by_slug", (q) => q.eq("slug", tool.slug))
          .unique();
        if (listed) {
          await ctx.db.patch("tools", listed._id, { ...tool, jobId });
          continue;
        }
        const toolId = await ctx.db.insert("tools", {
          ...tool,
          jobId,
          approvedHosts: [],
          hidden: false,
        });
        await ctx.db.insert("clearances", {
          toolId,
          terms: termsUrl ? "ok" : "none-found",
          termsUrl,
          checkedAt: TERMS_READ_AT,
        });
      }
    }
  },
});
