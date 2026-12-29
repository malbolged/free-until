import type { RunFacts, Verdict } from "./stamps";

/**
 * Turns the facts of one run into a stamp. No AI is involved.
 *
 * The order matters. Anything we cannot prove falls through to COULDNT_TELL.
 */
export function judge(facts: RunFacts): Verdict {
  if (facts.robots === "refused") {
    return verdict("NO_ROBOTS", "robots-refused", "The site asks robots to stay out, so we did.");
  }
  if (facts.robots === "unknown") {
    return verdict("COULDNT_TELL", "robots-unknown", "We could not read the site's robot rules.");
  }
  if (facts.botCheck) {
    return verdict(
      "NO_ROBOTS",
      "bot-check",
      "The site checks for robots. We do not get past those.",
    );
  }

  // A file and a wall in the same run contradict each other.
  if (facts.wall && facts.fileReturned) {
    return verdict("COULDNT_TELL", "conflict", "We saw a demand, but a file came back too.");
  }
  if (facts.wall) {
    const { demand, quote } = facts.wall;
    if (!quote.text.trim()) {
      return verdict(
        "COULDNT_TELL",
        "wall-unquoted",
        "Something stopped us, but we have no words to show.",
      );
    }
    return verdict("WALL", `wall-${demand}`, `“${quote.text.trim()}”`, quote.step);
  }
  if (!facts.fileReturned) {
    return verdict("COULDNT_TELL", "no-file", "No file came back, and nothing said why.");
  }

  const failed = facts.checks.find((check) => check.result === "fail");
  if (failed) return verdict("FREE_BUT", `check-${failed.id}`, failed.detail);

  const limit = facts.limits.find((quote) => quote.text.trim());
  if (limit) return verdict("FREE_BUT", "stated-limit", `“${limit.text.trim()}”`, limit.step);

  if (facts.checks.length === 0 || facts.checks.some((check) => check.result === "unknown")) {
    return verdict(
      "COULDNT_TELL",
      "unchecked-file",
      "A file came back, but we could not check it fully.",
    );
  }
  return verdict(
    "FREE",
    "all-checks-passed",
    "The file came back, it works, and nothing was asked for.",
  );
}

function verdict(
  stamp: Verdict["stamp"],
  rule: string,
  because: string,
  step: number | null = null,
): Verdict {
  return { stamp, rule, because, step };
}

/**
 * Two runs must agree before anything is published. One bad run could be our own mistake.
 */
export function settle(first: Verdict, second: Verdict): Verdict {
  if (first.stamp === second.stamp && first.rule === second.rule) return second;
  return verdict("COULDNT_TELL", "runs-disagree", "We ran it twice and got two different answers.");
}
