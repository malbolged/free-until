import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import { api } from "../convex/_generated/api";
import { Shell } from "./Shell";

/** People can ask for a tool. We read its terms before any robot goes there. */
export function Suggest() {
  const jobs = useQuery(api.live.jobs);
  const answered = useQuery(api.wishes.answered);
  const send = useMutation(api.wishes.send);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<ReactNode>(null);
  const asked = new URLSearchParams(location.search).get("site") ?? "";
  useEffect(() => {
    document.title = "Which tool should we try next?";
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setProblem(null);
    setSaid(null);
    setSending(true);
    try {
      const got = await send({ link: String(form.get("link")), job: String(form.get("job")) });
      setSaid(
        got.kind === "known" ? (
          <>
            We already test that one. <a href={`/tool/${got.slug}`}>See what {got.name} did</a>
          </>
        ) : got.kind === "saved" ? (
          `Thank you. We will read the rules of ${got.host} first, and try it if they let robots in.`
        ) : (
          `We looked at ${got.host} before. ${got.why}`
        ),
      );
    } catch (error) {
      const known = error instanceof ConvexError && typeof error.data === "string";
      setProblem(known ? String(error.data) : "That did not reach us. Please try again.");
    }
    setSending(false);
  };

  return (
    <Shell>
      <main>
        <section className="page">
          <h1>Which tool should we try next?</h1>
          <p className="lead">
            Send us a tool that says it is free. We keep the name of the website and nothing about
            you.
          </p>
          <form className="object" onSubmit={(event) => void submit(event)}>
            <label htmlFor="link">Its address</label>
            <input
              id="link"
              name="link"
              required
              maxLength={200}
              defaultValue={asked}
              placeholder="example.com"
              autoCapitalize="none"
              spellCheck={false}
            />
            <label htmlFor="job">What should it do?</label>
            <select id="job" name="job" required>
              {jobs?.map(({ slug, title }) => (
                <option key={slug} value={slug}>
                  {title}
                </option>
              ))}
            </select>
            {problem && (
              <p className="problem" role="alert">
                {problem}
              </p>
            )}
            <button type="submit" disabled={sending || !jobs}>
              Send it
            </button>
            <p role="status">{said}</p>
          </form>
        </section>
        {answered && answered.length > 0 && (
          <section className="band mint" aria-labelledby="answered">
            <h2 id="answered">Tools we looked at</h2>
            <p className="prose">
              A tool that keeps robots out is not a bad tool. It only means we can&rsquo;t test it.
            </p>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Website</th>
                    <th scope="col">Job</th>
                    <th scope="col">What we decided</th>
                  </tr>
                </thead>
                <tbody>
                  {answered.map(({ host, job, why }) => (
                    <tr key={`${host} ${job}`}>
                      <th scope="row">{host}</th>
                      <td>{job}</td>
                      <td>{why}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </Shell>
  );
}
