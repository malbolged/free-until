import { ConvexProviderWithAuthKit } from "@convex-dev/workos";
import { AuthKitProvider, useAuth } from "@workos-inc/authkit-react";
import {
  type ConvexReactClient,
  useAction,
  useConvexAuth,
  useMutation,
  useQuery,
} from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ConvexError } from "convex/values";
import { type FormEvent, useEffect, useState } from "react";
import { api } from "../convex/_generated/api";
import { Robot } from "./Robot";
import { Shell } from "./Shell";
import { stampText } from "./words";

const said = (error: unknown, otherwise: string) =>
  error instanceof ConvexError && typeof error.data === "string" ? error.data : otherwise;

/** For the people who make the tools: prove it with a work email, then answer your receipt. */
export default function Maker({ convex }: { convex: ConvexReactClient }) {
  const clientId = useQuery(api.workos.clientId);
  useEffect(() => {
    document.title = "Do you make one of these tools?";
  }, []);
  return (
    <Shell>
      <main>
        <section className="page">
          <h1>Is one of these tools yours?</h1>
          <p className="lead">
            Sign in with an email on your tool&rsquo;s own domain. Then you can reply under your
            receipt, or ask the robot to try again after you fix something. You can&rsquo;t edit a
            stamp. Only new runs can change it.
          </p>
          {clientId ? (
            <AuthKitProvider
              clientId={clientId}
              redirectUri={`${location.origin}/maker`}
              // Without a paid sign-in domain, browsers block the cookie that keeps you signed in.
              devMode
              onRedirectCallback={() => history.replaceState(null, "", "/maker")}
            >
              <ConvexProviderWithAuthKit client={convex} useAuth={useAuth}>
                <Desk />
              </ConvexProviderWithAuthKit>
            </AuthKitProvider>
          ) : (
            <Robot walking className="lost" />
          )}
          <p className="small">
            WorkOS handles the sign-in and checks your email. We only keep the part after the @.
          </p>
        </section>
        <section className="band mint" aria-labelledby="out">
          <h2 id="out">Would you rather keep our robot out?</h2>
          <p className="prose">
            Put these two lines in your robots.txt. We read it before every run, so the next robot
            turns around at the door. Your receipt will then say &ldquo;No robots&rdquo;, which is
            not a bad mark.
          </p>
          <pre className="code">
            <code>{"User-agent: FreeUntilBot\nDisallow: /"}</code>
          </pre>
          <p className="prose">
            Want to be left off the site altogether?{" "}
            <a href="https://github.com/malbolged/free-until/issues">Tell us on GitHub</a>.
          </p>
        </section>
      </main>
    </Shell>
  );
}

function Desk() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const { user, signIn, signOut } = useAuth();
  const prove = useAction(api.workos.prove);
  const mine = useQuery(api.workos.mine, isAuthenticated ? {} : "skip");
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    prove({}).catch((error: unknown) => {
      setProblem(said(error, "We could not check your email. Please try again."));
    });
  }, [isAuthenticated, prove]);

  if (isLoading) return <Robot walking className="lost" />;
  if (!isAuthenticated) {
    return (
      <p className="controls">
        <button type="button" onClick={() => void signIn()}>
          Sign in with your work email
        </button>
      </p>
    );
  }
  return (
    <>
      <p className="note">Signed in as {user?.email}.</p>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
      {mine?.tools.length === 0 && (
        <p className="note">
          None of our tools are on {mine.domain}. If yours is, use an email address on its domain.
          You can also use &ldquo;Is this wrong?&rdquo; on the tool&rsquo;s page without signing in.
        </p>
      )}
      <div className="tickets">
        {mine?.tools.map((tool) => (
          <Owned key={tool.slug} tool={tool} />
        ))}
      </div>
      <p className="controls">
        <button type="button" className="plain" onClick={() => signOut()}>
          Sign out
        </button>
      </p>
    </>
  );
}

type Mine = NonNullable<FunctionReturnType<typeof api.workos.mine>>["tools"][number];

const STATES = {
  waiting: "Waiting to be read before it goes up.",
  shown: "On your tool’s page now.",
  refused: "We did not put this one up. Please keep it about the result.",
};

const badgeCode = ({ slug, name }: Mine) =>
  `<a href="${location.origin}/tool/${slug}"><img src="${location.origin}/api/badge/${slug}.svg" alt="Free Until checked ${name}" height="28"></a>`;

function Owned({ tool }: { tool: Mine }) {
  const reply = useMutation(api.workos.reply);
  const again = useMutation(api.workos.again);
  const [note, setNote] = useState<string | null>(null);

  const run = async (work: Promise<unknown>, done: string) => {
    try {
      await work;
      setNote(done);
    } catch (error) {
      setNote(said(error, "That did not work. Please try again."));
    }
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = String(new FormData(event.currentTarget).get("text"));
    void run(reply({ slug: tool.slug, text }), "Thank you. We read it before it goes up.");
  };

  return (
    <article className="receipt ticket">
      <h3>
        <a href={`/tool/${tool.slug}`}>{tool.name}</a>
      </h3>
      <p>{tool.job}</p>
      <p className="total">
        <span>Stamp</span>
        <strong>{tool.stamp ? stampText(tool.stamp) : "Being checked"}</strong>
      </p>
      {tool.reply && (
        <p className="says">
          Your reply: <q>{tool.reply.text}</q> {STATES[tool.reply.state]}
        </p>
      )}
      <form className="object" onSubmit={submit}>
        <label htmlFor={`reply-${tool.slug}`}>Your reply, for everyone to read</label>
        <textarea
          id={`reply-${tool.slug}`}
          name="text"
          rows={3}
          required
          minLength={10}
          maxLength={400}
        />
        <button type="submit">Send the reply</button>
      </form>
      <button
        type="button"
        className="plain"
        onClick={() =>
          void run(again({ slug: tool.slug }), "The robot is on its way. Give it ten minutes.")
        }
      >
        Try my tool again
      </button>
      <details>
        <summary>Show your stamp on your own site</summary>
        <p>
          <img src={`/api/badge/${tool.slug}.svg`} alt={`The badge for ${tool.name}`} height={28} />
        </p>
        <p>It always shows today&rsquo;s stamp, good or bad. Copy this into your page:</p>
        <code className="snippet">{badgeCode(tool)}</code>
      </details>
      <p role="status">{note}</p>
    </article>
  );
}
