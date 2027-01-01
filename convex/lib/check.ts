import type { Check } from "./stamps";

/** What we expect the returned file to be. */
export type Expected =
  | { kind: "qr"; link: string }
  | { kind: "smaller-pdf"; bytes: number; pages: number; text: string }
  | { kind: "same-text"; text: string }
  | { kind: "document"; words: string[] }
  | { kind: "word-file"; text: string }
  | { kind: "tune"; notes: number[]; seconds: number }
  | { kind: "speech"; text: string }
  | { kind: "lighter-photo"; bytes: number; photo: Buffer; width: number; height: number }
  | { kind: "bigger-photo"; photo: Buffer; width: number; height: number }
  /** One page of our PDF as a picture. */
  | { kind: "page-picture"; pdf: Buffer }
  | { kind: "signed"; pdf: Buffer; text: string; signature: string }
  | { kind: "logo"; name: string }
  | { kind: "transcript"; text: string }
  /** `subject` marks the pixels that should stay. */
  | { kind: "cutout"; photo: Buffer; subject: Buffer; width: number; height: number };

export type Facts = {
  opened: boolean;
  code?: string;
  /** Squares of the code that are not one plain colour. Null when we could not measure it. */
  mixed?: number | null;
  /** Size of a returned picture. */
  width?: number;
  height?: number;
  /** How much of the background became see-through, from 0 to 1. Null when it can't be compared. */
  cleared?: number | null;
  /** How much of the subject is still there, from 0 to 1. */
  kept?: number;
  /** How much of the subject has other colours than we sent, from 0 to 1. */
  painted?: number | null;
  /** Length of a returned sound, its loudest note in each third, and how loud it gets, 0 to 1. */
  seconds?: number;
  notes?: number[];
  loud?: number;
  pages?: number;
  text?: string;
  /** How much of our own print is still there, from 0 to 1. */
  print?: number | null;
  /** New ink on the parts of the page we left white, from 0 to 1. */
  ink?: number | null;
  /** Words seen in a picture. */
  seen?: string[];
};

const pass = (id: string, detail: string): Check => ({ id, result: "pass", detail });
const fail = (id: string, detail: string): Check => ({ id, result: "fail", detail });
export const unknown = (id: string, detail: string): Check => ({ id, result: "unknown", detail });
const words = (text: string): string[] => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** Compares the facts with what was asked for. Plain rules, tested on their own. */
export function check(facts: Facts, bytes: number, expected: Expected): Check[] {
  if (!facts.opened) return [unknown("opens", "We could not open the file.")];
  const checks = [pass("opens", "The file opens.")];

  if (expected.kind === "qr") {
    if (!facts.code) return [...checks, unknown("destination", "We could not read the code.")];
    const same = facts.code.replace(/\/$/, "") === expected.link.replace(/\/$/, "");
    checks.push(
      same
        ? pass("destination", "The code holds exactly the link we typed.")
        : fail("destination", `The code holds ${facts.code.slice(0, 80)}, not the link we typed.`),
    );
    checks.push(
      typeof facts.mixed !== "number"
        ? unknown("clean", "We could not check whether anything is printed over the code.")
        : facts.mixed < 5
          ? pass("clean", "Nothing is printed over the code.")
          : fail("clean", "Something else is printed over part of the code."),
    );
    return checks;
  }

  if (expected.kind === "cutout") return [...checks, ...checkCutout(facts, expected)];
  if (expected.kind === "lighter-photo" || expected.kind === "bigger-photo") {
    return [...checks, ...checkPhoto(facts, bytes, expected)];
  }

  if (expected.kind === "tune") return [...checks, ...checkTune(facts, expected)];
  if (expected.kind === "page-picture") return [...checks, ...checkPage(facts)];
  if (expected.kind === "signed") return [...checks, ...checkSigned(facts, expected)];
  if (expected.kind === "logo") return [...checks, ...checkLogo(facts, expected.name)];
  if (expected.kind === "transcript") {
    return [...checks, ...checkTranscript(facts.text ?? "", expected.text)];
  }
  if (expected.kind === "speech") return [...checks, ...checkSpeech(facts, expected.text)];

  const found = new Set(words(facts.text ?? ""));
  if (expected.kind === "document") {
    const missing = expected.words.filter((text) => !words(text).every((word) => found.has(word)));
    checks.push(
      missing.length === 0
        ? pass("content", "Everything we typed is in the file.")
        : unknown("content", `We could not find: ${missing.join(", ")}.`),
    );
    const credit = makersLine(facts.text ?? "");
    if (credit) checks.push(fail("clean", `The maker put its own line in it: “${credit}”.`));
    return checks;
  }

  const known = new Set(words(expected.text));
  const lost = [...known].filter((word) => !found.has(word));
  if (expected.kind === "smaller-pdf") {
    checks.push(
      facts.pages === expected.pages
        ? pass("pages", "Every page is there.")
        : fail("pages", `We sent ${expected.pages} pages and got ${facts.pages ?? 0} back.`),
      bytes < expected.bytes
        ? pass("smaller", `${Math.round((1 - bytes / expected.bytes) * 100)}% smaller.`)
        : fail("smaller", "The file did not get smaller."),
    );
  } else {
    checks.push(
      lost.length === 0
        ? pass("content", "Every word is still there.")
        : expected.kind === "word-file" && found.size === 0
          ? fail("content", "The Word file holds only a picture, so you can’t edit the text.")
          : unknown(
              "content",
              `We could not find these words of ours: ${lost.slice(0, 8).join(", ")}.`,
            ),
    );
  }
  const added = [...found].filter((word) => !known.has(word));
  checks.push(
    added.length === 0
      ? pass("untouched", "No text was added.")
      : fail("untouched", `Text was added: “${added.slice(0, 8).join(" ")}”.`),
  );
  return checks;
}

