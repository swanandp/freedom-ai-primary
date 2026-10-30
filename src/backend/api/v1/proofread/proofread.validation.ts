import { z } from "zod";

// Proofread validation schemas
export const createProofreadCategorySchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().min(1, "Description is required"),
  promptHelper: z.string().min(1, "Prompt helper is required"),
  active: z.boolean().optional().default(true),
});

export const updateProofreadCategorySchema = z.object({
  title: z.string().min(1, "Title is required").optional(),
  description: z.string().min(1, "Description is required").optional(),
  promptHelper: z.string().min(1, "Prompt helper is required").optional(),
  active: z.boolean().optional(),
});

export const createProofreadRuleSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().min(1, "Description is required"),
  prompt: z.string().min(1, "Prompt is required"),
  suggestEdit: z.boolean(),
  categoryId: z.string().min(1, "Category ID is required"),
});

export const updateProofreadRuleSchema = z.object({
  title: z.string().min(1, "Title is required").optional(),
  description: z.string().min(1, "Description is required").optional(),
  prompt: z.string().min(1, "Prompt is required").optional(),
  suggestEdit: z.boolean().optional(),
  categoryId: z.string().min(1, "Category ID is required").optional(),
});

// Query parameter validation schemas
export const proofreadCategoryQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(10),
  offset: z.coerce.number().int().min(0).default(0),
  q: z.string().optional(),
  sortBy: z.enum(["createdAt", "updatedAt", "title"]).default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
});

export const proofreadRuleQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(10),
  offset: z.coerce.number().int().min(0).default(0),
  q: z.string().optional(),
  categoryId: z.string().optional(),
  sortBy: z.enum(["createdAt", "updatedAt", "title"]).default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
});

// Proofread execution validation schemas
export const executeProofreadCategorySchema = z.object({
  categoryId: z.string().min(1, "Category ID is required"),
  documentId: z.string().min(1, "Document ID is required"),
  document: z.object({
    comments: z
      .array(
        z.object({
          author_name: z.string(),
          content: z.string(),
          id: z.string(),
          paragraphs: z.array(z.string()),
          replies: z.array(z.any()).optional(),
        }),
      )
      .optional(),
    paragraphs: z.array(z.any()),
  }),
});
