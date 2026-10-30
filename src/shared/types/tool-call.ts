/**
 * Tool call types for AI-generated tool calls
 */

export interface ToolCall {
  type: "tool-call";
  toolCallId: string;
  toolName: string;
  input: {
    operation?: string;
    paragraphId?: string;
    newContent?: string;
    comment?: string;
    [key: string]: unknown;
  };
  status?: "pending" | "executing" | "completed" | "failed";
  error?: string;
  timestamp?: string;
  updatedAt?: string;
}
