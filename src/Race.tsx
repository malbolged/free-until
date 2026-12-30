import { useMutation } from "convex/react";
import { useEffect, useRef, useState } from "react";
import { api } from "../convex/_generated/api";
import { Receipt } from "./Receipt";
import { raceLength, type Race as RaceData, shownAt, SPEED } from "./replay";
import { betResult, freeOnes, stampText } from "./words";

type Mode = "asking" | "playing" | "paused" | "done";
type ToolId = RaceData["runners"][number]["toolId"];

export function Race({ race, voter }: { race: RaceData; voter: string }) {
  const placeBet = useMutation(api.races.bet);
  const [mode, setMode] = useState<Mode>(race.bet ? "done" : "asking");
  const [clock, setClock] = useState(0);
  const [lost, setLost] = useState(false);
  const section = useRef<HTMLElement>(null);
  const status = useRef<HTMLParagraphElement>(null);

  const receipts = race.runners.map((runner) => runner.receipt);
  const length = raceLength(receipts);
  const mine = race.runners.find((runner) => runner.toolId === race.bet);
  const ran = new Date(race.ranAt).toLocaleDateString("en-GB", { dateStyle: "long" });

  useEffect(() => {
    if (mode !== "playing") return;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      const passed = (now - last) * SPEED;
      last = now;
      setClock((clock) => clock + passed);
    }, 100);
    return () => clearInterval(timer);
  }, [mode]);

  // The race ends by itself a moment after the last stamp, so there is time to see all of them.
  const over = mode === "done" || clock >= length + 3000 * SPEED;
  const asking = mode === "asking";

  const play = () => {
    setClock(0);
    setMode("playing");
    // The button that was pressed is about to disappear, so keep keyboard users in place.
    status.current?.focus({ preventScroll: true });
    section.current?.scrollIntoView();
  };
  const bet = (toolId: ToolId) => {
    placeBet({ raceId: race.id, voter, toolId }).catch(() => setLost(true));
    play();
  };

  const stamped = receipts.filter((receipt) => shownAt(receipt, clock).stamped);

  return (
    <section className="race" ref={section} aria-labelledby="race">
      <h2 id="race">{race.title}. Which tool is really free?</h2>
      <p className="note" ref={status} tabIndex={-1}>
        {asking
          ? "Pick one, then watch our robot try them all."
          : over
            ? mine
              ? betResult(mine.receipt)
              : "That was the race."
            : `Real runs from ${ran}, lined up and played ${SPEED} times faster.`}
      </p>
      {over && <p className="note">{freeOnes(receipts, ran)}</p>}
      {lost && <p className="note">Your bet did not reach us, so it was not counted.</p>}

      <p className="controls">
        {asking && (
          <button type="button" className="plain" onClick={play}>
            Watch without betting
          </button>
        )}
        {!asking && !over && (
          <>
            <button
              type="button"
              className="plain"
              onClick={() => setMode(mode === "paused" ? "playing" : "paused")}
            >
              {mode === "paused" ? "Carry on" : "Pause"}
            </button>
            <button type="button" className="plain" onClick={() => setMode("done")}>
              Skip to the stamps
            </button>
          </>
        )}
        {over && (
          <button type="button" className="plain" onClick={play}>
            Watch it again
          </button>
        )}
      </p>

      <div className={asking || over ? "counter" : "counter racing"}>
        {race.runners.map(({ toolId, bets, receipt }) =>
          asking ? (
            <article key={toolId} className="receipt slip">
              <h3>{receipt.name}</h3>
              <button type="button" onClick={() => bet(toolId)}>
                Bet on this<span className="unseen"> one: {receipt.name}</span>
              </button>
            </article>
          ) : (
            <div key={toolId}>
              <Receipt receipt={receipt} clock={over ? undefined : clock} />
              <p className="bets">
                {toolId === race.bet && <strong>Your bet. </strong>}
                {bets === 1 ? "1 bet" : `${bets} bets`}
              </p>
            </div>
          ),
        )}
      </div>

      <p className="unseen" role="status">
        {!asking &&
          !over &&
          stamped.map((receipt) => `${receipt.name}: ${stampText(receipt.verdict)}. `)}
      </p>
    </section>
  );
}
