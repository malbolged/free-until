import { useQuery } from "convex/react";
import { useEffect, useState } from "react";
import { api } from "../convex/_generated/api";
import { compare } from "../convex/lib/promise";
import { questionsAbout } from "../convex/lib/questions";
import { CopyLink } from "./CopyLink";
import { EmbedCode } from "./Embed";
import { sorted } from "./order";
import { Races } from "./Race";
import { Robot } from "./Robot";
import { Shell } from "./Shell";
import { Ticket } from "./Ticket";
import { TryIt } from "./TryIt";
import { Pick } from "./Versus";
import { voterId } from "./voter";
import { day, oneIn } from "./words";

/** One job on its own page: the short answer first, then every receipt, the race and a live run. */
export function Job({ slug }: { slug: string }) {
  const [voter] = useState(voterId);
  const board = useQuery(api.receipts.board);
  const races = useQuery(api.races.list);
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

  const receipts = sorted(job.receipts, "best");
  const free = receipts.filter(({ verdict }) => verdict.stamp === "FREE");
  const unsure = receipts.filter(({ verdict }) =>
    ["COULDNT_TELL", "NO_ROBOTS"].includes(verdict.stamp),
  );
  const { held, total } = compare(receipts);
  const checked = Math.max(...receipts.map(({ ranAt }) => ranAt));
  return (
    <Shell>
      <main>
        <section className="page">
          <h1>{job.title}, for free?</h1>
          <p className="lead">
            {oneIn(free.length, receipts.length, unsure.length)} Last checked on {day(checked)}.
          </p>
          {total > 0 && (
            <p className="note">
              {held} of {total} tools that promise something about being free kept their word.
            </p>
          )}
          <p className="controls no-print">
            <CopyLink path={`/job/${slug}`} />
          </p>
        </section>
        <section className="band results" aria-labelledby="receipts">
          <h2 id="receipts">The receipts</h2>
          <div className="tickets printing">
            {receipts.map((receipt) => (
              <Ticket key={receipt.slug} receipt={receipt} />
            ))}
          </div>
          <Pick tools={receipts} />
        </section>
        <section className="band questions" aria-labelledby="questions">
          <h2 id="questions">Good questions</h2>
          {questionsAbout(receipts).map(({ ask, answer }) => (
            <details key={ask}>
              <summary>{ask}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </section>
        <Races races={races.filter((race) => race.job === slug)} board={[job]} voter={voter} />
        <TryIt visitor={voter} first={slug} />
        {races.some((race) => race.job === slug) && <EmbedCode job={slug} title={job.title} />}
      </main>
    </Shell>
  );
}
