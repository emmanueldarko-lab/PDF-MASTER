import axios, { AxiosError, AxiosRequestConfig, InternalAxiosRequestConfig } from "axios";
import type { AccessTokenResponse, TokenResponse } from "../types";

export const API_ORIGIN = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
export const API_BASE = `${API_ORIGIN}/api/v1`;

const ACCESS_KEY = "pdfmaster.access_token";
const REFRESH_KEY = "pdfmaster.refresh_token";

export const tokenStore = {
  getAccess(): string | null {
    try {
      return localStorage.getItem(ACCESS_KEY);
    } catch {
      return null;
    }
  },
  getRefresh(): string | null {
    try {
      return localStorage.getItem(REFRESH_KEY);
    } catch {
      return null;
    }
  },
  set(tokens: { access_token: string; refresh_token: string }): void {
    try {
      localStorage.setItem(ACCESS_KEY, tokens.access_token);
      localStorage.setItem(REFRESH_KEY, tokens.refresh_token);
    } catch {
      /* storage may be unavailable in private mode */
    }
  },
  setFromResponse(data: TokenResponse | AccessTokenResponse): void {
    this.set({ access_token: data.access_token, refresh_token: data.refresh_token });
  },
  clear(): void {
    try {
      localStorage.removeItem(ACCESS_KEY);
      localStorage.removeItem(REFRESH_KEY);
    } catch {
      /* ignore */
    }
  },
};

type TokenListener = ((data: AccessTokenResponse) => void) | null;
let tokenListener: TokenListener = null;

export function onTokensRefreshed(listener: TokenListener): () => void {
  tokenListener = listener;
  return () => {
    if (tokenListener === listener) tokenListener = null;
  };
}

export const api = axios.create({
  baseURL: API_BASE,
  timeout: 300_000,
  headers: { Accept: "application/json" },
});

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = tokenStore.getAccess();
  if (token) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

interface RetryConfig extends AxiosRequestConfig {
  _retry?: boolean;
}

let refreshPromise: Promise<AccessTokenResponse> | null = null;

async function refreshAccessToken(): Promise<AccessTokenResponse> {
  const refreshToken = tokenStore.getRefresh();
  if (!refreshToken) throw new Error("No refresh token");
  const response = await axios.post<AccessTokenResponse>(
    `${API_BASE}/auth/refresh`,
    { refresh_token: refreshToken },
    { headers: { "Content-Type": "application/json" }, timeout: 20_000 },
  );
  tokenStore.setFromResponse(response.data);
  if (tokenListener) tokenListener(response.data);
  return response.data;
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (RetryConfig & { headers?: Record<string, string> }) | undefined;
    const status = error.response?.status;
    const url = original?.url || "";
    const isAuthCall = url.includes("/auth/login") || url.includes("/auth/register") || url.includes("/auth/refresh");

    if (status === 401 && original && !original._retry && !isAuthCall) {
      original._retry = true;
      if (!tokenStore.getRefresh()) {
        tokenStore.clear();
        window.dispatchEvent(new Event("pdfmaster:auth-expired"));
        return Promise.reject(error);
      }
      try {
        if (!refreshPromise) {
          refreshPromise = refreshAccessToken().finally(() => {
            refreshPromise = null;
          });
        }
        const data = await refreshPromise;
        original.headers = original.headers ?? {};
        original.headers.Authorization = `Bearer ${data.access_token}`;
        return api(original);
      } catch (refreshError) {
        tokenStore.clear();
        window.dispatchEvent(new Event("pdfmaster:auth-expired"));
        return Promise.reject(refreshError);
      }
    }
    return Promise.reject(error);
  },
);

export function getErrorMessage(error: unknown, fallback = "Something went wrong. Please try again."): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as unknown;
    if (data && typeof data === "object") {
      const detail = (data as { detail?: unknown }).detail;
      if (typeof detail === "string" && detail.trim()) return detail;
      if (Array.isArray(detail) && detail.length > 0) {
        const first = detail[0] as { msg?: string };
        if (first?.msg) return first.msg;
      }
    }
    if (typeof data === "string" && data.trim() && !data.trim().startsWith("<")) return data;
    if (error.code === "ECONNABORTED") return "The request timed out. Please try again.";
    if (!error.response) return "Cannot reach the PDF MASTER server. Check your connection and try again.";
    if (error.response.status === 429) return "Too many requests. Please wait a moment and try again.";
    if (error.response.status >= 500) return "The server had a problem processing your request. Please try again.";
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
