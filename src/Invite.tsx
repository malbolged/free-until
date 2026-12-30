/** Where the QR code on our printed test invitation leads. Reaching it means the code still works. */
export function Invite() {
  const today = new Date().toLocaleDateString("en-GB", { dateStyle: "long" });
  return (
    <main className="invite">
      <p>You are invited to the wedding of</p>
      <h1>Sample &amp; Sample</h1>
      <p>Nobody is getting married. This is a test.</p>
      <hr />
      <p>
        If a QR code brought you here, <strong>it still worked on {today}</strong>. We made it with
        a free online tool to find out how long free lasts.
      </p>
      <a href="/">See what other free tools really ask for</a>
    </main>
  );
}
