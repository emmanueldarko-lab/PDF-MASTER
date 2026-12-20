import { FileText } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "../utils/format";

interface LogoProps {
  variant?: "dark" | "light";
  className?: string;
  showText?: boolean;
}

export function Logo({ variant = "dark", className, showText = true }: LogoProps) {
  return (
    <Link to="/" className={cn("group inline-flex items-center gap-2.5", className)} aria-label="PDF MASTER by Emmanet home">
      <span className="relative grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-md shadow-brand-600/25 transition-transform duration-200 group-hover:scale-105">
        <span className="absolute -right-3 -top-3 h-7 w-7 rounded-full bg-white/15" />
        <FileText size={21} strokeWidth={2.4} className="relative" />
      </span>
      {showText && (
        <span
          className={cn(
            "font-display text-[1.15rem] font-extrabold leading-none tracking-tight",
            variant === "light" ? "text-white" : "text-slate-900",
          )}
        >
          PDF<span className={variant === "light" ? "text-brand-300" : "text-brand-600"}>MASTER</span>
        </span>
      )}
    </Link>
  );
}
