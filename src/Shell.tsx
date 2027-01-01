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
        <a href="/#results">Results</a>
        <a href="/#race">Race</a>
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
          agree. The first time we find a &ldquo;wall&rdquo; or a &ldquo;free, but&rdquo;, it stays
          private until its photos are reviewed, now by Claude, the AI that helps build this site.
          We never make an account, give an email or get past a robot check. Results describe the
          day of the run, using a made-up link or file.
        </p>
        <p className="links">
          <a href="/accuracy">How often are we wrong?</a>
          <a href="/suggest">Suggest a tool</a>
          <a href="/maker">I make one of these tools</a>
          <a href="/helper">Put it in your browser</a>
          <a href="https://t.me/FreeUntilBot">Ask on Telegram</a>
          <a href={`${REPO}/issues`}>Report a mistake</a>
          <a href="/api/stamps.json">Every stamp, as data</a>
          <a href={REPO}>The code</a>
        </p>
      </footer>
    </>
  );
}
