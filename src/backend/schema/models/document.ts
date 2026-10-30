import { z } from "zod";

// Document model schemas
export const document = z.object({
  id: z.string(),
  title: z.string(),
  content: z.string(),
  userId: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const createDocument = z.object({
  title: z.string(),
  content: z.string(),
  userId: z.string(),
});

export const updateDocument = z.object({
  title: z.string().optional(),
  content: z.string().optional(),
});

// Type exports
export type Document = z.infer<typeof document>;
export type CreateDocument = z.infer<typeof createDocument>;
export type UpdateDocument = z.infer<typeof updateDocument>;
