import { useCallback, useState, useRef, useEffect, memo } from "react";
import { PlusIcon } from "lucide-react";
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputSubmit,
  PromptInputToolbar,
  PromptInputTools,
  PromptInputButton,
  PromptInputMessage,
  PromptInputBody,
  PromptInputProps,
  usePromptInputAttachments,
} from "@frontend/components/ui/ai-elements/prompt-input";
import { Attachments } from "@frontend/components/assistant/attachments";
import { useFetchAttachment } from "@frontend/hooks/attachment/useFetchAttachment";
import { useConfirmAttachment } from "@frontend/hooks/attachment/useConfirmAttachment";
import { useUploadAttachment } from "@frontend/hooks/attachment/useUploadAttachment";
import { toast } from "sonner";
import { ChatStatus } from "ai";
import { useAtomValue, useSetAtom } from "jotai";
import { selectedPromptAtom } from "@frontend/atoms/conversations";
import SelectionContext from "@/frontend/components/assistant/selection-context";

const ACCEPTABLE_FILE_TYPES = [".pdf", ".docx", ".msg", ".eml"];

export type SubmitHandler = (data: { text: string }) => void;

const InputsContent = memo(
  ({
    text,
    setText,
    status,
    conversationId,
  }: {
    text: string;
    setText: (text: string) => void;
    status: ChatStatus;
    conversationId?: string;
  }) => {
    const attachments = usePromptInputAttachments();
    const processedRef = useRef<Set<string>>(new Set());
    const fetchAttachment = useFetchAttachment();
    const uploadAttachment = useUploadAttachment();
    const confirmAttachment = useConfirmAttachment(conversationId || "");

    /**
     * Processes and uploads a single attachment file through the complete upload flow.
     * This includes fetching a signed URL, uploading to Azure storage, and confirming with the backend.
     *
     * @param params - Object containing all required parameters for the upload process
     * @param params.item - The attachment item to process and upload
     * @param params.conversationId - The ID of the conversation to associate the attachment with
     * @param params.removeAttachment - Function to remove the attachment from local state
     * @returns Promise that resolves when the upload is complete
     */
    const processAttachmentUpload = useCallback(
      async ({
        item,
        conversationId,
        removeAttachment,
      }: {
        item: any;
        conversationId: string;
        removeAttachment: (id: string) => void;
      }) => {
        const fileName = item.filename || `file-${item.id}.docx`;

        const uploadPromise = (async () => {
          // Convert file URL to blob for upload
          const blob = item.url
            ? await fetch(item.url).then((r) => r.blob())
            : new Blob();

          const res = await fetchAttachment.mutateAsync({
            fileName,
            conversationId,
            fileSize: blob.size.toString(),
          });

          const data = res.data!;

          // Upload to Azure
          const uploadToast = toast.loading(`Uploading ${fileName}...`);
          await uploadAttachment.mutateAsync({
            signedUrl: data.signedUrl,
            blob,
            mediaType: item.mediaType,
          });

          // Check if file needs conversion
          const fileExtension = fileName
            .toLowerCase()
            .substring(fileName.lastIndexOf("."));
          const needsConversion =
            fileExtension === ".msg" || fileExtension === ".eml";

          // Update toast: File uploaded
          toast.dismiss(uploadToast);
          const uploadCompleteToast = needsConversion
            ? toast.loading(`File uploaded. Converting ${fileName} to PDF...`)
            : toast.success(`File uploaded successfully`, {
                description: `${fileName} is added to the conversation`,
              });

          // Confirm upload with backend (this also triggers conversion if needed)
          const confirmResponse = await confirmAttachment.mutateAsync({
            attachmentId: data._id,
          });

          // Check if conversion happened and completed
          const responseAttachment = confirmResponse.data?.attachment;
          if (needsConversion && responseAttachment) {
            // Type assertion for conversion fields
            const attachmentWithConversion = responseAttachment as any;
            const finalFileName =
              attachmentWithConversion.fileName ||
              fileName.replace(/\.(msg|eml)$/i, ".pdf");

            if (
              attachmentWithConversion.conversionStatus === "completed" ||
              finalFileName.endsWith(".pdf")
            ) {
              toast.dismiss(uploadCompleteToast);
              toast.success(`PDF converted successfully`, {
                description: `${finalFileName} is added to the conversation`,
              });
              return { fileName: finalFileName };
            } else {
              toast.dismiss(uploadCompleteToast);
              toast.error(`Conversion failed`, {
                description: `Failed to convert ${fileName} to PDF`,
              });
              return { fileName };
            }
          }

          // For non-convertible files, just return success
          if (!needsConversion) {
            return { fileName };
          }

          return { fileName };
        })();

        try {
          await uploadPromise;
        } catch (e) {
          console.error("Upload failed:", e);
          toast.error(`Failed to upload ${fileName}`, {
            description: e instanceof Error ? e.message : "Unknown error",
          });
        } finally {
          // Always clear local item to prevent re-upload
          removeAttachment(item.id);
        }
      },
      [fetchAttachment, uploadAttachment, confirmAttachment],
    );

    /**
     * Handles the upload flow for new attachments selected by the user.
     * For each new file: fetch signed URL → upload to Azure → confirm with backend → clear local item.
     */
    useEffect(() => {
      if (!conversationId) return;

      (async () => {
        for (const item of attachments.files) {
          if (processedRef.current.has(item.id)) continue;
          processedRef.current.add(item.id);

          await processAttachmentUpload({
            item,
            conversationId,
            removeAttachment: attachments.remove,
          });
        }
      })();
    }, [
      attachments.files,
      conversationId,
      attachments,
      processAttachmentUpload,
    ]);

    const handleAddAttachments = useCallback(() => {
      attachments.openFileDialog();
    }, [attachments]);

    return (
      <>
        <PromptInputBody>
          <PromptInputTextarea
            onChange={(e) => setText(e.target.value)}
            value={text}
            placeholder="Ask freedomeAI..."
            className="text-xs text-primary"
          />
        </PromptInputBody>

        <PromptInputToolbar>
          <PromptInputTools>
            <PromptInputButton
              className="h-6 w-6 !rounded-full bg-block-bg shadow"
              onClick={handleAddAttachments}
            >
              <PlusIcon size={16} />
            </PromptInputButton>
          </PromptInputTools>

          <PromptInputSubmit
            className="h-6 w-6 rounded-full bg-primary-active shadow"
            disabled={!text.trim() || status !== "ready"}
            status={status}
          />
        </PromptInputToolbar>
      </>
    );
  },
);

