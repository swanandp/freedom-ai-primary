import type { ProgressSegment } from "@/frontend/components/playbook/execute/playbook-execute-progress";

/**
 * Get indicator color classes based on rule status
 * Used for playbook rule status indicators (starting, fallback, unacceptable)
 *
 * @param status - The status string (e.g., "starting", "fallback", "fallback1", "unacceptable")
 * @returns Tailwind CSS classes for the indicator dot
 */
export function getRuleStatusIndicatorClasses(status?: string): string {
  if (!status) {
    return "border-2 border-border-subtle bg-transparent";
  }

  if (status === "starting") {
    return "bg-green-700 border-2 border-green-100";
  }

  if (status === "unacceptable") {
    return "bg-red-700 border-2 border-red-100";
  }

  // Handle "fallback", "fallback1", "fallback2", etc.
  if (status === "fallback" || status.startsWith("fallback")) {
    return "bg-orange-400 border-2 border-orange-100";
  }

  return "border-2 border-border-subtle bg-transparent";
}

type RuleExecutionLike = {
  matchedPosition?: string | null;
};

/**
 * Build playbook progress bar segments from rule execution results.
 *
 * @param ruleExecutions - Collection of rule executions containing matched positions
 * @returns Segments ready to be rendered in the playbook progress bar
 */
export function buildProgressBarSegments(
  ruleExecutions: RuleExecutionLike[] = [],
): ProgressSegment[] {
  const unacceptableCount = ruleExecutions.filter(
    (rule) => rule?.matchedPosition === "unacceptable",
  ).length;

  const fallbackCount = ruleExecutions.filter((rule) =>
    rule?.matchedPosition?.startsWith("fallback"),
  ).length;

  const startingCount = ruleExecutions.filter(
    (rule) => rule?.matchedPosition === "starting",
  ).length;

  return [
    {
      label: "Unacceptable",
      value: unacceptableCount,
      color: "bg-red-600",
    },
    {
      label: "Fallback",
      value: fallbackCount,
      color: "bg-[#FF9800]",
    },
    {
      label: "Starting",
      value: startingCount,
      color: "bg-green-700",
    },
  ];
}
