import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../convex/_generated/api";
import { Clock } from "./Clock";
import { Race } from "./Race";
import { Receipt } from "./Receipt";
import { TryIt } from "./TryIt";
import { voterId } from "./voter";

export function App() {
  const [voter] = useState(voterId);
  const jobs = useQuery(api.receipts.board);
  const race = useQuery(api.races.latest, { voter });
  const clock = useQuery(api.clocks.latest);
  // Its receipts are in the race, and showing them twice would give the answer away.
  const others = race === undefined ? [] : jobs?.filter((job) => job.slug !== race?.job);
  return (
    <>
      <header>
        <p className="name">Free Until</p>
        <h1>It&rsquo;s free. Until you press Download.</h1>
        <p className="lead">
          We do the whole job on free online tools, right up to the download. Each receipt shows
          every step, and what the tool asked for before it handed over the file.
        </p>
      </header>
      <main>
        {race && <Race key={race.id} race={race} voter={voter} />}
        {race !== undefined && <TryIt visitor={voter} />}
        {race !== undefined && clock && <Clock clock={clock} />}
        {(jobs === undefined || race === undefined) && (
          <p className="note">Fetching the receipts&hellip;</p>
        )}
        {others?.map((job) => (
          <section key={job.slug} aria-labelledby={job.slug}>
            <h2 id={job.slug}>{job.title}</h2>
            {job.pending > 0 && (
              <p className="note">
                {job.pending === 1 ? "1 more result is" : `${job.pending} more results are`} still
                being checked.
              </p>
            )}
            <div className="counter">
              {job.receipts.map((receipt) => (
                <Receipt key={receipt.slug} receipt={receipt} />
              ))}
            </div>
          </section>
        ))}
      </main>
      <footer>
        <h2>How a stamp is decided</h2>
        <dl>
          <dt>Free</dt>
          <dd>The file came back, it passed our checks, and nothing was asked for.</dd>
          <dt>Free, but</dt>
          <dd>The file came back with a catch, such as added text.</dd>
          <dt>Wall</dt>
          <dd>The tool asked for something before it would hand over the file. We quote it.</dd>
          <dt>Couldn&rsquo;t tell</dt>
          <dd>Our robot got stuck, or two runs disagreed. That is on us, not the tool.</dd>
          <dt>No robots</dt>
          <dd>The site asks robots to stay out, so we did.</dd>
        </dl>
        <p>
          AI only suggests which button to press. Plain code picks the stamp, and two runs must
          agree. A person approves each &ldquo;wall&rdquo; and &ldquo;free, but&rdquo; the first
          time we find it. We never make an account, give an email or get past a robot check.
          Results describe the day of the run, using a made-up link or file.
        </p>
        <p>
          <a href="/accuracy">How often are we wrong?</a>
        </p>
        <p>
          Is something wrong?{" "}
          <a href="https://github.com/malbolged/free-until/issues">Tell us on GitHub</a>, where the
          code is too.
        </p>
      </footer>
    </>
  );
}
