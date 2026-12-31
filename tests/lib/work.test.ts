import { expect, test } from "vitest";
import { check } from "../../convex/daytona";
import { CATALOG } from "../../convex/lib/catalog";
import { understand } from "../../convex/lib/ask";
import { PHOTO, SMALL_PHOTO } from "../../convex/lib/photo";
import { SAMPLE_WORD_TEXT } from "../../convex/lib/samples";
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
    expect(SAMPLES[file]().buffer.length).toBeGreaterThan(500);
  }
}, 20_000);

test("the photo to shrink is really heavy", () => {
  expect(SAMPLES["heavy-photo"]().buffer.length).toBeGreaterThan(1_000_000);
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
