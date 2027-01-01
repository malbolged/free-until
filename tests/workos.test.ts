import { register } from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import { afterEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "../convex/_generated/api";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.ts");
const TEXT = "We removed the sign-up step last week.";

/** WorkOS says who this is. */
const workosSays = (email: string, email_verified = true) =>
  vi.stubGlobal("fetch", () => Promise.resolve(Response.json({ email, email_verified })));

async function setUp() {
  const t = convexTest(schema, modules);
  register(t);
  await t.mutation(internal.runs.syncCatalog, {});
  return { t, maker: t.withIdentity({ subject: "user_1" }) };
}

afterEach(() => vi.unstubAllGlobals());

describe("the people who make a tool", () => {
  test("see only the tools on their own proven domain", async () => {
    workosSays("jo@goqr.me");
    const { t, maker } = await setUp();
    await maker.action(api.workos.prove, {});
    const mine = await maker.query(api.workos.mine, {});
    expect(mine?.tools.map(({ slug }) => slug)).toEqual(["goqr"]);
    await expect(maker.mutation(api.workos.reply, { slug: "qr-io", text: TEXT })).rejects.toThrow(
      "not on your email's domain",
    );
    // The address itself is never kept.
    const kept = await t.run((ctx) => ctx.db.query("makers").collect());
    expect(JSON.stringify(kept)).not.toContain("jo@");
  });

  test("get nowhere without signing in, or with an unproven email", async () => {
    workosSays("jo@goqr.me", false);
    const { t, maker } = await setUp();
    await expect(t.action(api.workos.prove, {})).rejects.toThrow("sign in");
    await expect(maker.action(api.workos.prove, {})).rejects.toThrow("confirm your email");
    await expect(maker.mutation(api.workos.again, { slug: "goqr" })).rejects.toThrow("sign in");
    expect(await t.query(api.workos.mine, {})).toBeNull();
  });

  test("a reply stays private until it was read", async () => {
    workosSays("jo@goqr.me");
    const { t, maker } = await setUp();
    for (let run = 0; run < 2; run++) {
      const { runId } = await t.mutation(internal.runs.begin, { slug: "goqr" });
      const verdict = { stamp: "FREE" as const, step: null, rule: "free", because: "Because." };
      const outcome = {
        robots: "allowed" as const,
        ended: "file",
        file: null,
        checks: [],
        verdict,
      };
      await t.mutation(internal.runs.finish, { runId, dollars: 0.01, outcome });
    }
    const page = () => t.query(api.receipts.tool, { slug: "goqr" });
    await maker.action(api.workos.prove, {});
    await maker.mutation(api.workos.reply, { slug: "goqr", text: TEXT });
    expect((await page())?.receipt.reply).toBeNull();

    const [waiting] = await t.query(internal.workos.waiting, {});
    if (!waiting) throw new Error("Nothing is waiting");
    await t.mutation(internal.workos.settle, { replyId: waiting._id, state: "shown" });
    expect((await page())?.receipt.reply).toMatchObject({ text: TEXT });
    expect((await maker.query(api.workos.mine, {}))?.tools[0]?.reply?.state).toBe("shown");
  });
});

describe("asking about a tool", () => {
  test("never mentions a bad stamp that waits for review", async () => {
    const { t } = await setUp();
    const answer = await t.query(api.ask.answer, { text: "is goqr.me free?" });
    expect(answer).toMatchObject({ kind: "tools", slugs: ["goqr"], receipts: [] });
  });

  test("refuses a recording that is too long, before it costs anything", async () => {
    const { t } = await setUp();
    const listen = (type: string, size: number) =>
      t.action(api.assemblyai.listen, {
        visitor: "00000000-0000-0000-0000-000000000000",
        sound: new ArrayBuffer(size),
        type,
      });
    await expect(listen("audio/webm", 800_000)).rejects.toThrow("can't play");
    await expect(listen("video/mp4", 10)).rejects.toThrow("can't play");
  });
});
