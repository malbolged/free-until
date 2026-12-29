const squash = (text: string) => text.replace(/\s+/g, " ").trim();

/** Pages that exist to stop robots. We leave when we see one. */
export function isBotCheck(title: string, text: string): boolean {
  const head = `${title} ${text.slice(0, 1500)}`;
  const short = text.length < 1500;
  return (
    /verify (that )?you are (a )?human|are you a robot|checking your browser|unusual traffic from/i.test(
      head,
    ) ||
    (short && /access denied|just a moment|attention required|request blocked/i.test(head))
  );
}

/** Returns the page's own wording if the model's quote is really there, otherwise null. */
export function findQuote(quote: string, pageText: string, limit = 160): string | null {
  const page = squash(pageText);
  const wanted = squash(quote);
  if (wanted.length < 4) return null;
  const at = page.toLowerCase().indexOf(wanted.toLowerCase());
  return at < 0 ? null : page.slice(at, at + Math.min(wanted.length, limit));
}
