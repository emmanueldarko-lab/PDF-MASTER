import { Link, Outlet } from "react-router-dom";
import { ArrowLeft, CheckCircle2, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { Logo } from "../components/Logo";

const HIGHLIGHTS = [
  { icon: Zap, title: "Fast, real processing", text: "Twelve production-grade PDF tools powered by PyMuPDF, Tesseract and pypdf." },
  { icon: ShieldCheck, title: "Private by design", text: "Files are processed securely and automatically removed after 24 hours." },
  { icon: Sparkles, title: "Free to get started", text: "25 conversions every month on the Free plan, with no watermarks." },
];

export function AuthLayout() {
  return (
    <div className="flex min-h-screen bg-white">
      <div className="relative hidden w-[46%] flex-col justify-between overflow-hidden bg-gradient-to-br from-brand-700 via-brand-800 to-slate-950 p-10 text-white lg:flex xl:p-14">
        <div className="pointer-events-none absolute inset-0 bg-dot-pattern opacity-20" />
        <div className="pointer-events-none absolute -right-28 top-24 h-80 w-80 rounded-full bg-brand-400/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-sky-400/20 blur-3xl" />

        <div className="relative">
          <Logo variant="light" />
        </div>

        <div className="relative max-w-md">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-brand-100 backdrop-blur">
            <Sparkles size={13} /> Document work, simplified
          </span>
          <h1 className="mt-5 font-display text-4xl font-bold leading-[1.15] tracking-tight xl:text-[2.75rem]">
            Everything you need to work with PDF documents.
          </h1>
          <p className="mt-4 text-base leading-7 text-brand-100/80">
            Join thousands of people who convert, compress, organize and secure their documents with PDF MASTER, a
            product of Emmanuel Darko Programs (Emmanet).
          </p>

          <div className="mt-10 space-y-5">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex gap-3.5">
                  <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/15 bg-white/10 text-brand-100">
                    <Icon size={18} />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">{item.title}</p>
                    <p className="mt-0.5 text-sm leading-6 text-brand-100/75">{item.text}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative flex items-center gap-2 text-xs text-brand-100/70">
          <CheckCircle2 size={14} className="text-emerald-300" />
          No credit card required · Cancel anytime
        </div>
      </div>

      <div className="flex w-full flex-col lg:w-[54%]">
        <div className="flex items-center justify-between p-5 sm:p-8">
          <div className="lg:hidden">
            <Logo />
          </div>
          <Link
            to="/"
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <ArrowLeft size={16} /> Back to home
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-5 pb-12 pt-2 sm:px-8">
          <div className="w-full max-w-md animate-fade-up">
            <Outlet />
          </div>
        </div>
        <div className="border-t border-slate-100 px-5 py-5 text-center text-xs text-slate-400 sm:px-8">
          Protected with industry-standard encryption. By continuing you agree to our{" "}
          <Link to="/terms" className="text-slate-600 underline underline-offset-2 hover:text-brand-600">Terms</Link> and{" "}
          <Link to="/privacy" className="text-slate-600 underline underline-offset-2 hover:text-brand-600">Privacy Policy</Link>.
        </div>
      </div>
    </div>
  );
}
