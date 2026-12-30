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

export function fileSize(bytes: number): string {
  if (bytes < 1000) return `${bytes} bytes`;
  if (bytes < 1_000_000) return `${Math.round(bytes / 1000)} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}
