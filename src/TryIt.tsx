import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { type FormEvent, useEffect, useState } from "react";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { Receipt } from "./Receipt";
import { type Mood, Robot } from "./Robot";
import { play } from "./sound";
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

  const steps = run?.receipt.lines.length ?? 0;
  const ended = run?.receipt.verdict?.stamp;
  useEffect(() => {
    if (steps) play("step");
  }, [steps]);
  useEffect(() => {
    if (ended) play(ended === "FREE" ? "win" : "wall");
  }, [ended]);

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
  const verdict = run?.receipt.verdict;
  const crashed = run?.status === "crashed";
  const mood: Mood = crashed
    ? "bonk"
    : !verdict
      ? "idle"
      : verdict.stamp === "FREE"
        ? "happy"
        : verdict.stamp === "WALL"
          ? "bonk"
          : "puzzled";

  return (
    <section className="band try" id="try" aria-labelledby="try-title">
      <div className="desk">
        <div>
          <h2 id="try-title">Now send one yourself</h2>
          <p className="note">
            Type a link. A real browser makes your QR code while you watch, in about a minute.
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
          <p role="status" className={problem || crashed ? "problem" : "unseen"}>
            {problem ??
              (crashed
                ? "Our robot tripped over. That is our fault, not the tool’s."
                : verdict
                  ? `${run.receipt.name}: ${stampText(verdict)}`
                  : latest)}
          </p>
          <p className="small">
            The tool you pick and the AI that helps our robot both see your link, so don&rsquo;t use
            a private one. Nobody else does, and we delete it after an hour.
          </p>
        </div>

        <div className="monitor" data-on={busy || photo ? true : undefined}>
          <Robot mood={mood} walking={busy} />
          <div className="glass">
            {photo ? (
              <img src={photo} alt={`What the robot sees: ${latest ?? ""}`} />
            ) : (
              <p>
                {busy ? "Opening a browser" : "Robot is asleep"}
                <span className="working">▮</span>
              </p>
            )}
          </div>
          <p className="caption">{latest ?? "This is where you see what it sees"}</p>
        </div>
      </div>

      {run && !crashed && (
        <div className="mine">
          <Receipt receipt={run.receipt} />
          {verdict && (
            <p className="note">One run, just for you. Public stamps need two that agree.</p>
          )}
        </div>
      )}
    </section>
  );
}
