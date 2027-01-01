import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { SAMPLE_FILES } from "./lib/samples";

const stamp = v.union(
  v.literal("FREE"),
  v.literal("FREE_BUT"),
  v.literal("WALL"),
  v.literal("COULDNT_TELL"),
  v.literal("NO_ROBOTS"),
);
const verdict = v.object({
  stamp,
  step: v.union(v.number(), v.null()),
  rule: v.string(),
  because: v.string(),
});

/** What one run found. The verdict is worked out by `lib/judge.ts`, never by a model. */
export const outcome = v.object({
  robots: v.union(v.literal("allowed"), v.literal("refused"), v.literal("unknown")),
  ended: v.string(),
  file: v.union(
    v.object({
      name: v.string(),
      bytes: v.number(),
      /** The file itself, only when it is a picture. */
      picture: v.union(v.id("_storage"), v.null()),
    }),
    v.null(),
  ),
  checks: v.array(
    v.object({
      id: v.string(),
      result: v.union(v.literal("pass"), v.literal("fail"), v.literal("unknown")),
      detail: v.string(),
    }),
  ),
  verdict,
});

/** One move of a route that worked. Used by `lib/route.ts`. */
export const knownMove = v.object({
  move: v.union(v.literal("click"), v.literal("type"), v.literal("upload")),
  tag: v.string(),
  type: v.string(),
  label: v.string(),
  value: v.union(v.string(), v.null()),
});

/** Where a short link led when we followed it. Worked out in `lib/hop.ts`. */
export const hop = v.union(
  v.literal("working"),
  v.literal("elsewhere"),
  v.literal("gone"),
  v.literal("unclear"),
);

