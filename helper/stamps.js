const DAY = 24 * 60 * 60 * 1000;
const LIST = "https://giant-snake-344.convex.site/api/stamps.json";

/**
 * Fetches the whole list at most once a day and keeps it on this computer. The list is the same for
 * everyone, so we never learn which page you are on.
 */
export async function allStamps(now = Date.now()) {
  const kept = await chrome.storage.local.get(["stamps", "at"]);
  if (kept.stamps && now - kept.at < DAY) return kept.stamps;
  try {
    const response = await fetch(LIST, { credentials: "omit" });
    if (!response.ok) throw new Error(`The list answered ${response.status}`);
    const { stamps } = await response.json();
    await chrome.storage.local.set({ stamps, at: now });
    return stamps;
  } catch {
    // An old list is better than none. Every stamp says on which day it was checked.
    return kept.stamps ?? [];
  }
}
