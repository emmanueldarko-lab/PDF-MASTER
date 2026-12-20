import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Search, ShieldCheck, Sparkles, X } from "lucide-react";
import { ToolCard } from "../components/ToolCard";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useServerInfo } from "../hooks/useServerInfo";
import { TOOL_CATEGORIES, TOOL_CONFIGS, type ToolCategory } from "../utils/tools";

const CATEGORY_DESCRIPTIONS: Record<ToolCategory, string> = {
  "Convert from PDF": "Extract and transform content from PDFs into editable, shareable formats.",
  "Convert to PDF": "Create polished PDFs from the images you already have.",
  "Organize PDF": "Compress, combine, split and rotate pages exactly how you want them.",
  "Secure PDF": "Protect confidential documents with strong AES-256 encryption.",
};

export function ToolsPage() {
  useDocumentTitle("All PDF Tools");
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<ToolCategory | "All">("All");
  const { limits } = useServerInfo();

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return TOOL_CONFIGS.filter((tool) => {
      const categoryOk = activeCategory === "All" || tool.category === activeCategory;
      const searchOk =
        !term ||
        tool.name.toLowerCase().includes(term) ||
        tool.short.toLowerCase().includes(term) ||
        tool.description.toLowerCase().includes(term) ||
        tool.category.toLowerCase().includes(term);
      return categoryOk && searchOk;
    });
  }, [activeCategory, query]);

  const grouped = TOOL_CATEGORIES.map((category) => ({
    category,
    tools: filtered.filter((tool) => tool.category === category),
  })).filter((group) => group.tools.length > 0);

  return (
    <>
      <section className="relative overflow-hidden border-b border-slate-200/70 bg-white">
        <div className="pointer-events-none absolute inset-0 bg-hero-glow" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-grid-slate bg-[length:44px_44px] [mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <div className="container-page relative py-14 text-center sm:py-20">
          <span className="eyebrow">
            <Sparkles size={13} /> The complete PDF toolkit
          </span>
          <h1 className="mx-auto mt-5 max-w-3xl text-balance font-display text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
            All the PDF tools you need, in one place
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
            Twelve professional tools to convert, extract, compress, organize and secure your documents. Every tool
            runs real processing on our servers — no watermarks, no installation.
          </p>

          <div className="relative mx-auto mt-8 max-w-xl">
            <Search size={19} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search tools — try “Word”, “compress” or “OCR”"
              className="input !rounded-2xl !py-4 !pl-12 !pr-11 text-base shadow-card"
              aria-label="Search PDF tools"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-3.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                aria-label="Clear search"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            {(["All", ...TOOL_CATEGORIES] as const).map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setActiveCategory(category)}
                className={
                  activeCategory === category
                    ? "rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-brand-600/25"
                    : "rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 transition hover:border-brand-200 hover:text-brand-700"
                }
              >
                {category}
              </button>
            ))}
          </div>

          <div className="mx-auto mt-7 flex max-w-2xl flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-emerald-500" /> Files auto-deleted after {limits.file_retention_hours} hours
            </span>
            <span>•</span>
            <span>Up to {limits.max_upload_mb} MB per file</span>
            <span>•</span>
            <span>Up to {limits.max_pages_per_document} pages per document</span>
          </div>
        </div>
      </section>

      <section className="bg-slate-50 py-12 sm:py-16">
        <div className="container-page">
          {filtered.length === 0 ? (
            <div className="card mx-auto max-w-lg p-10 text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-500">
                <Search size={24} />
              </span>
              <h2 className="mt-5 font-display text-xl font-bold text-slate-900">No tools match your search</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Try a different keyword, or clear the filters to see all 12 tools.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setActiveCategory("All");
                }}
                className="btn-primary mt-6"
              >
                Show all tools
              </button>
            </div>
          ) : (
            <div className="space-y-12">
              {grouped.map((group) => (
                <div key={group.category}>
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">{group.category}</h2>
                      <p className="mt-1.5 text-sm text-slate-600">{CATEGORY_DESCRIPTIONS[group.category]}</p>
                    </div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      {group.tools.length} {group.tools.length === 1 ? "tool" : "tools"}
                    </span>
                  </div>
                  <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {group.tools.map((tool) => (
                      <ToolCard key={tool.slug} tool={tool} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-16 flex flex-col items-center justify-between gap-5 rounded-2xl border border-brand-100 bg-gradient-to-r from-brand-50 to-white px-6 py-7 text-center sm:flex-row sm:text-left">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900">Not sure which tool to pick?</h2>
              <p className="mt-1.5 text-sm leading-6 text-slate-600">
                Start with the most popular workflow — turn a PDF into an editable Word document in seconds.
              </p>
            </div>
            <Link to="/tools/pdf-to-word" className="btn-primary shrink-0">
              Try PDF to Word <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
