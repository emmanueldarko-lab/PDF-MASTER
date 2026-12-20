import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileText,
  History as HistoryIcon,
  Loader2,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { getErrorMessage } from "../services/api";
import { downloadJob, listHistory } from "../services/pdf";
import type { HistoryItem } from "../types";
import { cn, formatBytes, formatDateTime, formatNumber, statusLabel, statusTone } from "../utils/format";
import { TOOL_CONFIGS, toolIcon, toolTileClass, toolIconClass, toolName } from "../utils/tools";

const PAGE_SIZE = 10;

export function HistoryPage() {
  useDocumentTitle("Conversion History");
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [tool, setTool] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const data = await listHistory({
        status: status || undefined,
        tool: tool || undefined,
        search: search || undefined,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      });
      if (id !== requestId.current) return;
      if (data.items.length === 0 && data.total > 0 && page > 0) {
        // This page no longer exists (results expire after 24 hours): jump to the new last page.
        setTotal(data.total);
        setPage(Math.max(0, Math.ceil(data.total / PAGE_SIZE) - 1));
        return;
      }
      setItems(data.items);
      setTotal(data.total);
    } catch (caught) {
      if (id !== requestId.current) return;
      setError(getErrorMessage(caught, "We couldn't load your conversion history. Please try again."));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [page, search, status, tool]);

  useEffect(() => {
    void load();
  }, [load]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasFilters = Boolean(status || tool || search);

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setPage(0);
    setSearch(searchInput.trim());
  };

  const clearFilters = () => {
    setStatus("");
    setTool("");
    setSearchInput("");
    setSearch("");
    setPage(0);
  };

  const handleDownload = async (item: HistoryItem) => {
    setDownloadingId(item.job_id);
    setDownloadError(null);
    try {
      await downloadJob(item.job_id, item.output_filename);
    } catch (caught) {
      setDownloadError(getErrorMessage(caught, "The download could not be started. The result may have expired."));
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-brand-600">History</p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-slate-900">Conversion history</h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Review past conversions and download results while they are still available.
          </p>
        </div>
        <Link to="/tools" className="btn-primary shrink-0 self-start sm:self-auto">
          New conversion <ArrowRight size={16} />
        </Link>
      </div>

      {/* Filters */}
      <div className="card mt-7 p-4 sm:p-5">
        <div className="grid gap-3 lg:grid-cols-[1fr_auto_auto_auto]">
          <form onSubmit={submitSearch} className="relative">
            <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search by file name…"
              className="input !py-2.5 !pl-10 !pr-9"
              aria-label="Search history by file name"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setSearch("");
                  setPage(0);
                }}
                className="absolute right-3 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </form>
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(0);
            }}
            className="select !py-2.5"
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed</option>
          </select>
          <select
            value={tool}
            onChange={(event) => {
              setTool(event.target.value);
              setPage(0);
            }}
            className="select !py-2.5"
            aria-label="Filter by tool"
          >
            <option value="">All tools</option>
            {TOOL_CONFIGS.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.name}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-2">
            {hasFilters && (
              <button type="button" onClick={clearFilters} className="btn-secondary !px-3.5 !py-2.5 text-xs">
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={() => void load()}
              className="btn-secondary !px-3.5 !py-2.5"
              aria-label="Refresh history"
            >
              <RefreshCw size={15} className={cn(loading && "animate-spin")} />
            </button>
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Showing <span className="font-semibold text-slate-700">{items.length}</span> of{" "}
          <span className="font-semibold text-slate-700">{formatNumber(total)}</span>{" "}
          {total === 1 ? "conversion" : "conversions"}
          {hasFilters ? " matching your filters" : ""}.
        </p>
      </div>

      {downloadError && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">
          <AlertCircle size={17} className="mt-0.5 shrink-0" /> {downloadError}
        </div>
      )}

      {/* Content */}
      <div className="card mt-5 overflow-hidden">
        {loading ? (
          <div className="divide-y divide-slate-100">
            {[0, 1, 2, 3, 4].map((item) => (
              <div key={item} className="flex animate-pulse items-center gap-4 px-5 py-5 sm:px-6">
                <div className="h-10 w-10 rounded-xl bg-slate-200" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-1/2 rounded bg-slate-200" />
                  <div className="h-3 w-1/3 rounded bg-slate-100" />
                </div>
                <div className="h-6 w-20 rounded-full bg-slate-100" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-rose-50 text-rose-600">
              <AlertCircle size={26} />
            </span>
            <h2 className="mt-4 font-display text-lg font-bold text-slate-900">Unable to load history</h2>
            <p className="mt-1.5 max-w-md text-sm leading-6 text-slate-600">{error}</p>
            <button type="button" onClick={() => void load()} className="btn-primary mt-5">
              <RefreshCw size={16} /> Try again
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <span className="grid h-16 w-16 place-items-center rounded-2xl bg-brand-50 text-brand-600">
              {hasFilters ? <Search size={28} /> : <HistoryIcon size={28} />}
            </span>
            <h2 className="mt-4 font-display text-lg font-bold text-slate-900">
              {hasFilters ? "No conversions match these filters" : "No conversions yet"}
            </h2>
            <p className="mt-1.5 max-w-sm text-sm leading-6 text-slate-600">
              {hasFilters
                ? "Try clearing your filters or searching for a different file name."
                : "Convert your first document and it will show up here with a download link for 24 hours."}
            </p>
            {hasFilters ? (
              <button type="button" onClick={clearFilters} className="btn-secondary mt-5">
                Clear filters
              </button>
            ) : (
              <Link to="/tools" className="btn-primary mt-5">
                Browse PDF tools <ArrowRight size={16} />
              </Link>
            )}
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[820px] text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <th className="px-6 py-3.5">File</th>
                    <th className="px-4 py-3.5">Tool</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Size</th>
                    <th className="px-4 py-3.5">Date</th>
                    <th className="px-6 py-3.5 text-right">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item) => {
                    const Icon = toolIcon(item.tool);
                    return (
                      <tr key={item.id} className="transition hover:bg-slate-50/60">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl ring-1 ring-inset", toolTileClass(item.tool), toolIconClass(item.tool))}>
                              <Icon size={19} />
                            </span>
                            <div className="min-w-0">
                              <p className="max-w-[240px] truncate text-sm font-semibold text-slate-900" title={item.output_filename || item.input_filename}>
                                {item.output_filename || item.input_filename}
                              </p>
                              <p className="mt-0.5 max-w-[240px] truncate text-xs text-slate-500" title={item.input_filename}>
                                from {item.input_filename}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 text-sm text-slate-700">{toolName(item.tool)}</td>
                        <td className="px-4 py-4">
                          <span className={cn("badge", statusTone(item.status))}>{statusLabel(item.status)}</span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-4 text-sm text-slate-600">
                          {formatBytes(item.input_size)}
                          {item.output_size > 0 && <span className="text-slate-400"> → {formatBytes(item.output_size)}</span>}
                        </td>
                        <td className="whitespace-nowrap px-4 py-4 text-sm text-slate-600">{formatDateTime(item.created_at)}</td>
                        <td className="px-6 py-4 text-right">
                          {item.can_download ? (
                            <button
                              type="button"
                              onClick={() => void handleDownload(item)}
                              disabled={downloadingId === item.job_id}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-50"
                            >
                              {downloadingId === item.job_id ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                              Download
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">{item.status === "failed" ? "No output" : "Expired"}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="divide-y divide-slate-100 md:hidden">
              {items.map((item) => {
                const Icon = toolIcon(item.tool);
                return (
                  <div key={item.id} className="p-4 sm:p-5">
                    <div className="flex items-start gap-3">
                      <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl ring-1 ring-inset", toolTileClass(item.tool), toolIconClass(item.tool))}>
                        <Icon size={19} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900">{item.output_filename || item.input_filename}</p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">from {item.input_filename}</p>
                      </div>
                      <span className={cn("badge shrink-0", statusTone(item.status))}>{statusLabel(item.status)}</span>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-500">
                      <span><span className="font-medium text-slate-700">Tool:</span> {toolName(item.tool)}</span>
                      <span><span className="font-medium text-slate-700">Date:</span> {formatDateTime(item.created_at)}</span>
                      <span>
                        <span className="font-medium text-slate-700">Size:</span> {formatBytes(item.input_size)}
                        {item.output_size > 0 ? ` → ${formatBytes(item.output_size)}` : ""}
                      </span>
                    </div>
                    <div className="mt-3">
                      {item.can_download ? (
                        <button
                          type="button"
                          onClick={() => void handleDownload(item)}
                          disabled={downloadingId === item.job_id}
                          className="btn-secondary w-full !py-2.5 text-xs"
                        >
                          {downloadingId === item.job_id ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                          Download result
                        </button>
                      ) : (
                        <p className="text-xs text-slate-400">{item.status === "failed" ? "No output file" : "Result expired or unavailable"}</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:px-6">
                <p className="text-xs text-slate-500">
                  Page <span className="font-semibold text-slate-700">{page + 1}</span> of{" "}
                  <span className="font-semibold text-slate-700">{totalPages}</span>
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPage((value) => Math.max(0, value - 1))}
                    disabled={page === 0 || loading}
                    className="btn-secondary !px-3.5 !py-2 text-xs"
                  >
                    <ChevronLeft size={15} /> Previous
                  </button>
                  <button
                    type="button"
                    onClick={() => setPage((value) => Math.min(totalPages - 1, value + 1))}
                    disabled={page >= totalPages - 1 || loading}
                    className="btn-secondary !px-3.5 !py-2 text-xs"
                  >
                    Next <ChevronRight size={15} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-xs text-slate-500">
        <Clock size={13} /> Converted files are automatically deleted after 24 hours. Download anything you want to keep.
      </p>
    </div>
  );
}
