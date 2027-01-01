import { register } from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { api, internal } from "../convex/_generated/api";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.ts");

async function setUp() {
  const t = convexTest(schema, modules);
  register(t);
  await t.mutation(internal.runs.syncCatalog, {});
  const wish = (link: string, job = "qr") => t.mutation(api.wishes.send, { link, job });
  return { t, wish };
}

test("a wish keeps the website, never the rest of the link", async () => {
  const { t, wish } = await setUp();
  expect(await wish("https://www.New-Tool.example/me?email=a@b.c")).toMatchObject({
    kind: "saved",
    host: "new-tool.example",
  });
  await wish("new-tool.example");
  const open = await t.query(internal.wishes.open, {});
  expect(open).toMatchObject([{ host: "new-tool.example", asked: 2 }]);
  expect(JSON.stringify(open)).not.toContain("email");
  // Nobody has read it yet, so the public list stays empty.
  expect(await t.query(api.wishes.answered, {})).toEqual([]);
});

test("a tool we already test gets its receipt instead", async () => {
  const { wish } = await setUp();
  expect(await wish("goqr.me")).toMatchObject({ kind: "known", slug: "goqr" });
  expect(await wish("goqr.me", "invoice")).toMatchObject({ kind: "saved" });
});

test("addresses inside a network and odd links are refused", async () => {
  const { wish } = await setUp();
  for (const link of [
    "localhost",
    "http://127.0.0.1",
    "javascript:alert(1)",
    "a b",
    "http://[::1]",
  ])
    await expect(wish(link)).rejects.toThrow("web address");
  await expect(wish("new-tool.example", "cook dinner")).rejects.toThrow("job");
});

test("an answer is shown, and given to the next person who asks", async () => {
  const { t, wish } = await setUp();
  const why = "Its terms say robots are not welcome.";
  const settled = { host: "closed.example", job: "qr", answer: "refused" as const, why };
  await t.mutation(internal.wishes.settle, settled);
  expect(await wish("closed.example")).toEqual({ kind: "refused", host: "closed.example", why });
  expect(await t.query(api.wishes.answered, {})).toMatchObject([{ host: "closed.example", why }]);
});

test("a flood of wishes is stopped", async () => {
  const { wish } = await setUp();
  for (let n = 0; n < 30; n++) await wish(`tool-${n}.example`);
  await expect(wish("one-more.example")).rejects.toThrow("a lot of these");
});
