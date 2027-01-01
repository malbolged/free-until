import { useQuery } from "convex/react";
import { type CSSProperties, useEffect } from "react";
import { api } from "../convex/_generated/api";
import { type Chart, FEW, numbersFrom } from "../convex/lib/numbers";
import { Shell } from "./Shell";

/** What we learned from all receipts together. Counted on the spot, so it is never out of date. */
export function Numbers() {
  const board = useQuery(api.receipts.board);
  useEffect(() => {
    document.title = "How free is “free”? The numbers so far";
  }, []);
  const charts = board && numbersFrom(board);
  return (
    <Shell>
      <main>
        <section className="page">
          <h1>How free is &ldquo;free&rdquo;?</h1>
          <p className="lead">
            Every receipt on this site, added up. Tools we couldn&rsquo;t judge are left out. We
            picked these tools because their rules let robots in, so this is not every tool there
            is.
          </p>
          {!charts && <p className="note">Counting&hellip;</p>}
        </section>
        {charts && (
          <section className="band mint numbers" aria-label="The numbers">
            {charts.map((chart) => (
              <Bars key={chart.title} chart={chart} />
            ))}
            <p className="prose">
              Want to count something else? <a href="/api/stamps.json">Take the data</a>.
            </p>
          </section>
        )}
      </main>
    </Shell>
  );
}

/** A table first, with a bar drawn behind nothing but the number it belongs to. */
function Bars({ chart: { title, short, bars, tools } }: { chart: Chart }) {
  const shares = new Set(bars.map(({ of }) => of)).size > 1;
  const longest = Math.max(...bars.map(({ count }) => count));
  return (
    <div className="chart">
      <h2>{title}</h2>
      <p>{short}</p>
      <table>
        <thead className="unseen">
          <tr>
            <th scope="col">{title}</th>
            <th scope="col">Tools</th>
          </tr>
        </thead>
        <tbody>
          {bars.map(({ label, count, of }) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td>
                <span
                  className="bar-of"
                  style={{ "--part": shares ? count / of : count / longest } as CSSProperties}
                />
                {shares ? `${count} of ${of}` : count}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="tip">
        {shares
          ? `Counted from ${tools} tools. A job with fewer than ${FEW} tools says little by itself.`
          : tools < FEW
            ? `Only ${tools} tools, so don’t read too much into it.`
            : `Counted from ${tools} tools.`}
      </p>
    </div>
  );
}
