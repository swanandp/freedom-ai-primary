import { useMutation } from "@tanstack/react-query";
import { hc } from "@frontend/lib/hc";
import { APIResponse } from "@shared/responses";

interface SignedUrlResponse {
  signedUrl: string;
  expiresIn: number;
  message: string;
}

export const useGetAttachmentSignedUrl = () => {
  return useMutation({
    mutationFn: async (attachmentId: string) => {
      console.log(
        "[useGetAttachmentSignedUrl] Starting API call for:",
        attachmentId,
      );
      const response = await hc.v1.storage.attachments[":attachmentId"][
        "signed-url"
      ].$get({
        param: {
          attachmentId,
        },
      });

      console.log(
        "[useGetAttachmentSignedUrl] Raw response status:",
        response.ok,
      );

      if (!response.ok) {
        console.error(
          "[useGetAttachmentSignedUrl] Response not OK:",
          response.status,
        );
        throw new Error("Failed to get signed URL");
      }

      const jsonData = await response.json();
      console.log(
        "[useGetAttachmentSignedUrl] Parsed JSON response:",
        jsonData,
      );

      return jsonData as APIResponse<SignedUrlResponse>;
    },
    // Disable caching to ensure fresh requests
    gcTime: 0,
    retry: false,
  });
};
