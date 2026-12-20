import {
  Combine,
  FileSpreadsheet,
  FileText,
  FileType2,
  ImagePlus,
  Images,
  LockKeyhole,
  Minimize2,
  Presentation,
  RotateCw,
  ScanText,
  Scissors,
  type LucideIcon,
} from "lucide-react";

export type ToolCategory = "Convert from PDF" | "Convert to PDF" | "Organize PDF" | "Secure PDF";

export interface FieldOption {
  value: string;
  label: string;
  hint?: string;
}

export interface ToolField {
  name: string;
  label: string;
  type: "select" | "toggle" | "text" | "password";
  help?: string;
  placeholder?: string;
  defaultValue: string | boolean;
  options?: FieldOption[];
  showIf?: { field: string; values: string[] };
}

export interface ToolStep {
  title: string;
  text: string;
}

export interface ToolFaq {
  q: string;
  a: string;
}

export interface ToolConfig {
  slug: string;
  name: string;
  category: ToolCategory;
  short: string;
  description: string;
  icon: LucideIcon;
  iconClass: string;
  tileClass: string;
  accept: "pdf" | "image";
  multiple: boolean;
  minFiles: number;
  maxFiles: number;
  popular: boolean;
  outputLabel: string;
  fields: ToolField[];
  steps: ToolStep[];
  benefits: string[];
  faq: ToolFaq[];
  related: string[];
}

export const TOOL_CATEGORIES: ToolCategory[] = ["Convert from PDF", "Convert to PDF", "Organize PDF", "Secure PDF"];

