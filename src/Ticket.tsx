import type { FunctionReturnType } from "convex/server";
import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../convex/_generated/api";
import { Checks, Steps, Trackers } from "./Receipt";
import { Stamp } from "./Stamp";
import { asked, presses } from "./words";

/** A whole receipt, and the short form that lists are made of. */
export type Printed = NonNullable<FunctionReturnType<typeof api.receipts.tool>>["receipt"];
type Brief = Omit<
  FunctionReturnType<typeof api.receipts.board>[number]["receipts"][number],
  "stampedAfter" | "moment"
>;

/** The short receipt: what it promised, what it asked for, and the stamp. The rest folds out. */
export function Ticket({ receipt, job }: { receipt: Brief; job?: string }) {
  const { slug, name, ranAt, says, verdict, picture } = receipt;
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
        <span>{presses(receipt.presses)}</span>
      </p>
      <Stamp verdict={verdict} />
      <p className="because">{verdict.because}</p>
      {picture && (
        <figure>
          <img src={picture} alt="" loading="lazy" />
          <figcaption>The file it gave us</figcaption>
        </figure>
      )}
      <More slug={slug} steps={receipt.steps} />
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

/** The steps are only fetched once someone wants to see them. */
function More({ slug, steps }: { slug: string; steps: number }) {
  const [open, setOpen] = useState(false);
  const found = useQuery(api.receipts.tool, open ? { slug } : "skip");
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>All {steps} steps, with photos</summary>
      {found ? (
        <>
          <Steps lines={found.receipt.lines} />
          <Checks checks={found.receipt.checks} />
        </>
      ) : (
        open && <p className="when">Fetching the steps&hellip;</p>
      )}
    </details>
  );
}
