import { Link } from "react-router-dom";
import { ArrowLeft, Compass, FileText } from "lucide-react";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

export function NotFoundPage() {
  useDocumentTitle("Page not found");
  return (
    <section className="relative overflow-hidden bg-white">
      <div className="pointer-events-none absolute inset-0 bg-hero-glow" />
      <div className="container-page relative flex min-h-[70vh] flex-col items-center justify-center py-20 text-center">
        <p className="font-display text-[7rem] font-extrabold leading-none tracking-tight text-brand-100 sm:text-[10rem]">404</p>
        <span className="-mt-16 grid h-16 w-16 place-items-center rounded-2xl bg-white text-brand-600 shadow-card ring-1 ring-slate-200/70 sm:-mt-20">
          <Compass size={30} />
        </span>
        <h1 className="mt-6 font-display text-3xl font-bold tracking-tight text-slate-900">This page took a wrong turn</h1>
        <p className="mt-3 max-w-md text-base leading-7 text-slate-600">
          The page you&apos;re looking for doesn&apos;t exist or has moved. Try one of these instead.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link to="/" className="btn-primary">
            <ArrowLeft size={16} /> Back to home
          </Link>
          <Link to="/tools" className="btn-secondary">
            <FileText size={16} /> Browse all tools
          </Link>
        </div>
      </div>
    </section>
  );
}
