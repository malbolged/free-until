import { existsSync } from "node:fs";
import { expect, test } from "vitest";
import { CATALOG } from "../../convex/lib/catalog";
import { shareLink, sharePages } from "../../convex/lib/sharing";

const SITE = "https://site.example";
const job = { slug: "qr", title: "Make a QR code", tools: [{ slug: "a", name: 'A "B" <C>' }] };

test("gives every job and tool its own preview", () => {
  const pages = sharePages([job], SITE);
  expect(pages.map(({ fileName }) => fileName)).toEqual(["share/job/qr.html", "share/tool/a.html"]);
  expect(pages[0]?.source).toContain('content="Make a QR code, for free?"');
  expect(pages[0]?.source).toContain("https://site.example/share/qr.png");
  expect(pages[1]?.source).toContain("https://site.example/share/tool/a.jpg");
  expect(pages[1]?.source).toContain("url=/tool/a");
  expect(shareLink("/tool/a")).toBe("/share/tool/a.html");
});

test("a name can't break out of the page", () => {
  const source = sharePages([job], SITE)[1]?.source;
  expect(source).toContain("A &quot;B&quot; &lt;C> really free?");
});

test("has a picture for every tool", () => {
  const slugs = CATALOG.flatMap(({ tools }) => tools.map((tool) => tool.slug));
  expect(slugs.filter((slug) => !existsSync(`public/share/tool/${slug}.jpg`))).toEqual([]);
});

test.each(CATALOG.map(({ slug }) => slug))("has a picture for %s", (slug) => {
  expect(existsSync(`public/share/${slug}.png`)).toBe(true);
});
