import { convexTest } from "convex-test";
import { expect, test, vi } from "vitest";
import { internal } from "../convex/_generated/api";
import { claimIn } from "../convex/lib/claim";
import schema from "../convex/schema";

test("picks the clearest promise, word for word", () => {
  const page = "# Free QR code generator\n\nMake codes for **free**, no sign-up required.\n\nHelp";
  expect(claimIn(page)).toBe("Make codes for free, no sign-up required.");
});

test("reads through links and pictures", () => {
  expect(claimIn("![logo](a.png) [Free PDF tools](/pdf) for everyone")).toBe(
    "Free PDF tools for everyone",
  );
});

test.each([
  "Feel free to contact our team",
  "The reader is on the Adobe site and it is completely free",
  "Compared to other free converters, this one is quick",
  "Start your free trial today",
  "Create a free account now",
  "Enjoy an ad-free experience",
  "Sign up for free in seconds",
  "The best tool in the world",
  "How to create a free QR code",
  "Is this PDF tool free?",
  "You can play the voice samples on this site without an account.",
  "10 free credits, no credit card",
  "Sign In Try Free",
])("does not twist “%s” into a promise", (line) => {
  expect(claimIn(line)).toBeNull();
});

test("keeps a line break inside a sentence as a space", () => {
  expect(claimIn("Free service for documents up to 200 pages or<br>100 MB.")).toBe(
    "Free service for documents up to 200 pages or 100 MB.",
  );
});

test("puts back a space that was lost before a number", () => {
  expect(claimIn("Free service for up to 200 pages or100 MB.")).toBe(
    "Free service for up to 200 pages or 100 MB.",
  );
});

test("a page that stops promising loses its old quote", async () => {
  const t = convexTest(schema, import.meta.glob("../convex/**/*.ts"));
  await t.mutation(internal.runs.syncCatalog, {});
  const tool = await t.query(internal.claims.tool, { slug: "goqr" });
  if (!tool) throw new Error("No tool");
  const claims = () => t.run((ctx) => ctx.db.query("claims").collect());
  const claim = { toolId: tool._id, url: tool.startUrl };
  await t.mutation(internal.claims.save, { ...claim, quote: "Free for everyone" });
  await t.mutation(internal.claims.save, { ...claim, quote: "Free of charge" });
  expect((await claims()).map(({ quote }) => quote)).toEqual(["Free of charge"]);
  await t.mutation(internal.claims.save, { ...claim, quote: null });
  expect(await claims()).toEqual([]);
});

test("a search only adds websites we don't know yet, once each", async () => {
  const t = convexTest(schema, import.meta.glob("../convex/**/*.ts"));
  await t.mutation(internal.runs.syncCatalog, {});
  const job = await t.query(internal.claims.job, { slug: "qr" });
  if (!job) throw new Error("No job");
  const page = (url: string) => ({ url, title: "A tool" });
  const pages = [
    page("https://www.goqr.me/about"),
    page("https://new.example/a"),
    page("https://www.new.example/b"),
  ];
  const save = () => t.mutation(internal.claims.saveFinds, { jobId: job._id, pages });
  expect(await save()).toEqual(["new.example"]);
  expect(await save()).toEqual([]);
});

test("reads every public promise again, spread out, and skips hidden tools", async () => {
  vi.useFakeTimers();
  vi.stubEnv("DAILY_RUNS", "on");
  const t = convexTest(schema, import.meta.glob("../convex/**/*.ts"));
  await t.mutation(internal.runs.syncCatalog, {});
  await t.mutation(internal.reports.hide, { slug: "goqr", hidden: true });
  await t.mutation(internal.claims.readAll, {});
  const queued = await t.run((ctx) => ctx.db.system.query("_scheduled_functions").collect());
  const slugs = queued.map(({ args }) => (args[0] as { slug: string }).slug);
  expect(slugs).toContain("qr-tiger");
  expect(slugs).not.toContain("goqr");
  expect(new Set(queued.map(({ scheduledTime }) => scheduledTime)).size).toBe(queued.length);
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

test("reads a row of ticks as separate promises", () => {
  expect(claimIn("✓10 free credits, no credit card✓Free, no sign-up✓Up to 96 MP output")).toBe(
    "Free, no sign-up",
  );
});

test("never quotes half a sentence", () => {
  const page =
    "No Registration Required: Use our tools without the need to\n\nFree online PDF tools";
  expect(claimIn(page)).toBe("Free online PDF tools");
});
