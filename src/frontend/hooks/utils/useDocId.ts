import { useState, useEffect } from "react";

interface DocIdResult {
  docPath: string;
  docId: string;
  isLoading: boolean;
  error: string | null;
}

//TODO: This will be replaced with doc_info api call
const generateUniqueId = (path: string): string => {
  let hash = 0;
  for (let i = 0; i < path.length; i++) {
    const char = path.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36);
};

export const useDocId = (): DocIdResult => {
  const [docPath, setDocPath] = useState<string>("");
  const [docId, setDocId] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const extractDocInfo = async () => {
      try {
        setIsLoading(true);
        setError(null);

        // Check if Office.js is available
        if (!(window as any).Office) {
          throw new Error("Office.js is not available");
        }

        // Get the full document URL/path from Office.js
        const fullDocumentUrl = (window as any).Office.context.document.url;

        if (!fullDocumentUrl) {
          throw new Error("Document URL not available");
        }

        const documentPath = fullDocumentUrl;
        setDocPath(documentPath);

        const pathHash = generateUniqueId(documentPath);
        setDocId(pathHash);
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "Unknown error occurred";
        setError(errorMessage);
        console.error("[useDocId] Error:", errorMessage);
      } finally {
        setIsLoading(false);
      }
    };

    extractDocInfo();
  }, []);

  return {
    docPath,
    docId,
    isLoading,
    error,
  };
};
