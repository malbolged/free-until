import type { FunctionReturnType } from "convex/server";
import { useState } from "react";
import type { api } from "../convex/_generated/api";
import { play } from "./sound";
import { Ticket } from "./Ticket";

type Board = FunctionReturnType<typeof api.receipts.board>;

/** Best news first, so the tools worth using are at the front. */
const ORDER = ["FREE", "FREE_BUT", "WALL", "COULDNT_TELL", "NO_ROBOTS"];

/** Pick a job, and see which tools do it for nothing. */
export function Results({ board, racing }: { board: Board; racing: string | undefined }) {
  const jobs = board.filter((job) => job.receipts.length > 0);
  // The race job would give the race away, so another one is open first.
  const [picked, setPicked] = useState<string | null>(null);
  const job =
    jobs.find(({ slug }) => slug === picked) ?? jobs.find(({ slug }) => slug !== racing) ?? jobs[0];
  if (!job) return null;
  const receipts = job.receipts.toSorted(
    (a, b) => ORDER.indexOf(a.verdict.stamp) - ORDER.indexOf(b.verdict.stamp),
  );
  const free = receipts.filter(({ verdict }) => verdict.stamp === "FREE");

  return (
    <section className="band results" id="results" aria-labelledby="results-title">
      <h2 id="results-title">What do you need to do?</h2>
      <div className="keys" role="group" aria-label="Pick a job">
        {jobs.map(({ slug, title }) => (
          <button
            key={slug}
            type="button"
            className="key"
            aria-pressed={slug === job.slug}
            onClick={() => {
              play("print");
              setPicked(slug);
            }}
          >
            {title}
          </button>
        ))}
      </div>
      <p className="answer" role="status">
        {free.length > 0 ? (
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
      {job.pending > 0 && (
        <p className="note">
          {job.pending === 1 ? "1 more result is" : `${job.pending} more results are`} still being
          checked.
        </p>
      )}
      <div className="tickets printing" key={job.slug}>
        {receipts.map((receipt) => (
          <Ticket key={receipt.slug} receipt={receipt} />
        ))}
      </div>
    </section>
  );
}
