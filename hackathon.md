# Hackathon log

- **Project:** Free Until
- **Event:** Build Break
- **What it does:** Does a job on "free" online tools all the way to the download, and prints what it really took.
- **Live app:** not deployed
- **Repo:** none
- **Frontend:** not deployed
- **Convex deployment:** not deployed
- **Components:** none
- **Partner stack:** convex
- **Convex features:** schema, indexes
- **Auth:** none
- **AI models:** none
- **Started:** 2026-12-29T21:20:01Z
- **Last updated:** 2026-12-29T21:25:37Z

## Partner evidence

- **Convex:** schema and indexes for tools, runs, receipts and verdicts (`convex/schema.ts`)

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
