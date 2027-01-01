"use node";
import type { Expected } from "./check";
import { heavyVideo } from "./heavyVideo";
import { iphonePhoto } from "./iphone";
import { openVideo } from "./openVideo";
import * as drawn from "./photo";
import { PHOTO, SMALL_PHOTO } from "./photo";
import {
  letterPdf,
  SAMPLE_PDF_TEXT,
  SAMPLE_WORD_TEXT,
  type SampleFile,
  samplePdf,
  SECOND_PDF_TEXT,
} from "./samples";
import { sampleVideo, TUNE, TUNE_SECONDS } from "./video";
import { SAID, sampleVoice } from "./voice";
import { sampleWord } from "./word";

type Sample = { name: string; mimeType: string; buffer: Buffer };

/** Drawing a photo takes up to a second, and one run needs the same ones more than once. */
const once = <T>(make: () => T) => {
  let made: T | undefined;
  return () => (made ??= make());
};
const heavyPhoto = once(drawn.heavyPhoto);
const samplePhoto = once(drawn.samplePhoto);
const smallPhoto = once(drawn.smallPhoto);
const threePhotos = once(drawn.threePhotos);

const JPG = { name: "sample.jpg", mimeType: "image/jpeg" };

const PDF = { mimeType: "application/pdf" };
const MP4 = { name: "sample.mp4", mimeType: "video/mp4" };

/** What the robot carries for each kind of job. We made every one of these files ourselves. */
export const SAMPLES: Record<SampleFile, () => Sample[]> = {
  pdf: () => [{ ...PDF, name: "sample.pdf", buffer: samplePdf() }],
  photo: () => [{ name: "sample.png", mimeType: "image/png", buffer: samplePhoto().photo }],
  "heavy-photo": () => [{ ...JPG, buffer: heavyPhoto() }],
  "small-photo": () => [{ ...JPG, buffer: smallPhoto() }],
  letter: () => [{ ...PDF, name: "sample.pdf", buffer: letterPdf() }],
  video: () => [{ ...MP4, buffer: sampleVideo() }],
  voice: () => [{ name: "sample.mp3", mimeType: "audio/mpeg", buffer: sampleVoice() }],
  word: () => [
    {
      name: "sample.docx",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      buffer: sampleWord(),
    },
  ],
  // Numbered, because many tools put files in the order of their names.
  "two-pdfs": () => [
    { ...PDF, name: "sample-1.pdf", buffer: letterPdf() },
    { ...PDF, name: "sample-2.pdf", buffer: letterPdf(SECOND_PDF_TEXT) },
  ],
  "three-photos": () =>
    threePhotos().map((buffer, n) => ({ ...JPG, name: `sample-${n + 1}.jpg`, buffer })),
  "heavy-video": () => [{ ...MP4, buffer: heavyVideo() }],
  "open-video": () => [{ ...MP4, buffer: openVideo() }],
  "iphone-photo": () => [{ name: "sample.heic", mimeType: "image/heic", buffer: iphonePhoto() }],
};

const EXPECTED: Record<string, (values: Record<string, string>) => Expected> = {
  "word-to-pdf": () => ({ kind: "same-text", text: SAMPLE_WORD_TEXT }),
  "pdf-to-word": () => ({ kind: "word-file", text: SAMPLE_WORD_TEXT }),
  cutout: () => ({ kind: "cutout", ...samplePhoto(), ...PHOTO }),
  "shrink-photo": () => {
    // The reader compares a small, blurred view, so the light version of the same picture will do.
    return { kind: "lighter-photo", photo: smallPhoto(), bytes: heavyPhoto().length, ...PHOTO };
  },
  "enlarge-photo": () => ({
    kind: "bigger-photo",
    photo: smallPhoto(),
    ...SMALL_PHOTO,
  }),
  "shrink-pdf": () => ({
    kind: "smaller-pdf",
    bytes: samplePdf().length,
    pages: 3,
    text: SAMPLE_PDF_TEXT,
  }),
  qr: ({ link = "" }) => ({ kind: "qr", link }),
  "video-to-mp3": () => ({ kind: "tune", notes: TUNE, seconds: TUNE_SECONDS }),
  "read-aloud": ({ text = "" }) => ({ kind: "speech", text }),
  "pdf-to-jpg": () => ({ kind: "page-picture", pdf: letterPdf() }),
  "sign-pdf": ({ signature = "" }) => ({
    kind: "signed",
    pdf: letterPdf(),
    text: SAMPLE_WORD_TEXT,
    signature,
  }),
  logo: ({ name = "" }) => ({ kind: "logo", name }),
  "merge-pdf": () => ({
    kind: "joined",
    pdf: letterPdf(),
    pages: [SAMPLE_WORD_TEXT, SECOND_PDF_TEXT],
  }),
  "photos-to-pdf": () => ({ kind: "album", photos: threePhotos() }),
  "shrink-video": () => {
    const film = heavyVideo();
    return { kind: "lighter-film", film, bytes: film.length, seconds: TUNE_SECONDS };
  },
  "video-to-gif": () => ({ kind: "moving", film: sampleVideo(), seconds: TUNE_SECONDS }),
  "heic-to-jpg": () => ({ kind: "jpg", photo: smallPhoto(), ...PHOTO }),
  transcribe: () => ({ kind: "transcript", text: SAID }),
  cv: (values) => ({ kind: "document", words: Object.values(values) }),
  invoice: (values) => ({ kind: "document", words: Object.values(values) }),
};

/** What the returned file must be like. A job we can't check must never be run. */
export function expectedOf(job: string, values: Record<string, string>): Expected {
  const expected = EXPECTED[job];
  if (!expected) throw new Error(`We don't know how to check: ${job}`);
  return expected(values);
}