export default defineSchema({
  /** Something a person wants done, such as "a QR code for my wedding invitation". */
  jobs: defineTable({
    slug: v.string(),
    title: v.string(),
    /** What the browser is asked to do, and the only values it may type. */
    task: v.string(),
    values: v.record(v.string(), v.string()),
    file: v.union(...SAMPLE_FILES.map((file) => v.literal(file)), v.null()),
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
    /** The tool's terms don't let us show what it made. */
    keepPrivate: v.optional(v.boolean()),
  })
    .index("by_job", ["jobId"])
    .index("by_slug", ["slug"]),

  /** Proof that we read a site's terms, and when. Robot rules are read again before every run. */
  clearances: defineTable({
    toolId: v.id("tools"),
    /** Without "ok" or "none-found" a tool cannot run. */
    terms: v.union(v.literal("ok"), v.literal("none-found"), v.literal("forbidden")),
    termsUrl: v.union(v.string(), v.null()),
    checkedAt: v.number(),
  }).index("by_tool_and_checked", ["toolId", "checkedAt"]),

  /** What a tool says about being free, in its own words, read from its own page. */
  claims: defineTable({
    toolId: v.id("tools"),
    quote: v.string(),
    url: v.string(),
    readAt: v.number(),
  }).index("by_tool", ["toolId"]),

  /** Tools a search turned up. Nothing here is ever run until a person has read the terms. */
  finds: defineTable({
    jobId: v.id("jobs"),
    host: v.string(),
    title: v.string(),
    url: v.string(),
    foundAt: v.number(),
  }).index("by_job_and_host", ["jobId", "host"]),

  /** One attempt at one job on one tool. */
  runs: defineTable({
    toolId: v.id("tools"),
    /** Crashed means our own fault, so it never counts towards a stamp. */
    status: v.union(v.literal("running"), v.literal("done"), v.literal("crashed")),
    startedAt: v.number(),
    endedAt: v.union(v.number(), v.null()),
    /** Our estimate of what the browser cost. */
    dollars: v.number(),
    outcome: v.union(outcome, v.null()),
    /** How often it asked the AI for a move. */
    asks: v.optional(v.number()),
    /** This run repeated the steps behind a public stamp. It can confirm that stamp, never change it. */
    repeat: v.optional(v.boolean()),
    /** Set when a visitor asked for this run. Those never count towards a stamp. */
    visitor: v.optional(v.string()),
    /** The visitor's own link. Deleted after an hour. */
    link: v.optional(v.string()),
  })
    .index("by_started", ["startedAt"])
    .index("by_tool_and_visitor", ["toolId", "visitor", "startedAt"]),

  /** What a tool's page called when we only opened it, with the browser's ad blocker off. */
  visits: defineTable({
    toolId: v.id("tools"),
    hosts: v.array(v.string()),
    dollars: v.number(),
    at: v.number(),
  }).index("by_tool", ["toolId"]),

  /** One line on the receipt. */
  steps: defineTable({
    runId: v.id("runs"),
    number: v.number(),
    text: v.string(),
    screenshot: v.union(v.id("_storage"), v.null()),
    at: v.number(),
  }).index("by_run_and_number", ["runId", "number"]),

  /** The moves that last got through a tool, so a visitor's run is quick. */
  routes: defineTable({
    toolId: v.id("tools"),
    moves: v.array(knownMove),
    savedAt: v.number(),
  }).index("by_tool", ["toolId"]),

  /** A Telegram chat that wants to hear when a tool's stamp changes. We keep only its number. */
  follows: defineTable({ chat: v.string(), toolId: v.id("tools") })
    .index("by_tool", ["toolId"])
    .index("by_chat", ["chat"]),

  /** A website someone wants tested. We keep nothing about who asked. */
  wishes: defineTable({
    host: v.string(),
    jobId: v.id("jobs"),
    asked: v.number(),
    /** Null until its terms have been read. */
    answer: v.union(v.literal("added"), v.literal("refused"), v.null()),
    why: v.string(),
    at: v.number(),
  })
    .index("by_host_and_job", ["host", "jobId"])
    .index("by_answer", ["answer", "at"]),

  /** "This is wrong", sent from a tool's page. Never shown to other visitors. */
  reports: defineTable({
    toolId: v.id("tools"),
    text: v.string(),
    at: v.number(),
    handled: v.boolean(),
  }).index("by_handled", ["handled", "at"]),

  /** Someone who makes a tool, and the domain of the email they proved. Not the email itself. */
  makers: defineTable({ subject: v.string(), domain: v.string() }).index("by_subject", ["subject"]),

  /** What the people behind a tool say about its receipt. */
  replies: defineTable({
    toolId: v.id("tools"),
    text: v.string(),
    state: v.union(v.literal("waiting"), v.literal("shown"), v.literal("refused")),
    at: v.number(),
  })
    .index("by_tool", ["toolId", "at"])
    .index("by_tool_and_state", ["toolId", "state", "at"])
    .index("by_state", ["state", "at"]),

  /** The stamp, the rule behind it, and the two runs that agreed. */
  verdicts: defineTable({
    toolId: v.id("tools"),
    ...verdict.fields,
    runIds: v.array(v.id("runs")),
    /** Confirmed by repeating known steps, so it is no second opinion. */
    repeat: v.optional(v.boolean()),
    /** Bad stamps wait for a review of their photos before anyone else sees them. */
    published: v.boolean(),
    /** Why the review turned this stamp down. It is never shown, and hides nothing. */
    rejected: v.optional(v.string()),
    decidedAt: v.number(),
  }).index("by_tool_and_published", ["toolId", "published", "decidedAt"]),

  /** A second look at a published receipt, by someone other than the robot. */
  reviews: defineTable({
    toolId: v.id("tools"),
    verdictId: v.id("verdicts"),
    agrees: v.boolean(),
    saw: v.string(),
    at: v.number(),
  }).index("by_tool", ["toolId"]),

  /** One job, run on every tool at about the same time. Only published results can race. */
  races: defineTable({
    jobId: v.id("jobs"),
    ranAt: v.number(),
    runners: v.array(
      v.object({ toolId: v.id("tools"), verdictId: v.id("verdicts"), bets: v.number() }),
    ),
  }).index("by_job", ["jobId"]),

  /** One guess per visitor per race. The voter is a random id made in their browser. */
  bets: defineTable({
    raceId: v.id("races"),
    voter: v.string(),
    toolId: v.id("tools"),
  }).index("by_race_and_voter", ["raceId", "voter"]),

  /** A free QR code that may stop working, made by hand so we can find out. */
  clocks: defineTable({
    tool: v.string(),
    /** Where the tool itself says how long its free codes last. */
    source: v.string(),
    link: v.string(),
    leadsTo: v.string(),
    madeAt: v.number(),
    endsAt: v.number(),
    scans: v.number(),
  }),
  clockChecks: defineTable({
    clockId: v.id("clocks"),
    at: v.number(),
    result: hop,
  }).index("by_clock", ["clockId", "at"]),
});
