import { short, stampsFor } from "./match.js";
import { allStamps } from "./stamps.js";

/** A page on our list says hello, and its stamp appears on the button. */
chrome.runtime.onMessage.addListener((message, sender) => {
  if (message === "hello" && sender.tab?.id && sender.url) void mark(sender.tab.id, sender.url);
});

async function mark(tabId, address) {
  const shown = short(stampsFor(address, await allStamps()));
  if (!shown) return;
  const [text, color] = shown;
  await chrome.action.setBadgeText({ tabId, text });
  await chrome.action.setBadgeBackgroundColor({ tabId, color });
  await chrome.action.setBadgeTextColor({ tabId, color: "#ffffff" });
}
