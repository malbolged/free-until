"use node";
import { Daytona } from "@daytona/sdk";
import type { Check } from "./lib/stamps";

/** What we expect the returned file to be. */
export type Expected =
  | { kind: "qr"; link: string }
  | { kind: "smaller-pdf"; bytes: number; pages: number; text: string }
  | { kind: "document"; words: string[] };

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
    const kind = expected.kind === "qr" ? "qr" : "pdf";
    const run = await sandbox.process.executeCommand(
      `python3 reader.py ${kind}`,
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

export type Facts = { opened: boolean; code?: string; pages?: number; text?: string };

/** Prints plain facts about the file. It gives no opinion. */
const READER = `
import json, sys
facts = {"opened": False}
try:
    if sys.argv[1] == "qr":
        import cv2, numpy as np
        image = cv2.imread("returned", cv2.IMREAD_UNCHANGED)
        if image is not None:
            facts["opened"] = True
            if image.ndim == 3 and image.shape[2] == 4:
                alpha = image[:, :, 3:] / 255.0
                image = (image[:, :, :3] * alpha + 255 * (1 - alpha)).astype(np.uint8)
            if image.ndim == 2:
                image = cv2.cvtColor(image, cv2.COLOR_GRAY2BGR)
            for width in (image.shape[1], 600, 1000):
                scale = width / image.shape[1]
                sized = cv2.resize(image, None, fx=scale, fy=scale, interpolation=cv2.INTER_NEAREST if scale > 1 else cv2.INTER_AREA)
                framed = cv2.copyMakeBorder(sized, 50, 50, 50, 50, cv2.BORDER_CONSTANT, value=(255, 255, 255))
                facts["code"] = cv2.QRCodeDetector().detectAndDecode(framed)[0]
                if facts["code"]:
                    break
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
    return checks;
  }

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

  checks.push(
    facts.pages === expected.pages
      ? pass("pages", "Every page is there.")
      : fail("pages", `We sent ${expected.pages} pages and got ${facts.pages ?? 0} back.`),
    bytes < expected.bytes
      ? pass("smaller", `${Math.round((1 - bytes / expected.bytes) * 100)}% smaller.`)
      : fail("smaller", "The file did not get smaller."),
  );
  const known = new Set(words(expected.text));
  const added = [...found].filter((word) => !known.has(word));
  checks.push(
    added.length === 0
      ? pass("untouched", "No text was added.")
      : fail("untouched", `Text was added: “${added.slice(0, 8).join(" ")}”.`),
  );
  return checks;
}
