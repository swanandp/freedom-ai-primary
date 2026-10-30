import { Hono } from "hono";
import { generateObject } from "ai";
import { llm } from "@backend/lib/llm";
import { z } from "zod";
import { successResponse, clientErrorResponse } from "@shared/responses";
import { logException } from "@backend/lib/logger";

// Define the schema for prompt suggestions
const promptSuggestionSchema = z.object({
  id: z.string(),
  title: z.string(),
  prompt: z.string(),
  icon: z.string(),
  bgColor: z.string(),
  iconColor: z.string(),
});

const promptSuggestionsSchema = z.object({
  suggestions: z.array(promptSuggestionSchema),
});

const promptSuggestionsController = new Hono().post("/", async (c) => {
  const userId = c.req.session?.getUserId();
  if (!userId) {
    return c.json(clientErrorResponse("Unauthorized", 401), 401);
  }

  let documentContext: string = "";
  try {
    const body = await c.req.json();
    documentContext = body.documentContext;

    // Use generateObject for structured response with faster model and timeout
    const result = await generateObject({
      model: llm("default"),
      system: `You are an AI assistant that generates helpful prompt suggestions for users working on Word documents.

Based on the document content, generate 6 relevant prompt suggestions that would help the user work with this document. Use generic professional prompts only (e.g. summarising, improving clarity, formatting, expanding or shortening). Do not use legal-specific or industry-specific suggestions unless the document is clearly of that type.

Each suggestion should:
1. Be actionable and helpful for any professional document
2. Be concise but descriptive
3. Include a clear title and a specific prompt text

For each suggestion, use these specific values:
- icon: Choose from "Logs", "Clock", "FileText", "Edit", "CheckCircle", "AlertCircle", "Lightbulb"
- bgColor: Choose from "bg-[#F6ECE4]", "bg-[#F5F8EB]", "bg-[#E8F4FD]", "bg-[#F0F4FF]", "bg-[#FFF3E0]", "bg-[#F3E5F5]"
- iconColor: Choose from "text-[#635952]", "text-[#626459]", "text-[#4A90E2]", "text-[#5B6C7D]", "text-[#8B4513]", "text-[#7B68EE]"

Generate suggestions that are professional and widely useful.`,
      messages: [
        {
          role: "user",
          content: `Generate prompt suggestions based on this document content: "${documentContext}"`,
        },
      ],
      schema: promptSuggestionsSchema,
    });

    return c.json(successResponse((result as any).object.suggestions, 200));
  } catch (error) {
    const isTimeout =
      error instanceof Error && error.message.includes("timed out");

    // Use logException for consistent error logging
    logException(
      error,
      "generatePromptSuggestions",
      undefined, // additionalData
      {
        feature: "prompt-suggestions",
        operation: "generate-suggestions",
        errorType: isTimeout ? "timeout" : "llm-error",
      },
      {
        documentContext: documentContext?.substring(0, 200) + "...", // Truncate for privacy
        userId: userId,
        isTimeout: isTimeout,
      },
    );

    // Fallback to default suggestions if structured generation fails (generic professional, not legal-specific)
    const fallbackSuggestions = [
      {
        id: "summarize",
        title: "Summarize this document",
        prompt:
          "Please provide a clear, concise summary of this document highlighting the main points and key takeaways.",
        icon: "FileText" as const,
        bgColor: "bg-[#E8F4FD]" as const,
        iconColor: "text-[#4A90E2]" as const,
      },
      {
        id: "bullet-points",
        title: "Turn the main points into bullet points",
        prompt:
          "Extract the main points from this content and format them as a clear bullet list.",
        icon: "Logs" as const,
        bgColor: "bg-[#F0F4FF]" as const,
        iconColor: "text-[#5B6C7D]" as const,
      },
      {
        id: "improve-clarity",
        title: "Improve clarity and readability",
        prompt:
          "Review this text and suggest edits to improve clarity, flow, and readability. Keep the same meaning and tone.",
        icon: "Edit" as const,
        bgColor: "bg-[#F5F8EB]" as const,
        iconColor: "text-[#626459]" as const,
      },
      {
        id: "make-concise",
        title: "Make this more concise",
        prompt:
          "Rewrite this section to be shorter and more concise while keeping the essential information.",
        icon: "CheckCircle" as const,
        bgColor: "bg-[#FFF3E0]" as const,
        iconColor: "text-[#8B4513]" as const,
      },
    ];

    return c.json(successResponse(fallbackSuggestions, 200));
  }
});

export default promptSuggestionsController;
