import type { Listed } from "./page";
import type { Demand } from "./stamps";

/** The picture type, read from the file itself. Anything else is never shown on our site. */
export function pictureType(file: Uint8Array): "image/png" | "image/jpeg" | null {
  if (file[0] === 0x89 && file[1] === 0x50 && file[2] === 0x4e && file[3] === 0x47) {
    return "image/png";
  }
  return file[0] === 0xff && file[1] === 0xd8 && file[2] === 0xff ? "image/jpeg" : null;
}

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

/** True for the little button that only closes a pop-up. */
export const isCloseButton = (label: string) =>
  /^(close|dismiss|no,? thanks|not now|maybe later|[×✕✖x])( (dialog|modal|pop-?up|window|banner))?$/i.test(
    squash(label),
  );

const ASKS: [Demand, RegExp][] = [
  ["account", /\b(account|register|registration|log ?in|sign ?(up|in))\b/i],
  ["card", /\b(credit|debit|bank) card\b|\bcard (number|details)\b/i],
  ["payment", /\b(pay|payment|purchase|buy|subscribe|subscription|upgrade|premium|trial)\b/i],
  ["phone", /\b(phone|mobile) number\b/i],
  ["email", /\be-?mail\b/i],
];
const NOT_NEEDED = /\bno\b[^.?!]*\b(needed|required|necessary)\b|\b(without|not? need)\b/i;

/** What a quoted sentence asks for. The same words always give the same answer. */
export function demandIn(quote: string): Demand | null {
  if (NOT_NEEDED.test(quote)) return null;
  return ASKS.find(([, pattern]) => pattern.test(quote))?.[0] ?? null;
}

/**
 * An allowance that ran out before we came. Our browsers share their address with strangers, so
 * this says nothing about what the tool asks of a first-time visitor.
 */
export const isUsedUp = (quote: string) =>
  /\b(limit|quota|credits?|allowance|tasks?|conversions?)\b[^.?!]*\b(exceeded|reached|used up|exhausted)\b|\b(exceeded|reached|used up|run out of|ran out of)\b[^.?!]*\b(limit|quota|credits?|allowance|tasks|conversions)\b/i.test(
    quote,
  );

/**
 * A button on screen that still offers the file for free, such as "Preview resolution, Free" next
 * to "Full resolution, Free with sign in". While there is one we have not tried, it is no wall.
 */
export function freeWayLeft(controls: Listed[], history: string[]): string | null {
  const left = controls.find(
    ({ label, href, type, onScreen, covered }) =>
      /\bfree\b/i.test(label) &&
      !href &&
      !type &&
      onScreen &&
      !covered &&
      demandIn(label) === null &&
      !history.some((did) => did.startsWith(`click “${label}”`)),
  );
  return left?.label ?? null;
}

/** Returns the page's own wording if the model's quote is really there, otherwise null. */
export function findQuote(quote: string, pageText: string, limit = 160): string | null {
  const page = squash(pageText);
  const wanted = squash(quote);
  if (wanted.length < 4) return null;
  const at = page.toLowerCase().indexOf(wanted.toLowerCase());
  return at < 0 ? null : page.slice(at, at + Math.min(wanted.length, limit));
}

/**
 * A wall appears because we asked for the file. Words that were on the page all along are
 * marketing or help text, and quoting those once made us accuse a tool that was really free.
 */
export function findNewQuote(quote: string, startText: string, pageText: string): string | null {
  const found = findQuote(quote, pageText);
  return found && findQuote(found, startText) === null ? found : null;
}
