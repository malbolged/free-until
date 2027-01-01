import { v } from "convex/values";
import { query } from "./_generated/server";
import { understand } from "./lib/ask";
import { wayThrough } from "./lib/receipt";
import type { Answer } from "./lib/reply";
import { runBehind, standing } from "./receipts";

/** Answers "is this tool free?" and "what does this job for free?" from the public stamps. */
export const answer = query({
  args: { text: v.string() },
  handler: async (ctx, { text }): Promise<Answer> => {
    const jobs = await ctx.db.query("jobs").take(40);
    const tools = (await ctx.db.query("tools").take(400)).filter((tool) => !tool.hidden);
    const jobOf = (jobId: string) => jobs.find((job) => job._id === jobId);
    const question = understand(
      text.slice(0, 300),
      tools.map((tool) => ({ ...tool, job: jobOf(tool.jobId)?.slug ?? "" })),
    );
    const wanted = tools.filter((tool) =>
      question.kind === "tools"
        ? question.slugs.includes(tool.slug)
        : question.kind === "job" && jobOf(tool.jobId)?.slug === question.job,
    );
    const receipts = await Promise.all(
      wanted.map(async (tool) => {
        const found = await standing(ctx, tool);
        if (!found) return null;
        const { stamp, step, rule, because, decidedAt } = found;
        const run = await runBehind(ctx, found);
        const ranAt = run?.startedAt ?? decidedAt;
        // A list of a whole job has no room for this, so it is only read for a named tool.
        const steps =
          run && question.kind === "tools"
            ? await ctx.db
                .query("steps")
                .withIndex("by_run_and_number", (q) => q.eq("runId", run._id))
                .take(30)
            : [];
        const { slug, name } = tool;
        const job = jobOf(tool.jobId)?.title ?? "";
        const press = wayThrough(stamp, steps);
        return { slug, name, job, ranAt, press, verdict: { stamp, step, rule, because } };
      }),
    );
    const job = question.kind === "job" && jobs.find(({ slug }) => slug === question.job);
    return {
      ...question,
      title: job ? job.title : null,
      receipts: receipts.filter((receipt) => receipt !== null),
    };
  },
});
