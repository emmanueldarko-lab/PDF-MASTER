import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  HardDrive,
  Layers,
  Loader2,
  RefreshCw,
  Sparkles,
  XCircle,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { getErrorMessage } from "../services/api";
import { downloadJob, getDashboard } from "../services/pdf";
import type { Dashboard, HistoryItem } from "../types";
import {
  cn,
  formatBytes,
  formatNumber,
  formatPrice,
  formatRelative,
  percent,
  statusLabel,
  statusTone,
} from "../utils/format";
import { TOOL_CONFIGS, toolIcon, toolTileClass, toolIconClass, toolName } from "../utils/tools";

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  hint: string;
  icon: typeof Layers;
  tone: string;
}) {
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</p>
          <p className="mt-2 font-display text-3xl font-extrabold tracking-tight text-slate-900">{value}</p>
        </div>
        <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-xl ring-1 ring-inset", tone)}>
          <Icon size={21} />
        </span>
      </div>
      <p className="mt-2 text-xs text-slate-500">{hint}</p>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-9 w-64 rounded-lg bg-slate-200" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="h-36 rounded-2xl bg-white shadow-card" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
        <div className="h-96 rounded-2xl bg-white shadow-card" />
        <div className="h-96 rounded-2xl bg-white shadow-card" />
      </div>
    </div>
  );
}

