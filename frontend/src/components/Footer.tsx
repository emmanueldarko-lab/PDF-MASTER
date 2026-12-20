import { FileText, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { TOOL_CONFIGS } from "../utils/tools";
import { COMPANY } from "../utils/company";

export function Footer() {
  const year = new Date().getFullYear();
  const popular = TOOL_CONFIGS.filter((tool) => tool.popular).slice(0, 6);

  return (
    <footer className="relative overflow-hidden bg-slate-950 text-slate-400">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_60%_at_80%_0%,rgba(37,99,235,0.18),transparent_70%)]" />
      <div className="container-page relative py-14">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="max-w-sm">
            <Link to="/" className="inline-flex items-center gap-2.5" aria-label="PDF MASTER by Emmanet home">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-lg shadow-brand-900/40">
                <FileText size={21} strokeWidth={2.4} />
              </span>
              <span className="font-display text-[1.15rem] font-extrabold tracking-tight text-white">
                PDF<span className="text-brand-300">MASTER</span>
              </span>
            </Link>
            <p className="mt-4 text-sm leading-6 text-slate-400">
              Professional PDF tools that just work. Convert, organize, compress and secure your documents in a
              few clicks — no installation required.
            </p>
            <p className="mt-3 text-sm leading-6 text-slate-400">
              {COMPANY.product} is a product of{" "}
              <span className="font-semibold text-slate-200">{COMPANY.name}</span> (
              {COMPANY.shortName}), founded and led by {COMPANY.ceoName} in {COMPANY.location}.{" "}
              <Link to="/about" className="font-semibold text-brand-300 transition hover:text-brand-200">
                About {COMPANY.shortName}
              </Link>
            </p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900/70 px-3.5 py-1.5 text-xs font-medium text-slate-300">
              <ShieldCheck size={14} className="text-emerald-400" />
              Files automatically deleted after 24 hours
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">Product</h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link to="/tools" className="transition hover:text-white">All tools</Link></li>
              <li><Link to="/pricing" className="transition hover:text-white">Pricing</Link></li>
              <li><Link to="/register" className="transition hover:text-white">Create free account</Link></li>
              <li><Link to="/login" className="transition hover:text-white">Log in</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">Popular tools</h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              {popular.map((tool) => (
                <li key={tool.slug}>
                  <Link to={`/tools/${tool.slug}`} className="transition hover:text-white">
                    {tool.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">Company</h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link to="/about" className="transition hover:text-white">About {COMPANY.shortName}</Link></li>
              <li><Link to="/privacy" className="transition hover:text-white">Privacy Policy</Link></li>
              <li><Link to="/terms" className="transition hover:text-white">Terms &amp; Conditions</Link></li>
              <li><Link to="/privacy" className="transition hover:text-white">Security &amp; privacy</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-slate-800/80 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} {COMPANY.name} ({COMPANY.shortName}). All rights reserved.</p>
          <p>PDF MASTER — built by {COMPANY.ceoName} in {COMPANY.location}.</p>
        </div>
      </div>
    </footer>
  );
}
