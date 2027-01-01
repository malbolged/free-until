import { expect, test } from "vitest";
import { understand } from "../../convex/lib/ask";

/** The ways people really ask, with their spelling. Each line belongs to the job above it. */
const ASKED: Record<string, string> = {
  qr: `free qr code generator no sign up
    qr code maker without an account
    how do i make a qr code for my wifi
    QRcode for a menu
    qr cod for my wedding invitation
    create a q.r. code that does not expire
    barcode qr for a website link`,
  cutout: `remove backround from picture
    background remover no watermark
    take the background off a photo on my phone
    make the background transparent
    cut out a person from a photo
    png with transparent background free
    get rid of the background of my product picture`,
  invoice: `invoice template free download
    make an invoice without signing up
    i need to bill a client
    create invoise for freelance work
    invoicing for a one time job
    write a bill for my customer`,
  "word-to-pdf": `word to pdf
    convert docx to pdf free
    save a word document as pdf
    how to turn a doc into a pdf
    wrod to pdf
    export my word file as a pdf without watermark`,
  "pdf-to-word": `pdf to word
    convert pdf to docx
    i want to edit a pdf
    make a pdf editable
    pdf into an editable document
    change the text in a pdf`,
  "shrink-pdf": `compress pdf
    pdf too large to email
    reduce pdf size
    make a pdf smaler
    my pdf is too heavy
    pdf compressor without sign up`,
  "pdf-to-jpg": `pdf to jpg
    pdf to png free
    save a pdf page as a picture
    convert pdf to image
    turn my pdf into pictures
    pdf as jpeg`,
  "merge-pdf": `merge pdf
    combine two pdfs into one
    join pdf files
    put three pdfs together
    add one pdf to another pdf
    pdf merger no account`,
  "photos-to-pdf": `jpg to pdf
    photos to pdf on iphone
    turn scans into one pdf
    make a pdf from pictures
    pictures of my homework into a pdf
    png to pdf free`,
  "shrink-photo": `compress image
    make a jpg smaller
    photo is too big to upload
    reduce image size to 200kb
    shrink a picture for a job application
    compres photo`,
  "enlarge-photo": `make a picture bigger
    upscale image free
    enlarge a small photo
    make a blurry photo sharper
    increase image resolution
    ai image upscaler no watermark`,
  "shrink-video": `compress video
    video too big for whatsapp
    make mp4 smaller
    reduce video size for email
    shrink a movie file
    compress video for discord`,
  "video-to-gif": `video to gif
    make a gif from a clip
    turn mp4 into a gif without watermark
    gif maker`,
  "video-to-mp3": `video to mp3
    extract audio from video
    mp4 to mp3
    get the sound out of a video
    save the music from a film`,
  "heic-to-jpg": `heic to jpg
    convert heic
    cant open heic on windows
    iphone photos to jpg
    change heif to jpeg`,
  "read-aloud": `text to speech free
    read my text out loud
    voice over generator
    turn text into speech
    make a voice read this
    tts no sign up`,
  transcribe: `transcribe audio
    speech to text
    turn a voice memo into text
    write down an interview
    audio to text free
    recording to words`,
  cv: `make a cv
    resume builder that is actually free
    free resume download without paying
    curriculum vitae maker
    résumé template pdf`,
};
const all = Object.entries(ASKED).flatMap(([job, lines]) =>
  lines.split("\n").map((line) => ({ job, text: line.trim() })),
);

test("understands a hundred questions the way people type them", () => {
  const missed = all.flatMap(({ job, text }) => {
    const found = understand(text, []);
    const got = found.kind === "job" ? found.job : found.kind;
    return got === job ? [] : [`${text}: ${got}, not ${job}`];
  });
  expect(all.length).toBeGreaterThanOrEqual(100);
  expect(missed).toEqual([]);
});

test("stays quiet when it isn't one of our jobs", () => {
  const others = [
    "what is the weather",
    "book a flight",
    "translate this to french",
    "how do I sign up",
    "play some music",
    "who made this site",
    "is the sun a star",
  ];
  for (const text of others) expect(understand(text, []), text).toEqual({ kind: "lost" });
});
