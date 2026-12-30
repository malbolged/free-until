"use node";
import { Daytona } from "@daytona/sdk";
import type { Check } from "./lib/stamps";

/** What we expect the returned file to be. */
export type Expected =
  | { kind: "qr"; link: string }
  | { kind: "smaller-pdf"; bytes: number; pages: number; text: string }
  | { kind: "same-text"; text: string }
  | { kind: "document"; words: string[] }
  /** `subject` marks the pixels that should stay. */
  | { kind: "cutout"; photo: Buffer; subject: Buffer; width: number; height: number };

const READS = {
  qr: "qr",
  "smaller-pdf": "pdf",
  "same-text": "pdf",
  document: "pdf",
  cutout: "cutout",
} as const;

/** Opens a file from a stranger's website inside a throwaway sandbox, never on our own server. */
export async function inspect(file: Buffer, expected: Expected): Promise<Check[]> {
  const daytona = new Daytona({ apiKey: process.env.DAYTONA_API_KEY ?? "" });
  const sandbox = await daytona.v0.create({
    language: "python",
    ephemeral: true,
    autoStopInterval: 5,
  });
  try {
    await sandbox.fs.uploadFile(file, "returned");
    await sandbox.fs.uploadFile(Buffer.from(READER), "reader.py");
    if (expected.kind === "cutout") {
      await sandbox.fs.uploadFile(expected.photo, "sent.png");
      await sandbox.fs.uploadFile(expected.subject, "subject.png");
    }
    const kind = READS[expected.kind];
    const setup = kind === "qr" ? "pip install -q zxing-cpp >/dev/null 2>&1; " : "";
    const run = await sandbox.process.executeCommand(
      `${setup}python3 reader.py ${kind}`,
      undefined,
      undefined,
      40,
    );
    const line = run.result.split("\n").find((text) => text.startsWith("FACTS "));
    if (!line) return [unknown("opens", "We could not open the file.")];
    return check(JSON.parse(line.slice(6)) as Facts, file.length, expected);
  } finally {
    await sandbox.delete();
  }
}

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
  painted?: number;
  pages?: number;
  text?: string;
};

