import type { SampleFile } from "./samples";

type Tool = {
  slug: string;
  name: string;
  startUrl: string;
  termsUrl: string | null;
  /** The terms let us use the result, but not show it. */
  keepPrivate?: true;
};
type Job = {
  slug: string;
  title: string;
  /** What the browser is asked to do. */
  task: string;
  values: Record<string, string>;
  file: SampleFile | null;
  tools: Tool[];
};

/** The day we read the terms of the newest tools. Older ones keep their own date. Tools whose terms bar robots are not listed at all. */
export const TERMS_READ_AT = Date.UTC(2026, 11, 31);

/** We looked at more than this many others. Their terms rule a test like ours out, or can't be read. */
export const LEFT_OUT = 100;

/** Every job we do and every tool we may visit. Nothing outside this list is ever run. */
export const CATALOG: Job[] = [
  {
    slug: "word-to-pdf",
    title: "Turn a Word file into a PDF",
    task: "Turn the sample Word file into a PDF, then download the PDF.",
    values: {},
    file: "word",
    tools: [
      {
        slug: "cloudconvert-word",
        name: "CloudConvert",
        startUrl: "https://cloudconvert.com/docx-to-pdf",
        termsUrl: "https://cloudconvert.com/terms",
      },
      {
        slug: "pdf-resizer-word",
        name: "PDF Resizer",
        startUrl: "https://pdfresizer.com/docx-to-pdf",
        termsUrl: null,
      },
      {
        slug: "anyconv",
        name: "AnyConv",
        startUrl: "https://anyconv.com/docx-to-pdf-converter/",
        termsUrl: "https://anyconv.com/terms/",
      },
      {
        slug: "bigpdf",
        name: "11zon BigPDF",
        startUrl: "https://bigpdf.11zon.com/en/word-to-pdf/",
        termsUrl: "https://policies.11zon.com/en/terms/",
      },
      {
        slug: "conversion-tools-word",
        name: "Conversion Tools",
        startUrl: "https://conversiontools.io/convert/word-to-pdf",
        termsUrl: "https://conversiontools.io/terms-of-use",
      },
      {
        slug: "docfly-word",
        name: "DocFly",
        startUrl: "https://www.docfly.com/word-to-pdf",
        termsUrl: "https://www.docfly.com/terms",
      },
      {
        slug: "foxit-word",
        name: "Foxit",
        startUrl: "https://www.foxit.com/word-to-pdf/",
        termsUrl: "https://www.foxit.com/product/terms-of-service/",
      },
      {
        slug: "go4convert-word",
        name: "Go4Convert",
        startUrl: "https://go4convert.com/",
        termsUrl: "https://go4convert.com/terms",
      },
    ],
  },
  {
    slug: "cutout",
    title: "Remove a photo background",
    task: "Remove the background from the sample photo, then download the picture.",
    values: {},
    file: "photo",
    tools: [
      {
        slug: "pixelcut",
        name: "Pixelcut",
        startUrl: "https://www.pixelcut.ai/background-remover",
        termsUrl: "https://www.pixelcut.ai/terms",
      },
      {
        slug: "removal-ai",
        name: "Removal.ai",
        startUrl: "https://removal.ai/upload/",
        termsUrl: "https://removal.ai/terms-conditions/",
        keepPrivate: true,
      },
      {
        slug: "bgremover-org",
        name: "BGRemover.org",
        startUrl: "https://bgremover.org/",
        termsUrl: "https://bgremover.org/terms-and-conditions",
      },
      {
        slug: "bgsub",
        name: "BgSub",
        startUrl: "https://bgsub.com/app",
        termsUrl: "https://bgsub.com/terms",
      },
      {
        slug: "experte",
        name: "EXPERTE",
        startUrl: "https://www.experte.com/background-remover",
        termsUrl: null,
      },
      {
        slug: "bannerbear",
        name: "Bannerbear",
        startUrl: "https://www.bannerbear.com/tools/image/free-online-background-remover/",
        termsUrl: "https://www.bannerbear.com/terms/",
      },
      {
        slug: "cutbg",
        name: "cutbg",
        startUrl: "https://www.cutbg.org/remove-background",
        termsUrl: null,
      },
      {
        slug: "bgremover-app",
        name: "BGRemover.app",
        startUrl: "https://bgremover.app/",
        termsUrl: null,
      },
    ],
  },
  {
    slug: "invoice",
    title: "Make an invoice",
    task: "Make a simple invoice with the listed values, then download it as a PDF.",
    values: {
      from: "Sample Studio",
      to: "Sample Client",
      item: "Free Until sample item",
      rate: "25",
    },
    file: null,
    tools: [
      {
        slug: "invoice-generator",
        name: "Invoice Generator",
        startUrl: "https://invoice-generator.com/",
        termsUrl: "https://invoice-generator.com/terms",
      },
      {
        slug: "easyinvoicepdf",
        name: "EasyInvoicePDF",
        startUrl: "https://easyinvoicepdf.com/?template=default",
        termsUrl: "https://easyinvoicepdf.com/tos",
      },
      {
        slug: "invoicing-studio",
        name: "Invoicing Studio",
        startUrl: "https://invoicingstudio.com/",
        termsUrl: "https://invoicingstudio.com/terms",
      },
      {
        slug: "tradelle",
        name: "Tradelle",
        startUrl: "https://www.tradelle.io/tools/invoice-generator/",
        termsUrl: "https://www.tradelle.io/terms-of-use/",
      },
      {
        slug: "invoiceto-me",
        name: "Invoiceto.me",
        startUrl: "https://invoiceto.me/",
        termsUrl: null,
      },
      {
        slug: "invoice-dragon",
        name: "Invoice Dragon",
        startUrl: "https://invoicedragon.com/templates",
        termsUrl: null,
      },
    ],
  },
  {
    slug: "shrink-pdf",
    title: "Shrink a PDF",
    task: "Make the sample PDF smaller, then download the smaller PDF.",
    values: {},
    file: "pdf",
    tools: [
      {
        slug: "pdf-resizer",
        name: "PDF Resizer",
        startUrl: "https://pdfresizer.com/optimize",
        termsUrl: null,
      },
      {
        slug: "pdfcompressor",
        name: "PDFCompressor",
        startUrl: "https://pdfcompressor.com/",
        termsUrl: "https://pdfcompressor.com/terms",
      },
      {
        slug: "cloudconvert",
        name: "CloudConvert",
        startUrl: "https://cloudconvert.com/compress-pdf",
        termsUrl: "https://cloudconvert.com/terms",
      },
      {
        slug: "conversion-tools",
        name: "Conversion Tools",
        startUrl: "https://conversiontools.io/convert/compress-pdf",
        termsUrl: "https://conversiontools.io/terms-of-use",
      },
      {
        slug: "docfly",
        name: "DocFly",
        startUrl: "https://www.docfly.com/compress-pdf",
        termsUrl: "https://www.docfly.com/terms",
      },
      {
        slug: "foxit",
        name: "Foxit",
        startUrl: "https://www.foxit.com/compress-pdf/",
        termsUrl: "https://www.foxit.com/product/terms-of-service/",
      },
      {
        slug: "pdf-smaller",
        name: "PDFSmaller.com",
        startUrl: "https://pdfsmaller.com/compress-pdf",
        termsUrl: "https://pdfsmaller.com/terms",
      },
      {
        slug: "wecompress",
        name: "WeCompress",
        startUrl: "https://www.wecompress.com/en/",
        termsUrl: null,
      },
    ],
  },
  {
    slug: "qr",
    title: "Make a QR code",
    task: "Make a QR code that opens the link, then download it as an image file.",
    values: { link: "https://example.com/invite" },
    file: null,
    tools: [
      {
        slug: "goqr",
        name: "goQR.me",
        startUrl: "https://goqr.me/",
        termsUrl: "https://goqr.me/legal/",
      },
      {
        slug: "qrcode-monkey",
        name: "QRCode Monkey",
        startUrl: "https://www.qrcode-monkey.com/",
        termsUrl: null,
      },
      {
        slug: "the-qr-code-generator",
        name: "The QR Code Generator",
        startUrl: "https://www.the-qrcode-generator.com/",
        termsUrl: "https://www.the-qrcode-generator.com/terms",
      },
      {
        slug: "qr-tiger",
        name: "QR Tiger",
        startUrl: "https://www.qrcode-tiger.com/",
        termsUrl: "https://www.qrcode-tiger.com/terms-and-conditions",
      },
      {
        slug: "qr-io",
        name: "QR.io",
        startUrl: "https://qr.io/",
        termsUrl: "https://qr.io/tos",
      },
    ],
  },
];

/** Jobs show in the order of this list, whenever they were added. */
export const inOrder = <T extends { slug: string }>(jobs: readonly T[]): T[] => {
  const place = ({ slug }: T) => CATALOG.findIndex((job) => job.slug === slug);
  return jobs.toSorted((a, b) => place(a) - place(b));
};
