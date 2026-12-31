import type { FunctionReturnType } from "convex/server";
import type { api } from "../convex/_generated/api";
import { day, stampText } from "./words";

/** "Free until" with a date on it. Nothing is shown until a tool really changes. */
export function Changes({ changes }: { changes: FunctionReturnType<typeof api.changes.recent> }) {
  if (changes.length === 0) return null;
  return (
    <section className="band mint" aria-labelledby="changes-title">
      <h2 id="changes-title">What changed</h2>
      <ul className="past">
        {changes.map(({ slug, name, at, before, now, because }) => (
          <li key={`${slug} ${at}`}>
            <time dateTime={new Date(at).toISOString()}>{day(at)}</time>
            <a href={`/tool/${slug}`}>{name}</a>
            <span>
              Was <strong data-stamp={before.stamp}>{stampText(before)}</strong>, now{" "}
              <strong data-stamp={now.stamp}>{stampText(now)}</strong>
            </span>
            <span>{because}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
