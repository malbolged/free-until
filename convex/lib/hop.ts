export type Hop = "working" | "elsewhere" | "gone" | "unclear";

/** What a short link did when we followed it one step. Our own network trouble proves nothing. */
export function readHop(status: number, location: string | null, leadsTo: string): Hop {
  if (status >= 300 && status < 400 && location) {
    return location === leadsTo ? "working" : "elsewhere";
  }
  if (status === 200) return "elsewhere";
  return status === 404 || status === 410 ? "gone" : "unclear";
}

export type Ending = "running" | "stopped" | "outlived";

/** Like a stamp, the end of the clock needs two checks that agree. */
export function endingOf(checks: { at: number; result: Hop }[], endsAt: number): Ending {
  const clear = checks.filter((check) => check.result !== "unclear").sort((a, b) => b.at - a.at);
  const [last, before] = clear;
  if (!last || !before) return "running";
  if (last.result !== "working" && before.result !== "working") return "stopped";
  const late = last.result === "working" && before.result === "working" && before.at >= endsAt;
  return late ? "outlived" : "running";
}
