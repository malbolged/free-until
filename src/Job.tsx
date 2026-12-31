import { useQuery } from "convex/react";
import { useEffect, useState } from "react";
import { api } from "../convex/_generated/api";
import { compare } from "../convex/lib/promise";
import { Races } from "./Race";
import { ORDER } from "./Results";
import { Robot } from "./Robot";
import { Shell } from "./Shell";
import { Ticket } from "./Ticket";
import { TryIt } from "./TryIt";
import { voterId } from "./voter";
import { day, oneIn } from "./words";

/** One job on its own page: the short answer first, then every receipt, the race and a live run. */
export function Job({ slug }: { slug: string }) {
  const [voter] = useState(voterId);
  const board = useQuery(api.receipts.board);
  const races = useQuery(api.races.current, { voter });
  const job = board?.find((one) => one.slug === slug && one.receipts.length > 0);
  const title = job?.title;
  useEffect(() => {
    if (title) document.title = `${title} for free: what really happens`;
  }, [title]);

  if (!board || !races || !job) {
    const lost = board !== undefined && !job;
    return (
      <Shell>
        <main className="page">
          <Robot {...(lost ? { mood: "puzzled" as const } : { walking: true })} className="lost" />
          <h1>{lost ? "We don’t do that job" : "Finding the receipts"}</h1>
          {lost && (
            <p className="lead">
              At least not yet. <a href="/#results">See the jobs we do</a>
            </p>
          )}
        </main>
      </Shell>
    );
  }

  const receipts = job.receipts.toSorted(
    (a, b) => ORDER.indexOf(a.verdict.stamp) - ORDER.indexOf(b.verdict.stamp),
  );
  const free = receipts.filter(({ verdict }) => verdict.stamp === "FREE");
  const { held, total } = compare(receipts);
  const checked = Math.max(...receipts.map(({ ranAt }) => ranAt));
  return (
    <Shell>
      <main>
        <section className="page">
          <h1>{job.title}, for free?</h1>
          <p className="lead">
            {oneIn(free.length, receipts.length)} Last checked on {day(checked)}.
          </p>
          {total > 0 && (
            <p className="note">
              {held} of {total} tools that promise something about being free kept their word.
            </p>
          )}
        </section>
        <section className="band results" aria-labelledby="receipts">
          <h2 id="receipts">The receipts</h2>
          <div className="tickets printing">
            {receipts.map((receipt) => (
              <Ticket key={receipt.slug} receipt={receipt} />
            ))}
          </div>
        </section>
        <Races races={races.filter((race) => race.job === slug)} board={[job]} voter={voter} />
        <TryIt visitor={voter} first={slug} />
      </main>
    </Shell>
  );
}
