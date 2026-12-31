import type { Stamp } from "./stamps";

type Past = { stamp: Stamp; step: number | null; at: number };
/** A stretch of time in which a tool kept the same stamp. */
export type Spell = Past & { from: number; times: number };

/** Turns a list of checks, newest first, into "free since then, checked so many times". */
export function spells(checks: readonly Past[]): Spell[] {
  const found: Spell[] = [];
  for (const check of checks) {
    const last = found.at(-1);
    // A wall that moved one step is the same wall.
    if (last?.stamp === check.stamp) {
      last.from = check.at;
      last.times += 1;
    } else {
      found.push({ ...check, from: check.at, times: 1 });
    }
  }
  return found;
}
