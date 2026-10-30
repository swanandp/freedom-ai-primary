import { generateText } from "ai";
import { llm } from "@backend/lib/llm";
import * as tools from "@shared/tools/tools";
import { Comment, DocumentElement } from "@shared/tools/schema";
import {
  getCommentsExec,
  webSearchExec,
  citeParagraphExec,
  doParagraphOperationExec,
  getParagraphFormattingExec,
  convertParagraphsToListExec,
  updateListNumberingExec,
  reorderListExec,
} from "@backend/lib/tools-execute";

export class ProofreadPromptService {
  constructor() {}

  // Define tools for proofread analysis using shared tool executors
  private tools({
    comments,
    paragraphs,
  }: {
    comments: Comment[];
    paragraphs: DocumentElement[];
  }) {
    const toolsWithRuleId: any = {};

    // Loop through all tools and add ruleId parameter
    Object.entries(tools).forEach(([key, toolDef]) => {
      if (toolDef && typeof toolDef === "object" && "name" in toolDef) {
        // Use the original tool definition with executor
        toolsWithRuleId[key] = {
          ...toolDef,
          execute: this.getExecutorForTool(key, comments, paragraphs),
        };
      }
    });

    return toolsWithRuleId;
  }

  // Get the appropriate executor for each tool
  private getExecutorForTool(
    toolName: string,
    comments: Comment[],
    paragraphs: DocumentElement[],
  ) {
    const executorMap: Record<string, any> = {
      getComments: getCommentsExec(comments),
      webSearch: webSearchExec(),
      citeParagraph: citeParagraphExec(paragraphs),
      doParagraphOperation: doParagraphOperationExec(paragraphs),
      getParagraphFormatting: getParagraphFormattingExec(paragraphs),
      convertParagraphsToList: convertParagraphsToListExec(paragraphs),
      updateListNumbering: updateListNumberingExec(paragraphs),
      reorderList: reorderListExec(paragraphs),
    };

    return (
      executorMap[toolName] ||
      (() => ({ success: true, message: `Tool ${toolName} executed` }))
    );
  }

  // Create proofread analysis prompt
  createProofreadAnalysisPrompt(
    rules: any[],
    categories?: any[],
    styles?: Array<{ style: any; font: any }>,
  ): string {
    const rulesXML = rules
      .map((rule) => {
        return `<rule id="${rule.id}">
  <title>${rule.title}</title>
  <description>${rule.description}</description>
  <prompt>${rule.prompt}</prompt>
  <suggestEditTools>${rule.suggestEdit ? "YES" : "NO"}</suggestEditTools>
</rule>`;
      })
      .join("\n\n");

    // Add category prompt helpers if available
    const categoryHelpers =
      categories && categories.length > 0
        ? `\n\nCATEGORY PROMPT HELPERS:\n${categories
            .map(
              (category) =>
                `<category id="${category.id}">
  <title>${category.title}</title>
  <promptHelper>${category.promptHelper}</promptHelper>
</category>`,
            )
            .join("\n\n")}`
        : "";

    const stylesSection =
      styles && styles.length > 0
        ? `
<document-styles>
  ${JSON.stringify(styles)}
</document-styles>
`
        : "";

    return `Analyze the document against the proofread rules and identify issues *ONLY based on the proofread rules* that need to be addressed.

RULES INSTRUCTIONS:
${categoryHelpers}
PROOFREAD RULES:
${rulesXML}${stylesSection}

ANALYSIS INSTRUCTIONS:
1. For each rule, carefully analyze the document content
2. Use the category prompt helpers as additional context and guidance for analysis
3. Identify specific issues, inconsistencies, or problems
4. For each issue found, IMMEDIATELY use the appropriate tool:
   - If suggestEdit=false: MANDATORY to use citeParagraph() - NEVER use any editing tools
   - If suggestEdit=true: MANDATORY to use ANY editing tool (doParagraphOperation, addComment, acceptAllSuggestions, updateHeaderFooter, removeHyperlink, addToTable, formatParagraph) - NEVER use citeParagraph()
5. Check the suggestEdit value for each rule and use the CORRECT tool accordingly
6. Use tools directly for each issue - do not just describe what should be done
7. Be thorough and specific in your findings
8. If the rule is a reordering rule, use the reorderList() tool to reorder the list for definition reorder and all.
9. When generating text, stick format the text using document-styles

CRITICAL: You must actually CALL the tools, not just describe them. For each issue you find, immediately use the appropriate tool with the correct parameters including the ruleId parameter.

MANDATORY: Every tool call MUST include the ruleId parameter. The ruleId must be the exact ID from the rule being analyzed (e.g., "68edb054ad08e00b4ebe41c0").

EXAMPLES OF CORRECT TOOL CALLS:
- citeParagraph({ paragraphIds: ["FECC8858-993A-8840-AC8F-ED8487B63736"], context: "Missing punctuation", extraData: { ruleId: "68edb054ad08e00b4ebe41c0" } })
- doParagraphOperation({ operation: "replace", paragraphId: "FECC8858-993A-8840-AC8F-ED8487B63736", newContent: "3.4 Upon termination, the Company shall immediately discontinue use of the service and delete any Confidential information in its possession.", comment: "Added period", extraData: { ruleId: "68edb054ad08e00b4ebe41c0" } })
- convertParagraphsToList({ paragraphIds: ["FECC8858-993A-8840-AC8F-ED8487B63736"], numbering: "Arabic", level: 0, extraData: { ruleId: "68edb054ad08e00b4ebe41c0" } })

### CRITICAL REMINDER:
Every single tool call MUST include the ruleId parameter inside the extraData object. This is not optional. The ruleId must be the exact ID from the rule being analyzed.

### FINAL REMINDER:
Before making any tool call, double-check that you have included the ruleId parameter inside the extraData object. This is MANDATORY and non-negotiable.

### ULTIMATE REMINDER:
Every single tool call MUST include the ruleId parameter inside the extraData object. This is not optional. The ruleId must be the exact ID from the rule being analyzed.

Analyze the document against all proofread rules and use the tools directly for each issue found.`;
  }

