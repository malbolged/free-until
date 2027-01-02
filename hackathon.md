# Hackathon log

- **Project:** Free Until
- **Event:** Build Break
- **What it does:** Does a job on "free" online tools all the way to the download, and prints what it really took.
- **Live app:** https://giant-snake-344.convex.site
- **Repo:** https://github.com/malbolged/free-until
- **Frontend:** Convex static hosting
- **Convex deployment:** giant-snake-344
- **Components:** @convex-dev/static-hosting, @convex-dev/rate-limiter
- **Partner stack:** convex, daytona, mastra, anchorbrowser, firecrawl, sentry, assemblyai, photon, workos
- **Convex features:** schema, indexes, queries, mutations, internal mutations, internal actions, Node.js actions, scheduler, cron jobs, HTTP actions, custom JWT auth, file storage, components
- **Auth:** WorkOS AuthKit, only for people who make a tool
- **AI models:** gemini-3.5-flash-lite, gemini-3.1-flash-lite, gemini-3.8-flash, gemini-3.7-flash, gemini-3.6-flash, gemini-3.5-flash
- **Started:** 2026-12-29T21:20:01Z
- **Last updated:** 2027-01-02T20:14:07Z

## Partner evidence

- **Convex:** schema and indexes for tools, runs, receipts and verdicts; two-run rule and daily budget in mutations; live receipts; races and rate-limited bets; file storage; site hosting (`convex/schema.ts`, `convex/runs.ts`, `convex/receipts.ts`, `convex/races.ts`, `convex/clocks.ts`, `convex/live.ts`, `convex/convex.config.ts`)
- **Daytona:** opens each returned file in a throwaway sandbox (`convex/daytona.ts`)
- **Mastra:** agent that suggests the next move on a page (`convex/mastra.ts`)
- **Anchor Browser:** cloud browsers that do the job on each tool (`convex/anchor.ts`)
- **Firecrawl:** reads each tool's own page for its promise, and searches for new tools that wait for a person to clear them (`convex/firecrawl.ts`, `convex/lib/claim.ts`)
- **Sentry:** a trace for every run, with crashes and stuck robots reported (`convex/sentry.ts`)
- **AssemblyAI:** turns a spoken question into text, on the site and in Telegram voice messages, and writes down the speech files that tools give back so code can check them (`convex/assemblyai.ts`, `convex/daytona.ts`, `convex/lib/hear.ts`, `src/Ask.tsx`)
- **Photon:** Spectrum SDK in direct mode runs the Telegram bot that answers with public stamps (`convex/photon.ts`, `convex/http.ts`)
- **WorkOS:** AuthKit sign-in for the people who make a tool; a proven email domain lets them reply or ask for new runs (`convex/workos.ts`, `convex/auth.config.ts`, `src/Maker.tsx`)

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

### 2026-12-30 - bb837b6
Put the first version online, with receipts from 11 real tools. Every run is
saved with a photo of each step, and a stamp needs two runs that agree. Bad
stamps wait for a person. Testing caught two wrong results before publication:
help text mistaken for a wall, and a logo printed over a QR code that we first
missed. Both now have tests. Convex features: file storage, scheduler, static
hosting component (`convex/runs.ts`, `convex/receipts.ts`, `convex/daytona.ts`).

### 2026-12-30 - 6773a61
Added the race. Visitors bet on which of five QR code tools is really free, then
watch the recorded runs play side by side until the stamps land. A race opens by
itself once every result is published, and comes down if one of them changes.
Running five tools together also exposed a bug: the AI was naming what a wall
asked for, and gave two answers for the same sentence. Code now reads that from
the quoted words. Convex features: mutations, rate limiter component
(`convex/races.ts`, `src/Race.tsx`, `convex/lib/words.ts`).

### 2026-12-30 - ad97767
Started a seven-day test on a free QR code that a person made by hand. The tool
says such codes last 7 days and 10 scans, so scheduled checks follow the link
only a few times, and the link stays private until the test ends. An approved
bad stamp can now repeat without asking again, but only for the same reason.
Convex features: scheduler (`convex/clocks.ts`, `convex/lib/hop.ts`,
`convex/runs.ts`).

### 2026-12-30 - 1f5d29b
Visitors can now send the robot off with their own link and watch each step and
photo arrive. Live runs are private to that visitor, never count towards a
public stamp, and their link, photos and code are deleted after an hour. The
robot also learned to close an advert that hides what a page is asking for.
Convex features: live queries, scheduler, file storage deletion, rate limiter
component (`convex/live.ts`, `src/TryIt.tsx`, `convex/anchor.ts`).

### 2026-12-30 - bf3bbbd
Ran all five QR code tools together on the live site: two were free, one was
free with a catch, and two hit a wall. The new race opened by itself once a
person had approved the one new bad stamp. Added a two-minute guide and a
sharing image (`README.md`, `index.html`).

