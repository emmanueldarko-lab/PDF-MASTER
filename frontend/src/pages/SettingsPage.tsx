import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogOut,
  Mail,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { formatDate, formatDateTime, formatPrice } from "../utils/format";

export function SettingsPage() {
  useDocumentTitle("Account Settings");
  const { user, updateProfile, changePassword, logout } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(user?.full_name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    setFullName(user?.full_name ?? "");
    setEmail(user?.email ?? "");
  }, [user?.full_name, user?.email]);

  const saveProfile = async (event: FormEvent) => {
    event.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);
    if (!email.trim()) return setProfileError("Your email address cannot be empty.");
    if (fullName.trim().length > 120) return setProfileError("Your name must be 120 characters or fewer.");
    setProfileSaving(true);
    try {
      await updateProfile({ full_name: fullName.trim(), email: email.trim() });
      setProfileSuccess("Your profile has been updated.");
    } catch (caught) {
      setProfileError(caught instanceof Error ? caught.message : "Unable to update your profile.");
    } finally {
      setProfileSaving(false);
    }
  };

  const savePassword = async (event: FormEvent) => {
    event.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);
    if (!currentPassword) return setPasswordError("Enter your current password.");
    if (newPassword.length < 8) return setPasswordError("Your new password must be at least 8 characters long.");
    if (new TextEncoder().encode(newPassword).length > 72) return setPasswordError("Your new password is too long. Use 72 characters or fewer.");
    if (newPassword !== confirmPassword) return setPasswordError("The new passwords you entered do not match.");
    if (newPassword === currentPassword) return setPasswordError("Choose a new password that is different from your current one.");
    setPasswordSaving(true);
    try {
      await changePassword({ current_password: currentPassword, new_password: newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordSuccess("Password updated. All other sessions have been signed out.");
    } catch (caught) {
      setPasswordError(caught instanceof Error ? caught.message : "Unable to change your password.");
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
      navigate("/");
    } finally {
      setSigningOut(false);
    }
  };

  const plan = user?.plan;

  return (
    <div>
      <div>
        <p className="text-sm font-medium text-brand-600">Settings</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-slate-900">Account settings</h1>
        <p className="mt-1.5 text-sm text-slate-600">Manage your profile, password and subscription plan.</p>
      </div>

      <div className="mt-7 grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <div className="space-y-6">
          {/* Profile */}
          <form onSubmit={saveProfile} className="card p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                <UserIcon size={21} />
              </span>
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">Profile information</h2>
                <p className="mt-0.5 text-sm text-slate-500">Your name and the email address used to sign in.</p>
              </div>
            </div>

            {profileError && (
              <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">
                <AlertCircle size={17} className="mt-0.5 shrink-0" /> {profileError}
              </div>
            )}
            {profileSuccess && (
              <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700" role="status">
                <CheckCircle2 size={17} className="mt-0.5 shrink-0" /> {profileSuccess}
              </div>
            )}

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="settings-name" className="label">Full name</label>
                <div className="relative">
                  <UserIcon size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="settings-name"
                    type="text"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    placeholder="Your name"
                    maxLength={120}
                    autoComplete="name"
                    className="input !pl-10"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="settings-email" className="label">Email address</label>
                <div className="relative">
                  <Mail size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="settings-email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                    className="input !pl-10"
                  />
                </div>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between gap-4">
              <p className="text-xs text-slate-500">
                Member since {formatDate(user?.created_at)}
                {user?.last_login_at ? ` · Last sign-in ${formatDateTime(user.last_login_at)}` : ""}
              </p>
              <button type="submit" disabled={profileSaving} className="btn-primary shrink-0 !px-5 !py-2.5 text-sm">
                {profileSaving && <Loader2 size={16} className="animate-spin" />}
                {profileSaving ? "Saving…" : "Save changes"}
              </button>
            </div>
          </form>

          {/* Password */}
          <form onSubmit={savePassword} className="card p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-700">
                <Lock size={21} />
              </span>
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">Change password</h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  Use at least 8 characters. Changing your password signs out other devices.
                </p>
              </div>
            </div>

            {passwordError && (
              <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">
                <AlertCircle size={17} className="mt-0.5 shrink-0" /> {passwordError}
              </div>
            )}
            {passwordSuccess && (
              <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700" role="status">
                <CheckCircle2 size={17} className="mt-0.5 shrink-0" /> {passwordSuccess}
              </div>
            )}

            <div className="mt-6 space-y-4">
              <div>
                <label htmlFor="settings-current" className="label">Current password</label>
                <input
                  id="settings-current"
                  type={showPasswords ? "text" : "password"}
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  autoComplete="current-password"
                  placeholder="Enter your current password"
                  className="input"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="settings-new" className="label">New password</label>
                  <input
                    id="settings-new"
                    type={showPasswords ? "text" : "password"}
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    className="input"
                  />
                </div>
                <div>
                  <label htmlFor="settings-confirm" className="label">Confirm new password</label>
                  <input
                    id="settings-confirm"
                    type={showPasswords ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    autoComplete="new-password"
                    placeholder="Re-enter new password"
                    className="input"
                  />
                </div>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-600">
                <input
                  type="checkbox"
                  checked={showPasswords}
                  onChange={(event) => setShowPasswords(event.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
                {showPasswords ? <EyeOff size={15} /> : <Eye size={15} />} Show passwords
              </label>
            </div>

            <div className="mt-6 flex justify-end">
              <button type="submit" disabled={passwordSaving} className="btn-primary !px-5 !py-2.5 text-sm">
                {passwordSaving && <Loader2 size={16} className="animate-spin" />}
                {passwordSaving ? "Updating…" : "Update password"}
              </button>
            </div>
          </form>
        </div>

        {/* Side column */}
        <div className="space-y-6">
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-700 via-brand-800 to-slate-950 p-6 text-white shadow-glow">
            <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/10" />
            <div className="relative flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-100">
                <CreditCard size={15} /> Your plan
              </span>
              <span className="badge bg-white/15 text-white">{plan?.name ?? "Free"}</span>
            </div>
            <p className="relative mt-4 font-display text-3xl font-extrabold">
              {plan ? (plan.price_cents === 0 ? "Free" : `${formatPrice(plan.price_cents, plan.currency)}`) : "Free"}
              {plan && plan.price_cents > 0 && <span className="ml-1 text-sm font-medium text-brand-100/80">/ month</span>}
            </p>
            <p className="relative mt-2 text-sm leading-6 text-brand-50/80">
              {plan?.description ?? "Everything you need for occasional PDF work, at no cost."}
            </p>
            <ul className="relative mt-5 space-y-2.5">
              {(plan?.features ?? []).map((feature) => (
                <li key={feature} className="flex items-start gap-2 text-sm text-brand-50/90">
                  <Check size={15} className="mt-1 shrink-0 text-emerald-300" /> {feature}
                </li>
              ))}
            </ul>
            <Link
              to="/pricing"
              className="relative mt-6 inline-flex items-center rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-brand-700 transition hover:bg-brand-50"
            >
              Compare plans
            </Link>
          </div>

          <div className="card p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                <ShieldCheck size={21} />
              </span>
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">Session &amp; security</h2>
                <p className="mt-0.5 text-sm leading-6 text-slate-500">
                  You are signed in as <span className="font-semibold text-slate-700">{user?.email}</span>. Sessions use
                  short-lived access tokens that refresh automatically.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              disabled={signingOut}
              className="btn-secondary mt-5 w-full !py-2.5 text-sm"
            >
              {signingOut ? <Loader2 size={16} className="animate-spin" /> : <LogOut size={16} />}
              {signingOut ? "Signing out…" : "Sign out of this device"}
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-xs leading-6 text-slate-500">
            <span className="font-semibold text-slate-700">Need to delete your account?</span> Contact the site
            administrator using the contact details on the website where you accessed PDF MASTER. Uploaded files are
            already removed automatically after 24 hours.
          </div>
        </div>
      </div>
    </div>
  );
}
