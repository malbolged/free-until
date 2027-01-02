import { expect, test } from "vitest";
import { CATALOG } from "../../convex/lib/catalog";
import { commandIn, tapToFollow } from "../../convex/lib/command";
import { COMMANDS, HELP, jobList, reply } from "../../convex/lib/reply";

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
  expect(reply(answer("qr-io", "goqr"), SITE)).not.toContain("Tap /");
});

test("a tool we never tried comes with a way to ask for it", () => {
  const unseen = { kind: "unseen" as const, host: "new.example", title: null, receipts: [] };
  expect(reply(unseen, SITE)).toContain("https://site.example/suggest?site=new.example");
});

test("the list of jobs leaves out the ones without results", () => {
  const text = jobList(
    [
      { slug: "qr", title: "Make a QR code", free: 3, tools: 5 },
      { slug: "cv", title: "Make a CV", free: 3, tools: 3 },
      { slug: "dinner", title: "Cook dinner", free: 0, tools: 0 },
    ],
    SITE,
  );
  expect(text).toContain("- [Make a QR code](https://site.example/job/qr): 3 of 5\n");
  expect(text).toContain("- [Make a CV](https://site.example/job/cv): all 3");
  expect(text).not.toContain("dinner");
});

test("Telegram accepts the names in the menu", () => {
  for (const { command, description } of COMMANDS) {
    expect(command).toMatch(/^[a-z0-9_]{1,32}$/);
    expect(description.length).toBeLessThanOrEqual(256);
  }
});

test("every job we have sits under a topic", () => {
  const jobs = CATALOG.map(({ slug, title }) => ({ slug, title, free: 1, tools: 2 }));
  expect(jobList(jobs, SITE)).not.toContain("**More**");
});

test("no message has a long paragraph", () => {
  const all = CATALOG.flatMap(({ tools }) => tools.map(({ slug }) => slug));
  const job = { ...answer(...all.slice(0, 9)), kind: "job" as const, job: "qr", title: "A job" };
  const jobs = CATALOG.map(({ slug, title }) => ({ slug, title, free: 1, tools: 2 }));
  const messages = [
    HELP,
    jobList(jobs, SITE),
    reply(job, SITE),
    reply(answer("qr-io"), SITE),
    reply(answer(...all.slice(0, 9)), SITE),
  ];
  for (const line of messages.flatMap((text) => text.split("\n"))) {
    const seen = line.replace(/\]\([^)]*\)/g, "]");
    expect(seen.length, line).toBeLessThanOrEqual(90);
  }
});

test("signs in a button's text don't format the message", () => {
  const odd = { ...told("qr-io"), press: ["[Save] *now*"] };
  const text = reply({ ...answer("qr-io"), receipts: [odd] }, SITE);
  expect(text).toContain("1. \\[Save\\] \\*now\\*");
});
