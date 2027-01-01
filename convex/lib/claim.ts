const NO_SIGN_UP =
  /\b(no|without)( any| an?)? (sign[- ]?(up|in)|registration|register(ing)?|log ?in|account)\b/i;
/** "Free" that means something else: "feel free", "ad-free", "free trial", "sign up for free". */
const OTHER_FREE =
  /feel free|\w-free|free (trial|plan|account)|sign (up|in)|log in|try free|pricing|[$€£]\d/i;

/** Pages also praise a free reader or run down their rivals. That is not a promise about themselves. */
const OTHERS = /\badobe\b|\bacrobat\b|\bother free\b/i;
/** Listening to a sample for free is not the job done for free. */
const ONLY_A_TASTE = /\b(voice samples?|previews?|demos?|credits)\b/i;

/** Headings such as "How to make a free code" promise nothing. */
const QUESTION = /^(how|what|why|when|which|can|is|are|do|does)\b|\?$/i;

/** The rest of the sentence is on the next line, so quoting this one would cut it off. */
const CUT_OFF =
  /[,\u2013\u2014-]$|\b(a|an|the|to|of|for|with|without|and|or|in|on|your|our|is|are)$/i;

/** Picks the clearest promise on a page, word for word. Null when the page makes none. */
export function claimIn(markdown: string): string | null {
  const lines = markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<br\s*\/?>|\\\n/gi, " ")
    .replace(/[*`\\]+|\b_+|_+\b/g, "")
    .replace(/[#>|]+/g, " ")
    // Turning a page into text can lose the space before a number: "200 pages or100 MB".
    .replace(/\b(or|and|to)(?=\d)/gi, "$1 ")
    .split(/\n+|[✓✔•]+|(?<=[.!?])\s+/)
    .map((line) =>
      line
        .replace(/\s+/g, " ")
        .replace(/^ ?[-–•+] /, "")
        .trim(),
    )
    .filter((line) => line.length >= 12 && line.length <= 110);

  let best: { line: string; score: number } | null = null;
  for (const line of lines) {
    const open = NO_SIGN_UP.test(line);
    if (
      QUESTION.test(line) ||
      CUT_OFF.test(line) ||
      OTHERS.test(line) ||
      ONLY_A_TASTE.test(line) ||
      OTHER_FREE.test(line.replace(NO_SIGN_UP, ""))
    )
      continue;
    const score = (open ? 2 : 0) + (/\bfree\b/i.test(line) ? 1 : 0);
    if (score > (best?.score ?? 0)) best = { line, score };
  }
  return best?.line ?? null;
}
