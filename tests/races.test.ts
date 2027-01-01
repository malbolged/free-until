import { register } from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { api, internal } from "../convex/_generated/api";
import type { Stamp } from "../convex/lib/stamps";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.ts");
const QR = ["goqr", "qrcode-monkey", "the-qr-code-generator", "qr-tiger", "qr-io"];
const [ANNA, BEN] = [crypto.randomUUID(), crypto.randomUUID()];

async function setUp() {
  const t = convexTest(schema, modules);
  register(t);
  await t.mutation(internal.runs.syncCatalog, {});
  const runTwice = async (slug: string, stamp: Stamp) => {
    for (let n = 0; n < 2; n++) {
      const { runId } = await t.mutation(internal.runs.begin, { slug });
      await t.mutation(internal.runs.print, { runId, number: 1, text: "Opened", screenshot: null });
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
  const approveAll = async () => {
    for (const { _id } of await t.query(internal.runs.waiting, {})) {
      await t.mutation(internal.runs.approve, { verdictId: _id });
    }
  };
  const latest = async (voter = ANNA) => {
    const race = await t.query(api.races.latest, { job: "qr", voter });
    // The list of races and the race itself must never disagree.
    const listed = (await t.query(api.races.list, {})).some(({ job }) => job === "qr");
    expect(listed).toBe(race !== null);
    return race;
  };
  const raceAll = async (last: Stamp) => {
    for (const slug of QR) await runTwice(slug, slug === "qr-io" ? last : "FREE");
  };
  const opened = async () => {
    const race = await latest();
    const [first, second] = race?.runners ?? [];
    if (!race || !first || !second) throw new Error("No race");
    return { raceId: race.id, first: first.toolId, second: second.toolId };
  };
  return { t, runTwice, approveAll, latest, raceAll, opened };
}

describe("opening a race", () => {
  test("waits until the bad stamps are approved", async () => {
    const { raceAll, latest, approveAll } = await setUp();
    await raceAll("WALL");
    expect(await latest()).toBeNull();
    await approveAll();
    expect(await latest()).toMatchObject({ job: "qr", bet: null });
    expect((await latest())?.runners).toHaveLength(5);
  });

  test("is pointless when every tool is free", async () => {
    const { raceAll, latest } = await setUp();
    await raceAll("FREE");
    expect(await latest()).toBeNull();
  });

  test("needs all runs from the same quarter of an hour", async () => {
    const { t, raceAll, latest, approveAll } = await setUp();
    await raceAll("WALL");
    await t.run(async (ctx) => {
      const first = (await ctx.db.query("tools").collect()).find(({ slug }) => slug === "goqr");
      const runs = await ctx.db.query("runs").collect();
      for (const run of runs.filter((run) => run.toolId === first?._id)) {
        await ctx.db.patch("runs", run._id, { startedAt: run.startedAt - 16 * 60_000 });
      }
    });
    await approveAll();
    expect(await latest()).toBeNull();
  });

  test("starts without a tool that had a bad day, but not with two", async () => {
    const { t, latest, approveAll, runTwice } = await setUp();
    const open = () => t.mutation(internal.races.open, { job: "qr" });
    await runTwice("goqr", "FREE");
    await runTwice("qr-io", "WALL");
    await approveAll();
    expect(await open()).toBeNull();
    await runTwice("qr-tiger", "FREE");
    expect(await latest()).toBeNull();
    await open();
    expect((await latest())?.runners).toHaveLength(3);
  });

  test("stays up while the same stamp waits again, and comes down for a different one", async () => {
    const { raceAll, latest, approveAll, runTwice } = await setUp();
    await raceAll("WALL");
    await approveAll();
    await runTwice("qr-io", "WALL");
    expect(await latest()).not.toBeNull();
    await runTwice("goqr", "WALL");
    expect(await latest()).toBeNull();
  });

  test("starts one new race, not five, when every tool is run again at once", async () => {
    const { t, raceAll, approveAll, latest } = await setUp();
    const races = () => t.run((ctx) => ctx.db.query("races").collect());
    await raceAll("WALL");
    await approveAll();
    const before = await latest();
    await raceAll("WALL");
    await approveAll();
    expect(await races()).toHaveLength(2);
    expect((await latest())?.id).not.toBe(before?.id);
  });

  test("comes down when one of its tools is hidden", async () => {
    const { t, raceAll, latest, approveAll, opened } = await setUp();
    await raceAll("WALL");
    await approveAll();
    const { first } = await opened();
    await t.run((ctx) => ctx.db.patch("tools", first, { hidden: true }));
    expect(await latest()).toBeNull();
  });
});

describe("betting", () => {
  test("one bet each, and the first one counts", async () => {
    const { t, raceAll, latest, approveAll, opened } = await setUp();
    await raceAll("WALL");
    await approveAll();
    const { raceId, first, second } = await opened();
    await t.mutation(api.races.bet, { raceId, voter: ANNA, toolId: first });
    await t.mutation(api.races.bet, { raceId, voter: ANNA, toolId: second });
    await t.mutation(api.races.bet, { raceId, voter: BEN, toolId: second });
    const race = await latest();
    expect(race?.bet).toBe(first);
    expect(race?.runners.map((runner) => runner.bets)).toEqual([1, 1, 0, 0, 0]);
  });

  test("refuses tools outside the race and made-up visitor ids", async () => {
    const { t, raceAll, approveAll, opened } = await setUp();
    await raceAll("WALL");
    await approveAll();
    const { raceId, first } = await opened();
    const outsider = await t.run(async (ctx) =>
      (await ctx.db.query("tools").collect()).find(({ slug }) => slug === "pixelcut"),
    );
    if (!outsider) throw new Error("No tools");
    const bet = (voter: string, toolId: typeof first) =>
      t.mutation(api.races.bet, { raceId, voter, toolId });
    await expect(bet(ANNA, outsider._id)).rejects.toThrow("not in this race");
    await expect(bet("me", first)).rejects.toThrow("Bad visitor id");
  });

  test("a flood of bets is stopped", async () => {
    const { t, raceAll, approveAll, opened } = await setUp();
    await raceAll("WALL");
    await approveAll();
    const { raceId, first } = await opened();
    const flood = async () => {
      for (let n = 0; n < 130; n++) {
        await t.mutation(api.races.bet, { raceId, voter: crypto.randomUUID(), toolId: first });
      }
    };
    await expect(flood()).rejects.toThrow("RateLimited");
  });
});
