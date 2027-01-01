import type { Question } from "./ask";
import { asked, stampText, type Verdict } from "./stamps";

type Told = {
  slug: string;
  name: string;
  job: string;
  verdict: Verdict;
  ranAt: number;
  press: readonly string[];
};
export type Answer = Question & { title: string | null; receipts: Told[] };

export const HELP =
  "Send me the name or link of a “free” tool and I’ll tell you what it really asks for. " +
  "Or tell me the job, like “turn a Word file into a PDF”. A voice message works too. " +
  "Send /follow and a name, and I’ll write to you when its stamp changes.";

const day = (time: number) =>
  new Date(time).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

const list = (names: string[]) => new Intl.ListFormat("en-GB").format(names);

/** Puts an answer into a short chat message. */
export function reply(answer: Answer, site: string): string {
  const { receipts, title } = answer;
  switch (answer.kind) {
    case "lost":
      return HELP;
    case "unseen":
      return `We haven’t tried ${answer.host} yet, so we can’t say. ${HELP}`;
    case "tools":
      if (!receipts.length) return "We don’t have a public result for that one right now.";
      return receipts
        .map(({ slug, name, job, verdict, ranAt, press }) =>
          [
            `${name}: ${stampText(verdict).toUpperCase()}`,
            // One name can do several of our jobs, each with its own stamp.
            ...(receipts.length > 1 ? [job] : []),
            `It asked for ${asked(verdict)}. ${verdict.because}`,
            ...(press.length ? [`Press: ${press.join(" → ")}`] : []),
            `Checked ${day(ranAt)}: ${site}/tool/${slug}`,
          ].join("\n"),
        )
        .join("\n\n");
    case "job": {
      const free = receipts.filter(({ verdict }) => verdict.stamp === "FREE");
      const rest = receipts.filter(({ verdict }) => verdict.stamp !== "FREE");
      return [
        title,
        free.length
          ? `Really free: ${list(free.map(({ name }) => name))}`
          : "Nothing we tried is free all the way yet.",
        ...rest.map(({ name, verdict }) => `${name}: ${stampText(verdict).toLowerCase()}`),
        `${site}/job/${answer.job}`,
      ].join("\n");
    }
  }
}