/** A line such as "Created with SomeTool", which nobody asked for. A name has a capital or a dot. */
export function makersLine(text: string): string | null {
  const line = text
    .replace(/\s+/g, " ")
    .match(
      /\b([Mm]ade|[Cc]reated|[Bb]uilt|[Gg]enerated|[Dd]esigned|[Pp]roduced|[Pp]owered) (for free )?(with|by|using|on|at) ([A-Z][\w.]*( [A-Z][\w.]*)?|\w+\.\w[\w.]*)/,
    );
  return line?.[0] ?? null;
}

function checkPage({ width = 0, print, ink }: Facts): Check[] {
  if (typeof print !== "number" || typeof ink !== "number") {
    return [unknown("content", "It has another shape than our page, so we could not compare it.")];
  }
  return [
    print > 0.95
      ? pass("content", "Every line of the page is in the picture.")
      : unknown("content", "Part of our page is missing from the picture."),
    ink < 0.0005
      ? pass("clean", "Nothing was added.")
      : fail("clean", "Something was added to it."),
    width >= 590
      ? pass("size", `It is ${width} pixels wide, enough to read.`)
      : fail("size", `It is only ${width} pixels wide, too small to read well.`),
  ];
}

/** A signature often comes with its date. That is part of signing, and no line of the maker's. */
const SIGNED_ON =
  /^(signed|date|on|at|by|\d+(st|nd|rd|th|z|t\d+)?|am|pm|utc|gmt|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)$/;

function checkSigned(
  { pages = 0, text = "", print, ink }: Facts,
  sent: { text: string; signature: string },
): Check[] {
  const found = new Set(words(text));
  const known = new Set(words(`${sent.text} ${sent.signature}`));
  const added = [...found].filter((word) => !known.has(word) && !SIGNED_ON.test(word));
  const whole = typeof print === "number" && print > 0.95;
  return [
    pages === 1 && whole
      ? pass("content", "Our letter is still there.")
      : unknown("content", "The letter does not look the way we sent it."),
    typeof ink === "number" && ink > 0.0002
      ? pass("signed", "The signature is on the page.")
      : // We may have failed to place it, so this is no proof against the tool.
        unknown("signed", "We can’t find the signature on the page."),
    added.length === 0
      ? pass("untouched", "No text was added.")
      : fail("untouched", `Text was added: “${added.slice(0, 8).join(" ")}”.`),
  ];
}

/** Fancy letters are hard to read, so a missing name is our problem. Extra words are not. */
function checkLogo({ width = 0, height = 0, seen = [] }: Facts, name: string): Check[] {
  const letters = (text: string) => words(text).join("");
  const wanted = letters(name);
  const extra = [...new Set(seen)].filter((line) => {
    const read = letters(line);
    return read.length >= 5 && !wanted.includes(read) && !read.includes(wanted);
  });
  const all = letters(seen.join(" "));
  const there = words(name).every((word) => all.includes(word));
  const large = Math.max(width, height);
  return [
    there
      ? pass("content", "The name is on it.")
      : unknown("content", "We could not read the name on it."),
    // Without the name, the other words may just be our own reader's mistakes.
    extra.length === 0
      ? pass("clean", "Nothing else is written on it.")
      : there
        ? fail("clean", `Something else is written on it: “${extra.slice(0, 3).join(" ")}”.`)
        : unknown("clean", "We could not read everything on it."),
    // Text logos are as big as their letters, so only a thumbnail counts as a catch.
    large >= 300
      ? pass("size", `It is ${width} × ${height} pixels.`)
      : fail("size", `It is small: ${width} × ${height} pixels.`),
  ];
}

