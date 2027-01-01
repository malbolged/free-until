import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { internalMutation, query, type QueryCtx } from "./_generated/server";
import { inOrder, LEFT_OUT } from "./lib/catalog";
import { sameStamp, standing } from "./receipts";

/** How often we are stuck, unsure or wrong. Every number is counted from stored records. */
export const report = query({
  args: {},
  handler: async (ctx) => {
    const tools = (await ctx.db.query("tools").take(400)).filter((tool) => !tool.hidden);
    const jobs = inOrder(await ctx.db.query("jobs").take(40));
    const counted = await Promise.all(
      jobs.flatMap((job) =>
        tools
          .filter((tool) => tool.jobId === job._id)
          .map(async (tool) => ({ ...(await countTool(ctx, tool)), job: job.title })),
      ),
    );
    const total = (key: "answered" | "stuck" | "crashed" | "pairs" | "agreed") =>
      counted.reduce((sum, tool) => sum + tool[key], 0);
    return {
      answered: total("answered"),
      stuck: total("stuck"),
      crashed: total("crashed"),
      pairs: total("pairs"),
      agreed: total("agreed"),
      leftOut: LEFT_OUT,
      tools: counted.flatMap(({ slug, name, job, stamp, review }) =>
        stamp ? [{ slug, name, job, stamp, review }] : [],
      ),
    };
  },
});

async function countTool(ctx: QueryCtx, tool: Doc<"tools">) {
  // Visitors' own runs are private, so they are not counted here.
  const runs = await ctx.db
    .query("runs")
    .withIndex("by_tool_and_visitor", (q) => q.eq("toolId", tool._id).eq("visitor", undefined))
    .order("desc")
    .take(200);
  const verdicts = await ctx.db
    .query("verdicts")
    .withIndex("by_tool_and_published", (q) => q.eq("toolId", tool._id))
    .take(200);
  // A repeat follows known steps, so its agreement proves less. Only fresh pairs count.
  const pairs = verdicts.filter((verdict) => !verdict.repeat);
  const done = runs.filter((run) => run.status === "done");
  const stuck = done.filter((run) => run.outcome?.verdict.stamp === "COULDNT_TELL");
  const verdict = await standing(ctx, tool);
  return {
    slug: tool.slug,
    name: tool.name,
    answered: done.length - stuck.length,
    stuck: stuck.length,
    crashed: runs.filter((run) => run.status === "crashed").length,
    pairs: pairs.length,
    agreed: pairs.filter((verdict) => verdict.rule !== "runs-disagree").length,
    stamp: verdict && { stamp: verdict.stamp, step: verdict.step },
    review: verdict && (await reviewOf(ctx, verdict)),
  };
}

/** The latest second look, but only while the tool still has the stamp that was looked at. */
async function reviewOf(ctx: QueryCtx, verdict: Doc<"verdicts">) {
  const review = await ctx.db
    .query("reviews")
    .withIndex("by_tool", (q) => q.eq("toolId", verdict.toolId))
    .order("desc")
    .first();
  const seen = review && (await ctx.db.get("verdicts", review.verdictId));
  if (!review || !seen || !sameStamp(seen, verdict)) return null;
  return { agrees: review.agrees, saw: review.saw, at: review.at };
}

/** Records what a second look at a published receipt found, whether it agrees or not. */
export const review = internalMutation({
  args: { slug: v.string(), agrees: v.boolean(), saw: v.string() },
  handler: async (ctx, { slug, agrees, saw }) => {
    const tool = await ctx.db
      .query("tools")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    const verdict = tool && (await standing(ctx, tool));
    if (!verdict) throw new Error(`Nothing published for ${slug}`);
    await ctx.db.insert("reviews", {
      toolId: tool._id,
      verdictId: verdict._id,
      agrees,
      saw,
      at: Date.now(),
    });
  },
});
