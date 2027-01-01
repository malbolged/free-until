import { useEffect } from "react";
import { Shell } from "./Shell";

/** What works for everyone, what we tested, and what doesn't work yet. */
export function Access() {
  useEffect(() => {
    document.title = "Can everyone use this site?";
  }, []);
  return (
    <Shell>
      <main>
        <section className="page">
          <h1>Can everyone use this site?</h1>
          <p className="lead">We try. Here is what works, and what we know is missing.</p>
        </section>
        <section className="band mint" aria-labelledby="works">
          <h2 id="works">What works</h2>
          <ul className="prose">
            <li>
              On every change, almost every page goes through an automatic check for contrast, names
              and headings.
            </li>
            <li>You can use all of it with only a keyboard. The first Tab skips the menu.</li>
            <li>Text can be twice as big without anything falling off the side.</li>
            <li>A stamp is always a word, never only a colour.</li>
            <li>If your device asks for less motion, the moving parts stand still.</li>
            <li>Sound is off until you turn it on.</li>
          </ul>
        </section>
        <section className="page" aria-labelledby="missing">
          <h2 id="missing">What we know is missing</h2>
          <ul className="prose">
            <li>No person who uses a screen reader every day has tested it yet.</li>
            <li>
              The robot&rsquo;s photos show other people&rsquo;s websites. We say what the robot did
              in each one, but we don&rsquo;t describe everything in the picture.
            </li>
            <li>The makers&rsquo; page is not in the automatic check, because of its sign-in.</li>
            <li>The site is only in English.</li>
          </ul>
          <p className="prose">
            Something in your way?{" "}
            <a href="https://github.com/malbolged/free-until/issues">Tell us on GitHub</a>.
          </p>
        </section>
      </main>
    </Shell>
  );
}
