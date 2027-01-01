import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, internalQuery } from "./_generated/server";

export const tool = internalQuery({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) =>
    await ctx.db
      .query("tools")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique(),
});

export const job = internalQuery({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) =>
    await ctx.db
      .query("jobs")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique(),
});

/** Replaces a tool's claim. A page that stopped promising anything loses its old quote. */
export const save = internalMutation({
  args: { toolId: v.id("tools"), quote: v.union(v.string(), v.null()), url: v.string() },
  handler: async (ctx, { toolId, quote, url }) => {
    const old = await ctx.db
      .query("claims")
      .withIndex("by_tool", (q) => q.eq("toolId", toolId))
      .collect();
    for (const claim of old) await ctx.db.delete(claim._id);
    if (quote) await ctx.db.insert("claims", { toolId, quote, url, readAt: Date.now() });
  },
});

/** Reads every promise again, so we never quote words a tool has taken back. */
export const readAll = internalMutation({
  args: {},
  handler: async (ctx) => {
    if (process.env.DAILY_RUNS !== "on") return;
    const tools = await ctx.db.query("tools").take(400);
    for (const [n, { slug }] of tools.filter(({ hidden }) => !hidden).entries()) {
      await ctx.scheduler.runAfter(n * 10_000, internal.firecrawl.readClaim, { slug });
    }
  },
});

/** Keeps one entry per website, and skips the ones we already run. Returns the new names. */
export const saveFinds = internalMutation({
  args: {
    jobId: v.id("jobs"),
    pages: v.array(v.object({ url: v.string(), title: v.string() })),
  },
  handler: async (ctx, { jobId, pages }) => {
    const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, "");
    const tools = await ctx.db.query("tools").take(400);
    const known = new Set(tools.map((tool) => hostOf(tool.startUrl)));
    const added: string[] = [];
    for (const page of pages) {
      const host = hostOf(page.url);
      if (known.has(host)) continue;
      known.add(host);
      const listed = await ctx.db
        .query("finds")
        .withIndex("by_job_and_host", (q) => q.eq("jobId", jobId).eq("host", host))
        .first();
      if (listed) continue;
      await ctx.db.insert("finds", { jobId, host, ...page, foundAt: Date.now() });
      added.push(host);
    }
    return added;
  },
});
