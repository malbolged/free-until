const MONEY =
  /(?:US\s?|A|C)?[$€£]\s?\d{1,4}(?:[.,]\d{1,2})?(?![\d.,]*\d)|\b\d{1,4}(?:[.,]\d{2})?\s?(?:€|£|\$|EUR|USD|GBP)(?![a-z])/i;
const PER =
  /^\s*(?:\/|per|a|each|every)\s*(?:month|mo|year|yr|week|wk|day|file|download|user)\b\.?/i;

/**
 * The first price a page shows once it asks for money, in the page's own words. A price that was
 * there from the start belongs to an advert or a price list, so it doesn't count.
 */
export function priceIn(pageText: string, startText: string): string | null {
  const page = pageText.replace(/\s+/g, " ");
  const before = startText.replace(/\s+/g, " ");
  let from = 0;
  for (;;) {
    const found = MONEY.exec(page.slice(from));
    if (!found) return null;
    const at = from + found.index;
    const end = at + found[0].length;
    const price = page.slice(at, end) + (PER.exec(page.slice(end))?.[0] ?? "");
    // "$0" is how price lists write their free plan.
    if (/[1-9]/.test(price) && !before.includes(price)) return price.trim();
    from = end;
  }
}