### 2026-12-30 - 296de7d
Receipts now open with the tool's own promise, read from its page by Firecrawl.
Plain code picks the quote and skips lines such as "free trial" or "ad-free".
A search for new QR code tools found 20 more, which nothing runs until a person
has read their terms. Sentry now follows every run, and its first report was a
crash we had just caused ourselves. What a visitor types is removed before
anything is sent. Convex features: Node.js actions, indexes
(`convex/firecrawl.ts`, `convex/claims.ts`, `convex/sentry.ts`,
`convex/lib/hide.ts`).

### 2026-12-30 - 3287c22
Sentry showed one suggestion taking two minutes, because stalled models were
waited for one after another. The robot now asks the next model after eight
seconds and takes the first answer (`convex/lib/first.ts`, `convex/mastra.ts`).

### 2026-12-30 - a517dcf
Added a third kind of job: removing a photo's background. We drew the photo in
code, so we know which pixels should vanish, and Daytona measures the returned
picture for size, see-through background and added marks. The first try wrongly
called a tool walled while a smaller free file was still on offer. The two-run
rule held it back, and code now refuses a wall while a free button is untried
(`convex/lib/photo.ts`, `convex/daytona.ts`, `convex/lib/words.ts`).

### 2026-12-30 - 71202a9
Added an accuracy page. Stuck runs, crashes and disagreements are counted from the
stored records, never typed in. Claude, which helps build this app, looked again
at the photos behind all 13 published stamps and agreed with each. The page also
lists four wrong answers we caught while testing, one of which two runs had
agreed on. A second look is dropped once the stamp it checked changes. Convex
features: queries, internal mutations, indexes (`convex/accuracy.ts`,
`src/Accuracy.tsx`, `tests/accuracy.test.ts`).

### 2026-12-30 - 8e0a4bf
Redrew the whole site as a supermarket sale with a robot in it. The page opens on
a pretend tool whose Download button never stops asking. The race is now five
lanes, with a brick wall where each tool stopped. Results are sorted by job, free
tools first, and live runs play on an old monitor (`src/Hero.tsx`,
`src/Race.tsx`, `src/Results.tsx`, `src/Robot.tsx`).

### 2026-12-30 - a1b27ad
Read the terms of every tool again and removed two. PDF Candy forbids automation,
and Sejda forbids publishing how it performs. We had missed both, and the accuracy
page now says so. Added a new job, turning a Word file into a PDF, with tools whose
terms allow it (`convex/lib/catalog.ts`, `convex/lib/word.ts`).

### 2026-12-30 - 051c17b
Live runs now follow the moves that worked last time, and ask the Mastra agent
only when the page has changed. A daily cron runs every tool again. Each tool has
its own page with photos, past stamps, a printable receipt and a way to object.
Testing also showed that a used-up allowance is not a wall, because our browsers
share an address with strangers. Convex features: cron jobs, scheduler, indexes,
rate limiter component (`convex/routes.ts`, `convex/crons.ts`,
`convex/reports.ts`, `src/Tool.tsx`).

### 2026-12-31 - c9b3baf
The first morning run checked every tool and started a new race by itself. New bad
stamps are now reviewed by Claude, which helps build this app, instead of a person.
It can also reject one: the stamp then stays private and the last good one returns
(`convex/runs.ts`, `convex/receipts.ts`, `tests/runs.test.ts`).

### 2026-12-31 - 3465c0a
Three new ways in. You can ask out loud, and AssemblyAI turns it into text. A
Telegram bot, built with Photon, answers the same questions. People who make a tool
can sign in with WorkOS and reply under its receipt. A test caught our own mistake
first: "notpixelcut.ai" was answered as Pixelcut, so links are now matched exactly
(`convex/lib/ask.ts`, `convex/assemblyai.ts`, `convex/photon.ts`,
`convex/workos.ts`, `tests/lib/ask.test.ts`).

### 2026-12-31 - 9953974
Too many of our examples were QR codes, so everyday jobs now come first. We went
through the terms of more than a hundred other tools, ran twenty and published twelve.
Background removers have their own race, and visitors can send the robot on any job,
with our own sample files. The new tools also showed where the robot was weak: it now
notices when a page ignores its file, and asks a stronger model after a refused move.
One unfair stamp was rejected before it was public, and it is on the accuracy page
(`convex/races.ts`, `convex/live.ts`, `convex/anchor.ts`, `convex/lib/page.ts`,
`convex/lib/catalog.ts`, `src/Race.tsx`, `src/TryIt.tsx`, `src/Accuracy.tsx`).

### 2026-12-31 - 2126ba0
Five more jobs, ten in all: PDF to Word, video to MP3, a text read out loud, and
making a photo lighter or bigger. Each has its own sample and its own check. For
speech, AssemblyAI writes down what the returned file says and plain code compares it
with what we typed. For video, code looks for the three notes in our sample film.
Click-through tests now run the page in a real browser on every push, with an
accessibility check at computer and phone size. When the free AI plan is busy, a run
waits for its turn (`convex/lib/work.ts`, `convex/daytona.ts`, `convex/assemblyai.ts`,
`convex/lib/first.ts`, `convex/lib/catalog.ts`, `e2e/page.spec.ts`).

