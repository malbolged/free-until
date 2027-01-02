import { useQuery } from "convex/react";
import { useEffect } from "react";
import { api } from "../convex/_generated/api";
import { Shell } from "./Shell";
import { day, share, stampText } from "./words";

/** Wrong answers we know about. Add new ones at the top, and never remove one. */
const MISTAKES = [
  {
    title: "We called a film smaller when it wasn’t",
    what: "Conversion Tools shrinks a video to a size you pick, 25 MB unless you change it. Our film is far below that, so it came back as it was, and we stamped that “free”. Two runs agreed. The second look caught it, after about ten hours on the site.",
    now: "A file has to get at least 1% smaller, and we no longer test that tool for this job.",
  },
  {
    title: "We thought CloudConvert added words to our file",
    what: "Two text boxes sat side by side in the Word file, and our reader stuck them together into a word we never wrote. We caught it while testing, before it was public.",
    now: "Our reader keeps separate pieces of text apart, and we send a plain letter instead of drawn text.",
  },
  {
    title: "We said Conversion Tools didn’t shrink our PDF",
    what: "It shrinks a PDF to a size you pick, 2 MB unless you change it. Our file was already 1.5 MB, so there was nothing to do. We caught it before it was public.",
    now: "We no longer test it for that job. It still does Word to PDF, for free.",
  },
  {
    title: "We called CloudConvert a wall",
    what: "It said its daily limit was used up. Our browsers share their address with strangers, so it was their limit, not a first visitor’s. We caught it on the first run, before anything was public.",
    now: "A used-up allowance is never a wall. It counts as “couldn’t tell”.",
  },
  {
    title: "We ran two tools that don’t want us",
    what: "PDF Candy’s terms forbid automation, and Sejda’s forbid publishing how it performs. We missed both when we first read them, and showed their results for a day.",
    now: "Both are gone from the site. We checked the terms of every other tool again.",
  },
  {
    title: "We called Pixelcut a wall",
    what: "The full-size picture needs an account, but a smaller free one was on the same menu. The next run found it, so the wrong stamp never went live.",
    now: "We can’t call it a wall while a button that says “free” is still untried.",
  },
  {
    title: "We gave QR.io two different reasons",
    what: "One run said it wanted an email, the next said an account. It was the same page both times. The AI was choosing the word.",
    now: "Plain code reads the reason from the page’s own words.",
  },
  {
    title: "We called The QR Code Generator free",
    what: "It prints its logo over a corner of the code. Our check missed that, and two runs agreed on the wrong answer. We found it just before this site opened.",
    now: "We check every square of the code. In a clean one, each is a single colour.",
  },
  {
    title: "We took help text for a wall",
    what: "On one of our first runs, a sentence about accounts was enough to stop the robot.",
    now: "The robot has to try the download first, and the words have to be on screen with nothing covering them.",
  },
];

export function Accuracy() {
  const report = useQuery(api.accuracy.report);
  useEffect(() => {
    document.title = "How often is Free Until wrong?";
  }, []);
  const looked = report?.tools.filter((tool) => tool.review) ?? [];
  const agreed = looked.filter((tool) => tool.review?.agrees).length;
  const runs = report ? report.answered + report.stuck + report.crashed : 0;

  return (
    <Shell>
      <header className="page">
        <h1>How often are we wrong?</h1>
        <p className="lead">
          {report && looked.length > 0 && (
            <strong>
              A second look at {looked.length} stamps agreed with {agreed} of them.{" "}
            </strong>
          )}
          A stamp can hurt a good tool, so here is our own receipt. The numbers are counted from the
          runs behind this site. Visitors&rsquo; private runs are left out.
        </p>
        {!report ? (
          <p className="note">Counting&hellip;</p>
        ) : (
          <article className="receipt sum">
            <h2>Free Until</h2>
            <dl>
              <dt>Runs</dt>
              <dd>{runs}</dd>
              <dt>Finished with an answer</dt>
              <dd>{share(report.answered, runs)}</dd>
              <dt>Got stuck or couldn&rsquo;t be sure</dt>
              <dd>{share(report.stuck, runs)}</dd>
              <dt>Crashed</dt>
              <dd>{share(report.crashed, runs)}</dd>
              <dt>Matched the run before it</dt>
              <dd>{share(report.agreed, report.pairs)}</dd>
            </dl>
            <p className="total">
              <span>Second look agrees</span>
              <strong>
                {agreed} of {looked.length}
              </strong>
            </p>
          </article>
        )}
      </header>
      <main>
        {report && (
          <>
            <section className="band mint" aria-labelledby="second">
              <h2 id="second">The second look</h2>
              <p className="prose">
                Claude, the AI that helps build this site, went through the photos behind each stamp
                and any picture the tool gave back. It is not the AI that guides the robot. We
                don&rsquo;t keep returned PDFs, so for those it had only the photos and the file
                checks.
              </p>
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Tool</th>
                      <th scope="col">Job</th>
                      <th scope="col">Our stamp</th>
                      <th scope="col">Second look</th>
                      <th scope="col">What it saw</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.tools.map(({ slug, name, job, stamp, review }) => (
                      <tr key={slug}>
                        <th scope="row">
                          <a href={`/tool/${slug}`}>{name}</a>
                        </th>
                        <td>{job}</td>
                        <td>{stampText(stamp)}</td>
                        <td>
                          {review
                            ? `${review.agrees ? "Agrees" : "Disagrees"}, ${day(review.at)}`
                            : "Not yet"}
                        </td>
                        <td>{review?.saw}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="band results" aria-labelledby="mistakes">
              <h2 id="mistakes">What we got wrong</h2>
              <p className="prose">
                Seven wrong stamps turned up while testing, before they were public. The film that
                wasn&rsquo;t smaller and the two tools with the wrong terms were on the site.
              </p>
              <div className="tickets">
                {MISTAKES.map(({ title, what, now }) => (
                  <article key={title} className="receipt">
                    <h3>{title}</h3>
                    <p className="tip">{what}</p>
                    <p className="tip">
                      <strong>Now:</strong> {now}
                    </p>
                  </article>
                ))}
              </div>
            </section>

            <section className="band pink" aria-labelledby="limits">
              <h2 id="limits">What this can&rsquo;t show</h2>
              <ul className="prose">
                <li>A free way through that neither the robot nor the second look noticed.</li>
                <li>A tool that changed after our last run, or that works differently for you.</li>
                <li>
                  Every advert. The robot&rsquo;s browser blocks adverts and cookie banners, so you
                  will probably see more of both. We count trackers on a separate visit with nothing
                  blocked, and only the companies on our list.
                </li>
                <li>
                  More than {report.leftOut} other tools we looked at. Their terms rule a test like
                  ours out, or we couldn&rsquo;t read them, so we never ran them.
                </li>
              </ul>
              <p className="prose">
                Found a mistake?{" "}
                <a href="https://github.com/malbolged/free-until/issues">Tell us on GitHub</a>. We
                will add it to this page.
              </p>
            </section>
          </>
        )}
      </main>
    </Shell>
  );
}
