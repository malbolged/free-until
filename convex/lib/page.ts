import type { Control } from "./gate";

/** A control plus where it sits and what is typed in it, as listed for the model and used by the runner. */
export type Listed = Control & {
  index: number;
  tag: string;
  onScreen: boolean;
  /** It can't be pressed, because something such as an open menu is in the way. */
  covered: boolean;
  top: number;
  holds: string;
};

/**
 * Runs inside the page. Lists what a person could press or fill in, including shadow roots.
 * Only its source is sent to the browser, so it must not use anything from outside itself.
 * That includes named inner functions: the bundler wraps those in a helper the page lacks.
 */
export function listControls(): Listed[] {
  const store = window as unknown as { __freeUntil: Element[] };
  store.__freeUntil = [];
  const listed: Listed[] = [];
  const wanted =
    "button,a[href],input,textarea,select,[role=button],[role=tab],[role=radio],[role=switch],[role=checkbox],[role=menuitem],[contenteditable=true],label";

  const roots: (Document | ShadowRoot)[] = [document];
  // The list grows while we walk it, one entry per shadow root.
  for (const root of roots) {
    for (const element of root.querySelectorAll("*")) {
      if (element.shadowRoot) roots.push(element.shadowRoot);
      const style = getComputedStyle(element);
      if (!element.matches(wanted)) {
        // Some sites build buttons from plain boxes. The hand cursor is the only sign of it.
        const parent = element.parentElement;
        const looksPressable =
          style.cursor === "pointer" && (!parent || getComputedStyle(parent).cursor !== "pointer");
        if (!looksPressable || element.closest(wanted) || element.querySelector(wanted)) continue;
      }
      const input = element as HTMLInputElement;
      const isFile = element.tagName === "INPUT" && input.type === "file";
      const box = element.getBoundingClientRect();
      const hidden =
        box.width < 4 ||
        box.height < 4 ||
        style.visibility === "hidden" ||
        style.display === "none" ||
        style.opacity === "0";
      if (hidden && !isFile) continue;
      if (input.type === "hidden" || input.disabled) continue;

      const field = /^(INPUT|TEXTAREA|SELECT)$/.test(element.tagName);
      const spoken = element.getAttribute("aria-label") ?? "";
      const named = field ? [...(input.labels ?? [])].map((l) => l.innerText).join(" ") : "";
      const label = (
        (field
          ? named || spoken || input.placeholder
          : (element as HTMLElement).innerText || spoken) ||
        element.getAttribute("title") ||
        element.querySelector("img")?.alt ||
        (input.type === "submit" ? input.value : "")
      )
        .trim()
        .replace(/\s+/g, " ")
        .slice(0, 80);
      if (!label && !field) continue;

      const onTop = root.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);

      listed.push({
        index: store.__freeUntil.length,
        tag: element.tagName.toLowerCase(),
        label,
        type: field ? input.type : "",
        hints: [input.name, element.id, input.autocomplete, input.placeholder]
          .filter(Boolean)
          .join(" "),
        href: element.tagName === "A" ? (element as HTMLAnchorElement).href : null,
        onScreen: box.bottom > 0 && box.top < innerHeight,
        covered:
          // An open menu often switches off the rest of the page without lying on top of it.
          style.pointerEvents === "none" ||
          // Its menu is open already, so pressing it again would only close that menu.
          element.matches("[aria-haspopup][aria-expanded=true]") ||
          (onTop !== null &&
            !element.contains(onTop) &&
            !onTop.contains(element) &&
            // A see-through file field on top of a button is how many upload buttons work.
            onTop.tagName !== "INPUT"),
        top: Math.round(box.top),
        // Never read a password field, even an empty one.
        holds:
          field && !isFile && input.type !== "password"
            ? String(input.value ?? "").slice(0, 60)
            : "",
      });
      store.__freeUntil.push(element);
    }
  }
  return listed;
}

/** Everything a visitor could notice. When this stays the same, our move did nothing. */
export const looks = ({ text, controls }: { text: string; controls: Listed[] }) =>
  JSON.stringify([
    text,
    controls.map(({ tag, label, holds, onScreen, covered }) => [
      tag,
      label,
      holds,
      onScreen,
      covered,
    ]),
  ]);

const PICKS_FILE = /\b(upload|choose|select|browse|add|drop)\b/i;

/** Leaves only the button a person would press to pick a file, if there is one. */
export function withoutHiddenFields(controls: Listed[]): Listed[] {
  const button = controls.some(
    ({ type, label, covered }) => type === "" && !covered && PICKS_FILE.test(label),
  );
  return button ? controls.filter(({ type }) => type !== "file") : controls;
}

/** Names of the values that no move has typed yet. */
export const leftOver = (values: Record<string, string>, history: string[]): string[] =>
  Object.keys(values).filter(
    (name) => !history.some((did) => did.endsWith(` = ${name}`) && did.startsWith("type ")),
  );
