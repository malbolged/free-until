import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../convex/_generated/api";
import type { Verdict } from "../convex/lib/stamps";
import { Changes } from "./Changes";
import { Clock } from "./Clock";
import { Hero } from "./Hero";
import { useKept } from "./kept";
import { Promises } from "./Promises";
import { Races } from "./Race";
import { Results } from "./Results";
import { Robot } from "./Robot";
import { Shell } from "./Shell";
import { Stamp } from "./Stamp";
import { Tricks } from "./Tricks";
import { TryIt } from "./TryIt";
import { voterId } from "./voter";

const MEANINGS: { stamp: Verdict["stamp"]; step: number | null; means: string }[] = [
  {
    stamp: "FREE",
    step: null,
    means: "The file came back, it passed our checks, and nothing was asked for.",
  },
  {
    stamp: "FREE_BUT",
    step: null,
    means: "The file came back with a catch, such as a logo on it or a smaller picture.",
  },
  {
    stamp: "WALL",
    step: 4,
    means: "It asked for something before it would hand over the file. We quote it.",
  },
  {
    stamp: "COULDNT_TELL",
    step: null,
    means: "Our robot got stuck, or two runs disagreed. That is on us, not the tool.",
  },
  { stamp: "NO_ROBOTS", step: null, means: "The site asks robots to stay out, so we did." },
];

export function App() {
  const [voter] = useState(voterId);
  const board = useKept(useQuery(api.receipts.board));
  const races = useQuery(api.races.list);
  const clock = useQuery(api.clocks.latest);
  const changes = useQuery(api.changes.recent);
  const ready = board !== undefined && (races !== undefined || !navigator.onLine);
  return (
    <Shell>
      <Hero />
      <main>
        {!ready && (
          <div className="band results loading" id="results">
            <Robot walking />
            <p className="note">Fetching the receipts&hellip;</p>
          </div>
        )}
        {ready && <Results board={board} />}
        {ready && changes && <Changes changes={changes} />}
        {ready && <Promises board={board} />}
        {ready && <Tricks board={board} />}
        {ready && races && <Races races={races} board={board} voter={voter} />}
        {ready && <TryIt visitor={voter} />}
        {ready && clock && <Clock clock={clock} />}
        <section className="band meanings" aria-labelledby="stamps">
          <h2 id="stamps">Five stamps, and how they are decided</h2>
          <ul>
            {MEANINGS.map(({ means, ...verdict }) => (
              <li key={verdict.stamp}>
                <Stamp verdict={verdict} />
                <p>{means}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </Shell>
  );
}
