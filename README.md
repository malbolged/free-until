# Free Until

**It's free. Until you press Download.**

Free Until does a job on "free" online tools, all the way to the end, and prints a receipt of what it really took. It stops at the first demand for an account, an email, a card or a CAPTCHA. If a file comes back, it opens the file and checks that it works.

AI suggests which button to press next. Plain, tested code decides the result.

**Live:** https://giant-snake-344.convex.site

## How a result gets published

1. We read the tool's terms once, and its robots.txt before every run.
2. A cloud browser does the job. Code checks every move before it happens.
3. The returned file is opened in a throwaway sandbox.
4. Two runs must agree. A person approves anything bad the first time it is found. The same result, for the same reason, can then repeat by itself.

## The race

Every tool does the same job. You bet on the one that is really free, then watch the recorded runs side by side. `npx convex run races:start '{"job":"qr"}'` sends all five off together. The race opens on the site once every result is published.

## Live runs

Visitors can send the robot to a QR code tool with their own link. Only they can watch it, it never counts towards a public stamp, and the link, photos and code are deleted after an hour. There are 40 live runs a day, and three an hour for each visitor.

## Run it yourself

```sh
npm install
npx convex dev                      # set ANCHORBROWSER_API_KEY, DAYTONA_API_KEY, GOOGLE_API_KEY
npx convex run runs:syncCatalog
npx convex run anchor:run '{"slug":"goqr","more":1}'
npm run dev
```

Status: early build, started 29 December 2026.