export const TOOL_CONFIGS: ToolConfig[] = [
  {
    slug: "pdf-to-word",
    name: "PDF to Word",
    category: "Convert from PDF",
    short: "Convert PDFs into editable DOCX documents with layout, tables and images preserved.",
    description:
      "Turn any PDF into a fully editable Word document. Paragraphs, headings, tables and images are reconstructed so you can keep working without retyping a thing.",
    icon: FileType2,
    iconClass: "text-blue-600",
    tileClass: "bg-blue-50 ring-blue-100",
    accept: "pdf",
    multiple: false,
    minFiles: 1,
    maxFiles: 1,
    popular: true,
    outputLabel: "Word document (.docx)",
    fields: [],
    steps: [
      { title: "Upload your PDF", text: "Drag and drop the document you want to edit, up to the plan size limit." },
      { title: "We rebuild the layout", text: "Text, headings, tables and images are converted into native Word elements." },
      { title: "Download your DOCX", text: "Open the result in Microsoft Word, Google Docs or LibreOffice and keep editing." },
    ],
    benefits: [
      "Editable paragraphs, headings and lists",
      "Tables and images kept in place",
      "Works with Microsoft Word, Google Docs and LibreOffice",
    ],
    faq: [
      {
        q: "Will my PDF look exactly the same in Word?",
        a: "We preserve layout, fonts, tables and images as closely as possible. Complex multi-column designs or unusual fonts may shift slightly, which is normal for PDF-to-Word conversion.",
      },
      {
        q: "Can I convert a scanned PDF to Word?",
        a: "This tool converts the text layer of a PDF. For scanned documents, run OCR PDF first to add a searchable text layer, then convert the result to Word.",
      },
    ],
    related: ["pdf-to-text", "pdf-to-excel", "ocr-pdf"],
  },
  {
    slug: "pdf-to-excel",
    name: "PDF to Excel",
    category: "Convert from PDF",
    short: "Pull tables out of PDFs and into clean, editable XLSX spreadsheets.",
    description:
      "Stop copying numbers by hand. PDF to Excel detects tables on every page and turns them into organised worksheets with rows, columns and headers ready for analysis.",
    icon: FileSpreadsheet,
    iconClass: "text-emerald-600",
    tileClass: "bg-emerald-50 ring-emerald-100",
    accept: "pdf",
    multiple: false,
    minFiles: 1,
    maxFiles: 1,
    popular: true,
    outputLabel: "Excel workbook (.xlsx)",
    fields: [
      {
        name: "table_mode",
        label: "Worksheet layout",
        type: "select",
        defaultValue: "separate",
        options: [
          { value: "separate", label: "One worksheet per table", hint: "Easiest to navigate for multi-table reports" },
          { value: "combined", label: "All tables on one worksheet", hint: "Keeps every table together on a single sheet" },
        ],
      },
      {
        name: "text_fallback",
        label: "Export page text when no tables are found",
        type: "toggle",
        defaultValue: true,
        help: "If a PDF has no detectable tables, export its text line by line so the file is still useful.",
      },
    ],
    steps: [
      { title: "Upload a PDF with tables", text: "Financial statements, invoices, reports and data sheets all work." },
      { title: "Tables are detected", text: "Every table is extracted with its rows and columns intact across all pages." },
      { title: "Download the XLSX", text: "Open the workbook in Excel, Google Sheets or LibreOffice Calc." },
    ],
    benefits: [
      "One worksheet per table or one combined sheet",
      "Styled headers, frozen panes and sensible column widths",
      "Text fallback for PDFs without detectable tables",
    ],
    faq: [
      {
        q: "What happens if my PDF has no tables?",
        a: "With the text fallback enabled, we export each page's text into a two-column sheet (Page, Text). You can also turn the fallback off to receive an error instead.",
      },
      {
        q: "Are scanned tables supported?",
        a: "Table detection needs real text and ruling lines. For scanned documents, run OCR PDF first and then convert the searchable PDF with this tool.",
      },
    ],
    related: ["pdf-to-word", "ocr-pdf", "pdf-to-text"],
  },
  {
    slug: "pdf-to-powerpoint",
    name: "PDF to PowerPoint",
    category: "Convert from PDF",
    short: "Turn every PDF page into a crisp, presentation-ready PPTX slide.",
    description:
      "Reuse PDF reports, decks and handouts as PowerPoint presentations. Each page is rendered at high resolution and placed on its own slide with the correct aspect ratio.",
    icon: Presentation,
    iconClass: "text-orange-600",
    tileClass: "bg-orange-50 ring-orange-100",
    accept: "pdf",
    multiple: false,
    minFiles: 1,
    maxFiles: 1,
    popular: true,
    outputLabel: "PowerPoint presentation (.pptx)",
    fields: [
      {
        name: "dpi",
        label: "Slide image quality",
        type: "select",
        defaultValue: "150",
        options: [
          { value: "120", label: "Standard (120 DPI)", hint: "Smallest file size" },
          { value: "150", label: "High (150 DPI)", hint: "Recommended for screens and projectors" },
          { value: "200", label: "Very high (200 DPI)", hint: "Best for print, larger files" },
        ],
      },
      {
        name: "slide_size",
        label: "Slide size",
        type: "select",
        defaultValue: "page",
        options: [
          { value: "page", label: "Match the PDF page", hint: "Preserves the original proportions exactly" },
          { value: "widescreen", label: "Widescreen 16:9", hint: "Letterboxes pages to fit a modern deck" },
        ],
      },
    ],
    steps: [
      { title: "Upload your PDF", text: "A report, handout or exported slide deck — up to 500 pages." },
      { title: "Pages become slides", text: "Every page is rendered sharply and added to a new presentation." },
      { title: "Download and present", text: "Open the PPTX in PowerPoint, Keynote or Google Slides." },
    ],
    benefits: [
      "One slide per PDF page, in the original order",
      "Choose page-matched or widescreen 16:9 slides",
      "Adjustable render quality from 120 to 200 DPI",
    ],
    faq: [
      {
        q: "Can I edit the text on the slides?",
        a: "Slides contain high-resolution images of each page so the appearance is preserved exactly. Text is not directly editable; use PDF to Word if you need editable content.",
      },
      {
        q: "Why is my PPTX file large?",
        a: "Each page is embedded as an image. Choose 120 DPI or split very long PDFs into smaller files to keep presentations light.",
      },
    ],
    related: ["pdf-to-images", "pdf-to-word", "split-pdf"],
  },
  {
    slug: "pdf-to-text",
    name: "PDF to Text",
    category: "Convert from PDF",
    short: "Extract clean, editable text as TXT or DOCX, with optional OCR.",
    description:
      "Extract the words from any PDF in seconds. Export clean plain text or a formatted Word document, with automatic OCR for image-only pages.",
    icon: FileText,
    iconClass: "text-indigo-600",
    tileClass: "bg-indigo-50 ring-indigo-100",
    accept: "pdf",
    multiple: false,
    minFiles: 1,
    maxFiles: 1,
    popular: false,
    outputLabel: "Text file (.txt) or Word document (.docx)",
    fields: [
      {
        name: "format",
        label: "Export format",
        type: "select",
        defaultValue: "txt",
        options: [
          { value: "txt", label: "Plain text (.txt)", hint: "Clean, portable and easy to reuse" },
          { value: "docx", label: "Word document (.docx)", hint: "Paragraphs formatted for editing" },
        ],
      },
      {
        name: "ocr_mode",
        label: "Scanned pages",
        type: "select",
        defaultValue: "auto",
        options: [
          { value: "auto", label: "Automatic (recommended)", hint: "Uses embedded text; runs OCR on image-only pages" },
          { value: "always", label: "Always use OCR", hint: "Best for scanned documents and image-heavy PDFs" },
          { value: "never", label: "Never use OCR", hint: "Only extract selectable text" },
        ],
      },
    ],
    steps: [
      { title: "Upload your PDF", text: "Text documents, books, reports and scanned pages are all supported." },
      { title: "Text is extracted", text: "Paragraphs and line breaks are preserved; image-only pages can be read with OCR." },
      { title: "Download TXT or DOCX", text: "Choose plain text or a formatted Word document." },
    ],
    benefits: [
      "Preserves paragraphs and reading order",
      "Automatic OCR fallback for scanned pages",
      "Export as TXT or formatted DOCX",
    ],
    faq: [
      {
        q: "Why is my extracted text empty?",
        a: "The PDF probably contains scanned images rather than selectable text. Keep the OCR mode on Automatic or choose Always use OCR.",
      },
      {
        q: "Does OCR work in other languages?",
        a: "This deployment is configured for English OCR by default. Additional Tesseract language packs can be installed by the server administrator.",
      },
    ],
    related: ["ocr-pdf", "pdf-to-word", "pdf-to-excel"],
  },
  {
    slug: "pdf-to-images",
    name: "PDF to Images",
    category: "Convert from PDF",
    short: "Export PDF pages as high-quality PNG or JPG images in a ZIP archive.",
    description:
      "Convert every page into a sharp image for websites, presentations or social posts. Choose PNG for crisp graphics or JPG for smaller files, at up to 300 DPI.",
    icon: Images,
    iconClass: "text-violet-600",
    tileClass: "bg-violet-50 ring-violet-100",
    accept: "pdf",
    multiple: false,
    minFiles: 1,
    maxFiles: 1,
    popular: true,
    outputLabel: "ZIP archive of images",
    fields: [
      {
        name: "format",
        label: "Image format",
        type: "select",
        defaultValue: "png",
        options: [
          { value: "png", label: "PNG", hint: "Lossless quality, ideal for text and graphics" },
          { value: "jpg", label: "JPG", hint: "Smaller files, ideal for photos and sharing" },
        ],
      },
      {
        name: "dpi",
        label: "Resolution",
        type: "select",
        defaultValue: "150",
        options: [
          { value: "72", label: "Screen (72 DPI)", hint: "Smallest files for quick previews" },
          { value: "150", label: "High (150 DPI)", hint: "Recommended for most uses" },
          { value: "300", label: "Print (300 DPI)", hint: "Best quality; much larger files" },
        ],
      },
      {
        name: "quality",
        label: "JPG quality",
        type: "select",
        defaultValue: "85",
        showIf: { field: "format", values: ["jpg"] },
        options: [
          { value: "60", label: "Smaller file (60)" },
          { value: "75", label: "Balanced (75)" },
          { value: "85", label: "High (85)" },
          { value: "95", label: "Maximum (95)" },
        ],
      },
    ],
    steps: [
      { title: "Upload your PDF", text: "Single pages, long reports and image-heavy brochures all work." },
      { title: "Pages are rendered", text: "Each page becomes a PNG or JPG at your chosen resolution." },
      { title: "Download the ZIP", text: "Images are named page by page, ready to use anywhere." },
    ],
    benefits: [
      "PNG or JPG output from 72 to 300 DPI",
      "Adjustable JPG quality for smaller files",
      "Ordered, clearly named images in one ZIP",
    ],
    faq: [
      {
        q: "Why do I get a ZIP file?",
        a: "Every page is exported as a separate image, so we package them into a single ZIP for a reliable download.",
      },
      {
        q: "What is the best setting for text-heavy pages?",
        a: "Choose PNG at 150 DPI or higher. For photos and quick sharing, JPG at 150 DPI with quality 85 is a good balance.",
      },
    ],
    related: ["pdf-to-powerpoint", "image-to-pdf", "split-pdf"],
  },
  {
    slug: "image-to-pdf",
    name: "Images to PDF",
    category: "Convert to PDF",
    short: "Combine JPG and PNG images into a single, perfectly sized PDF.",
    description:
      "Turn photos, scans and screenshots into one polished PDF. Add as many JPG or PNG files as you need, reorder them, and pick the page size that suits the job.",
    icon: ImagePlus,
    iconClass: "text-rose-600",
    tileClass: "bg-rose-50 ring-rose-100",
    accept: "image",
    multiple: true,
    minFiles: 1,
    maxFiles: 50,
    popular: true,
    outputLabel: "PDF document (.pdf)",
    fields: [
      {
        name: "page_size",
        label: "Page size",
        type: "select",
        defaultValue: "a4",
        options: [
          { value: "a4", label: "A4", hint: "210 × 297 mm — standard in most of the world" },
          { value: "letter", label: "US Letter", hint: "8.5 × 11 in" },
          { value: "fit", label: "Fit to image", hint: "Page matches each image exactly" },
        ],
      },
      {
        name: "orientation",
        label: "Orientation",
        type: "select",
        defaultValue: "auto",
        options: [
          { value: "auto", label: "Automatic", hint: "Matches each image's shape" },
          { value: "portrait", label: "Portrait" },
          { value: "landscape", label: "Landscape" },
        ],
      },
      {
        name: "margin",
        label: "Page margin",
        type: "select",
        defaultValue: "18",
        options: [
          { value: "0", label: "None" },
          { value: "18", label: "Small (6 mm)" },
          { value: "36", label: "Medium (13 mm)" },
          { value: "54", label: "Large (19 mm)" },
        ],
      },
    ],
    steps: [
      { title: "Add your images", text: "Drop in JPG, JPEG or PNG files. Add up to 50 images per job." },
      { title: "Reorder and choose a layout", text: "Use the arrows to set the page order, then pick page size, orientation and margin." },
      { title: "Download your PDF", text: "One tidy PDF with every image on its own page." },
    ],
    benefits: [
      "Combine up to 50 JPG and PNG images",
      "Reorder pages before converting",
      "A4, US Letter or page sizes that fit each image",
    ],
    faq: [
      {
        q: "Are transparent PNGs handled properly?",
        a: "Yes. Transparency is flattened onto a clean white background so logos and screenshots look right in the PDF.",
      },
      {
        q: "Are my images compressed?",
        a: "Images are re-encoded losslessly as PNG before embedding to keep them sharp. The final PDF is then compressed without visible loss.",
      },
    ],
    related: ["pdf-to-images", "merge-pdf", "compress-pdf"],
  },
  {
    slug: "ocr-pdf",
    name: "OCR PDF",
    category: "Convert from PDF",
    short: "Make scanned PDFs searchable and extract their text using Tesseract OCR.",
    description:
      "Unlock text trapped inside scans and photos. Optical Character Recognition reads every page and produces a searchable PDF, a plain text file, or both.",
    icon: ScanText,
    iconClass: "text-fuchsia-600",
    tileClass: "bg-fuchsia-50 ring-fuchsia-100",
    accept: "pdf",
    multiple: false,
    minFiles: 1,
    maxFiles: 1,
    popular: true,
    outputLabel: "Searchable PDF, TXT or both in a ZIP",
    fields: [
      {
        name: "output",
        label: "OCR output",
        type: "select",
        defaultValue: "searchable_pdf",
        options: [
          { value: "searchable_pdf", label: "Searchable PDF", hint: "Original page images plus an invisible text layer" },
          { value: "txt", label: "Plain text (.txt)", hint: "Just the recognised text, page by page" },
          { value: "both", label: "Both — searchable PDF + TXT", hint: "Delivered together in a ZIP" },
        ],
      },
      {
        name: "dpi",
        label: "Recognition quality",
        type: "select",
        defaultValue: "200",
        options: [
          { value: "200", label: "Fast (200 DPI)", hint: "Good for clean, modern scans" },
          { value: "250", label: "Balanced (250 DPI)", hint: "Recommended for most documents" },
          { value: "300", label: "Accurate (300 DPI)", hint: "Best for small print; slower" },
        ],
      },
      {
        name: "lang",
        label: "Document language",
        type: "select",
        defaultValue: "eng",
        options: [{ value: "eng", label: "English" }],
        help: "Additional language packs can be enabled on the server by an administrator.",
      },
    ],
    steps: [
      { title: "Upload a scanned PDF", text: "Scans, photographed pages and image-only PDFs are ideal candidates." },
      { title: "Tesseract reads every page", text: "Each page is rendered and processed with optical character recognition." },
      { title: "Download the result", text: "Get a searchable PDF, a text file, or both in one ZIP." },
    ],
    benefits: [
      "Searchable PDFs with an invisible text layer",
      "Plain text output for copying and indexing",
      "Up to 300 DPI recognition quality",
    ],
    faq: [
      {
        q: "How accurate is OCR?",
        a: "Accuracy depends on scan quality. Clean 200–300 DPI scans with straight pages and clear contrast produce the best results. Handwriting and unusual fonts are harder to recognise.",
      },
      {
        q: "Why is OCR slower than other tools?",
        a: "Every page is rendered and analysed by Tesseract, which takes a few seconds per page. Higher DPI settings take longer but improve accuracy.",
      },
    ],
    related: ["pdf-to-text", "pdf-to-word", "pdf-to-excel"],
  },
  {
    slug: "compress-pdf",
    name: "Compress PDF",
    category: "Organize PDF",
    short: "Shrink large PDFs with three compression levels while keeping them readable.",
    description:
      "Make PDFs easier to email and upload without losing readability. Pick light, balanced or strong compression and see exactly how many bytes you saved.",
    icon: Minimize2,
    iconClass: "text-cyan-600",
    tileClass: "bg-cyan-50 ring-cyan-100",
    accept: "pdf",
    multiple: false,
    minFiles: 1,
    maxFiles: 1,
    popular: true,
    outputLabel: "Compressed PDF (.pdf)",
    fields: [
      {
        name: "level",
        label: "Compression level",
        type: "select",
        defaultValue: "medium",
        options: [
          { value: "low", label: "Light — lossless cleanup", hint: "Keeps text selectable; removes redundant data" },
          { value: "medium", label: "Recommended — optimise images", hint: "Downsamples large images and keeps text selectable" },
          { value: "high", label: "Strong — smallest file", hint: "Rasterises pages to compressed images; text is no longer selectable" },
        ],
      },
    ],
    steps: [
      { title: "Upload a large PDF", text: "Scanned documents, image-heavy brochures and reports benefit most." },
      { title: "Choose a compression level", text: "Light and medium keep text selectable. Strong produces the smallest file." },
      { title: "Download and compare", text: "See the original size, new size and percentage saved." },
    ],
    benefits: [
      "Three levels from lossless cleanup to strong compression",
      "We never return a file larger than your original",
      "Clear before-and-after size report",
    ],
    faq: [
      {
        q: "Will compression make my text unreadable?",
        a: "No. Strong compression rasterises pages at 110 DPI with JPEG quality 50, which stays comfortable to read on screen. Use Light or Medium if you need selectable text.",
      },
      {
        q: "Why did my PDF barely shrink?",
        a: "PDFs that are already well optimised have little redundant data. If compression cannot beat the original size, we return the original file unchanged and report 0% savings.",
      },
    ],
    related: ["split-pdf", "pdf-to-images", "merge-pdf"],
  },
  {
    slug: "merge-pdf",
    name: "Merge PDF",
    category: "Organize PDF",
    short: "Combine several PDFs into one document in exactly the order you choose.",
    description:
      "Bring contracts, scans, invoices and reports together in one PDF. Add multiple files, arrange them with simple arrows, and merge them in seconds.",
    icon: Combine,
    iconClass: "text-blue-600",
    tileClass: "bg-blue-50 ring-blue-100",
    accept: "pdf",
    multiple: true,
    minFiles: 2,
    maxFiles: 50,
    popular: true,
    outputLabel: "Merged PDF (.pdf)",
    fields: [],
    steps: [
      { title: "Add two or more PDFs", text: "Drag them in together or pick them one by one, up to 50 files." },
      { title: "Put them in order", text: "Use the up and down arrows to arrange the documents exactly as you need." },
      { title: "Download the merged PDF", text: "All pages are combined into a single document in your chosen order." },
    ],
    benefits: [
      "Combine up to 50 PDFs in one job",
      "Full control over document order",
      "Page quality is preserved — pages are copied, not re-rendered",
    ],
    faq: [
      {
        q: "Can I merge password-protected PDFs?",
        a: "Unlock each protected PDF with Protect PDF first, then merge the unlocked copies. This keeps your passwords private.",
      },
      {
        q: "Is there a page limit?",
        a: "The merged result can contain up to 500 pages and the combined upload must stay within the job size limit shown in the upload area.",
      },
    ],
    related: ["split-pdf", "compress-pdf", "image-to-pdf"],
  },
  {
    slug: "split-pdf",
    name: "Split PDF",
    category: "Organize PDF",
    short: "Extract every page or custom page ranges into separate PDF files.",
    description:
      "Break a large PDF into smaller, shareable documents. Extract every page individually or specify exactly which ranges should become their own files.",
    icon: Scissors,
    iconClass: "text-amber-600",
    tileClass: "bg-amber-50 ring-amber-100",
    accept: "pdf",
    multiple: false,
    minFiles: 1,
    maxFiles: 1,
    popular: false,
    outputLabel: "ZIP archive of split PDFs",
    fields: [
      {
        name: "mode",
        label: "How should we split it?",
        type: "select",
        defaultValue: "all",
        options: [
          { value: "all", label: "Every page becomes its own PDF", hint: "One file per page, packaged in a ZIP" },
          { value: "ranges", label: "Custom page ranges", hint: "Each range becomes a separate PDF" },
        ],
      },
      {
        name: "ranges",
        label: "Page ranges",
        type: "text",
        defaultValue: "1-3, 5, 8-10",
        placeholder: "e.g. 1-3, 5, 8-10",
        showIf: { field: "mode", values: ["ranges"] },
        help: "Separate each document with a comma. Use a hyphen for a range. Example: 1-3, 5, 8-10 creates three PDFs.",
      },
    ],
    steps: [
      { title: "Upload the PDF to split", text: "Up to 500 pages per document." },
      { title: "Choose single pages or ranges", text: "Extract every page, or type ranges like 1-3, 5, 8-10." },
      { title: "Download the ZIP", text: "Each page or range is saved as its own clearly named PDF." },
    ],
    benefits: [
      "Extract all pages in one click",
      "Custom ranges become separate PDFs",
      "Clear file names inside a single ZIP",
    ],
    faq: [
      {
        q: "How do custom ranges work?",
        a: "Each comma-separated part becomes a separate PDF. For example, 1-3, 5, 8-10 creates three files: pages 1–3, page 5 and pages 8–10.",
      },
      {
        q: "Can pages overlap between ranges?",
        a: "No. Each page may appear only once so the output stays predictable. Adjust overlapping ranges and try again.",
      },
    ],
    related: ["merge-pdf", "rotate-pdf", "compress-pdf"],
  },
  {
    slug: "rotate-pdf",
    name: "Rotate PDF",
    category: "Organize PDF",
    short: "Rotate all pages or selected pages by 90, 180 or 270 degrees.",
    description:
      "Fix sideways scans and upside-down pages. Rotate the whole document in one click or target only the pages that need turning, then save the corrected PDF.",
    icon: RotateCw,
    iconClass: "text-teal-600",
    tileClass: "bg-teal-50 ring-teal-100",
    accept: "pdf",
    multiple: false,
    minFiles: 1,
    maxFiles: 1,
    popular: false,
    outputLabel: "Rotated PDF (.pdf)",
    fields: [
      {
        name: "angle",
        label: "Rotation",
        type: "select",
        defaultValue: "90",
        options: [
          { value: "90", label: "90° clockwise" },
          { value: "180", label: "180° (upside down)" },
          { value: "270", label: "270° clockwise (90° counter-clockwise)" },
        ],
      },
      {
        name: "pages",
        label: "Pages to rotate",
        type: "select",
        defaultValue: "all",
        options: [
          { value: "all", label: "All pages" },
          { value: "custom", label: "Selected pages" },
        ],
      },
      {
        name: "page_range",
        label: "Page selection",
        type: "text",
        defaultValue: "1-3",
        placeholder: "e.g. 1-3, 5",
        showIf: { field: "pages", values: ["custom"] },
        help: "Use commas and hyphens: 1-3, 5 rotates pages 1, 2, 3 and 5.",
      },
    ],
    steps: [
      { title: "Upload your PDF", text: "A scanned document or any PDF with pages facing the wrong way." },
      { title: "Pick an angle and pages", text: "Rotate everything or just the pages you select." },
      { title: "Download the fixed PDF", text: "The rotation is saved permanently into the new file." },
    ],
    benefits: [
      "Rotate all pages or custom selections",
      "90°, 180° and 270° clockwise options",
      "Text stays selectable — pages are rotated, not flattened",
    ],
    faq: [
      {
        q: "Can I rotate different pages in different directions?",
        a: "Each job applies one angle to the pages you choose. For mixed directions, run the tool twice on the same result — once per angle and page selection.",
      },
      {
        q: "Does rotating reduce quality?",
        a: "No. The page orientation is changed without re-rendering, so text and images keep their original quality.",
      },
    ],
    related: ["split-pdf", "merge-pdf", "compress-pdf"],
  },
  {
    slug: "protect-pdf",
    name: "Protect PDF",
    category: "Secure PDF",
    short: "Add AES-256 password protection or unlock a PDF you are authorized to modify.",
    description:
      "Keep sensitive documents private with strong AES-256 encryption. Set who can open, print or copy a PDF — or remove a password from a document you own.",
    icon: LockKeyhole,
    iconClass: "text-slate-700",
    tileClass: "bg-slate-100 ring-slate-200",
    accept: "pdf",
    multiple: false,
    minFiles: 1,
    maxFiles: 1,
    popular: false,
    outputLabel: "Protected or unlocked PDF (.pdf)",
    fields: [
      {
        name: "mode",
        label: "What would you like to do?",
        type: "select",
        defaultValue: "protect",
        options: [
          { value: "protect", label: "Protect with a password", hint: "Encrypt the PDF with AES-256" },
          { value: "unlock", label: "Unlock a PDF", hint: "Remove the password from a document you are authorized to modify" },
        ],
      },
      {
        name: "password",
        label: "Password",
        type: "password",
        defaultValue: "",
        placeholder: "Enter password",
        help: "Protect: choose a strong password and share it safely. Unlock: enter the PDF's current password.",
      },
      {
        name: "owner_password",
        label: "Owner password (optional)",
        type: "password",
        defaultValue: "",
        placeholder: "Defaults to the password above",
        showIf: { field: "mode", values: ["protect"] },
        help: "Owners can change permissions later. Leave blank to use the same password.",
      },
      {
        name: "allow_printing",
        label: "Allow printing",
        type: "toggle",
        defaultValue: true,
        showIf: { field: "mode", values: ["protect"] },
      },
      {
        name: "allow_copying",
        label: "Allow copying text and images",
        type: "toggle",
        defaultValue: true,
        showIf: { field: "mode", values: ["protect"] },
      },
    ],
    steps: [
      { title: "Upload your PDF", text: "Any unencrypted PDF when protecting; a password-protected PDF when unlocking." },
      { title: "Choose protect or unlock", text: "Set a strong password and permissions, or enter the current password to unlock." },
      { title: "Download the secured file", text: "Protected files use AES-256 encryption. Unlocked files open without a password." },
    ],
    benefits: [
      "Industry-standard AES-256 encryption",
      "Control printing and copying permissions",
      "Unlock only with the correct current password",
    ],
    faq: [
      {
        q: "Can I unlock any PDF?",
        a: "Only if you know the current password and are authorized to modify the document. There is no way to bypass or crack a password.",
      },
      {
        q: "What happens if I forget the password?",
        a: "PDF MASTER does not store your passwords, so a forgotten password cannot be recovered. Keep it somewhere safe.",
      },
      {
        q: "Can other tools open a protected PDF?",
        a: "Other PDF tools in PDF MASTER need an unlocked file. Use Protect PDF in Unlock mode first, then run the other tool on the unlocked copy.",
      },
    ],
    related: ["compress-pdf", "merge-pdf", "split-pdf"],
  },
];

