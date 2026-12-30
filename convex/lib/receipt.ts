import type { Action } from "./gate";

/** Says one action the way it is printed on the receipt. */
export function printed(action: Action, valueName: string | null): string {
  const label = action.control.label.trim();
  switch (action.kind) {
    case "upload":
      return "Gave it our sample file";
    case "type":
      return label
        ? `Typed our ${valueName ?? "text"} into “${label}”`
        : `Typed our ${valueName ?? "text"}`;
    case "click":
      return label ? `Pressed “${label}”` : "Pressed a button with no name";
  }
}

export function fileSize(bytes: number): string {
  if (bytes < 1000) return `${bytes} bytes`;
  if (bytes < 1_000_000) return `${Math.round(bytes / 1000)} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}
