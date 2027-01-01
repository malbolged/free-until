import { expect, test } from "vitest";
import { firstAnswer, inTurn, withSpare } from "../../convex/lib/first";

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

test("waits and asks again when the free plan says not so fast", async () => {
  let asked = 0;
  const ask = async () => {
    asked += 1;
    if (asked < 3) throw new Error("You exceeded your current quota");
    return "fine";
  };
  expect(await inTurn(ask, 5)).toBe("fine");
  expect(asked).toBe(3);
});

test("gives up after a few tries, and at once on any other error", async () => {
  let asked = 0;
  const fail = (why: string) => async () => {
    asked += 1;
    throw new Error(why);
  };
  await expect(inTurn(fail("429 too many requests"), 5)).rejects.toThrow("429");
  expect(asked).toBe(3);
  asked = 0;
  await expect(inTurn(fail("bad answer"), 5)).rejects.toThrow("bad answer");
  expect(asked).toBe(1);
});

test("the spare steps in when the allowance is gone, and stays for a while", async () => {
  const asked: string[] = [];
  const usual = async () => {
    asked.push("usual");
    throw new Error("You exceeded your current quota");
  };
  const spare = async () => {
    asked.push("spare");
    return "fine";
  };
  const choose = withSpare(30);
  expect(await choose(usual, spare)).toBe("fine");
  expect(await choose(usual, spare)).toBe("fine");
  expect(asked).toEqual(["usual", "spare", "spare"]);
  await after(40);
  await choose(usual, spare);
  expect(asked.slice(3)).toEqual(["usual", "spare"]);
});

test("without a spare, or with any other error, nothing is hidden", async () => {
  const fail = (why: string) => async (): Promise<string> => {
    throw new Error(why);
  };
  await expect(withSpare(30)(fail("quota"), null)).rejects.toThrow("quota");
  await expect(withSpare(30)(fail("broken"), async () => "fine")).rejects.toThrow("broken");
});
