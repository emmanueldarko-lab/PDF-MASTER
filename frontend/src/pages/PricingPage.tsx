import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Check, HelpCircle, Loader2, Sparkles, X } from "lucide-react";
import { FaqAccordion, type FaqItem } from "../components/FaqAccordion";
import { useAuth } from "../hooks/useAuth";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { getErrorMessage } from "../services/api";
import { listPlans } from "../services/pdf";
import type { Plan } from "../types";
import { cn, formatPrice } from "../utils/format";

const FALLBACK_PLANS: Plan[] = [
  {
    id: 1,
    slug: "free",
    name: "Free",
    description: "Everything you need for occasional PDF work, at no cost.",
    price_cents: 0,
    currency: "USD",
    monthly_conversion_limit: 25,
    max_file_size_mb: 50,
    features: ["All 12 PDF tools", "Files up to 50 MB", "25 conversions per month", "Results kept for 24 hours", "No watermarks"],
    sort_order: 1,
  },
  {
    id: 2,
    slug: "pro",
    name: "Pro",
    description: "For professionals who handle larger documents every day.",
    price_cents: 1200,
    currency: "USD",
    monthly_conversion_limit: 1000,
    max_file_size_mb: 100,
    features: ["Everything in Free", "Files up to 100 MB", "1,000 conversions per month", "Priority processing", "Email support"],
    sort_order: 2,
  },
  {
    id: 3,
    slug: "business",
    name: "Business",
    description: "High-volume document processing for teams and organizations.",
    price_cents: 3900,
    currency: "USD",
    monthly_conversion_limit: 10000,
    max_file_size_mb: 100,
    features: ["Everything in Pro", "10,000 conversions per month", "Highest processing priority", "Centralized billing", "Priority support"],
    sort_order: 3,
  },
];

const PRICING_FAQS: FaqItem[] = [
  {
    q: "Can I use PDF MASTER without paying?",
    a: "Absolutely. The Free plan includes all 12 tools, files up to 50 MB and 25 conversions every month, with no watermarks. You can use most tools without an account at all.",
  },
  {
    q: "What counts as a conversion?",
    a: "Each file you process with a tool counts as one conversion on your account. Downloading a result again does not use another conversion.",
  },
  {
    q: "How do I upgrade to Pro or Business?",
    a: "Paid plans are activated by the site administrator in this deployment. Choose a plan below and we will explain how to request an upgrade. Billing is not charged automatically.",
  },
  {
    q: "What happens if I reach my monthly limit?",
    a: "You will see a clear message when your limit is reached. Your history and previous results stay available, and your limit resets at the start of each calendar month (UTC).",
  },
  {
    q: "Are my files kept longer on paid plans?",
    a: "No. Every plan automatically deletes uploaded files and results after 24 hours for your privacy. Paid plans add larger uploads, higher limits and priority processing.",
  },
];

