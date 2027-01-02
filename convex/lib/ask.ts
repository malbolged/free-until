import { cleanLink } from "./link";

/** A tool as the question sees it. */
export type Known = { slug: string; name: string; startUrl: string; job: string };

export type Question =
  | { kind: "tools"; slugs: string[] }
  | { kind: "job"; job: string }
  /** A website we have never tried. */
  | { kind: "unseen"; host: string }
  | { kind: "lost" };

/** Said out loud, "QR" often comes back as "Q R" or "Q.R.". The first rule that fits wins. */
const JOBS: [job: string, says: RegExp][] = [
  ["cutout", /back ?g?round|cut ?out|transparent/i],
  ["heic-to-jpg", /\bheic\b|\bheif\b|\biphone\b.*\b(photo|picture|image)s?\b.*\bjpe?g/is],
  ["video-to-gif", /\bgifs?\b/i],
  [
    "shrink-video",
    /^(?=.*\b(videos?|films?|clips?|mp4|movies?)\b).*(shrink|compres|smal|light|reduc|squash|squeez|too (big|large|heavy))/is,
  ],
  [
    "merge-pdf",
    /^(?=.*\bpdfs?\b).*\b(merg|join|combin|put\b.*\btogether|another pdf)|\b(two|several|many|multiple) pdfs?\b.*\bone\b/is,
  ],
  [
    "photos-to-pdf",
    /\b(photos?|pictures?|images?|jpe?gs?|pngs?|scans?)\b.*\b(in)?to\b.*\bpdf|\bpdf (from|of|out of)\b.*\b(photos|pictures|images|scans)\b/is,
  ],
  [
    "enlarge-photo",
    /(photo|picture|image|jpe?g|png)s?\b.*(bigger|larger|enlarg|upscal|sharper)|(enlarg|upscal|sharpen)\w*\b.*(photo|picture|image)|\bincrease\b.*\bresolution/is,
  ],
  [
    "shrink-photo",
    /^(?=.*(photo|picture|image|jpe?g|png)).*(shrink|compres|smal|light|reduc|squash|squeez|too (big|large|heavy))/is,
  ],
  ["logo", /\blogos?\b/i],
  ["cv", /\bcvs?\b|\br[eé]sum[eé]s?(?![a-z])|curriculum/i],
  ["sign-pdf", /\bsign(ature|ing)?\b(?! ?(up|in)\b)/i],
  [
    "transcribe",
    /transcri|(voice|audio|sound|speech|recording|interview|meeting)\b.*\b(in)?to (text|words|writing)|(write|type) (down|out|up)\b/is,
  ],
  ["pdf-to-jpg", /\bpdfs?\b.*\b((in)?to|as)\b.*\b(jpe?gs?|pngs?|pictures?|images?|photos?)\b/is],
  // "Turn a PDF into Word" and "turn Word into a PDF" use the same words in another order.
  [
    "pdf-to-word",
    /\bpdfs?\b.*\b(in)?to\b.*\b(word|docx?)\b|\bword from\b.*\bpdf|\b(edit|change the text)\b.*\bpdf|\bpdfs?\b.*\bedit/is,
  ],
  ["word-to-pdf", /\b(word|wrod|docx?)\b/i],
  ["qr", /\bq[. ]?r(codes?)?\b/i],
  [
    "invoice",
    /\binvoi[cs]|\b(make|write|send|create)\b.*\bbill\b|\bbill (a|my|the) (client|customer)/is,
  ],
  ["video-to-mp3", /\bmp3\b|(sound|audio|music|song) (from|out of|of)\b.*\b(video|film|clip)/is],
  [
    "read-aloud",
    /read\b.*\b(out|aloud|loud)|text (in)?to (speech|voice)|\bvoice\b.*\bread\b|voice ?over|\btts\b/is,
  ],
  [
    "shrink-pdf",
    /^(?=.*\bpdfs?\b).*(shrink|compres|smal|reduc|squash|squeez|too (big|large|heavy))/is,
  ],
];

export const bare = (host: string) => host.toLowerCase().replace(/^www\./, "");

/** Written apart, these names are what people say about a job: "make a video smaller". */
const ALSO_WORDS = new Set(["videosmaller", "compressjpeg", "pdfcompressor"]);

/** Finds a name as whole words, however it is spaced: "QRCode Monkey" is also "QR code monkey". */
function mentions(text: string, name: string): boolean {
  const letters = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  const loose = [...letters].join(ALSO_WORDS.has(letters) ? "" : "[^a-z0-9]*");
  return new RegExp(`(?<![a-z0-9])${loose}(?![a-z0-9])`, "i").test(text);
}

/**
 * People leave the ending off: "goqr" for goQR.me. That only counts when they say nothing else,
 * because "removal" and "invoice to" are also ordinary words.
 */
function isShortFor(text: string, name: string): boolean {
  const said = text.toLowerCase().replace(/\b(is|really|actually|free)\b|[^a-z0-9]/g, "");
  return (
    said ===
    name
      .toLowerCase()
      .replace(/\.[a-z]{2,4}$/, "")
      .replace(/[^a-z0-9]/g, "")
  );
}

/** True when two addresses are the same site, or one is a part of the other. */
export const sameSite = (a: string, b: string) =>
  a === b || a.endsWith(`.${b}`) || b.endsWith(`.${a}`);

/** Works out what someone wants from what they typed or said. No AI, so it can't make up an answer. */
export function understand(text: string, tools: readonly Known[]): Question {
  const job = JOBS.find(([, says]) => says.test(text))?.[0];
  // CloudConvert does two of our jobs. When the job is mentioned too, only that one counts.
  const narrow = (found: readonly Known[]): Question => {
    const exact = found.filter((tool) => tool.job === job);
    return { kind: "tools", slugs: (exact.length ? exact : found).map(({ slug }) => slug) };
  };

  // A link is exact, so it goes first: "notpixelcut.ai" is not Pixelcut.
  const host = hostIn(text);
  const linked = host
    ? tools.filter(({ startUrl }) => sameSite(host, bare(new URL(startUrl).hostname)))
    : [];
  if (linked.length) return narrow(linked);
  if (host && !job) return { kind: "unseen", host };

  const named = tools.filter(({ name }) => mentions(text, name));
  // "The QR Code Generator" must not also bring up a tool with a shorter name inside it.
  const longest = Math.max(0, ...named.map(({ name }) => name.length));
  if (longest) return narrow(named.filter(({ name }) => name.length === longest));

  if (job) return { kind: "job", job };
  const short = tools.filter(({ name }) => isShortFor(text, name));
  return short.length ? narrow(short) : { kind: "lost" };
}

function hostIn(text: string): string | null {
  for (const word of text.split(/\s+/)) {
    const link = cleanLink(word.replace(/[?!.,;:)"'”’]+$/, ""));
    if (link) return bare(new URL(link).hostname);
  }
  return null;
}