/** API/DB slugs look like `pdf_to_word`; page URLs and tool configs use `pdf-to-word`. */
export function normalizeToolSlug(slug: string): string {
  return slug.trim().toLowerCase().replace(/_/g, "-");
}

export const TOOL_MAP: Record<string, ToolConfig> = Object.fromEntries(
  TOOL_CONFIGS.map((tool) => [normalizeToolSlug(tool.slug), tool]),
);

export function getToolConfig(slug: string | undefined): ToolConfig | undefined {
  return slug ? TOOL_MAP[normalizeToolSlug(slug)] : undefined;
}

export function getDefaultOptions(tool: ToolConfig): Record<string, string | boolean> {
  const result: Record<string, string | boolean> = {};
  for (const field of tool.fields) result[field.name] = field.defaultValue;
  return result;
}

export function isFieldVisible(field: ToolField, options: Record<string, string | boolean>): boolean {
  if (!field.showIf) return true;
  return field.showIf.values.includes(String(options[field.showIf.field] ?? ""));
}

export function toolName(slug: string): string {
  return TOOL_MAP[normalizeToolSlug(slug)]?.name ?? slug.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

export function toolIcon(slug: string): LucideIcon {
  return TOOL_MAP[normalizeToolSlug(slug)]?.icon ?? FileText;
}

export function toolTileClass(slug: string): string {
  return TOOL_MAP[normalizeToolSlug(slug)]?.tileClass ?? "bg-brand-50 ring-brand-100";
}

export function toolIconClass(slug: string): string {
  return TOOL_MAP[normalizeToolSlug(slug)]?.iconClass ?? "text-brand-600";
}
