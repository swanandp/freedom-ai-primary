import { Button } from "@/frontend/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useLocation, useNavigate, useParams } from "react-router";
import { PlaybookExecuteProgress } from "@/frontend/components/playbook/execute/playbook-execute-progress";
import { PlaybookExecuteRulesList } from "@/frontend/components/playbook/execute/playbook-execute-rules-list";
import { PlaybookExecuteFooter } from "@/frontend/components/playbook/execute/playbook-execute-footer";
import { useExecutePlaybook } from "@/frontend/hooks/playbook/useExecutePlaybook";
import { usePlaybookExecutionStatus } from "@/frontend/hooks/playbook/usePlaybookExecutionStatus";
import { useSuggestAllEditsStatus } from "@/frontend/hooks/playbook/useSuggestAllEditsStatus";
import { useEffect, useMemo, useState } from "react";
import { useAtomValue } from "jotai";
import { uniqueDocumentIdAtom } from "@frontend/atoms/document";
import { getDocument } from "@frontend/lib/office/word/document";
import { toast } from "sonner";
import { PlaybookDetails } from "@/frontend/hooks/playbook/usePlaybookRules";
import { Skeleton } from "@/frontend/components/ui/skeleton";
import { buildProgressBarSegments } from "@/frontend/lib/playbook-utils";

/**
 * Page for running a playbook
 * @returns JSX element for the playbook run page
 */
const PlaybookExecutePage = () => {
  const [playbookDetails, setPlaybookDetails] =
    useState<PlaybookDetails | null>(null);

  const navigate = useNavigate();
  const location = useLocation();
  const { id: playbookIdFromParams } = useParams<{ id: string }>();
  const docId = useAtomValue(uniqueDocumentIdAtom);

  // Get playbookId from URL params first, fallback to location state
  const playbookId =
    playbookIdFromParams ||
    (location.state as { playbookId: string })?.playbookId;

  const executePlaybook = useExecutePlaybook();

  const executionId = executePlaybook.data?.data?.executionId ?? "";

  const { data: executionStatus } = usePlaybookExecutionStatus({
    playbookId,
    executionId,
    enabled: !!executionId,
  });

  // Fetch suggestAllEdit status to get toolCalls
  const { data: suggestAllEditsStatus } = useSuggestAllEditsStatus({
    playbookId: playbookId,
    executionId: executionId,
    enabled: !!executionId && !!playbookId,
  });

  //Important for deubbing - keeping this.
  console.log(
    "suggestAllEditsStatus.data: index changed",
    suggestAllEditsStatus?.data,
  );

  const suggestAllRules = useMemo(
    () => suggestAllEditsStatus?.data?.rules ?? [],
    [suggestAllEditsStatus?.data?.rules],
  );

  const ruleExecutions = useMemo(
    () => executionStatus?.data?.ruleExecutions ?? [],
    [executionStatus?.data?.ruleExecutions],
  );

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

  //Important for deubbing a prod issue - keeping this.
  useEffect(() => {
    console.log(
      "suggestAllEditsStatus.data.status: changed",
      suggestAllEditsStatus?.data?.status,
      suggestAllEditsStatus?.data,
    );
  }, [suggestAllEditsStatus?.data?.status]);

  useEffect(() => {
    const executeOnMount = async () => {
      if (!docId) {
        toast.error("Unable to execute playbook", {
          description: "Document ID not available",
          position: "bottom-center",
        });
        return;
      }

      try {
        const document = await getDocument();
        executePlaybook.mutate({
          playbookId,
          docId,
          document,
        });
      } catch (error) {
        console.error("Failed to execute playbook:", error);
        toast.error("Failed to execute playbook", {
          description: error instanceof Error ? error.message : "Unknown error",
          position: "bottom-center",
        });
      }
    };

    executeOnMount();
  }, []);

  /**
   * Memoized progress bar segments
   */
  const progressBarSegments = useMemo(() => {
    return buildProgressBarSegments(mergedRuleExecutions);
  }, [mergedRuleExecutions]);

  return (
    <div className="relative flex h-full min-h-0 flex-col pt-2">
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
          loading={
            executePlaybook.isPending ||
            executionStatus?.data?.status === "processing"
          }
          setPlaybookDetails={setPlaybookDetails}
          className="flex-1"
        />
      </div>

      {/* Footer */}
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

export { PlaybookExecutePage };
