export type Command =
  | { kind: "follow"; text: string }
  | { kind: "unfollow"; text: string }
  /** From the button on a tool's page, which knows exactly which tool it is. */
  | { kind: "follow-slug"; slug: string }
  | { kind: "following" }
  | { kind: "forget" };

/** Reads the chat commands about following. Anything else is a normal question. */
export function commandIn(text: string): Command | null {
  // In a group, Telegram adds the bot's name: "/follow@FreeUntilBot goQR".
  const [, word = "", rest = ""] = text.trim().match(/^\/(\w+)(?:@\w+)?\s*(.*)$/s) ?? [];
  const slug = rest.match(/^follow-([a-z0-9-]{1,57})$/)?.[1];
  switch (word.toLowerCase()) {
    case "start":
      return slug ? { kind: "follow-slug", slug } : null;
    case "follow":
      return { kind: "follow", text: rest.slice(0, 200) };
    case "unfollow":
      return { kind: "unfollow", text: rest.slice(0, 200) };
    case "following":
      return { kind: "following" };
    case "forget":
      return { kind: "forget" };
    default:
      return null;
  }
}
