import { PrismaClient } from "@prisma/client";
import { generateObject } from "ai";
import { z } from "zod";
import { llm } from "@backend/lib/llm";
import { paragraphsToXML } from "@backend/lib/xml";
import { PlaybookNotFoundError } from "../playbook/playbook.exceptions";

const playbookAnalysisSchema = z.object({
  overallAnalysis: z
    .string()
    .describe("Overall analysis of document compliance"),
  ruleAnalyses: z
    .array(
      z.object({
        ruleId: z.string().describe("ID of the rule being analyzed"),
        matchedPosition: z
          .enum([
            "starting",
            "unacceptable",
            "fallback1",
            "fallback2",
            "fallback3",
          ])
          .describe("The position that best matches the document"),
        status: z
          .enum(["starting", "fallback", "unacceptable"])
          .describe("The status of the match"),
        reasoning: z
          .string()
          .describe("Detailed reasoning for the match decision"),
        confidence: z
          .number()
          .min(0)
          .max(1)
          .describe("Confidence score from 0.0 to 1.0"),
      }),
    )
    .describe("Analysis for each rule"),
});

export class PlaybookExecutionService {
  constructor(private db: PrismaClient) {}

  public async startPlaybookExecution(
    playbookId: string,
    docId: string,
    ownerId: string,
    document: any,
    customPrompt?: string,
  ): Promise<string> {
    // Create execution record
    const execution = await this.db.playbookExecution.create({
      data: {
        playbookId,
        docId,
        userId: ownerId,
        status: "processing",
      },
    });

    const executionId = execution.id;

    // Process asynchronously
    this.processPlaybookExecutionAsync(
      executionId,
      playbookId,
      document,
      customPrompt,
    );

    return executionId;
  }

  public async getExecutionStatus(executionId: string, ownerId: string) {
    const execution = await this.db.playbookExecution.findFirst({
      where: {
        id: executionId,
        userId: ownerId,
      },
      include: {
        ruleExecutions: true,
      },
    });

    if (!execution) {
      throw new PlaybookNotFoundError();
    }

    return execution;
  }

  private async processPlaybookExecutionAsync(
    executionId: string,
    playbookId: string,
    document: any,
    customPrompt?: string,
  ) {
    try {
      // Get playbook and rules
      const playbook = await this.db.playbook.findUnique({
        where: { id: playbookId },
        include: { rules: true },
      });

      if (!playbook) {
        throw new PlaybookNotFoundError();
      }

      // Extract document text
      const documentXML = paragraphsToXML(document.paragraphs);

      // Create analysis prompt
      const prompt = this.createPlaybookAnalysisPrompt(
        playbook,
        playbook.rules,
        // documentText,
        documentXML,
        customPrompt,
      );

      // Analyze with LLM
      const analyses = await this.analyzePlaybookWithLLM(prompt);

      // Create rule executions
      const ruleExecutions = analyses.map((analysis) => ({
        playbookExecutionId: executionId,
        ruleId: analysis.ruleId,
        matchedPosition: analysis.matchedPosition,
        status: analysis.status,
        reasoning: analysis.reasoning,
      }));

      await this.db.ruleExecution.createMany({
        data: ruleExecutions,
      });

      // Update execution status
      const matchedCount = analyses.filter(
        (a) => a.status !== "no_match",
      ).length;
      const status =
        matchedCount === 0
          ? "failed"
          : matchedCount === analyses.length
            ? "completed"
            : "partial";

      await this.db.playbookExecution.update({
        where: { id: executionId },
        data: { status },
      });
    } catch (error) {
      console.error("Playbook execution failed:", error);
      await this.db.playbookExecution.update({
        where: { id: executionId },
        data: { status: "failed" },
      });
    }
  }

  private createPlaybookAnalysisPrompt(
    _playbook: any,
    rules: any[],
    // documentText: string,
    documentXML: string,
    customPrompt?: string,
  ): string {
    const rulesXML = rules
      .map((rule) => {
        const fallbacksXML =
          rule.fallbacks && Array.isArray(rule.fallbacks)
            ? rule.fallbacks
                .map(
                  (fb: any, fbIndex: number) =>
                    `    <fallback id="${fbIndex + 1}">${fb.text}</fallback>`,
                )
                .join("\n")
            : "    <fallback>No fallbacks defined</fallback>";

        return `<rule id="${rule.id}">
  <title>${rule.title}</title>
  <starting>${rule.starting}</starting>
  <unacceptable>${rule.unacceptable}</unacceptable>
  <fallbacks>
${fallbacksXML}
  </fallbacks>
  ${rule.reasoning ? `<reasoning>${rule.reasoning}</reasoning>` : ""}
</rule>`;
      })
      .join("\n\n");

    return `Analyze the following document against the playbook rules and determine which rule positions best match the document content.

DOCUMENT (XML Format):
${documentXML}

PLAYBOOK RULES:
${rulesXML}

ANALYSIS INSTRUCTIONS:
1. For each rule, determine which position (starting, unacceptable, or fallback) best matches the document
2. Consider the document structure, content, and context
3. Provide detailed reasoning for each match decision, ensure all clauses in the rules are mentioned and how is it matched in the document.
4. Assign confidence scores (0.0 to 1.0) for each analysis
5. If no position matches well, use "unacceptable" status
6. If doesn't match the starting position and has no fallbacks, use "unacceptable" status
7. if the document is more favorable than the starting position, use "starting" status
8. if the document is more unacceptable than the unacceptable position, use "unacceptable" status
9. Never give back fallback as position, if No fallbacks defined.
10. NO ids (paragraph ids, or rule ids or any alphanumer ids ) are allowed in the reasoning.

${customPrompt ? `\nCUSTOM INSTRUCTIONS:\n${customPrompt}\n` : ""}

RESPONSE FORMAT (JSON):
{
  "overallAnalysis": "Overall analysis of document compliance with playbook",
  "ruleAnalyses": [
    {
      "ruleId": "rule_id",
      "matchedPosition": "starting|unacceptable|fallback1|fallback2|fallback3",
      "status": "starting|fallback|unacceptable",
      "reasoning": "Detailed reasoning for the match decision",
      "confidence": 0.0-1.0
    }
  ]
}

Analyze the document against all playbook rules and provide detailed matching analysis.`;
  }

  private async analyzePlaybookWithLLM(prompt: string): Promise<
    Array<{
      ruleId: string;
      matchedPosition: string;
      status: string;
      reasoning: string;
      confidence: number;
    }>
  > {
    try {
      const systemPrompt = `You are an AI assistant that analyzes documents against playbook rules.

Your task is to:
1. Analyze how well a document matches different rule positions
2. Determine the best matching position for each rule
3. Provide detailed reasoning for your decisions, ensure all clauses in the rules are mentioned and how is it matched in the document.
4. Assign confidence scores to your analyses
5. Ensure all the points mentioned in the rule is explained in the reasoning, how it is matched in the document and how it justifies the position match.

${prompt}

Be thorough in your analysis and provide accurate matching decisions.`;

      const result = await generateObject({
        model: llm("playbook"),
        system: systemPrompt,
        messages: [
          {
            role: "user",
            content: "Analyze the document against the playbook rules",
          },
        ],
        schema: playbookAnalysisSchema,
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

      return (result as any).object.ruleAnalyses;
    } catch (error) {
      console.error("LLM analysis failed:", error);
      return [];
    }
  }
}

export default PlaybookExecutionService;
