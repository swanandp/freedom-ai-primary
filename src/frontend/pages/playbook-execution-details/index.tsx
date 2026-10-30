import { PlaybookExecuteProgress } from "@/frontend/components/playbook/execute/playbook-execute-progress";
import { PlaybookExecuteRulesList } from "@/frontend/components/playbook/execute/playbook-execute-rules-list";
import { Button } from "@/frontend/components/ui/button";
import { Skeleton } from "@/frontend/components/ui/skeleton";
import {
  usePlaybookExecutionStatus,
  useSuggestAllEditsStatus,
} from "@/frontend/hooks/playbook";
import { PlaybookDetails } from "@/frontend/hooks/playbook/usePlaybookRules";
import { ArrowLeft } from "lucide-react";
import { useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { buildProgressBarSegments } from "@/frontend/lib/playbook-utils";
import { PlaybookExecuteFooter } from "@/frontend/components/playbook/execute/playbook-execute-footer";
import { useExecutePlaybook } from "@/frontend/hooks/playbook/useExecutePlaybook";

/**
 * Page for displaying the details of a playbook execution.
 * NOTE: We hide any suggestions for the rules in this page, as they are not relevant for history.
 * @returns JSX element for the playbook execution details page
 */
const PlaybookExecutionDetailsPage = () => {
  const [playbookDetails, setPlaybookDetails] =
    useState<PlaybookDetails | null>(null);

  const navigate = useNavigate();
  const { id: executionIdFromParams } = useParams<{ id: string }>();
  const location = useLocation();

  const playbookId = location.state?.playbookId ?? "";
  const executionId =
    executionIdFromParams || location.state?.executionId || "";
  const executePlaybook = useExecutePlaybook();

  // Fetch execution status
  const { data: executionStatus } = usePlaybookExecutionStatus({
    executionId: executionId,
    playbookId: playbookId,
    enabled: !!executionId && !!playbookId,
  });

  // Fetch suggestAllEdit status to get toolCalls (similar to execute page)
  const { data: suggestAllEditsStatus } = useSuggestAllEditsStatus({
    playbookId: playbookId,
    executionId: executionId,
    enabled: !!executionId && !!playbookId,
  });

  const suggestAllRules = useMemo(
    () => suggestAllEditsStatus?.data?.rules ?? [],
    [suggestAllEditsStatus?.data?.rules],
  );

  const ruleExecutions = useMemo(
    () => executionStatus?.data?.ruleExecutions ?? [],
    [executionStatus?.data?.ruleExecutions],
  );

  // Merge tool calls from suggestAllEditsStatus into rule executions
  const mergedRuleExecutions = useMemo(() => {
    // No rules to merge, return original executions
    if (suggestAllRules.length === 0) {
      return ruleExecutions;
    }

    // Filter to only rules that have tool calls to merge
    const rulesWithToolCalls = suggestAllRules.filter(
      (rule) => Array.isArray(rule.toolCalls) && rule.toolCalls.length > 0,
    );

    // No tool calls to merge, return original executions
    if (rulesWithToolCalls.length === 0) {
      return ruleExecutions;
    }

    // Create lookup map: ruleId -> toolCalls
    const toolCallsMap = new Map(
      rulesWithToolCalls.map((rule) => [rule.ruleId, rule.toolCalls]),
    );

    // Merge tool calls into each rule execution
    return ruleExecutions.map((execution) => {
      const toolCalls = toolCallsMap.get(execution.ruleId);
      if (!toolCalls || toolCalls.length === 0) {
        // No tool calls for this rule, return unchanged
        return execution;
      }
      // Inject tool calls into the execution
      return {
        ...execution,
        toolCalls,
      };
    });
  }, [ruleExecutions, suggestAllRules]);

  /**
   * Memoized progress bar segments
   */
  const progressBarSegments = useMemo(() => {
    return buildProgressBarSegments(mergedRuleExecutions);
  }, [mergedRuleExecutions]);

  return (
    <div className="flex h-full min-h-0 flex-col pt-2">
      {/* Header */}
      <div className="flex items-start justify-start gap-1 px-5">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate(-1)}
          className="mr-2 flex size-4 items-center justify-center hover:bg-transparent"
        >
          <ArrowLeft size={16} className="text-primary" />
        </Button>
        <div className="flex flex-col gap-0.5">
          {!playbookDetails ? (
            <>
              <Skeleton className="mb-1 h-5 w-48" />
              <Skeleton className="h-4 w-24" />
            </>
          ) : (
            <>
              <div className="text-sm font-medium text-secondary">
                {playbookDetails.title}
              </div>
              <div className="text-xs font-medium text-tertiary">
                {playbookDetails.ruleCount}{" "}
                {`rule${playbookDetails.ruleCount === 1 ? "" : "s"}`}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Progress Indicator */}
      <div className="mt-4 px-5">
        <PlaybookExecuteProgress
          initialStateColor="bg-border-subtle"
          segments={progressBarSegments}
        />
      </div>

      {/* Rules List */}
      <div className="mt-4 flex min-h-0 flex-1 overflow-hidden">
        <PlaybookExecuteRulesList
          playbookId={playbookId}
          executionId={executionId}
          ruleExecutions={mergedRuleExecutions}
          loading={executionStatus?.data?.status === "processing"}
          setPlaybookDetails={setPlaybookDetails}
          className="flex-1"
        />
      </div>

      {/* Execute Footer */}
      <PlaybookExecuteFooter
        playbookId={playbookId}
        executionId={executionId}
        disabled={
          executePlaybook.isPending ||
          executionStatus?.data?.status === "processing"
        }
      />
    </div>
  );
};

export { PlaybookExecutionDetailsPage };
