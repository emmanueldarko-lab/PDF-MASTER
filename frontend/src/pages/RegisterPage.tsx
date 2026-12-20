import { useMemo, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Check, Eye, EyeOff, Loader2, Lock, Mail, User as UserIcon } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { cn } from "../utils/format";

function strengthOf(password: string): { score: number; label: string; color: string } {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  if (!password) return { score: 0, label: "Enter a password", color: "bg-slate-200" };
  if (score <= 2) return { score: 1, label: "Weak password", color: "bg-rose-500" };
  if (score === 3) return { score: 2, label: "Fair password", color: "bg-amber-500" };
  if (score === 4) return { score: 3, label: "Good password", color: "bg-brand-500" };
  return { score: 4, label: "Strong password", color: "bg-emerald-500" };
}

export function RegisterPage() {
  useDocumentTitle("Create your free account");
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromState = (location.state as { from?: string } | null)?.from;
  const from = fromState && fromState.startsWith("/") && !fromState.startsWith("//") ? fromState : "/dashboard";

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [agree, setAgree] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const strength = useMemo(() => strengthOf(password), [password]);

  if (user) return <Navigate to={from} replace />;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!email.trim()) return setError("Enter your email address.");
    if (password.length < 8) return setError("Your password must be at least 8 characters long.");
    if (new TextEncoder().encode(password).length > 72) return setError("Your password is too long. Use 72 characters or fewer.");
    if (password !== confirm) return setError("The passwords you entered do not match.");
    if (!agree) return setError("Please agree to the Terms & Conditions and Privacy Policy to continue.");
    setSubmitting(true);
    try {
      await register({ full_name: fullName.trim(), email: email.trim(), password });
      navigate(from, { replace: true });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to create your account. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900">Create your free account</h1>
      <p className="mt-2.5 text-sm leading-6 text-slate-600">
        Start with 25 free conversions every month. No credit card required.
      </p>

      {error && (
        <div className="mt-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">
          {error}
        </div>
      )}

      <form onSubmit={onSubmit} className="mt-7 space-y-4" noValidate>
        <div>
          <label htmlFor="register-name" className="label">Full name <span className="font-normal text-slate-400">(optional)</span></label>
          <div className="relative">
            <UserIcon size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              id="register-name"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              placeholder="Alex Morgan"
              maxLength={120}
              className="input !pl-11"
            />
          </div>
        </div>

        <div>
          <label htmlFor="register-email" className="label">Email address</label>
          <div className="relative">
            <Mail size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              id="register-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              className="input !pl-11"
            />
          </div>
        </div>

        <div>
          <label htmlFor="register-password" className="label">Password</label>
          <div className="relative">
            <Lock size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              id="register-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 8 characters"
              className="input !pl-11 !pr-12"
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {password && (
            <div className="mt-2">
              <div className="flex gap-1.5">
                {[0, 1, 2, 3].map((index) => (
                  <span
                    key={index}
                    className={cn("h-1.5 flex-1 rounded-full transition-colors", index < strength.score ? strength.color : "bg-slate-200")}
                  />
                ))}
              </div>
              <p className="mt-1.5 text-xs text-slate-500">{strength.label} · use 8+ characters with a mix of letters, numbers and symbols.</p>
            </div>
          )}
        </div>

        <div>
          <label htmlFor="register-confirm" className="label">Confirm password</label>
          <div className="relative">
            <Lock size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              id="register-confirm"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              placeholder="Re-enter your password"
              className={cn("input !pl-11", confirm && (password === confirm ? "!border-emerald-400" : "!border-rose-300"))}
            />
            {confirm && password === confirm && (
              <Check size={18} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-emerald-500" />
            )}
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 pt-1 text-sm leading-6 text-slate-600">
          <input
            type="checkbox"
            checked={agree}
            onChange={(event) => setAgree(event.target.checked)}
            className="mt-1 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          />
          <span>
            I agree to the{" "}
            <Link to="/terms" target="_blank" rel="noreferrer" className="link">Terms &amp; Conditions</Link> and{" "}
            <Link to="/privacy" target="_blank" rel="noreferrer" className="link">Privacy Policy</Link>.
          </span>
        </label>

        <button type="submit" disabled={submitting} className="btn-primary w-full !py-3.5 text-base">
          {submitting ? <Loader2 size={19} className="animate-spin" /> : null}
          {submitting ? "Creating your account…" : "Create free account"}
          {!submitting && <ArrowRight size={18} />}
        </button>
      </form>

      <p className="mt-7 text-center text-sm text-slate-600">
        Already have an account?{" "}
        <Link to="/login" state={location.state} className="link">
          Sign in
        </Link>
      </p>
    </div>
  );
}
