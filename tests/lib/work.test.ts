import { expect, test } from "vitest";
import { check, makersLine } from "../../convex/lib/check";
import { CATALOG } from "../../convex/lib/catalog";
import { understand } from "../../convex/lib/ask";
import { PHOTO, SMALL_PHOTO } from "../../convex/lib/photo";
import { SAMPLE_WORD_TEXT, SECOND_PDF_TEXT } from "../../convex/lib/samples";
import { SAID } from "../../convex/lib/voice";
import { expectedOf, SAMPLES } from "../../convex/lib/work";

const results = (checks: ReturnType<typeof check>) =>
  Object.fromEntries(checks.map((c) => [c.id, c.result]));

test("every job has a check, and words that find it", () => {
  for (const { slug, title, values } of CATALOG) {
    expect(expectedOf(slug, values).kind).toBeTruthy();
    expect(understand(title, [])).toEqual({ kind: "job", job: slug });
  }
}, 20_000);

test("every job that needs a file has one to carry", () => {
  for (const file of new Set(CATALOG.flatMap(({ file }) => file ?? []))) {
    for (const { buffer } of SAMPLES[file]()) expect(buffer.length).toBeGreaterThan(500);
  }
}, 20_000);

test("the photo to shrink is really heavy", () => {
  expect(SAMPLES["heavy-photo"]()[0]?.buffer.length).toBeGreaterThan(1_000_000);
});

test("a lighter photo must keep its size and have nothing on it", () => {
  const expected = expectedOf("shrink-photo", {});
  const good = { opened: true, ...PHOTO, painted: 0 };
  expect(results(check(good, 1000, expected))).toEqual({
    opens: "pass",
    lighter: "pass",
    size: "pass",
    clean: "pass",
  });
  expect(results(check(good, 9_000_000, expected))["lighter"]).toBe("fail");
  expect(results(check({ ...good, width: 600, height: 450 }, 1, expected))["size"]).toBe("fail");
  expect(results(check({ ...good, painted: 0.01 }, 1, expected))["clean"]).toBe("fail");
  expect(results(check({ ...good, painted: 0.9 }, 1, expected))["clean"]).toBe("unknown");
  expect(results(check({ ...good, painted: null }, 1, expected))["clean"]).toBe("unknown");
});

test("a bigger photo must really be bigger", () => {
  const expected = expectedOf("enlarge-photo", {});
  const sized = (zoom: number) => ({
    opened: true,
    width: SMALL_PHOTO.width * zoom,
    height: SMALL_PHOTO.height * zoom,
    painted: 0,
  });
  expect(results(check(sized(2), 1, expected))["bigger"]).toBe("pass");
  expect(results(check(sized(1.35), 1, expected))["bigger"]).toBe("fail");
});

test("a Word file must hold words we can edit", () => {
  const expected = expectedOf("pdf-to-word", {});
  const text = SAMPLE_WORD_TEXT;
  expect(results(check({ opened: true, text }, 1, expected))).toMatchObject({
    content: "pass",
    untouched: "pass",
  });
  expect(results(check({ opened: true, text: "" }, 1, expected))["content"]).toBe("fail");
  expect(results(check({ opened: true, text: "Free Until" }, 1, expected))["content"]).toBe(
    "unknown",
  );
  const marked = { opened: true, text: `${text} Converted by ToolName` };
  expect(results(check(marked, 1, expected))["untouched"]).toBe("fail");
});

test("the sound of a film must be whole and be ours", () => {
  const expected = expectedOf("video-to-mp3", {});
  const good = { opened: true, seconds: 6.05, notes: [440, 523, 659], loud: 0.6 };
  expect(results(check(good, 1, expected))).toEqual({
    opens: "pass",
    length: "pass",
    sound: "pass",
  });
  expect(results(check({ ...good, seconds: 3 }, 1, expected))["length"]).toBe("fail");
  expect(results(check({ ...good, loud: 0 }, 1, expected))["sound"]).toBe("fail");
  expect(results(check({ ...good, notes: [200, 523, 659] }, 1, expected))["sound"]).toBe("unknown");
});

test("a misheard word is not held against a voice, but an added advert is", () => {
  const text = "Good morning. The train to the seaside leaves at nine.";
  const expected = expectedOf("read-aloud", { text });
  const said = (heard: string) =>
    results(check({ opened: true, loud: 0.5, text: heard }, 1, expected));
  expect(said("Good morning, the train to the sea side leaves at nine")).toMatchObject({
    content: "pass",
    untouched: "pass",
  });
  expect(said("Good morning")["content"]).toBe("unknown");
  expect(said(`${text} This voice was made with ToolName, subscribe today`)["untouched"]).toBe(
    "fail",
  );
});

