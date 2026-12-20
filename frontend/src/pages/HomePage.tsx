import { useRef, useState, type DragEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileInput,
  FileOutput,
  FileText,
  LayoutGrid,
  LockKeyhole,
  MapPin,
  MousePointerClick,
  Server,
  Settings2,
  ShieldCheck,
  Sparkles,
  Timer,
  Trash2,
  UploadCloud,
  Zap,
} from "lucide-react";
import { FaqAccordion, type FaqItem } from "../components/FaqAccordion";
import { ToolCard } from "../components/ToolCard";
import { useServerInfo } from "../hooks/useServerInfo";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { TOOL_CATEGORIES, TOOL_CONFIGS, type ToolCategory } from "../utils/tools";
import { COMPANY } from "../utils/company";
import { cn, formatBytes } from "../utils/format";

const HOME_FAQS: FaqItem[] = [
  {
    q: "Is PDF MASTER really free?",
    a: "Yes. Every one of our 12 tools is free to use, with no watermarks and no hidden fees. You can convert up to 25 files per month on the Free plan. Pro and Business plans add larger uploads and higher monthly limits for heavy users.",
  },
  {
    q: "Are my documents private and secure?",
    a: "Your files are uploaded over an encrypted HTTPS connection and processed on our servers only to complete the task you requested. Uploaded files and results are automatically deleted after 24 hours, and we never sell or share your documents.",
  },
  {
    q: "Do I need to create an account?",
    a: "No account is needed to convert a file. Creating a free account lets you keep a conversion history, re-download results while they are available, track your storage usage and manage your plan.",
  },
  {
    q: "How large can my files be?",
    a: "Free uploads are limited to 50 MB per file. The limit can be configured by the site operator up to 100 MB, and Pro and Business plans are designed for files up to 100 MB. PDFs can contain up to 500 pages per job.",
  },
  {
    q: "Which tools are included?",
    a: "PDF MASTER includes PDF to Word, Excel, PowerPoint, Text and Images, Images to PDF, OCR, compression, merging, splitting, rotation and AES-256 password protection. Every tool performs real server-side processing.",
  },
  {
    q: "What happens to my files after 24 hours?",
    a: "They are permanently removed by an automatic cleanup job. Download links stop working once a file expires, so be sure to save your results. You can always convert the original file again.",
  },
];

const STEPS = [
  {
    icon: MousePointerClick,
    title: "Choose a tool & upload",
    text: "Pick one of the 12 tools, then drag and drop your file or browse to select it. We validate the file contents before anything is processed.",
  },
  {
    icon: Settings2,
    title: "We process it securely",
    text: "Your document is handled by real PDF engines on our servers. Choose quality, page ranges, passwords and other options where you need them.",
  },
  {
    icon: Download,
    title: "Download your result",
    text: "Grab your converted file instantly. Sign in to keep it in your history, where results stay available to re-download for 24 hours.",
  },
];

const CATEGORY_ICONS: Record<ToolCategory, typeof FileText> = {
  "Convert from PDF": FileOutput,
  "Convert to PDF": FileInput,
  "Organize PDF": LayoutGrid,
  "Secure PDF": ShieldCheck,
};

const CATEGORY_BLURBS: Record<ToolCategory, string> = {
  "Convert from PDF": "Turn PDFs into editable, shareable formats.",
  "Convert to PDF": "Build polished PDFs from your images.",
  "Organize PDF": "Compress, combine, split and rotate pages.",
  "Secure PDF": "Protect sensitive documents with strong encryption.",
};

