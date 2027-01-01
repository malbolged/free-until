import { expect, test } from "vitest";
import { CATALOG } from "../../convex/lib/catalog";
import { commandIn, tapToFollow } from "../../convex/lib/command";
import { COMMANDS, jobList, reply } from "../../convex/lib/reply";

const SITE = "https://site.example";
const told = (slug: string) => ({
  slug,
  name: slug,
  job: "Make a QR code",
  verdict: { stamp: "FREE" as const, step: null, rule: "", because: "Nothing was asked for." },
  ranAt: 0,
  press: ["Download"],
});
const answer = (...slugs: string[]) => ({
  kind: "tools" as const,
  slugs,
  title: null,
  receipts: slugs.map(told),
});

test("a command to tap leads back to the same tool, for every tool we have", () => {
  for (const { slug } of CATALOG.flatMap(({ tools }) => tools)) {
    const command = tapToFollow(slug);
    if (!command) continue;
    expect(command).toMatch(/^\/[a-z0-9_]{1,32}$/);
    expect(commandIn(command)).toEqual({ kind: "follow-slug", slug });
  }
  expect(tapToFollow("a-tool-with-a-really-long-name-here")).toBeNull();
});

test("one tool can be followed with a tap, a list can't", () => {
  expect(reply(answer("qr-io"), SITE)).toContain("Tap /follow_qr_io");
  expect(reply(answer("qr-io", "goqr"), SITE)).not.toContain("Tap ");
});

test("a tool we never tried comes with a way to ask for it", () => {
  const unseen = { kind: "unseen" as const, host: "new.example", title: null, receipts: [] };
  expect(reply(unseen, SITE)).toContain("https://site.example/suggest?site=new.example");
});

test("the list of jobs leaves out the ones without results", () => {
  const text = jobList(
    [
      { title: "Make a QR code", free: 3, tools: 5 },
      { title: "Cook dinner", free: 0, tools: 0 },
    ],
    SITE,
  );
  expect(text).toContain("Make a QR code: 3 of 5 really free");
  expect(text).not.toContain("dinner");
});

test("Telegram accepts the names in the menu", () => {
  for (const { command, description } of COMMANDS) {
    expect(command).toMatch(/^[a-z0-9_]{1,32}$/);
    expect(description.length).toBeLessThanOrEqual(256);
  }
});
