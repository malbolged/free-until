import { describe, expect, test } from "vitest";
import { understand } from "../../convex/lib/ask";
import { CATALOG } from "../../convex/lib/catalog";
import { domainOf, ownsTool } from "../../convex/lib/owner";
import { HELP, reply } from "../../convex/lib/reply";

/** A fixed part of our list, so that adding a tool never changes these answers. */
const SLUGS =
  "qr-tiger qrcode-monkey the-qr-code-generator qr-io pixelcut bigpdf cloudconvert-word cloudconvert";
const TOOLS = CATALOG.flatMap(({ slug: job, tools }) =>
  tools.map((tool) => ({ ...tool, job })),
).filter(({ slug }) => SLUGS.split(" ").includes(slug));
const ask = (text: string) => understand(text, TOOLS);

describe("understanding a question", () => {
  test.each([
    ["is QR Tiger free?", ["qr-tiger"]],
    ["Is QR Code Monkey really free?", ["qrcode-monkey"]],
    ["the qr code generator", ["the-qr-code-generator"]],
    ["https://www.pixelcut.ai/pricing", ["pixelcut"]],
    ["what about qr.io?", ["qr-io"]],
    ["11zon.com", ["bigpdf"]],
    ["cloudconvert", ["cloudconvert-word", "cloudconvert"]],
    ["cloudconvert for a word file", ["cloudconvert-word"]],
  ])("%s", (text, slugs) => {
    expect(ask(text)).toEqual({ kind: "tools", slugs });
  });

  test.each([
    ["I need to turn a Word file into a PDF.", "word-to-pdf"],
    ["make my PDF smaller", "shrink-pdf"],
    ["a Q R code for my wedding", "qr"],
    ["remove the background from a photo", "cutout"],
    ["I have to send an invoice", "invoice"],
    ["I need a résumé for a job", "cv"],
    ["put my signature on a PDF", "sign-pdf"],
    ["make a logo for my shop", "logo"],
    ["PDF to JPG", "pdf-to-jpg"],
    ["merge two PDF files", "merge-pdf"],
    ["combine PDFs", "merge-pdf"],
    ["jpg to pdf", "photos-to-pdf"],
    ["pictures into a PDF", "photos-to-pdf"],
    ["my video is too big for an email", "shrink-video"],
    ["compress mp4", "shrink-video"],
    ["mp4 to gif", "video-to-gif"],
    ["open a HEIC file", "heic-to-jpg"],
    ["iPhone photo to jpg", "heic-to-jpg"],
    ["write down what was said in a meeting", "transcribe"],
    ["edit a PDF without sign up", "pdf-to-word"],
  ])("%s", (text, job) => {
    expect(ask(text)).toEqual({ kind: "job", job });
  });

  test("says so when we never tried a site, or don't do the job", () => {
    expect(ask("is ilovepdf.com free")).toEqual({ kind: "unseen", host: "ilovepdf.com" });
    expect(ask("notpixelcut.ai")).not.toMatchObject({ slugs: ["pixelcut"] });
    for (const text of ["", "hello", "make me a sandwich"]) {
      expect(ask(text)).toEqual({ kind: "lost" });
    }
  });
});

describe("a chat reply", () => {
  const wall = { stamp: "WALL", step: 6, rule: "wall-email", because: "“By email”" } as const;
  const tiger = {
    slug: "qr-tiger",
    name: "QR Tiger",
    verdict: wall,
    job: "Make a QR code",
    ranAt: Date.UTC(2026, 11, 31),
    press: [],
  };

  test("names the stamp, the demand and the day", () => {
    const text = reply(
      { kind: "tools", slugs: ["qr-tiger"], title: null, receipts: [tiger] },
      "https://x.test",
    );
    expect(text).toBe(
      [
        "🧱 **QR Tiger: WALL AT STEP 6**\nMake a QR code",
        "It asked for: **your email**\n“By email”",
        "[See the receipt](https://x.test/tool/qr-tiger), checked 31 December",
        "Tap /follow_qr_tiger and I’ll write to you when this changes.",
      ].join("\n\n"),
    );
  });

  test("never calls a tool free when nothing is", () => {
    const text = reply({ kind: "job", job: "qr", title: "Make a QR code", receipts: [tiger] }, "");
    expect(text).toContain("Nothing we tried is free all the way yet.");
    expect(reply({ kind: "lost", title: null, receipts: [] }, "")).toBe(HELP);
  });
});

