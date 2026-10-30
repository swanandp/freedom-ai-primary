import { z } from "zod";

const diffSchema = z.object({
  value: z.string(),
  added: z.boolean().optional(),
  removed: z.boolean().optional(),
  count: z.number().optional(),
});

const underlineTypeSchema = z.enum([
  "None",
  "Single",
  "Word",
  "Double",
  "Dotted",
  "Hidden",
  "Thick",
  "DashLine",
  "DotLine",
  "DotDashLine",
  "TwoDotDashLine",
  "Wave",
  "Mixed",
  "DashLineHeavy",
  "DashLineLong",
  "DashLineLongHeavy",
  "DotDashLineHeavy",
  "DottedHeavy",
  "TwoDotDashLineHeavy",
  "WaveDouble",
  "WaveHeavy",
]);

export const fontSchema = z.object({
  bold: z.boolean().nullish(),
  color: z.string().optional(),
  doubleStrikeThrough: z.boolean().nullish(),
  highlightColor: z.string().optional(),
  italic: z.boolean().nullish(),
  name: z.string().optional(),
  size: z.number().nullish(),
  strikeThrough: z.boolean().nullish(),
  subscript: z.boolean().nullish(),
  superscript: z.boolean().nullish(),
  underline: underlineTypeSchema.optional(),
});

export const fontUpdateSchema = z.object({
  bold: z.boolean().optional(),
  color: z.string().optional(),
  doubleStrikeThrough: z.boolean().optional(),
  hidden: z.boolean().optional(),
  highlightColor: z.string().nullable().optional(),
  italic: z.boolean().optional(),
  name: z.string().optional(),
  size: z.number().optional(),
  strikeThrough: z.boolean().optional(),
  subscript: z.boolean().optional(),
  superscript: z.boolean().optional(),
  underline: underlineTypeSchema.optional(),
});

export const paragraphSchema = z.object({
  item_type: z.literal("PARAGRAPH"),
  id: z.string().nullable(),
  diffs: z.array(diffSchema),
  font: fontSchema,
  style: z.object({
    textAlign: z.string(),
  }),
  metadata: z.object({
    ccpParastyle: z.string(),
  }),
  marker: z.string().optional(),
  level: z.number().optional(),
  isTableOfContents: z.boolean().optional(),
});

export type Paragraph = z.infer<typeof paragraphSchema>;

const cellSchema = z.object({
  paragraphs: z.array(paragraphSchema),
});

const rowSchema = z.object({
  cells: z.array(cellSchema),
});

export const tableSchema = z.object({
  item_type: z.literal("TABLE"),
  rows: z.array(rowSchema),
});

export type Table = z.infer<typeof tableSchema>;

export const documentElementSchema = z.union([paragraphSchema, tableSchema]);

export type DocumentElement = z.infer<typeof documentElementSchema>;

const replySchema = z.object({
  id: z.string(),
  author_name: z.string(),
  content: z.string(),
  paragraphs: z.array(z.string()),
  parent_comment_id: z.string(),
});

export const commentSchema = z.object({
  id: z.string(),
  author_name: z.string(),
  content: z.string(),
  paragraphs: z.array(z.string()),
  replies: z.array(replySchema),
});

export type Comment = z.infer<typeof commentSchema>;

export const listNumberingSchema = z.enum([
  "None",
  "Arabic",
  "UpperRoman",
  "LowerRoman",
  "UpperLetter",
  "LowerLetter",
]);
