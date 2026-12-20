import { useEffect, useState } from "react";
import { listTools } from "../services/pdf";
import type { ToolsResponse } from "../types";

let cache: ToolsResponse | null = null;
let pending: Promise<ToolsResponse> | null = null;

export const FALLBACK_LIMITS: ToolsResponse["limits"] = {
  max_upload_mb: 50,
  max_upload_mb_limit: 100,
  max_total_upload_mb: 200,
  max_files_per_job: 50,
  max_pages_per_document: 500,
  file_retention_hours: 24,
  ocr_available: true,
  ocr_default_language: "eng",
  ocr_max_dpi: 300,
};

/** Fetch /tools once per browser session and share limits across pages. */
export function useServerInfo(): { info: ToolsResponse | null; limits: ToolsResponse["limits"]; loading: boolean } {
  const [info, setInfo] = useState<ToolsResponse | null>(cache);
  const [loading, setLoading] = useState(!cache);

  useEffect(() => {
    if (cache) {
      setInfo(cache);
      setLoading(false);
      return;
    }
    let active = true;
    if (!pending) {
      pending = listTools()
        .then((data) => {
          cache = data;
          return data;
        })
        .catch((error) => {
          pending = null;
          throw error;
        });
    }
    pending
      .then((data) => {
        if (active) {
          setInfo(data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return { info, limits: info?.limits ?? FALLBACK_LIMITS, loading };
}
