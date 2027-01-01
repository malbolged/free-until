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
export const LEFT_OUT = 200;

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
    slug: "pdf-to-word",
    title: "Turn a PDF into a Word file",
    task: "Turn the sample PDF into a Word file (.docx), then download the Word file.",
    values: {},
    file: "letter",
    tools: [
      {
        slug: "pdf4me",
        name: "PDF4me",
        startUrl: "https://pdf4me.com/pdf-to-word/",
        termsUrl: "https://pdf4me.com/terms-and-conditions/",
      },
      {
        slug: "conversion-tools-pdf",
        name: "Conversion Tools",
        startUrl: "https://conversiontools.io/convert/pdf-to-word",
        termsUrl: "https://conversiontools.io/terms-of-use",
      },
      {
        slug: "foxit-pdf-word",
        name: "Foxit",
        startUrl: "https://www.foxit.com/pdf-to-word/",
        termsUrl: "https://www.foxit.com/product/terms-of-service/",
      },
      {
        slug: "anyconv-pdf-word",
        name: "AnyConv",
        startUrl: "https://anyconv.com/pdf-to-docx-converter/",
        termsUrl: "https://anyconv.com/terms/",
      },
      {
        slug: "cloudconvert-pdf-word",
        name: "CloudConvert",
        startUrl: "https://cloudconvert.com/pdf-to-docx",
        termsUrl: "https://cloudconvert.com/terms",
      },
      {
        slug: "pdf-resizer-pdf-word",
        name: "PDF Resizer",
        startUrl: "https://pdfresizer.com/pdf-to-docx",
        termsUrl: null,
      },
      {
        slug: "go4convert-pdf-word",
        name: "Go4Convert",
        startUrl: "https://go4convert.com/pdf-to-word",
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
    ],
  },
  {
    slug: "shrink-photo",
    title: "Make a photo file smaller",
    task: "Make the sample photo's file smaller without changing its width or height, then download it.",
    values: {},
    file: "heavy-photo",
    tools: [
      {
        slug: "conversion-tools-photo",
        name: "Conversion Tools",
        startUrl: "https://conversiontools.io/convert/compress-image",
        termsUrl: "https://conversiontools.io/terms-of-use",
      },
      {
        slug: "simple-image-resizer",
        name: "Simple Image Resizer",
        startUrl: "https://www.simpleimageresizer.com/image-compressor",
        termsUrl: null,
      },
      {
        slug: "cloudconvert-photo",
        name: "CloudConvert",
        startUrl: "https://cloudconvert.com/compress-jpg",
        termsUrl: "https://cloudconvert.com/terms",
      },
      {
        slug: "gumlet",
        name: "Gumlet",
        startUrl: "https://www.gumlet.com/image-tools/compress-jpg/",
        termsUrl: "https://www.gumlet.com/terms/",
      },
      {
        slug: "pixelcut-shrink",
        name: "Pixelcut",
        startUrl: "https://www.pixelcut.ai/image-compressor",
        termsUrl: "https://www.pixelcut.ai/terms",
      },
      {
        slug: "11zon-photo",
        name: "11zon",
        startUrl: "https://imagecompressor.11zon.com/en/compress-jpg/",
        termsUrl: "https://policies.11zon.com/en/terms/",
      },
      {
        slug: "wecompress-photo",
        name: "WeCompress",
        startUrl: "https://www.wecompress.com/en/",
        termsUrl: null,
      },
      {
        slug: "compressjpeg",
        name: "CompressJPEG",
        startUrl: "https://compressjpeg.com/",
        termsUrl: "https://compressjpeg.com/terms",
      },
      {
        slug: "imagetools",
        name: "ImageTools",
        startUrl: "https://www.imagetools.org/compress",
        termsUrl: "https://www.imagetools.org/page/terms-of-use",
      },
    ],
  },
  {
    slug: "enlarge-photo",
    title: "Make a small photo bigger",
    task: "Make the sample photo at least two times bigger, then download it.",
    values: {},
    file: "small-photo",
    tools: [
      {
        slug: "gostudio",
        name: "GoStudio",
        startUrl: "https://www.gostudio.ai/upscale",
        termsUrl: "https://www.gostudio.ai/terms",
      },
      {
        slug: "mejorar-imagen",
        name: "Mejorar Imagen",
        startUrl: "https://mejorarimagen.org/",
        termsUrl: "https://mejorarimagen.org/terms-of-service",
      },
      {
        slug: "photiu",
        name: "Photiu",
        startUrl: "https://photiu.ai/image-upscaler",
        termsUrl: "https://photiu.ai/agreement/terms-of-service",
      },
      {
        slug: "image-upscaling",
        name: "Image-Upscaling.net",
        startUrl: "https://image-upscaling.net/upscaling/en.html",
        termsUrl: null,
      },
      {
        slug: "pixelcut-big",
        name: "Pixelcut",
        startUrl: "https://www.pixelcut.ai/image-upscaler",
        termsUrl: "https://www.pixelcut.ai/terms",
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
    ],
  },
  {
    slug: "video-to-mp3",
    title: "Turn a video into an MP3",
    task: "Turn the sample video into an MP3 sound file, then download the MP3.",
    values: {},
    file: "video",
    tools: [
      {
        slug: "cloudconvert-mp3",
        name: "CloudConvert",
        startUrl: "https://cloudconvert.com/mp4-to-mp3",
        termsUrl: "https://cloudconvert.com/terms",
      },
      {
        slug: "anyconv-mp3",
        name: "AnyConv",
        startUrl: "https://anyconv.com/mp4-to-mp3-converter/",
        termsUrl: "https://anyconv.com/terms/",
      },
      {
        slug: "conversion-tools-mp3",
        name: "Conversion Tools",
        startUrl: "https://conversiontools.io/convert/mp4-to-mp3",
        termsUrl: "https://conversiontools.io/terms-of-use",
      },
      {
        slug: "converter-org",
        name: "Converter.org",
        startUrl: "https://converter.org/mp4-to-mp3/",
        termsUrl: "https://converter.org/terms-of-use/",
      },
      {
        slug: "biteable",
        name: "Biteable",
        startUrl: "https://biteable.com/tools/video-to-mp3/",
        termsUrl: "https://biteable.com/terms-of-service/",
      },
    ],
  },
  {
    slug: "read-aloud",
    title: "Have a text read out loud",
    task: "Turn the listed text into speech with any voice, then download the sound file.",
    values: {
      text: "Good morning. The train to the seaside leaves at nine, so please bring your ticket and a warm coat.",
    },
    file: null,
    tools: [
      {
        slug: "ttsfree",
        name: "TTSFree",
        startUrl: "https://ttsfree.com/",
        termsUrl: "https://ttsfree.com/terms",
      },
      {
        slug: "verbatik",
        name: "Verbatik",
        startUrl: "https://verbatik.com/",
        termsUrl: "https://verbatik.com/terms",
      },
      {
        slug: "converter-org-speech",
        name: "Converter.org",
        startUrl: "https://converter.org/text-to-speech/",
        termsUrl: "https://converter.org/terms-of-use/",
      },
      {
        slug: "text2speech-org",
        name: "Text2Speech.org",
        startUrl: "https://www.text2speech.org/",
        termsUrl: null,
      },
      {
        slug: "text2speech-online",
        name: "text2speech.online",
        startUrl: "https://text2speech.online/",
        termsUrl: null,
      },
      { slug: "tts-rocks", name: "TTS.Rocks", startUrl: "https://tts.rocks/", termsUrl: null },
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
  {
    slug: "pdf-to-jpg",
    title: "Turn a PDF into a picture",
    task: "Turn the sample PDF into a JPG picture, then download the picture.",
    values: {},
    file: "letter",
    tools: [
      {
        slug: "pdf4me-jpg",
        name: "PDF4me",
        startUrl: "https://pdf4me.com/pdf-to-image/",
        termsUrl: "https://pdf4me.com/terms-and-conditions/",
      },
      {
        slug: "conversion-tools-jpg",
        name: "Conversion Tools",
        startUrl: "https://conversiontools.io/convert/pdf-to-jpg",
        termsUrl: "https://conversiontools.io/terms-of-use",
      },
      {
        slug: "pdf2jpg",
        name: "Pdf2Jpg.net",
        startUrl: "https://pdf2jpg.net/",
        termsUrl: "https://pdf2jpg.net/terms_of_service_and_privacy_policy.php",
      },
      {
        slug: "cloudconvert-jpg",
        name: "CloudConvert",
        startUrl: "https://cloudconvert.com/pdf-to-jpg",
        termsUrl: "https://cloudconvert.com/terms",
      },
      {
        slug: "luxpdf",
        name: "LuxPDF",
        startUrl: "https://luxpdf.com/pdf-to-jpeg",
        termsUrl: "https://luxpdf.com/terms.html",
      },
    ],
  },
  {
    slug: "cv",
    title: "Make a CV",
    task: "Make a simple CV with the listed values, then download it as a PDF. Use either the full name or the first and last name. Leave every other field empty unless the page insists.",
    values: {
      name: "Robin Sample",
      "first name": "Robin",
      "last name": "Sample",
      title: "Sample Baker",
      company: "Sample Bakery",
      skill: "Free Until sample skill",
    },
    file: null,
    tools: [
      {
        slug: "wildandfree-cv",
        name: "WildandFree Tools",
        startUrl: "https://wildandfreetools.com/career-tools/resume-builder/",
        termsUrl: "https://wildandfreetools.com/terms/",
      },
      {
        slug: "open-resume",
        name: "OpenResume",
        startUrl: "https://www.open-resume.com/resume-builder",
        termsUrl: null,
      },
      {
        slug: "resumake",
        name: "Resumake",
        startUrl: "https://beta.resumake.io/",
        termsUrl: null,
      },
    ],
  },
  {
    slug: "transcribe",
    title: "Turn a voice recording into text",
    task: "Give the page our own sample recording, turn it into written text, then download the text as a TXT file. Never use the site’s own example clip.",
    values: {},
    file: "voice",
    tools: [
      {
        slug: "whisper-web",
        name: "Whisper Web",
        startUrl: "https://whisperweb.dev/",
        termsUrl: "https://whisperweb.dev/terms",
      },
      {
        slug: "openwhispr",
        name: "OpenWhispr",
        startUrl: "https://openwhispr.com/audio-to-text",
        termsUrl: "https://openwhispr.com/terms",
      },
      {
        slug: "bannerbear-text",
        name: "Bannerbear",
        startUrl: "https://www.bannerbear.com/tools/video/free-online-audio-to-text-transcription/",
        termsUrl: "https://www.bannerbear.com/terms/",
      },
      {
        slug: "converter-org-text",
        name: "Converter.org",
        startUrl: "https://converter.org/audio-to-text/",
        termsUrl: "https://converter.org/terms-of-use/",
      },
      {
        slug: "revoldiv",
        name: "Revoldiv",
        startUrl: "https://revoldiv.com/",
        termsUrl: "https://revoldiv.com/terms.html",
      },
    ],
  },
  {
    slug: "merge-pdf",
    title: "Join two PDFs",
    task: "Join the two sample PDFs into one PDF, sample-1 first and sample-2 after it, then download the joined PDF. Never use the site’s own example files.",
    values: {},
    file: "two-pdfs",
    tools: [
      {
        slug: "simple-image-resizer-merge",
        name: "Simple Image Resizer",
        startUrl: "https://www.simpleimageresizer.com/merge-pdf",
        termsUrl: null,
      },
      {
        slug: "pdf4me-merge",
        name: "PDF4me",
        startUrl: "https://pdf4me.com/merge-pdf/",
        termsUrl: "https://pdf4me.com/terms-and-conditions/",
      },
      {
        slug: "foxit-merge",
        name: "Foxit",
        startUrl: "https://www.foxit.com/merge-pdf/",
        termsUrl: "https://www.foxit.com/product/terms-of-service/",
      },
      {
        slug: "pdf-resizer-merge",
        name: "PDF Resizer",
        startUrl: "https://pdfresizer.com/merge",
        termsUrl: null,
      },
      {
        slug: "convertico-merge",
        name: "Convertico",
        startUrl: "https://convertico.com/merge-pdf/",
        termsUrl: "https://convertico.com/terms/",
      },
      {
        slug: "bigpdf-merge",
        name: "11zon BigPDF",
        startUrl: "https://bigpdf.11zon.com/en/merge-pdf/",
        termsUrl: "https://policies.11zon.com/en/terms/",
      },
    ],
  },
  {
    slug: "photos-to-pdf",
    title: "Put photos into one PDF",
    task: "Put the three sample photos into ONE PDF, one photo on each page, then download that PDF. Some pages make three PDFs unless you choose to merge them into one file first. Never use the site’s own example files.",
    values: {},
    file: "three-photos",
    tools: [
      {
        slug: "pdf-resizer-photos",
        name: "PDF Resizer",
        startUrl: "https://pdfresizer.com/jpg-to-pdf",
        termsUrl: null,
      },
      {
        slug: "bigpdf-photos",
        name: "11zon BigPDF",
        startUrl: "https://bigpdf.11zon.com/en/images-to-pdf/",
        termsUrl: "https://policies.11zon.com/en/terms/",
      },
      {
        slug: "foxit-photos",
        name: "Foxit",
        startUrl: "https://www.foxit.com/jpg-to-pdf/",
        termsUrl: "https://www.foxit.com/product/terms-of-service/",
      },
      {
        slug: "convertico-photos",
        name: "Convertico",
        startUrl: "https://convertico.com/jpg-to-pdf/",
        termsUrl: "https://convertico.com/terms/",
      },
      {
        slug: "converter-org-photos",
        name: "Converter.org",
        startUrl: "https://converter.org/jpg-to-pdf/",
        termsUrl: "https://converter.org/terms-of-use/",
      },
    ],
  },
  {
    slug: "shrink-video",
    title: "Make a video smaller",
    task: "Make the sample video's file smaller, then download the smaller video. Never use the site’s own example files.",
    values: {},
    file: "heavy-video",
    tools: [
      {
        slug: "videosmaller",
        name: "VideoSmaller",
        startUrl: "https://www.videosmaller.com/",
        termsUrl: null,
      },
      {
        slug: "conversion-tools-video",
        name: "Conversion Tools",
        startUrl: "https://conversiontools.io/convert/compress-video",
        termsUrl: "https://conversiontools.io/terms-of-use",
      },

      {
        slug: "biteable-video",
        name: "Biteable",
        startUrl: "https://biteable.com/tools/compress-video/",
        termsUrl: "https://biteable.com/terms-of-service/",
      },
      {
        slug: "wildandfree-video",
        name: "WildandFree Tools",
        startUrl: "https://wildandfreetools.com/video-tools/compress-video/",
        termsUrl: "https://wildandfreetools.com/terms/",
      },
    ],
  },
  {
    slug: "video-to-gif",
    title: "Turn a video into a GIF",
    task: "Turn the whole sample video into a moving GIF, then download the GIF. Never use the site’s own example files.",
    values: {},
    file: "open-video",
    tools: [
      {
        slug: "imgflip",
        name: "Imgflip",
        startUrl: "https://imgflip.com/gif-maker",
        termsUrl: "https://imgflip.com/terms",
      },
      {
        slug: "anyconv-gif",
        name: "AnyConv",
        startUrl: "https://anyconv.com/mp4-to-gif-converter/",
        termsUrl: "https://anyconv.com/terms/",
      },
      {
        slug: "wildandfree-gif",
        name: "WildandFree Tools",
        startUrl: "https://wildandfreetools.com/video-tools/video-to-gif/",
        termsUrl: "https://wildandfreetools.com/terms/",
      },
      {
        slug: "converter-org-gif",
        name: "Converter.org",
        startUrl: "https://converter.org/mp4-to-gif/",
        termsUrl: "https://converter.org/terms-of-use/",
      },
    ],
  },
  {
    slug: "heic-to-jpg",
    title: "Turn an iPhone photo into a JPG",
    task: "Turn the sample HEIC photo into a JPG picture of the same size, then download the JPG. Never use the site’s own example files.",
    values: {},
    file: "iphone-photo",
    tools: [
      {
        slug: "conversion-tools-heic",
        name: "Conversion Tools",
        startUrl: "https://conversiontools.io/convert/heic-to-jpg",
        termsUrl: "https://conversiontools.io/terms-of-use",
      },
      {
        slug: "pixelcut-heic",
        name: "Pixelcut",
        startUrl: "https://www.pixelcut.ai/image-converter/heic-to-jpg",
        termsUrl: "https://www.pixelcut.ai/terms",
      },
      {
        slug: "photiu-heic",
        name: "Photiu",
        startUrl: "https://photiu.ai/tools/heic-to-jpg",
        termsUrl: "https://photiu.ai/agreement/terms-of-service",
      },
      {
        slug: "11zon-heic",
        name: "11zon",
        startUrl: "https://bigconvert.11zon.com/en/heic-to-jpeg",
        termsUrl: "https://policies.11zon.com/en/terms/",
      },
      {
        slug: "convertico-heic",
        name: "Convertico",
        startUrl: "https://convertico.com/heic-to-jpg/",
        termsUrl: "https://convertico.com/terms/",
      },
    ],
  },
];

/** Jobs show in the order of this list, whenever they were added. */
export const inOrder = <T extends { slug: string }>(jobs: readonly T[]): T[] => {
  const place = ({ slug }: T) => CATALOG.findIndex((job) => job.slug === slug);
  return jobs.toSorted((a, b) => place(a) - place(b));
};
