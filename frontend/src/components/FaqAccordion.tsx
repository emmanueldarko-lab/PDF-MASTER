import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "../utils/format";

export interface FaqItem {
  q: string;
  a: string;
}

export function FaqAccordion({ items }: { items: FaqItem[] }) {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
      {items.map((item, index) => {
        const isOpen = open === index;
        return (
          <div key={item.q}>
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : index)}
              className="flex w-full items-center justify-between gap-4 px-5 py-5 text-left transition hover:bg-slate-50/70 sm:px-6"
              aria-expanded={isOpen}
            >
              <span className="text-[15px] font-semibold text-slate-900">{item.q}</span>
              <span
                className={cn(
                  "grid h-8 w-8 shrink-0 place-items-center rounded-full border border-slate-200 bg-white text-slate-500 transition-transform duration-200",
                  isOpen && "rotate-180 border-brand-200 bg-brand-50 text-brand-600",
                )}
              >
                <ChevronDown size={16} />
              </span>
            </button>
            {isOpen && (
              <div className="px-5 pb-5 text-[15px] leading-7 text-slate-600 sm:px-6 animate-fade-in">{item.a}</div>
            )}
          </div>
        );
      })}
    </div>
  );
}
