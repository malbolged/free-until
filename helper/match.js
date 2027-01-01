/** What a page address is compared by: the host without "www." and the path without a last slash. */
export function place(address) {
  const { hostname, pathname } = new URL(address);
  return hostname.replace(/^www\./, "") + pathname.replace(/\/$/, "");
}

/** The stamps for exactly this page. A look-alike address or another page of the site has none. */
export function stampsFor(address, stamps) {
  const here = place(address);
  return stamps.filter((stamp) => place(stamp.address) === here);
}

/** Up to three tools that do the same job and are free all the way. */
export function freeInstead(found, stamps) {
  if (found.stamp === "FREE") return [];
  return stamps
    .filter(({ job, stamp, tool }) => job === found.job && stamp === "FREE" && tool !== found.tool)
    .slice(0, 3);
}

const SHORT = {
  FREE: ["free", "#0b7a3b"],
  FREE_BUT: ["but", "#8a5300"],
  WALL: ["wall", "#cf1130"],
  COULDNT_TELL: ["?", "#4a4d57"],
  NO_ROBOTS: ["?", "#4a4d57"],
};

/** The few letters that fit on the button. When one page does two jobs, the worse stamp shows. */
export function short(found) {
  const order = ["WALL", "FREE_BUT", "FREE", "COULDNT_TELL", "NO_ROBOTS"];
  const worst = order.find((stamp) => found.some((one) => one.stamp === stamp));
  return worst ? SHORT[worst] : null;
}

export const WORDS = {
  FREE: "Free",
  FREE_BUT: "Free, but",
  WALL: "Wall",
  COULDNT_TELL: "Couldn’t tell",
  NO_ROBOTS: "No robots allowed",
};