/** Prints plain facts about the file. It gives no opinion. */
const READER = `
import json, sys
facts = {"opened": False}

def flat(cv2, np):
    image = cv2.imread("returned", cv2.IMREAD_UNCHANGED)
    if image is not None and image.ndim == 3 and image.shape[2] == 4:
        alpha = image[:, :, 3:] / 255.0
        image = (image[:, :, :3] * alpha + 255 * (1 - alpha)).astype(np.uint8)
    if image is not None and image.ndim == 2:
        image = cv2.cvtColor(image, cv2.COLOR_GRAY2BGR)
    return image

def decode(cv2, image):
    for width in (image.shape[1], 600, 1000):
        scale = width / image.shape[1]
        sized = cv2.resize(image, None, fx=scale, fy=scale, interpolation=cv2.INTER_NEAREST if scale > 1 else cv2.INTER_AREA)
        framed = cv2.copyMakeBorder(sized, 50, 50, 50, 50, cv2.BORDER_CONSTANT, value=(255, 255, 255))
        text = cv2.QRCodeDetector().detectAndDecode(framed)[0]
        if text:
            return text
    # A second reader, closer to what phones use, copes with codes that have a logo on them.
    import zxingcpp
    found = zxingcpp.read_barcodes(framed)
    return found[0].text if found else ""

def mixed_squares(cv2, np, image):
    """Every square of a clean code is one colour. Counts those that are not."""
    grey = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    dark = grey < 128
    rows, cols = np.where(dark.any(1))[0], np.where(dark.any(0))[0]
    box = grey[rows[0]:rows[-1] + 1, cols[0]:cols[-1] + 1]
    ring = np.array([[max(abs(r - 3), abs(c - 3)) != 2 for c in range(7)] for r in range(7)])
    for side in range(21, 78, 4):
        size = box.shape[1] / side
        if size < 3 or abs(box.shape[0] - box.shape[1]) > size:
            continue
        middle = ((np.arange(side) + 0.5) * size).astype(int).clip(0, min(box.shape) - 1)
        squares = box[np.ix_(middle, middle)] < 128
        # The three big corner squares only line up when we guessed the size of the code right.
        corners = [squares[:7, :7], squares[:7, -7:], squares[-7:, :7]]
        if sum(int((corner == ring).sum()) for corner in corners) < 145:
            continue
        spans = [(int((n + 0.3) * size), int((n + 0.7) * size) + 1) for n in range(side)]
        cells = [box[a:b, c:d] for a, b in spans for c, d in spans]
        return sum(int(cell.max()) - int(cell.min()) > 90 for cell in cells)
    return None

def cutout(cv2, np):
    image = cv2.imread("returned", cv2.IMREAD_UNCHANGED)
    if image is None:
        return
    if image.dtype == np.uint16:
        image = (image // 257).astype(np.uint8)
    height, width = image.shape[:2]
    facts.update(opened=True, width=width, height=height, cleared=None)
    sent, subject = cv2.imread("sent.png"), cv2.imread("subject.png", cv2.IMREAD_GRAYSCALE)
    tall, wide = subject.shape
    # A picture cropped to its subject no longer lines up with ours, so we don't compare it.
    if abs(width / height - wide / tall) > 0.02:
        return
    image = cv2.resize(image, (wide, tall), interpolation=cv2.INTER_AREA)
    clear = image[:, :, 3] if image.ndim == 3 and image.shape[2] == 4 else np.full((tall, wide), 255, np.uint8)
    # Edges are a matter of taste, so only look well inside and well outside the subject.
    near = np.ones((25, 25), np.uint8)
    inside = cv2.erode(subject, near) > 250
    outside = cv2.dilate(subject, near) < 5
    colour = cv2.cvtColor(image, cv2.COLOR_GRAY2BGR) if image.ndim == 2 else image[:, :, :3]
    solid = inside & (clear > 200)
    other = np.abs(colour.astype(int) - sent.astype(int)).max(2) > 60
    facts.update(
        cleared=float((clear[outside] < 30).mean()),
        kept=float((clear[inside] > 200).mean()),
        painted=float((other & solid).sum() / max(1, solid.sum())),
    )

try:
    if sys.argv[1] == "cutout":
        import cv2, numpy as np
        cutout(cv2, np)
    elif sys.argv[1] == "qr":
        import cv2, numpy as np
        image = flat(cv2, np)
        if image is not None:
            facts["opened"] = True
            facts["mixed"] = mixed_squares(cv2, np, image)
            facts["code"] = decode(cv2, image)
    else:
        from pypdf import PdfReader
        pages = PdfReader("returned").pages
        facts.update(opened=True, pages=len(pages), text=" ".join((p.extract_text() or "") for p in pages)[:5000])
except Exception as error:
    facts["error"] = type(error).__name__
print("FACTS " + json.dumps(facts))
`;

const pass = (id: string, detail: string): Check => ({ id, result: "pass", detail });
const fail = (id: string, detail: string): Check => ({ id, result: "fail", detail });
const unknown = (id: string, detail: string): Check => ({ id, result: "unknown", detail });
const words = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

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

  const found = new Set(words(facts.text ?? ""));
  if (expected.kind === "document") {
    const missing = expected.words.filter((text) => !words(text).every((word) => found.has(word)));
    checks.push(
      missing.length === 0
        ? pass("content", "Everything we typed is in the file.")
        : unknown("content", `We could not find: ${missing.join(", ")}.`),
    );
    return checks;
  }

  const known = new Set(words(expected.text));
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
      [...known].every((word) => found.has(word))
        ? pass("content", "Every word is still there.")
        : unknown("content", "We could not find all of our words in the file."),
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

function checkCutout(facts: Facts, sent: { width: number; height: number }): Check[] {
  const { width = 0, height = 0, cleared, kept = 0, painted = 0 } = facts;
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
