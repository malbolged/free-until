# Free Until

**It's free. Until you press Download.**

Free Until does a job on "free" online tools, all the way to the end, and prints a receipt of what it really took. It stops at the first demand for an account, an email, a card or a CAPTCHA. If a file comes back, it opens the file and checks that it works.

It does eighteen jobs: Word to PDF, PDF to Word, PDF to picture, two PDFs joined, photos put into a PDF, an iPhone photo to JPG, video to GIF, a video made smaller, a CV, a voice recording to text, video to MP3, a text read out loud, a photo background removed, a photo file made smaller, a small photo made bigger, an invoice, a smaller PDF and a QR code. Each has its own sample and its own check of the file that comes back (`convex/lib/work.ts`, `convex/daytona.ts`). For speech, AssemblyAI writes down what the file says and plain code compares it with what we typed.

AI suggests which button to press next. Plain, tested code decides the result.

**Live:** https://giant-snake-344.convex.site

## Two minutes with it

1. Press the big Download button. It is a pretend tool, and it keeps asking for more.
2. Under "What do you need to do?", pick a job such as turning a Word file into a PDF. Or name a tool, or press "Say it" and ask out loud. Each job has a page you can share, such as [PDF to Word](https://giant-snake-344.convex.site/job/pdf-to-word). Each tool has its own page with the robot's photos and a receipt you can print.
3. Pick a race and bet on a robot. Recorded runs race for the file, and walls drop where a tool asked for something.
4. Under "Now send one yourself", send the robot to any tool and watch it work. It brings its own sample file.
5. Play [Free or not?](https://giant-snake-344.convex.site/guess): ten of the robot's photos, ten guesses.
6. Follow [one real run](https://giant-snake-344.convex.site/how) from the timer to the stamp, and see [all receipts added up](https://giant-snake-344.convex.site/numbers).
7. See the countdown on a free QR code that may stop working on 6 January.

| Partner        | What it does here                                                                  | Where                                                   |
| -------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Convex         | Data, live updates, scheduling, limits, photos and hosting                         | `convex/schema.ts`, `convex/races.ts`, `convex/live.ts` |
| Anchor Browser | Real cloud browsers that do each job                                               | `convex/anchor.ts`                                      |
| Mastra         | An agent that suggests the next button                                             | `convex/mastra.ts`                                      |
| Daytona        | A throwaway sandbox that opens each returned file                                  | `convex/daytona.ts`                                     |
| Firecrawl      | Quotes what each tool promises, and finds new tools to check                       | `convex/firecrawl.ts`                                   |
| Sentry         | Times each part of a run and reports crashes                                       | `convex/sentry.ts`                                      |
| AssemblyAI     | Turns a spoken question into text, and listens to the speech files tools give back | `convex/assemblyai.ts`, `convex/lib/hear.ts`            |
| Photon         | A Telegram bot that says what a tool really asks for                               | `convex/photon.ts`, `convex/http.ts`                    |
| WorkOS         | Proves who makes a tool, so they can reply to its receipt                          | `convex/workos.ts`, `convex/auth.config.ts`             |

## How a result gets published

1. We read the tool's terms once, and its robots.txt before every run.
2. A cloud browser does the job. Code checks every move before it happens.
3. The returned file is opened in a throwaway sandbox.
4. Two runs must agree. Anything bad stays private the first time it is found, until its photos are reviewed. A person did that up to 30 December 2026; since then Claude, the AI that helps build this app, approves or rejects it (`runs:approve`, `runs:reject`). The same result, for the same reason, can then repeat by itself.

## How often it is wrong

[/accuracy](https://giant-snake-344.convex.site/accuracy) counts every stuck run, crash and disagreement from the stored records, shows a second look at each published stamp, and lists the wrong answers we found (`convex/accuracy.ts`, `src/Accuracy.tsx`).

## The race

Every tool does the same job. You bet on the one that is really free, then watch the recorded runs side by side. A job gets a race when at least one of its tools is free and at least one is not. `npx convex run races:start '{"job":"cutout"}'` runs all its tools, four at a time. The race opens once every result is published. If a tool gets stuck, the others race without it.

One race a day is the race of the day, the same for everyone (`src/days.ts`). After your bet you can copy a card that shows how you did, without giving the answer away. Your streak stays on your own device.

## Live runs

Visitors can send the robot to any tool, for any job. It uses our own sample file, text or made-up invoice, so nobody has to upload anything. Only a QR code needs something from the visitor: a link. The robot repeats the moves that worked last time, and only asks the AI when the page has changed (`convex/lib/route.ts`). Every move still passes the safety gate. A public stamp needs two runs that each found their own way, so two that agree are two separate answers. Only the visitor can watch, it never counts towards a public stamp, and the link, photos and code are deleted after an hour. There are 40 live runs a day, and three an hour for each visitor.

## Ask it anywhere

The box on the site and [@FreeUntilBot](https://t.me/FreeUntilBot) on Telegram answer the same way. Plain code works out which tool or job you mean (`convex/lib/ask.ts`), and the answer only uses public stamps, so nothing is made up. Voice goes through AssemblyAI. We don't store recordings or messages.

Send the bot `/jobs` for every job with its score, or `/follow` and a tool's name, and it writes to you when that tool's public stamp changes (`convex/follows.ts`). We keep only the number of your chat, and `/forget` deletes it.

Photon runs in its direct mode: Telegram posts to our own address with a secret word, and Photon's SDK checks it, reads it and replies. One bot can only answer from one deployment, so run `npx convex run photon:connect` on the one you want.

## If you make one of the tools

Sign in at [/maker](https://giant-snake-344.convex.site/maker) with an email on your tool's own domain. You can reply under your receipt, after we have read it, or ask for two fresh runs once a day. You can't edit a stamp. We keep the domain, never the address (`convex/lib/owner.ts`).

## What they say, and what happened

The front page puts a tool's own words next to our result (`convex/lib/promise.ts`). Firecrawl reads the words from the tool's page, and plain code picks the sentence (`convex/lib/claim.ts`). They are read again every week. We count the promises that held up too, and never count a tool when we couldn't tell.

## What else a receipt shows

- **Presses:** how many buttons it took to get the file, and which ones.
- **Trackers:** the advertising and visitor-counting companies the page called when we only opened it. That is a separate visit with nothing blocked. Only companies on our own list count, so the number is a minimum (`convex/lib/trackers.ts`).
- **Price:** when a tool stops us and a price appears, we print it in the page's own words (`convex/lib/price.ts`).

## Compare, and ask for more

`/vs/<tool>/<tool>` puts two receipts for one job side by side, with one line on who wins (`convex/lib/versus.ts`). When we couldn't tell for one of them, nobody wins.

At [/suggest](https://giant-snake-344.convex.site/suggest) people can ask for a tool. We keep the website's name and the job, and nothing about the person. No robot goes there before its terms have been read (`convex/wishes.ts`).

## Use the stamps yourself

Every public stamp is at [`/api/stamps.json`](https://giant-snake-344.convex.site/api/stamps.json), with the day of the run and a link to its receipt (`convex/http.ts`).

**In your browser:** [the helper](https://giant-snake-344.convex.site/helper) shows a tool's stamp next to the address bar. It only wakes up on the pages we tested, and it fetches the whole list once a day, so we never learn where you are (`helper/`, `convex/lib/helper.ts`).

**In an article:** `/embed/<job>` is a race made for a frame. Every job page with a race has the code to copy (`src/Embed.tsx`).

**On a tool's own site:** `/api/badge/<tool>.svg` is a small picture that always shows today's stamp. Makers find the code to copy at [/maker](https://giant-snake-344.convex.site/maker).

## Every morning

A daily job checks every tool again and starts new races (`convex/crons.ts`). It repeats the steps behind the public stamp, which costs little AI. The same ending renews the stamp. Any other ending changes nothing by itself: it sends two fresh runs that find their own way. Once a week they all do. It begins just after the free AI plan starts a new day. When all the AI models are busy, a run waits for its turn (`convex/lib/first.ts`). A stamp stays up if our robot has a bad day, but comes down as soon as a different one is waiting for review. Set `DAILY_RUNS=on` to switch it on, and `LIVE_RUNS=off` to pause visitors' runs.

## If a stamp is wrong

Every tool's page has a form that reaches us (`convex/reports.ts`). `npx convex run reports:hide '{"slug":"goqr","hidden":true}'` takes a tool off the site while we check. We removed two tools ourselves on 30 December, after finding that their terms don't allow this.

## Run it yourself

```sh
npm install
npx convex dev                      # set ANCHORBROWSER_API_KEY, DAYTONA_API_KEY, GOOGLE_API_KEY, FIRECRAWL_API_KEY; the rest are optional: OPENROUTER_API_KEY (free models for when the Google allowance is used up), SENTRY_DSN, ASSEMBLYAI_API_KEY, SPECTRUM_TELEGRAM_BOT_TOKEN
npx convex run runs:syncCatalog
npx convex run firecrawl:readClaim '{"slug":"goqr"}'
npx convex run anchor:run '{"slug":"goqr","more":1}'
npm run dev
```

Built from 29 December 2026.
