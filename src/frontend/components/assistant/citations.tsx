import { useState, useCallback } from "react";
import { Badge } from "@frontend/components/ui/badge";
import { scrollToParagraph } from "@/frontend/lib/office/word/scroll";
import { useGetAttachmentSignedUrl } from "@frontend/hooks/attachment/useGetAttachmentSignedUrl";
import { toast } from "sonner";

interface CitationsProps {
  paragraphIds?: string[];
  pdfCitations?: Array<{
    attachmentId: string;
    pageNumber: number;
    textSnippet?: string;
  }>;
  context?: string;
  isStreaming?: boolean;
}

// Global reference to PDF viewer window shared across all Citations component instances
let pdfViewerWindowRef: Window | null = null;

/**
 * Citations component displays paragraph IDs and PDF citations that the AI referenced
 * in its response. Users can click on citation badges to navigate
 * to the corresponding paragraph in the Word document or open PDF attachments
 * at the specific page with highlighted text.
 */
export default function Citations({
  paragraphIds = [],
  pdfCitations = [],
}: CitationsProps) {
  const [navigating, setNavigating] = useState<string | null>(null);
  const getSignedUrl = useGetAttachmentSignedUrl();

  const handleWordCitationClick = async (paragraphId: string) => {
    setNavigating(paragraphId);
    try {
      scrollToParagraph(paragraphId);
    } catch (error) {
      console.error("Failed to navigate to paragraph:", error);
      toast.error("Failed to navigate to paragraph");
    } finally {
      setNavigating(null);
    }
  };

  const handlePdfCitationClick = useCallback(
    async (attachmentId: string, pageNumber: number, textSnippet?: string) => {
      const citationKey = `${attachmentId}-${pageNumber}`;
      setNavigating(citationKey);

      try {
        const response = await getSignedUrl.mutateAsync(attachmentId);

        if (!response.data || !response.data.signedUrl) {
          console.error(
            "[handlePdfCitationClick] Invalid signed URL response:",
            response.data,
          );
          toast.error("Failed to get PDF URL");
          setNavigating(null);
          return;
        }

        const signedUrl = response.data.signedUrl;
        const pdfViewerUrl = import.meta.env.VITE_PDF_VIEWER_URL;

        // Build URL with page and highlight parameters
        const params = new URLSearchParams({
          page: pageNumber.toString(),
        });

        if (textSnippet) {
          params.append("highlight", textSnippet);
        }
        params.append("url", encodeURIComponent(signedUrl));

        const viewerUrl = `${pdfViewerUrl}?page=${pageNumber}&highlight=${encodeURIComponent(textSnippet || "")}&url=${encodeURIComponent(signedUrl)}`;

        // Check if PDF viewer window is already open and still valid
        if (pdfViewerWindowRef && !pdfViewerWindowRef.closed) {
          // Reload the existing window with the new URL
          pdfViewerWindowRef.location.href = viewerUrl;
          pdfViewerWindowRef.focus();
        } else {
          // Open a new window and store the reference
          pdfViewerWindowRef = window.open(viewerUrl, "_blank");
        }
      } catch (error) {
        console.error("Error opening PDF citation:", error);
        toast.error(
          error instanceof Error ? error.message : "Failed to open PDF",
        );
        setNavigating(null);
      }
    },
    [getSignedUrl],
  );

  const totalCitations = paragraphIds.length + pdfCitations.length;
  if (totalCitations === 0) return null;

  let citationIndex = 0;

  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {/* Word document citations */}
      {paragraphIds.map((id) => {
        const index = citationIndex++;
        return (
          <Badge
            key={`word-${id}`}
            variant="secondary"
            className="h-5 w-5 cursor-pointer rounded-[6px] bg-elevated-subtle p-0 font-mono text-xs text-[10px] font-medium transition-colors hover:bg-elevated-hover"
            onClick={() => handleWordCitationClick(id)}
            // @ts-ignore - disabled prop exists on Badge
            disabled={navigating === id}
          >
            {index + 1}
          </Badge>
        );
      })}

      {/* PDF citations */}
      {pdfCitations.map((citation) => {
        const index = citationIndex++;
        const citationKey = `${citation.attachmentId}-${citation.pageNumber}`;
        return (
          <Badge
            key={`pdf-${citationKey}`}
            variant="secondary"
            className="h-5 w-5 cursor-pointer rounded-[6px] bg-elevated-subtle p-0 font-mono text-xs text-[10px] font-medium transition-colors hover:bg-elevated-hover"
            onClick={() =>
              handlePdfCitationClick(
                citation.attachmentId,
                citation.pageNumber,
                citation.textSnippet,
              )
            }
            // @ts-ignore - disabled prop exists on Badge
            disabled={navigating === citationKey}
          >
            {index + 1}
          </Badge>
        );
      })}
    </div>
  );
}
