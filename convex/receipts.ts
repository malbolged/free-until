import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { internalQuery, query, type QueryCtx } from "./_generated/server";
import { inOrder } from "./lib/catalog";
import { spells } from "./lib/history";
import { brief } from "./lib/receipt";
import { trackersOf } from "./visits";
import { shownReply } from "./workos";

/** Every job with its published receipts. Unpublished stamps are only counted, never named. */
export const board = query({
  args: {},
  handler: async (ctx) => {
    const jobs = inOrder(await ctx.db.query("jobs").take(40));
    return await Promise.all(
      jobs.map(async (job) => {
        const tools = await ctx.db
          .query("tools")
          .withIndex("by_job", (q) => q.eq("jobId", job._id))
          .take(20);
        const visible = tools.filter((tool) => !tool.hidden);
        const receipts = await Promise.all(visible.map((tool) => receiptOf(ctx, tool)));
        const printed = receipts.filter((receipt) => receipt !== null).map(brief);
        return {
          slug: job.slug,
          title: job.title,
          receipts: printed,
          pending: visible.length - printed.length,
        };
      }),
    );
  },
});

/** How many tools of each job are free, for a short answer in a chat. */
export const tally = internalQuery({
  args: {},
  handler: async (ctx) => {
    const jobs = inOrder(await ctx.db.query("jobs").take(40));
    return await Promise.all(
      jobs.map(async ({ _id, slug, title }) => {
        const tools = await ctx.db
          .query("tools")
          .withIndex("by_job", (q) => q.eq("jobId", _id))
          .take(20);
        const verdicts = await Promise.all(tools.map((tool) => standing(ctx, tool)));
        const stamps = verdicts.filter((verdict) => verdict !== null);
        const free = stamps.filter(({ stamp }) => stamp === "FREE").length;
        return { slug, title, free, tools: stamps.length };
      }),
    );
  },
});

/** Only the stamp, for the badge on a tool's own site. */
export const stamp = internalQuery({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    const tool = await ctx.db
      .query("tools")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (!tool) return null;
    const verdict = await standing(ctx, tool);
    const run = verdict && (await runBehind(ctx, verdict));
    const { stamp, step } = verdict ?? { stamp: null, step: null };
    return { now: stamp && run ? { verdict: { stamp, step }, ranAt: run.startedAt } : null };
  },
});

/** Everything we can show about one tool. A stamp that waits for review is never mentioned. */
export const tool = query({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    const tool = await ctx.db
      .query("tools")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    const receipt = tool && (await receiptOf(ctx, tool));
    if (!tool || !receipt) return null;
    const job = await ctx.db.get("jobs", tool.jobId);
    if (!job) return null;
    const cleared = await ctx.db
      .query("clearances")
      .withIndex("by_tool_and_checked", (q) => q.eq("toolId", tool._id))
      .order("desc")
      .first();
    const published = await ctx.db
      .query("verdicts")
      .withIndex("by_tool_and_published", (q) => q.eq("toolId", tool._id).eq("published", true))
      .order("desc")
      .take(30);
    return {
      receipt,
      job: { slug: job.slug, title: job.title },
      terms: cleared && { url: cleared.termsUrl, readAt: cleared.checkedAt },
      history: spells(
        published.map(({ stamp, step, decidedAt }) => ({ stamp, step, at: decidedAt })),
      ),
    };
  },
});

async function receiptOf(ctx: QueryCtx, tool: Doc<"tools">) {
  const verdict = await standing(ctx, tool);
  return verdict && (await printReceipt(ctx, tool, verdict));
}

/** The stamp we stand behind right now, if there is one. */
export async function standing(ctx: QueryCtx, tool: Doc<"tools">) {
  if (tool.hidden) return null;
  const verdict = await ctx.db
    .query("verdicts")
    .withIndex("by_tool_and_published", (q) => q.eq("toolId", tool._id).eq("published", true))
    .order("desc")
    .first();
  const waiting = await latestWaiting(ctx, tool._id);
  // An old stamp must not stay up while a newer, different one waits for review.
  // Our robot getting stuck says nothing new about the tool, so that never takes a stamp down.
  if (waiting?.stamp === "COULDNT_TELL") return verdict;
  if (verdict && waiting && waiting.decidedAt >= verdict.decidedAt && !sameStamp(verdict, waiting))
    return null;
  return verdict;
}

/** The newest stamp that is not public. One that was turned down no longer counts. */
export async function latestWaiting(ctx: QueryCtx, toolId: Id<"tools">) {
  const unpublished = await ctx.db
    .query("verdicts")
    .withIndex("by_tool_and_published", (q) => q.eq("toolId", toolId).eq("published", false))
    .order("desc")
    .take(20);
  return unpublished.find((verdict) => verdict.rejected === undefined) ?? null;
}

export const sameStamp = (a: Doc<"verdicts">, b: Doc<"verdicts">) =>
  a.stamp === b.stamp && a.rule === b.rule;

/** The run behind a verdict is the later of the two that agreed. */
export async function runBehind(ctx: QueryCtx, verdict: Doc<"verdicts">) {
  const runId = verdict.runIds.at(-1);
  return runId ? await ctx.db.get("runs", runId) : null;
}

export async function printReceipt(ctx: QueryCtx, tool: Doc<"tools">, verdict: Doc<"verdicts">) {
  const run = await runBehind(ctx, verdict);
  if (!run?.outcome) return null;
  const { stamp, step, rule, because } = verdict;
  const receipt = await printRun(ctx, tool, run, { stamp, step, rule, because });
  return { ...receipt, reply: await shownReply(ctx, tool) };
}

/** A receipt for one run. It has no verdict while the run is still going. */
export async function printRun<V>(ctx: QueryCtx, tool: Doc<"tools">, run: Doc<"runs">, verdict: V) {
  const steps = await ctx.db
    .query("steps")
    .withIndex("by_run_and_number", (q) => q.eq("runId", run._id))
    .take(30);
  const claim = await ctx.db
    .query("claims")
    .withIndex("by_tool", (q) => q.eq("toolId", tool._id))
    .order("desc")
    .first();
  const ended = run.endedAt ?? run.startedAt;
  // Waiting for a browser is our delay, so the replay clock starts when the page is open.
  const opened = steps[0]?.at ?? run.startedAt;
  return {
    slug: tool.slug,
    name: tool.name,
    url: tool.startUrl,
    says: claim && { quote: claim.quote, url: claim.url, readAt: claim.readAt },
    trackers: await trackersOf(ctx, tool),
    ranAt: run.startedAt,
    /** It followed the steps that worked before, and nobody had to find the way again. */
    repeat: run.repeat ?? false,
    seconds: Math.round((ended - run.startedAt) / 1000),
    verdict,
    picture:
      run.outcome?.file?.picture && !tool.keepPrivate
        ? await ctx.storage.getUrl(run.outcome.file.picture)
        : null,
    checks: run.outcome?.checks ?? [],
    lines: await Promise.all(
      steps.map(async ({ number, text, screenshot, at }) => ({
        number,
        text,
        after: at - opened,
        screenshot: screenshot && (await ctx.storage.getUrl(screenshot)),
      })),
    ),
    stampedAfter: ended - opened,
  };
}
