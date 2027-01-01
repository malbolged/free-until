import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useState } from "react";
import { api } from "../convex/_generated/api";
import { Ask } from "./Ask";
import { play } from "./sound";
import { type Order, ORDERS, sorted } from "./order";
import { Ticket } from "./Ticket";

export type Board = FunctionReturnType<typeof api.receipts.board>;

/** Pick a job, and see which tools do it for nothing. */
export function Results({ board }: { board: Board }) {
  const jobs = board.filter((job) => job.receipts.length > 0);
  const [picked, setPicked] = useState<string | null>(null);
  const [order, setOrder] = useState<Order>("best");
  const [question, setQuestion] = useState<string | null>(null);
  const answer = useQuery(api.ask.answer, question === null ? "skip" : { text: question });
  const wanted = answer?.kind === "job" ? answer.job : picked;
  const job = jobs.find(({ slug }) => slug === wanted) ?? jobs[0];
  if (!job) return null;
  const named = answer?.kind === "tools" ? answer.slugs : null;
  const shown = named
    ? jobs.flatMap(({ receipts }) => receipts.filter(({ slug }) => named.includes(slug)))
    : job.receipts;
  const jobOf = (slug: string) =>
    jobs.find(({ receipts }) => receipts.some((receipt) => receipt.slug === slug))?.title ?? "";
  const receipts = sorted(shown, order);
  const free = receipts.filter(({ verdict }) => verdict.stamp === "FREE");

  return (
    <section className="band results" id="results" aria-labelledby="results-title">
      <h2 id="results-title">What do you need to do?</h2>
      <Ask
        onAsk={(text) => {
          play("print");
          setQuestion(text);
        }}
      />
      <div className="keys" role="group" aria-label="Pick a job">
        {jobs.map(({ slug, title }) => (
          <button
            key={slug}
            type="button"
            className="key"
            aria-pressed={!named && slug === job.slug}
            onClick={() => {
              play("print");
              setQuestion(null);
              setPicked(slug);
            }}
          >
            {title}
          </button>
        ))}
      </div>
      <p className="answer" role="status">
        {named ? (
          named.length && receipts.length ? (
            "This is what happened when we tried it."
          ) : (
            "We don’t have a public result for that one right now."
          )
        ) : answer?.kind === "unseen" ? (
          <>
            We haven’t tried {answer.host} yet.{" "}
            <a href={`/suggest?site=${answer.host}`}>Ask us to try it</a>, or look at a job we did
            try.
          </>
        ) : answer?.kind === "job" && answer.job !== job.slug ? (
          "We don’t have public results for that job right now. Here is another one."
        ) : answer?.kind === "lost" ? (
          "We don’t do that job yet. Pick one of these instead."
        ) : free.length > 0 ? (
          <>
            Really free:{" "}
            <strong>
              {new Intl.ListFormat("en-GB").format(free.map((receipt) => receipt.name))}
            </strong>
          </>
        ) : (
          "Nothing we tried is free all the way yet."
        )}
      </p>
      {!named && job.pending > 0 && (
        <p className="note">
          {job.pending === 1 ? "1 more result is" : `${job.pending} more results are`} still being
          checked.
        </p>
      )}
      {receipts.length > 1 && (
        <p className="order">
          <label htmlFor="order">Show</label>
          <select
            id="order"
            value={order}
            onChange={(event) => setOrder(event.target.value as Order)}
          >
            {Object.entries(ORDERS).map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </select>
        </p>
      )}
      <div className="tickets printing" key={`${named?.join() ?? job.slug} ${order}`}>
        {receipts.map((receipt) => (
          <Ticket
            key={receipt.slug}
            receipt={receipt}
            {...(named ? { job: jobOf(receipt.slug) } : {})}
          />
        ))}
      </div>
      {!named && (
        <p className="note tip">
          <a href={`/job/${job.slug}`}>A page just for this job</a>, to keep or to share.
        </p>
      )}
      <p className="note tip">
        On your phone? Ask <a href="https://t.me/FreeUntilBot">our Telegram bot</a> before you press
        Download. It understands voice messages too.
      </p>
    </section>
  );
}
