import { tricksIn } from "../convex/lib/tricks";
import type { Board } from "./Results";

/** Every trick we met, and who used it. */
export function Tricks({ board }: { board: Board }) {
  const tricks = tricksIn(
    board.flatMap(({ title, receipts }) => receipts.map((receipt) => ({ ...receipt, job: title }))),
  );
  if (tricks.length === 0) return null;
  return (
    <section className="band tricks" id="tricks" aria-labelledby="tricks-title">
      <h2 id="tricks-title">Tricks we met</h2>
      <ul>
        {tricks.map(({ name, means, met }) => (
          <li key={name}>
            <h3>{name}</h3>
            <p>{means}</p>
            <ul className="met">
              {met.map(({ slug, name, job }) => (
                <li key={slug}>
                  <a href={`/tool/${slug}`}>{name}</a> <span>{job}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}
