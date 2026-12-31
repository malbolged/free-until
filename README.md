# Free Until

**It's free. Until you press Download.**

Free Until does a job on "free" online tools, all the way to the end, and prints a receipt of what it really took. It stops at the first demand for an account, an email, a card or a CAPTCHA. If a file comes back, it opens the file and checks that it works.

AI suggests which button to press next. Plain, tested code decides the result.

**Live:** https://giant-snake-344.convex.site

## Two minutes with it

1. Press the big Download button. It is a pretend tool, and it keeps asking for more.
2. Bet on a robot. Five recorded runs race for the file, and walls drop where a tool asked for something.
3. Pick a job under "What do you need to do?" to see which tools are really free. Each has its own page with the robot's photos and a receipt you can print.
4. Under "Now send one yourself", send the robot to QR.io and watch it reach the wall.
5. See the countdown on a free QR code that may stop working on 6 January.

| Partner        | What it does here                                            | Where                                                   |
| -------------- | ------------------------------------------------------------ | ------------------------------------------------------- |
| Convex         | Data, live updates, scheduling, limits, photos and hosting   | `convex/schema.ts`, `convex/races.ts`, `convex/live.ts` |
| Anchor Browser | Real cloud browsers that do each job                         | `convex/anchor.ts`                                      |
| Mastra         | An agent that suggests the next button                       | `convex/mastra.ts`                                      |
| Daytona        | A throwaway sandbox that opens each returned file            | `convex/daytona.ts`                                     |
| Firecrawl      | Quotes what each tool promises, and finds new tools to check | `convex/firecrawl.ts`                                   |
| Sentry         | Times each part of a run and reports crashes                 | `convex/sentry.ts`                                      |

## How a result gets published

1. We read the tool's terms once, and its robots.txt before every run.
2. A cloud browser does the job. Code checks every move before it happens.
3. The returned file is opened in a throwaway sandbox.
4. Two runs must agree. Anything bad stays private the first time it is found, until its photos are reviewed. A person did that up to 30 December 2026; since then Claude, the AI that helps build this app, approves or rejects it (`runs:approve`, `runs:reject`). The same result, for the same reason, can then repeat by itself.

## How often it is wrong

[/accuracy](https://giant-snake-344.convex.site/accuracy) counts every stuck run, crash and disagreement from the stored records, shows a second look at each published stamp, and lists the wrong answers we found (`convex/accuracy.ts`, `src/Accuracy.tsx`).

## The race

Every tool does the same job. You bet on the one that is really free, then watch the recorded runs side by side. `npx convex run races:start '{"job":"qr"}'` sends all five off together. The race opens on the site once every result is published.

## Live runs

Visitors can send the robot to a QR code tool with their own link. The robot repeats the moves that worked last time, and only asks the AI when the page has changed (`convex/lib/route.ts`). Every move still passes the safety gate. Public runs always find their own way, so two that agree are two separate answers. Only the visitor can watch, it never counts towards a public stamp, and the link, photos and code are deleted after an hour. There are 40 live runs a day, and three an hour for each visitor.

## Every morning

A daily job runs every tool again and starts a new race (`convex/crons.ts`). A stamp stays up if our robot has a bad day, but comes down as soon as a different one is waiting for review. Set `DAILY_RUNS=on` to switch it on, and `LIVE_RUNS=off` to pause visitors' runs.

## If a stamp is wrong

Every tool's page has a form that reaches us (`convex/reports.ts`). `npx convex run reports:hide '{"slug":"goqr","hidden":true}'` takes a tool off the site while we check. We removed two tools ourselves on 30 December, after finding that their terms don't allow this.

## Run it yourself

```sh
npm install
npx convex dev                      # set ANCHORBROWSER_API_KEY, DAYTONA_API_KEY, GOOGLE_API_KEY, FIRECRAWL_API_KEY; SENTRY_DSN is optional
npx convex run runs:syncCatalog
npx convex run firecrawl:readClaim '{"slug":"goqr"}'
npx convex run anchor:run '{"slug":"goqr","more":1}'
npm run dev
```

Status: early build, started 29 December 2026.