test("a picture of a page must be whole, clean and readable", () => {
  const expected = expectedOf("pdf-to-jpg", {});
  const good = { opened: true, width: 1240, height: 1754, print: 1, ink: 0 };
  const found = (facts: object) => results(check({ ...good, ...facts }, 1, expected));
  expect(Object.values(found({}))).toEqual(["pass", "pass", "pass", "pass"]);
  expect(found({ ink: 0.01 })["clean"]).toBe("fail");
  expect(found({ width: 300 })["size"]).toBe("fail");
  expect(found({ print: 0.5 })["content"]).toBe("unknown");
  expect(found({ print: null, ink: null })).toEqual({ opens: "pass", content: "unknown" });
});

test("a signed PDF is our letter, plus a signature, and nothing else", () => {
  const expected = expectedOf("sign-pdf", { signature: "Robin Sample" });
  const good = { opened: true, pages: 1, text: SAMPLE_WORD_TEXT, print: 1, ink: 0.004 };
  const found = (facts: object) => results(check({ ...good, ...facts }, 1, expected));
  expect(Object.values(found({}))).toEqual(["pass", "pass", "pass", "pass"]);
  expect(found({ text: `${SAMPLE_WORD_TEXT} Robin Sample` })["untouched"]).toBe("pass");
  expect(found({ text: `${SAMPLE_WORD_TEXT} Signed: 1 Jan 2027` })["untouched"]).toBe("pass");
  expect(found({ text: `${SAMPLE_WORD_TEXT} Signed with ToolName` })["untouched"]).toBe("fail");
  // We may have placed it badly ourselves, so this is never held against the tool.
  expect(found({ ink: 0 })["signed"]).toBe("unknown");
  expect(found({ pages: 2 })["content"]).toBe("unknown");
});

test("a logo holds our name and no other words", () => {
  const expected = expectedOf("logo", { name: "Lemon Bicycle" });
  const good = { opened: true, width: 1000, height: 400, seen: ["Bicycle", "LEMON"] };
  const found = (facts: object) => results(check({ ...good, ...facts }, 1, expected));
  expect(Object.values(found({}))).toEqual(["pass", "pass", "pass", "pass"]);
  expect(found({ seen: ["LemonBicycle"] })["content"]).toBe("pass");
  expect(found({ seen: ["Lemon Bicycle", "ToolName.com"] })["clean"]).toBe("fail");
  expect(found({ seen: ["Lernon Bicyc1e"] })).toMatchObject({
    content: "unknown",
    clean: "unknown",
  });
  expect(found({ width: 280, height: 120 })["size"]).toBe("fail");
});

test("a written recording may have a wrong word, but not half of it missing", () => {
  const expected = expectedOf("transcribe", {});
  const found = (text: string) => results(check({ opened: true, text }, 1, expected));
  expect(found(SAID.replace("loaves", "loafs"))).toEqual({
    opens: "pass",
    content: "pass",
    clean: "pass",
  });
  expect(found("Good morning. The bakery on the corner")["content"]).toBe("fail");
  expect(found("")["content"]).toBe("unknown");
  expect(found(`${SAID} Transcribed for free, made with ToolName`)["clean"]).toBe("fail");
});

test("spots a maker's own line, but not our words", () => {
  expect(makersLine("Robin Sample Created with ToolName.com page 1")).toContain("ToolName.com");
  expect(makersLine("Powered by ToolName")).toBe("Powered by ToolName");
  expect(makersLine(SAMPLE_WORD_TEXT)).toBeNull();
});

test("two PDFs must come back as one, in order, with nothing added", () => {
  const expected = expectedOf("merge-pdf", {});
  const each = [SAMPLE_WORD_TEXT, SECOND_PDF_TEXT];
  const good = { opened: true, each, ink: 0 };
  expect(results(check(good, 1, expected))).toEqual({
    opens: "pass",
    content: "pass",
    order: "pass",
    pages: "pass",
    untouched: "pass",
  });
  const swapped = { ...good, each: each.toReversed() };
  expect(results(check(swapped, 1, expected))["order"]).toBe("unknown");
  expect(results(check({ ...good, each: [each[0] ?? ""] }, 1, expected))["content"]).toBe(
    "unknown",
  );
  const notOurs = { ...good, each: ["Report 1, merge me", "Invoice 2"] };
  expect(results(check(notOurs, 1, expected))).toEqual({ opens: "pass", content: "unknown" });
  const advert = { ...good, each: [...each, "Merged by ToolName"] };
  expect(results(check(advert, 1, expected))).toMatchObject({ pages: "fail", untouched: "fail" });
  expect(results(check({ ...good, ink: 0.01 }, 1, expected))["untouched"]).toBe("fail");
});

