import { useQuery } from "convex/react";
import { useEffect, useState } from "react";
import { api } from "../convex/_generated/api";
import { OneRace } from "./Race";
import { Ink } from "./Stamp";
import { voterId } from "./voter";

/** One race and nothing else, for a frame inside somebody's article. It shows only public data. */
export function Embed({ job }: { job: string }) {
  const [voter] = useState(voterId);
  const races = useQuery(api.races.list);
  useEffect(() => {
    document.title = "Free Until: the race";
    // A receipt needs more room than the frame has, so every link opens a page of its own.
    const base = document.createElement("base");
    base.target = "_blank";
    document.head.append(base);
    return () => base.remove();
  }, []);
  const known = races?.some((race) => race.job === job);
  // A job can lose its race for a while. An old article should then show another one, not a hole.
  const shown = known ? job : races?.[0]?.job;
  return (
    <main className="embed">
      <Ink />
      <h1 className="unseen">A race between “free” tools</h1>
      {shown && <OneRace job={shown} voter={voter} picker={null} />}
      {races && !shown && <p className="page lead">No race right now. Please come back later.</p>}
      <p className="credit">
        <a href="/">Free Until</a> ran every one of these tools for real.
      </p>
    </main>
  );
}

/** The code to copy, at the foot of a job. */
export function EmbedCode({ job, title }: { job: string; title: string }) {
  const code = `<iframe src="${location.origin}/embed/${job}" title="${title}: the race" width="100%" height="900" style="border:0" loading="lazy"></iframe>`;
  return (
    <section className="band" aria-labelledby="embed">
      <h2 id="embed">Put this race in your article</h2>
      <p className="prose">
        Copy this code. Your readers can bet and watch, and it always shows our newest race.
      </p>
      <code className="snippet">{code}</code>
    </section>
  );
}
