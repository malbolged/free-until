"use node";
import { createHash } from "node:crypto";
import { Daytona } from "@daytona/sdk";
import { hear, soundType } from "./lib/hear";
import type { Check } from "./lib/stamps";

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
  logo: "logo",
  transcript: "transcript",
} as const;

/** What a reader needs on top of what the sandbox has. */
const NEEDS: Partial<Record<(typeof READS)[Expected["kind"]], string>> = {
  qr: "zxing-cpp",
  sound: "miniaudio",
  page: "pypdfium2",
  signed: "pypdfium2",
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

/** Prints plain facts about the file. It gives no opinion. */
export const READER = `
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

def photo(cv2, np):
    image = flat(cv2, np)
    if image is None:
        return
    height, width = image.shape[:2]
    facts.update(opened=True, width=width, height=height, painted=None)
    sent = cv2.imread("sent.png")
    tall, wide = sent.shape[:2]
    if abs(width / height - wide / tall) > 0.02:
        return
    # Compare at one size, a little blurred, so that only things that were added stand out.
    small = lambda one: cv2.GaussianBlur(cv2.resize(one, (400, 300), interpolation=cv2.INTER_AREA), (5, 5), 0).astype(int)
    facts["painted"] = float((np.abs(small(image) - small(sent)).max(2) > 30).mean())

def compare_page(cv2, np, image):
    """Holds a page next to ours. Fonts differ a little, so our print only has to be near its place."""
    import pypdfium2
    ours = pypdfium2.PdfDocument("sent.pdf")[0].render(scale=2).to_numpy()[:, :, :3]
    tall, wide = ours.shape[:2]
    height, width = image.shape[:2]
    if abs(width / height - wide / tall) > 0.02:
        return None, None
    grey = cv2.cvtColor(cv2.resize(image, (wide, tall), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
    near = np.ones((25, 25), np.uint8)
    print_here = cv2.cvtColor(ours, cv2.COLOR_BGR2GRAY) < 160
    lines = cv2.dilate(print_here.astype(np.uint8), near) > 0
    found = cv2.dilate((grey < 160).astype(np.uint8), near) > 0
    return float(found[print_here].mean()), float((grey[~lines] < 235).mean())

def page(cv2, np):
    image = flat(cv2, np)
    if image is None:
        return
    kept, ink = compare_page(cv2, np, image)
    facts.update(opened=True, width=image.shape[1], height=image.shape[0], print=kept, ink=ink)

def signed(cv2, np):
    import pypdfium2
    from pypdf import PdfReader
    pages = PdfReader("returned").pages
    drawn = pypdfium2.PdfDocument("returned")[0].render(scale=2, may_draw_forms=True).to_numpy()[:, :, :3]
    kept, ink = compare_page(cv2, np, drawn)
    text = " ".join((p.extract_text() or "") for p in pages)[:5000]
    facts.update(opened=True, pages=len(pages), text=text, print=kept, ink=ink)

def logo(cv2, np):
    image = flat(cv2, np)
    if image is None:
        return
    height, width = image.shape[:2]
    from rapidocr_onnxruntime import RapidOCR
    read = RapidOCR()
    seen = []
    # Big round letters are read best when small, and a small maker's name when large. The reader
    # finds nothing at all when a logo fills the whole picture, so it gets a wide white edge.
    for size in (300, 900):
        scale = size / max(height, width)
        sized = cv2.resize(image, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
        framed = cv2.copyMakeBorder(sized, 150, 150, 150, 150, cv2.BORDER_CONSTANT, value=(255, 255, 255))
        seen += [line[1] for line in read(framed)[0] or [] if float(line[2]) > 0.7]
    facts.update(opened=True, width=width, height=height, seen=seen)

def transcript():
    import re
    raw = open("returned", "rb").read()
    text = raw.decode("utf-16" if raw[:2] in (bytes([255, 254]), bytes([254, 255])) else "utf-8-sig")
    # Subtitle files carry line numbers and times that nobody said.
    text = re.sub(r"^WEBVTT.*$|^\\d+$|[\\[(]?\\d+:\\d\\d(:\\d\\d)?([.,]\\d+)?[\\])]?|-->", " ", text, flags=re.M)
    facts.update(opened=True, text=text[:5000])

def word():
    import re, zipfile
    from xml.etree import ElementTree
    parts = zipfile.ZipFile("returned")
    names = [name for name in parts.namelist() if re.fullmatch(r"word/(document|header\\d*|footer\\d*)\\.xml", name)]
    found = []
    for name in names:
        for piece in ElementTree.fromstring(parts.read(name)).iter():
            tag = piece.tag.split("}")[-1]
            # A word can be spread over several pieces. A new paragraph, tab or line ends it.
            found.append((piece.text or "") if tag == "t" else " " if tag in ("p", "tab", "br", "cr") else "")
    facts.update(opened="word/document.xml" in names, text="".join(found)[:5000])

def sound(np):
    import miniaudio
    heard = miniaudio.decode_file("returned", output_format=miniaudio.SampleFormat.SIGNED16, nchannels=1, sample_rate=16000)
    wave = np.array(heard.samples, dtype=float) / 32768
    notes = []
    for third in np.array_split(wave, 3):
        middle = third[len(third) // 5 : -(len(third) // 5) or None]
        strength = np.abs(np.fft.rfft(middle * np.hanning(len(middle))))
        notes.append(float(strength.argmax() * 16000 / len(middle)))
    facts.update(opened=True, seconds=len(wave) / 16000, notes=notes, loud=float(np.abs(wave).max()))

def unpack():
    """Some tools put even a single file in a zip. A Word file is a zip too, and stays as it is."""
    import zipfile
    if sys.argv[1] == "word" or not zipfile.is_zipfile("returned"):
        return
    with zipfile.ZipFile("returned") as parts:
        files = [part for part in parts.infolist() if not part.is_dir()]
        if len(files) == 1 and files[0].file_size < 50_000_000:
            content = parts.read(files[0])
            open("returned", "wb").write(content)

try:
    unpack()
    if sys.argv[1] == "sound":
        import numpy as np
        sound(np)
    elif sys.argv[1] == "photo":
        import cv2, numpy as np
        photo(cv2, np)
    elif sys.argv[1] == "word":
        word()
    elif sys.argv[1] == "transcript":
        transcript()
    elif sys.argv[1] in ("page", "signed", "logo"):
        import cv2, numpy as np
        {"page": page, "signed": signed, "logo": logo}[sys.argv[1]](cv2, np)
    elif sys.argv[1] == "cutout":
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