describe("who may speak for a tool", () => {
  test.each([
    ["qr.io", "https://qr.io/", true],
    ["11zon.com", "https://bigpdf.11zon.com/en/", true],
    ["pixelcut.ai", "https://www.pixelcut.ai/background-remover", true],
    ["notqr.io", "https://qr.io/", false],
    ["qr.io.evil.com", "https://qr.io/", false],
    ["mail.qr.io", "https://qr.io/", false],
    ["gmail.com", "https://qr.io/", false],
    ["io", "https://qr.io/", false],
  ])("%s on %s: %s", (domain, startUrl, owns) => {
    expect(ownsTool(domain, startUrl)).toBe(owns);
  });

  test("reads the domain of one plain address only", () => {
    expect(domainOf("Jo@QR.io")).toBe("qr.io");
    for (const email of ["", "jo", "@qr.io", "a@b@qr.io"]) expect(domainOf(email)).toBeNull();
  });
});

test("the same words in another order are another job", () => {
  const jobs = {
    "turn a PDF into Word": "pdf-to-word",
    "I need to edit a PDF": "pdf-to-word",
    "turn a Word file into a PDF": "word-to-pdf",
    "get the music out of a video": "video-to-mp3",
    "read this text out loud": "read-aloud",
    "my picture is too big to email": "shrink-photo",
    "make a small photo bigger": "enlarge-photo",
    "remove the background of a small photo": "cutout",
  };
  for (const [text, job] of Object.entries(jobs)) {
    expect(understand(text, [])).toEqual({ kind: "job", job });
  }
});

test("a tool with several results says which job each one is for", () => {
  const verdict = { stamp: "FREE", step: null, rule: "all-checks-passed", because: "It works." };
  const told = (job: string) =>
    ({
      slug: job,
      name: "Many",
      job,
      ranAt: 0,
      press: [],
      verdict: { ...verdict, stamp: "FREE" },
    }) as const;
  const both = reply(
    {
      kind: "tools",
      slugs: [],
      title: null,
      receipts: [told("Shrink a PDF"), told("Make a QR code")],
    },
    "",
  );
  expect(both).toContain("[Shrink a PDF](/tool/Shrink a PDF): free");
  expect(both).toContain("[Make a QR code](/tool/Make a QR code): free");
});

test("a name without its ending is enough, when nothing else is said", () => {
  const tool = (slug: string, name: string, job: string) => ({
    slug,
    name,
    job,
    startUrl: `https://${name}`,
  });
  const known = [
    tool("goqr", "goQR.me", "qr"),
    tool("qr-io", "QR.io", "qr"),
    tool("removal-ai", "Removal.ai", "cutout"),
  ];
  for (const text of ["goqr", "goQR", "Is goQR really free?"]) {
    expect(understand(text, known)).toEqual({ kind: "tools", slugs: ["goqr"] });
  }
  expect(understand("qr", known)).toEqual({ kind: "job", job: "qr" });
  expect(understand("hair removal at home", known)).toEqual({ kind: "lost" });
});

test("the title of a job always means the whole job", () => {
  const known = CATALOG.flatMap(({ slug: job, tools }) => tools.map((tool) => ({ ...tool, job })));
  for (const { slug, title } of CATALOG) {
    expect(understand(title, known), title).toEqual({ kind: "job", job: slug });
  }
  expect(understand("compress jpeg", known)).toEqual({ kind: "job", job: "shrink-photo" });
  expect(understand("is VideoSmaller free", known)).toEqual({
    kind: "tools",
    slugs: ["videosmaller"],
  });
});
