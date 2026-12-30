import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../convex/_generated/api";
import type { Verdict } from "../convex/lib/stamps";
import { Clock } from "./Clock";
import { Hero } from "./Hero";
import { Race } from "./Race";
import { Results } from "./Results";
import { Robot } from "./Robot";
import { Shell } from "./Shell";
import { Stamp } from "./Stamp";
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
  const board = useQuery(api.receipts.board);
  const race = useQuery(api.races.latest, { voter });
  const clock = useQuery(api.clocks.latest);
  const ready = board !== undefined && race !== undefined;
  return (
    <Shell>
      <Hero />
      <main>
        {!ready && (
          <div className="band race loading" id="race">
            <Robot walking />
            <p className="note">Fetching the receipts&hellip;</p>
          </div>
        )}
        {ready && race && <Race key={race.id} race={race} voter={voter} />}
        {ready && <Results board={board} racing={race?.job} />}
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
