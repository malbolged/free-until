"use node";
import * as Sentry from "@sentry/node";
import { v } from "convex/values";
import { internalAction } from "./_generated/server";
import { hide } from "./lib/hide";

// Without SENTRY_DSN this does nothing, so the app runs the same without an account.
Sentry.initWithoutDefaultIntegrations({
  dsn: process.env.SENTRY_DSN,
  tracesSampleRate: 1,
  environment: process.env.CONVEX_CLOUD_URL?.includes("giant-snake-344")
    ? "production"
    : "development",
});

/** Times one part of a run, so a slow or broken partner is easy to spot. */
export const span = <T>(op: string, name: string, work: () => Promise<T>): Promise<T> =>
  Sentry.startSpan({ op, name }, work);

/** Follows one run from its first page to its stamp. Everything is sent before the action ends. */
export async function watchRun<T>(tool: string, work: () => Promise<T>): Promise<T> {
  try {
    return await Sentry.withIsolationScope(() =>
      Sentry.startSpan(
        { op: "run", name: `Run ${tool}`, attributes: { "free_until.tool": tool } },
        work,
      ),
    );
  } finally {
    await Sentry.flush(3000);
  }
}

/** A run that crashed or got stuck is our bug, not the tool's, so we want to hear about it. */
export function reportRun(run: {
  tool: string;
  ended: string;
  stamp: string | null;
  error: unknown;
  /** What we typed. A visitor's link must never reach a report. */
  secrets: string[];
}) {
  const ended = run.ended.split(":")[0] ?? "";
  Sentry.getActiveSpan()?.setAttributes({
    "free_until.stamp": run.stamp ?? "none",
    "free_until.ended": ended,
  });
  const tags = { tool: run.tool, ended };
  if (ended === "crashed") {
    // Hidden before anything is shortened, so not even half a link can slip through.
    const error = new Error(hide(String(run.error), run.secrets));
    if (run.error instanceof Error && run.error.stack) {
      error.stack = hide(run.error.stack, run.secrets);
    }
    Sentry.captureException(error, { tags });
    console.error(error.stack);
  } else if (["stuck", "limit", "download-lost"].includes(ended)) {
    Sentry.captureMessage(`Robot ${ended} on ${run.tool}`, { level: "warning", tags });
  }
}

/** Tells us that someone thinks a stamp is wrong. What they wrote stays in our own database. */
export const reported = internalAction({
  args: { slug: v.string() },
  handler: async (_ctx, { slug }) => {
    Sentry.captureMessage(`Someone says the ${slug} stamp is wrong`, { tags: { tool: slug } });
    await Sentry.flush(3000);
  },
});

/** A chat reply that failed. The message itself is never part of the report. */
export async function reportChat(error: unknown) {
  Sentry.captureException(new Error("A Telegram reply failed", { cause: String(error) }));
  console.error("A Telegram reply failed:", String(error));
  await Sentry.flush(3000);
}
