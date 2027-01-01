import type { ReactNode } from "react";
import { useSyncExternalStore } from "react";
import { ConvexError } from "convex/values";
import { type FunctionReference, type FunctionReturnType, getFunctionName } from "convex/server";
import type { api } from "../convex/_generated/api";
import { understand } from "../convex/lib/ask";
import { brief, racing } from "../convex/lib/receipt";
import type { Verdict } from "../convex/lib/stamps";

/**
 * Stands in for `convex/react` while the page is clicked through, so a test never places a public
 * bet or opens a paid browser. The answers have the types of the real functions: when one of those
 * changes shape, this file stops compiling.
 */

type Board = FunctionReturnType<typeof api.receipts.board>;
type Printed = NonNullable<FunctionReturnType<typeof api.receipts.tool>>["receipt"];
type Race = NonNullable<FunctionReturnType<typeof api.races.latest>>;
type Watched = NonNullable<FunctionReturnType<typeof api.live.watch>>;

const DAY = Date.UTC(2026, 11, 31, 9);
const FREE: Verdict = {
  stamp: "FREE",
  step: null,
  rule: "all-checks-passed",
  because: "The file came back, it works, and nothing was asked for.",
};
const WALL: Verdict = {
  stamp: "WALL",
  step: 3,
  rule: "wall-account",
  because: "“Create an account to download”",
};

function receipt(slug: string, name: string, verdict: Verdict): Printed {
  const texts = ["Opened the page", "Gave it our sample file", "Pressed “Download”"];
  return {
    slug,
    name,
    url: `https://${slug}.example/`,
    says: { quote: "100% free", url: `https://${slug}.example/`, readAt: DAY },
    trackers: { names: slug === "wall-cut" ? ["Google", "Meta"] : [], at: DAY },
    ranAt: DAY,
    repeat: slug === "clean-cut",
    reply: slug === "wall-cut" ? { text: "We are working on it.", at: DAY } : null,
    seconds: 20,
    verdict,
    picture: null,
    checks: verdict.stamp === "FREE" ? [{ id: "opens", result: "pass", detail: "It opens." }] : [],
    lines: texts.map((text, n) => ({
      number: n + 1,
      text,
      after: n * 800,
      screenshot: "/share.png",
    })),
    stampedAfter: 2400,
  };
}

const whole: (Omit<Board[number], "receipts"> & { receipts: Printed[] })[] = [
  {
    slug: "word-to-pdf",
    title: "Turn a Word file into a PDF",
    receipts: [receipt("plain-word", "Plain Word", FREE), receipt("clean-word", "Clean Cut", FREE)],
    pending: 0,
  },
  {
    slug: "cutout",
    title: "Remove a photo background",
    receipts: [
      receipt("clean-cut", "Clean Cut", FREE),
      receipt("wall-cut", "Wall Cut", WALL),
      receipt("other-cut", "Other Cut", FREE),
    ],
    pending: 1,
  },
  {
    slug: "qr",
    title: "Make a QR code",
    receipts: [receipt("plain-qr", "Plain QR", FREE)],
    pending: 0,
  },
];
const board: Board = whole.map((job) => ({ ...job, receipts: job.receipts.map(brief) }));
const cutout = whole[1]?.receipts ?? [];

const BET = "test-bet";
let bet = sessionStorage.getItem(BET);
let watched: Watched | null = null;
let version = 0;
const listeners = new Set<() => void>();
const changed = () => {
  version += 1;
  for (const listener of listeners) listener();
};

/** A test opens the page with `?clock=stopped` to see how the seven days could end. */
function ended(): Partial<NonNullable<FunctionReturnType<typeof api.clocks.latest>>> {
  const ending = new URLSearchParams(location.search).get("clock");
  const endsAt = Date.now() - 3_600_000;
  const link = "https://code.example/abc";
  if (ending === "waiting") return { endsAt };
  if (ending === "outlived") return { endsAt, ending, link };
  if (ending !== "stopped") return {};
  const gone = { at: Date.now(), result: "elsewhere" as const };
  return { endsAt, ending, link, checks: [gone, { at: endsAt, result: "gone" }] };
}

