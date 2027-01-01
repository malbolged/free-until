import { useState } from "react";
import type { Verdict } from "../convex/lib/stamps";
import { type Answer, card, keep, streak, untilNext } from "./days";
import { play } from "./sound";

const answerOf = ({ stamp }: Verdict): Answer =>
  stamp === "FREE" ? "right" : stamp === "FREE_BUT" || stamp === "WALL" ? "wrong" : "unsure";

/** What you take home after the race of the day. */
export function Daily({ title, verdict }: { title: string; verdict: Verdict }) {
  const [now] = useState(Date.now);
  const [days] = useState(() => keep(answerOf(verdict), now));
  const [copied, setCopied] = useState(false);
  const row = streak(days, now);
  const copy = async () => {
    await navigator.clipboard.writeText(card(title, days, now, `${location.origin}/#race`));
    play("press");
    setCopied(true);
  };
  return (
    <p className="note daily">
      <span>
        {row > 1 ? `${row} days in a row. ` : ""}The next race of the day starts in {untilNext(now)}
        .
      </span>
      <button type="button" className="plain" onClick={() => void copy()}>
        {copied ? "Copied. It gives nothing away." : "Copy my result"}
      </button>
    </p>
  );
}
