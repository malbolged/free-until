import { useMutation, useQuery } from "convex/react";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { api } from "../convex/_generated/api";
import { placeAt, raceLength, type Race as RaceData, shownAt, SPEED, trackLength } from "./replay";
import { raceOfTheDay } from "./days";
import { Daily } from "./Daily";
import type { Board } from "./Results";
import { type Mood, Robot } from "./Robot";
import { play as playSound } from "./sound";
import { Confetti, Stamp } from "./Stamp";
import { Ticket } from "./Ticket";
import { betResult, freeOnes, stampText, whyNoRace } from "./words";

type Mode = "asking" | "ready" | "playing" | "paused" | "done";
type Runner = RaceData["runners"][number];

const MOODS: Record<string, Mood> = {
  FREE: "happy",
  FREE_BUT: "puzzled",
  WALL: "bonk",
  COULDNT_TELL: "puzzled",
  NO_ROBOTS: "puzzled",
};
const READY = ["Ready", "Steady", "Download!"];

/** Every job we have results for. Those with a race come first, the others say why they have none. */
export function Races({
  races,
  board,
  voter,
}: {
  races: { job: string; title: string }[];
  board: Board;
  voter: string;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const [now] = useState(Date.now);
  const raced = new Set(races.map(({ job }) => job));
  const others = board.filter(({ slug, receipts }) => receipts.length > 0 && !raced.has(slug));
  const other = others.find(({ slug }) => slug === picked);
  const today = raceOfTheDay([...raced], now);
  const race = races.find(({ job }) => job === (picked ?? today)) ?? races[0];
  if (!race) return null;
  const jobs = [
    ...races.map(({ job, title }) => ({ slug: job, title })),
    ...others.map(({ slug, title }) => ({ slug, title })),
  ];
  const picker = jobs.length > 1 && (
    <div className="keys" role="group" aria-label="Pick a race">
      {jobs.map(({ slug, title }) => (
        <button
          key={slug}
          type="button"
          className="key"
          aria-pressed={slug === (other?.slug ?? race.job)}
          onClick={() => {
            playSound("print");
            setPicked(slug);
          }}
        >
          {title}
          {slug === today && " (race of the day)"}
        </button>
      ))}
    </div>
  );
  if (!other) {
    return (
      <OneRace
        key={race.job}
        job={race.job}
        voter={voter}
        picker={picker}
        daily={race.job === today}
      />
    );
  }
  return (
    <section className="band race" id="race" aria-labelledby="race-title">
      {picker}
      <div className="heading">
        <div>
          <h2 id="race-title">{other.title}. No race here.</h2>
          <p className="note" role="status">
            {whyNoRace(other.receipts)}
          </p>
        </div>
      </div>
      <div className="tickets">
        {other.receipts.map((receipt) => (
          <Ticket key={receipt.slug} receipt={receipt} />
        ))}
      </div>
    </section>
  );
}

/** A race is only fetched once someone picks its job, because all of them together are heavy. */
export function OneRace({
  job,
  voter,
  picker,
  daily = false,
}: {
  job: string;
  voter: string;
  picker: ReactNode;
  daily?: boolean;
}) {
  const race = useQuery(api.races.latest, { job, voter });
  if (race) return <Race key={race.id} race={race} voter={voter} picker={picker} daily={daily} />;
  return (
    <section className="band race" id="race" aria-labelledby="race-title">
      {picker}
      <h2 id="race-title">{race === null ? "No race right now" : "Lining up the robots"}</h2>
    </section>
  );
}

const COUNT = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

function Race({
  race,
  voter,
  picker,
  daily,
}: {
  race: RaceData;
  voter: string;
  picker: ReactNode;
  daily: boolean;
}) {
  const placeBet = useMutation(api.races.bet);
  const [mode, setMode] = useState<Mode>(race.bet ? "done" : "asking");
  const [count, setCount] = useState(0);
  const [clock, setClock] = useState(0);
  const [lost, setLost] = useState(false);
  const heading = useRef<HTMLDivElement>(null);
  const status = useRef<HTMLParagraphElement>(null);

  const receipts = race.runners.map((runner) => runner.receipt);
  const length = raceLength(receipts);
  const squares = trackLength(receipts);
  const mine = race.runners.find((runner) => runner.toolId === race.bet);
  const ran = new Date(race.ranAt).toLocaleDateString("en-GB", { dateStyle: "long" });

  useEffect(() => {
    if (mode !== "ready") return;
    const timer = setTimeout(() => {
      if (count < READY.length - 1) setCount(count + 1);
      else setMode("playing");
    }, 550);
    return () => clearTimeout(timer);
  }, [mode, count]);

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
  const time = over ? Infinity : clock;
  const running = !asking && !over;

  const shown = receipts.map((receipt) => shownAt(receipt, time));
  const steps = running ? shown.reduce((sum, { lines }) => sum + lines.length, 0) : 0;
  const stamped = receipts.filter((_, n) => shown[n]?.stamped);
  const walls = running ? stamped.filter(({ verdict }) => verdict.stamp === "WALL").length : 0;
  const files = running ? stamped.length - walls : 0;
  useEffect(() => {
    if (steps) playSound("step");
  }, [steps]);
  useEffect(() => {
    if (walls) playSound("wall");
  }, [walls]);
  useEffect(() => {
    if (files) playSound("win");
  }, [files]);

  const go = () => {
    setClock(0);
    setCount(0);
    setMode("ready");
    // The button that was pressed is about to disappear, so keep keyboard users in place.
    status.current?.focus({ preventScroll: true });
    // Past the long list of jobs, so that every lane is in view.
    heading.current?.scrollIntoView();
  };
  const bet = (toolId: Runner["toolId"]) => {
    playSound("press");
    placeBet({ raceId: race.id, voter, toolId }).catch(() => setLost(true));
    go();
  };

  return (
    <section className="band race" id="race" aria-labelledby="race-title">
      {picker}
      <div className="heading" ref={heading}>
        <div>
          <h2 id="race-title">{race.title}. Who gets out for free?</h2>
          <p className="note" ref={status} tabIndex={-1}>
            {asking
              ? `${COUNT[receipts.length] ?? receipts.length} “free” tools, one Download button. Which robot gets a clean file for nothing?`
              : over
                ? mine
                  ? betResult(mine.receipt)
                  : "That was the race."
                : `Real runs from ${ran}, lined up and played ${SPEED} times faster.`}
          </p>
          {over && <p className="note answer">{freeOnes(receipts, ran)}</p>}
          {over && mine && daily && <Daily title={race.title} verdict={mine.receipt.verdict} />}
          {lost && <p className="note">Your bet did not reach us, so it was not counted.</p>}
        </div>
        <p className="controls">
          {asking && (
            <button type="button" className="plain" onClick={go}>
              Watch without betting
            </button>
          )}
          {running && (
            <>
              <button
                type="button"
                className="plain"
                disabled={mode === "ready"}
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
            <button type="button" className="plain" onClick={go}>
              Watch it again
            </button>
          )}
        </p>
      </div>

      <ul className="lanes" data-mode={over ? "over" : mode}>
        {race.runners.map((runner, lane) => (
          <Lane
            key={runner.toolId}
            runner={runner}
            lane={lane}
            time={asking || mode === "ready" ? -1 : time}
            squares={squares}
            mine={runner.toolId === race.bet}
            {...(asking ? { onBet: () => bet(runner.toolId) } : {})}
          />
        ))}
        {mode === "ready" && (
          <li className="ready" key={count} aria-hidden="true">
            {READY[count]}
          </li>
        )}
      </ul>

      {over && (
        <div className="tickets">
          {receipts.map((receipt) => (
            <Ticket key={receipt.slug} receipt={receipt} />
          ))}
        </div>
      )}

      <p className="unseen" role="status">
        {running && stamped.map((receipt) => `${receipt.name}: ${stampText(receipt.verdict)}. `)}
      </p>
    </section>
  );
}

function Lane({
  runner: { receipt, bets },
  lane,
  time,
  squares,
  mine,
  onBet,
}: {
  runner: Runner;
  lane: number;
  time: number;
  squares: number;
  mine: boolean;
  onBet?: () => void;
}) {
  const { name, verdict } = receipt;
  const { lines, stamped } = shownAt(receipt, time);
  const place = placeAt(receipt, time, squares);
  const walled = stamped && verdict.stamp === "WALL";
  const latest = lines.at(-1)?.text;
  return (
    <li className="lane" data-lane={lane} data-mine={mine || undefined}>
      <div className="who">
        <h3>{name}</h3>
        {onBet ? (
          <button type="button" className="bet" onClick={onBet}>
            Bet<span className="unseen"> on {name}</span>
          </button>
        ) : (
          <p>
            {mine && <strong>Your bet. </strong>}
            {bets === 1 ? "1 bet" : `${bets} bets`}
          </p>
        )}
      </div>
      <div
        className="track"
        data-late={place > 0.5 || undefined}
        style={{ "--at": place, "--squares": squares } as CSSProperties}
      >
        <span className="finish" aria-hidden="true" />
        <span className="runner">
          <Robot
            key={lines.length}
            mood={stamped ? (MOODS[verdict.stamp] ?? "idle") : "idle"}
            walking={lines.length > 0 && !stamped}
          />
          {walled && <span className="bricks" aria-hidden="true" />}
          {stamped && verdict.stamp === "FREE" && <Confetti />}
        </span>
        {latest && (
          <p className="did" key={latest}>
            {latest}
          </p>
        )}
        {stamped && <Stamp verdict={verdict} />}
      </div>
    </li>
  );
}
