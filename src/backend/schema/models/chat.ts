import { z } from "zod";

// Chat model schemas
export const chat = z.object({
  id: z.string(),
  title: z.string(),
  userId: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const message = z.object({
  id: z.string(),
  content: z.string(),
  role: z.enum(["user", "assistant"]),
  chatId: z.string(),
  createdAt: z.date(),
});

export const createChat = z.object({
  title: z.string(),
  userId: z.string(),
});

export const createMessage = z.object({
  content: z.string(),
  role: z.enum(["user", "assistant"]),
  chatId: z.string().optional(),
});

export const updateChat = z.object({
  title: z.string().optional(),
});

// Type exports
export type Chat = z.infer<typeof chat>;
export type Message = z.infer<typeof message>;
export type CreateChat = z.infer<typeof createChat>;
export type CreateMessage = z.infer<typeof createMessage>;
export type UpdateChat = z.infer<typeof updateChat>;
