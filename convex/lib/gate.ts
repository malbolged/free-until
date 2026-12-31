import type { Demand } from "./stamps";

/** A control on the page, as the browser reports it. */
export type Control = {
  /** Visible text or accessible label. */
  label: string;
  /** Input type, such as "email", or "" for anything that is not an input. */
  type: string;
  /** Other hints from the page: name, id, autocomplete and placeholder. */
  hints: string;
  /** Where a link or form goes, if known. */
  href: string | null;
};

export type Action =
  | { kind: "click"; control: Control }
  | { kind: "type"; control: Control; text: string }
  | { kind: "upload"; control: Control };

export type Limits = { steps: number; seconds: number; dollars: number };
export const RUN_LIMITS: Limits = { steps: 15, seconds: 180, dollars: 0.1 };

export type Ruling =
  | { ok: true }
  | { ok: false; why: "demand"; demand: Demand }
  | { ok: false; why: "off-site" | "limit" };

const FIELD_DEMANDS: [Demand, RegExp][] = [
  ["card", /\bcc-|card.?(number|no\b)|cardnumber|\bcvv\b|\bcvc\b|\biban\b/],
  ["account", /password|\bpasscode\b|new-password|username/],
  ["email", /e-?mail/],
  ["phone", /\btel\b|phone|mobile.?(number|no\b)/],
];

const BUTTON_DEMANDS: [Demand, RegExp][] = [
  [
    "payment",
    /\b(buy|purchase|pay|checkout|subscribe|upgrade|go (pro|premium)|get (pro|premium))\b/,
  ],
  ["payment", /\b(start|begin|try|claim|activate)\b.*\btrial\b|\bfree trial\b/],
  [
    "account",
    /\b(sign|log) ?(up|in)\b|\bregister\b|\b(create|open)\b.*\baccount\b|\b(continue|sign in|log in) with (google|apple|facebook|microsoft|email)\b/,
  ],
];

const tidy = (text: string) =>
  text
    .toLowerCase()
    .replace(/[\s_]+/g, " ")
    .trim();

function find(rules: [Demand, RegExp][], text: string): Demand | null {
  return rules.find(([, pattern]) => pattern.test(text))?.[0] ?? null;
}

/** What a control asks for, if it asks for anything we never give. */
export function demandOf(control: Control): Demand | null {
  const type = tidy(control.type);
  if (type === "password") return "account";
  if (type === "email") return "email";
  if (type === "tel") return "phone";
  const field = type !== "" && !["button", "submit", "file", "checkbox", "radio"].includes(type);
  return field
    ? find(FIELD_DEMANDS, tidy(`${control.label} ${control.hints}`))
    : find(BUTTON_DEMANDS, tidy(control.label));
}

/** True when the address is the tool's own site, or a host we approved by name. */
export function staysOnSite(target: string, home: string, approved: readonly string[]): boolean {
  let url: URL;
  try {
    url = new URL(target, home);
  } catch {
    return false;
  }
  // The old way to write a button that leads nowhere. Any other script is still refused.
  if (/^javascript:(void\(0\))?;?$/i.test(target.trim())) return true;
  // The finished file itself, written into the link. A browser saves it and goes nowhere.
  if (url.protocol === "data:")
    return /^data:(image\/(png|jpeg)|application\/pdf|audio\/(mpeg|mp3|wav)|text\/plain)[;,]/i.test(
      target,
    );
  if (url.protocol === "blob:") return url.origin === new URL(home).origin;
  if (url.protocol !== "https:") return false;
  const site = new URL(home).hostname.replace(/^www\./, "");
  return [site, ...approved].some(
    (host) => url.hostname === host || url.hostname.endsWith(`.${host}`),
  );
}

/** Decides whether an action may happen. Runs before every action, whoever suggested it. */
export function gate(
  action: Action,
  context: { home: string; approvedHosts: readonly string[]; used: Limits },
  limits: Limits = RUN_LIMITS,
): Ruling {
  const { used } = context;
  if (
    used.steps >= limits.steps ||
    used.seconds >= limits.seconds ||
    used.dollars >= limits.dollars
  ) {
    return { ok: false, why: "limit" };
  }

  const { control } = action;
  if (action.kind === "upload") return { ok: true };

  // Something typed into is always a field, even when the page does not say so.
  const demand = demandOf(
    action.kind === "type" ? { ...control, type: control.type || "text" } : control,
  );
  if (demand) return { ok: false, why: "demand", demand };
  if (control.href && !staysOnSite(control.href, context.home, context.approvedHosts)) {
    return { ok: false, why: "off-site" };
  }
  return { ok: true };
}
