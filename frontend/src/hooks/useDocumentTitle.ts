import { useEffect } from "react";

export function useDocumentTitle(title: string): void {
  useEffect(() => {
    const previous = document.title;
    document.title = title ? `${title} | PDF MASTER` : "PDF MASTER — Professional PDF Tools Online";
    return () => {
      document.title = previous;
    };
  }, [title]);
}
