import { stampText, type Verdict } from "./stamps";

const COLOURS: Record<Verdict["stamp"], string> = {
  FREE: "#0b7a3b",
  FREE_BUT: "#8a5300",
  WALL: "#cf1130",
  COULDNT_TELL: "#4a4d57",
  NO_ROBOTS: "#4a4d57",
};

/** Every letter of this font is equally wide, so the picture can be sized without drawing it. */
const LETTER = 7.25;

/**
 * A small picture with today's stamp, for a tool's own site. It always shows the stamp we stand
 * behind now, so nobody can keep a good one. Without a public stamp it says "being checked".
 */
export function badge(found: { verdict: Pick<Verdict, "stamp" | "step">; ranAt: number } | null) {
  const stamp = found ? stampText(found.verdict) : "Being checked";
  const day = found
    ? new Date(found.ranAt).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
    : "";
  const right = day ? `${stamp}, ${day}` : stamp;
  const left = "Free Until";
  const split = Math.round(left.length * LETTER + 20);
  const width = Math.round(split + right.length * LETTER + 20);
  const text = (x: number, words: string) =>
    `<text x="${x}" y="18" textLength="${Math.round(words.length * LETTER)}">${words}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="28" role="img" aria-label="${left}: ${right}"><path fill="#15161a" d="M0 0h${split}v28H0z"/><path fill="${found ? COLOURS[found.verdict.stamp] : COLOURS.COULDNT_TELL}" d="M${split} 0h${width - split}v28h-${width - split}z"/><g fill="#fff" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="12">${text(10, left)}${text(split + 10, right)}</g></svg>`;
}
