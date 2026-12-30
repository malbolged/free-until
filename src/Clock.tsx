import type { FunctionReturnType } from "convex/server";
import { type CSSProperties, useEffect, useState } from "react";
import type { api } from "../convex/_generated/api";
import { countdown, day } from "./words";

type ClockData = NonNullable<FunctionReturnType<typeof api.clocks.latest>>;
const RESULTS = {
  working: "It worked",
  elsewhere: "It opened something else",
  gone: "It opened nothing",
  unclear: "We could not tell",
};

export function Clock({ clock }: { clock: ClockData }) {
  const { tool, source, madeAt, endsAt, scans, ending, link, checks } = clock;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const days = Math.round((endsAt - madeAt) / 86_400_000);
  const running = ending === "running" && now < endsAt;
  const gone = ending === "stopped" ? 1 : Math.min(1, (now - madeAt) / (endsAt - madeAt));

  return (
    <section className="band clock" id="clock" aria-labelledby="clock-title">
      <div>
        <h2 id="clock-title">How long does a free QR code last?</h2>
        {running ? (
          <p className="lcd" role="timer" aria-label="Time left on the code">
            {countdown(endsAt - now).map(([number, unit]) => (
              <span key={unit}>
                <b>{number}</b> {unit}
              </span>
            ))}
          </p>
        ) : (
          <p className="lcd">
            <b>
              {ending === "stopped"
                ? "It stopped"
                : ending === "outlived"
                  ? `Still working after ${days} days`
                  : "Time is up. Checking."}
            </b>
          </p>
        )}
        <p>
          On {day(madeAt)} we made a code for a wedding invitation with {tool}, leaving every
          setting as it was. {tool} <a href={source}>says</a> free codes made without an account
          last {days} days and {scans} scans, unless you choose Static.
        </p>
        <ul className="checks">
          {checks.map((check) => (
            <li
              key={check.at}
              data-result={
                check.result === "working"
                  ? "pass"
                  : check.result === "unclear"
                    ? "unknown"
                    : "fail"
              }
            >
              {day(check.at)}: {RESULTS[check.result]}.
            </li>
          ))}
        </ul>
        <p className="tip">
          {link ? (
            <>
              This was the code&rsquo;s link: <a href={link}>{link}</a>
            </>
          ) : (
            `We keep the code to ourselves for now. ${scans} people scanning it would end the test early.`
          )}
        </p>
        <p className="tip">
          <strong>Printing one?</strong> Choose Static before you download. Then your own link is
          inside the code, and there is nothing to run out.
        </p>
      </div>
      <Card gone={gone} />
    </section>
  );
}

const SIZE = 21;
/** The three corner squares every QR code has. They fall last. */
const corner = (x: number, y: number) =>
  (x < 7 && y < 7) || (x > SIZE - 8 && y < 7) || (x < 7 && y > SIZE - 8);
const inCorner = (x: number, y: number) => {
  const [a, b] = [x > 7 ? x - (SIZE - 7) : x, y > 7 ? y - (SIZE - 7) : y];
  return a === 0 || a === 6 || b === 0 || b === 6 || (a > 1 && a < 5 && b > 1 && b < 5);
};
/** Always the same "random" number for the same square, so the picture never jumps about. */
const luck = (n: number) => {
  const wave = Math.sin(n * 12.9898) * 43758.5453;
  return wave - Math.floor(wave);
};
const SQUARES = Array.from({ length: SIZE * SIZE }, (_, n) => ({
  x: n % SIZE,
  y: Math.floor(n / SIZE),
  falls: luck(n + 7),
}))
  .filter(({ x, y }, n) => (corner(x, y) ? inCorner(x, y) : luck(n) > 0.5))
  .map((square) => ({ ...square, falls: corner(square.x, square.y) ? 1 : square.falls }));

/** An invitation whose code loses its squares as the time runs out. */
function Card({ gone }: { gone: number }) {
  return (
    <figure className="card">
      <p>
        Sample <i>&amp;</i> Sample
      </p>
      <p>are getting married</p>
      <svg viewBox={`-1 -1 ${SIZE + 2} ${SIZE + 8}`} aria-hidden="true">
        {SQUARES.map(({ x, y, falls }) => {
          const fallen = falls <= gone;
          const loose = !fallen && falls <= gone + 0.04;
          return (
            <rect
              key={`${x} ${y}`}
              className={fallen ? "fallen" : loose ? "loose" : undefined}
              x={x}
              y={y}
              width="1"
              height="1"
              style={
                fallen
                  ? ({
                      "--drop": `${SIZE + 5.4 - y - luck(x * y) * 1.6}px`,
                      "--turn": `${Math.round(falls * 1000) % 90}deg`,
                    } as CSSProperties)
                  : undefined
              }
            />
          );
        })}
      </svg>
      <figcaption>A drawing. It loses squares as the time runs out.</figcaption>
    </figure>
  );
}
