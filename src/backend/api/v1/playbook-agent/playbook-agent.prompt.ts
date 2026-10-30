/**
 * Playbook Agent Prompts
 * Contains all prompt generation functions for playbook agent operations
 */

/**
 * Create a focused prompt for rule suggestions
 */
export function createRuleSuggestionPrompt(
  rule: any,
  //   documentText: string,
  documentXML: string,
  position: string,
  styles?: Array<{ style: any; font: any }>,
): string {
  const fallbacksXML =
    rule.fallbacks && Array.isArray(rule.fallbacks)
      ? rule.fallbacks
          .map(
            (fb: any, fbIndex: number) =>
              `    <fallback id="${fbIndex + 1}">${fb.text}</fallback>`,
          )
          .join("\n")
      : "    <fallback>No fallbacks defined</fallback>";

  const stylesSection =
    styles && styles.length > 0
      ? `
<document-styles>
  ${JSON.stringify(styles)}
</document-styles>
`
      : "";

  return `Analyze the following document and provide suggestions for improving the "${position}" position of this specific rule.

DOCUMENT (XML Format):
${documentXML}${stylesSection}

RULE TO ANALYZE:
<rule id="${rule.id}">
  <title>${rule.title}</title>
  <starting>${rule.starting}</starting>
  <unacceptable>${rule.unacceptable}</unacceptable>
  <fallbacks>
${fallbacksXML}
  </fallbacks>
  ${rule.reasoning ? `<reasoning>${rule.reasoning}</reasoning>` : ""}
</rule>

ANALYSIS INSTRUCTIONS:
1. Focus specifically on the "${position}" position of this rule
2. Analyze how well the current "${position}" text matches the document content
3. Provide specific suggestions for improving the "${position}" text
4. Consider the document structure, context, and content
5. Suggest alternative wording that would better match the document
6. Provide reasoning for your suggestions
7. Reasoning text should contain the breakdown of what all positions have been matched, what have been found acceptable, and give the final verdict.
8. When generating text, stick format the text using document-styles

RESPONSE FORMAT (JSON):
{
  "currentMatch": {
    "reasoning": "How well the current ${position} text matches the document"
  },
  "suggestions": [
    {
      "text": "Improved ${position} text suggestion",
      "reasoning": "Why this suggestion is better",
    }
  ],
  "overallAnalysis": "Overall analysis of the rule's ${position} position"
}

Analyze the rule's ${position} position and provide detailed suggestions.`;
}

/**
 * Generate a prompt for rule enhancement
 */
export function generateRuleEnhancementPrompt(rule: {
  title: string;
  starting: string;
  unacceptable: string;
  fallbacks?: any;
  reasoning?: string;
}): string {
  const fallbacksText =
    rule.fallbacks && Array.isArray(rule.fallbacks) && rule.fallbacks.length > 0
      ? `\n- Fallbacks: ${JSON.stringify(rule.fallbacks)}`
      : "";

  return `You are an expert at improving LEGAL playbook rules for legal document analysis. 
  Your task is to enhance the following rule to make it clearer, more specific, and more effective.

CURRENT RULE:
- Title: ${rule.title}
- Starting Position: ${rule.starting}
- Unacceptable: ${rule.unacceptable}${fallbacksText}${
    rule.reasoning ? `\n- Reasoning: ${rule.reasoning}` : ""
  }

ENHANCEMENT REQUIREMENTS:
1. Improve clarity and specificity of the starting position
2. Make the unacceptable condition more precise and actionable
3. If fallbacks exist, enhance them to be more descriptive and useful
4. Ensure the enhanced rule is more effective for document analysis
5. Maintain the original intent while improving the language
6. Make the rule more professional and comprehensive
7. DO NOT INCREASE THE WORDCOUNT.

Please provide:
1. Enhanced starting position (clearer, more structed text)
2. Enhanced unacceptable condition (more precise)
3. Enhanced fallbacks (if applicable)
4. Enhanced reasoning (if applicable)
5. List of specific improvements made
6. Ensure the ehanced text is not longer than the original text.
7. DO NOT INCREASE THE SCOPE OR ASSUME ANYTHING.

Focus on making the rule more actionable and effective for AI document analysis.`;
}

