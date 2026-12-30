const KEY = "free-until-voter";

/** A random id, so one browser gets one bet. It says nothing about who you are. */
export function voterId(): string {
  const fresh = crypto.randomUUID();
  try {
    const known = localStorage.getItem(KEY);
    if (known) return known;
    localStorage.setItem(KEY, fresh);
  } catch {
    // Storage is blocked. The bet still counts, but we forget it after this visit.
  }
  return fresh;
}
