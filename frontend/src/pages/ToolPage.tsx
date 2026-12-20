import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Image as ImageIcon,
  Info,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { FaqAccordion } from "../components/FaqAccordion";
import { useAuth } from "../hooks/useAuth";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useServerInfo } from "../hooks/useServerInfo";
import { getErrorMessage } from "../services/api";
import { downloadJob, getJob, submitConversion } from "../services/pdf";
import type { Job } from "../types";
import { cn, formatBytes, formatDateTime, formatDuration, formatNumber } from "../utils/format";
import {
  getDefaultOptions,
  getToolConfig,
  isFieldVisible,
  normalizeToolSlug,
  toolIcon,
  toolName,
  TOOL_MAP,
  type ToolConfig,
  type ToolField,
} from "../utils/tools";

type Phase = "idle" | "uploading" | "processing" | "done" | "error";

const ACTIONS: Record<string, string> = {
  "pdf-to-word": "Convert to Word",
  "pdf-to-excel": "Convert to Excel",
  "pdf-to-powerpoint": "Convert to PowerPoint",
  "pdf-to-text": "Extract Text",
  "pdf-to-images": "Convert to Images",
  "image-to-pdf": "Create PDF",
  "merge-pdf": "Merge PDFs",
  "split-pdf": "Split PDF",
  "compress-pdf": "Compress PDF",
  "rotate-pdf": "Rotate PDF",
  "ocr-pdf": "Run OCR",
  "protect-pdf": "Protect PDF",
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function fileIcon(file: File) {
  const isImage = file.type.startsWith("image/") || /\.(jpe?g|png)$/i.test(file.name);
  return isImage ? ImageIcon : FileText;
}

function validateFile(file: File, tool: ToolConfig, maxMb: number): string | null {
  const name = file.name.toLowerCase();
  if (tool.accept === "pdf") {
    if (!(file.type === "application/pdf" || name.endsWith(".pdf"))) {
      return `"${file.name}" is not a PDF. This tool only accepts PDF files.`;
    }
  } else {
    const ok = file.type === "image/jpeg" || file.type === "image/png" || /\.(jpe?g|png)$/i.test(name);
    if (!ok) return `"${file.name}" is not a JPG or PNG image.`;
  }
  if (file.size === 0) return `"${file.name}" is empty.`;
  if (file.size > maxMb * 1024 * 1024) {
    return `"${file.name}" is ${formatBytes(file.size)} — the limit is ${maxMb} MB per file.`;
  }
  return null;
}

function ResultHighlights({ job, tool }: { job: Job; tool: ToolConfig }) {
  const meta = job.result_metadata || {};
  const stats: Array<{ label: string; value: string }> = [];
  const key = normalizeToolSlug(tool.slug);

  if (key === "compress-pdf") {
    stats.push({ label: "Original size", value: formatBytes(Number(meta.input_size || job.input_size)) });
    stats.push({ label: "Compressed size", value: formatBytes(Number(meta.output_size || job.result_size)) });
    stats.push({
      label: "Space saved",
      value: Number(meta.savings_percent || 0) > 0 ? `${meta.savings_percent}%` : "Already optimised",
    });
  } else {
    if (meta.pages !== undefined) {
      const pagesLabel =
        key === "pdf-to-powerpoint"
          ? "Slides"
          : key === "pdf-to-images" || key === "image-to-pdf"
            ? "Images"
            : "Pages";
      stats.push({ label: pagesLabel, value: formatNumber(Number(meta.pages)) });
    }
    if (meta.words !== undefined) stats.push({ label: "Words", value: formatNumber(Number(meta.words)) });
    if (meta.characters !== undefined && meta.words === undefined) {
      stats.push({ label: "Characters", value: formatNumber(Number(meta.characters)) });
    }
    if (Number(meta.ocr_pages || 0) > 0) stats.push({ label: "OCR pages", value: formatNumber(Number(meta.ocr_pages)) });
    if (meta.tables_found !== undefined) stats.push({ label: "Tables found", value: formatNumber(Number(meta.tables_found)) });
    if (meta.sheets !== undefined) stats.push({ label: "Worksheets", value: formatNumber(Number(meta.sheets)) });
    if (meta.files_merged !== undefined) stats.push({ label: "Files merged", value: formatNumber(Number(meta.files_merged)) });
    if (meta.output_files !== undefined) stats.push({ label: "Files created", value: formatNumber(Number(meta.output_files)) });
    if (meta.pages_rotated !== undefined) stats.push({ label: "Pages rotated", value: formatNumber(Number(meta.pages_rotated)) });
    if (meta.format && typeof meta.format === "string" && key === "pdf-to-images") {
      stats.push({ label: "Format", value: meta.format });
    }
    if (meta.dpi !== undefined && (key === "pdf-to-images" || key === "ocr-pdf" || key === "pdf-to-powerpoint")) {
      stats.push({ label: "Quality", value: `${meta.dpi} DPI` });
    }
    if (meta.language) stats.push({ label: "Language", value: String(meta.language).toUpperCase() });
    if (meta.encryption && key === "protect-pdf") {
      stats.push({ label: "Encryption", value: String(meta.encryption).toUpperCase() });
      if (meta.mode === "protect") {
        stats.push({ label: "Printing", value: meta.allow_printing ? "Allowed" : "Blocked" });
        stats.push({ label: "Copying", value: meta.allow_copying ? "Allowed" : "Blocked" });
      }
    }
    if (meta.level && key === "compress-pdf") stats.push({ label: "Level", value: String(meta.level) });
  }
  if (job.processing_ms) stats.push({ label: "Processing time", value: formatDuration(job.processing_ms) });

  if (stats.length === 0) return null;
  return (
    <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
      {stats.slice(0, 6).map((stat) => (
        <div key={stat.label} className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-3">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{stat.label}</p>
          <p className="mt-0.5 truncate text-sm font-bold text-slate-900" title={stat.value}>
            {stat.value}
          </p>
        </div>
      ))}
    </div>
  );
}

function OptionControl({
  field,
  value,
  onChange,
}: {
  field: ToolField;
  value: string | boolean;
  onChange: (value: string | boolean) => void;
}) {
  if (field.type === "toggle") {
    const checked = Boolean(value);
    return (
      <div className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3.5">
        <div>
          <p className="text-sm font-medium text-slate-800">{field.label}</p>
          {field.help && <p className="mt-0.5 text-xs leading-5 text-slate-500">{field.help}</p>}
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-label={field.label}
          onClick={() => onChange(!checked)}
          className={cn(
            "relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200",
            checked ? "bg-brand-600" : "bg-slate-300",
          )}
        >
          <span
            className={cn(
              "inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform duration-200",
              checked ? "translate-x-[1.375rem]" : "translate-x-0.5",
            )}
          />
        </button>
      </div>
    );
  }

  if (field.type === "select") {
    return (
      <div>
        <label className="label" htmlFor={`field-${field.name}`}>
          {field.label}
        </label>
        <select
          id={`field-${field.name}`}
          className="select"
          value={String(value ?? "")}
          onChange={(event) => onChange(event.target.value)}
        >
          {field.options?.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {field.help && <p className="mt-1.5 text-xs leading-5 text-slate-500">{field.help}</p>}
      </div>
    );
  }

  return (
    <div>
      <label className="label" htmlFor={`field-${field.name}`}>
        {field.label}
      </label>
      <input
        id={`field-${field.name}`}
        type={field.type === "password" ? "password" : "text"}
        className="input"
        value={String(value ?? "")}
        placeholder={field.placeholder}
        autoComplete={field.type === "password" ? "new-password" : "off"}
        onChange={(event) => onChange(event.target.value)}
      />
      {field.help && <p className="mt-1.5 text-xs leading-5 text-slate-500">{field.help}</p>}
    </div>
  );
}

function ToolNotFound() {
  useDocumentTitle("Tool not found");
  return (
    <section className="container-page flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-brand-50 text-brand-600">
        <FileText size={30} />
      </span>
      <h1 className="mt-6 font-display text-3xl font-bold text-slate-900">Tool not found</h1>
      <p className="mt-3 max-w-md text-slate-600">
        We couldn&apos;t find that PDF tool. Browse the full toolkit and pick the one you need.
      </p>
      <Link to="/tools" className="btn-primary mt-7">
        <ArrowLeft size={16} /> View all tools
      </Link>
    </section>
  );
}

function ToolWorkspace({ tool }: { tool: ToolConfig }) {
  useDocumentTitle(`${tool.name} — Free Online Tool`);
  const location = useLocation();
  const { user } = useAuth();
  const { info, limits } = useServerInfo();

  const inputRef = useRef<HTMLInputElement>(null);
  const runIdRef = useRef(0);
  const consumedInitial = useRef(false);

  const [files, setFiles] = useState<File[]>([]);
  const [options, setOptions] = useState<Record<string, string | boolean>>(() => getDefaultOptions(tool));
  const [phase, setPhase] = useState<Phase>("idle");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [dragging, setDragging] = useState(false);

  const maxFiles = Math.min(tool.maxFiles, limits.max_files_per_job);
  const busy = phase === "uploading" || phase === "processing";
  const toolKey = normalizeToolSlug(tool.slug);
  const ocrUnavailable = toolKey === "ocr-pdf" && info !== null && !info.limits.ocr_available;

  useEffect(() => {
    return () => {
      runIdRef.current += 1;
    };
  }, []);

  const addFiles = useCallback(
    (incoming: File[]) => {
      if (incoming.length === 0) return;
      const problems: string[] = [];
      const valid: File[] = [];
      for (const file of incoming) {
        const problem = validateFile(file, tool, limits.max_upload_mb);
        if (problem) problems.push(problem);
        else valid.push(file);
      }
      if (valid.length > 0) {
        let next: File[];
        if (!tool.multiple) {
          if (valid.length > 1) problems.push("This tool accepts one file at a time — the first file was kept.");
          next = [valid[0]];
        } else {
          const combined = [...files, ...valid];
          if (combined.length > maxFiles) {
            problems.push(`You can add up to ${maxFiles} files per job. Extra files were skipped.`);
          }
          next = combined.slice(0, maxFiles);
        }
        setFiles(next);
        setPhase("idle");
        setError(problems[0] ?? null);
      } else {
        setError(problems[0] ?? "No supported files were selected.");
      }
    },
    [files, limits.max_upload_mb, maxFiles, tool],
  );

  useEffect(() => {
    if (consumedInitial.current) return;
    consumedInitial.current = true;
    const state = location.state as { files?: unknown } | null;
    const incoming = Array.isArray(state?.files) ? state.files.filter((item): item is File => item instanceof File) : [];
    if (incoming.length > 0) {
      addFiles(incoming);
      window.history.replaceState({}, document.title);
    }
  }, [addFiles, location.state]);

  const openPicker = () => {
    if (!busy) inputRef.current?.click();
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (busy) return;
    addFiles(Array.from(event.dataTransfer.files || []));
  };

  const removeFile = (index: number) => {
    setFiles((previous) => previous.filter((_, i) => i !== index));
    setError(null);
  };

  const moveFile = (index: number, direction: -1 | 1) => {
    setFiles((previous) => {
      const target = index + direction;
      if (target < 0 || target >= previous.length) return previous;
      const next = [...previous];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const updateOption = (name: string, value: string | boolean) => {
    setOptions((previous) => ({ ...previous, [name]: value }));
  };

  const canSubmit = files.length >= tool.minFiles && files.length <= maxFiles && !busy && !ocrUnavailable;

  const actionLabel = useMemo(() => {
    if (toolKey === "protect-pdf") return options.mode === "unlock" ? "Unlock PDF" : "Protect PDF";
    return ACTIONS[toolKey] ?? tool.name;
  }, [options.mode, tool.name, toolKey]);

  const handleConvert = async () => {
    if (!canSubmit) return;
    const runId = ++runIdRef.current;
    setError(null);
    setDownloadError(null);
    setJob(null);
    setUploadProgress(0);
    setPhase("uploading");

    const form = new FormData();
    for (const file of files) form.append("files", file, file.name);
    form.append("options", JSON.stringify(options));

    try {
      let current = await submitConversion(toolKey, form, (percent) => {
        if (runIdRef.current !== runId) return;
        setUploadProgress(percent);
        if (percent >= 100) setPhase("processing");
      });
      if (runIdRef.current !== runId) return;
      setJob(current);
      setPhase("processing");

      let failures = 0;
      let attempts = 0;
      while ((current.status === "queued" || current.status === "processing") && attempts < 300) {
        attempts += 1;
        await sleep(1100);
        if (runIdRef.current !== runId) return;
        try {
          current = await getJob(current.id);
          failures = 0;
        } catch (pollError) {
          failures += 1;
          if (failures >= 4) throw pollError;
          continue;
        }
        if (runIdRef.current !== runId) return;
        setJob(current);
      }

      if (runIdRef.current !== runId) return;
      if (current.status === "completed") {
        setJob(current);
        setPhase("done");
      } else if (current.status === "failed") {
        setError(current.error_message || "The conversion could not be completed. Please try again.");
        setPhase("error");
      } else {
        setError("This is taking longer than expected. Please check your conversion history in a moment.");
        setPhase("error");
      }
    } catch (caught) {
      if (runIdRef.current !== runId) return;
      setError(getErrorMessage(caught, "The conversion failed. Please check your file and try again."));
      setPhase("error");
    }
  };

  const handleDownload = async () => {
    if (!job) return;
    setDownloading(true);
    setDownloadError(null);
    try {
      await downloadJob(job.id, job.result_filename);
    } catch (caught) {
      setDownloadError(getErrorMessage(caught, "The download could not be started. The result may have expired."));
    } finally {
      setDownloading(false);
    }
  };

  const resetForAnother = () => {
    runIdRef.current += 1;
    setFiles([]);
    setJob(null);
    setError(null);
    setDownloadError(null);
    setUploadProgress(0);
    setPhase("idle");
  };

  const visibleFields = tool.fields.filter((field) => isFieldVisible(field, options));
  const progressValue = phase === "uploading" ? uploadProgress : Math.max(8, job?.progress ?? 10);
  const related = tool.related.map((slug) => TOOL_MAP[slug]).filter(Boolean);
  const acceptAttr =
    tool.accept === "pdf" ? ".pdf,application/pdf" : ".jpg,.jpeg,.png,image/jpeg,image/png";
  const Icon = tool.icon;

  return (
    <>
      {/* Tool header */}
      <section className="relative overflow-hidden border-b border-slate-200/70 bg-white">
        <div className="pointer-events-none absolute inset-0 bg-hero-glow opacity-80" />
        <div className="container-page relative py-9 sm:py-12">
          <nav className="flex items-center gap-2 text-sm text-slate-500" aria-label="Breadcrumb">
            <Link to="/tools" className="inline-flex items-center gap-1.5 font-medium transition hover:text-brand-600">
              <ArrowLeft size={15} /> All tools
            </Link>
            <span className="text-slate-300">/</span>
            <span className="font-medium text-slate-700">{tool.name}</span>
          </nav>

          <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-start">
            <span className={cn("grid h-16 w-16 shrink-0 place-items-center rounded-2xl shadow-sm ring-1 ring-inset", tool.tileClass, tool.iconClass)}>
              <Icon size={31} strokeWidth={2} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge bg-brand-50 text-brand-700">{tool.category}</span>
                {tool.popular && (
                  <span className="badge bg-amber-50 text-amber-700">
                    <Sparkles size={12} /> Popular
                  </span>
                )}
              </div>
              <h1 className="mt-2.5 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                {tool.name}
              </h1>
              <p className="mt-3 max-w-3xl text-base leading-7 text-slate-600">{tool.description}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-slate-50 py-8 sm:py-10 lg:py-12">
        <div className="container-page grid items-start gap-8 lg:grid-cols-[minmax(0,1.18fr)_minmax(0,0.82fr)]">
          <div className="min-w-0 space-y-8">
            {/* Workspace card */}
            <div className="card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-7">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand-50 text-xs font-bold text-brand-700">
                    {phase === "done" ? "✓" : "1"}
                  </span>
                  {phase === "done" ? "Your file is ready" : "Upload & configure"}
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck size={14} className="text-emerald-500" /> Secure upload
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock size={14} className="text-slate-400" /> Auto-deleted after {limits.file_retention_hours}h
                  </span>
                </div>
              </div>

              <div className="p-5 sm:p-7">
                {phase === "done" && job ? (
                  <div className="animate-fade-up">
                    <div className="flex flex-col items-center text-center">
                      <span className="grid h-16 w-16 place-items-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/60">
                        <CheckCircle2 size={32} />
                      </span>
                      <h2 className="mt-5 font-display text-2xl font-bold text-slate-900">Conversion complete</h2>
                      <p className="mt-2 max-w-md text-sm leading-6 text-slate-600">
                        Your {tool.outputLabel.toLowerCase()} is ready to download.
                      </p>
                    </div>

                    <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
                      <div className="flex items-center gap-3.5">
                        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200/70">
                          <FileText size={23} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-slate-900" title={job.result_filename ?? ""}>
                            {job.result_filename || "Converted file"}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {formatBytes(job.result_size)} · from {formatBytes(job.input_size)}
                            {job.processing_ms ? ` · ${formatDuration(job.processing_ms)}` : ""}
                          </p>
                        </div>
                        <span className="badge hidden bg-emerald-50 text-emerald-700 sm:inline-flex">Ready</span>
                      </div>
                      <ResultHighlights job={job} tool={tool} />
                    </div>

                    {downloadError && (
                      <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">
                        <AlertCircle size={17} className="mt-0.5 shrink-0" /> {downloadError}
                      </div>
                    )}

                    <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                      <button
                        type="button"
                        onClick={handleDownload}
                        disabled={downloading}
                        className="btn-primary flex-1 !py-3.5 text-base"
                      >
                        {downloading ? <Loader2 size={19} className="animate-spin" /> : <Download size={19} />}
                        {downloading ? "Preparing download…" : `Download ${tool.outputLabel.split(" (")[0]}`}
                      </button>
                      <button type="button" onClick={resetForAnother} className="btn-secondary !py-3.5">
                        <RefreshCw size={17} /> Convert another
                      </button>
                    </div>

                    <p className="mt-4 text-center text-xs leading-5 text-slate-500">
                      {job.result_expires_at
                        ? `Available until ${formatDateTime(job.result_expires_at)}. `
                        : `Results are kept for ${limits.file_retention_hours} hours. `}
                      {user
                        ? "Saved to your conversion history."
                        : "Sign in before converting to keep results in your history."}
                    </p>
                  </div>
                ) : (
                  <>
                    {ocrUnavailable && (
                      <div className="mb-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-800" role="alert">
                        <AlertCircle size={18} className="mt-0.5 shrink-0" />
                        <div>
                          <p className="font-semibold">OCR engine unavailable</p>
                          <p className="mt-0.5 text-xs leading-5 text-amber-700">
                            Tesseract is not installed on the server right now, so OCR jobs cannot run. Other tools
                            continue to work normally.
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Dropzone / add files */}
                    {files.length === 0 ? (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={openPicker}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            openPicker();
                          }
                        }}
                        onDragOver={(event) => {
                          event.preventDefault();
                          setDragging(true);
                        }}
                        onDragLeave={() => setDragging(false)}
                        onDrop={onDrop}
                        className={cn(
                          "group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-10 text-center transition-all duration-200 sm:py-12",
                          dragging
                            ? "border-brand-500 bg-brand-50/80"
                            : "border-slate-300 bg-slate-50/60 hover:border-brand-400 hover:bg-brand-50/40",
                        )}
                      >
                        <span className={cn("grid h-16 w-16 place-items-center rounded-2xl bg-white text-brand-600 shadow-card ring-1 ring-slate-200/70 transition-transform", dragging ? "scale-110" : "group-hover:scale-105")}>
                          <UploadCloud size={30} strokeWidth={1.8} />
                        </span>
                        <p className="mt-5 text-base font-bold text-slate-900">
                          {dragging
                            ? "Drop to add your file"
                            : tool.multiple
                              ? `Drop your ${tool.accept === "pdf" ? "PDFs" : "images"} here`
                              : `Drop your ${tool.accept === "pdf" ? "PDF" : "image"} here`}
                        </p>
                        <p className="mt-1.5 text-sm text-slate-500">
                          or <span className="font-semibold text-brand-600">browse to choose</span>
                          {tool.multiple ? ` — up to ${maxFiles} files` : ""}
                        </p>
                        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-slate-400">
                          <span>{tool.accept === "pdf" ? "PDF" : "JPG, JPEG or PNG"}</span>
                          <span>•</span>
                          <span>Max {limits.max_upload_mb} MB per file</span>
                          {tool.minFiles > 1 && (
                            <>
                              <span>•</span>
                              <span>At least {tool.minFiles} files</span>
                            </>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div
                        onDragOver={(event) => {
                          event.preventDefault();
                          setDragging(true);
                        }}
                        onDragLeave={() => setDragging(false)}
                        onDrop={onDrop}
                        className={cn(
                          "rounded-2xl border-2 border-dashed p-2 transition-colors",
                          dragging ? "border-brand-400 bg-brand-50/50" : "border-transparent",
                        )}
                      >
                        <div className="space-y-2.5">
                          {files.map((file, index) => {
                            const FileIcon = fileIcon(file);
                            return (
                              <div
                                key={`${file.name}-${file.size}-${file.lastModified}-${index}`}
                                className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm"
                              >
                                {tool.multiple && (
                                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-brand-50 text-xs font-bold text-brand-700">
                                    {index + 1}
                                  </span>
                                )}
                                <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl ring-1 ring-inset", tool.tileClass, tool.iconClass)}>
                                  <FileIcon size={19} />
                                </span>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm font-semibold text-slate-900" title={file.name}>
                                    {file.name}
                                  </p>
                                  <p className="mt-0.5 text-xs text-slate-500">{formatBytes(file.size)}</p>
                                </div>
                                {tool.multiple && (
                                  <div className="flex shrink-0 items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => moveFile(index, -1)}
                                      disabled={index === 0 || busy}
                                      className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30"
                                      aria-label={`Move ${file.name} up`}
                                    >
                                      <ArrowUp size={16} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => moveFile(index, 1)}
                                      disabled={index === files.length - 1 || busy}
                                      className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30"
                                      aria-label={`Move ${file.name} down`}
                                    >
                                      <ArrowDown size={16} />
                                    </button>
                                  </div>
                                )}
                                <button
                                  type="button"
                                  onClick={() => removeFile(index)}
                                  disabled={busy}
                                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                                  aria-label={`Remove ${file.name}`}
                                >
                                  <Trash2 size={16} />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1">
                          <p className="text-xs text-slate-500">
                            {tool.multiple
                              ? `${files.length} of ${maxFiles} files added · use the arrows to set the order`
                              : "Wrong file? Remove it and choose another."}
                          </p>
                          <button
                            type="button"
                            onClick={openPicker}
                            disabled={busy || (!tool.multiple && files.length >= 1) || files.length >= maxFiles}
                            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand-600 transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <UploadCloud size={14} />
                            {tool.multiple ? "Add more files" : "Replace file"}
                          </button>
                        </div>
                      </div>
                    )}

                    <input
                      ref={inputRef}
                      type="file"
                      accept={acceptAttr}
                      multiple={tool.multiple}
                      className="hidden"
                      onChange={(event) => {
                        addFiles(Array.from(event.target.files || []));
                        event.target.value = "";
                      }}
                    />

                    {/* Options */}
                    <div className="mt-6">
                      <div className="mb-3 flex items-center gap-2">
                        <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand-50 text-xs font-bold text-brand-700">2</span>
                        <h2 className="text-sm font-semibold text-slate-800">Conversion settings</h2>
                      </div>

                      {visibleFields.length > 0 ? (
                        <div className="grid gap-4 sm:grid-cols-2">
                          {visibleFields.map((field) => (
                            <div
                              key={field.name}
                              className={cn(field.type === "toggle" || field.type === "text" || field.type === "password" ? "sm:col-span-2" : "")}
                            >
                              <OptionControl
                                field={field}
                                value={options[field.name] ?? field.defaultValue}
                                onChange={(value) => updateOption(field.name, value)}
                              />
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="flex items-start gap-3 rounded-xl border border-brand-100 bg-brand-50/60 px-4 py-3.5 text-sm text-brand-900">
                          <Info size={17} className="mt-0.5 shrink-0 text-brand-600" />
                          <p className="leading-6">
                            {toolKey === "pdf-to-word" &&
                              "No settings needed. Layout, headings, tables and images are preserved automatically."}
                            {toolKey === "merge-pdf" &&
                              "No settings needed. Files are merged from top to bottom in the order shown above."}
                          </p>
                        </div>
                      )}
                    </div>

                    {error && (
                      <div className="mt-5 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-700" role="alert">
                        <AlertCircle size={18} className="mt-0.5 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold">We couldn&apos;t finish that</p>
                          <p className="mt-0.5 leading-6">{error}</p>
                        </div>
                      </div>
                    )}

                    {/* Progress or submit */}
                    {busy ? (
                      <div className="mt-6 rounded-2xl border border-brand-100 bg-brand-50/60 p-5">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <Loader2 size={19} className="animate-spin text-brand-600" />
                            <span className="text-sm font-semibold text-slate-900">
                              {phase === "uploading"
                                ? "Uploading your file…"
                                : job?.status === "queued"
                                  ? "Waiting in the processing queue…"
                                  : "Processing your document…"}
                            </span>
                          </div>
                          <span className="text-sm font-bold text-brand-700">{progressValue}%</span>
                        </div>
                        <div className="mt-3.5 h-2.5 overflow-hidden rounded-full bg-brand-100">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-brand-500 to-brand-600 transition-all duration-500"
                            style={{ width: `${Math.max(4, progressValue)}%` }}
                          />
                        </div>
                        <p className="mt-3 text-xs leading-5 text-slate-500">
                          {phase === "uploading"
                            ? "Sending your document over a secure connection."
                            : "Please keep this tab open. Large files, OCR and PowerPoint conversions can take a little longer."}
                        </p>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={handleConvert}
                          disabled={!canSubmit}
                          className="btn-primary mt-6 w-full !py-3.5 text-base"
                        >
                          {actionLabel}
                          <ArrowRight size={18} />
                        </button>
                        {files.length > 0 && files.length < tool.minFiles && (
                          <p className="mt-2.5 text-center text-xs font-medium text-amber-700">
                            Add at least {tool.minFiles} files to merge them into one PDF.
                          </p>
                        )}
                        {files.length === 0 && (
                          <p className="mt-2.5 text-center text-xs text-slate-400">Add a file above to enable this button.</p>
                        )}
                      </>
                    )}

                    <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 size={14} className="text-emerald-500" /> No watermark
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 size={14} className="text-emerald-500" /> No sign-up required
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 size={14} className="text-emerald-500" /> Files deleted in {limits.file_retention_hours}h
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Tool FAQ */}
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">{tool.name} FAQ</h2>
              <p className="mt-2 text-sm text-slate-600">Quick answers to common questions about this tool.</p>
              <div className="mt-5">
                <FaqAccordion items={tool.faq} />
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <aside className="space-y-6">
            <div className="card p-6">
              <h2 className="font-display text-lg font-bold text-slate-900">Why use PDF MASTER</h2>
              <ul className="mt-4 space-y-3">
                {tool.benefits.map((benefit) => (
                  <li key={benefit} className="flex items-start gap-2.5 text-sm leading-6 text-slate-600">
                    <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-emerald-500" />
                    {benefit}
                  </li>
                ))}
              </ul>
              <div className="mt-5 flex items-center gap-3 rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-600 ring-1 ring-slate-200/70">
                <ShieldCheck size={18} className="shrink-0 text-brand-600" />
                Processed securely and automatically deleted after {limits.file_retention_hours} hours.
              </div>
            </div>

            <div className="card p-6">
              <h2 className="font-display text-lg font-bold text-slate-900">How it works</h2>
              <ol className="mt-4 space-y-4">
                {tool.steps.map((step, index) => (
                  <li key={step.title} className="flex gap-3.5">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-bold text-brand-700">
                      {index + 1}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{step.title}</p>
                      <p className="mt-0.5 text-xs leading-5 text-slate-500">{step.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            {related.length > 0 && (
              <div className="card p-6">
                <h2 className="font-display text-lg font-bold text-slate-900">Related tools</h2>
                <div className="mt-4 space-y-2">
                  {related.map((item) => {
                    const RelatedIcon = item.icon;
                    return (
                      <Link
                        key={item.slug}
                        to={`/tools/${item.slug}`}
                        className="group flex items-center gap-3 rounded-xl p-2.5 transition hover:bg-slate-50"
                      >
                        <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-lg ring-1 ring-inset", item.tileClass, item.iconClass)}>
                          <RelatedIcon size={17} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-slate-800 group-hover:text-brand-700">{item.name}</span>
                          <span className="block truncate text-xs text-slate-500">{item.short}</span>
                        </span>
                        <ArrowRight size={15} className="shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-600" />
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            {!user && (
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-600 to-brand-800 p-6 text-white shadow-glow">
                <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/10" />
                <h2 className="relative font-display text-lg font-bold">Keep track of your conversions</h2>
                <p className="relative mt-2 text-sm leading-6 text-brand-50/85">
                  Create a free account to see your history, re-download results and manage your monthly usage.
                </p>
                <Link to="/register" className="relative mt-4 inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-brand-700 transition hover:bg-brand-50">
                  Sign up free <ArrowRight size={15} />
                </Link>
              </div>
            )}
          </aside>
        </div>
      </section>
    </>
  );
}

export function ToolPage() {
  const { slug } = useParams<{ slug: string }>();
  const tool = getToolConfig(slug);
  if (!tool) return <ToolNotFound />;
  return <ToolWorkspace key={tool.slug} tool={tool} />;
}
