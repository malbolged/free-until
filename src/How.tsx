import { useQuery } from "convex/react";
import { type ReactNode, useEffect } from "react";
import { api } from "../convex/_generated/api";
import { pressed } from "../convex/lib/receipt";
import { Shell } from "./Shell";
import { Stamp } from "./Stamp";
import { day } from "./words";

const CODE = "https://github.com/malbolged/free-until/blob/main/convex/";
/** A short run with a file at the end, so every part of the machine has something to do. */
const EXAMPLE = "goqr";

type Part = { who: string; file: string; title: string; what: ReactNode; photo?: string | null };

/** One real run, from the morning bell to the stamp, and which partner did each part. */
export function How() {
  const found = useQuery(api.receipts.tool, { slug: EXAMPLE });
  useEffect(() => {
    document.title = "How a stamp is made";
  }, []);
  const receipt = found?.receipt;
  const lines = receipt?.lines ?? [];
  const photos = lines.filter((line) => line.screenshot);
  const last = lines.findLast(({ text }) => text.startsWith("A file came back"));

  const parts: Part[] = receipt
    ? [
        {
          who: "Convex",
          file: "crons.ts",
          title: "The morning bell",
          what: "Every morning a timer sends a robot to every tool. Convex keeps each step, photo and stamp, and this page changes by itself when one does.",
        },
        {
          who: "Our own code",
          file: "lib/robots.ts",
          title: "May we come in?",
          what: `Before each run we read the site’s rules for robots. We read ${receipt.name}’s terms once, before the first run. If the answer is no, we stay out.`,
        },
        {
          who: "Anchor Browser",
          file: "anchor.ts",
          title: "A real browser opens the page",
          what: `The robot says who it is, and takes a photo at every step. Here: “${lines[0]?.text}”.`,
          photo: photos[0]?.screenshot ?? null,
        },
        {
          who: "Mastra",
          file: "mastra.ts",
          title: "AI suggests one move",
          what: "An agent reads what is on the page and suggests what to press next. That is all it may do. It never picks a stamp.",
        },
        {
          who: "Our own code",
          file: "lib/gate.ts",
          title: "A gate says yes or no",
          what: "Plain code checks every suggestion. Typing an email, a password or a card number is refused, and so is leaving the site.",
        },
        {
          who: "Anchor Browser",
          file: "anchor.ts",
          title: "The robot presses",
          what: `It took ${pressed(lines)} presses. ${last ? `Then: “${last.text}”.` : ""}`,
          photo: photos.at(-1)?.screenshot ?? null,
        },
        {
          who: "Daytona",
          file: "daytona.ts",
          title: "The file is opened far away",
          what: (
            <>
              A stranger&rsquo;s file is opened in a throwaway sandbox, never on our own server.
              What it found:
              <ul>
                {receipt.checks.map(({ id, detail }) => (
                  <li key={id}>{detail}</li>
                ))}
              </ul>
            </>
          ),
        },
        {
          who: "Our own code",
          file: "lib/judge.ts",
          title: "Rules pick the stamp",
          what: "The same facts always give the same stamp. Two runs have to agree, and a first bad stamp waits until its photos have been looked at.",
        },
      ]
    : [];

  return (
    <Shell>
      <main>
        <section className="page">
          <h1>How a stamp is made</h1>
          <p className="lead">
            {receipt
              ? `One real run on ${receipt.name}, from ${day(receipt.ranAt)}. It took ${receipt.seconds} seconds.`
              : found === null
                ? "Our example is being checked again. Please come back in a few minutes."
                : "Fetching a real run…"}
          </p>
        </section>
        {receipt && (
          <section className="band mint" aria-label="Step by step">
            <ol className="parts">
              {parts.map(({ who, file, title, what, photo }) => (
                <li key={title}>
                  <p className="by">{who}</p>
                  <h2>{title}</h2>
                  <div>{what}</div>
                  {photo && <img src={photo} alt="" loading="lazy" />}
                  <p className="tip">
                    <a href={CODE + file}>convex/{file}</a>
                  </p>
                </li>
              ))}
              <li>
                <p className="by">The result</p>
                <h2>{receipt.name}</h2>
                <Stamp verdict={receipt.verdict} />
                <p className="tip">
                  <a href={`/tool/${EXAMPLE}`}>The whole receipt</a>
                </p>
              </li>
            </ol>
          </section>
        )}
        <section className="band results" aria-labelledby="around">
          <h2 id="around">Around the robot</h2>
          <ul className="prose">
            <li>
              <b>Firecrawl</b> reads what each tool promises, so we can put its words next to what
              happened. <a href={`${CODE}firecrawl.ts`}>Code</a>
            </li>
            <li>
              <b>AssemblyAI</b> writes down spoken questions, and listens to the speech files that
              tools give back. <a href={`${CODE}assemblyai.ts`}>Code</a>
            </li>
            <li>
              <b>Photon</b> runs the Telegram bot, and tells people when a stamp changes.{" "}
              <a href={`${CODE}photon.ts`}>Code</a>
            </li>
            <li>
              <b>WorkOS</b> lets the people behind a tool prove it is theirs, and reply.{" "}
              <a href={`${CODE}workos.ts`}>Code</a>
            </li>
            <li>
              <b>Sentry</b> tells us when our robot crashes or gets stuck.{" "}
              <a href={`${CODE}sentry.ts`}>Code</a>
            </li>
          </ul>
          <p className="prose">
            And when it goes wrong? <a href="/accuracy">We keep a list of our own mistakes</a>.
          </p>
        </section>
      </main>
    </Shell>
  );
}
