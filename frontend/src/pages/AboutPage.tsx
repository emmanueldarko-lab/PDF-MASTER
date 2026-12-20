import { Link } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  GraduationCap,
  MapPin,
  Sparkles,
  UserRound,
} from "lucide-react";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { COMPANY } from "../utils/company";

const FACTS = [
  { icon: Building2, label: "Company", value: COMPANY.name },
  { icon: Sparkles, label: "Short name", value: COMPANY.shortName },
  { icon: UserRound, label: "Founder & CEO", value: COMPANY.ceoName },
  { icon: MapPin, label: "Based in", value: COMPANY.location },
  { icon: GraduationCap, label: "Education", value: `${COMPANY.programme} · ${COMPANY.university}` },
];

export function AboutPage() {
  useDocumentTitle("About Emmanet");

  return (
    <>
      <section className="relative overflow-hidden border-b border-slate-200/70 bg-white">
        <div className="pointer-events-none absolute inset-0 bg-hero-glow" />
        <div className="container-page relative py-12 sm:py-16">
          <span className="eyebrow">
            <Building2 size={13} /> About Emmanet
          </span>
          <h1 className="mt-4 font-display text-4xl font-extrabold tracking-tight text-slate-900">
            {COMPANY.name}
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-slate-600">
            {COMPANY.shortName} is the company behind {COMPANY.product} — twelve professional PDF tools built and
            run by {COMPANY.ceoName} in {COMPANY.location}.
          </p>
        </div>
      </section>

      <section className="bg-white py-12 sm:py-16">
        <div className="container-page grid items-start gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
          <div className="relative mx-auto w-full max-w-sm overflow-hidden rounded-[2rem] border border-slate-200 bg-white p-8 text-center shadow-xl shadow-slate-900/5">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-br from-brand-600 to-indigo-700" />
            <div className="relative mx-auto mt-8 grid h-24 w-24 place-items-center rounded-full border-4 border-white bg-gradient-to-br from-brand-500 to-brand-700 font-display text-3xl font-extrabold text-white shadow-lg">
              {COMPANY.ceoInitials}
            </div>
            <h2 className="mt-5 font-display text-xl font-bold text-slate-900">{COMPANY.ceoName}</h2>
            <p className="mt-1 text-sm font-semibold text-brand-700">
              {COMPANY.ceoRole}, {COMPANY.name} ({COMPANY.shortName})
            </p>
            <p className="mt-4 text-sm leading-6 text-slate-600">
              Final-year Information Technology student at {COMPANY.university}, {COMPANY.location}.
            </p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-medium text-slate-600">
              <MapPin size={13} className="text-brand-600" /> {COMPANY.location}
            </div>
          </div>

          <div>
            <span className="eyebrow">Meet the founder</span>
            <h2 className="section-title mt-4">A student-built platform with a simple goal</h2>
            <p className="mt-4 text-base leading-7 text-slate-600">
              {COMPANY.ceoBio} {COMPANY.shortName} exists to make everyday document work — converting, compressing,
              organizing and protecting PDFs — fast, private and affordable for everyone.
            </p>
            <p className="mt-4 text-base leading-7 text-slate-600">
              {COMPANY.product} is designed, built and maintained by {COMPANY.ceoName}. Every tool performs real
              server-side processing, files are removed automatically after 24 hours, and the core tools stay free
              to use.
            </p>

            <dl className="mt-8 grid gap-4 sm:grid-cols-2">
              {FACTS.map((fact) => {
                const Icon = fact.icon;
                return (
                  <div key={fact.label} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <Icon size={14} className="text-brand-600" /> {fact.label}
                    </dt>
                    <dd className="mt-2 text-sm font-semibold text-slate-900">{fact.value}</dd>
                  </div>
                );
              })}
            </dl>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/tools" className="btn-primary">
                Explore the tools <ArrowRight size={16} />
              </Link>
              <Link to="/pricing" className="btn-secondary">
                See pricing
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
