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

/** Names and button texts come from other people's pages, so their signs must not format anything. */
export const plain = (text: string) => text.replace(/[\\`*_[\]<~|]/g, "\\$&");
const link = (text: string, url: string) => `[${plain(text)}](${url})`;
export const bullets = (lines: readonly string[]) => lines.map((line) => `- ${line}`).join("\n");
/** Parts of a message, with an empty line between them. */
const message = (...parts: (string | false)[]) => parts.filter(Boolean).join("\n\n");

export const HELP = message(
  "**Is it really free? Ask me.**",
  bullets([
    "A tool’s name or link: “goQR.me”",
    "A job: “turn a Word file into a PDF”",
    "A voice message works too",
  ]),
  "**Or tap one of these**",
  bullets([
    "/jobs: every job we do",
    "/following: the tools you follow",
    "/forget: delete what I keep about this chat",
  ]),
  "To hear when a stamp changes, send /follow and a name.",
);

/** What Telegram shows when someone types a slash. */
export const COMMANDS = [
  { command: "jobs", description: "Every job we do" },
  { command: "follow", description: "Hear when a tool's stamp changes" },
  { command: "following", description: "The tools you follow" },
  { command: "unfollow", description: "Stop following a tool" },
  { command: "forget", description: "Delete what we keep about this chat" },
  { command: "help", description: "What you can ask" },
];

const TOPICS: readonly { name: string; jobs: readonly string[] }[] = [
  {
    name: "📄 PDF and Word",
    jobs: ["word-to-pdf", "pdf-to-word", "shrink-pdf", "merge-pdf", "pdf-to-jpg", "photos-to-pdf"],
  },
  { name: "🖼 Photos", jobs: ["cutout", "shrink-photo", "enlarge-photo", "heic-to-jpg"] },
  {
    name: "🎬 Video and sound",
    jobs: ["video-to-mp3", "shrink-video", "video-to-gif", "read-aloud", "transcribe"],
  },
  { name: "✏️ Made from scratch", jobs: ["invoice", "cv", "qr"] },
];

/** Every job with how many of its tools are free all the way, a few at a time. */
export function jobList(
  jobs: readonly { slug: string; title: string; free: number; tools: number }[],
  site: string,
): string {
  const shown = jobs.filter(({ tools }) => tools > 0);
  const sorted = new Set(TOPICS.flatMap((topic) => topic.jobs));
  const groups = [
    ...TOPICS.map(({ name, jobs }) => ({
      name,
      in: shown.filter((job) => jobs.includes(job.slug)),
    })),
    { name: "More", in: shown.filter(({ slug }) => !sorted.has(slug)) },
  ].filter((group) => group.in.length);
  return message(
    "**How many tools are really free?**",
    ...groups.flatMap((group) => [
      `**${group.name}**`,
      bullets(
        group.in.map(({ slug, title, free, tools }) => {
          const count = free === tools ? `all ${tools}` : `${free} of ${tools}`;
          return `${link(title, `${site}/job/${slug}`)}: ${count}`;
        }),
      ),
    ]),
    "Send me a job and I’ll name the free ones.",
  );
}

const SIGN: Record<Verdict["stamp"], string> = {
  FREE: "✅",
  FREE_BUT: "⚠️",
  WALL: "🧱",
  COULDNT_TELL: "❔",
  NO_ROBOTS: "🤖",
};

const day = (time: number) =>
  new Date(time).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

/** Puts an answer into a short chat message, in markdown. */
export function reply(answer: Answer, site: string): string {
  const { receipts, title } = answer;
  switch (answer.kind) {
    case "lost":
      return HELP;
    case "unseen":
      return message(
        `We haven’t tried **${plain(answer.host)}** yet, so we can’t say.`,
        link("Ask us to try it", `${site}/suggest?site=${answer.host}`),
      );
    case "tools": {
      const [only, ...others] = receipts;
      if (!only) return "We don’t have a public result for that one right now.";
      return others.length ? several(receipts, site) : one(only, site);
    }
    case "job": {
      const free = receipts.filter(({ verdict }) => verdict.stamp === "FREE");
      const rest = receipts.filter(({ verdict }) => verdict.stamp !== "FREE");
      const page = ({ slug, name }: Told) => link(name, `${site}/tool/${slug}`);
      return message(
        `**${plain(title ?? "")}**`,
        free.length ? "✅ Really free:" : "Nothing we tried is free all the way yet.",
        bullets(free.map(page)),
        rest.length > 0 && "Not quite:",
        bullets(
          rest.map((told) => {
            const { verdict } = told;
            return `${SIGN[verdict.stamp]} ${page(told)}: ${stampText(verdict).toLowerCase()}`;
          }),
        ),
        link("See them side by side", `${site}/job/${answer.job}`),
      );
    }
  }
}

/** One tool, with room for what it asked and where to press. */
function one({ slug, name, job, verdict, ranAt, press }: Told, site: string): string {
  const command = tapToFollow(slug);
  return message(
    `${SIGN[verdict.stamp]} **${plain(name)}: ${stampText(verdict).toUpperCase()}**\n${plain(job)}`,
    `It asked for: **${asked(verdict)}**\n${plain(verdict.because)}`,
    press.length > 0 && "What to press:",
    press.map((name, at) => `${at + 1}. ${plain(name)}`).join("\n"),
    `${link("See the receipt", `${site}/tool/${slug}`)}, checked ${day(ranAt)}`,
    command !== null && `Tap ${command} and I’ll write to you when this changes.`,
  );
}

/** One name can do several of our jobs, each with its own stamp. That only fits as a list. */
function several(receipts: readonly Told[], site: string): string {
  const names = [...new Set(receipts.map(({ name }) => name))];
  return message(
    ...names.flatMap((name) => [
      `**${plain(name)}**`,
      bullets(
        receipts
          .filter((told) => told.name === name)
          .map(({ slug, job, verdict }) => {
            const stamp = `${SIGN[verdict.stamp]} ${link(job, `${site}/tool/${slug}`)}`;
            return `${stamp}: ${stampText(verdict).toLowerCase()}`;
          }),
      ),
    ]),
    "Tap a line to see its receipt.",
  );
}
