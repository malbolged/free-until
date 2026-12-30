import { useState } from "react";
import { play } from "./sound";
import { type Mood, Robot } from "./Robot";
import { Confetti } from "./Stamp";

/** What our pretend tool asks for, one press at a time. */
const DEMANDS = [
  { ask: "Just your email first.", line: "Your email", button: "Download" },
  { ask: "Now make a free account.", line: "An account", button: "Download now" },
  { ask: "Card details. Only to check.", line: "Your card", button: "Really download" },
  { ask: "Your free trial starts today!", line: "A free trial", button: "Please download" },
  { ask: "And the name of your first pet.", line: "Your first pet", button: "DOWNLOAD!!!" },
];

export function Hero() {
  const [presses, setPresses] = useState(0);
  const demand = DEMANDS[presses - 1];
  const beaten = presses > DEMANDS.length;
  const mood: Mood = beaten ? "happy" : demand ? (presses > 2 ? "puzzled" : "bonk") : "idle";

  const press = () => {
    play(presses >= DEMANDS.length ? "win" : "wall");
    setPresses(presses > DEMANDS.length ? 0 : presses + 1);
  };

  return (
    <header className="hero">
      <div className="pitch">
        <h1>
          It&rsquo;s free. <span>Until you press Download.</span>
        </h1>
        <p className="lead">
          So we built a robot that presses it for you. It does the whole job on free online tools,
          then prints a receipt of what they really asked for.
        </p>
        <p className="controls">
          <a className="button" href="#race">
            Bet on a robot
          </a>
          <a className="button plain" href="#results">
            Just show me what&rsquo;s free
          </a>
        </p>
      </div>

      <div className="machine" data-beaten={beaten || undefined}>
        <Robot mood={mood} key={presses} className="pusher" />
        <div className="case">
          <p className="screen" role="status">
            {beaten
              ? "OK, OK. Here is your file."
              : (demand?.ask ?? "100% FREE!* Press the button.")}
          </p>
          <div className="well">
            <button type="button" className="big" onClick={press}>
              {beaten ? "Start again" : (DEMANDS[presses]?.button ?? "Give me my file")}
            </button>
            {demand && <span key={presses} className="bricks" aria-hidden="true" />}
            {beaten && <Confetti />}
          </div>
          <p className="slot" aria-hidden="true" />
        </div>
        <div className="paper">
          <ol key={presses > 0 ? "on" : "off"}>
            {DEMANDS.slice(0, presses).map(({ line }) => (
              <li key={line}>
                <span>{line}</span>
                <span>?</span>
              </li>
            ))}
          </ol>
          <p className="sum-line">
            <span>To pay</span>
            <strong>{presses === 0 || beaten ? "£0.00" : "£0.00*"}</strong>
          </p>
          <p className="aside">A pretend tool. The real ones are below.</p>
        </div>
      </div>
    </header>
  );
}
