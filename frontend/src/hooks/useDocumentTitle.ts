import { useEffect } from "react";
import { COMPANY } from "../utils/company";

export function useDocumentTitle(title: string): void {
  useEffect(() => {
    const previous = document.title;
    document.title = title
      ? `${title} | ${COMPANY.product} by ${COMPANY.shortName}`
      : `${COMPANY.product} by ${COMPANY.shortName} — Professional PDF Tools Online`;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
