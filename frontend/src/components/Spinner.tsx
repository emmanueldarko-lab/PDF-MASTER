import { Loader2 } from "lucide-react";
import { cn } from "../utils/format";

export function Spinner({ className, label }: { className?: string; label?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-sm text-slate-500", className)} role="status">
      <Loader2 size={18} className="animate-spin text-brand-600" />
      {label && <span>{label}</span>}
    </span>
  );
}

export function FullPageLoader({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white shadow-card">
        <Loader2 size={26} className="animate-spin text-brand-600" />
      </span>
      <p className="text-sm font-medium text-slate-500">{label}</p>
    </div>
  );
}
