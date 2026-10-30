import { useState } from "react";
import { useProofreadExecutionStatus } from "@frontend/hooks/proofread/useProofreadExecutionStatus";
import { useProofreadRules } from "@frontend/hooks/proofread/useProofreadRules";
import { CategoryResultItem } from "./category-result-item";
import { Button } from "@frontend/components/ui/button";
import { Badge } from "@frontend/components/ui/badge";
import { ArrowLeft, CheckCircle } from "lucide-react";
import {
  type ProofreadCategory,
  type ProofreadRule,
} from "@frontend/hooks/proofread/useProofreadCategories";

interface ProofreadRulesPageProps {
  category: ProofreadCategory;
  runId?: string;
  categoryData?: any;
  onBack: () => void;
}

export const ProofreadRulesPage = ({
  category,
  runId,
  categoryData,
  onBack,
}: ProofreadRulesPageProps) => {
  const [executedTools, setExecutedTools] = useState<Set<string>>(new Set());

  const { data: rules, isLoading } = useProofreadRules({
    categoryId: category.id,
  });

  // Fetch run status using latest execution
  const { data: executionStatus } = useProofreadExecutionStatus({
    executionId: "latest",
    enabled: true,
  });

  // Get category results from run status or passed categoryData
  const getCategoryResults = () => {
    // Use passed categoryData if available, otherwise fetch from API
    if (categoryData) {
      return categoryData;
    }
    if (
      !executionStatus?.data?.categories ||
      executionStatus.data.categories.length === 0
    )
      return null;
    // Since we're filtering by category, there should be only one category in the response
    return executionStatus.data.categories[0];
  };

  const categoryResults = getCategoryResults();

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-start justify-start gap-1 px-5 py-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={onBack}
          className="mt-0.5 mr-2 size-4 hover:bg-transparent"
        >
          <ArrowLeft size={16} color="var(--primary)" />
        </Button>

        <div className="flex flex-col gap-0.5">
          <div className="text-sm font-medium text-primary">
            {category.title}
          </div>
          <div className="text-xs font-medium text-secondary">
            {category.description}
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="flex h-full items-center justify-center">
          <div className="text-sm">Loading rules...</div>
        </div>
      ) : (
        <div className="flex-1 overflow-auto p-4">
          {(runId && categoryResults) || categoryData ? (
            <div className="space-y-6">
              {/* Rule Results with Tools Table */}
              {categoryResults.results &&
                categoryResults.results.length > 0 && (
                  <div className="space-y-4">
                    {categoryResults.results.map((result: any) => (
                      <CategoryResultItem
                        key={result.ruleId}
                        result={result}
                        executedTools={executedTools}
                        onToolExecuted={(toolId) => {
                          setExecutedTools(
                            (prev) => new Set([...prev, toolId]),
                          );
                        }}
                      />
                    ))}
                  </div>
                )}
            </div>
          ) : (
            <>
              <div className="mb-4">
                <h2 className="mb-2 text-lg font-medium">
                  Rules in this category
                </h2>
                <p className="text-sm text-muted-foreground">
                  These rules will be executed when you run the proofread check.
                </p>
              </div>

              <div className="grid gap-3">
                {rules?.map((rule: ProofreadRule) => (
                  <div
                    key={rule.id}
                    className="rounded-md border-[0.5px] border-border-subtle bg-block-bg p-3 drop-shadow-xs transition-shadow hover:shadow-sm"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between">
                        <div className="space-y-1">
                          <h3 className="text-sm font-medium">{rule.title}</h3>
                          <p className="text-xs text-muted-foreground">
                            {rule.description}
                          </p>
                        </div>
                        <Badge variant="outline" className="ml-2">
                          <CheckCircle className="mr-1 h-3 w-3" />
                          Active
                        </Badge>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