test("an album must hold all our photos, with nothing over them", () => {
  const expected = expectedOf("photos-to-pdf", {});
  type Shown = [number, number] | null;
  const album = (shown: Shown[], text = " ") =>
    results(check({ opened: true, shown, text }, 1, expected));
  const good: Shown[] = [
    [0, 0],
    [1, 0.001],
    [2, 0],
  ];
  expect(album(good)).toEqual({ opens: "pass", content: "pass", clean: "pass" });
  expect(album(good.slice(0, 1))["content"]).toBe("unknown");
  expect(album([...good.slice(0, 2), [2, 0.007]])["clean"]).toBe("fail");
  expect(album([...good.slice(0, 2), null])).toMatchObject({
    content: "unknown",
    clean: "unknown",
  });
  expect(album([null], "Example album")).toEqual({ opens: "pass", content: "unknown" });
  expect(album(good, "Made with ToolName")["clean"]).toBe("fail");
});

test("a lighter film must stay whole and keep its sound", () => {
  const expected = expectedOf("shrink-video", {});
  const good = { opened: true, seconds: 6, frames: 60, sound: true, painted: 0 };
  expect(results(check(good, 70_000, expected))).toEqual({
    opens: "pass",
    lighter: "pass",
    length: "pass",
    sound: "pass",
    clean: "pass",
  });
  expect(results(check(good, 9_000_000, expected))["lighter"]).toBe("fail");
  const sent = expected.kind === "lighter-film" ? expected.bytes : 0;
  expect(results(check(good, sent - 100, expected))["lighter"]).toBe("fail");
  expect(results(check({ ...good, seconds: 3 }, 1, expected))["length"]).toBe("fail");
  expect(results(check({ ...good, sound: false }, 1, expected))["sound"]).toBe("fail");
  expect(results(check({ ...good, painted: 0.006 }, 1, expected))["clean"]).toBe("fail");
});

test("a GIF must move, and a logo on it counts", () => {
  const expected = expectedOf("video-to-gif", {});
  const good = { opened: true, seconds: 6, frames: 60, width: 240, height: 180, painted: 0 };
  expect(results(check(good, 1, expected))).toEqual({
    opens: "pass",
    moves: "pass",
    length: "pass",
    clean: "pass",
  });
  expect(results(check({ ...good, frames: 1 }, 1, expected))["moves"]).toBe("fail");
  expect(results(check({ ...good, seconds: 3 }, 1, expected))["length"]).toBe("unknown");
  expect(results(check({ ...good, painted: 0.006 }, 1, expected))["clean"]).toBe("fail");
  expect(results(check({ ...good, painted: null }, 1, expected))["clean"]).toBe("unknown");
});

test("an iPhone photo must become a real JPG of the same size", () => {
  const expected = expectedOf("heic-to-jpg", {});
  const good = { opened: true, jpeg: true, ...PHOTO, painted: 0 };
  expect(results(check(good, 1, expected))).toEqual({
    opens: "pass",
    format: "pass",
    size: "pass",
    clean: "pass",
  });
  expect(results(check({ ...good, jpeg: false }, 1, expected))["format"]).toBe("unknown");
  expect(results(check({ ...good, width: 600, height: 450 }, 1, expected))["size"]).toBe("fail");
});

test("when the page's own example comes back, nothing counts against the tool", () => {
  const photo = { opened: true, jpeg: true, width: 1280, height: 720, painted: null };
  const film = { opened: true, seconds: 2, frames: 1, sound: false, painted: 0.9 };
  for (const checks of [
    check(photo, 1, expectedOf("heic-to-jpg", {})),
    check(film, 9_000_000, expectedOf("shrink-video", {})),
    check(film, 1, expectedOf("video-to-gif", {})),
  ]) {
    expect(results(checks)).toEqual({ opens: "pass", clean: "unknown" });
  }
});
