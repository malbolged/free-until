import { v } from "convex/values";
import { query } from "./_generated/server";
import { understand } from "./lib/ask";
import type { Answer } from "./lib/reply";
import { runBehind, standing } from "./receipts";

/** Answers "is this tool free?" and "what does this job for free?" from the public stamps. */
export const answer = query({
  args: { text: v.string() },
  handler: async (ctx, { text }): Promise<Answer> => {
    const jobs = await ctx.db.query("jobs").take(20);
    const tools = (await ctx.db.query("tools").take(200)).filter((tool) => !tool.hidden);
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
        const ranAt = (await runBehind(ctx, found))?.startedAt ?? decidedAt;
        const { slug, name } = tool;
        const job = jobOf(tool.jobId)?.title ?? "";
        return { slug, name, job, ranAt, verdict: { stamp, step, rule, because } };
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
