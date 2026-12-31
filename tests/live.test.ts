import { register } from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { cleanLink } from "../convex/lib/link";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.ts");
const [ANNA, BEN] = [crypto.randomUUID(), crypto.randomUUID()];
const LINK = "https://anna.example/party";

describe("cleanLink", () => {
  test.each([
    [" example.com ", "https://example.com"],
    ["http://a.example.org/x?y=1#z", "http://a.example.org/x?y=1#z"],
  ])("accepts %s", (typed, link) => {
    expect(cleanLink(typed)).toBe(link);
  });
  test.each([
    "",
    "hello",
    "two words.com",
    "javascript:alert(1)",
    "file:///etc/passwd",
    "http://localhost:3000",
    "http://127.0.0.1/",
    "https://user:secret@example.com",
    `https://example.com/${"a".repeat(200)}`,
  ])("refuses %s", (typed) => {
    expect(cleanLink(typed)).toBeNull();
  });
});

describe("live runs", () => {
  // The browser itself must not start here, so scheduled work stays asleep.
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  async function setUp() {
    const t = convexTest(schema, modules);
    register(t);
    await t.mutation(internal.runs.syncCatalog, {});
    const start = (visitor: string, tool = "goqr", link = LINK) =>
      t.mutation(api.live.start, { visitor, tool, link });
    const finish = async (runId: Id<"runs">) => {
      const screenshot = await t.run((ctx) => ctx.storage.store(new Blob(["photo"])));
      const picture = await t.run((ctx) => ctx.storage.store(new Blob(["code"])));
      await t.mutation(internal.runs.print, { runId, number: 1, text: "Opened", screenshot });
      await t.mutation(internal.runs.finish, {
        runId,
        dollars: 0.01,
        outcome: {
          robots: "allowed",
          ended: "file",
          file: { name: "qr.png", bytes: 4, picture },
          checks: [],
          verdict: { stamp: "FREE", step: null, rule: "all-checks-passed", because: "Fine." },
        },
      });
      return [screenshot, picture];
    };
    return { t, start, finish };
  }

  test("only the visitor who started it can watch", async () => {
    const { t, start } = await setUp();
    const runId = await start(ANNA);
    expect(await t.query(api.live.watch, { runId, visitor: ANNA })).toMatchObject({
      status: "running",
      receipt: { name: "goQR.me", verdict: null },
    });
    expect(await t.query(api.live.watch, { runId, visitor: BEN })).toBeNull();
  });

  test("the robot gets the visitor's link, not our sample", async () => {
    const { t, start } = await setUp();
    const { job } = await t.query(internal.live.load, { runId: await start(ANNA) });
    expect(job.values).toEqual({ link: LINK });
  });

  test("never counts towards a public stamp", async () => {
    const { t, start, finish } = await setUp();
    await finish(await start(ANNA));
    await finish(await start(ANNA));
    expect(await t.run((ctx) => ctx.db.query("verdicts").collect())).toEqual([]);
  });

  test("the link, the photos and the code are deleted, but the cost is kept", async () => {
    const { t, start, finish } = await setUp();
    const runId = await start(ANNA);
    const files = await finish(runId);
    await t.mutation(internal.live.forget, { runId });
    const run = await t.run((ctx) => ctx.db.get("runs", runId));
    expect(run).toMatchObject({ dollars: 0.01, outcome: null, visitor: "forgotten" });
    expect(run?.link).toBeUndefined();
    expect(await t.run((ctx) => ctx.db.query("steps").collect())).toEqual([]);
    for (const file of files) {
      expect(await t.run((ctx) => ctx.storage.get(file))).toBeNull();
    }
    expect(await t.query(api.live.watch, { runId, visitor: ANNA })).toBeNull();
  });

  test("three at once, and three an hour each", async () => {
    const { start, finish } = await setUp();
    const runs = [await start(ANNA), await start(ANNA), await start(ANNA)];
    await expect(start(BEN)).rejects.toThrow("busy");
    for (const runId of runs) await finish(runId);
    await expect(start(ANNA)).rejects.toThrow("three tries");
    await start(BEN);
  });

  test("made-up visitors still run into the daily limit", async () => {
    const { start, finish } = await setUp();
    for (let n = 0; n < 40; n++) await finish(await start(crypto.randomUUID()));
    await expect(start(BEN)).rejects.toThrow("used up");
  });

  test("other jobs use our own sample, and ask the visitor for nothing", async () => {
    const { t } = await setUp();
    const send = (tool: string, link?: string) =>
      t.mutation(api.live.start, { visitor: ANNA, tool, ...(link ? { link } : {}) });
    const { job } = await t.query(internal.live.load, { runId: await send("invoice-generator") });
    expect(job.values).toMatchObject({ from: "Sample Studio" });
    await expect(send("cloudconvert", LINK)).rejects.toThrow("doesn't need a link");
    await expect(send("goqr")).rejects.toThrow("type a link");
  });

  test("refuses bad links", async () => {
    const { start } = await setUp();
    await expect(start(ANNA, "goqr", "nonsense")).rejects.toThrow("web address");
  });
});
