import { useEffect } from "react";
import { Robot } from "./Robot";
import { Shell } from "./Shell";

/** Where people get the browser helper, and what it can and can't see. */
export function Helper() {
  useEffect(() => {
    document.title = "The stamp, right in your browser";
  }, []);
  return (
    <Shell>
      <main>
        <section className="page">
          <Robot className="lost" />
          <h1>The stamp, right in your browser</h1>
          <p className="lead">
            A small helper for Chrome and Edge. Open a tool we have checked, and its stamp shows on
            the button next to the address bar. Press it for the short receipt, and for tools that
            do the same job for free.
          </p>
          <p className="controls">
            <a className="button" href="/free-until-helper.zip" download>
              Download the helper
            </a>
          </p>
        </section>
        <section className="band mint" aria-labelledby="install">
          <h2 id="install">Put it in, in one minute</h2>
          <ol className="prose">
            <li>Unpack the file you downloaded. Keep the folder, because the browser reads it.</li>
            <li>
              Type <code>chrome://extensions</code> in the address bar.
            </li>
            <li>Turn on Developer mode, in the corner.</li>
            <li>Press &ldquo;Load unpacked&rdquo; and choose the folder.</li>
          </ol>
        </section>
        <section className="page" aria-labelledby="sees">
          <h2 id="sees">What it can see</h2>
          <ul className="prose">
            <li>It only wakes up on the pages we have tested, and it reads nothing on them.</li>
            <li>
              Once a day it fetches our whole list. The list is the same for everyone, so we never
              learn which page you are on.
            </li>
            <li>It has no account, no tracking and no ads.</li>
          </ul>
        </section>
      </main>
    </Shell>
  );
}
