import type { Doc } from "./_generated/dataModel";
import { query, type QueryCtx } from "./_generated/server";

/** Every job with its published receipts. Unpublished stamps are only counted, never named. */
export const board = query({
  args: {},
  handler: async (ctx) => {
    const jobs = await ctx.db.query("jobs").take(20);
    return await Promise.all(
      jobs.map(async (job) => {
        const tools = await ctx.db
          .query("tools")
          .withIndex("by_job", (q) => q.eq("jobId", job._id))
          .take(20);
        const visible = tools.filter((tool) => !tool.hidden);
        const receipts = await Promise.all(visible.map((tool) => receiptOf(ctx, tool)));
        const printed = receipts.filter((receipt) => receipt !== null);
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

async function receiptOf(ctx: QueryCtx, tool: Doc<"tools">) {
  const latest = (published: boolean) =>
    ctx.db
      .query("verdicts")
      .withIndex("by_tool_and_published", (q) =>
        q.eq("toolId", tool._id).eq("published", published),
      )
      .order("desc")
      .first();
  const [verdict, waiting] = [await latest(true), await latest(false)];
  // An old stamp must not stay up while a newer, worse one waits for a person.
  if (verdict && waiting && waiting.decidedAt >= verdict.decidedAt) return null;

  const runId = verdict?.runIds.at(-1);
  const run = runId && (await ctx.db.get("runs", runId));
  if (!verdict || !run?.outcome) return null;

  const steps = await ctx.db
    .query("steps")
    .withIndex("by_run_and_number", (q) => q.eq("runId", run._id))
    .take(30);
  const { stamp, step, rule, because } = verdict;
  return {
    slug: tool.slug,
    name: tool.name,
    url: tool.startUrl,
    ranAt: run.startedAt,
    seconds: Math.round(((run.endedAt ?? run.startedAt) - run.startedAt) / 1000),
    verdict: { stamp, step, rule, because },
    picture: run.outcome.file?.picture ? await ctx.storage.getUrl(run.outcome.file.picture) : null,
    checks: run.outcome.checks,
    lines: await Promise.all(
      steps.map(async ({ number, text, screenshot }) => ({
        number,
        text,
        screenshot: screenshot && (await ctx.storage.getUrl(screenshot)),
      })),
    ),
  };
}
