import { useQuery } from "convex/react";
import { useEffect } from "react";
import { api } from "../convex/_generated/api";
import { pressed } from "../convex/lib/receipt";
import { versus } from "../convex/lib/versus";
import { Receipt } from "./Receipt";
import { Robot } from "./Robot";
import { Shell } from "./Shell";

/** Two tools for the same job, next to each other, such as /vs/goqr/qr-io. */
export function Versus({ pair }: { pair: string }) {
  const [one = "", two = ""] = pair.split("/");
  const a = useQuery(api.receipts.tool, { slug: one });
  const b = useQuery(api.receipts.tool, { slug: two });
  const names = a && b && `${a.receipt.name} or ${b.receipt.name}?`;
  useEffect(() => {
    if (names) document.title = names;
  }, [names]);

  if (!a || !b || one === two || a.job.slug !== b.job.slug) {
    const lost = a !== undefined && b !== undefined;
    return (
      <Shell>
        <main className="page">
          <Robot {...(lost ? { mood: "puzzled" as const } : { walking: true })} className="lost" />
          <h1>{lost ? "We can’t compare these" : "Finding the receipts"}</h1>
          {lost && (
            <p className="lead">
              It takes two different tools that do the same job, both with a public result.{" "}
              <a href="/#results">See all results</a>
            </p>
          )}
        </main>
      </Shell>
    );
  }

  const side = ({ receipt }: typeof a) => ({ ...receipt, presses: pressed(receipt.lines) });
  return (
    <Shell>
      <main className="page">
        <p className="note">
          <a href={`/job/${a.job.slug}`}>{a.job.title}</a>
        </p>
        <h1>{names}</h1>
        <p className="lead">{versus(side(a), side(b))}</p>
        <div className="versus printing">
          <Receipt receipt={a.receipt} heading="h2" />
          <Receipt receipt={b.receipt} heading="h2" />
        </div>
      </main>
    </Shell>
  );
}

type Choice = { slug: string; name: string };

/** Two lists to pick from, at the foot of a job. */
export function Pick({ tools }: { tools: Choice[] }) {
  if (tools.length < 2) return null;
  const list = (name: string, label: string, first: number) => (
    <p>
      <label htmlFor={name}>{label}</label>
      <select id={name} name={name} defaultValue={tools[first]?.slug}>
        {tools.map(({ slug, name }) => (
          <option key={slug} value={slug}>
            {name}
          </option>
        ))}
      </select>
    </p>
  );
  return (
    <form
      className="order pick"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        location.assign(`/vs/${String(form.get("one"))}/${String(form.get("two"))}`);
      }}
    >
      {list("one", "Compare", 0)}
      {list("two", "with", tools.length - 1)}
      <button type="submit" className="plain">
        Put them side by side
      </button>
    </form>
  );
}
