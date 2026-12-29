/** The name we announce to every site, and look for in its robots.txt. */
export const ROBOT_NAME = "FreeUntilBot";

type Rule = { allow: boolean; path: string };
type Group = { agents: string[]; rules: Rule[] };

function parse(text: string): Group[] {
  const groups: Group[] = [];
  let group: Group | null = null;
  let readingAgents = false;

  for (const raw of text.replace(/^\uFEFF/, "").split(/\r\n|\r|\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const field = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();

    if (field === "user-agent") {
      if (!group || !readingAgents) groups.push((group = { agents: [], rules: [] }));
      group.agents.push(value.toLowerCase());
      readingAgents = true;
    } else if (field === "allow" || field === "disallow") {
      readingAgents = false;
      // An empty Disallow means "nothing is off limits", so it adds no rule.
      if (group && value) group.rules.push({ allow: field === "allow", path: value });
    }
  }
  return groups;
}

/** Matches a robots.txt path, where * is any text and a final $ is the end. */
function matches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith("$");
  const parts = (anchored ? pattern.slice(0, -1) : pattern).split("*");
  const first = parts[0] ?? "";
  if (!path.startsWith(first)) return false;
  if (parts.length === 1) return !anchored || path.length === first.length;

  let at = first.length;
  for (const part of parts.slice(1, -1)) {
    const found = path.indexOf(part, at);
    if (found < 0) return false;
    at = found + part.length;
  }
  const last = parts.at(-1) ?? "";
  if (anchored) return path.length - last.length >= at && path.endsWith(last);
  return path.indexOf(last, at) >= 0;
}

/** Follows RFC 9309: our own group beats *, the longest path wins, and allow wins a tie. */
export function robotsAllow(text: string, url: string, robot = ROBOT_NAME): boolean {
  const { pathname, search } = new URL(url);
  const path = pathname + search;
  const groups = parse(text);
  const name = robot.toLowerCase();
  const own = groups.filter((group) => group.agents.includes(name));
  const applied = own.length > 0 ? own : groups.filter((group) => group.agents.includes("*"));

  let best: Rule | null = null;
  for (const rule of applied.flatMap((group) => group.rules)) {
    if (!matches(rule.path, path)) continue;
    const longer = !best || rule.path.length > best.path.length;
    const tie = best?.path.length === rule.path.length && rule.allow;
    if (longer || tie) best = rule;
  }
  return best?.allow ?? true;
}

/**
 * Reads the answer to a robots.txt request. A missing file means no rules.
 * A server error or a refusal is not permission.
 */
export function readRobots(
  status: number,
  text: string,
  url: string,
): "allowed" | "refused" | "unknown" {
  if (status === 401 || status === 403) return "refused";
  if (status === 429 || status < 200 || status >= 500) return "unknown";
  if (status >= 400) return "allowed";
  if (status >= 300) return "unknown";
  // Some sites answer with their home page instead of a robots file.
  if (/^\s*<(!doctype|html)/i.test(text)) return "unknown";
  return robotsAllow(text, url) ? "allowed" : "refused";
}