### 2026-12-31 - 5136043
The front page now tears a receipt in two: what a tool says on its own page, and what
happened when we tried it. It also counts the promises that held up. The daily check
repeats the steps behind each public stamp, so a free tool needs no AI request at all.
A repeat can renew a stamp but never change it: any other ending sends two fresh runs.
Each job has its own page to share (`convex/lib/promise.ts`, `convex/runs.ts`,
`convex/claims.ts`, `src/Promises.tsx`, `src/Job.tsx`).

### 2026-12-31 - cfa703a
Every receipt now says how many presses the job took and which tracking companies the page
called before anyone pressed anything. That is counted on a separate Anchor visit with
nothing blocked. Results can be sorted by both. The page names the tricks we met, and from
1 January it lists tools that change. AI requests are counted, so our own runs leave some
for visitors. Checks for five more jobs are built (CV, signature, logo, PDF to picture,
voice to text); their tools have no stamps yet (`convex/lib/trackers.ts`,
`convex/visits.ts`, `convex/lib/tricks.ts`, `convex/changes.ts`, `convex/lib/allowance.ts`,
`convex/daytona.ts`).

### 2027-01-01 - 575abb0
Three more jobs, thirteen in all: PDF to picture, a CV, and a voice recording to text. The
robot now notices when a press changed nothing, knows which values it still has to type, and
waits longer for slow work, so it gets stuck less often. A promise that did not hold up opens
to show the photo of that moment, with the maker's reply when there is one. Every job and tool
has its own picture when its link is posted, and the public stamps can be read as data. Runs
send about half the data they did, because photos are smaller and the sandbox fetches big
files itself (`convex/lib/catalog.ts`, `convex/anchor.ts`, `convex/mastra.ts`,
`convex/daytona.ts`, `convex/lib/sharing.ts`, `convex/http.ts`, `src/Promises.tsx`).

### 2027-01-01 - 48f1739
Five more jobs, eighteen in all: two PDFs joined, photos put into one PDF, a video made
smaller, a video turned into a GIF, and an iPhone photo to JPG. The robot can carry several
files. New checks look at page order, at film length and sound, and for a faint logo that
stays in one place while the film moves. On Telegram, people can follow a tool, and Photon
writes to them when its public stamp changes. A browser helper shows the stamp on the pages
we tested and sees no others, and makers can put a live badge on their own site. Lists now
send short receipts and fetch the steps when someone unfolds one (`convex/lib/reader.ts`,
`convex/lib/check.ts`, `convex/anchor.ts`, `convex/follows.ts`, `convex/photon.ts`,
`helper/`, `convex/lib/badge.ts`, `convex/lib/receipt.ts`).

### 2027-01-01 - 9c1aadc
Two tools for one job can be put side by side, and people can ask us to try a tool: we keep
only the website's name, and no robot goes there before its terms are read. A race can be put
inside an article. Every tool has its own picture when its link is posted. The Telegram bot
lists every job with its score, and a tool can be followed with one tap. When the first AI's
free allowance is used up, Mastra switches to free models on OpenRouter that may not train on
what we send. The front page fetches only the race someone looks at (`convex/lib/versus.ts`,
`convex/wishes.ts`, `src/Embed.tsx`, `convex/lib/reply.ts`, `convex/photon.ts`,
`convex/mastra.ts`, `convex/races.ts`).

### 2027-01-01 - 21d16e8
One page follows a real run from the timer to the stamp and names the partner that did each
part. Another adds up all receipts. There is a race of the day with a card to send, and a game
with ten of the robot's photos. The page opens without a connection, and says so. All ways the
seven-day clock can end are tested before it does (`src/How.tsx`, `convex/lib/numbers.ts`,
`src/days.ts`, `src/Guess.tsx`, `public/sw.js`, `src/kept.ts`).

### 2027-01-01 - 57c6ac4
We asked the question box a hundred questions the way people type them. It missed twenty, now
it misses none (`tests/lib/questions.test.ts`). Every page we test stays readable with text
twice as big. Makers can read how to keep our robot out, and `/api/health` says when a robot
last went out.

### 2027-01-02 - 86bd7c4
The last tools of the five new jobs have their first public stamps. Two caught something small:
one GIF came back with the maker's name printed in a corner, and one photo only came back full
size after signing in. The Telegram bot's answers were one long paragraph, so Photon now sends
them as short lists with links, sorted by topic. A tool's name without its ending, such as
"goqr", is understood too (`convex/lib/reply.ts`, `convex/photon.ts`, `convex/lib/ask.ts`).

### 2027-01-02 - 608c996
The second look found a wrong stamp of ours. One tool shrinks a film to 25 MB, our film is far
smaller, and it came back as it was: that is not "free", so the tool is off the site and the
mistake is on the accuracy page. A file now has to lose at least one percent. When a race starts,
the page moves to the lanes instead of the list of jobs (`convex/lib/check.ts`,
`src/Accuracy.tsx`, `src/Race.tsx`).
