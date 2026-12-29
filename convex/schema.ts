import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const stamp = v.union(
  v.literal("FREE"),
  v.literal("FREE_BUT"),
  v.literal("WALL"),
  v.literal("COULDNT_TELL"),
  v.literal("NO_ROBOTS"),
);
const robots = v.union(v.literal("allowed"), v.literal("refused"), v.literal("unknown"));

export default defineSchema({
  /** Something a person wants done, such as "a QR code for my wedding invitation". */
  jobs: defineTable({
    slug: v.string(),
    title: v.string(),
    live: v.boolean(),
  }).index("by_slug", ["slug"]),

  /** One website that claims to do a job for free. */
  tools: defineTable({
    jobId: v.id("jobs"),
    slug: v.string(),
    name: v.string(),
    startUrl: v.string(),
    approvedHosts: v.array(v.string()),
    /** Hidden while a complaint is being checked. */
    hidden: v.boolean(),
  })
    .index("by_job", ["jobId"])
    .index("by_slug", ["slug"]),

  /** Proof that we checked a site's robot rules and terms, and when. */
  clearances: defineTable({
    toolId: v.id("tools"),
    robots,
    /** A person reads the terms. Until then a tool cannot run. */
    terms: v.union(v.literal("ok"), v.literal("forbidden"), v.literal("unread")),
    termsUrl: v.union(v.string(), v.null()),
    checkedAt: v.number(),
  }).index("by_tool_and_checked", ["toolId", "checkedAt"]),

  /** One attempt at one job on one tool. */
  runs: defineTable({
    toolId: v.id("tools"),
    status: v.union(
      v.literal("queued"),
      v.literal("running"),
      v.literal("done"),
      v.literal("crashed"),
    ),
    startedAt: v.number(),
    endedAt: v.union(v.number(), v.null()),
    dollars: v.number(),
  })
    .index("by_tool_and_started", ["toolId", "startedAt"])
    .index("by_status", ["status"]),

  /** One line on the receipt. */
  steps: defineTable({
    runId: v.id("runs"),
    number: v.number(),
    text: v.string(),
    screenshot: v.union(v.id("_storage"), v.null()),
    at: v.number(),
  }).index("by_run_and_number", ["runId", "number"]),

  /** The stamp, the rule behind it, and the two runs that agreed. */
  verdicts: defineTable({
    toolId: v.id("tools"),
    stamp,
    step: v.union(v.number(), v.null()),
    rule: v.string(),
    because: v.string(),
    runIds: v.array(v.id("runs")),
    /** Bad stamps wait for a person before anyone else sees them. */
    published: v.boolean(),
    decidedAt: v.number(),
  })
    .index("by_tool_and_decided", ["toolId", "decidedAt"])
    .index("by_published_and_decided", ["published", "decidedAt"]),
});
