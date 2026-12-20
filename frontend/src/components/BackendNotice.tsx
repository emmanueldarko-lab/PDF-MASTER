import { AlertTriangle } from "lucide-react";
import { API_ORIGIN } from "../services/api";

/**
 * Shown only in production builds when VITE_API_URL was not set at build time.
 *
 * Without it the static frontend calls /api/v1 on its own origin; the SPA rewrite answers
 * that with index.html, so every API call fails with a confusing JSON parse error.
 * In development the Vite proxy forwards /api to the local backend, so no notice is needed.
 */
export function BackendNotice() {
  if (!import.meta.env.PROD || API_ORIGIN) return null;

  return (
    <div role="alert" className="border-b border-amber-200 bg-amber-50 text-amber-900">
      <div className="container-page flex items-start gap-3 py-3 text-sm leading-relaxed">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p>
          <span className="font-semibold">Backend not configured.</span> This build was made
          without{" "}
          <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[0.85em]">
            VITE_API_URL
          </code>
          , so sign-in and file conversion cannot reach the API. Set it to your backend origin
          (for example{" "}
          <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[0.85em]">
            https://pdf-master-api.onrender.com
          </code>
          ) in your hosting provider&apos;s environment variables and redeploy.
        </p>
      </div>
    </div>
  );
}
