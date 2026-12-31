import type { Verdict } from "./stamps";

type Seen = { name: string; verdict: Verdict };

const list = (names: string[]) => new Intl.ListFormat("en-GB").format(names);

/** The questions people have about a job, answered from the receipts and nothing else. */
export function questionsAbout(receipts: readonly Seen[]): { ask: string; answer: string }[] {
  const having = (fits: (verdict: Verdict) => boolean) =>
    receipts.filter(({ verdict }) => fits(verdict)).map(({ name }) => name);
  const free = having(({ stamp }) => stamp === "FREE");
  const walls = having(({ stamp }) => stamp === "WALL");
  const marked = having(({ rule }) => ["check-clean", "check-untouched"].includes(rule));
  const unsure = having(({ stamp }) => stamp === "COULDNT_TELL" || stamp === "NO_ROBOTS");
  const found = [
    {
      ask: "Which ones are really free?",
      answer: free.length
        ? `${list(free)}. We got the finished file from each, and nothing was asked for.`
        : "None that we tried.",
    },
    {
      ask: "Do I have to sign up or pay?",
      answer: walls.length
        ? `${list(walls)} stopped us before the download. The receipt shows what it asked for.`
        : "None of these stopped us before the download.",
    },
    {
      ask: "Will there be a logo on my file?",
      answer: marked.length
        ? `${list(marked)} put something of their own on it.`
        : "We found none on the files we got back.",
    },
  ];
  if (unsure.length > 0) {
    found.push({
      ask: "Which ones are you not sure about?",
      answer: `${list(unsure)}. That says nothing bad about them. Try them yourself.`,
    });
  }
  return found;
}
