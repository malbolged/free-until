import { expect, test } from "vitest";
import { firstAnswer } from "../../convex/lib/first";

const after = (ms: number) => new Promise((done) => setTimeout(done, ms));

test("a quick answer means nobody else is asked", async () => {
  const asked: string[] = [];
  const answer = await firstAnswer(
    ["a", "b"],
    async (name) => {
      asked.push(name);
      return name;
    },
    20,
  );
  await after(40);
  expect(answer).toBe("a");
  expect(asked).toEqual(["a"]);
});

test("a stalled one is overtaken, then told to stop", async () => {
  let stopped = false;
  const answer = await firstAnswer(
    ["stalled", "quick"],
    async (name, stop) => {
      stop.addEventListener("abort", () => (stopped ||= name === "stalled"));
      if (name === "stalled") await after(500);
      return name;
    },
    20,
  );
  expect(answer).toBe("quick");
  expect(stopped).toBe(true);
});

test("a failure moves on at once, without waiting", async () => {
  const began = Date.now();
  const answer = await firstAnswer(
    ["broken", "fine"],
    async (name) => {
      if (name === "broken") throw new Error("no");
      return name;
    },
    5000,
  );
  expect(answer).toBe("fine");
  expect(Date.now() - began).toBeLessThan(1000);
});

test("fails only when every one has failed", async () => {
  const ask = async (name: string) => {
    throw new Error(`${name} failed`);
  };
  await expect(firstAnswer(["a", "b"], ask, 20)).rejects.toThrow("b failed");
});
