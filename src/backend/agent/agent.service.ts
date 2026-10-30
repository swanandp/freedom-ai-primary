import { generateText, tool, type UIMessage } from "ai";
import documentPrompt from "./prompts/document-prompt.md?raw";
import { llm } from "@backend/lib/llm";
import { Comment, DocumentElement } from "@shared/tools/schema";
import { paragraphsToXML } from "@backend/lib/xml";
import { extractDocumentStyles } from "@backend/lib/document-styles";
import { clientTools, getComments, webSearch } from "@shared/tools/tools";
import { getCommentsExec, webSearchExec } from "@backend/lib/tools-execute";
import createChatAgent from "./agent";

class ChatAgentService {
  private systemPrompt = "";

  constructor() {
    this.systemPrompt = documentPrompt;
  }

  public async streamText(
    messages: UIMessage[],
    document?: {
      comments: Comment[];
      paragraphs: DocumentElement[];
    },
    attachmentPrompts?: string,
    userSystemInstructions?: string,
    selectionContext?: { text?: string; paragraphIds?: string[] } | null,
    onFinish?: (params: { messages: UIMessage[] }) => void | Promise<void>,
  ) {
    const agent = createChatAgent();
    const result = await agent({
      messages,
      document,
      attachmentPrompts,
      userSystemInstructions,
      selectionContext: selectionContext || { text: "", paragraphIds: [] },
      onFinish,
    });
    return result;
  }

  private async getSystemPrompt(
    documentXML: string,
    attachmentPrompts: string = "",
    userSystemInstructions: string = "",
    selectionContext: { text?: string; paragraphIds?: string[] } = {
      text: "",
      paragraphIds: [],
    },
    styles?: Array<{ style: any; font: any }>,
  ) {
    const stylesSection =
      styles && styles.length > 0
        ? `
<document-styles>
  ${JSON.stringify(styles)}
</document-styles>
`
        : "";

    return (
      this.systemPrompt +
      `

    ${stylesSection}
    ${documentXML}

    ${attachmentPrompts}

    <document-selection>
      <text>${selectionContext.text || "No text selected"}</text>
      <paragraph-ids>${selectionContext.paragraphIds && selectionContext.paragraphIds.length > 0 ? selectionContext.paragraphIds.join(", ") : "No paragraphs selected"}</paragraph-ids>
    </document-selection>

    ${userSystemInstructions ? `Following are the system instructions that the user has provided:\n${userSystemInstructions}\n\n` : ""}
    `
    );
  }

  private tools({
    comments,
  }: {
    comments: Comment[];
    paragraphs: DocumentElement[];
  }) {
    return {
      ...clientTools,
      getComments: tool({
        ...getComments,
        execute: getCommentsExec(comments),
      }),
      // getParagraphFormatting: tool({
      //   ...getParagraphFormatting,
      //   execute: async ({ paragraphId }) => {
      //     const paragraph = paragraphs
      //       .filter((p) => p.item_type === "PARAGRAPH")
      //       .find((p) => p.id === paragraphId);

      //     if (!paragraph) {
      //       return {
      //         paragraph: null,
      //         success: false,
      //         message: `Paragraph with ID ${paragraphId} not found.`,
      //       };
      //     }

      //     return {
      //       paragraph: paragraph,
      //       success: !!paragraph,
      //     };
      //   },
      // }),

      webSearch: tool({
        ...webSearch,
        execute: webSearchExec(),
      }),
    };
  }

  public async generateText(
    prompt: string,
    document?: {
      comments: Comment[];
      paragraphs: DocumentElement[];
    },
    attachmentPrompts?: string,
    userSystemInstructions?: string,
    selectionContext?: { text?: string; paragraphIds?: string[] } | null,
  ) {
    if (!document) {
      document = { comments: [], paragraphs: [] };
    }
    const documentXML = paragraphsToXML(document.paragraphs);
    const styles = extractDocumentStyles(document.paragraphs);
    const system = await this.getSystemPrompt(
      documentXML,
      attachmentPrompts || "",
      userSystemInstructions || "",
      selectionContext || { text: "", paragraphIds: [] },
      styles,
    );

    const tools = this.tools({
      comments: document.comments,
      paragraphs: document.paragraphs,
    });

    const result = await generateText({
      model: llm("default"),
      system,
      prompt,
      tools,
      providerOptions: {
        openrouter: {
          reasoningEffort: "minimal",
        },
        google: {
          reasoningEffort: "minimal",
        },
        anthropic: {
          effort: "low",
        },
      },
    });

    // console.log("result", JSON.stringify(result));
    const toolCalls =
      result?.steps?.flatMap(
        (step) =>
          step.content?.filter(
            (content: any) => content.type === "tool-call",
          ) || [],
      ) || [];
    return toolCalls;
  }
}

export default ChatAgentService;