function HeroUpload({ maxMb, onFile }: { maxMb: number; onFile: (file: File) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validate = (file: File | undefined) => {
    if (!file) return;
    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      setError("That file is not a PDF. Choose a .pdf document to get started.");
      return;
    }
    if (file.size > maxMb * 1024 * 1024) {
      setError(`This file is ${formatBytes(file.size)}. The upload limit is ${maxMb} MB.`);
      return;
    }
    setError(null);
    onFile(file);
  };

  const onDrop = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setDragging(false);
    validate(event.dataTransfer.files?.[0]);
  };

  return (
    <div className="mt-8 max-w-xl">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "group relative flex w-full items-center gap-4 rounded-2xl border-2 border-dashed bg-white p-5 text-left shadow-card transition-all duration-200 sm:p-6",
          dragging
            ? "border-brand-500 bg-brand-50/70 shadow-glow"
            : "border-brand-200 hover:border-brand-400 hover:shadow-card-hover",
        )}
        aria-label="Upload a PDF to get started"
      >
        <span
          className={cn(
            "grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-100 transition-transform duration-200",
            dragging ? "scale-110 bg-brand-100" : "group-hover:scale-105",
          )}
        >
          <UploadCloud size={26} strokeWidth={2} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-bold text-slate-900">
            {dragging ? "Drop your PDF to begin" : "Drop your PDF here"}
          </span>
          <span className="mt-1 block text-sm leading-6 text-slate-500">
            or <span className="font-semibold text-brand-600">browse your device</span> — we&apos;ll open PDF to Word
            with your file ready to go.
          </span>
        </span>
        <ArrowRight size={20} className="hidden shrink-0 text-brand-500 transition-transform group-hover:translate-x-1 sm:block" />
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={(event) => {
          validate(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      {error ? (
        <p className="mt-2.5 text-sm font-medium text-rose-600" role="alert">
          {error}
        </p>
      ) : (
        <p className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
          <span>PDF up to {maxMb} MB</span>
          <span className="text-slate-300">•</span>
          <span>No sign-up required</span>
          <span className="text-slate-300">•</span>
          <span>Deleted automatically after 24 hours</span>
        </p>
      )}
    </div>
  );
}

function HeroVisual() {
  return (
    <div className="relative mx-auto hidden h-[500px] w-full max-w-[540px] lg:block" aria-hidden="true">
      <div className="absolute inset-6 rounded-[2.5rem] bg-gradient-to-br from-brand-100 via-sky-50 to-indigo-100" />
      <div className="absolute inset-6 rounded-[2.5rem] bg-dot-pattern opacity-60" />
      <div className="absolute -left-4 top-16 h-40 w-40 rounded-full bg-brand-300/30 blur-3xl" />
      <div className="absolute -right-2 bottom-10 h-44 w-44 rounded-full bg-indigo-300/30 blur-3xl" />

      {/* Main document card */}
      <div className="absolute left-1/2 top-1/2 w-[330px] -translate-x-1/2 -translate-y-1/2 -rotate-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl shadow-slate-900/15 transition-transform duration-500 hover:rotate-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-rose-50 text-rose-600">
              <FileText size={22} />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900">Quarterly Report.pdf</p>
              <p className="text-xs text-slate-400">PDF · 2.4 MB · 18 pages</p>
            </div>
          </div>
          <span className="badge bg-emerald-50 text-emerald-700">Ready</span>
        </div>

        <div className="mt-5 space-y-2.5">
          <div className="h-3 w-3/4 rounded-full bg-slate-200" />
          <div className="h-2.5 w-full rounded-full bg-slate-100" />
          <div className="h-2.5 w-5/6 rounded-full bg-slate-100" />
        </div>

        <div className="mt-5 rounded-xl border border-slate-100 bg-slate-50/80 p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Revenue overview</span>
            <span className="text-emerald-600">+24.8%</span>
          </div>
          <div className="mt-4 flex h-24 items-end gap-2.5">
            {[38, 52, 44, 66, 58, 82, 72, 94].map((height, index) => (
              <div
                key={index}
                className={cn(
                  "flex-1 rounded-t-md",
                  index === 7 ? "bg-gradient-to-t from-brand-600 to-brand-400" : "bg-brand-200",
                )}
                style={{ height: `${height}%` }}
              />
            ))}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-slate-100 p-3">
            <p className="text-[11px] font-medium text-slate-400">Extracted tables</p>
            <p className="mt-0.5 text-lg font-bold text-slate-900">12</p>
          </div>
          <div className="rounded-xl border border-slate-100 p-3">
            <p className="text-[11px] font-medium text-slate-400">Compression</p>
            <p className="mt-0.5 text-lg font-bold text-emerald-600">−68%</p>
          </div>
        </div>
      </div>

      {/* Floating conversion card */}
      <div className="absolute -right-1 top-16 flex animate-float items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xl shadow-slate-900/10">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
          <FileOutput size={19} />
        </span>
        <div>
          <p className="text-xs font-bold text-slate-900">PDF → Excel</p>
          <p className="text-[11px] text-slate-400">Completed in 1.2 s</p>
        </div>
        <CheckCircle2 size={18} className="text-emerald-500" />
      </div>

      {/* Floating lock card */}
      <div className="absolute -left-2 bottom-20 flex animate-float items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xl shadow-slate-900/10 [animation-delay:1.5s]">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-900 text-white">
          <LockKeyhole size={18} />
        </span>
        <div>
          <p className="text-xs font-bold text-slate-900">AES-256 protection</p>
          <p className="text-[11px] text-slate-400">Password &amp; permissions</p>
        </div>
      </div>

      {/* Floating compress pill */}
      <div className="absolute bottom-9 right-6 flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2.5 shadow-lg shadow-slate-900/10">
        <span className="grid h-7 w-7 place-items-center rounded-full bg-cyan-50 text-cyan-600">
          <Zap size={14} />
        </span>
        <span className="text-xs font-bold text-slate-800">Saved 14.2 MB</span>
      </div>
    </div>
  );
}

export function HomePage() {
  useDocumentTitle("");
  const navigate = useNavigate();
  const { limits } = useServerInfo();

  const popular = TOOL_CONFIGS.filter((tool) => tool.popular).slice(0, 6);

  const handleHeroFile = (file: File) => {
    navigate("/tools/pdf-to-word", { state: { files: [file] } });
  };

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200/70 bg-white">
        <div className="pointer-events-none absolute inset-0 bg-hero-glow" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[560px] bg-grid-slate bg-[length:44px_44px] [mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <div className="container-page relative grid items-center gap-12 py-14 lg:grid-cols-[1.08fr_0.92fr] lg:py-20 xl:py-24">
          <div className="animate-fade-up">
            <span className="eyebrow">
              <Sparkles size={13} /> 12 professional PDF tools in one place
            </span>
            <h1 className="mt-5 max-w-2xl text-balance font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-slate-900 sm:text-5xl xl:text-[3.6rem]">
              Everything You Need to Work with{" "}
              <span className="relative whitespace-nowrap text-brand-600">
                PDF Documents.
                <svg className="absolute -bottom-2 left-0 h-2.5 w-full text-brand-200" viewBox="0 0 300 12" fill="none" preserveAspectRatio="none">
                  <path d="M2 9C60 3 150 2 298 7" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                </svg>
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
              Convert, edit, organize and manage your documents with powerful, easy-to-use PDF tools.
            </p>

            <HeroUpload maxMb={limits.max_upload_mb} onFile={handleHeroFile} />

            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-sm text-slate-600">
              {["No installation", "No watermarks", "Free to start"].map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={16} className="text-emerald-500" /> {item}
                </span>
              ))}
            </div>
          </div>

          <div className="animate-fade-in lg:pl-4">
            <HeroVisual />
          </div>
        </div>
      </section>

      {/* Stats strip */}
      <section className="border-b border-slate-200/70 bg-white">
        <div className="container-page grid grid-cols-2 divide-slate-200/80 py-2 sm:grid-cols-4 sm:divide-x">
          {[
            { value: "12", label: "Professional PDF tools" },
            { value: `${limits.max_upload_mb} MB`, label: "Free uploads per file" },
            { value: "24 h", label: "Automatic file cleanup" },
            { value: "0", label: "Watermarks, ever" },
          ].map((stat) => (
            <div key={stat.label} className="px-2 py-5 text-center sm:py-6">
              <p className="font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">{stat.value}</p>
              <p className="mt-1 text-xs font-medium text-slate-500 sm:text-sm">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Popular tools */}
      <section className="bg-slate-50 py-16 sm:py-20 lg:py-24">
        <div className="container-page">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <span className="eyebrow">Most popular</span>
              <h2 className="section-title mt-4">Popular PDF tools</h2>
              <p className="section-subtitle">
                The tools our users reach for every day — fast, accurate and completely free to try.
              </p>
            </div>
            <Link to="/tools" className="btn-secondary shrink-0 self-start sm:self-auto">
              View all 12 tools <ArrowRight size={16} />
            </Link>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {popular.map((tool) => (
              <ToolCard key={tool.slug} tool={tool} />
            ))}
          </div>
        </div>
      </section>

      {/* Complete directory */}
      <section className="border-y border-slate-200/70 bg-white py-16 sm:py-20 lg:py-24">
        <div className="container-page">
          <div className="mx-auto max-w-2xl text-center">
            <span className="eyebrow">Complete toolkit</span>
            <h2 className="section-title mt-4">One place for every PDF task</h2>
            <p className="section-subtitle mx-auto text-center">
              Twelve focused tools that cover the whole document workflow — from converting and extracting to
              compressing, organizing and protecting.
            </p>
          </div>

          <div className="mt-12 grid gap-6 lg:grid-cols-2">
            {TOOL_CATEGORIES.map((category) => {
              const CategoryIcon = CATEGORY_ICONS[category];
              const tools = TOOL_CONFIGS.filter((tool) => tool.category === category);
              return (
                <div key={category} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5 sm:p-6">
                  <div className="flex items-start gap-3.5">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200/70">
                      <CategoryIcon size={21} />
                    </span>
                    <div>
                      <h3 className="font-display text-lg font-bold text-slate-900">{category}</h3>
                      <p className="mt-0.5 text-sm text-slate-500">{CATEGORY_BLURBS[category]}</p>
                    </div>
                  </div>
                  <div className="mt-5 space-y-2.5">
                    {tools.map((tool) => {
                      const Icon = tool.icon;
                      return (
                        <Link
                          key={tool.slug}
                          to={`/tools/${tool.slug}`}
                          className="group flex items-center gap-3.5 rounded-xl border border-transparent bg-white p-3.5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-card"
                        >
                          <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl ring-1 ring-inset", tool.tileClass, tool.iconClass)}>
                            <Icon size={19} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-bold text-slate-900 group-hover:text-brand-700">{tool.name}</span>
                            <span className="mt-0.5 block truncate text-xs text-slate-500">{tool.short}</span>
                          </span>
                          <ArrowRight size={16} className="shrink-0 text-slate-300 transition-all group-hover:translate-x-0.5 group-hover:text-brand-600" />
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="bg-slate-50 py-16 sm:py-20 lg:py-24">
        <div className="container-page">
          <div className="mx-auto max-w-2xl text-center">
            <span className="eyebrow">How it works</span>
            <h2 className="section-title mt-4">From upload to download in seconds</h2>
            <p className="section-subtitle mx-auto text-center">
              No software to install, no complicated settings. Just three simple steps and your document is ready.
            </p>
          </div>
          <div className="relative mt-12 grid gap-6 lg:grid-cols-3">
            <div className="pointer-events-none absolute left-[16%] right-[16%] top-12 hidden border-t-2 border-dashed border-brand-200 lg:block" />
            {STEPS.map((step, index) => {
              const Icon = step.icon;
              return (
                <div key={step.title} className="relative rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-card">
                  <div className="relative mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-lg shadow-brand-600/25">
                    <Icon size={26} />
                    <span className="absolute -right-2 -top-2 grid h-7 w-7 place-items-center rounded-full border-2 border-white bg-slate-900 text-xs font-bold text-white">
                      {index + 1}
                    </span>
                  </div>
                  <h3 className="mt-5 font-display text-lg font-bold text-slate-900">{step.title}</h3>
                  <p className="mt-2.5 text-sm leading-7 text-slate-600">{step.text}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Security */}
      <section className="bg-white py-16 sm:py-20 lg:py-24">
        <div className="container-page">
          <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-800 via-brand-900 to-slate-950 px-6 py-12 text-white shadow-2xl shadow-brand-900/25 sm:px-10 lg:px-16 lg:py-16">
            <div className="pointer-events-none absolute inset-0 bg-dot-pattern opacity-10" />
            <div className="pointer-events-none absolute -right-20 -top-20 h-80 w-80 rounded-full bg-brand-500/25 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-sky-400/15 blur-3xl" />

            <div className="relative grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr]">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-brand-100">
                  <ShieldCheck size={14} /> Security first
                </span>
                <h2 className="mt-5 font-display text-3xl font-bold tracking-tight sm:text-4xl">
                  Your documents are handled with care.
                </h2>
                <p className="mt-4 max-w-xl text-base leading-7 text-brand-100/80">
                  We built PDF MASTER around a simple principle: your files are yours. Processing happens in a
                  controlled server environment, and nothing sticks around longer than it needs to.
                </p>
                <div className="mt-8 grid gap-4 sm:grid-cols-2">
                  {[
                    { icon: Timer, title: "Automatic 24-hour cleanup", text: "Uploads and results are permanently removed after 24 hours." },
                    { icon: LockKeyhole, title: "AES-256 encryption", text: "Add strong password protection and control printing or copying." },
                    { icon: Server, title: "Validated uploads", text: "File contents are inspected, never trusted by extension alone." },
                    { icon: Trash2, title: "No data selling", text: "We never sell, rent or share your documents with advertisers." },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div key={item.title} className="rounded-2xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur-sm">
                        <span className="grid h-9 w-9 place-items-center rounded-lg bg-white/10 text-brand-100">
                          <Icon size={18} />
                        </span>
                        <p className="mt-3 text-sm font-semibold text-white">{item.title}</p>
                        <p className="mt-1 text-xs leading-5 text-brand-100/70">{item.text}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="relative mx-auto flex h-72 w-72 items-center justify-center sm:h-80 sm:w-80">
                <div className="absolute inset-0 rounded-full border border-white/10" />
                <div className="absolute inset-6 rounded-full border border-white/10" />
                <div className="absolute inset-12 rounded-full border border-dashed border-white/15" />
                <div className="relative grid h-32 w-32 place-items-center rounded-[2rem] bg-gradient-to-br from-white to-brand-50 text-brand-700 shadow-2xl shadow-brand-950/50">
                  <ShieldCheck size={58} strokeWidth={1.6} />
                </div>
                <div className="absolute -right-1 top-8 flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold backdrop-blur-md">
                  <LockKeyhole size={14} /> AES-256
                </div>
                <div className="absolute -left-3 bottom-12 flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold backdrop-blur-md">
                  <Timer size={14} /> Auto-delete 24h
                </div>
                <div className="absolute -bottom-2 right-4 flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold backdrop-blur-md">
                  <CheckCircle2 size={14} className="text-emerald-300" /> HTTPS in transit
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Founder & company */}
      <section id="company" className="border-t border-slate-200/70 bg-slate-50 py-16 sm:py-20 lg:py-24">
        <div className="container-page grid items-center gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
          <div className="relative mx-auto w-full max-w-sm overflow-hidden rounded-[2rem] border border-slate-200 bg-white p-8 text-center shadow-xl shadow-slate-900/5">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-br from-brand-600 to-indigo-700" />
            <div className="relative mx-auto mt-8 grid h-24 w-24 place-items-center rounded-full border-4 border-white bg-gradient-to-br from-brand-500 to-brand-700 font-display text-3xl font-extrabold text-white shadow-lg">
              {COMPANY.ceoInitials}
            </div>
            <h3 className="mt-5 font-display text-xl font-bold text-slate-900">{COMPANY.ceoName}</h3>
            <p className="mt-1 text-sm font-semibold text-brand-700">
              {COMPANY.ceoRole}, {COMPANY.name} ({COMPANY.shortName})
            </p>
            <p className="mt-4 text-sm leading-6 text-slate-600">
              Final-year Information Technology student at {COMPANY.university}, {COMPANY.location}.
            </p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-medium text-slate-600">
              <MapPin size={13} className="text-brand-600" /> {COMPANY.location}
            </div>
          </div>

          <div>
            <span className="eyebrow">Behind the platform</span>
            <h2 className="section-title mt-4">
              Built by {COMPANY.name}
            </h2>
            <p className="section-subtitle">
              {COMPANY.product} is a product of {COMPANY.name} — {COMPANY.shortName} for short — founded and led by{" "}
              {COMPANY.ceoName}. {COMPANY.ceoBio}
            </p>
            <p className="mt-4 text-base leading-7 text-slate-600">
              Every tool performs real server-side processing, files are removed automatically after 24 hours, and
              the core tools stay free to use.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/about" className="btn-primary">
                More about {COMPANY.shortName} <ArrowRight size={16} />
              </Link>
              <Link to="/tools" className="btn-secondary">
                Explore the tools
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-slate-200/70 bg-slate-50 py-16 sm:py-20 lg:py-24">
        <div className="container-page grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <span className="eyebrow">Questions &amp; answers</span>
            <h2 className="section-title mt-4">Frequently asked questions</h2>
            <p className="section-subtitle">
              Everything you need to know about PDF MASTER. Still curious? Create a free account and try any tool —
              no credit card required.
            </p>
            <Link to="/register" className="btn-primary mt-7">
              Get started for free <ArrowRight size={16} />
            </Link>
          </div>
          <FaqAccordion items={HOME_FAQS} />
        </div>
      </section>

      {/* CTA */}
      <section className="bg-white py-16 sm:py-20">
        <div className="container-page">
          <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-r from-brand-600 via-brand-700 to-indigo-800 px-6 py-12 text-center text-white shadow-glow sm:px-12 sm:py-16">
            <div className="pointer-events-none absolute inset-0 bg-dot-pattern opacity-15" />
            <div className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-20 -right-10 h-64 w-64 rounded-full bg-sky-300/20 blur-3xl" />
            <div className="relative mx-auto max-w-2xl">
              <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
                Ready to make PDFs effortless?
              </h2>
              <p className="mt-4 text-base leading-7 text-brand-50/85">
                Join thousands of people who convert, compress and secure their documents with PDF MASTER. Start free
                — your first conversion takes less than ten seconds.
              </p>
              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                <Link to="/tools" className="btn bg-white !px-6 text-brand-700 shadow-lg hover:-translate-y-0.5 hover:bg-brand-50">
                  Explore all tools <ArrowRight size={16} />
                </Link>
                <Link to="/register" className="btn border border-white/25 bg-white/10 !px-6 text-white backdrop-blur hover:bg-white/20">
                  Create a free account
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
