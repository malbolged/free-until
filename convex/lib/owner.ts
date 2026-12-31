/**
 * True when a proven email address belongs to the people behind a tool.
 * The tool must sit on the email's own domain, so look-alikes and shared mailboxes never match.
 */
export function ownsTool(domain: string, startUrl: string): boolean {
  const mail = domain.toLowerCase();
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(mail)) return false;
  const host = new URL(startUrl).hostname.replace(/^www\./, "");
  return host === mail || host.endsWith(`.${mail}`);
}

/** "Jo@Mail.Example.com" → "mail.example.com". Null when it is not one plain address. */
export function domainOf(email: string): string | null {
  const parts = email.trim().toLowerCase().split("@");
  return parts.length === 2 && parts[0] && parts[1] ? parts[1] : null;
}
