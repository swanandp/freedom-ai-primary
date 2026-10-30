import {
  convertToModelMessages,
  streamText,
  UIMessage,
  createUIMessageStream,
  createUIMessageStreamResponse,
} from "ai";
import { Comment, DocumentElement, Paragraph } from "@shared/tools/schema";
import { paragraphsToXML } from "@backend/lib/xml";
import systemPrompt from "./agent-system-prompt.md?raw";
import { agentTools } from "./agent-tools";
import { llm } from "@backend/lib/llm";

// Maximum number of feedback iterations to prevent infinite loops
const MAX_FEEDBACK_ITERATIONS = 5;

/**1
 * Agent execution state to track the current phase and iterations
 */
interface AgentState {
  phase: "planning" | "executing" | "completed" | "failed";
  iteration: number;
  executionHistory: Array<{
    phase: string;
    timestamp: Date;
    summary: string;
  }>;
}

/**
 * Context accumulator to manage conversation context across iterations
 */
interface AgentContext {
  styles: Array<{ style: Paragraph["style"]; font: Paragraph["font"] }>;
  documentXML: string;
  attachmentPrompts?: string;
  userSystemInstructions?: string;
  selectionContext?: { text?: string; paragraphIds?: string[] } | null;
  state: AgentState;
}

/**
 * Creates system prompt with current state and context
 */
const buildSystemPrompt = (context: AgentContext): string => {
  const {
    styles,
    documentXML,
    attachmentPrompts,
    userSystemInstructions,
    selectionContext,
    state,
  } = context;

  const stateSection = `
<agent-state>
  <current-phase>${state.phase}</current-phase>
  <iteration>${state.iteration}/${MAX_FEEDBACK_ITERATIONS}</iteration>
</agent-state>
  `;

  const historySection =
    state.executionHistory.length > 0
      ? `
<execution-history>
${state.executionHistory
  .map(
    (
      entry,
    ) => `  <entry phase="${entry.phase}" timestamp="${entry.timestamp.toISOString()}">
    ${entry.summary}
  </entry>`,
  )
  .join("\n")}
</execution-history>
  `
      : "";

  // Put attachments early if present, as they're critical reference material
  // This ensures the model sees them early in the context
  return `
${systemPrompt}

${stateSection}

${historySection}

${attachmentPrompts ? `**ATTACHMENT CONTEXT (CRITICAL - READ COMPLETELY FIRST)**\n${attachmentPrompts}\n\n` : ""}

<document-styles>
  ${JSON.stringify(styles)}
</document-styles>

${documentXML || "No document context available"}

<document-selection>
  <text>${selectionContext?.text || "No text selected"}</text>
  <paragraph-ids>${selectionContext?.paragraphIds && selectionContext.paragraphIds.length > 0 ? selectionContext.paragraphIds.join(", ") : "No paragraphs selected"}</paragraph-ids>
</document-selection>

${userSystemInstructions ? `Following are the system instructions that the user has provided:\n${userSystemInstructions}\n\n` : ""}
  `.trim();
};

/**
 * Initializes agent state
 */
const initializeAgentState = (): AgentState => ({
  phase: "planning",
  iteration: 0,
  executionHistory: [],
});

/**
 * Unified agent that manages its own context and feedback loops
 * This agent combines planning, execution, and validation in a single coherent system
 */
const createChatAgent = () => {
  return async ({
    messages,
    document,
    attachmentPrompts,
    userSystemInstructions,
    selectionContext,
    onFinish,
  }: {
    messages: UIMessage[];
    document?: {
      comments: Comment[];
      paragraphs: DocumentElement[];
    };
    attachmentPrompts?: string;
    userSystemInstructions?: string;
    selectionContext?: { text?: string; paragraphIds?: string[] } | null;
    onFinish?: (params: { messages: UIMessage[] }) => void | Promise<void>;
  }) => {
    const styles = Object.values(
      document?.paragraphs?.reduce<
        Record<
          string,
          {
            style: Paragraph["style"];
            font: Paragraph["font"];
            paragraphIds: string[];
          }
        >
      >((acc, element) => {
        if (element.item_type === "PARAGRAPH") {
          const key = JSON.stringify({
            style: element.style,
            font: element.font,
          });
          if (!acc[key]) {
            acc[key] = {
              style: element.style,
              font: element.font,
              paragraphIds: [],
            };
          }
          if (element.id) {
            acc[key].paragraphIds.push(element.id);
          }
        }
        return acc;
      }, {}) ?? {},
    );

    // Initialize context
    const documentXML = paragraphsToXML(document?.paragraphs || []);

    const context: AgentContext = {
      styles,
      documentXML,
      attachmentPrompts,
      userSystemInstructions,
      selectionContext,
      state: initializeAgentState(),
    };

    // Build system prompt with current context
    const systemPromptText = buildSystemPrompt(context);

    // Create UI message stream with citation tracking
    const stream = createUIMessageStream({
      execute: async ({ writer }) => {
        // Track all cited paragraph IDs across multiple citeParagraph calls
        const allCitedParagraphIds = new Set<string>();
        // Track all PDF citations across multiple citeParagraph calls
        const allPdfCitations = new Map<
          string,
          { attachmentId: string; pageNumber: number; textSnippet?: string }
        >();
        let lastContext: string | undefined;

        // Initialize tools with document context and citation handler
        const tools = agentTools({
          comments: document?.comments || [],
          paragraphs: document?.paragraphs || [],
          // Citation callback: emits data parts when citeParagraph is called
          onCiteParagraph: (
            paragraphIds?: string[],
            pdfCitations?: Array<{
              attachmentId: string;
              pageNumber: number;
              textSnippet?: string;
            }>,
            context?: string,
          ) => {
            // Add new paragraph citations to the accumulated set
            if (paragraphIds) {
              paragraphIds.forEach((id) => allCitedParagraphIds.add(id));
            }

            // Add new PDF citations to the accumulated map (use attachmentId+pageNumber as key)
            if (pdfCitations) {
              pdfCitations.forEach((citation) => {
                const key = `${citation.attachmentId}-${citation.pageNumber}`;
                allPdfCitations.set(key, citation);
              });
            }

            // Update context if provided
            if (context) {
              lastContext = context;
            }

            // Emit citation data part with reconciliation (same ID updates existing)
            writer.write({
              type: "data-citations",
              id: "citations", // Same ID = reconciliation
              data: {
                paragraphIds:
                  allCitedParagraphIds.size > 0
                    ? Array.from(allCitedParagraphIds)
                    : undefined,
                pdfCitations:
                  allPdfCitations.size > 0
                    ? Array.from(allPdfCitations.values())
                    : undefined,
                context: lastContext,
                timestamp: Date.now(),
              },
            });
          },
        });

        // Stream the agent's response
        // The agent is responsible for managing its own state transitions through the conversation
        const result = streamText({
          system: systemPromptText,
          model: llm("assistant"),
          messages: convertToModelMessages(messages),
          tools,
          providerOptions: {
            anthropic: {
              // The system prompt embeds the live document, so it differs on
              // every turn. Claude rejects replayed thinking blocks whose
              // earlier context changed; drop them instead of failing.
              thinking: {
                blockBinding: { prefixMismatchBehavior: "drop_block" },
              },
            },
          },
        });

        // Merge the streamText result into the writer
        // Pass originalMessages so onFinish receives the complete conversation
        writer.merge(
          result.toUIMessageStream({
            originalMessages: messages,
            onFinish,
          }),
        );
      },
    });

    return createUIMessageStreamResponse({
      stream,
    });
  };
};

export default createChatAgent;
