export interface Plan {
  id: number;
  slug: string;
  name: string;
  description: string;
  price_cents: number;
  currency: string;
  monthly_conversion_limit: number | null;
  max_file_size_mb: number;
  features: string[];
  sort_order: number;
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  plan_id: number | null;
  plan: Plan | null;
  is_active: boolean;
  created_at: string;
  last_login_at: string | null;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  user: User;
}

export interface AccessTokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

export type JobStatus = "queued" | "processing" | "completed" | "failed";

export interface Job {
  id: string;
  tool: string;
  status: JobStatus;
  progress: number;
  options: Record<string, unknown>;
  result_metadata: Record<string, unknown>;
  error_message: string | null;
  error_code: string | null;
  processing_ms: number | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  input_filename: string;
  input_size: number;
  result_filename: string | null;
  result_size: number;
  result_expires_at: string | null;
  download_url: string | null;
  is_downloadable: boolean;
}

export interface JobList {
  items: Job[];
  total: number;
  limit: number;
  offset: number;
}

export interface HistoryItem {
  id: string;
  job_id: string;
  tool: string;
  input_filename: string;
  output_filename: string | null;
  status: JobStatus;
  input_size: number;
  output_size: number;
  created_at: string;
  can_download: boolean;
  download_url: string | null;
}

export interface HistoryList {
  items: HistoryItem[];
  total: number;
  limit: number;
  offset: number;
}

export interface ToolUsage {
  tool: string;
  count: number;
}

export interface Dashboard {
  total_conversions: number;
  successful_conversions: number;
  failed_conversions: number;
  processing_conversions: number;
  total_input_bytes: number;
  total_output_bytes: number;
  storage_used_bytes: number;
  total_downloads: number;
  monthly_used: number;
  monthly_limit: number | null;
  plan: Plan | null;
  recent: HistoryItem[];
  tool_usage: ToolUsage[];
}

export interface ToolInfo {
  slug: string;
  name: string;
  short: string;
  category: string;
  accept: "pdf" | "image";
  multiple: boolean;
  popular: boolean;
  min_files: number;
  max_files: number;
}

export interface LimitsInfo {
  max_upload_mb: number;
  max_upload_mb_limit: number;
  max_total_upload_mb: number;
  max_files_per_job: number;
  max_pages_per_document: number;
  file_retention_hours: number;
  ocr_available: boolean;
  ocr_default_language: string;
  ocr_max_dpi: number;
}

export interface ToolsResponse {
  tools: ToolInfo[];
  limits: LimitsInfo;
}

export interface MessageResponse {
  message: string;
}
