import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, internalQuery, type MutationCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { OUR_ASKS, renewedAt } from "./lib/allowance";
import { tellFollowers } from "./follows";
import { CATALOG, TERMS_READ_AT } from "./lib/catalog";
import { settle } from "./lib/judge";
import type { Verdict } from "./lib/stamps";
import { openRace, sendOff } from "./races";
import { latestWaiting, sameStamp, standing } from "./receipts";
import { movesFor } from "./routes";
import { outcome } from "./schema";

/** We stop starting browsers once a day has cost this much. */
export const DAY_LIMIT_DOLLARS = 3;
const DAY = 24 * 60 * 60 * 1000;
/** Two runs only count as a pair when they are this close together. */
const PAIR_WINDOW = 3 * DAY;
const KEEP_STAMP = 7 * DAY;
const REPEATABLE = new Set(["FREE", "FREE_BUT", "WALL"]);

/** Every tool that may be visited: listed, and not hidden. */
export const openTools = async (ctx: MutationCtx) =>
  (await ctx.db.query("tools").take(400)).filter(({ hidden }) => !hidden);

/** Checks every rule for visiting a tool, then opens a new run. */
export const begin = internalMutation({
  args: { slug: v.string(), again: v.optional(v.boolean()) },
  handler: async (ctx, { slug, again = false }) => {
    const opened = await openRun(ctx, slug);
    const route = again ? await routeToRepeat(ctx, opened.tool) : [];
    if (route.length === 0) {
      // Finding a way takes the AI, and visitors need some of today's allowance too.
      if (opened.asked >= OUR_ASKS) throw new Error("Today's AI allowance is nearly used up");
      return opened;
    }
    await ctx.db.patch("runs", opened.runId, { repeat: true });
    return { ...opened, route, repeat: true };
  },
});

/**
 * The steps behind a public stamp, if two runs found their own way in the last week.
 * Without those, a repeat would only be agreeing with itself.
 */
async function routeToRepeat(ctx: MutationCtx, tool: Doc<"tools">) {
  const verdict = await standing(ctx, tool);
  if (!verdict || !REPEATABLE.has(verdict.stamp)) return [];
  const fresh = await freshRuns(ctx, tool._id, KEEP_STAMP);
  return fresh.length < 2 ? [] : await movesFor(ctx, tool._id);
}

export async function openRun(
  ctx: MutationCtx,
  slug: string,
  live: { visitor?: string; link?: string } = {},
) {
  const tool = await ctx.db
    .query("tools")
    .withIndex("by_slug", (q) => q.eq("slug", slug))
    .unique();
  if (!tool || tool.hidden) throw new Error(`No such tool: ${slug}`);
  const cleared = await ctx.db
    .query("clearances")
    .withIndex("by_tool_and_checked", (q) => q.eq("toolId", tool._id))
    .order("desc")
    .first();
  if (!cleared || cleared.terms === "forbidden") throw new Error(`Not cleared: ${slug}`);
  const job = await ctx.db.get("jobs", tool.jobId);
  if (!job) throw new Error(`No job for ${slug}`);

  const now = Date.now();
  const today = await ctx.db
    .query("runs")
    .withIndex("by_started", (q) => q.gte("startedAt", now - DAY))
    .take(500);
  const visits = await ctx.db
    .query("visits")
    .withIndex("by_creation_time", (q) => q.gte("_creationTime", now - DAY))
    .take(200);
  const spent = [...today, ...visits].reduce((sum, { dollars }) => sum + dollars, 0);
  if (spent >= DAY_LIMIT_DOLLARS) throw new Error("Today's browser budget is used up");

  const runId = await ctx.db.insert("runs", {
    toolId: tool._id,
    status: "running",
    startedAt: now,
    endedAt: null,
    dollars: 0,
    outcome: null,
    ...live,
  });
  const renewed = renewedAt(now);
  const asked = today
    .filter(({ startedAt }) => startedAt >= renewed)
    .reduce((sum, { asks = 0 }) => sum + asks, 0);
  return { runId, tool, job, asked };
}

