import { useMutation } from "@tanstack/react-query";
import ky from "ky";

interface UploadAttachmentRequest {
  signedUrl: string;
  blob: Blob;
  mediaType?: string;
}

/**
 * Hook for uploading attachment blobs to Azure storage using signed URLs.
 *
 * @returns Mutation hook for uploading files to Azure storage
 */
export const useUploadAttachment = () => {
  return useMutation({
    mutationFn: async (data: UploadAttachmentRequest) => {
      await ky.put(data.signedUrl, {
        headers: {
          "x-ms-blob-type": "BlockBlob",
          "Content-Type": data.mediaType || "application/octet-stream",
        },
        body: data.blob,
      });

      return { success: true };
    },
  });
};
