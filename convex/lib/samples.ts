/** Files we made ourselves, for tools that need one. */
export type SampleFile = "pdf" | "photo" | "word";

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

/** Every word in the sample Word file. */
export const SAMPLE_WORD_TEXT =
  "Free Until sample letter. Dear reader, this file was made by hand. If you can read this line, the text survived.";
