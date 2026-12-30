import { describe, expect, test } from "vitest";
import { check, type Expected } from "../convex/daytona";

const results = (checks: ReturnType<typeof check>) =>
  Object.fromEntries(checks.map((c) => [c.id, c.result]));

describe("QR codes", () => {
  const expected: Expected = { kind: "qr", link: "https://example.com/invite" };
  test("the typed link passes, with or without a last slash", () => {
    for (const code of ["https://example.com/invite", "https://example.com/invite/"]) {
      expect(results(check({ opened: true, code }, 1, expected))["destination"]).toBe("pass");
    }
  });
  test("a middleman link fails and is named", () => {
    const [, destination] = check({ opened: true, code: "https://go.example/abc" }, 1, expected);
    expect(destination).toMatchObject({ result: "fail" });
    expect(destination?.detail).toContain("https://go.example/abc");
  });
  test("a logo over the code fails, a clean code passes, and no measurement says nothing", () => {
    const code = "https://example.com/invite";
    const clean = (mixed: number | null) =>
      results(check({ opened: true, code, mixed }, 1, expected))["clean"];
    expect(clean(21)).toBe("fail");
    expect(clean(0)).toBe("pass");
    expect(clean(null)).toBeUndefined();
  });
  test("a code we cannot read is our problem, not the tool's", () => {
    expect(results(check({ opened: true, code: "" }, 1, expected))["destination"]).toBe("unknown");
    expect(results(check({ opened: false }, 1, expected))).toEqual({ opens: "unknown" });
  });
});

describe("smaller PDFs", () => {
  const expected: Expected = {
    kind: "smaller-pdf",
    bytes: 1000,
    pages: 3,
    text: "Sample page 1 2 3",
  };
  const good = { opened: true, pages: 3, text: "Sample page 1 Sample page 2 Sample page 3" };
  test("smaller, complete and untouched passes", () => {
    expect(Object.values(results(check(good, 400, expected)))).toEqual([
      "pass",
      "pass",
      "pass",
      "pass",
    ]);
  });
  test("bigger, cut short or stamped files each fail their own check", () => {
    expect(results(check(good, 1000, expected))["smaller"]).toBe("fail");
    expect(results(check({ ...good, pages: 1 }, 400, expected))["pages"]).toBe("fail");
    const stamped = { ...good, text: `${good.text} Made with ToolName` };
    expect(results(check(stamped, 400, expected))["untouched"]).toBe("fail");
  });
});

test("a document must hold what we typed", () => {
  const expected: Expected = { kind: "document", words: ["Sample Studio", "Sample Client"] };
  expect(
    results(check({ opened: true, text: "SAMPLE STUDIO to Sample Client" }, 1, expected))[
      "content"
    ],
  ).toBe("pass");
  expect(results(check({ opened: true, text: "Sample Studio" }, 1, expected))["content"]).toBe(
    "unknown",
  );
});
