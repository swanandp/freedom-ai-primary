import { useState, useEffect } from "react";
import { ProofreadCategoriesPage } from "./proofread-categories";
import { ProofreadRulesPage } from "./proofread-rules";
import { useExecuteProofread } from "@frontend/hooks/proofread/useProofreadExecution";
import { useProofreadExecutionStatus } from "@frontend/hooks/proofread/useProofreadExecutionStatus";
import {
  useProofreadCategories,
  type ProofreadCategory,
} from "@frontend/hooks/proofread/useProofreadCategories";
import { getDocumentId } from "@frontend/lib/office/word/document-context";
import { getDocument } from "@frontend/lib/office/word/document";

export type ProofreadRuleResult = {
  ruleId: string;
  ruleTitle: string;
  status: "completed" | "failed";
  findings: string[];
  suggestions: string[];
  error?: string;
  changes?: Array<{
    id: string;
    type: "error" | "suggestion" | "correction";
    description: string;
    originalText?: string;
    correctedText?: string;
    paragraphId?: string;
    citation: {
      tool: string;
      parameters: Record<string, any>;
      comment: string;
    };
    timestamp: string;
  }>;
  toolsUsed?: Array<{
    toolName: string;
    parameters: Record<string, any>;
    toolCallId: string;
    timestamp: string;
    status: "success" | "failed";
    output?: string;
  }>;
};

type ProofreadPageState = {
  view: "categories" | "rules";
  selectedCategory?: ProofreadCategory;
  executionId?: string;
  runId?: string;
  categoryData?: any;
  categoryExecutionId?: string;
};

const ProofreadPage = () => {
  const [proofreadPageState, setProofreadPageState] =
    useState<ProofreadPageState>({
      view: "categories",
    });

  // Polling and run management state
  const [isRunningAll, setIsRunningAll] = useState(false);
  const [currentRunId, setCurrentRunId] = useState<string | null>(null);

  const executeProofreadMutation = useExecuteProofread();

  // Use the existing polling hook
  const { data: runStatus } = useProofreadExecutionStatus({
    executionId: currentRunId || "",
    enabled: !!currentRunId,
  });

  // Update isRunningAll state based on status
  useEffect(() => {
    const status = runStatus?.data?.status;

    // Stop running if completed or failed
    if (status === "completed" || status === "failed") {
      setIsRunningAll(false);
      return;
    }

    // Stop running if all categories have tools used (completed execution)
    const allCategoriesHaveTools = runStatus?.data?.categories?.every(
      (category) => {
        return category.results?.some(
          (result: any) => result.toolsUsed && result.toolsUsed.length > 0,
        );
      },
    );

    if (allCategoriesHaveTools) {
      setIsRunningAll(false);
    }
  }, [runStatus?.data?.status, runStatus?.data?.categories]);

  const { data: categories, isLoading, error } = useProofreadCategories();

  // Set currentRunId to "latest" immediately since we always use latest
  useEffect(() => {
    if (!currentRunId) {
      setCurrentRunId("latest");
    }
  }, [currentRunId]);

  const handleCategorySelect = (
    category: ProofreadCategory,
    runId?: string,
    categoryData?: any,
    categoryExecutionId?: string,
  ) => {
    setProofreadPageState({
      view: "rules",
      selectedCategory: category,
      runId: runId,
      categoryData: categoryData,
      categoryExecutionId: categoryExecutionId,
    });
  };

  const handleRunAllProofread = async (selectedCategories?: string[]) => {
    try {
      setIsRunningAll(true);

      // Get document data and ID
      const [document, documentId] = await Promise.all([
        getDocument(),
        getDocumentId(),
      ]);

      const response = await executeProofreadMutation.mutateAsync({
        documentId,
        document,
        ...(selectedCategories &&
          selectedCategories.length > 0 && {
            categoryFilter: selectedCategories,
          }),
      });

      if (response.data?.executionId) {
        setCurrentRunId(response.data.executionId);
      }
    } catch (error) {
      console.error("Failed to run all proofread:", error);
      setIsRunningAll(false);
    }
  };

  const handleBackToCategories = () => {
    setProofreadPageState({
      view: "categories",
    });
  };

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-sm">Loading proofread categories...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-sm text-red-600">
          Error loading categories: {error.message}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      {proofreadPageState.view === "categories" && executeProofreadMutation && (
        <ProofreadCategoriesPage
          categories={categories || []}
          isRunningAll={isRunningAll}
          currentRunId={currentRunId}
          runStatus={runStatus}
          executeProofreadMutation={executeProofreadMutation}
          onRunAllProofread={handleRunAllProofread}
          onCategorySelect={handleCategorySelect}
        />
      )}

      {proofreadPageState.view === "rules" &&
        proofreadPageState.selectedCategory && (
          <ProofreadRulesPage
            category={proofreadPageState.selectedCategory}
            runId={proofreadPageState.runId}
            categoryData={proofreadPageState.categoryData}
            onBack={handleBackToCategories}
          />
        )}
    </div>
  );
};

export default ProofreadPage;
