import { api } from "./api";
import type {
  AccessTokenResponse,
  Dashboard,
  HistoryList,
  Job,
  JobList,
  Plan,
  ToolsResponse,
  User,
} from "../types";

export async function listTools(): Promise<ToolsResponse> {
  const { data } = await api.get<ToolsResponse>("/tools");
  return data;
}

export async function submitConversion(
  tool: string,
  formData: FormData,
  onUploadProgress?: (percent: number) => void,
): Promise<Job> {
  const { data } = await api.post<Job>(`/tools/${tool}/convert`, formData, {
    timeout: 0,
    onUploadProgress: (event) => {
      if (!onUploadProgress) return;
      if (event.total) {
        onUploadProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      } else {
        onUploadProgress(Math.min(95, Math.round(event.loaded / 1024)));
      }
    },
  });
  return data;
}

export async function getJob(jobId: string): Promise<Job> {
  const { data } = await api.get<Job>(`/jobs/${jobId}`);
  return data;
}

export async function listJobs(params: { status?: string; tool?: string; limit?: number; offset?: number } = {}): Promise<JobList> {
  const { data } = await api.get<JobList>("/jobs", { params });
  return data;
}

export async function listHistory(params: {
  status?: string;
  tool?: string;
  search?: string;
  limit?: number;
  offset?: number;
} = {}): Promise<HistoryList> {
  const { data } = await api.get<HistoryList>("/history", { params });
  return data;
}

export async function getDashboard(): Promise<Dashboard> {
  const { data } = await api.get<Dashboard>("/dashboard");
  return data;
}

export async function listPlans(): Promise<Plan[]> {
  const { data } = await api.get<Plan[]>("/plans");
  return data;
}

export async function updateProfile(payload: { full_name?: string; email?: string }): Promise<User> {
  const { data } = await api.patch<User>("/users/me", payload);
  return data;
}

export async function changePassword(payload: {
  current_password: string;
  new_password: string;
}): Promise<AccessTokenResponse> {
  const { data } = await api.post<AccessTokenResponse>("/users/me/password", payload);
  return data;
}

/**
 * Download a completed job as a Blob so the Authorization header is included.
 * Returns the suggested filename from Content-Disposition when present.
 */
export async function downloadJob(jobId: string, fallbackFilename?: string | null): Promise<string> {
  try {
    const response = await api.get<Blob>(`/jobs/${jobId}/download`, { responseType: "blob", timeout: 120_000 });
    const disposition = String(response.headers["content-disposition"] || "");
    let filename = fallbackFilename || "download";
    const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
    const plainMatch = disposition.match(/filename="?([^";]+)"?/i);
    if (utf8Match?.[1]) {
      try {
        filename = decodeURIComponent(utf8Match[1]);
      } catch {
        /* keep fallback */
      }
    } else if (plainMatch?.[1]) {
      filename = plainMatch[1];
    }
    const url = URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    return filename;
  } catch (error) {
    // Blob error responses hide the JSON detail; try to surface it.
    const blob = (error as { response?: { data?: unknown } })?.response?.data;
    if (blob instanceof Blob) {
      try {
        const text = await blob.text();
        const parsed = JSON.parse(text) as { detail?: string };
        if (parsed.detail) throw new Error(parsed.detail);
      } catch (inner) {
        if (inner instanceof Error && inner.message && !inner.message.includes("JSON")) throw inner;
      }
    }
    throw error;
  }
}
