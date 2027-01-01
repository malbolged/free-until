import { compare } from "../convex/lib/promise";
import type { Board } from "./Results";
import { Reply } from "./Receipt";
import { Stamp } from "./Stamp";
import { day } from "./words";

/** What a tool says on its own page, torn from what happened when we tried it. */
export function Promises({ board }: { board: Board }) {
  const receipts = board.flatMap(({ title, receipts }) =>
    receipts.map((receipt) => ({ ...receipt, job: title })),
  );
  const { total, held, gaps } = compare(receipts);
  if (gaps.length === 0) return null;
  return (
    <section className="band promises" id="promises" aria-labelledby="promises-title">
      <h2 id="promises-title">What they say, and what happened</h2>
      <p className="lead">
        <strong>
          {held} of {total}
        </strong>{" "}
        promises held up. These came with a catch.
      </p>
      <div className="pairs">
        {gaps.map(({ slug, name, job, says, verdict, lines, reply }) => {
          const photo = lines.findLast((line) => line.screenshot);
          return (
            <article key={slug} className="pair">
              <div className="half said">
                <h3>
                  <a href={`/tool/${slug}`}>{name}</a>
                </h3>
                <p className="when">{job}</p>
                <blockquote cite={says?.url}>{says?.quote}</blockquote>
                {says && <p className="when">Their page, {day(says.readAt)}</p>}
              </div>
              <div className="half found">
                <p className="when">What happened</p>
                <Stamp verdict={verdict} />
                <p className="because">{verdict.because}</p>
              </div>
              {photo?.screenshot && (
                <details className="moment">
                  <summary>See the moment</summary>
                  <img src={photo.screenshot} alt={photo.text} loading="lazy" />
                </details>
              )}
              {reply && <Reply name={name} reply={reply} />}
            </article>
          );
        })}
      </div>
    </section>
  );
}
