/**
 * Free AI plans give us a fixed number of requests a day. Our own runs stop well before the end,
 * so that a visitor who sends a robot off in the evening still gets an answer.
 */
export const OUR_ASKS = 700;

const HOUR = 60 * 60 * 1000;
const CLOCK = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Los_Angeles",
  hour: "numeric",
  hourCycle: "h23",
});

/** When the allowance was last renewed: midnight in California, in winter and in summer. */
export function renewedAt(now: number): number {
  const hour = Math.floor(now / HOUR) * HOUR;
  return hour - Number(CLOCK.format(hour)) * HOUR;
}
