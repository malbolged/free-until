import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { type FormEvent, useEffect, useState } from "react";
import { api } from "../convex/_generated/api";
import { wayThrough } from "../convex/lib/receipt";
import { Receipt } from "./Receipt";
import { Robot } from "./Robot";
import { Shell } from "./Shell";
import { play } from "./sound";
import { between, day, stampText } from "./words";

/** One tool: its long receipt, the robot's photos, earlier stamps, and a way to object. */
export function Tool({ slug }: { slug: string }) {
  const found = useQuery(api.receipts.tool, { slug });
  const [step, setStep] = useState(0);
  const [copied, setCopied] = useState(false);
  const name = found?.receipt.name;
  useEffect(() => {
    if (name) document.title = `Is ${name} really free?`;
  }, [name]);

  if (!found) {
    return (
      <Shell>
        <main className="page">
          <Robot
            {...(found === null ? { mood: "puzzled" as const } : { walking: true })}
            className="lost"
          />
          <h1>{found === null ? "No receipt here" : "Finding the receipt"}</h1>
          {found === null && (
            <p className="lead">
              We don&rsquo;t have a public result for this tool. It may be getting checked again.{" "}
              <a href="/#results">See all results</a>
            </p>
          )}
        </main>
      </Shell>
    );
  }

  const { receipt, job, terms, history, reply } = found;
  const photos = receipt.lines.filter((line) => line.screenshot);
  const photo = photos[Math.min(step, photos.length - 1)];
  const way = wayThrough(receipt.verdict.stamp, receipt.lines);
  const copy = async () => {
    await navigator.clipboard.writeText(location.href);
    play("press");
    setCopied(true);
  };

  return (
    <Shell>
      <main>
        <section className="page tool">
          <div>
            <p className="note">
              <a href={`/job/${job.slug}`}>{job.title}</a>
            </p>
            <h1>Is {receipt.name} really free?</h1>
            <p className="lead">
              {stampText(receipt.verdict)}, on {day(receipt.ranAt)}.
            </p>
            {way.length > 0 && (
              <p className="way">
                To get your file, press{" "}
                {way.map((label) => (
                  <b key={label}>{label}</b>
                ))}
              </p>
            )}
            {photo?.screenshot && (
              <figure className="film">
                <div className="monitor" data-on>
                  <Robot
                    key={photo.number}
                    mood={
                      photo.number < receipt.lines.length
                        ? "idle"
                        : receipt.verdict.stamp === "WALL"
                          ? "bonk"
                          : "idle"
                    }
                  />
                  <div className="glass">
                    <img key={photo.number} src={photo.screenshot} alt="" />
                  </div>
                  <figcaption className="caption">
                    {photo.number}. {photo.text}
                  </figcaption>
                </div>
                <div className="keys" role="group" aria-label="Photos the robot took">
                  {photos.map((line, n) => (
                    <button
                      key={line.number}
                      type="button"
                      className="key"
                      aria-pressed={line === photo}
                      aria-label={`Step ${line.number}: ${line.text}`}
                      onClick={() => {
                        play("step");
                        setStep(n);
                      }}
                    >
                      {line.number}
                    </button>
                  ))}
                </div>
              </figure>
            )}
          </div>
          <div className="printing">
            <Receipt receipt={receipt} heading="h2" />
            {reply && (
              <figure className="reply">
                <blockquote>{reply.text}</blockquote>
                <figcaption>
                  From the people who make {receipt.name}, {day(reply.at)}
                </figcaption>
              </figure>
            )}
            <p className="controls no-print">
              <button type="button" className="plain" onClick={() => window.print()}>
                Print it
              </button>
              <button type="button" className="plain" onClick={() => void copy()}>
                {copied ? "Link copied" : "Copy the link"}
              </button>
            </p>
          </div>
        </section>

        <section className="band mint" aria-labelledby="earlier">
          <h2 id="earlier">Every stamp it has had</h2>
          <ul className="past">
            {history.map(({ stamp, step, at, from, times }) => (
              <li key={at}>
                <time dateTime={new Date(at).toISOString()}>{between(from, at)}</time>
                <strong data-stamp={stamp}>{stampText({ stamp, step })}</strong>
                <span>{times === 1 ? "Checked once" : `Checked ${times} times`}</span>
              </li>
            ))}
          </ul>
          <p className="prose">
            Two runs have to agree. When they don&rsquo;t, or our robot gets stuck, we say we
            couldn&rsquo;t tell.{" "}
            {terms?.url ? (
              <>
                We read <a href={terms.url}>its terms</a> on {day(terms.readAt)}, and its rules for
                robots before every run.
              </>
            ) : (
              "We found no terms page, and we read its rules for robots before every run."
            )}
          </p>
        </section>

        <Objection slug={slug} name={receipt.name} />
      </main>
    </Shell>
  );
}

function Objection({ slug, name }: { slug: string; name: string }) {
  const send = useMutation(api.reports.send);
  const [state, setState] = useState<"empty" | "sending" | "sent">("empty");
  const [problem, setProblem] = useState<string | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = String(new FormData(event.currentTarget).get("text"));
    setProblem(null);
    setState("sending");
    try {
      await send({ slug, text });
      setState("sent");
    } catch (error) {
      const known = error instanceof ConvexError && typeof error.data === "string";
      setProblem(known ? String(error.data) : "That did not reach us. Please try again.");
      setState("empty");
    }
  };

  return (
    <section className="band pink" aria-labelledby="object">
      <h2 id="object">Is this wrong?</h2>
      {state === "sent" ? (
        <p className="note" role="status">
          Thank you. We will run {name} again and look at it ourselves.
        </p>
      ) : (
        <form className="object" onSubmit={(event) => void submit(event)}>
          <label htmlFor="object-text">
            Tell us what we got wrong. Only we can read this. If {name} is yours, you can also{" "}
            <a href="/maker">reply under the receipt</a>.
          </label>
          <textarea
            id="object-text"
            name="text"
            rows={4}
            required
            minLength={10}
            maxLength={1000}
          />
          {problem && (
            <p className="problem" role="alert">
              {problem}
            </p>
          )}
          <button type="submit" disabled={state === "sending"}>
            Send it
          </button>
        </form>
      )}
    </section>
  );
}
