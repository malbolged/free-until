import { useQuery } from "convex/react";
import { useEffect, useRef, useState } from "react";
import { api } from "../convex/_generated/api";
import type { Board } from "./Results";
import { pickRounds, praise } from "./rounds";
import { Shell } from "./Shell";
import { play } from "./sound";
import { Confetti, Stamp } from "./Stamp";

type Round = Board[number]["receipts"][number] & { job: string };

/** Ten photos, ten guesses. */
export function Guess() {
  const board = useQuery(api.receipts.board);
  const [game, setGame] = useState(0);
  useEffect(() => {
    document.title = "Free or not? Ten photos, ten guesses";
  }, []);
  return (
    <Shell>
      <main>
        <section className="page">
          <h1>Free or not?</h1>
          <p className="lead">
            Our robot took these photos at the last step. Did it get a clean file for nothing?
          </p>
        </section>
        <section className="band mint guess" aria-label="The game">
          {board ? (
            <Game key={game} board={board} again={() => setGame(game + 1)} />
          ) : (
            <p className="note">Fetching the photos&hellip;</p>
          )}
        </section>
      </main>
    </Shell>
  );
}

function Game({ board, again }: { board: Board; again: () => void }) {
  // Picked once, so a stamp that changes during a game doesn't swap the photos.
  const [rounds] = useState<Round[]>(() =>
    pickRounds(board.flatMap(({ title, receipts }) => receipts.map((r) => ({ ...r, job: title })))),
  );
  const [at, setAt] = useState(0);
  const [guesses, setGuesses] = useState<boolean[]>([]);
  const title = useRef<HTMLHeadingElement>(null);
  const round = rounds[at];
  const right = (n: number) => guesses[n] === (rounds[n]?.verdict.stamp === "FREE");
  const score = guesses.filter((_, n) => right(n)).length;
  const answered = guesses.length > at;

  if (rounds.length === 0) return <p className="note">There are no photos to guess right now.</p>;
  const next = () => {
    setAt(at + 1);
    title.current?.focus();
  };

  if (!round) {
    return (
      <div className="over">
        <h2 tabIndex={-1} ref={title}>
          {score} of {rounds.length}
        </h2>
        {score === rounds.length && <Confetti />}
        <p className="lead">{praise(score, rounds.length)}</p>
        <ol>
          {rounds.map(({ slug, name, verdict }, n) => (
            <li key={slug}>
              {right(n) ? "Right" : "Wrong"}: <a href={`/tool/${slug}`}>{name}</a>.{" "}
              {verdict.because}
            </li>
          ))}
        </ol>
        <p className="controls">
          <button type="button" onClick={again}>
            Ten new photos
          </button>
          <a className="button plain" href="/#race">
            Bet on a race
          </a>
        </p>
      </div>
    );
  }

  const guess = (free: boolean) => {
    play(free === (round.verdict.stamp === "FREE") ? "win" : "wall");
    setGuesses([...guesses, free]);
  };
  return (
    <div className="round">
      <h2 tabIndex={-1} ref={title}>
        {at + 1} of {rounds.length}: {round.name}
      </h2>
      <p>{round.job}</p>
      <div className="shot">
        <img src={round.moment?.photo} alt={`What ${round.name} showed at the last step`} />
        {answered && <Stamp verdict={round.verdict} />}
      </div>
      {answered ? (
        <>
          <p role="status">
            <strong>{right(at) ? "Right." : "Wrong."}</strong> {round.verdict.because}
          </p>
          <p className="controls">
            <button type="button" onClick={next}>
              {at + 1 === rounds.length ? "See my score" : "Next photo"}
            </button>
          </p>
        </>
      ) : (
        <p className="controls">
          <button type="button" onClick={() => guess(true)}>
            Free
          </button>
          <button type="button" className="plain" onClick={() => guess(false)}>
            There&rsquo;s a catch
          </button>
        </p>
      )}
    </div>
  );
}