/**
 * Generate system prompt for rule enhancement LLM analysis
 */
export function generateRuleEnhancementSystemPrompt(prompt: string): string {
  return `You are an expert AI assistant that enhances playbook rules for document analysis.

Your task is to:
1. Analyze the current rule text
2. Improve clarity, specificity, and effectiveness
3. Provide enhanced versions of all rule components
4. List specific improvements made

${prompt}

RESPONSE FORMAT (JSON):
{
  "enhancedRule": {
    "starting": "Enhanced starting position text",
    "unacceptable": "Enhanced unacceptable condition text",
    "fallbacks": ["Enhanced fallback 1", "Enhanced fallback 2"],
    "reasoning": "Enhanced reasoning text"
  },
  "improvements": [
    "Specific improvement 1",
    "Specific improvement 2",
    "Specific improvement 3"
  ]
}

Provide the enhanced rule with all improvements.`;
}

/**
 * Generate a focused prompt for document editing to match a specific rule
 */
export function generateEditPrompt(
  rule: {
    title: string;
    starting: string;
    unacceptable?: string;
    fallbacks?: any;
    exampleLanguage?: {
      starting?: string;
      unacceptable?: string;
    };
  },
  position: string = "starting",
): string {
  // Get the text for the specific position
  let positionText = "";
  let positionLabel = "";

  let fallbacksText =
    rule.fallbacks && Array.isArray(rule.fallbacks) && rule.fallbacks.length > 0
      ? `\n- Fallbacks: ${JSON.stringify(rule.fallbacks)}`
      : "";

  if (position === "starting") {
    positionText = rule.starting;
    positionLabel = "Starting Position";
    fallbacksText = "";
  } else if (position.startsWith("fallback")) {
    const fallbackIndex = parseInt(position.replace("fallback", "")) - 1;
    if (
      rule.fallbacks &&
      Array.isArray(rule.fallbacks) &&
      rule.fallbacks[fallbackIndex]
    ) {
      positionText = rule.fallbacks[fallbackIndex].text || "";
      positionLabel = `Fallback ${fallbackIndex + 1}`;
    } else {
      positionText = rule.starting; // fallback to starting if fallback not found
      positionLabel = "Starting Position";
    }
  } else {
    // Default to starting if position is invalid
    positionText = rule.starting;
    positionLabel = "Starting Position";
  }

  const exampleLanguageText = rule.exampleLanguage
    ? `\n- Example Language:
  ${rule.exampleLanguage.starting ? `  - Starting: ${rule.exampleLanguage.starting}` : ""}`
    : "";

  return `EDIT documents using available tools to match playbook rules. Ensure all points in the rules are considered when suggesting edits.

RULE TO MATCH:
- Title: ${rule.title}
- ${positionLabel}: ${positionText}${fallbacksText}${exampleLanguageText}

TASK:
Edit the document to match the "${positionText}" ${positionLabel.toLowerCase()} of this rule. Use the available tools to:

1. Analyze the current document structure and content
2. Identify what needs to be changed in the document to match the ${positionLabel.toLowerCase()}
3. Make specific edits to the document using the available tools
4. Ensure the document content aligns with the rule's ${positionLabel.toLowerCase()}${
    rule.exampleLanguage
      ? `
5. IMPORTANT: Match the example language style and tone if provided in the exampleLanguage section
6. make sure you take the tone, nature and style of the entire contract and draft the clause in a legal style. DO NOT DRAFT the clause as a mere restatement of the instructions. The clause should look, feel and sound like a lawyer has drafted the clause.
7. IMPORTANT: DO NOT change paragraphs or clauses not related to this rule.
`
      : ""
  }

Focus on editing the document content, not the rule. The goal is to make the document match the rule's ${positionLabel.toLowerCase()} requirements.

CRITICAL:: 
-ALWAYS SUGGEST SOME EDITS 
- Exclude - citeParagraph tool call.

Exclude acceptAllSuggestions tool call. and use all other tools.
`;
}
