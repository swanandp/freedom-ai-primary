import { useMutation, useQueryClient } from "@tanstack/react-query";
import { hc } from "@frontend/lib/hc";
import { toast } from "sonner";
import { APIResponse } from "@shared/responses";
import { proofreadExecutionStatusQueryKeyBase } from "./useProofreadExecutionStatus";

interface ExecuteProofreadRequest {
  documentId: string;
  document?: any;
  categoryFilter?: string[];
}

interface ExecuteProofreadResponse {
  executionId: string;
  status: string;
  totalRules: number;
  message: string;
}

/**
 * Hook to execute proofread for all categories
 */
export const useExecuteProofread = () => {
  const queryClient = useQueryClient();

  return useMutation<
    APIResponse<ExecuteProofreadResponse>,
    Error,
    ExecuteProofreadRequest
  >({
    mutationFn: async (data) => {
      const response = await hc.v1.proofread.execute.$post({
        json: data,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to execute proofread");
      }
      return response.json();
    },
    onSuccess: (data) => {
      // Invalidate all proofread execution status queries to ensure fresh data
      // This includes "latest" and any specific executionId queries
      queryClient.invalidateQueries({
        queryKey: proofreadExecutionStatusQueryKeyBase,
      });

      toast.success("Proofread execution started", {
        description: `Processing ${data.data?.totalRules} rules across all categories`,
        position: "bottom-center",
      });
    },
    onError: (error) => {
      toast.error("Failed to start proofread execution", {
        description: error.message,
        position: "bottom-center",
      });
    },
  });
};
