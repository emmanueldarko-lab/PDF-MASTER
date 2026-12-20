import { Link, NavLink, Outlet } from "react-router-dom";
import { History, LayoutDashboard, Settings, Sparkles } from "lucide-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { useAuth } from "../hooks/useAuth";
import { cn } from "../utils/format";

const LINKS = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/history", label: "Conversion history", icon: History, end: false },
  { to: "/settings", label: "Account settings", icon: Settings, end: false },
];

export function DashboardLayout() {
  const { user } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Navbar />
      <div className="container-page flex-1 py-8 lg:py-10">
        <div className="flex flex-col gap-8 lg:flex-row">
          <aside className="hidden w-64 shrink-0 lg:block">
            <div className="sticky top-24 space-y-4">
              <div className="card p-4">
                <div className="flex items-center gap-3 px-1 py-1">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-sm font-bold text-white">
                    {(user?.full_name || user?.email || "U")
                      .split(/\s+/)
                      .map((part) => part[0])
                      .filter(Boolean)
                      .slice(0, 2)
                      .join("")
                      .toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{user?.full_name || "Your account"}</p>
                    <p className="truncate text-xs text-slate-500">{user?.email}</p>
                  </div>
                </div>
                <nav className="mt-3 space-y-1 border-t border-slate-100 pt-3" aria-label="Dashboard navigation">
                  {LINKS.map((link) => {
                    const Icon = link.icon;
                    return (
                      <NavLink
                        key={link.to}
                        to={link.to}
                        end={link.end}
                        className={({ isActive }) =>
                          cn(
                            "flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition",
                            isActive
                              ? "bg-brand-50 text-brand-700"
                              : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                          )
                        }
                      >
                        <Icon size={17} /> {link.label}
                      </NavLink>
                    );
                  })}
                </nav>
              </div>

              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-600 to-brand-800 p-5 text-white shadow-glow">
                <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/10" />
                <div className="relative">
                  <span className="badge bg-white/15 text-brand-50">
                    <Sparkles size={13} /> {user?.plan?.name ?? "Free"} plan
                  </span>
                  <p className="mt-3 text-sm font-semibold">Need more conversions?</p>
                  <p className="mt-1 text-xs leading-5 text-brand-100/80">
                    Upgrade for larger files, higher monthly limits and priority processing.
                  </p>
                  <Link
                    to="/pricing"
                    className="mt-4 inline-flex items-center rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-brand-700 transition hover:bg-brand-50"
                  >
                    View plans
                  </Link>
                </div>
              </div>
            </div>
          </aside>

          <div className="min-w-0 flex-1">
            <div className="mb-5 flex gap-2 overflow-x-auto pb-1 lg:hidden no-scrollbar">
              {LINKS.map((link) => {
                const Icon = link.icon;
                return (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    end={link.end}
                    className={({ isActive }) =>
                      cn(
                        "inline-flex shrink-0 items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition",
                        isActive
                          ? "border-brand-200 bg-brand-50 text-brand-700"
                          : "border-slate-200 bg-white text-slate-600",
                      )
                    }
                  >
                    <Icon size={16} /> {link.label}
                  </NavLink>
                );
              })}
            </div>
            <div className="animate-fade-in">
              <Outlet />
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
}
