import type { Action } from "./gate";

/** What each made-up value is called on paper. Values not listed here are called by their name. */
const VALUE_NAMES: Record<string, string> = {
  from: "sender",
  to: "client",
  rate: "price",
};

/** Says one action the way it is printed on the receipt. */
export function printed(action: Action, valueName: string | null): string {
  const label = action.control.label.trim();
  switch (action.kind) {
    case "upload":
      return "Gave it our sample file";
    case "type":
      return `Typed our ${VALUE_NAMES[valueName ?? ""] ?? valueName ?? "text"}${
        label ? ` into “${label}”` : ""
      }`;
    case "click":
      return label ? `Pressed “${label}”` : "Pressed a button with no name";
  }
}

type Line = { text: string; after: number; screenshot: string | null };

export const pressed = (lines: readonly { text: string }[]) =>
  lines.filter(({ text }) => text.startsWith("Pressed")).length;

/**
 * What a list of receipts needs. Everybody who opens the site gets all of them, so the steps and
 * their photos only follow when someone unfolds one.
 */
export function brief<T extends { lines: Line[] }>({ lines, ...rest }: T) {
  const last = lines.findLast((line) => line.screenshot);
  return {
    ...rest,
    steps: lines.length,
    presses: pressed(lines),
    /** The last photo, which shows how it ended. */
    moment: last?.screenshot ? { photo: last.screenshot, text: last.text } : null,
  };
}

/** A receipt in a race also needs to know what happened when. */
export const racing = <T extends Parameters<typeof brief>[0]>(receipt: T) => ({
  ...brief(receipt),
  lines: receipt.lines.map(({ text, after }) => ({ text, after })),
});

/** The buttons that led to the file, in order. Without a file there is no way through to show. */
export function wayThrough(stamp: string, lines: readonly { text: string }[]): string[] {
  if (stamp !== "FREE" && stamp !== "FREE_BUT") return [];
  return lines.flatMap(({ text }) => text.match(/^Pressed “(.+)”$/)?.[1] ?? []);
}

export function fileSize(bytes: number): string {
  if (bytes < 1000) return `${bytes} bytes`;
  if (bytes < 1_000_000) return `${Math.round(bytes / 1000)} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}
