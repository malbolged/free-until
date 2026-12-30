import type { ReactNode } from "react";
import { Robot } from "./Robot";
import { useSound } from "./sound";
import { Ink } from "./Stamp";

const REPO = "https://github.com/malbolged/free-until";

/** The bar at the top and the small print at the bottom, the same on every page. */
export function Shell({ children }: { children: ReactNode }) {
  const [sound, toggleSound] = useSound();
  return (
    <>
      <Ink />
      <nav className="bar" aria-label="Main">
        <a className="name" href="/">
          <Robot />
          Free Until
        </a>
        <a href="/#race">Race</a>
        <a href="/#results">Results</a>
        <a href="/#try">Try it</a>
        <a href="/#clock">7-day test</a>
        <button type="button" className="sound" aria-pressed={sound} onClick={toggleSound}>
          Sound {sound ? "on" : "off"}
        </button>
      </nav>
      {children}
      <footer className="band foot">
        <p>
          AI only suggests which button to press. Plain code picks the stamp, and two runs must
          agree. A person approves each &ldquo;wall&rdquo; and &ldquo;free, but&rdquo; the first
          time we find it. We never make an account, give an email or get past a robot check.
          Results describe the day of the run, using a made-up link or file.
        </p>
        <p className="links">
          <a href="/accuracy">How often are we wrong?</a>
          <a href={`${REPO}/issues`}>Report a mistake</a>
          <a href={REPO}>The code</a>
        </p>
      </footer>
    </>
  );
}
