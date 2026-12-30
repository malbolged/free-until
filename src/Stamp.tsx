import type { Verdict } from "../convex/lib/stamps";
import { stampText } from "./words";

/** The rubber stamp. The ink filter lives in `Ink`, once per page. */
export function Stamp({ verdict }: { verdict: Pick<Verdict, "stamp" | "step"> }) {
  return (
    <p className="stamp" data-stamp={verdict.stamp}>
      {stampText(verdict)}
    </p>
  );
}

/** Makes stamps look pressed by hand: ragged edges, and spots where the ink missed. */
export function Ink() {
  return (
    <svg className="unseen" aria-hidden="true">
      <filter id="ink" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence baseFrequency="0.035" numOctaves="3" seed="4" result="rough" />
        <feDisplacementMap in="SourceGraphic" in2="rough" scale="3" result="shape" />
        <feTurbulence baseFrequency="0.6" numOctaves="2" seed="9" />
        <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -9 5.6" result="spots" />
        <feComposite in="shape" in2="spots" operator="in" />
      </filter>
    </svg>
  );
}

/** A handful of torn paper, thrown when something really is free. */
export function Confetti() {
  return (
    <span className="confetti" aria-hidden="true">
      {Array.from({ length: 16 }, (_, n) => (
        <i key={n} style={{ "--n": n } as React.CSSProperties} />
      ))}
    </span>
  );
}