InputsContent.displayName = "InputsContent";

const Inputs = ({
  handleSubmit,
  status,
  conversationId,
}: {
  handleSubmit: SubmitHandler;
  status: ChatStatus;
  conversationId?: string;
}) => {
  const selectedPrompt = useAtomValue(selectedPromptAtom);
  const setSelectedPrompt = useSetAtom(selectedPromptAtom);
  const [text, setText] = useState("");

  // Update text when selected prompt changes
  useEffect(() => {
    if (selectedPrompt) {
      setText(selectedPrompt);
      // Clear the selected prompt after setting it to prevent re-setting
      setSelectedPrompt(null);
    }
  }, [selectedPrompt, setSelectedPrompt]);

  const handleSendPrompt = useCallback(
    (message: PromptInputMessage, event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      // Prevent submission if status is not ready
      if (status !== "ready") {
        return;
      }
      handleSubmit({ text: message.text?.trim() ?? "" });
      setText("");
    },
    [handleSubmit, status],
  );

  const handleError = useCallback<NonNullable<PromptInputProps["onError"]>>(
    (err) => {
      toast.error(err.message);
    },
    [],
  );

  return (
    <>
      <div className="relative z-0 -mb-4 flex w-full flex-col gap-2">
        <Attachments conversationId={conversationId} />
        <SelectionContext />
      </div>
      <PromptInput
        className="relative z-10 border-[0.5px] border-border-subtle bg-back-bg p-1 shadow-sm"
        onSubmit={handleSendPrompt}
        globalDrop
        multiple
        accept={ACCEPTABLE_FILE_TYPES}
        onError={handleError}
      >
        <InputsContent
          text={text}
          setText={setText}
          status={status}
          conversationId={conversationId}
        />
      </PromptInput>
    </>
  );
};

export default Inputs;
