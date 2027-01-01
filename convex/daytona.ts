"use node";
import { createHash } from "node:crypto";
import { Daytona } from "@daytona/sdk";
import { check, type Expected, type Facts, unknown } from "./lib/check";
import { hear, soundType } from "./lib/hear";
import { READER } from "./lib/reader";
import type { Check } from "./lib/stamps";

const READS = {
  qr: "qr",
  "smaller-pdf": "pdf",
  "same-text": "pdf",
  document: "pdf",
  "word-file": "word",
  tune: "sound",
  speech: "sound",
  "lighter-photo": "photo",
  "bigger-photo": "photo",
  cutout: "cutout",
  "page-picture": "page",
  signed: "signed",
  joined: "joined",
  album: "album",
  "lighter-film": "film",
  moving: "film",
  jpg: "photo",
  logo: "logo",
  transcript: "transcript",
} as const;

/** What a reader needs on top of what the sandbox has. */
const NEEDS: Partial<Record<(typeof READS)[Expected["kind"]], string>> = {
  qr: "zxing-cpp",
  sound: "miniaudio",
  page: "pypdfium2",
  signed: "pypdfium2",
  joined: "pypdfium2",
  album: "pypdfium2",
  film: "av",
  logo: "rapidocr-onnxruntime",
};

/** Fetches the address in the file `link`, and says what arrived. */
const FETCH = `
import hashlib, urllib.request
file = urllib.request.urlopen(open("link").read(), timeout=20).read(60_000_000)
open("returned", "wb").write(file)
print("SUM " + hashlib.sha256(file).hexdigest())
`;

type Sandbox = Awaited<ReturnType<Daytona["v0"]["create"]>>;

/** Everything we send costs money, so a big file is fetched by the sandbox itself when it can. */
async function deliver(sandbox: Sandbox, file: Buffer, link?: string) {
  if (link && file.length > 50_000) {
    await sandbox.fs.uploadFile(Buffer.from(link), "link");
    await sandbox.fs.uploadFile(Buffer.from(FETCH), "fetch.py");
    const sum = createHash("sha256").update(file).digest("hex");
    const run = await sandbox.process
      .executeCommand("python3 fetch.py; rm -f link", undefined, undefined, 30)
      .catch(() => null);
    if (run?.result.includes(`SUM ${sum}`)) return;
    console.warn("The sandbox could not fetch the file:", run?.result.slice(-200));
  }
  await sandbox.fs.uploadFile(file, "returned");
}

/** Opens a file from a stranger's website inside a throwaway sandbox, never on our own server. */
export async function inspect(file: Buffer, expected: Expected, link?: string): Promise<Check[]> {
  const daytona = new Daytona({ apiKey: process.env.DAYTONA_API_KEY ?? "" });
  const sandbox = await daytona.v0.create({
    language: "python",
    ephemeral: true,
    autoStopInterval: 5,
  });
  try {
    await deliver(sandbox, file, link);
    await sandbox.fs.uploadFile(Buffer.from(READER), "reader.py");
    if ("photo" in expected) await sandbox.fs.uploadFile(expected.photo, "sent.png");
    if ("pdf" in expected) await sandbox.fs.uploadFile(expected.pdf, "sent.pdf");
    if ("film" in expected) await sandbox.fs.uploadFile(expected.film, "sent.mp4");
    if (expected.kind === "album") {
      for (const [n, photo] of expected.photos.entries()) {
        await sandbox.fs.uploadFile(photo, `sent-${n}.jpg`);
      }
    }
    if (expected.kind === "cutout") {
      await sandbox.fs.uploadFile(expected.subject, "subject.png");
    }
    const kind = READS[expected.kind];
    const needs = NEEDS[kind];
    const setup = needs ? `pip install -q ${needs} >/dev/null 2>&1; ` : "";
    const run = await sandbox.process.executeCommand(
      `${setup}python3 reader.py ${kind}`,
      undefined,
      undefined,
      // Reading words in a picture takes the longest, about fifteen seconds.
      70,
    );
    const line = run.result.split("\n").find((text) => text.startsWith("FACTS "));
    if (!line?.includes('"opened": true')) console.warn(`${kind}:`, run.result.slice(-500));
    if (!line) return [unknown("opens", "We could not open the file.")];
    const facts = JSON.parse(line.slice(6)) as Facts;
    if (expected.kind === "speech" && facts.opened) {
      facts.text = await hear(new Uint8Array(file).buffer, soundType(file), 2000);
    }
    return check(facts, file.length, expected);
  } finally {
    await sandbox.delete();
  }
}
