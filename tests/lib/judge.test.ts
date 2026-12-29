import { describe, expect, test } from "vitest";
import { judge, settle } from "../../convex/lib/judge";
import type { RunFacts } from "../../convex/lib/stamps";

const clean: RunFacts = {
  robots: "allowed",
  botCheck: false,
  wall: null,
  fileReturned: true,
  checks: [{ id: "opens", result: "pass", detail: "Opens" }],
  limits: [],
};
const facts = (change: Partial<RunFacts>): RunFacts => ({ ...clean, ...change });
const wall = { demand: "email", quote: { text: "Enter your email to download", step: 6 } } as const;

describe("judge", () => {
  test("a working file with no strings is FREE", () => {
    expect(judge(clean).stamp).toBe("FREE");
  });

  test("a failed check is FREE BUT, and says what failed", () => {
    const checks = [
      { id: "opens", result: "pass", detail: "Opens" },
      { id: "destination", result: "fail", detail: "The code opens another site first" },
    ] as const;
    expect(judge(facts({ checks: [...checks] }))).toMatchObject({
      stamp: "FREE_BUT",
      rule: "check-destination",
      because: "The code opens another site first",
    });
  });

  test("a stated limit is FREE BUT, even when the file works today", () => {
    const verdict = judge(facts({ limits: [{ text: "Works for 7 days", step: 4 }] }));
    expect(verdict).toMatchObject({ stamp: "FREE_BUT", rule: "stated-limit", step: 4 });
  });

  test("a demand that blocks the file is a WALL at its step", () => {
    expect(judge(facts({ wall, fileReturned: false }))).toMatchObject({ stamp: "WALL", step: 6 });
  });

  test("a wall without words to quote is never published as a wall", () => {
    const silent = { demand: "email", quote: { text: "  ", step: 6 } } as const;
    expect(judge(facts({ wall: silent, fileReturned: false })).stamp).toBe("COULDNT_TELL");
  });

  test.each<[string, Partial<RunFacts>]>([
    ["no file and no reason", { fileReturned: false }],
    ["a wall and a file together", { wall }],
    ["a file nobody checked", { checks: [] }],
    ["a check with no answer", { checks: [{ id: "opens", result: "unknown", detail: "" }] }],
    ["unreadable robot rules", { robots: "unknown" }],
  ])("%s is COULDNT TELL", (_name, change) => {
    expect(judge(facts(change)).stamp).toBe("COULDNT_TELL");
  });

  test("robot refusals win over everything else", () => {
    expect(judge(facts({ robots: "refused", wall })).stamp).toBe("NO_ROBOTS");
    expect(judge(facts({ botCheck: true, fileReturned: false })).stamp).toBe("NO_ROBOTS");
  });
});

describe("settle", () => {
  const blocked = judge(facts({ wall, fileReturned: false }));

  test("two matching runs stand", () => {
    expect(settle(blocked, blocked).stamp).toBe("WALL");
  });

  test("two different answers become COULDNT TELL", () => {
    expect(settle(judge(clean), blocked)).toMatchObject({
      stamp: "COULDNT_TELL",
      rule: "runs-disagree",
    });
  });

  test("the same stamp for different reasons does not count as agreement", () => {
    const card = { demand: "card", quote: { text: "Add a card", step: 5 } } as const;
    expect(settle(blocked, judge(facts({ wall: card, fileReturned: false }))).stamp).toBe(
      "COULDNT_TELL",
    );
  });
});
