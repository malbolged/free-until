const LONGEST = 200;

/** Turns what a visitor typed into a web address a robot may type, or null. Nothing else is accepted. */
export function cleanLink(typed: string): string | null {
  const text = typed.trim();
  const full = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  if (full.length > LONGEST || /\s/.test(full) || !/^https?:\/\//i.test(full)) return null;
  try {
    const { hostname, username, password } = new URL(full);
    // A real public name: letters at the end, so no bare IP addresses and no "localhost".
    const named = /^([a-z0-9-]+\.)+([a-z]{2,}|xn--[a-z0-9-]+)$/i.test(hostname);
    return named && !username && !password ? full : null;
  } catch {
    return null;
  }
}
