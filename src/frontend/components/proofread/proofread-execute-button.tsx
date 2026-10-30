import { useState, useEffect } from "react";
import { Button } from "@/frontend/components/ui/button";
import { Badge } from "@/frontend/components/ui/badge";
import { useExecuteProofread } from "@/frontend/hooks/proofread/useProofreadExecution";
import { useProofreadExecutionStatus } from "@/frontend/hooks/proofread/useProofreadExecutionStatus";
import { CheckCircle, Play, Loader2 } from "lucide-react";

interface ProofreadExecuteButtonProps {
  documentId: string;
  document?: any;
  className?: string;
}

export const ProofreadExecuteButton = ({
  documentId,
  document,
  className,
}: ProofreadExecuteButtonProps) => {
  const [runId, setRunId] = useState<string | null>(null);
  const [isExecuting, setIsExecuting] = useState(false);

  const executeProofread = useExecuteProofread();
  const executionStatus = useProofreadExecutionStatus({
    executionId: runId || "",
    enabled: !!runId && isExecuting,
  });

  // Handle execution completion
  useEffect(() => {
    if (executionStatus.data?.data?.status === "completed") {
      setIsExecuting(false);
    } else if (executionStatus.data?.data?.status === "failed") {
      setIsExecuting(false);
    }
  }, [executionStatus.data?.data?.status]);

  const handleExecute = async () => {
    try {
      setIsExecuting(true);
      const response = await executeProofread.mutateAsync({
        documentId,
        document,
      });

      if (response.data?.executionId) {
        setRunId(response.data.executionId);
      }
    } catch (error) {
      setIsExecuting(false);
      console.error("Failed to start proofread execution:", error);
    }
  };

  const isRunning =
    isExecuting &&
    (executionStatus.data?.data?.status === "running" ||
      executionStatus.data?.data?.status === "pending");
  const isCompleted = executionStatus.data?.data?.status === "completed";
  const isFailed = executionStatus.data?.data?.status === "failed";

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Execute Button */}
      <div className="flex items-center gap-2">
        <Button
          onClick={handleExecute}
          disabled={executeProofread.isPending || isExecuting}
          className="flex items-center gap-2"
        >
          {executeProofread.isPending || isRunning ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : isCompleted ? (
            <CheckCircle className="h-4 w-4" />
          ) : (
            <Play className="h-4 w-4" />
          )}
          {executeProofread.isPending || isRunning
            ? "Starting..."
            : isCompleted
              ? "Completed"
              : isFailed
                ? "Failed"
                : "Execute All Rules"}
        </Button>

        {executionStatus.data?.data && (
          <div className="flex items-center gap-2">
            <Badge
              variant={
                isCompleted ? "default" : isFailed ? "destructive" : "secondary"
              }
            >
              {executionStatus.data.data.status}
            </Badge>
            <span className="text-sm text-muted-foreground">
              {executionStatus.data.data.completedRules} /{" "}
              {executionStatus.data.data.totalRules} rules
            </span>
          </div>
        )}
      </div>

      {/* Progress Display */}
      {isRunning && executionStatus.data?.data && (
        <div className="text-sm text-muted-foreground">
          Progress: {executionStatus.data.data.completedRules}/
          {executionStatus.data.data.totalRules} rules
        </div>
      )}

      {/* Category Progress */}
      {isRunning && executionStatus.data?.data?.categories && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium">Progress by Category</h4>
          <div className="space-y-1">
            {executionStatus.data.data.categories.map((category) => (
              <div
                key={category.categoryId}
                className="flex items-center justify-between text-xs"
              >
                <span className="truncate">{category.categoryTitle}</span>
                <div className="flex items-center gap-2">
                  <span>
                    {category.completedRules}/{category.totalRules}
                  </span>
                  <Badge variant="outline" className="text-xs">
                    {category.status}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Results Summary */}
      {isCompleted && executionStatus.data?.data && (
        <div className="rounded-lg border bg-green-50 p-3">
          <div className="flex items-center gap-2 text-green-700">
            <CheckCircle className="h-4 w-4" />
            <span className="font-medium">
              Proofread completed successfully!
            </span>
          </div>
          <div className="mt-2 text-sm text-green-600">
            Processed {executionStatus.data.data.completedRules} rules across
            all categories
          </div>
        </div>
      )}

      {/* Error Summary */}
      {isFailed && executionStatus.data?.data && (
        <div className="rounded-lg border bg-red-50 p-3">
          <div className="flex items-center gap-2 text-red-700">
            <span className="font-medium">Proofread execution failed</span>
          </div>
          <div className="mt-2 text-sm text-red-600">
            {executionStatus.data.data.failedRules} rules failed to execute
          </div>
        </div>
      )}
    </div>
  );
};
