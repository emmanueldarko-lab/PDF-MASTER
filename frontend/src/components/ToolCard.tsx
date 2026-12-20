import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import type { ToolConfig } from "../utils/tools";
import { cn } from "../utils/format";

interface ToolCardProps {
  tool: ToolConfig;
  compact?: boolean;
  className?: string;
}

export function ToolCard({ tool, compact = false, className }: ToolCardProps) {
  const Icon = tool.icon;
  return (
    <Link
      to={`/tools/${tool.slug}`}
      className={cn("card-interactive group flex flex-col p-5", className)}
      aria-label={`Open ${tool.name}`}
    >
      <div className="flex items-start justify-between gap-3">
        <span className={cn("grid h-12 w-12 place-items-center rounded-xl ring-1 ring-inset", tool.tileClass, tool.iconClass)}>
          <Icon size={23} strokeWidth={2} />
        </span>
        <span className="grid h-8 w-8 place-items-center rounded-full text-slate-300 transition-all duration-200 group-hover:bg-brand-50 group-hover:text-brand-600">
          <ArrowRight size={17} className="transition-transform duration-200 group-hover:translate-x-0.5" />
        </span>
      </div>
      <h3 className="mt-4 font-display text-base font-bold text-slate-900 group-hover:text-brand-700">{tool.name}</h3>
      {!compact && <p className="mt-1.5 text-sm leading-6 text-slate-500">{tool.short}</p>}
      {compact && <p className="mt-1 text-xs leading-5 text-slate-500 line-clamp-1">{tool.short}</p>}
    </Link>
  );
}
