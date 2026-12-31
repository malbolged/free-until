import type { Verdict } from "../convex/lib/stamps";
import { Stamp } from "./Stamp";
import type { Printed } from "./Ticket";
import { asked } from "./words";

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

/** The long receipt, with every step. Without a verdict it is still printing. */
export function Receipt({
  receipt,
  heading: Heading = "h3",
}: {
  receipt: Omit<Printed, "verdict"> & { verdict: Verdict | null };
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
          <Stamp verdict={verdict} />
          <p className="because">{verdict.because}</p>
        </>
      )}
    </article>
  );
}
