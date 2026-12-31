import { DAY, HOUR, RateLimiter } from "@convex-dev/rate-limiter";
import { ConvexError, v } from "convex/values";
import { components, internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import {
  action,
  env,
  internalMutation,
  internalQuery,
  mutation,
  type MutationCtx,
  query,
  type QueryCtx,
} from "./_generated/server";
import { domainOf, ownsTool } from "./lib/owner";
import { standing } from "./receipts";

const limits = new RateLimiter(components.rateLimiter, {
  reply: { kind: "token bucket", rate: 5, period: DAY },
  again: { kind: "fixed window", rate: 1, period: DAY },
  prove: { kind: "token bucket", rate: 20, period: HOUR },
});

/** The page needs this public id to open the sign-in screen. */
export const clientId = query({ args: {}, handler: () => env.WORKOS_CLIENT_ID });

/** Asks WorkOS which email this person proved. We keep only the part after the @. */
export const prove = action({
  args: {},
  handler: async (ctx): Promise<void> => {
    const who = await ctx.auth.getUserIdentity();
    if (!who) throw new ConvexError("Please sign in first.");
    const { ok } = await limits.limit(ctx, "prove", { key: who.subject });
    if (!ok) throw new ConvexError("Please try again in an hour.");
    const response = await fetch(
      `https://api.workos.com/user_management/users/${encodeURIComponent(who.subject)}`,
      { headers: { Authorization: `Bearer ${process.env.WORKOS_API_KEY}` } },
    );
    if (!response.ok) throw new Error(`WorkOS answered ${response.status}`);
    const user = (await response.json()) as { email: string; email_verified: boolean };
    const domain = user.email_verified ? domainOf(user.email) : null;
    if (!domain) throw new ConvexError("Please confirm your email address first.");
    await ctx.runMutation(internal.workos.remember, { subject: who.subject, domain });
  },
});

export const remember = internalMutation({
  args: { subject: v.string(), domain: v.string() },
  handler: async (ctx, { subject, domain }) => {
    const known = await makerBy(ctx, subject);
    if (known) await ctx.db.patch("makers", known._id, { domain });
    else await ctx.db.insert("makers", { subject, domain });
  },
});

const makerBy = (ctx: QueryCtx, subject: string) =>
  ctx.db
    .query("makers")
    .withIndex("by_subject", (q) => q.eq("subject", subject))
    .unique();

async function me(ctx: QueryCtx) {
  const who = await ctx.auth.getUserIdentity();
  return who && (await makerBy(ctx, who.subject));
}

/** The tools on the signed-in person's own domain. */
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const maker = await me(ctx);
    if (!maker) return null;
    const tools = (await ctx.db.query("tools").take(100)).filter(
      (tool) => !tool.hidden && ownsTool(maker.domain, tool.startUrl),
    );
    return {
      domain: maker.domain,
      tools: await Promise.all(
        tools.map(async (tool) => {
          const verdict = await standing(ctx, tool);
          const job = await ctx.db.get("jobs", tool.jobId);
          const reply = await latestReply(ctx, tool);
          return {
            slug: tool.slug,
            name: tool.name,
            job: job?.title ?? "",
            stamp: verdict && { stamp: verdict.stamp, step: verdict.step },
            reply: reply && { text: reply.text, state: reply.state },
          };
        }),
      ),
    };
  },
});

async function myTool(ctx: MutationCtx, slug: string) {
  const maker = await me(ctx);
  if (!maker) throw new ConvexError("Please sign in first.");
  const tool = await ctx.db
    .query("tools")
    .withIndex("by_slug", (q) => q.eq("slug", slug))
    .unique();
  if (!tool || tool.hidden || !ownsTool(maker.domain, tool.startUrl)) {
    throw new ConvexError("That tool is not on your email's domain.");
  }
  return tool;
}

/** The people behind a tool answer our receipt. It is read before anyone else sees it. */
export const reply = mutation({
  args: { slug: v.string(), text: v.string() },
  handler: async (ctx, { slug, text: typed }) => {
    const tool = await myTool(ctx, slug);
    const text = typed.trim();
    if (text.length < 10) throw new ConvexError("Please tell people a little more.");
    if (text.length > 400) throw new ConvexError("Please keep it under 400 letters.");
    const { ok } = await limits.limit(ctx, "reply", { key: tool._id });
    if (!ok) throw new ConvexError("That is a lot of replies. Please try again tomorrow.");
    await ctx.db.insert("replies", { toolId: tool._id, text, state: "waiting", at: Date.now() });
  },
});

/** Fixed something? Two fresh runs decide the stamp, the same way as for everyone. */
export const again = mutation({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    const tool = await myTool(ctx, slug);
    const { ok } = await limits.limit(ctx, "again", { key: tool._id });
    if (!ok) throw new ConvexError("We already ran it again today. Please try tomorrow.");
    await ctx.scheduler.runAfter(0, internal.anchor.run, { slug, more: 1 });
  },
});

const latestReply = (ctx: QueryCtx, tool: Doc<"tools">) =>
  ctx.db
    .query("replies")
    .withIndex("by_tool", (q) => q.eq("toolId", tool._id))
    .order("desc")
    .first();

/** The newest reply that passed the review. */
export async function shownReply(ctx: QueryCtx, tool: Doc<"tools">) {
  const shown = await ctx.db
    .query("replies")
    .withIndex("by_tool_and_state", (q) => q.eq("toolId", tool._id).eq("state", "shown"))
    .order("desc")
    .first();
  return shown && { text: shown.text, at: shown.at };
}

export const waiting = internalQuery({
  args: {},
  handler: async (ctx) =>
    await ctx.db
      .query("replies")
      .withIndex("by_state", (q) => q.eq("state", "waiting"))
      .take(50),
});

/** Puts a reply on the tool's page, or turns it down. */
export const settle = internalMutation({
  args: { replyId: v.id("replies"), state: v.union(v.literal("shown"), v.literal("refused")) },
  handler: async (ctx, { replyId, state }) => {
    await ctx.db.patch("replies", replyId, { state });
  },
});
