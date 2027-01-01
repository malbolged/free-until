import { register } from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import { expect, test, vi } from "vitest";
import { internal } from "../convex/_generated/api";
import { commandIn } from "../convex/lib/command";
import type { Stamp } from "../convex/lib/stamps";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.ts");

async function setUp() {
  const t = convexTest(schema, modules);
  register(t);
  await t.mutation(internal.runs.syncCatalog, {});
  const say = (text: string, chat = "7") => t.mutation(internal.follows.handle, { chat, text });
  const twice = async (stamp: Stamp) => {
    for (let n = 0; n < 2; n++) {
      const { runId } = await t.mutation(internal.runs.begin, { slug: "goqr" });
      const verdict = { stamp, step: null, rule: `rule-${stamp}`, because: "Because." };
      const outcome = {
        robots: "allowed" as const,
        ended: "file",
        file: null,
        checks: [],
        verdict,
      };
      await t.mutation(internal.runs.finish, { runId, dollars: 0.01, outcome });
    }
  };
  /** Messages on their way to Telegram. Nothing is really sent in a test. */
  const letters = () =>
    t.run(async (ctx) =>
      (await ctx.db.system.query("_scheduled_functions").collect())
        .filter(({ name }) => name.startsWith("photon"))
        .map(({ args }) => args[0] as { chats: string[]; text: string }),
    );
  const kept = () => t.run((ctx) => ctx.db.query("follows").collect());
  return { t, say, twice, letters, kept };
}

test("only the commands about following are commands", () => {
  expect(commandIn("/follow@FreeUntilBot goQR.me")).toEqual({ kind: "follow", text: "goQR.me" });
  expect(commandIn("/start follow-qr-io")).toEqual({ kind: "follow-slug", slug: "qr-io" });
  for (const text of ["/start", "/help", "is goQR free?", "follow goQR"]) {
    expect(commandIn(text)).toBeNull();
  }
});

test("someone follows a tool, sees the list, and stops", async () => {
  const { say, kept } = await setUp();
  expect(await say("/follow goQR.me")).toContain("goQR.me");
  await say("/start follow-goqr");
  expect(await kept()).toHaveLength(1);
  expect(await say("/following")).toContain("You follow goQR.me.");
  expect(await say("/follow something nobody knows")).toContain("don’t know");
  await say("/unfollow goqr.me");
  expect(await kept()).toEqual([]);
  expect(await say("is goQR free?")).toBeNull();
});

test("forget deletes everything of that chat and nothing of another", async () => {
  const { say, kept } = await setUp();
  await say("/follow goQR.me");
  await say("/follow CloudConvert");
  await say("/follow goQR.me", "8");
  await say("/forget");
  expect((await kept()).map(({ chat }) => chat)).toEqual(["8"]);
});

test("followers hear once about a change, and never while it waits for review", async () => {
  vi.useFakeTimers();
  const { t, say, twice, letters } = await setUp();
  await say("/follow goQR.me");
  await twice("FREE");
  expect(await letters()).toEqual([]);
  await twice("WALL");
  expect(await letters()).toEqual([]);
  const [waiting] = await t.query(internal.runs.waiting, {});
  const verdictId = (await t.run((ctx) => ctx.db.query("verdicts").order("desc").first()))?._id;
  if (!waiting || !verdictId) throw new Error("Nothing waits for review");
  await t.mutation(internal.runs.approve, { verdictId });
  const [letter, ...more] = await letters();
  expect(letter).toMatchObject({ chats: ["7"] });
  expect(letter?.text).toContain("it was free, and now it is wall");
  expect(more).toEqual([]);
  // A bad day of our robot is no news.
  await twice("COULDNT_TELL");
  expect(await letters()).toHaveLength(1);
  vi.useRealTimers();
});
