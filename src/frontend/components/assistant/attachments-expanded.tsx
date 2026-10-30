import { Button } from "@frontend/components/ui/button";
import { Checkbox } from "@frontend/components/ui/checkbox";
import { cn } from "@frontend/lib/utils";
import { ChevronDownIcon, EyeIcon, XIcon, Loader2 } from "lucide-react";
import type { Attachment } from "@prisma/client";
import { useCallback, useState, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { formatBytes } from "@/frontend/lib/assistant/formatFileSize";
import { useGetAttachmentSignedUrl } from "@frontend/hooks/attachment/useGetAttachmentSignedUrl";
import { toast } from "sonner";

type AttachmentsExpandedProps = {
  items: Attachment[];
  selectedAttachments: Set<string>;
  onToggleSelection: (attachmentId: string) => void;
  onDeleteAttachment: (attachmentId: string, fileName: string) => void;
  onClearAll: () => void;
  onCollapse: () => void;
  isPending: boolean;
  className?: string;
};

/**
 * Renders the expanded view of attachments with full file details and management options.
 */
function AttachmentsExpanded({
  items,
  selectedAttachments,
  onToggleSelection,
  onDeleteAttachment,
  onClearAll,
  onCollapse,
  isPending,
  className,
}: AttachmentsExpandedProps) {
  const [loadingAttachmentId, setLoadingAttachmentId] = useState<string | null>(
    null,
  );
  const getSignedUrl = useGetAttachmentSignedUrl();
  const isProcessingRef = useRef<string | null>(null);

  const onViewAttachment = useCallback(
    async (attachmentId: string) => {
      // Prevent multiple simultaneous calls for the same attachment
      if (isProcessingRef.current === attachmentId) {
        console.log("Already processing attachment:", attachmentId);
        return;
      }

      isProcessingRef.current = attachmentId;
      setLoadingAttachmentId(attachmentId);

      let signedUrl: string | null = null;

      try {
        const response = await getSignedUrl.mutateAsync(attachmentId);

        if (response.success !== true || !response.data?.signedUrl) {
          toast.error("Invalid signed URL in response");
          console.error("Invalid signed URL in response", response);
          isProcessingRef.current = null;
          setLoadingAttachmentId(null);
          return;
        }

        signedUrl = response.data.signedUrl;

        const pdfViewerUrl = import.meta.env.VITE_PDF_VIEWER_URL;
        const viewerUrl = `${pdfViewerUrl}?url=${encodeURIComponent(signedUrl)}`;

        // Open dialog only after signed URL is received and validated
        Office.context.ui.displayDialogAsync(
          viewerUrl,
          {
            height: 70,
            width: 60,
            displayInIframe: false,
          },
          (asyncResult) => {
            isProcessingRef.current = null;
            setLoadingAttachmentId(null);
            if (asyncResult.status === Office.AsyncResultStatus.Failed) {
              console.error(
                "Failed to open File viewer dialog:",
                asyncResult.error,
              );
              toast.error("Failed to open File viewer");
            } else {
              console.log("PDF viewer dialog opened successfully");
            }
          },
        );
      } catch (error) {
        console.error("Error viewing attachment:", error);
        isProcessingRef.current = null;
        toast.error(
          error instanceof Error ? error.message : "Failed to view attachment",
        );
        setLoadingAttachmentId(null);
      }
    },
    [getSignedUrl],
  );

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: "easeInOut" }}
        className={cn(
          "mb-2 rounded-lg bg-block-bg pt-2 drop-shadow-sm",
          className,
        )}
      >
        <div className="flex items-center justify-between px-3 pb-3">
          <h3 className="text-xs font-medium text-tertiary">Files</h3>

          <div className="flex items-center gap-1">
            {/* Clear all button */}
            <Button
              variant="ghost"
              size="sm"
              className="h-auto px-2 py-1 text-xs text-tertiary hover:text-secondary"
              onClick={onClearAll}
              disabled={isPending}
            >
              Clear All
            </Button>

            {/* Collapse button */}
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 text-tertiary hover:text-secondary"
              onClick={onCollapse}
              aria-label="Collapse attachments"
            >
              <ChevronDownIcon className="h-3 w-3" />
            </Button>
          </div>
        </div>

        {/* Attachments list */}
        <div className="max-h-32 overflow-y-auto last:rounded-b-lg">
          {items.map((item) => (
            <motion.div
              layout
              transition={{
                ease: "linear",
                layout: { duration: 0.3 },
              }}
              key={item.id}
              className="flex items-center gap-3 px-3 py-2 transition-colors"
            >
              <Checkbox
                checked={selectedAttachments.has(item.id)}
                onCheckedChange={() => onToggleSelection(item.id)}
                className="flex-shrink-0 data-[state=checked]:border-primary-active data-[state=checked]:bg-blue-100 data-[state=checked]:text-secondary"
              />

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-regular truncate text-sm text-primary">
                    {item.fileName}
                  </span>

                  <span className="flex-shrink-0 text-xs text-muted-foreground">
                    {formatBytes(item.size)}
                  </span>
                </div>
              </div>

              <div className="flex flex-shrink-0 items-center gap-1">
                {/* View button */}
                <Button
                  disabled={isPending || loadingAttachmentId === item.id}
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 text-tertiary"
                  onClick={() => onViewAttachment(item.id)}
                >
                  {loadingAttachmentId === item.id ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <EyeIcon className="h-3 w-3" />
                  )}
                </Button>

                {/* Delete button */}
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 text-tertiary"
                  onClick={() => onDeleteAttachment(item.id, item.fileName)}
                  disabled={isPending}
                >
                  <XIcon className="h-3 w-3" />
                </Button>
              </div>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

export { AttachmentsExpanded };
