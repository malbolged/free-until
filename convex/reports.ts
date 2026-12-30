import { HOUR, RateLimiter } from "@convex-dev/rate-limiter";
import { ConvexError, v } from "convex/values";
import { components, internal } from "./_generated/api";
import { internalMutation, internalQuery, mutation } from "./_generated/server";

const limits = new RateLimiter(components.rateLimiter, {
  report: { kind: "token bucket", rate: 20, period: HOUR },
});

/** Anyone can say a stamp is wrong, tool owners included. Only we can read what they send. */
export const send = mutation({
  args: { slug: v.string(), text: v.string() },
  handler: async (ctx, { slug, text: typed }) => {
    const text = typed.trim();
    if (text.length < 10) throw new ConvexError("Please tell us a little more.");
    if (text.length > 1000) throw new ConvexError("That is too long. Please keep it short.");
    const tool = await ctx.db
      .query("tools")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (!tool || tool.hidden) throw new ConvexError("We don't know that tool.");
    const { ok } = await limits.limit(ctx, "report");
    if (!ok) throw new ConvexError("We are getting a lot of these. Please try again in an hour.");
    await ctx.db.insert("reports", { toolId: tool._id, text, at: Date.now(), handled: false });
    await ctx.scheduler.runAfter(0, internal.sentry.reported, { slug });
  },
});

export const open = internalQuery({
  args: {},
  handler: async (ctx) =>
    await ctx.db
      .query("reports")
      .withIndex("by_handled", (q) => q.eq("handled", false))
      .take(50),
});

export const close = internalMutation({
  args: { reportId: v.id("reports") },
  handler: async (ctx, { reportId }) => {
    await ctx.db.patch("reports", reportId, { handled: true });
  },
});

/** Takes a tool off the site while a complaint is checked, or puts it back. */
export const hide = internalMutation({
  args: { slug: v.string(), hidden: v.boolean() },
  handler: async (ctx, { slug, hidden }) => {
    const tool = await ctx.db
      .query("tools")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (!tool) throw new Error(`No such tool: ${slug}`);
    await ctx.db.patch("tools", tool._id, { hidden });
  },
});
