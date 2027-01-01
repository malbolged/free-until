import { convexTest } from "convex-test";
import { afterEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "../convex/_generated/api";
import { OUR_ASKS } from "../convex/lib/allowance";
import { CATALOG } from "../convex/lib/catalog";
import type { Stamp } from "../convex/lib/stamps";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.ts");

async function setUp() {
  const t = convexTest(schema, modules);
  await t.mutation(internal.runs.syncCatalog, {});
  const run = async (stamp: Stamp | null, dollars = 0.01, because = "Because.") => {
    const { runId } = await t.mutation(internal.runs.begin, { slug: "goqr" });
    await t.mutation(internal.runs.print, { runId, number: 1, text: "Opened", screenshot: null });
    const verdict = stamp && { stamp, step: null, rule: `rule-${stamp}`, because };
    const outcome = verdict && {
      robots: "allowed" as const,
      ended: "file",
      file: null,
      checks: [],
      verdict,
    };
    return await t.mutation(internal.runs.finish, { runId, dollars, outcome });
  };
  /** Runs goQR the way the daily check does, after giving it steps to repeat. */
  const repeat = async (stamp: Stamp) => {
    const opened = await t.mutation(internal.runs.begin, { slug: "goqr", again: true });
    const verdict = { stamp, step: null, rule: `rule-${stamp}`, because: "Because." };
    const outcome = { robots: "allowed" as const, ended: "file", file: null, checks: [], verdict };
    const { runId } = opened;
    const result = await t.mutation(internal.runs.finish, { runId, dollars: 0.01, outcome });
    return { repeated: "repeat" in opened, result };
  };
  const saveRoute = async () => {
    const tool = await t.query(internal.claims.tool, { slug: "goqr" });
    if (!tool) throw new Error("No tool");
    const move = { move: "click" as const, tag: "button", type: "", label: "Go", value: null };
    await t.mutation(internal.routes.save, { toolId: tool._id, moves: [move] });
  };
  const qr = async () => (await t.query(api.receipts.board)).find((job) => job.slug === "qr");
  return { t, run, repeat, saveRoute, qr };
}

describe("repeating known steps", () => {
  const ready = async () => {
    vi.useFakeTimers();
    const all = await setUp();
    await all.saveRoute();
    await all.run("FREE");
    await all.run("FREE");
    const verdicts = () => all.t.run((ctx) => ctx.db.query("verdicts").collect());
    const queued = () => all.t.run((ctx) => ctx.db.system.query("_scheduled_functions").collect());
    return { ...all, verdicts, queued };
  };
  afterEach(() => vi.useRealTimers());

  test("renews a public stamp when it ends the same way", async () => {
    const { repeat, verdicts, queued } = await ready();
    expect(await repeat("FREE")).toEqual({ repeated: true, result: "FREE" });
    expect((await verdicts()).at(-1)).toMatchObject({ stamp: "FREE", repeat: true });
    expect(await queued()).toEqual([]);
  });

  test("never changes a stamp, but asks for two fresh runs", async () => {
    const { repeat, verdicts, queued, qr } = await ready();
    expect(await repeat("WALL")).toEqual({ repeated: true, result: null });
    expect(await verdicts()).toHaveLength(1);
    expect((await qr())?.receipts[0]?.verdict.stamp).toBe("FREE");
    expect((await queued()).map(({ args }) => args)).toEqual([[{ slug: "goqr", more: 1 }]]);
  });

  test("does not count as one of the two runs behind a new stamp", async () => {
    const { repeat, run, verdicts } = await ready();
    await repeat("WALL");
    await run("WALL");
    expect((await verdicts()).map(({ stamp }) => stamp)).not.toContain("WALL");
  });

  test("needs two fresh runs from the last week", async () => {
    const { repeat } = await ready();
    vi.advanceTimersByTime(8 * 24 * 60 * 60 * 1000);
    expect((await repeat("FREE")).repeated).toBe(false);
  });

  test("needs a public stamp first", async () => {
    const { repeat, saveRoute } = await setUp();
    await saveRoute();
    expect((await repeat("FREE")).repeated).toBe(false);
  });
});

test("our own runs leave some of the AI allowance for visitors", async () => {
  const { t } = await setUp();
  const begin = () => t.mutation(internal.runs.begin, { slug: "goqr" });
  const { runId } = await begin();
  await t.mutation(internal.runs.finish, { runId, dollars: 0.01, outcome: null, asks: OUR_ASKS });
  await expect(begin()).rejects.toThrow("allowance");
  // The refused run must not stay behind as one that never ends.
  expect(await t.query(internal.runs.morning, {})).toMatchObject({ running: [], asks: OUR_ASKS });
  await t.run(async (ctx) => {
    await ctx.db.patch("runs", runId, { startedAt: Date.now() - 25 * 60 * 60 * 1000 });
  });
  await expect(begin()).resolves.toBeTruthy();
});

test("the morning review shows what waits, crashed and got stuck", async () => {
  const { t, run } = await setUp();
  await run(null);
  await run("COULDNT_TELL");
  await run("WALL");
  await run("WALL");
  const found = await t.query(internal.runs.morning, {});
  expect(found).toMatchObject({ crashed: ["goqr"], runs: 4, repeats: 0, running: [] });
  expect(found.waiting).toMatchObject([{ tool: "goqr", stamp: "WALL", steps: ["Opened"] }]);
  expect(found.stuck).toEqual(["goqr: Because."]);
});

describe("publishing a stamp", () => {
  test("one run is never enough", async () => {
    const { run, qr } = await setUp();
    expect(await run("FREE")).toBeNull();
    expect((await qr())?.receipts).toEqual([]);
  });

  test("two matching runs publish FREE, with its receipt lines", async () => {
    const { run, qr } = await setUp();
    await run("FREE");
    expect(await run("FREE")).toBe("FREE");
    const receipt = (await qr())?.receipts[0];
    expect(receipt?.verdict.stamp).toBe("FREE");
    expect(receipt).toMatchObject({ steps: 1, presses: 0, moment: null });
    // The steps themselves would be most of what a visitor downloads, so the list leaves them out.
    expect(receipt).not.toHaveProperty("lines");
  });

  test.each(["WALL", "FREE_BUT"] as const)("%s waits for review", async (stamp) => {
    const { t, run, qr } = await setUp();
    await run(stamp);
    await run(stamp);
    expect(await qr()).toMatchObject({ receipts: [], pending: 5 });
    expect(JSON.stringify(await qr())).not.toContain("goQR");

    const [verdict] = await t.query(internal.runs.waiting, {});
    if (!verdict) throw new Error("Nothing is waiting");
    await t.mutation(internal.runs.approve, { verdictId: verdict._id });
    expect((await qr())?.receipts[0]?.verdict.stamp).toBe(stamp);
  });

  test("a repeat of an approved wall publishes itself, but a new reason does not", async () => {
    const { t, run, qr } = await setUp();
    const wall = (because: string) => run("WALL", 0.01, because);
    for (const because of ["Pay.", "Pay."]) await wall(because);
    const [first] = await t.query(internal.runs.waiting, {});
    if (!first) throw new Error("Nothing is waiting");
    await t.mutation(internal.runs.approve, { verdictId: first._id });

    await wall("Pay.");
    expect(await t.query(internal.runs.waiting, {})).toEqual([]);
    expect((await qr())?.receipts).toHaveLength(1);

    await wall("Give us your card.");
    expect(await t.query(internal.runs.waiting, {})).toMatchObject([
      { because: "Give us your card.", published: false },
    ]);
  });

  test("two runs that disagree become COULDN'T TELL", async () => {
    const { run } = await setUp();
    await run("FREE");
    expect(await run("WALL")).toBe("COULDNT_TELL");
  });

  test("an old FREE comes down while a newer wall waits for review", async () => {
    const { run, qr } = await setUp();
    for (const stamp of ["FREE", "FREE", "WALL", "WALL"] as const) await run(stamp);
    expect(await qr()).toMatchObject({ receipts: [], pending: 5 });
  });

  test("a rejected wall stays private, and the old FREE comes back", async () => {
    const { t, run, qr } = await setUp();
    for (const stamp of ["FREE", "FREE", "WALL", "WALL"] as const) await run(stamp);
    const [wall] = await t.query(internal.runs.waiting, {});
    if (!wall) throw new Error("Nothing is waiting");
    await t.mutation(internal.runs.reject, { verdictId: wall._id, why: "Not in the photo." });

    expect(await t.query(internal.runs.waiting, {})).toEqual([]);
    expect((await qr())?.receipts[0]?.verdict.stamp).toBe("FREE");
  });

  test("a public stamp cannot be rejected", async () => {
    const { t, run } = await setUp();
    for (const stamp of ["WALL", "WALL"] as const) await run(stamp);
    const [wall] = await t.query(internal.runs.waiting, {});
    if (!wall) throw new Error("Nothing is waiting");
    await t.mutation(internal.runs.approve, { verdictId: wall._id });
    const reject = t.mutation(internal.runs.reject, { verdictId: wall._id, why: "Late." });
    await expect(reject).rejects.toThrow("Already published");
  });

  test("a crash is our fault and does not count", async () => {
    const { run } = await setUp();
    await run("FREE");
    expect(await run(null)).toBeNull();
    expect(await run("FREE")).toBe("FREE");
  });
});

describe("starting a run", () => {
  test("stops when the day's budget is used up", async () => {
    const { run } = await setUp();
    await run("FREE", 3);
    await expect(run("FREE")).rejects.toThrow("budget");
  });

  test("refuses hidden tools, forbidden tools and tools we never listed", async () => {
    const { t } = await setUp();
    const begin = (slug: string) => t.mutation(internal.runs.begin, { slug });
    await t.run(async (ctx) => {
      const tools = await ctx.db.query("tools").collect();
      const hidden = tools.find(({ slug }) => slug === "goqr");
      const forbidden = tools.find(({ slug }) => slug === "qrcode-monkey");
      if (!hidden || !forbidden) throw new Error("No tools");
      await ctx.db.patch("tools", hidden._id, { hidden: true });
      await ctx.db.insert("clearances", {
        toolId: forbidden._id,
        terms: "forbidden",
        termsUrl: null,
        checkedAt: Date.now(),
      });
    });
    await expect(begin("goqr")).rejects.toThrow("No such tool");
    await expect(begin("qrcode-monkey")).rejects.toThrow("Not cleared");
    await expect(begin("elsewhere")).rejects.toThrow("No such tool");
  });

  test("syncing the catalog twice adds nothing twice", async () => {
    const { t } = await setUp();
    await t.mutation(internal.runs.syncCatalog, {});
    expect(await t.run((ctx) => ctx.db.query("tools").collect())).toHaveLength(
      CATALOG.flatMap((job) => job.tools).length,
    );
  });
});
