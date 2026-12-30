import type { FunctionReturnType } from "convex/server";
import type { api } from "../convex/_generated/api";
import { shownAt } from "./replay";
import { asked, stampText } from "./words";

type Job = FunctionReturnType<typeof api.receipts.board>[number];

/** Pass a clock to show the short version, as it was at that moment of the run. */
export function Receipt({
  receipt,
  clock,
}: {
  receipt: Job["receipts"][number];
  clock?: number | undefined;
}) {
  const { name, url, ranAt, seconds, verdict, checks, picture } = receipt;
  const { lines, stamped } = shownAt(receipt, clock ?? Infinity);
  const whole = clock === undefined;
  const ran = new Date(ranAt);
  return (
    <article className="receipt">
      <h3>
        <a href={url} rel="noreferrer nofollow">
          {name}
        </a>
      </h3>
      <p className="when">
        <time dateTime={ran.toISOString()}>
          {ran.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
        </time>
        {stamped && <span>{seconds} seconds</span>}
      </p>

      <ol>
        {lines.map((line) => (
          <li key={line.number} data-number={line.number}>
            <span>{line.text}</span>
            {line.screenshot && (
              <a
                href={line.screenshot}
                target="_blank"
                rel="noreferrer"
                aria-label={`Screenshot of step ${line.number}`}
              >
                photo
              </a>
            )}
          </li>
        ))}
      </ol>

      {!stamped && (
        <p className="working" aria-hidden="true">
          ▮
        </p>
      )}

      {whole && picture && (
        <figure>
          <img src={picture} alt="" loading="lazy" />
          <figcaption>The file it gave us</figcaption>
        </figure>
      )}

      {whole && checks.length > 0 && (
        <ul>
          {checks.map((check) => (
            <li key={check.id} data-result={check.result}>
              {check.detail}
            </li>
          ))}
        </ul>
      )}

      {whole && (
        <p className="total">
          <span>It asked for</span>
          <strong>{asked(verdict)}</strong>
        </p>
      )}
      {stamped && <p className="stamp">{stampText(verdict)}</p>}
      {whole && <p className="because">{verdict.because}</p>}
    </article>
  );
}