function checkTranscript(text: string, sent: string): Check[] {
  const said = words(sent);
  const heard = words(text);
  const missed = said.filter((word) => !heard.includes(word));
  const last = said.slice(-6).filter((word) => heard.includes(word)).length;
  const credit = makersLine(text);
  return [
    missed.length <= said.length * 0.2
      ? pass("content", "It wrote down what was said.")
      : last === 0 && heard.length > 3
        ? fail("content", "It stops before the recording ends.")
        : unknown("content", "Too many of our words are missing or different."),
    credit
      ? fail("clean", `The maker put its own line in it: “${credit}”.`)
      : pass("clean", "The maker added no line of its own."),
  ];
}

function checkTune(
  { seconds = 0, notes = [], loud = 0 }: Facts,
  sent: { notes: number[]; seconds: number },
): Check[] {
  if (loud < 0.01) return [fail("sound", "The file is silent.")];
  const long = `It is ${seconds.toFixed(1)} seconds long, and our film is ${sent.seconds}.`;
  const same = sent.notes.every((note, n) => Math.abs((notes[n] ?? 0) - note) < 8);
  return [
    Math.abs(seconds - sent.seconds) < 0.5
      ? pass("length", "It is as long as our film.")
      : fail("length", long),
    same ? pass("sound", "It plays our tune.") : unknown("sound", "We don't hear our tune in it."),
  ];
}

/** Speech is written down by AssemblyAI, which can mishear a word or two, so we allow for that. */
function checkSpeech({ text = "", loud = 0 }: Facts, sent: string): Check[] {
  if (loud < 0.01) return [fail("sound", "The file is silent.")];
  const said = words(sent);
  const heard = words(text);
  const missed = said.filter((word) => !heard.includes(word));
  const added = heard.filter((word) => !said.includes(word));
  return [
    missed.length <= said.length * 0.15
      ? pass("content", "It says everything we typed.")
      : unknown("content", "We did not hear all of our words."),
    added.length < 5
      ? pass("untouched", "Nothing was added.")
      : fail("untouched", `It also says: “${added.slice(0, 12).join(" ")}”.`),
  ];
}

function checkPhoto(
  { width = 0, height = 0, painted }: Facts,
  bytes: number,
  sent: Extract<Expected, { kind: "lighter-photo" | "bigger-photo" }>,
): Check[] {
  const sizes = `${width} × ${height}, and we sent ${sent.width} × ${sent.height}`;
  const checks: Check[] = [];
  if (sent.kind === "lighter-photo") {
    checks.push(
      bytes < sent.bytes
        ? pass("lighter", `${Math.round((1 - bytes / sent.bytes) * 100)}% lighter.`)
        : fail("lighter", "The file did not get lighter."),
      width >= sent.width && height >= sent.height
        ? pass("size", "It is still as wide and as high as before.")
        : fail("size", `It came back smaller: ${sizes}.`),
    );
  } else {
    checks.push(
      width >= sent.width * 1.9 && height >= sent.height * 1.9
        ? pass("bigger", `It is at least two times bigger: ${sizes}.`)
        : fail("bigger", `We wanted it two times bigger. It is ${sizes}.`),
    );
  }
  checks.push(
    typeof painted !== "number"
      ? unknown("clean", "The picture was cropped, so we could not compare it.")
      : painted < 0.002
        ? pass("clean", "Nothing is printed over the picture.")
        : painted < 0.5
          ? fail("clean", "Something is printed over the picture.")
          : unknown("clean", "It looks too different from our photo to compare."),
  );
  return checks;
}

function checkCutout(facts: Facts, sent: { width: number; height: number }): Check[] {
  const { width = 0, height = 0, cleared, kept = 0 } = facts;
  const painted = facts.painted ?? 0;
  const checks: Check[] = [];
  if (typeof cleared !== "number") {
    checks.push(unknown("removed", "The picture was cropped, so we could not compare it."));
  } else {
    checks.push(
      cleared > 0.998
        ? pass("removed", "The whole background is gone.")
        : cleared < 0.1
          ? fail("removed", "The background is not see-through.")
          : unknown("removed", "Something is left around the subject. We can't tell why."),
      // Losing a piece can be an honest mistake by the tool, so it is no proof of a catch.
      kept > 0.97
        ? pass("whole", "The subject is all there.")
        : unknown("whole", "Part of the subject is missing."),
      painted < 0.005
        ? pass("clean", "Nothing is printed over the picture.")
        : fail("clean", "Something is printed over the picture."),
    );
    checks.push(
      width >= sent.width && height >= sent.height
        ? pass("size", `It is as large as the photo we sent: ${sent.width} × ${sent.height}.`)
        : fail(
            "size",
            `It came back smaller: ${width} × ${height}, and we sent ${sent.width} × ${sent.height}.`,
          ),
    );
  }
  return checks;
}