/** Prints one line on the receipt. */
export const print = internalMutation({
  args: {
    runId: v.id("runs"),
    number: v.number(),
    text: v.string(),
    screenshot: v.union(v.id("_storage"), v.null()),
  },
  handler: async (ctx, line) => {
    await ctx.db.insert("steps", { ...line, at: Date.now() });
  },
});

/** Closes a run. When the last two runs agree, their stamp becomes the tool's verdict. */
export const finish = internalMutation({
  args: {
    runId: v.id("runs"),
    dollars: v.number(),
    outcome: v.union(outcome, v.null()),
    asks: v.optional(v.number()),
  },
  handler: async (ctx, { runId, dollars, outcome, asks = 0 }) => {
    const run = await ctx.db.get("runs", runId);
    if (!run || run.status !== "running") throw new Error("This run is not open");
    const status = outcome ? "done" : "crashed";
    await ctx.db.patch("runs", runId, { status, endedAt: Date.now(), dollars, outcome, asks });
    if (!outcome || run.visitor) return null;
    return run.repeat ? await confirm(ctx, run, outcome.verdict) : await decide(ctx, run.toolId);
  },
});

/** A repeat that ends the same way renews the stamp. Any other ending calls for two fresh runs. */
async function confirm(ctx: MutationCtx, run: Doc<"runs">, found: Verdict) {
  const tool = await ctx.db.get("tools", run.toolId);
  const known = tool && (await standing(ctx, tool));
  if (!tool || !known) return null;
  const { stamp, rule, because } = known;
  if (found.stamp !== stamp || found.rule !== rule || found.because !== because) {
    await ctx.scheduler.runAfter(0, internal.anchor.run, { slug: tool.slug, more: 1 });
    return null;
  }
  await ctx.db.insert("verdicts", {
    toolId: tool._id,
    ...found,
    runIds: [run._id],
    repeat: true,
    published: true,
    decidedAt: Date.now(),
  });
  await openRace(ctx, tool.jobId);
  return stamp;
}

/** Finished runs that found their own way, newest first. */
async function freshRuns(ctx: MutationCtx, toolId: Id<"tools">, within: number) {
  const recent = await ctx.db
    .query("runs")
    .withIndex("by_tool_and_visitor", (q) =>
      q
        .eq("toolId", toolId)
        .eq("visitor", undefined)
        .gte("startedAt", Date.now() - within),
    )
    .order("desc")
    .take(50);
  return recent.filter((run) => run.status === "done" && !run.repeat);
}

async function decide(ctx: MutationCtx, toolId: Id<"tools">) {
  const [second, first] = await freshRuns(ctx, toolId, PAIR_WINDOW);
  if (!first?.outcome || !second?.outcome) return null;

  const verdict = settle(first.outcome.verdict, second.outcome.verdict);
  const before = await lastStamp(ctx, toolId);
  const verdictId = await ctx.db.insert("verdicts", {
    toolId,
    ...verdict,
    runIds: [first._id, second._id],
    published:
      verdict.stamp === "COULDNT_TELL"
        ? !(await stampedLately(ctx, toolId))
        : !needsReview(verdict) || (await approvedBefore(ctx, toolId, verdict)),
    decidedAt: Date.now(),
  });
  const tool = await ctx.db.get("tools", toolId);
  if (tool) {
    await openRace(ctx, tool.jobId);
    await spread(ctx, tool, before, verdictId);
  }
  return verdict.stamp;
}

/** The newest public stamp that really says something about the tool. */
async function lastStamp(ctx: MutationCtx, toolId: Id<"tools">) {
  const published = await ctx.db
    .query("verdicts")
    .withIndex("by_tool_and_published", (q) => q.eq("toolId", toolId).eq("published", true))
    .order("desc")
    .take(50);
  return published.find(({ stamp }) => !SAYS_NOTHING.includes(stamp)) ?? null;
}
const SAYS_NOTHING = ["COULDNT_TELL", "NO_ROBOTS"];

