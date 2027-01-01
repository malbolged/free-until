import { expect, test } from "vitest";
import type { Stamp } from "../convex/lib/stamps";
import { card, dayOf, type Days, raceOfTheDay, streak, untilNext } from "../src/days";
import { pickRounds, ROUNDS } from "../src/rounds";

const DAY = 86_400_000;
const NOON = Date.UTC(2027, 0, 2, 12);
const JOBS = ["qr", "cutout", "invoice", "read-aloud", "enlarge-photo"];

test("everyone gets the same race all day, and another one tomorrow", () => {
  for (let n = 0; n < 60; n += 1) {
    const day = NOON + n * DAY;
    const pick = raceOfTheDay(JOBS, day);
    expect(raceOfTheDay(JOBS.toReversed(), day + 11 * 3_600_000)).toBe(pick);
  }
  const picks = Array.from({ length: 60 }, (_, n) => raceOfTheDay(JOBS, NOON + n * DAY));
  expect(new Set(picks).size).toBe(JOBS.length);
  const repeats = picks.filter((pick, n) => n > 0 && pick === picks[n - 1]).length;
  expect(repeats).toBeLessThan(12);
});

test("with one race or none, there is nothing to choose", () => {
  expect(raceOfTheDay(["qr"], NOON)).toBe("qr");
  expect(raceOfTheDay([], NOON)).toBeUndefined();
});

test("a missed day ends the streak, but today may still be open", () => {
  const days: Days = {
    [dayOf(NOON - DAY)]: "right",
    [dayOf(NOON - 2 * DAY)]: "wrong",
    [dayOf(NOON - 4 * DAY)]: "right",
  };
  expect(streak(days, NOON)).toBe(2);
  expect(streak({ ...days, [dayOf(NOON)]: "right" }, NOON)).toBe(3);
  expect(streak(days, NOON + DAY)).toBe(0);
});

test("the card shows how you did, oldest day first", () => {
  const days: Days = { [dayOf(NOON - DAY)]: "wrong", [dayOf(NOON)]: "right" };
  expect(card("Make a QR code", days, NOON, "https://x.test")).toBe(
    "Free Until, race of the day: Make a QR code\n🟥🟩 2 days in a row\nhttps://x.test",
  );
});

test("says how long until the next race", () => {
  expect(untilNext(NOON)).toBe("12 hours");
  expect(untilNext(Date.UTC(2027, 0, 2, 23, 59))).toBe("1 minute");
});

test("a game is half free and half not, and never shows a photo twice", () => {
  const some = (stamp: Stamp, count: number) =>
    Array.from({ length: count }, (_, n) => ({
      slug: stamp + n,
      verdict: { stamp, step: null, rule: "", because: "" },
      moment: { photo: "x" },
    }));
  const rounds = pickRounds([...some("FREE", 70), ...some("WALL", 8), ...some("COULDNT_TELL", 9)]);
  expect(new Set(rounds.map(({ slug }) => slug)).size).toBe(ROUNDS);
  expect(rounds.filter(({ verdict }) => verdict.stamp === "WALL")).toHaveLength(ROUNDS / 2);
  expect(rounds.some(({ verdict }) => verdict.stamp === "COULDNT_TELL")).toBe(false);
  expect(pickRounds(some("FREE", 1).map((one) => ({ ...one, moment: null })))).toEqual([]);
});