const ANSWERS: Record<string, (args: Record<string, string>) => unknown> = {
  "receipts:board": () => board,
  "receipts:tool": ({ slug }): FunctionReturnType<typeof api.receipts.tool> => {
    const job = whole.find(({ receipts }) => receipts.some((one) => one.slug === slug));
    const found = job?.receipts.find((one) => one.slug === slug);
    return job && found
      ? {
          receipt: found,
          job: { slug: job.slug, title: job.title },
          terms: { url: "https://example.com/terms", readAt: DAY },
          history: [
            {
              stamp: found.verdict.stamp,
              step: found.verdict.step,
              at: DAY,
              from: DAY - 86_400_000,
              times: 3,
            },
          ],
        }
      : null;
  },
  "wishes:answered": (): FunctionReturnType<typeof api.wishes.answered> => [
    {
      host: "closed.example",
      job: "Make a QR code",
      answer: "refused",
      why: "Its terms keep robots out.",
    },
  ],
  "changes:recent": (): FunctionReturnType<typeof api.changes.recent> => [
    {
      slug: "wall-cut",
      name: "Wall Cut",
      at: DAY,
      because: WALL.because,
      before: { stamp: "FREE", step: null },
      now: { stamp: WALL.stamp, step: WALL.step },
    },
  ],
  "races:list": (): FunctionReturnType<typeof api.races.list> => [
    { job: "cutout", title: "Remove a photo background" },
  ],
  "races:latest": (): Race => ({
    id: "race" as Race["id"],
    job: "cutout",
    title: "Remove a photo background",
    ranAt: DAY,
    bet: bet as Race["bet"],
    runners: cutout.map((one) => ({
      toolId: one.slug as Race["runners"][number]["toolId"],
      bets: bet === one.slug ? 1 : 0,
      receipt: racing(one),
    })),
  }),
  "clocks:latest": (): FunctionReturnType<typeof api.clocks.latest> => ({
    tool: "Sample QR",
    source: "https://example.com/help",
    madeAt: Date.now() - 3 * 86_400_000,
    endsAt: Date.now() + 4 * 86_400_000,
    scans: 10,
    ending: "running",
    link: null,
    checks: [{ at: Date.now() - 86_400_000, result: "working" }],
    ...ended(),
  }),
  "live:jobs": (): FunctionReturnType<typeof api.live.jobs> =>
    board.map(({ slug, title, receipts }) => ({
      slug,
      title,
      file: slug === "qr" ? null : slug === "cutout" ? "photo" : "word",
      takesLink: slug === "qr",
      tools: receipts.map(({ slug, name }) => ({ slug, name })),
    })),
  "live:watch": () => watched,
  "ask:answer": ({ text }): FunctionReturnType<typeof api.ask.answer> => {
    const tools = board.flatMap(({ slug: job, receipts }) =>
      receipts.map(({ slug, name, url }) => ({ slug, name, startUrl: url, job })),
    );
    return { ...understand(text ?? "", tools), title: null, receipts: [] };
  },
  "accuracy:report": (): FunctionReturnType<typeof api.accuracy.report> => ({
    answered: 12,
    stuck: 1,
    crashed: 0,
    pairs: 6,
    agreed: 6,
    leftOut: 100,
    tools: board.flatMap(({ title, receipts }) =>
      receipts.map(({ slug, name, verdict }) => ({
        slug,
        name,
        job: title,
        stamp: { stamp: verdict.stamp, step: verdict.step },
        review: { agrees: true, saw: "The file was there.", at: DAY },
      })),
    ),
  }),
};

const CHANGES: Record<string, (args: Record<string, string>) => unknown> = {
  "races:bet": ({ toolId = "" }) => {
    bet ??= toolId;
    sessionStorage.setItem(BET, bet);
    changed();
  },
  "wishes:send": ({ link = "" }): FunctionReturnType<typeof api.wishes.send> => {
    if (!link.includes(".")) throw new ConvexError("That does not look like a web address.");
    return { kind: "saved", host: link };
  },
  "reports:send": ({ text = "" }) => {
    if (text.includes("too many")) throw new ConvexError("We are getting a lot of these.");
  },
  "live:start": ({ tool, link }) => {
    if (link === "nonsense") throw new ConvexError("That does not look like a web address.");
    const all = whole.flatMap(({ receipts }) => receipts);
    const sent = all.find(({ slug }) => slug === tool);
    if (!sent) throw new Error("No such tool");
    for (let step = 0; step <= sent.lines.length; step += 1) {
      setTimeout(() => {
        const done = step === sent.lines.length;
        watched = {
          status: done ? "done" : "running",
          receipt: {
            ...sent,
            lines: sent.lines.slice(0, step + 1),
            verdict: done ? sent.verdict : null,
          },
        };
        changed();
      }, step * 150);
    }
    return "run";
  },
};

const kept = new Map<string, { version: number; value: unknown }>();

export function useQuery(
  asked: FunctionReference<"query">,
  args?: Record<string, string> | "skip",
) {
  const now = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => version,
  );
  if (args === "skip") return undefined;
  const name = getFunctionName(asked);
  const key = `${name} ${JSON.stringify(args)}`;
  const known = kept.get(key);
  if (known?.version === now) return known.value;
  const answer = ANSWERS[name];
  if (!answer) throw new Error(`The stand-in server does not know ${name}`);
  const value = answer(args ?? {});
  kept.set(key, { version: now, value });
  return value;
}

export const useMutation =
  (asked: FunctionReference<"mutation">) => async (args: Record<string, string>) => {
    const change = CHANGES[getFunctionName(asked)];
    if (!change) throw new Error(`The stand-in server can't do ${getFunctionName(asked)}`);
    return await Promise.resolve().then(() => change(args));
  };

export const useAction = () => () =>
  Promise.reject(new ConvexError("We could not hear that. Please type it instead."));

export const ConvexProvider = ({ children }: { children: ReactNode }) => children;
export class ConvexReactClient {
  constructor(readonly address: string) {}
}

/** The makers' page is not clicked through, because its sign-in belongs to WorkOS. */
export const ConvexProviderWithAuth = ConvexProvider;
export const useConvexAuth = () => ({ isLoading: false, isAuthenticated: false });
