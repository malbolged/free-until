import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { type FormEvent, useState } from "react";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { Receipt } from "./Receipt";
import { stampText } from "./words";

/** Lets a visitor send the robot off with a link of their own, and watch it work. */
export function TryIt({ visitor }: { visitor: string }) {
  const tools = useQuery(api.live.tools);
  const start = useMutation(api.live.start);
  const [runId, setRunId] = useState<Id<"runs"> | null>(null);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const run = useQuery(api.live.watch, runId ? { runId, visitor } : "skip");
  const busy = sending || run?.status === "running";

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setProblem(null);
    setSending(true);
    try {
      setRunId(
        await start({
          visitor,
          tool: String(form.get("tool")),
          link: String(form.get("link")),
        }),
      );
    } catch (error) {
      const known = error instanceof ConvexError && typeof error.data === "string";
      setProblem(known ? String(error.data) : "That did not work. Please try again.");
    }
    setSending(false);
  };

  if (!tools?.length) return null;
  const photo = run?.receipt.lines.findLast((line) => line.screenshot)?.screenshot;
  const latest = run?.receipt.lines.at(-1)?.text;

  return (
    <section className="try" aria-labelledby="try">
      <h2 id="try">Try it with your own link</h2>
      <p className="note">
        A real browser makes your QR code while you watch. It takes about a minute.
      </p>
      <form onSubmit={(event) => void submit(event)}>
        <div>
          <label htmlFor="try-link">Your link</label>
          <input
            id="try-link"
            name="link"
            inputMode="url"
            autoComplete="url"
            autoCapitalize="none"
            spellCheck={false}
            required
            maxLength={200}
            placeholder="example.com"
          />
        </div>
        <div>
          <label htmlFor="try-tool">Tool</label>
          <select id="try-tool" name="tool">
            {tools.map((tool) => (
              <option key={tool.slug} value={tool.slug}>
                {tool.name}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" disabled={busy}>
          {busy ? "Working…" : "Send the robot"}
        </button>
      </form>
      <p className="small">
        The tool you pick and the AI that helps our robot both see your link, so don&rsquo;t use a
        private one. Nobody else does, and we delete it after an hour.
      </p>
      <p role="status" className={problem || run?.status === "crashed" ? "problem" : "unseen"}>
        {problem ??
          (run?.status === "crashed"
            ? "Our robot tripped over. That is our fault, not the tool’s."
            : run?.receipt.verdict
              ? `${run.receipt.name}: ${stampText(run.receipt.verdict)}`
              : latest)}
      </p>

      {run && run.status !== "crashed" && (
        <div className="watching">
          <div>
            <Receipt receipt={run.receipt} />
            {run.receipt.verdict && (
              <p className="bets">One run, just for you. Public stamps need two that agree.</p>
            )}
          </div>
          {photo ? (
            <img src={photo} alt={`What the robot sees: ${latest ?? ""}`} />
          ) : (
            <p className="note">Opening a browser&hellip;</p>
          )}
        </div>
      )}
    </section>
  );
}
