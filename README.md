# Free Until

**It's free. Until you press Download.**

Free Until does a job on "free" online tools, all the way to the end, and prints a receipt of what it really took. It stops at the first demand for an account, an email, a card or a CAPTCHA. If a file comes back, it opens the file and checks that it works.

AI suggests which button to press next. Plain, tested code decides the result.

**Live:** https://giant-snake-344.convex.site

## Two minutes with it

1. Open the live site and bet on the QR code tool you think is really free.
2. Watch the five recorded runs until the stamps land, then open a photo on any receipt.
3. Under "Try it with your own link", send the robot to QR.io and watch it reach the wall.
4. See the countdown on a free QR code that may stop working on 6 January.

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
4. Two runs must agree. A person approves anything bad the first time it is found. The same result, for the same reason, can then repeat by itself.

## How often it is wrong

[/accuracy](https://giant-snake-344.convex.site/accuracy) counts every stuck run, crash and disagreement from the stored records, shows a second look at each published stamp, and lists the wrong answers we found (`convex/accuracy.ts`, `src/Accuracy.tsx`).

## The race

Every tool does the same job. You bet on the one that is really free, then watch the recorded runs side by side. `npx convex run races:start '{"job":"qr"}'` sends all five off together. The race opens on the site once every result is published.

## Live runs

Visitors can send the robot to a QR code tool with their own link. Only they can watch it, it never counts towards a public stamp, and the link, photos and code are deleted after an hour. There are 40 live runs a day, and three an hour for each visitor.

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
