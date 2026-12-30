"use node";
import { v } from "convex/values";
import { Firecrawl } from "firecrawl";
import { internal } from "./_generated/api";
import { internalAction } from "./_generated/server";
import { claimIn } from "./lib/claim";
import { readRobots } from "./lib/robots";

const firecrawl = () => new Firecrawl({ apiKey: process.env.FIRECRAWL_API_KEY ?? "" });

/** Reads a tool's own page and keeps its promise about being free, word for word. */
export const readClaim = internalAction({
  args: { slug: v.string() },
  handler: async (ctx, { slug }): Promise<string | null> => {
    const tool = await ctx.runQuery(internal.claims.tool, { slug });
    if (!tool) throw new Error(`No such tool: ${slug}`);
    const robots = await fetch(new URL("/robots.txt", tool.startUrl), {
      signal: AbortSignal.timeout(12_000),
    });
    if (readRobots(robots.status, await robots.text(), tool.startUrl) !== "allowed") return null;

    const page = await firecrawl().scrape(tool.startUrl, { formats: ["markdown"] });
    const quote = claimIn(page.markdown ?? "");
    await ctx.runMutation(internal.claims.save, { toolId: tool._id, quote, url: tool.startUrl });
    return quote;
  },
});

/** Looks for more tools that do a job. They wait in a list until a person has read their terms. */
export const findTools = internalAction({
  args: { job: v.string() },
  handler: async (ctx, { job: slug }): Promise<string[]> => {
    const job = await ctx.runQuery(internal.claims.job, { slug });
    if (!job) throw new Error(`No such job: ${slug}`);
    const { web = [] } = await firecrawl().search(`${job.title} online free no sign up`, {
      limit: 20,
    });
    const pages = web.flatMap((page) =>
      "url" in page && page.url ? [{ url: page.url, title: page.title ?? "" }] : [],
    );
    return await ctx.runMutation(internal.claims.saveFinds, { jobId: job._id, pages });
  },
});
