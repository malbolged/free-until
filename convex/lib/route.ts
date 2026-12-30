import type { Listed } from "./page";

/** One move that worked before. It names the control the way a person would, never by position. */
export type KnownMove = {
  move: "click" | "type" | "upload";
  tag: string;
  type: string;
  label: string;
  /** The name of the value to type, never the value. */
  value: string | null;
};

/**
 * Finds the control for a known move. It has to be the only one that fits, or we don't trust it.
 * The move still has to pass the gate, like any other.
 */
export function recall(known: KnownMove | undefined, controls: Listed[]) {
  if (!known) return null;
  const fits = controls.filter(
    (control) =>
      !control.covered &&
      control.tag === known.tag &&
      control.type === known.type &&
      control.label === known.label,
  );
  const [control] = fits;
  if (!control || fits.length > 1) return null;
  return { move: known.move, control: control.index, value: known.value, quote: null, why: "" };
}
