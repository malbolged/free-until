import { register } from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import { describe, expect, test, vi } from "vitest";
import { api, internal } from "../convex/_generated/api";
import { check } from "../convex/lib/check";
import type { Stamp } from "../convex/lib/stamps";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.ts");

async function setUp() {
  const t = convexTest(schema, modules);
  register(t);
  await t.mutation(internal.runs.syncCatalog, {});
  const run = async (stamp: Stamp) => {
    const { runId } = await t.mutation(internal.runs.begin, { slug: "goqr" });
    const verdict = { stamp, step: null, rule: `rule-${stamp}`, because: "Because." };
    const outcome = { robots: "allowed" as const, ended: "file", file: null, checks: [], verdict };
    await t.mutation(internal.runs.finish, { runId, dollars: 0.01, outcome });
  };
  return { t, run, page: () => t.query(api.receipts.tool, { slug: "goqr" }) };
}

describe("a tool's own page", () => {
  test("shows nothing until a stamp is public", async () => {
    const { run, page } = await setUp();
    expect(await page()).toBeNull();
    await run("FREE");
    await run("FREE");
    expect(await page()).toMatchObject({ job: { slug: "qr" }, history: [{ stamp: "FREE" }] });
  });

  test("keeps the last stamp when our robot has a bad day", async () => {
    const { t, run, page } = await setUp();
    for (const stamp of ["FREE", "FREE", "COULDNT_TELL", "COULDNT_TELL"] as const) await run(stamp);
    expect((await page())?.receipt.verdict.stamp).toBe("FREE");
    expect(await t.query(internal.runs.waiting, {})).toEqual([]);
  });

  test("never mentions a bad stamp that waits for review", async () => {
    const { run, page } = await setUp();
    for (const stamp of ["FREE", "FREE", "WALL", "WALL"] as const) await run(stamp);
    expect(await page()).toBeNull();
  });
});

test("a badge follows the public stamp, and only known tools have one", async () => {
  const { t, run } = await setUp();
  const fetched = async (path: string) => {
    const response = await t.fetch(path);
    return { status: response.status, body: await response.text() };
  };
  expect((await fetched("/badge/goqr.svg")).body).toContain("Being checked");
  await run("FREE");
  await run("FREE");
  const shown = await t.fetch("/badge/goqr.svg");
  expect(shown.headers.get("content-type")).toBe("image/svg+xml");
  expect(await shown.text()).toContain("Free Until: Free, ");
  for (const stamp of ["WALL", "WALL"] as const) await run(stamp);
  expect((await fetched("/badge/goqr.svg")).body).toContain("Being checked");
  expect((await fetched("/badge/no-such-tool.svg")).status).toBe(404);
  expect((await fetched("/badge/goqr")).status).toBe(404);
});

test("a tool that left the list is hidden and can't be run", async () => {
  const { t } = await setUp();
  const id = await t.run(async (ctx) => {
    const tool = await ctx.db.query("tools").first();
    if (!tool) throw new Error("No tools");
    const { jobId, name, startUrl, approvedHosts, hidden } = tool;
    const old = { jobId, name, startUrl, approvedHosts, hidden, slug: "left-the-list" };
    return await ctx.db.insert("tools", old);
  });
  await t.mutation(internal.runs.syncCatalog, {});
  expect(await t.run((ctx) => ctx.db.get("tools", id))).toMatchObject({ hidden: true });
  await expect(t.mutation(internal.runs.begin, { slug: "left-the-list" })).rejects.toThrow();
});

test("a report is kept for us, and silly ones are refused", async () => {
  vi.useFakeTimers();
  const { t } = await setUp();
  const send = (text: string, slug = "goqr") => t.mutation(api.reports.send, { slug, text });
  await expect(send("no")).rejects.toThrow("a little more");
  await expect(send("x".repeat(1001))).rejects.toThrow("too long");
  await expect(send("This is wrong because", "nobody")).rejects.toThrow("don't know");
  await send("It gave me the file with no account.");
  expect(await t.query(internal.reports.open, {})).toMatchObject([{ handled: false }]);
  vi.useRealTimers();
});

test("a Word file keeps its words, and gains none", () => {
  const expected = { kind: "same-text" as const, text: "Dear reader, this survived." };
  const results = (text: string) =>
    check({ opened: true, pages: 1, text }, 100, expected).map(({ result }) => result);
  expect(results("Dear reader, this survived.")).toEqual(["pass", "pass", "pass"]);
  expect(results("Dear reader")).toEqual(["pass", "unknown", "pass"]);
  expect(results("Dear reader, this survived. Made with Converter")).toEqual([
    "pass",
    "pass",
    "fail",
  ]);
});

test("anyone can read the public stamps, and only those", async () => {
  const { t, run } = await setUp();
  const read = async () => {
    const response = await t.fetch("/stamps.json");
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    return ((await response.json()) as { stamps: object[] }).stamps;
  };
  for (const stamp of ["WALL", "WALL"] as const) await run(stamp);
  expect(await read()).toEqual([]);
  for (const stamp of ["FREE", "FREE"] as const) await run(stamp);
  expect(await read()).toMatchObject([{ tool: "goQR.me", stamp: "FREE", job: "Make a QR code" }]);
});
