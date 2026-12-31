import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { internalMutation, type QueryCtx } from "./_generated/server";
import { trackersIn } from "./lib/trackers";
import { openTools } from "./runs";

/** Keeps which addresses a page called when it was only opened, and nothing was pressed. */
export const save = internalMutation({
  args: { toolId: v.id("tools"), hosts: v.array(v.string()), dollars: v.number() },
  handler: async (ctx, visit) => {
    const old = await ctx.db
      .query("visits")
      .withIndex("by_tool", (q) => q.eq("toolId", visit.toolId))
      .collect();
    for (const { _id } of old) await ctx.db.delete(_id);
    await ctx.db.insert("visits", { ...visit, at: Date.now() });
  },
});

/** Opens every tool's page once more, two at a time, so real runs keep their browsers. */
export const visitAll = internalMutation({
  args: {},
  handler: async (ctx) => {
    if (process.env.DAILY_RUNS !== "on") return;
    for (const [n, { slug }] of (await openTools(ctx)).entries()) {
      await ctx.scheduler.runAfter(Math.floor(n / 2) * 60_000, internal.anchor.look, { slug });
    }
  },
});

/** The tracking companies a tool's page called, or null when we never counted. */
export async function trackersOf(ctx: QueryCtx, tool: Doc<"tools">) {
  const visit = await ctx.db
    .query("visits")
    .withIndex("by_tool", (q) => q.eq("toolId", tool._id))
    .first();
  return visit && { names: trackersIn(visit.hosts, tool.startUrl), at: visit.at };
}
