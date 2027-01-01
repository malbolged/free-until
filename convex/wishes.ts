import { HOUR, RateLimiter } from "@convex-dev/rate-limiter";
import { ConvexError, v } from "convex/values";
import { components } from "./_generated/api";
import { internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { bare, sameSite } from "./lib/ask";
import { cleanLink } from "./lib/link";

const limits = new RateLimiter(components.rateLimiter, {
  wish: { kind: "token bucket", rate: 30, period: HOUR },
});

const answer = v.union(v.literal("added"), v.literal("refused"));

/**
 * Someone wants a tool tested. We keep the name of the website and the job, and nothing about the
 * person. No robot goes there until its terms and its rules for robots have been read.
 */
export const send = mutation({
  args: { link: v.string(), job: v.string() },
  handler: async (ctx, { link, job: slug }) => {
    const clean = cleanLink(link);
    if (!clean) throw new ConvexError("That does not look like a web address.");
    const host = bare(new URL(clean).hostname);
    const job = await ctx.db
      .query("jobs")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (!job) throw new ConvexError("We don't know that job.");

    const tools = await ctx.db
      .query("tools")
      .withIndex("by_job", (q) => q.eq("jobId", job._id))
      .take(20);
    const ours = tools.find(
      (tool) => !tool.hidden && sameSite(host, bare(new URL(tool.startUrl).hostname)),
    );
    if (ours) return { kind: "known" as const, slug: ours.slug, name: ours.name };

    const wish = await ctx.db
      .query("wishes")
      .withIndex("by_host_and_job", (q) => q.eq("host", host).eq("jobId", job._id))
      .unique();
    if (wish?.answer) return { kind: wish.answer, host, why: wish.why };
    const { ok } = await limits.limit(ctx, "wish");
    if (!ok) throw new ConvexError("We are getting a lot of these. Please try again in an hour.");
    if (wish) await ctx.db.patch("wishes", wish._id, { asked: wish.asked + 1 });
    else {
      await ctx.db.insert("wishes", {
        host,
        jobId: job._id,
        asked: 1,
        answer: null,
        why: "",
        at: Date.now(),
      });
    }
    return { kind: "saved" as const, host };
  },
});

/** What became of earlier wishes. One that nobody has read yet is never shown. */
export const answered = query({
  args: {},
  handler: async (ctx) => {
    const groups = await Promise.all(
      (["refused", "added"] as const).map((kind) =>
        ctx.db
          .query("wishes")
          .withIndex("by_answer", (q) => q.eq("answer", kind))
          .order("desc")
          .take(40),
      ),
    );
    return await Promise.all(
      groups.flat().map(async ({ host, jobId, answer, why }) => ({
        host,
        job: (await ctx.db.get("jobs", jobId))?.title ?? "",
        answer,
        why,
      })),
    );
  },
});

export const open = internalQuery({
  args: {},
  handler: async (ctx) =>
    await ctx.db
      .query("wishes")
      .withIndex("by_answer", (q) => q.eq("answer", null))
      .take(50),
});

/** Writes down what we decided after reading a site's terms, also for sites nobody asked about. */
export const settle = internalMutation({
  args: { host: v.string(), job: v.string(), answer, why: v.string() },
  handler: async (ctx, { host, job: slug, answer, why }) => {
    const job = await ctx.db
      .query("jobs")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (!job) throw new Error(`No such job: ${slug}`);
    const wish = await ctx.db
      .query("wishes")
      .withIndex("by_host_and_job", (q) => q.eq("host", host).eq("jobId", job._id))
      .unique();
    if (wish) await ctx.db.patch("wishes", wish._id, { answer, why });
    else {
      await ctx.db.insert("wishes", {
        host,
        jobId: job._id,
        asked: 0,
        answer,
        why,
        at: Date.now(),
      });
    }
  },
});
