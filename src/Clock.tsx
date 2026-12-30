import type { FunctionReturnType } from "convex/server";
import { useEffect, useState } from "react";
import type { api } from "../convex/_generated/api";
import { day, timeLeft } from "./words";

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
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const days = Math.round((endsAt - madeAt) / 86_400_000);

  return (
    <section className="clock" aria-labelledby="clock">
      <h2 id="clock">How long does a free QR code last?</h2>
      <article className="receipt">
        <p className="left">
          {ending === "stopped"
            ? "It stopped"
            : ending === "outlived"
              ? `Still working after ${days} days`
              : now < endsAt
                ? `${timeLeft(endsAt - now)} left`
                : "Time is up. Checking."}
        </p>
        <p>
          On {day(madeAt)} we made a code for a wedding invitation with {tool}, leaving every
          setting as it was. {tool} <a href={source}>says</a> free codes made without an account
          last {days} days and {scans} scans, unless you choose Static.
        </p>
        <ul>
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
      </article>
    </section>
  );
}
