import { useCallback, useState, useEffect, useRef } from "react";
import { useAtom } from "jotai";
import { Button } from "@frontend/components/ui/button";
import { Checkbox } from "@frontend/components/ui/checkbox";
import { useAttachments } from "@frontend/hooks/attachment/useAttachments";
import { useDeleteAttachments } from "@frontend/hooks/attachment/useDeleteAttachments";
import { useGetAttachmentSignedUrl } from "@frontend/hooks/attachment/useGetAttachmentSignedUrl";
import { selectedAttachmentIdsAtom } from "@frontend/atoms/conversations";
import { toast } from "sonner";
import { AttachmentsExpanded } from "./attachments-expanded";
import { AnimatedGroup } from "@frontend/components/ui/animated-group";
import { Eye, Loader2 } from "lucide-react";

type AttachmentsProps = {
  conversationId?: string | null;
  className?: string;
};

const COLLAPSED_VISIBLE_COUNT = 2;

/**
 * Renders backend-driven attachments for a conversation with collapsible view and selection.
 * Selected attachment IDs are stored in Jotai atom for global access.
 * @param conversationId - The conversation ID to fetch attachments for
 * @param className - Optional CSS class name for styling
 * @returns JSX element displaying attachments or null if no conversation/attachments
 */
function Attachments({ conversationId, className }: AttachmentsProps) {
  const { data } = useAttachments(conversationId);
  const items = data?.data?.attachments ?? [];
  const { mutate: deleteAttachments, isPending } = useDeleteAttachments(
    conversationId || "",
  );
  const getSignedUrl = useGetAttachmentSignedUrl();

  const [isExpanded, setIsExpanded] = useState(false);
  const [loadingAttachmentId, setLoadingAttachmentId] = useState<string | null>(
    null,
  );
  const isProcessingRef = useRef<string | null>(null);
  const [selectedAttachmentIds, setSelectedAttachmentIds] = useAtom(
    selectedAttachmentIdsAtom,
  );
  const selectedAttachments = new Set(selectedAttachmentIds);

  const prevItemIdsRef = useRef<string>("");

  // Update selected attachments only when items actually change (by comparing IDs)
  useEffect(() => {
    const currentItemIds = items
      .map((item) => item.id)
      .sort()
      .join(",");

    if (prevItemIdsRef.current !== currentItemIds) {
      prevItemIdsRef.current = currentItemIds;
      setSelectedAttachmentIds(items.map((item) => item.id));
    }
  }, [items, setSelectedAttachmentIds]);

  const toggleAttachmentSelection = useCallback(
    (attachmentId: string) => {
      setSelectedAttachmentIds((prev) => {
        const newSet = new Set(prev);
        if (newSet.has(attachmentId)) {
          newSet.delete(attachmentId);
        } else {
          newSet.add(attachmentId);
        }
        return Array.from(newSet);
      });
    },
    [setSelectedAttachmentIds],
  );

  const handleDeleteAttachment = useCallback(
    (attachmentId: string, fileName: string) => {
      const deletePromise = new Promise((resolve, reject) => {
        deleteAttachments(
          { attachmentIds: [attachmentId] },
          {
            onSuccess: (data) => {
              // Remove from selected attachments
              setSelectedAttachmentIds((prev) =>
                prev.filter((id) => id !== attachmentId),
              );
              resolve(data);
            },
            onError: (error) => reject(error),
          },
        );
      });

      toast.promise(deletePromise, {
        loading: `Deleting ${fileName}...`,
        success: () => {
          return {
            message: `Deleted attachment successfully`,
            description: `${fileName} is removed from the conversation`,
          };
        },
        error: (error: Error) => ({
          message: `Failed to delete ${fileName}`,
          description: error.message || "Unknown error",
        }),
      });
    },
    [deleteAttachments, setSelectedAttachmentIds],
  );

  const handleClearAll = useCallback(() => {
    const allAttachmentIds = items.map((item) => item.id);

    const deletePromise = new Promise((resolve, reject) => {
      deleteAttachments(
        { attachmentIds: allAttachmentIds },
        {
          onSuccess: (data) => {
            setSelectedAttachmentIds([]);
            resolve(data);
          },
          onError: (error) => reject(error),
        },
      );
    });

    toast.promise(deletePromise, {
      loading: `Deleting all attachments...`,
      success: () => {
        return {
          message: `Deleted all attachments successfully`,
          description: `All files are removed from the conversation`,
        };
      },
      error: (error: Error) => ({
        message: `Failed to delete attachments`,
        description: error.message || "Unknown error",
      }),
    });
  }, [deleteAttachments, items, setSelectedAttachmentIds]);

  const handleViewAttachment = useCallback(
    async (attachmentId: string, e?: React.MouseEvent) => {
      // Prevent triggering checkbox selection
      e?.stopPropagation();

      // Prevent multiple simultaneous calls for the same attachment
      if (isProcessingRef.current === attachmentId) {
        console.log("Already processing attachment:", attachmentId);
        return;
      }

      console.log("Processing attachment:", attachmentId);
      // Set loading state first, before any async operations
      isProcessingRef.current = attachmentId;
      setLoadingAttachmentId(attachmentId);

      let signedUrl: string | null = null;

      try {
        const response = await getSignedUrl.mutateAsync(attachmentId);

        if (!response.data || !response.data.signedUrl) {
          console.error(
            "[handleViewAttachment] Response data is invalid:",
            response.data,
          );
          toast.error("Invalid signed URL response");
          isProcessingRef.current = null;
          setLoadingAttachmentId(null);
          return;
        }

        signedUrl = response.data.signedUrl;

        console.log("Signed URL:", signedUrl);

        const pdfViewerUrl = import.meta.env.VITE_PDF_VIEWER_URL;
        const viewerUrl = `${pdfViewerUrl}?url=${encodeURIComponent(signedUrl)}`;

        // Open PDF viewer in new window
        window.open(viewerUrl, "_blank");

        // Clean up loading state
        isProcessingRef.current = null;
        setLoadingAttachmentId(null);
        console.log("PDF viewer opened successfully");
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

  const visibleItems = items.slice(0, COLLAPSED_VISIBLE_COUNT);
  const remainingCount = Math.max(0, items.length - COLLAPSED_VISIBLE_COUNT);

  if (!conversationId || items.length === 0) return null;

  if (!isExpanded) {
    return (
      <div className={className}>
        <AnimatedGroup
          className="flex flex-wrap items-center gap-1"
          preset="blur-slide"
        >
          {visibleItems.map((item) => (
            <div
              key={item.id}
              className="flex cursor-pointer items-center gap-1.5 rounded-3xl border border-border-subtle bg-back-bg px-2 py-1 text-xs transition-colors hover:bg-back-bg2"
            >
              <Checkbox
                id={`attachment-${item.id}`}
                checked={selectedAttachments.has(item.id)}
                onCheckedChange={() => toggleAttachmentSelection(item.id)}
                className="data-[state=checked]:border-primary-active data-[state=checked]:bg-blue-100 data-[state=checked]:text-secondary"
              />
              <Button
                variant="ghost"
                size="icon"
                className="h-4 w-4 p-0 text-tertiary hover:text-secondary"
                onClick={(e) => handleViewAttachment(item.id, e)}
                disabled={loadingAttachmentId === item.id}
              >
                {loadingAttachmentId === item.id ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Eye className="h-3 w-3" />
                )}
              </Button>
              <span
                onClick={() => setIsExpanded(true)}
                className="text-blue-secondary max-w-20 truncate leading-none font-medium sm:max-w-32 md:max-w-40 lg:max-w-56"
              >
                {item.fileName}
              </span>
            </div>
          ))}

          {remainingCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-auto rounded-3xl px-2 py-1 text-xs font-semibold text-primary-active hover:text-primary-active"
              onClick={() => setIsExpanded(true)}
            >
              +{remainingCount} more
            </Button>
          )}
        </AnimatedGroup>
      </div>
    );
  }

  return (
    <AttachmentsExpanded
      items={items}
      selectedAttachments={selectedAttachments}
      onToggleSelection={toggleAttachmentSelection}
      onDeleteAttachment={handleDeleteAttachment}
      onClearAll={handleClearAll}
      onCollapse={() => setIsExpanded(false)}
      isPending={isPending}
      className={className}
    />
  );
}

export { Attachments };
