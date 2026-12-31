import type { Doc } from "./_generated/dataModel";
import { query } from "./_generated/server";

/** Until this day we were still changing our own checks, so a new stamp could be our doing. */
const COUNTED_FROM = Date.UTC(2027, 0, 1);
const SURE = new Set<Doc<"verdicts">["stamp"]>(["FREE", "FREE_BUT", "WALL"]);

/** Tools that treat people differently than before, newest first. Our own bad days don't count. */
export const recent = query({
  args: {},
  handler: async (ctx) => {
    const tools = (await ctx.db.query("tools").take(200)).filter(({ hidden }) => !hidden);
    const found = await Promise.all(
      tools.map(async ({ _id, slug, name }) => {
        const published = await ctx.db
          .query("verdicts")
          .withIndex("by_tool_and_published", (q) => q.eq("toolId", _id).eq("published", true))
          .order("desc")
          .take(30);
        const sure = published.filter(({ stamp }) => SURE.has(stamp));
        return sure.flatMap((now, n) => {
          const before = sure[n + 1];
          if (!before || before.stamp === now.stamp || now.decidedAt < COUNTED_FROM) return [];
          return {
            slug,
            name,
            at: now.decidedAt,
            because: now.because,
            before: { stamp: before.stamp, step: before.step },
            now: { stamp: now.stamp, step: now.step },
          };
        });
      }),
    );
    return found
      .flat()
      .toSorted((a, b) => b.at - a.at)
      .slice(0, 6);
  },
});