  // Analyze proofread with LLM
  async analyzeProofreadWithLLM(
    prompt: string,
    documentXML: string,
    document?: {
      comments: Comment[];
      paragraphs: DocumentElement[];
    },
    styles?: Array<{ style: any; font: any }>,
  ): Promise<{
    toolsUsed: Array<{
      toolName: string;
      input: Record<string, any>;
      toolCallId: string;
      ruleId: string;
    }>;
    toolsByRuleId: Record<string, any[]>;
    parsedResult: any;
  }> {
    try {
      const systemPrompt = `You are a legal document proofreading AI. Your job is to find and report ALL errors in the document.

CRITICAL: Every tool call MUST include the ruleId parameter. This is MANDATORY and non-negotiable.

ANALYSIS PROCESS:
1. Examine EVERY paragraph in the document systematically
2. For each paragraph with errors, use citeParagraph() to cite it
3. Use doParagraphOperation() to make corrections when needed
4. Use webSearch() for legal standards if required

CRITICAL RULES:
- Each paragraph = separate iteration of each paragraph for each rule.
- Each error = separate tool call (never combine multiple errors)
- Keep context descriptions short: "placeholder for document number" not "This paragraph contains a placeholder..."
- Report ALL errors found - don't stop at the first one
- MUST report repetition of errors for the same rule in different paragraphs.

### MANDATORY TOOL SELECTION RULES:

**For suggestEdit = false (Flagging rules):**
- ✅ MUST use citeParagraph() to flag issues
- ❌ NEVER use doParagraphOperation()
- ✅ Use for: Used But Not Defined Terms, Defined But Not Used Terms, Not in Alphabetical Order, Cross-Reference Definition Accuracy, Statutory Reference Definition Validation, Local Definition Scope Consistency, Implicit Definition Recognition, Definition Amendment and Override Tracking, Cross-Reference Validation, Placeholder Marker Detection

**For suggestEdit = true (Editing rules):**
- ✅ MUST use ANY editing tool: except  addComment() and citeParagraph()
- ❌ NEVER use citeParagraph()
- ✅ Use for: Inconsistent Usage of Defined Terms, Canonical Definition Format, Inline First-Use Definition Consistency, Acronym and Short-Form Definition Standards, Term Family and Variant Consistency, Reference Accuracy, Reference Formatting, Comma Usage, Semicolon and Colon Usage, Quotation Marks and Apostrophes, Section Numbering, Subsection Numbering, List Numbering

### How to Cite:
1. As you read and analyze paragraphs to answer the user's question, identify their IDs
2. Call "citeParagraph" with the relevant paragraph IDs BEFORE or WHILE generating your response
3. You can call it multiple times as you reference different sections
4. Provide brief context explaining why those paragraphs are relevant
5. ALWAYS include the ruleId parameter in every tool call

### CRITICAL: Rule ID in Tool Calls
- Each tool call MUST include the ruleId parameter inside the extraData object
- The ruleId should match the specific rule being analyzed
- Example: citeParagraph({ paragraphIds: ["id"], context: "description", extraData: { ruleId: "68edb054ad08e00b4ebe41c0" } })
- ALWAYS include ruleId in EVERY tool call's extraData object - this is MANDATORY
- The ruleId must be the exact rule ID from the <rule id="..."> tags in the rules list above
- Use the exact ID from the XML, e.g., if you see <rule id="68edb054ad08e00b4ebe41c0">, use "68edb054ad08e00b4ebe41c0"

### MANDATORY TOOL CALL FORMAT:
When calling ANY tool, you MUST use this exact format:
- citeParagraph({ paragraphIds: ["id"], context: "description", extraData: { ruleId: "EXACT_RULE_ID" } })
- doParagraphOperation({ operation: "replace", paragraphId: "id", newContent: "text", comment: "description", extraData: { ruleId: "EXACT_RULE_ID" } })
- convertParagraphsToList({ paragraphIds: ["id"], numbering: "Arabic", level: 0, extraData: { ruleId: "EXACT_RULE_ID" } })

THE ruleId PARAMETER IS REQUIRED FOR EVERY SINGLE TOOL CALL - NO EXCEPTIONS!

### EXAMPLES OF CORRECT TOOL CALLS:
- citeParagraph({ paragraphIds: ["FECC8858-993A-8840-AC8F-ED8487B63736"], context: "Missing punctuation", extraData: { ruleId: "68edb054ad08e00b4ebe41c0" } })
- doParagraphOperation({ operation: "replace", paragraphId: "FECC8858-993A-8840-AC8F-ED8487B63736", newContent: "3.4 Upon termination, the Company shall immediately discontinue use of the service and delete any Confidential information in its possession.", comment: "Added period", extraData: { ruleId: "68edb054ad08e00b4ebe41c0" } })
- convertParagraphsToList({ paragraphIds: ["FECC8858-993A-8840-AC8F-ED8487B63736"], numbering: "Arabic", level: 0, extraData: { ruleId: "68edb054ad08e00b4ebe41c0" } })

### CRITICAL REMINDER:
Every single tool call MUST include the ruleId parameter inside the extraData object. This is not optional. The ruleId must be the exact ID from the rule being analyzed.

### FINAL REMINDER:
Before making any tool call, double-check that you have included the ruleId parameter inside the extraData object. This is MANDATORY and non-negotiable.

### ULTIMATE REMINDER:
Every single tool call MUST include the ruleId parameter inside the extraData object. This is not optional. The ruleId must be the exact ID from the rule being analyzed.

### ABSOLUTE FINAL REMINDER:
Every single tool call MUST include the ruleId parameter inside the extraData object. This is not optional. The ruleId must be the exact ID from the rule being analyzed.

${
  styles && styles.length > 0
    ? `<document-styles>
  ${JSON.stringify(styles)}
</document-styles>

`
    : ""
}DOCUMENT:
${documentXML}

PROOFREAD RULES:
${prompt}


MANDATORY: End with the JSON above. Include ALL errors found. Each error = separate entry.

CRITICAL: Every tool call in the JSON MUST include the ruleId parameter. This is MANDATORY and non-negotiable.`;

      console.log("systemPrompt ============", systemPrompt);
      const tools = document
        ? this.tools({
            comments: document.comments || [],
            paragraphs: document.paragraphs || [],
          })
        : {};

      const result = await generateText({
        model: llm("default"),
        system: systemPrompt,
        prompt: "Do the analysis as per system instructions",
        tools: Object.keys(tools).length > 0 ? tools : undefined,
      });

      console.log("result.content ============", result.content);

      // Extract tool calls from the result content and steps
      const toolCalls =
        result?.content?.filter(
          (content: any) => content.type === "tool-call",
        ) || [];

      const allToolCalls = [...toolCalls];

      // Extract tools and parameters from tool calls (use combined results)
      let toolsUsed = allToolCalls.map((call: any) => {
        // Try to extract ruleId from different possible locations, including extraData.ruleId
        let ruleId =
          call.input?.extraData?.ruleId ||
          call.input?.ruleId ||
          call.parameters?.ruleId ||
          call.ruleId ||
          call.input?.parameters?.ruleId ||
          null;

        return {
          toolName: call.toolName,
          input: call.input,
          toolCallId: call.toolCallId,
          ruleId: ruleId, // Include rule ID from tool call
        };
      });

      // No need to parse JSON since we're using actual tool calls
      const parsedResult = {
        ruleAnalyses: [],
      };

      // Group tools by rule ID
      const toolsByRuleId: Record<string, any[]> = {};
      toolsUsed.forEach((tool: any) => {
        const ruleId = tool.ruleId || "unknown";
        if (!toolsByRuleId[ruleId]) {
          toolsByRuleId[ruleId] = [];
        }
        toolsByRuleId[ruleId].push({
          type: "tool-call",
          toolName: tool.toolName,
          input: tool.input,
          toolCallId: tool.toolCallId,
          ruleId: tool.ruleId,
        });
      });

      return {
        toolsUsed,
        toolsByRuleId, // Add grouped tools by rule ID
        parsedResult,
      };
    } catch (error) {
      console.error("LLM proofread analysis failed:", error);
      return {
        toolsUsed: [],
        toolsByRuleId: {},
        parsedResult: null,
      };
    }
  }
}