/** Followers hear about a real change, once it is public. */
async function spread(
  ctx: MutationCtx,
  tool: Doc<"tools">,
  before: Doc<"verdicts"> | null,
  verdictId: Id<"verdicts">,
) {
  const now = await ctx.db.get("verdicts", verdictId);
  if (!before || !now?.published || SAYS_NOTHING.includes(now.stamp)) return;
  if (!sameStamp(before, now)) await tellFollowers(ctx, tool, before, now);
}

/** While a real stamp is less than a week old, our own bad day does not replace it. */
async function stampedLately(ctx: MutationCtx, toolId: Id<"tools">) {
  const last = await ctx.db
    .query("verdicts")
    .withIndex("by_tool_and_published", (q) => q.eq("toolId", toolId).eq("published", true))
    .order("desc")
    .first();
  return last !== null && last.stamp !== "COULDNT_TELL" && last.decidedAt > Date.now() - KEEP_STAMP;
}

/** The robot never says something bad about a tool without a review of its photos. */
const needsReview = ({ stamp }: Pick<Doc<"verdicts">, "stamp">) =>
  stamp === "WALL" || stamp === "FREE_BUT";

/** A review has already agreed to this stamp on this tool, for exactly the same reason. */
async function approvedBefore(
  ctx: MutationCtx,
  toolId: Id<"tools">,
  { stamp, rule, because }: Pick<Doc<"verdicts">, "stamp" | "rule" | "because">,
) {
  const published = await ctx.db
    .query("verdicts")
    .withIndex("by_tool_and_published", (q) => q.eq("toolId", toolId).eq("published", true))
    .order("desc")
    .take(50);
  return published.some(
    (known) => known.stamp === stamp && known.rule === rule && known.because === because,
  );
}

/** When our own robot last went out. */
export const lastStart = internalQuery({
  args: {},
  handler: async (ctx) => {
    const latest = await ctx.db.query("runs").withIndex("by_started").order("desc").take(50);
    return latest.find(({ visitor }) => !visitor)?.startedAt ?? null;
  },
});

/** Bad stamps that nobody has reviewed yet. */
export const waiting = internalQuery({
  args: {},
  handler: async (ctx) => {
    const tools = await ctx.db.query("tools").take(400);
    const found = await Promise.all(
      tools.map(async (tool) => {
        const verdict = await latestWaiting(ctx, tool._id);
        if (!verdict || verdict.stamp === "COULDNT_TELL") return null;
        return { tool: tool.name, ...verdict };
      }),
    );
    return found.filter((verdict) => verdict !== null);
  },
});

/** Everything a morning review needs, in one answer: what waits, what crashed, what is stuck. */
export const morning = internalQuery({
  args: {},
  handler: async (ctx) => {
    const since = Date.now() - DAY;
    const tools = await ctx.db.query("tools").take(400);
    const nameOf = (id: Id<"tools">) => tools.find((tool) => tool._id === id)?.slug ?? "gone";
    const runs = await ctx.db
      .query("runs")
      .withIndex("by_started", (q) => q.gte("startedAt", since))
      .take(500);
    const ours = runs.filter((run) => !run.visitor);
    const waiting = await Promise.all(
      tools.map(async (tool) => {
        const verdict = await latestWaiting(ctx, tool._id);
        if (!verdict || verdict.stamp === "COULDNT_TELL") return null;
        const runId = verdict.runIds.at(-1);
        const steps = runId
          ? await ctx.db
              .query("steps")
              .withIndex("by_run_and_number", (q) => q.eq("runId", runId))
              .take(30)
          : [];
        const photos = steps.flatMap(({ screenshot }) => screenshot ?? []).slice(-2);
        return {
          tool: tool.slug,
          verdictId: verdict._id,
          stamp: verdict.stamp,
          because: verdict.because,
          steps: steps.map(({ text }) => text),
          photos: await Promise.all(photos.map((photo) => ctx.storage.getUrl(photo))),
        };
      }),
    );
    const stuck = ours.filter((run) => run.outcome?.verdict.stamp === "COULDNT_TELL");
    return {
      waiting: waiting.filter((one) => one !== null),
      running: ours.filter((run) => run.status === "running").map((run) => nameOf(run.toolId)),
      crashed: ours.filter((run) => run.status === "crashed").map((run) => nameOf(run.toolId)),
      stuck: stuck.map((run) => `${nameOf(run.toolId)}: ${run.outcome?.verdict.because}`),
      runs: ours.length,
      repeats: ours.filter((run) => run.repeat).length,
      dollars: runs.reduce((sum, run) => sum + run.dollars, 0),
      asks: runs
        .filter((run) => run.startedAt >= renewedAt(Date.now()))
        .reduce((sum, run) => sum + (run.asks ?? 0), 0),
    };
  },
});

