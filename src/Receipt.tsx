import { pressed } from "../convex/lib/receipt";
import type { Verdict } from "../convex/lib/stamps";
import { Stamp } from "./Stamp";
import type { Printed } from "./Ticket";
import { asked, day, presses } from "./words";

export function Steps({ lines }: { lines: Printed["lines"] }) {
  return (
    <ol>
      {lines.map((line) => (
        <li key={line.number} data-number={line.number}>
          <span>{line.text}</span>
          {line.screenshot && (
            <a
              href={line.screenshot}
              target="_blank"
              rel="noreferrer"
              aria-label={`Photo of step ${line.number}`}
            >
              photo
            </a>
          )}
        </li>
      ))}
    </ol>
  );
}

export function Checks({ checks }: { checks: Printed["checks"] }) {
  if (checks.length === 0) return null;
  return (
    <ul className="checks">
      {checks.map((check) => (
        <li key={check.id} data-result={check.result}>
          {check.detail}
        </li>
      ))}
    </ul>
  );
}

/** Who else the page called before anyone pressed anything. Counted on a separate visit. */
export function Trackers({ trackers }: Pick<Printed, "trackers">) {
  if (!trackers) return null;
  const { names, at } = trackers;
  if (names.length === 0) {
    return <p className="trackers">No tracking company we know was called.</p>;
  }
  return (
    <details className="trackers">
      <summary>
        {names.length === 1 ? "1 tracking company" : `${names.length} tracking companies`} called
      </summary>
      <p>
        Just opening the page on {day(at)} contacted {new Intl.ListFormat("en-GB").format(names)}.
        We pressed nothing and agreed to nothing.
      </p>
    </details>
  );
}

export function Reply({ name, reply }: { name: string; reply: { text: string; at: number } }) {
  return (
    <figure className="reply">
      <blockquote>{reply.text}</blockquote>
      <figcaption>
        From the people who make {name}, {day(reply.at)}
      </figcaption>
    </figure>
  );
}

/** The long receipt, with every step. Without a verdict it is still printing. */
export function Receipt({
  receipt,
  heading: Heading = "h3",
}: {
  receipt: Omit<Printed, "verdict" | "reply"> & { verdict: Verdict | null };
  heading?: "h2" | "h3";
}) {
  const { name, url, ranAt, seconds, verdict, checks, picture, says, lines } = receipt;
  const ran = new Date(ranAt);
  return (
    <article className="receipt">
      <Heading>
        <a href={url} rel="noreferrer nofollow">
          {name}
        </a>
      </Heading>
      <p className="when">
        <time dateTime={ran.toISOString()}>
          {ran.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
        </time>
        {verdict && <span>{seconds} seconds</span>}
      </p>
      {says && (
        <p className="says">
          It says: <q>{says.quote}</q>
        </p>
      )}
      <Steps lines={lines} />
      {!verdict && (
        <p className="working" aria-hidden="true">
          ▮
        </p>
      )}
      {verdict && picture && (
        <figure>
          <img src={picture} alt="" loading="lazy" />
          <figcaption>The file it gave us</figcaption>
        </figure>
      )}
      {verdict && (
        <>
          <Checks checks={checks} />
          <p className="total">
            <span>It asked for</span>
            <strong>{asked(verdict)}</strong>
          </p>
          <p className="total small">
            <span>It took</span>
            <span>{presses(pressed(lines))}</span>
          </p>
          <Stamp verdict={verdict} />
          <p className="because">{verdict.because}</p>
          {receipt.repeat && (
            <p className="because">Same steps as our last check, and the same ending.</p>
          )}
          <Trackers trackers={receipt.trackers} />
        </>
      )}
    </article>
  );
}