export function PricingPage() {
  useDocumentTitle("Pricing");
  const navigate = useNavigate();
  const { user } = useAuth();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listPlans()
      .then((data) => {
        if (active) setPlans(data.length ? data : FALLBACK_PLANS);
      })
      .catch((error) => {
        if (!active) return;
        setPlans(FALLBACK_PLANS);
        setLoadError(getErrorMessage(error, "Live plan data could not be loaded; showing standard plans."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const currentSlug = user?.plan?.slug ?? null;

  const choosePlan = (plan: Plan) => {
    if (currentSlug === plan.slug) return;
    if (plan.price_cents === 0) {
      navigate(user ? "/dashboard" : "/register");
      return;
    }
    const billingUrl = import.meta.env.VITE_BILLING_URL;
    const salesEmail = import.meta.env.VITE_SALES_EMAIL;
    if (billingUrl) {
      window.location.href = `${billingUrl}${billingUrl.includes("?") ? "&" : "?"}plan=${encodeURIComponent(plan.slug)}`;
      return;
    }
    if (salesEmail) {
      const subject = encodeURIComponent(`PDF MASTER ${plan.name} plan upgrade`);
      const body = encodeURIComponent(
        `Hello,\n\nI would like to upgrade to the ${plan.name} plan (${formatPrice(plan.price_cents, plan.currency)}/month).\nAccount email: ${user?.email ?? "(not signed in)"}\n\nThank you.`,
      );
      window.location.href = `mailto:${salesEmail}?subject=${subject}&body=${body}`;
      return;
    }
    setNotice(
      `Online billing is not enabled in this deployment yet. To move to the ${plan.name} plan (${formatPrice(plan.price_cents, plan.currency)}/month), contact the site administrator${user ? ` and reference your account email, ${user.email}` : ""}. You will not be charged automatically.`,
    );
  };

  return (
    <>
      <section className="relative overflow-hidden border-b border-slate-200/70 bg-white">
        <div className="pointer-events-none absolute inset-0 bg-hero-glow" />
        <div className="container-page relative py-14 text-center sm:py-20">
          <span className="eyebrow">
            <Sparkles size={13} /> Simple, transparent pricing
          </span>
          <h1 className="mx-auto mt-5 max-w-3xl text-balance font-display text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
            Start free. Upgrade when you need more.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
            Every plan includes all 12 PDF tools, no watermarks and automatic 24-hour file cleanup. No hidden fees, no
            long-term contracts.
          </p>
        </div>
      </section>

      <section className="bg-slate-50 py-14 sm:py-20">
        <div className="container-page">
          {loadError && (
            <div className="mx-auto mb-6 flex max-w-3xl items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              <HelpCircle size={17} className="mt-0.5 shrink-0" /> {loadError}
            </div>
          )}

          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 size={28} className="animate-spin text-brand-600" />
            </div>
          ) : (
            <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-3">
              {plans.map((plan) => {
                const isCurrent = currentSlug === plan.slug;
                const isPro = plan.slug === "pro";
                return (
                  <div
                    key={plan.id}
                    className={cn(
                      "relative flex flex-col rounded-3xl border bg-white p-7 shadow-card sm:p-8",
                      isPro ? "border-brand-300 shadow-glow lg:-mt-3 lg:mb-[-0.75rem]" : "border-slate-200",
                    )}
                  >
                    {isPro && (
                      <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-brand-600 to-indigo-600 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-white shadow-md">
                        Most popular
                      </span>
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-xl font-bold text-slate-900">{plan.name}</h2>
                      {isCurrent && <span className="badge bg-emerald-50 text-emerald-700">Current plan</span>}
                    </div>
                    <p className="mt-2 min-h-[3rem] text-sm leading-6 text-slate-600">{plan.description}</p>

                    <div className="mt-6 flex items-end gap-1.5">
                      <span className="font-display text-5xl font-extrabold tracking-tight text-slate-900">
                        {formatPrice(plan.price_cents, plan.currency)}
                      </span>
                      <span className="pb-1.5 text-sm font-medium text-slate-500">
                        {plan.price_cents === 0 ? "forever" : "/ month"}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-500">
                      {plan.monthly_conversion_limit === null
                        ? "Unlimited conversions"
                        : `${plan.monthly_conversion_limit.toLocaleString()} conversions per month`}{" "}
                      · files up to {plan.max_file_size_mb} MB
                    </p>

                    <button
                      type="button"
                      onClick={() => choosePlan(plan)}
                      disabled={isCurrent}
                      className={cn("mt-7 w-full", isPro ? "btn-primary" : "btn-secondary", "!py-3.5")}
                    >
                      {isCurrent ? (
                        "Your current plan"
                      ) : plan.price_cents === 0 ? (
                        user ? "Go to dashboard" : "Get started free"
                      ) : (
                        <>
                          Choose {plan.name} <ArrowRight size={16} />
                        </>
                      )}
                    </button>

                    <div className="mt-7 border-t border-slate-100 pt-6">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">What&apos;s included</p>
                      <ul className="mt-4 space-y-3">
                        {plan.features.map((feature) => (
                          <li key={feature} className="flex items-start gap-2.5 text-sm leading-6 text-slate-700">
                            <span className={cn("mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full", isPro ? "bg-brand-100 text-brand-700" : "bg-emerald-50 text-emerald-600")}>
                              <Check size={12} strokeWidth={3} />
                            </span>
                            {feature}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {notice && (
            <div className="mx-auto mt-8 flex max-w-3xl items-start gap-3 rounded-2xl border border-brand-200 bg-white p-5 shadow-card animate-fade-in" role="status">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                <HelpCircle size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-slate-900">Billing not enabled in this deployment</p>
                <p className="mt-1 text-sm leading-6 text-slate-600">{notice}</p>
              </div>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                aria-label="Dismiss notice"
              >
                <X size={16} />
              </button>
            </div>
          )}

          <p className="mx-auto mt-8 max-w-3xl text-center text-xs leading-6 text-slate-500">
            Prices are shown in USD. Paid plans are activated by the site administrator; this deployment does not
            process card payments automatically. Need a custom volume plan?{" "}
            <Link to="/tools" className="link">Explore the tools first</Link> — no account required.
          </p>
        </div>
      </section>

      <section className="border-t border-slate-200/70 bg-white py-16 sm:py-20">
        <div className="container-page grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <span className="eyebrow">Pricing questions</span>
            <h2 className="section-title mt-4">Everything you need to know</h2>
            <p className="section-subtitle">
              Still deciding? Start with the Free plan — you can upgrade at any time as your document workload grows.
            </p>
            <Link to="/register" className="btn-primary mt-7">
              Create your free account <ArrowRight size={16} />
            </Link>
          </div>
          <FaqAccordion items={PRICING_FAQS} />
        </div>
      </section>
    </>
  );
}
