import { Component, type ReactNode } from "react";
import { Robot } from "./Robot";

/** When our own page breaks, people see what happened and a way on, never a blank screen. */
export class Oops extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  override render() {
    if (!this.state.broken) return this.props.children;
    return (
      <main className="page">
        <Robot mood="bonk" className="lost" />
        <h1>That was us, not you</h1>
        <p className="lead">Something on our side broke. Trying again often helps.</p>
        <p className="controls">
          <button type="button" onClick={() => location.reload()}>
            Try again
          </button>
          <a className="button plain" href="/">
            To the front page
          </a>
        </p>
      </main>
    );
  }
}
