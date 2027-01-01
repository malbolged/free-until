/** Files we made ourselves, for tools that need one. */
export const SAMPLE_FILES = [
  "pdf",
  "photo",
  "word",
  "heavy-photo",
  "small-photo",
  "video",
  "letter",
  "voice",
  "two-pdfs",
  "three-photos",
  "heavy-video",
  "open-video",
  "iphone-photo",
] as const;
export type SampleFile = (typeof SAMPLE_FILES)[number];

/** Every word in the sample, so we can tell when a tool adds its own. */
export const SAMPLE_PDF_TEXT = "Free Until sample, page 1 of 3, page 2 of 3, page 3 of 3";

/** A three-page PDF we made ourselves. Its raw images leave plenty of room to shrink. */
export function samplePdf(): Buffer {
  const width = 420;
  const height = 420;
  const objects: Buffer[] = [];
  const add = (head: string, body?: Buffer) =>
    objects.push(
      body
        ? Buffer.concat([Buffer.from(`${head}\nstream\n`), body, Buffer.from("\nendstream")])
        : Buffer.from(head),
    );

  add("<< /Type /Catalog /Pages 2 0 R >>");
  add("<< /Type /Pages /Kids [4 0 R 7 0 R 10 0 R] /Count 3 >>");
  add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  for (let page = 0; page < 3; page++) {
    const first = 4 + page * 3;
    const pixels = Buffer.alloc(width * height * 3);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const wave = Math.sin((x + page * 40) / 23) + Math.cos(y / 31);
        const grain = ((x * 73 + y * 151 + page * 7) % 17) - 8;
        const at = (y * width + x) * 3;
        pixels[at] = 140 + wave * 45 + grain;
        pixels[at + 1] = 120 + wave * 30 + (y / height) * 60 + grain;
        pixels[at + 2] = 100 + (x / width) * 90 + grain;
      }
    }
    const text = Buffer.from(
      `BT /F1 22 Tf 72 760 Td (Free Until sample, page ${page + 1} of 3) Tj ET\nq 420 0 0 420 72 300 cm /Im0 Do Q`,
    );
    add(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> /XObject << /Im0 ${first + 2} 0 R >> >> /Contents ${first + 1} 0 R >>`,
    );
    add(`<< /Length ${text.length} >>`, text);
    add(
      `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Length ${pixels.length} >>`,
      pixels,
    );
  }

  return bind(objects);
}

/** The sample letter as a one-page PDF with plain text in it, for tools that make it editable. */
export function letterPdf(words = SAMPLE_WORD_TEXT): Buffer {
  const lines = words.split(/(?<=\.) /);
  const text = `BT /F1 14 Tf 72 740 Td 28 TL ${lines.map((line) => `(${line}) Tj T*`).join(" ")} ET`;
  return bind(
    [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Kids [4 0 R] /Count 1 >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents 5 0 R >>",
      `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    ].map((object) => Buffer.from(object)),
  );
}

/** Puts numbered parts into one PDF file, with the list of where each one starts. */
function bind(objects: Buffer[]): Buffer {
  const header = Buffer.from("%PDF-1.4\n");
  const parts: Buffer[] = [header];
  const offsets: number[] = [];
  let size = header.length;
  const push = (part: Buffer) => {
    parts.push(part);
    size += part.length;
  };
  objects.forEach((object, i) => {
    offsets.push(size);
    push(Buffer.from(`${i + 1} 0 obj\n`));
    push(object);
    push(Buffer.from("\nendobj\n"));
  });
  const xref = size;
  push(
    Buffer.from(
      `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`,
    ),
  );
  push(
    Buffer.from(
      `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`,
    ),
  );
  return Buffer.concat(parts);
}

/** The second of the two PDFs to join. None of its words make sense before the letter. */
export const SECOND_PDF_TEXT =
  "Second file. This page belongs after the letter. Nothing else should follow it.";

/** Every word in the sample Word file. */
export const SAMPLE_WORD_TEXT =
  "Free Until sample letter. Dear reader, this file was made by hand. If you can read this line, the text survived.";
