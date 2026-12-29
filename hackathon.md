# Hackathon log

- **Project:** Free Until
- **Event:** Build Break
- **What it does:** Does a job on "free" online tools all the way to the download, and prints what it really took.
- **Live app:** not deployed
- **Repo:** https://github.com/malbolged/free-until
- **Frontend:** not deployed
- **Convex deployment:** not deployed
- **Components:** none
- **Partner stack:** convex, daytona, mastra, anchorbrowser
- **Convex features:** schema, indexes, internal actions, Node.js actions
- **Auth:** none
- **AI models:** gemini-3.5-flash-lite, gemini-3.1-flash-lite, gemini-3.8-flash, gemini-3.7-flash, gemini-3.6-flash, gemini-3.5-flash
- **Started:** 2026-12-29T21:20:01Z
- **Last updated:** 2026-12-29T22:28:11Z

## Partner evidence

- **Convex:** schema and indexes for tools, runs, receipts and verdicts (`convex/schema.ts`)
- **Daytona:** opens each returned file in a throwaway sandbox (`convex/daytona.ts`)
- **Mastra:** agent that suggests the next move on a page (`convex/mastra.ts`)
- **Anchor Browser:** cloud browsers that do the job on each tool (`convex/anchor.ts`)

## Log

### 2026-12-29 - 2f02e36
Wrote the rules that turn the facts of a run into a stamp, with no AI involved.
Anything unproven becomes COULDNT_TELL, and two runs must agree
(`convex/lib/judge.ts`, `tests/lib/judge.test.ts`).

### 2026-12-29 - a6cef99
Added a robots.txt reader and a safety gate. The gate refuses sign-ups,
payments, personal fields and links that leave the tool's site
(`convex/lib/robots.ts`, `convex/lib/gate.ts`).

### 2026-12-29 - a532455
Added the database for jobs, tools, clearances, runs, receipt steps and
verdicts. Convex features: schema, indexes (`convex/schema.ts`).

### 2026-12-29 - f8da521
First full runs on real sites from a Convex action. Anchor opens the tool, a
Mastra agent suggests a move, the gate checks it, Daytona opens the returned
file, and plain code picks the stamp. A wall now needs a real attempt first,
because an early run mistook marketing copy for one. Convex features: internal
actions in the Node.js runtime (`convex/anchor.ts`, `convex/mastra.ts`,
`convex/daytona.ts`).
