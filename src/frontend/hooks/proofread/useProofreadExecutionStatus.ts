import { useQuery } from "@tanstack/react-query";
import { hc } from "@frontend/lib/hc";
import { APIResponse } from "@shared/responses";
import { getDocumentId } from "@frontend/lib/office/word/document-context";

interface ProofreadExecutionStatus {
  executionId: string;
  status: string;
  totalRules: number;
  completedRules: number;
  failedRules: number;
  totalIssues: number; // Count of tools as issues
  progress: number;
  categories: Array<{
    categoryId: string;
    categoryTitle: string;
    status: string;
    totalRules: number;
    completedRules: number;
    failedRules: number;
    results?: Array<{
      toolsUsed?: Array<any>;
      [key: string]: any;
    }>;
  }>;
  startedAt: string;
  completedAt?: string;
}

/**
 * Query key factory for proofread execution status
 */
export const proofreadExecutionStatusQueryKey = (executionId: string) =>
  ["proofreadExecutionStatus", executionId] as const;

/**
 * Base query key for invalidating all proofread execution status queries
 */
export const proofreadExecutionStatusQueryKeyBase = [
  "proofreadExecutionStatus",
] as const;

/**
 * Hook to get proofread run status
 */
export const useProofreadExecutionStatus = ({
  executionId,
  enabled,
}: {
  executionId: string;
  enabled: boolean;
}) => {
  return useQuery<APIResponse<ProofreadExecutionStatus>, Error>({
    queryKey: proofreadExecutionStatusQueryKey(executionId),
    queryFn: async () => {
      const documentId = await getDocumentId();
      const response = await hc.v1.proofread.execute[":executionId"].$get({
        param: { executionId },
        query: { documentId },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(
          errorData.message || "Failed to fetch proofread run status",
        );
      }
      return response.json();
    },
    refetchOnMount: true, // Always refetch when component mounts to avoid stale data
    refetchInterval: (query) => {
      // Poll every 5 seconds if status is running or pending, stop when completed or failed
      const status = query.state.data?.data?.status;

      // Stop polling if completed or failed
      if (status === "completed" || status === "failed") {
        console.info(
          "[useProofreadExecutionStatus] Polling stopped: status is",
          status,
        );
        return false;
      }

      // Stop polling if all categories have tools used (completed execution)
      const allCategoriesHaveTools = query.state.data?.data?.categories?.every(
        (category) => {
          return category.results?.some(
            (result: any) => result.toolsUsed && result.toolsUsed.length > 0,
          );
        },
      );

      if (allCategoriesHaveTools) {
        console.info(
          "[useProofreadExecutionStatus] Polling stopped: all categories have tools used",
        );
        return false;
      }

      console.log(
        "Polling status:",
        status,
        "Interval:",
        status === "running" || status === "pending" ? 5000 : false,
      );
      return status === "running" || status === "pending" ? 5000 : false;
    },
    enabled: enabled && !!executionId,
  });
};
