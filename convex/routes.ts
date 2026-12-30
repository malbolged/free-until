import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { internalMutation, type QueryCtx } from "./_generated/server";
import { knownMove } from "./schema";

const routeOf = (ctx: QueryCtx, toolId: Id<"tools">) =>
  ctx.db
    .query("routes")
    .withIndex("by_tool", (q) => q.eq("toolId", toolId))
    .unique();

/** The moves that worked last time, or none. */
export const movesFor = async (ctx: QueryCtx, toolId: Id<"tools">) =>
  (await routeOf(ctx, toolId))?.moves ?? [];

/** Keeps the newest working route for each tool. */
export const save = internalMutation({
  args: { toolId: v.id("tools"), moves: v.array(knownMove) },
  handler: async (ctx, { toolId, moves }) => {
    const known = await routeOf(ctx, toolId);
    const route = { toolId, moves, savedAt: Date.now() };
    if (known) await ctx.db.replace("routes", known._id, route);
    else await ctx.db.insert("routes", route);
  },
});
