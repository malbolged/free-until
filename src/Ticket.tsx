import type { FunctionReturnType } from "convex/server";
import type { api } from "../convex/_generated/api";
import { Checks, Steps, Trackers } from "./Receipt";
import { Stamp } from "./Stamp";
import { asked, presses } from "./words";

export type Printed = FunctionReturnType<typeof api.receipts.board>[number]["receipts"][number];

/** The short receipt: what it promised, what it asked for, and the stamp. The rest folds out. */
export function Ticket({ receipt, job }: { receipt: Printed; job?: string }) {
  const { slug, name, ranAt, says, verdict, picture, lines, checks } = receipt;
  const ran = new Date(ranAt);
  return (
    <article className="receipt ticket">
      <h3>
        <a href={`/tool/${slug}`}>{name}</a>
      </h3>
      {job && <p className="when">{job}</p>}
      {says && (
        <p className="says">
          It says: <q>{says.quote}</q>
        </p>
      )}
      <p className="total">
        <span>It asked for</span>
        <strong>{asked(verdict)}</strong>
      </p>
      <p className="total small">
        <span>It took</span>
        <span>{presses(lines)}</span>
      </p>
      <Stamp verdict={verdict} />
      <p className="because">{verdict.because}</p>
      {picture && (
        <figure>
          <img src={picture} alt="" loading="lazy" />
          <figcaption>The file it gave us</figcaption>
        </figure>
      )}
      <details>
        <summary>All {lines.length} steps, with photos</summary>
        <Steps lines={lines} />
        <Checks checks={checks} />
      </details>
      <Trackers trackers={receipt.trackers} />
      <p className="when">
        <time dateTime={ran.toISOString()}>
          {ran.toLocaleDateString("en-GB", { dateStyle: "medium" })}
        </time>
        <a href={`/tool/${slug}`}>Full receipt</a>
      </p>
    </article>
  );
}
