import type { Question } from "./ask";
import { tapToFollow } from "./command";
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
  "Send /jobs to see every job we do, or /follow and a name to hear when a stamp changes.";

/** What Telegram shows when someone types a slash. */
export const COMMANDS = [
  { command: "jobs", description: "Every job we do" },
  { command: "follow", description: "Hear when a tool's stamp changes" },
  { command: "following", description: "The tools you follow" },
  { command: "unfollow", description: "Stop following a tool" },
  { command: "forget", description: "Delete what we keep about this chat" },
  { command: "help", description: "What you can ask" },
];

/** Every job with how many of its tools are free all the way. */
export function jobList(
  jobs: readonly { title: string; free: number; tools: number }[],
  site: string,
): string {
  const lines = jobs
    .filter(({ tools }) => tools > 0)
    .map(({ title, free, tools }) => `${title}: ${free} of ${tools} really free`);
  return [...lines, "", `Send me one of these, or look here: ${site}`].join("\n");
}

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
      return `We haven’t tried ${answer.host} yet, so we can’t say. You can ask us to: ${site}/suggest?site=${answer.host}`;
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
        .concat(hearMore(receipts))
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

/** One tap to follow, but only for a single tool. Under a list it would not be clear which one. */
function hearMore(receipts: readonly Told[]): string[] {
  const [only, ...others] = receipts;
  const command = only && !others.length && tapToFollow(only.slug);
  return command ? [`Tap ${command} and I’ll write to you when this changes.`] : [];
}
