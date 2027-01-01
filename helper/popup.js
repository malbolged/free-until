import { freeInstead, stampsFor, WORDS } from "./match.js";
import { allStamps } from "./stamps.js";

const SITE = "https://giant-snake-344.convex.site";

/** Builds one element. Text is always set as text, so nothing on the list can become code. */
function make(tag, text = "", props = {}) {
  const element = Object.assign(document.createElement(tag), props);
  element.append(text);
  return element;
}
const link = (text, href) => make("a", text, { href, target: "_blank", rel: "noreferrer" });
const line = (...parts) => {
  const p = make("p");
  p.append(...parts);
  return p;
};

function receipt(found, stamps) {
  const part = make("section");
  const stamp = make("strong", WORDS[found.stamp] + (found.step ? ` at step ${found.step}` : ""));
  stamp.dataset.stamp = found.stamp;
  const day = new Date(found.checked).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
  });
  part.append(
    make("h1", found.tool),
    line(found.job),
    line(stamp),
    line(found.because),
    line(`Checked on ${day}. `, link("See the receipt", found.receipt)),
  );
  const others = freeInstead(found, stamps);
  if (others.length) {
    const list = make("ul");
    for (const { tool, address } of others) {
      const item = make("li");
      item.append(link(tool, address));
      list.append(item);
    }
    part.append(line("Free all the way for the same job:"), list);
  }
  return part;
}

const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const stamps = await allStamps();
const found = tab?.url?.startsWith("http") ? stampsFor(tab.url, stamps) : [];
document
  .querySelector("main")
  .replaceChildren(
    ...(found.length
      ? found.map((one) => receipt(one, stamps))
      : [
          make("h1", "We have not checked this page"),
          line("That says nothing about it, good or bad."),
          line(link("See every tool we checked", `${SITE}/#results`)),
        ]),
  );
