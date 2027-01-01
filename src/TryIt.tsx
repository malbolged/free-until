import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { type FormEvent, useEffect, useState } from "react";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { Receipt } from "./Receipt";
import { type Mood, Robot } from "./Robot";
import { play } from "./sound";
import { stampText } from "./words";

const OURS: Record<string, string> = {
  pdf: "The robot brings its own three-page PDF, so you don’t have to upload anything.",
  letter: "The robot brings its own letter as a PDF, so you don’t have to upload anything.",
  word: "The robot brings its own Word file, so you don’t have to upload anything.",
  photo: "The robot brings its own picture of a mug, so you don’t have to upload anything.",
  "heavy-photo":
    "The robot brings its own photo of a mug, over 1 MB, so you don’t have to upload anything.",
  video: "The robot brings its own six-second film, so you don’t have to upload anything.",
  voice: "The robot brings its own recording, so you don’t have to upload anything.",
  "two-pdfs": "The robot brings its own two PDFs, so you don’t have to upload anything.",
  "three-photos": "The robot brings its own three photos, so you don’t have to upload anything.",
  "heavy-video": "The robot brings its own six-second film, so you don’t have to upload anything.",
  "open-video": "The robot brings its own six-second film, so you don’t have to upload anything.",
  "iphone-photo":
    "The robot brings its own picture, saved the way an iPhone does, so you don’t have to upload anything.",
  "small-photo":
    "The robot brings its own tiny picture of a mug, so you don’t have to upload anything.",
};

/** Lets a visitor send the robot off on any job, and watch it work. */
export function TryIt({ visitor, first = null }: { visitor: string; first?: string | null }) {
  const jobs = useQuery(api.live.jobs);
  const [picked, setPicked] = useState(first);
  const job = jobs?.find(({ slug }) => slug === picked) ?? jobs?.[0];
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
          ...(job?.takesLink ? { link: String(form.get("link")) } : {}),
        }),
      );
    } catch (error) {
      const known = error instanceof ConvexError && typeof error.data === "string";
      setProblem(known ? String(error.data) : "That did not work. Please try again.");
    }
    setSending(false);
  };

  if (!jobs || !job) return null;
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
            Pick a job and a tool. A real browser does it while you watch, in about a minute.
          </p>
          <form onSubmit={(event) => void submit(event)}>
            <div>
              <label htmlFor="try-job">Job</label>
              <select
                id="try-job"
                value={job.slug}
                onChange={(event) => setPicked(event.target.value)}
              >
                {jobs.map(({ slug, title }) => (
                  <option key={slug} value={slug}>
                    {title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="try-tool">Tool</label>
              <select id="try-tool" name="tool" key={job.slug}>
                {job.tools.map((tool) => (
                  <option key={tool.slug} value={tool.slug}>
                    {tool.name}
                  </option>
                ))}
              </select>
            </div>
            {job.takesLink && (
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
            )}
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
            {job.takesLink
              ? "The tool you pick and the AI that helps our robot both see your link, so don’t use a private one. Nobody else does, and we delete it after an hour."
              : job.file
                ? OURS[job.file]
                : "The robot types in something we made up, so you don’t have to type anything."}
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
