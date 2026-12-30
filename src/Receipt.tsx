import type { FunctionReturnType } from "convex/server";
import type { api } from "../convex/_generated/api";
import { asked, stampText } from "./words";

type Job = FunctionReturnType<typeof api.receipts.board>[number];

export function Receipt({ receipt }: { receipt: Job["receipts"][number] }) {
  const { name, url, ranAt, seconds, verdict, checks, lines, picture } = receipt;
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
        <span>{seconds} seconds</span>
      </p>

      <ol>
        {lines.map((line) => (
          <li key={line.number}>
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

      {picture && (
        <figure>
          <img src={picture} alt="" loading="lazy" />
          <figcaption>The file it gave us</figcaption>
        </figure>
      )}

      {checks.length > 0 && (
        <ul>
          {checks.map((check) => (
            <li key={check.id} data-result={check.result}>
              {check.detail}
            </li>
          ))}
        </ul>
      )}

      <p className="total">
        <span>It asked for</span>
        <strong>{asked(verdict)}</strong>
      </p>
      <p className="stamp">{stampText(verdict)}</p>
      <p className="because">{verdict.because}</p>
    </article>
  );
}
