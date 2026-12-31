"use node";
import type { Expected } from "../daytona";
import { heavyPhoto, PHOTO, samplePhoto, SMALL_PHOTO, smallPhoto } from "./photo";
import {
  letterPdf,
  SAMPLE_PDF_TEXT,
  SAMPLE_WORD_TEXT,
  type SampleFile,
  samplePdf,
} from "./samples";
import { sampleVideo, TUNE, TUNE_SECONDS } from "./video";
import { SAID, sampleVoice } from "./voice";
import { sampleWord } from "./word";

type Sample = { name: string; mimeType: string; buffer: Buffer };

const JPG = { name: "sample.jpg", mimeType: "image/jpeg" };

/** What the robot carries for each kind of job. We made every one of these files ourselves. */
export const SAMPLES: Record<SampleFile, () => Sample> = {
  pdf: () => ({ name: "sample.pdf", mimeType: "application/pdf", buffer: samplePdf() }),
  photo: () => ({ name: "sample.png", mimeType: "image/png", buffer: samplePhoto().photo }),
  "heavy-photo": () => ({ ...JPG, buffer: heavyPhoto() }),
  "small-photo": () => ({ ...JPG, buffer: smallPhoto() }),
  letter: () => ({ name: "sample.pdf", mimeType: "application/pdf", buffer: letterPdf() }),
  video: () => ({ name: "sample.mp4", mimeType: "video/mp4", buffer: sampleVideo() }),
  voice: () => ({ name: "sample.mp3", mimeType: "audio/mpeg", buffer: sampleVoice() }),
  word: () => ({
    name: "sample.docx",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: sampleWord(),
  }),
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
