/** What a tool can ask for before it hands over the file. */
export const DEMANDS = ["account", "email", "phone", "card", "payment"] as const;
export type Demand = (typeof DEMANDS)[number];

export const STAMPS = ["FREE", "FREE_BUT", "WALL", "COULDNT_TELL", "NO_ROBOTS"] as const;
export type Stamp = (typeof STAMPS)[number];

/** Words copied from the page, with the step they were seen at. */
export type Quote = { text: string; step: number };

/** One question asked of the returned file, such as "does the code open the typed link?". */
export type Check = { id: string; result: "pass" | "fail" | "unknown"; detail: string };

/** Everything the judge is allowed to look at. No AI opinion appears here. */
export type RunFacts = {
  robots: "allowed" | "refused" | "unknown";
  /** A CAPTCHA or bot page. We never try to pass one. */
  botCheck: boolean;
  /** The demand that stopped the job, if one did. */
  wall: { demand: Demand; quote: Quote } | null;
  /** True only when a file was really downloaded. */
  fileReturned: boolean;
  checks: Check[];
  /** Limits the tool states about the file it gave us, such as "works for 7 days". */
  limits: Quote[];
};

export type Verdict = { stamp: Stamp; step: number | null; rule: string; because: string };
