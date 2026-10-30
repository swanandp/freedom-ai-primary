import { z } from "zod";

// Playbook validation schemas
export const createPlaybookSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
});

export const updatePlaybookSchema = z.object({
  title: z.string().min(1, "Title is required").optional(),
  description: z.string().optional(),
  visibility: z.enum(["private", "shared"]).optional(),
});

// Query parameter validation schemas
export const playbookQuerySchema = z.object({
  filter: z.enum(["all", "private", "shared"]).default("all"),
  q: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  offset: z.coerce.number().int().min(0).default(0),
  sortBy: z.enum(["createdAt", "updatedAt", "title"]).default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export const ruleQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(10),
  offset: z.coerce.number().int().min(0).default(0),
  q: z.string().optional(),
  sortBy: z.enum(["createdAt", "order", "title"]).default("order"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
});

// Rule validation schemas
export const createRuleSchema = z.object({
  title: z.string().min(1, "Title is required"),
  starting: z.string().min(1, "Starting position is required"),
  unacceptable: z.string().optional(),
  fallbacks: z
    .array(
      z.object({
        text: z.string().min(1, "Fallback text is required"),
        exampleLanguage: z.string().optional(),
        priority: z.number().int().min(1, "Priority must be at least 1"),
      }),
    )
    .max(3, "Maximum 3 fallbacks allowed")
    .optional(),
  exampleLanguage: z
    .object({
      starting: z.string().optional(),
      unacceptable: z.string().optional(),
    })
    .optional(),
  reasoning: z.string().optional(),
  order: z.number().int().min(0).optional(),
});

export const updateRuleSchema = z.object({
  title: z.string().min(1, "Title is required").optional(),
  starting: z.string().min(1, "Starting position is required").optional(),
  unacceptable: z
    .string()
    .min(1, "Unacceptable position is required")
    .optional(),
  fallbacks: z
    .array(
      z.object({
        text: z.string().min(1, "Fallback text is required"),
        exampleLanguage: z.string().optional(),
        priority: z.number().int().min(1, "Priority must be at least 1"),
      }),
    )
    .max(3, "Maximum 3 fallbacks allowed")
    .optional(),
  exampleLanguage: z
    .object({
      starting: z.string().optional(),
      unacceptable: z.string().optional(),
    })
    .optional(),
  reasoning: z.string().optional(),
  order: z.number().int().min(0).optional(),
});