/** The review compared the receipt with its photos, and agrees. */
export const approve = internalMutation({
  args: { verdictId: v.id("verdicts") },
  handler: async (ctx, { verdictId }) => {
    const verdict = await ctx.db.get("verdicts", verdictId);
    if (!verdict) throw new Error("No such verdict");
    const before = await lastStamp(ctx, verdict.toolId);
    await ctx.db.patch("verdicts", verdictId, { published: true });
    const tool = await ctx.db.get("tools", verdict.toolId);
    if (!tool) return;
    await openRace(ctx, tool.jobId);
    await spread(ctx, tool, before, verdictId);
  },
});

/** The photos do not back the stamp up. It stays private, and the last good stamp returns. */
export const reject = internalMutation({
  args: { verdictId: v.id("verdicts"), why: v.string() },
  handler: async (ctx, { verdictId, why }) => {
    const verdict = await ctx.db.get("verdicts", verdictId);
    if (!verdict) throw new Error("No such verdict");
    if (verdict.published) throw new Error("Already published");
    await ctx.db.patch("verdicts", verdictId, { rejected: why });
  },
});

/** Looks at every tool again, once a day, one job after the other. */
export const daily = internalMutation({
  args: {},
  handler: async (ctx) => {
    if (process.env.DAILY_RUNS !== "on") return;
    let wait = 0;
    for (const job of await ctx.db.query("jobs").take(40)) wait = await sendOff(ctx, job, wait);
  },
});

/** Copies the reviewed list in `lib/catalog.ts` into the database. Safe to run again. */
export const syncCatalog = internalMutation({
  args: {},
  handler: async (ctx) => {
    // A tool that left the list must not be run or shown again.
    const listed = new Set(CATALOG.flatMap(({ tools }) => tools.map((tool) => tool.slug)));
    for (const tool of await ctx.db.query("tools").take(400)) {
      if (!listed.has(tool.slug)) await ctx.db.patch("tools", tool._id, { hidden: true });
    }
    for (const { tools, ...job } of CATALOG) {
      const known = await ctx.db
        .query("jobs")
        .withIndex("by_slug", (q) => q.eq("slug", job.slug))
        .unique();
      if (known) await ctx.db.patch("jobs", known._id, job);
      const jobId = known?._id ?? (await ctx.db.insert("jobs", job));

      for (const { termsUrl, ...tool } of tools) {
        const listed = await ctx.db
          .query("tools")
          .withIndex("by_slug", (q) => q.eq("slug", tool.slug))
          .unique();
        if (listed) {
          await ctx.db.patch("tools", listed._id, { ...tool, jobId });
          continue;
        }
        const toolId = await ctx.db.insert("tools", {
          ...tool,
          jobId,
          approvedHosts: [],
          hidden: false,
        });
        await ctx.db.insert("clearances", {
          toolId,
          terms: termsUrl ? "ok" : "none-found",
          termsUrl,
          checkedAt: TERMS_READ_AT,
        });
      }
    }
  },
});
