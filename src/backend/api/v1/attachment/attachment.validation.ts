import { z } from "zod";

// Zod schemas for attachment validation
export const fetchAttachmentSchema = z.object({
  fileName: z.string().min(1, "fileName is required"),
  conversationId: z.string().min(1, "conversationId is required"),
  fileSize: z
    .string()
    .min(1)
    .transform((val) => parseInt(val)),
});

export const confirmAttachmentSchema = z.object({
  attachmentId: z.string().min(1, "attachmentId is required"),
});

export const deleteAttachmentBodySchema = z.object({
  attachmentIds: z
    .array(z.string().min(1, "attachmentId is required"))
    .min(1, "At least one attachmentId is required"),
});

export const getSignedUrlParamSchema = z.object({
  attachmentId: z.string().min(1, "Attachment ID is required"),
});

// Type exports for TypeScript inference
export type FetchAttachmentRequest = z.infer<typeof fetchAttachmentSchema>;
export type ConfirmAttachmentRequest = z.infer<typeof confirmAttachmentSchema>;
export type DeleteAttachmentBodyRequest = z.infer<
  typeof deleteAttachmentBodySchema
>;
export type GetSignedUrlParamRequest = z.infer<typeof getSignedUrlParamSchema>;
