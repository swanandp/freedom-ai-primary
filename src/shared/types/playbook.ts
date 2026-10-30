/**
 * Playbook visibility options
 */
export type PlaybookVisibility = "private" | "shared";

/**
 * Playbook filter options
 */
export type PlaybookFilter = "all" | PlaybookVisibility;

/**
 * Rule enhancement mode options
 */
export type RuleEnhancementMode = "add" | "edit";

/**
 * Fallback text with optional example language and priority
 */
export interface Fallback {
  text: string;
  exampleLanguage?: string;
  priority: number;
}

/**
 * Rule form data structure
 */
export interface RuleFormData {
  title: string;
  startingPosition: string;
  exampleLanguage?: {
    starting?: string;
    unacceptable?: string;
  };
  unacceptablePosition: string;
  fallbacks: Array<Fallback>;
}

/**
 * Enhanced rule data from AI enhancement
 */
export interface EnhancedRuleData {
  starting?: string;
  unacceptable?: string;
  fallbacks?: Fallback[];
  exampleLanguage?: {
    starting?: string;
    unacceptable?: string;
  };
}