export function DashboardPage() {
  useDocumentTitle("Dashboard");
  const { user } = useAuth();
  const [data, setData] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const result = await getDashboard();
      setData(result);
    } catch (caught) {
      setError(getErrorMessage(caught, "We couldn't load your dashboard. Please try again."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDownload = async (item: HistoryItem) => {
    setDownloadingId(item.job_id);
    setDownloadError(null);
    try {
      await downloadJob(item.job_id, item.output_filename);
      void load(true);
    } catch (caught) {
      setDownloadError(getErrorMessage(caught, "The download could not be started. The result may have expired."));
    } finally {
      setDownloadingId(null);
    }
  };

  const firstName = (user?.full_name || "").trim().split(/\s+/)[0];
  const popular = TOOL_CONFIGS.filter((tool) => tool.popular).slice(0, 6);

  return (
    <div>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-brand-600">Dashboard</p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-slate-900">
            {firstName ? `Welcome back, ${firstName}` : "Welcome back"}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">Here&apos;s what&apos;s happening with your documents.</p>
        </div>
        <Link to="/tools" className="btn-primary shrink-0 self-start sm:self-auto">
          <Sparkles size={16} /> New conversion
        </Link>
      </div>

      {loading ? (
        <div className="mt-7">
          <Skeleton />
        </div>
      ) : error && !data ? (
        <div className="card mt-7 flex flex-col items-center p-10 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-rose-50 text-rose-600">
            <AlertCircle size={26} />
          </span>
          <h2 className="mt-5 font-display text-xl font-bold text-slate-900">Unable to load your dashboard</h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-slate-600">{error}</p>
          <button type="button" onClick={() => void load()} className="btn-primary mt-6">
            <RefreshCw size={16} /> Try again
          </button>
        </div>
      ) : data ? (
        <div className="mt-7 space-y-6">
          {error && (
            <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              <AlertCircle size={17} /> {error}
            </div>
          )}

          {/* Stats */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total conversions"
              value={formatNumber(data.total_conversions)}
              hint={`${formatNumber(data.total_downloads)} download${data.total_downloads === 1 ? "" : "s"} so far`}
              icon={Layers}
              tone="bg-brand-50 text-brand-600 ring-brand-100"
            />
            <StatCard
              label="Successful"
              value={formatNumber(data.successful_conversions)}
              hint={
                data.total_conversions
                  ? `${percent(data.successful_conversions, data.total_conversions)}% success rate`
                  : "Your first conversion is waiting"
              }
              icon={CheckCircle2}
              tone="bg-emerald-50 text-emerald-600 ring-emerald-100"
            />
            <StatCard
              label="Failed"
              value={formatNumber(data.failed_conversions)}
              hint={
                data.processing_conversions > 0
                  ? `${data.processing_conversions} still processing`
                  : "Nothing stuck in the queue"
              }
              icon={XCircle}
              tone="bg-rose-50 text-rose-600 ring-rose-100"
            />
            <StatCard
              label="Temporary storage"
              value={formatBytes(data.storage_used_bytes)}
              hint={`${formatBytes(data.total_input_bytes)} processed in total`}
              icon={HardDrive}
              tone="bg-violet-50 text-violet-600 ring-violet-100"
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)]">
            {/* Recent conversions */}
            <div className="card overflow-hidden">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900">Recent conversions</h2>
                  <p className="mt-0.5 text-xs text-slate-500">Your latest files across all tools.</p>
                </div>
                <Link to="/history" className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-brand-600 transition hover:text-brand-700">
                  View all <ArrowRight size={15} />
                </Link>
              </div>

              {downloadError && (
                <div className="mx-5 mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 sm:mx-6" role="alert">
                  <AlertCircle size={17} className="mt-0.5 shrink-0" /> {downloadError}
                </div>
              )}

              {data.recent.length === 0 ? (
                <div className="flex flex-col items-center px-6 py-14 text-center">
                  <span className="grid h-16 w-16 place-items-center rounded-2xl bg-brand-50 text-brand-600">
                    <FileText size={28} />
                  </span>
                  <h3 className="mt-4 font-display text-lg font-bold text-slate-900">No conversions yet</h3>
                  <p className="mt-1.5 max-w-sm text-sm leading-6 text-slate-600">
                    Upload a PDF or an image to any of our 12 tools and your results will appear here.
                  </p>
                  <Link to="/tools" className="btn-primary mt-5">
                    Start your first conversion <ArrowRight size={16} />
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.recent.map((item) => {
                    const Icon = toolIcon(item.tool);
                    return (
                      <div key={item.id} className="flex flex-wrap items-center gap-3 px-5 py-4 transition hover:bg-slate-50/70 sm:flex-nowrap sm:px-6">
                        <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl ring-1 ring-inset", toolTileClass(item.tool), toolIconClass(item.tool))}>
                          <Icon size={19} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-900" title={item.output_filename || item.input_filename}>
                            {item.output_filename || item.input_filename}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            {toolName(item.tool)} · {formatBytes(item.input_size)} → {item.output_size ? formatBytes(item.output_size) : "—"} · {formatRelative(item.created_at)}
                          </p>
                        </div>
                        <span className={cn("badge shrink-0", statusTone(item.status))}>{statusLabel(item.status)}</span>
                        {item.can_download ? (
                          <button
                            type="button"
                            onClick={() => void handleDownload(item)}
                            disabled={downloadingId === item.job_id}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-50"
                          >
                            {downloadingId === item.job_id ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                            Download
                          </button>
                        ) : (
                          <span className="shrink-0 rounded-lg px-3 py-2 text-xs text-slate-400">Unavailable</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Plan and usage */}
            <div className="space-y-6">
              <div className="card p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold text-slate-900">Plan &amp; usage</h2>
                  <span className="badge bg-brand-50 text-brand-700">{data.plan?.name ?? "Free"}</span>
                </div>

                <div className="mt-5">
                  <div className="flex items-end justify-between">
                    <div>
                      <p className="text-xs font-medium text-slate-500">Conversions this month</p>
                      <p className="mt-1 font-display text-2xl font-extrabold text-slate-900">
                        {formatNumber(data.monthly_used)}
                        <span className="text-base font-semibold text-slate-400">
                          {" "}/ {data.monthly_limit === null ? "Unlimited" : formatNumber(data.monthly_limit)}
                        </span>
                      </p>
                    </div>
                    {data.monthly_limit !== null && (
                      <span className="text-sm font-bold text-brand-600">{percent(data.monthly_used, data.monthly_limit)}%</span>
                    )}
                  </div>
                  <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-500",
                        data.monthly_limit !== null && percent(data.monthly_used, data.monthly_limit) >= 90
                          ? "bg-gradient-to-r from-amber-400 to-rose-500"
                          : "bg-gradient-to-r from-brand-500 to-brand-600",
                      )}
                      style={{ width: `${data.monthly_limit === null ? 8 : Math.max(2, percent(data.monthly_used, data.monthly_limit))}%` }}
                    />
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    {data.monthly_limit === null
                      ? "Your plan includes unlimited monthly conversions."
                      : data.monthly_used >= data.monthly_limit
                        ? "You've reached this month's limit. Upgrade to keep converting."
                        : `${formatNumber(Math.max(0, data.monthly_limit - data.monthly_used))} conversions remaining · resets on the 1st (UTC).`}
                  </p>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-slate-50 px-3.5 py-3 ring-1 ring-slate-200/70">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Plan price</p>
                    <p className="mt-0.5 text-sm font-bold text-slate-900">
                      {data.plan ? (data.plan.price_cents === 0 ? "Free" : `${formatPrice(data.plan.price_cents, data.plan.currency)}/mo`) : "Free"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 px-3.5 py-3 ring-1 ring-slate-200/70">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Max file size</p>
                    <p className="mt-0.5 text-sm font-bold text-slate-900">{data.plan?.max_file_size_mb ?? 50} MB</p>
                  </div>
                </div>

                <div className="mt-5 flex gap-2.5">
                  <Link to="/pricing" className="btn-primary flex-1 !px-3 !py-2.5 text-xs">
                    View plans
                  </Link>
                  <Link to="/settings" className="btn-secondary flex-1 !px-3 !py-2.5 text-xs">
                    Account settings
                  </Link>
                </div>
              </div>

              <div className="card p-5 sm:p-6">
                <h2 className="font-display text-lg font-bold text-slate-900">Most used tools</h2>
                {data.tool_usage.length === 0 ? (
                  <p className="mt-3 text-sm leading-6 text-slate-500">No tool usage yet. Your favourites will show up here.</p>
                ) : (
                  <div className="mt-4 space-y-3.5">
                    {data.tool_usage.slice(0, 5).map((entry) => {
                      const max = Math.max(...data.tool_usage.map((item) => item.count), 1);
                      const Icon = toolIcon(entry.tool);
                      return (
                        <div key={entry.tool}>
                          <div className="flex items-center justify-between text-xs">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                              <Icon size={14} className="text-slate-400" /> {toolName(entry.tool)}
                            </span>
                            <span className="font-bold text-slate-500">{entry.count}</span>
                          </div>
                          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                            <div className="h-full rounded-full bg-brand-500" style={{ width: `${Math.max(6, (entry.count / max) * 100)}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Quick tools */}
          <div className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">Start a new conversion</h2>
                <p className="mt-0.5 text-xs text-slate-500">Jump straight into a popular tool.</p>
              </div>
              <Link to="/tools" className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-brand-600 transition hover:text-brand-700">
                All tools <ArrowRight size={15} />
              </Link>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {popular.map((tool) => {
                const Icon = tool.icon;
                return (
                  <Link
                    key={tool.slug}
                    to={`/tools/${tool.slug}`}
                    className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-card"
                  >
                    <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl ring-1 ring-inset", tool.tileClass, tool.iconClass)}>
                      <Icon size={19} />
                    </span>
                    <span className="min-w-0 flex-1 text-sm font-semibold text-slate-800 group-hover:text-brand-700">{tool.name}</span>
                    <ArrowRight size={15} className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-600" />
                  </Link>
                );
              })}
            </div>
          </div>

          <p className="flex items-center justify-center gap-1.5 text-center text-xs text-slate-500">
            <Clock size={13} /> Results are kept for 24 hours. Download anything you want to keep.
          </p>
        </div>
      ) : null}
    </div>
  );
}
