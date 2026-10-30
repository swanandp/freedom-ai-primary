import { Button } from "@frontend/components/ui/button";
import { Checkbox } from "@frontend/components/ui/checkbox";
import { ChevronRight, Loader2 } from "lucide-react";
import { type ProofreadCategory } from "@frontend/hooks/proofread/useProofreadCategories";
import {
  getCategoryIcon,
  getCategoryColor,
  PROOFREAD_CATEGORY_CONFIGS,
} from "@frontend/constants/proofread-categories";
import { useState, useMemo, useEffect, useRef } from "react";
import { PlaybookExecuteProgress } from "@frontend/components/playbook/execute/playbook-execute-progress";
import { cn } from "@/frontend/lib/utils";

interface ProofreadCategoriesPageProps {
  categories: ProofreadCategory[];
  isRunningAll: boolean;
  currentRunId: string | null;
  runStatus: any;
  executeProofreadMutation?: any;
  onRunAllProofread: (selectedCategories?: string[]) => void;
  onCategorySelect?: (
    category: ProofreadCategory,
    runId?: string,
    categoryData?: any,
    categoryExecutionId?: string,
  ) => void;
}

export const ProofreadCategoriesPage = ({
  categories,
  isRunningAll,
  currentRunId,
  runStatus,
  executeProofreadMutation,
  onRunAllProofread,
  onCategorySelect,
}: ProofreadCategoriesPageProps) => {
  // Selectable mode state
  const [isSelectableMode, setIsSelectableMode] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const wasRunningRef = useRef(false);

  // Helper functions for category selection
  const handleCategoryToggle = (categoryId: string) => {
    setSelectedCategories((prev) =>
      prev.includes(categoryId)
        ? prev.filter((id) => id !== categoryId)
        : [...prev, categoryId],
    );
  };

  // const handleSelectAll = () => {
  //   if (selectedCategories.length === categories.length) {
  //     setSelectedCategories([]);
  //   } else {
  //     setSelectedCategories(categories.map((cat) => cat.id));
  //   }
  // };

  const handleReRunClick = () => {
    setIsSelectableMode(true);
    setSelectedCategories([]);
  };

  const handleRunClick = () => {
    if (selectedCategories.length === 0) {
      // If no categories selected, run all
      onRunAllProofread();
    } else {
      // Run only selected categories
      onRunAllProofread(selectedCategories);
    }
    // Don't exit selectable mode immediately - keep it active during loading
    // The mode will be reset when proofread completes or is cancelled
  };

  const handleCancelSelection = () => {
    // If proofread is running, we might want to stop it
    // For now, just exit selectable mode
    setIsSelectableMode(false);
    setSelectedCategories([]);
  };

  // Helper function to get category progress
  const getCategoryProgress = (categoryId: string) => {
    if (!runStatus?.data?.categories) return null;

    const category = runStatus.data.categories.find(
      (cat: any) => cat.categoryId === categoryId,
    );

    if (!category) return null;

    return {
      completed: category.completedRules,
      total: category.totalRules,
      status: category.status,
    };
  };

  // Helper function to calculate issue count (toolsUsed) for a category
  const getCategoryIssueCount = (categoryId: string) => {
    if (!runStatus?.data?.categories) return 0;

    const category = runStatus.data.categories.find(
      (cat: any) => cat.categoryId === categoryId,
    );

    if (!category || !category.results) return 0;

    // Count toolsUsed (issues) from all rules in this category
    let issueCount = 0;
    category.results.forEach((ruleResult: any) => {
      if (
        ruleResult.result?.toolsUsed &&
        Array.isArray(ruleResult.result?.toolsUsed)
      ) {
        issueCount += ruleResult.result?.toolsUsed.length;
      }
    });

    return issueCount;
  };

  // Calculate category issue percentages for progress bar
  const categoryIssueData = useMemo(() => {
    if (!runStatus?.data?.categories) {
      // Default state: show all categories with 0% width
      return Object.values(PROOFREAD_CATEGORY_CONFIGS).map((config) => ({
        slug: config.slug,
        color: config.color,
        percentage: 0,
        issueCount: 0,
      }));
    }

    const categoryData = runStatus.data.categories || [];

    console.log("API Response - categories:", categoryData);

    // Create a map of categoryId to category slug for easier lookup
    const categoryIdToSlug = new Map();
    categories.forEach((category) => {
      categoryIdToSlug.set(category.id, category.slug);
    });

    // Calculate issue counts once outside the loop
    const categoryIssueCounts = new Map<string, number>();

    categoryData.forEach((cat: any) => {
      const categorySlug = categoryIdToSlug.get(cat.categoryId);
      console.log(
        `Processing categoryId ${cat.categoryId} with slug ${categorySlug}`,
      );

      if (categorySlug) {
        // Calculate issue count for this category using toolsUsed from each rule
        const categoryIssueCount =
          cat.results?.reduce((count: number, result: any) => {
            const toolsUsed = result.result?.toolsUsed || [];
            console.log(
              `Category ${categorySlug}, Rule ${result.ruleTitle}: ${toolsUsed.length} tools used`,
              toolsUsed,
            );
            return count + toolsUsed.length;
          }, 0) || 0;

        console.log(
          `Category ${categorySlug} total issue count:`,
          categoryIssueCount,
        );
        categoryIssueCounts.set(categorySlug, categoryIssueCount);
      }
    });

    console.log("Final category issue counts map:", categoryIssueCounts);
    const totalIssues = Array.from(categoryIssueCounts.values()).reduce(
      (acc: number, curr: number) => acc + curr,
      0,
    );

    return Object.values(PROOFREAD_CATEGORY_CONFIGS).map((config) => {
      const issueCount = categoryIssueCounts.get(config.slug) || 0;
      console.log(`Category ${config.slug} final issue count:`, issueCount);

      const percentage = totalIssues > 0 ? (issueCount / totalIssues) * 100 : 0;
      console.log(
        `Category ${config.slug}: ${issueCount} issues,  ${percentage.toFixed(2)}% of ${totalIssues} total`,
      );

      return {
        slug: config.slug,
        color: config.color,
        percentage: Math.round(percentage),
        issueCount: issueCount,
      };
    });
  }, [runStatus, categories]);

  // Transform categoryIssueData to PlaybookExecuteProgress format
  const progressSegments = useMemo(() => {
    return (
      categoryIssueData
        // .filter((category) => category.issueCount > 0) // Removed filtering to show starting state
        .map((category) => ({
          label: category.slug,
          value: category.issueCount,
          color: category.color,
        }))
    );
  }, [categoryIssueData]);

  const isProofreadRunning = useMemo(() => {
    return isRunningAll || (executeProofreadMutation?.isPending ?? false);
  }, [isRunningAll, executeProofreadMutation?.isPending]);

  // Exit selectable mode when proofread completes (transitions from running to completed)
  useEffect(() => {
    const wasRunning = wasRunningRef.current;
    const isCurrentlyRunning = isProofreadRunning;

    // Update ref for next render
    wasRunningRef.current = isCurrentlyRunning;

    // Only exit selectable mode when transitioning from running to completed
    if (
      wasRunning &&
      !isCurrentlyRunning &&
      runStatus?.data?.status === "completed" &&
      isSelectableMode
    ) {
      setIsSelectableMode(false);
      setSelectedCategories([]);
    }
  }, [runStatus?.data?.status, isSelectableMode, isProofreadRunning]);

  return (
    <div className="flex h-full flex-col">
      {/* Progress Bar - Top Section */}
      <div className="mb-1 p-4">
        <h1 className="text-xs font-semibold text-secondary">Proofread</h1>
        <div className="pt-1 text-2xs font-medium text-tertiary">
          Proofread flags errors and suggests quick fixes.
        </div>
      </div>

      {/* Progress Bar */}
      <div className="px-4">
        <PlaybookExecuteProgress
          segments={progressSegments}
          showLabels={false}
          className="h-3"
        />
      </div>

      <div className="mt-4 flex-1 overflow-auto px-4 pb-4">
        <div className="grid grid-cols-2 gap-3 xs:grid-cols-2 md:grid-cols-3">
          {categories.map((category) => {
            const progress = getCategoryProgress(category.id);
            const isRunning = progress && progress.status === "running";

            // Check if proofread is completed and category has results
            const isProofreadCompleted =
              runStatus?.data?.status === "completed";
            const categoryData = runStatus?.data?.categories?.find(
              (cat: any) => cat.categoryId === category.id,
            );
            const categoryExecutionId = categoryData?.categoryExecutionId;
            const isClickable = isProofreadCompleted;

            // Get category configuration
            const CategoryIcon = getCategoryIcon(category.slug);
            const categoryColor = getCategoryColor(category.slug);

            // Get issue count
            const issueCount = getCategoryIssueCount(category.id);

            const isCategoryChecked = selectedCategories.includes(category.id);

            return (
              <div
                key={category.id}
                className={cn(
                  "min-h-[120px] rounded-md border-[0.5px] border-border-subtle bg-block-bg p-3 drop-shadow-xs transition-shadow hover:shadow-sm",
                  isClickable && "cursor-pointer",
                  isCategoryChecked &&
                    isSelectableMode &&
                    !isProofreadRunning &&
                    "bg-back-bg",
                )}
                onClick={() => {
                  // Disable category selection when proofread is running
                  if (isSelectableMode && !isProofreadRunning) {
                    handleCategoryToggle(category.id);
                  } else if (!isProofreadRunning && isClickable) {
                    onCategorySelect?.(
                      category,
                      currentRunId || undefined,
                      categoryData,
                      categoryExecutionId,
                    );
                  }
                }}
              >
                <div className="flex flex-col gap-3">
                  {/* Category Icon - Top Row */}
                  <div className="flex items-center justify-between gap-2">
                    {isSelectableMode && !isProofreadRunning ? (
                      <Checkbox
                        checked={isCategoryChecked}
                        onCheckedChange={() =>
                          handleCategoryToggle(category.id)
                        }
                        className="size-4 data-[state=checked]:border-transparent data-[state=checked]:bg-primary-active"
                        onClick={(e) => e.stopPropagation()}
                      />
                    ) : isRunning || isProofreadRunning ? (
                      <Loader2 className="size-4 animate-spin text-tertiary" />
                    ) : (
                      <CategoryIcon className="size-4 text-primary" />
                    )}

                    <div className="flex items-center gap-1">
                      {/* Color square */}
                      <div
                        className={cn(
                          "size-2 rounded-full",
                          isRunning ? "bg-tertiary" : categoryColor,
                        )}
                      />
                      {/* Issue count */}
                      <div className="text-xs font-semibold">{issueCount}</div>
                    </div>
                  </div>

                  {/* Category Title - Second Row */}
                  <div
                    className={cn(
                      "flex items-center justify-between text-xs font-semibold",
                      isRunning ? "text-tertiary" : "text-primary",
                    )}
                  >
                    {category.title}
                  </div>

                  {/* Category Description */}
                  <p
                    className={cn(
                      "text-xs",
                      isRunning ? "text-tertiary" : "text-secondary",
                    )}
                    title={category.description}
                  >
                    {category.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Button Section - Bottom Right */}
      <div className="border-t-[0.5px] border-border-subtle p-4">
        <div className="flex justify-end gap-2">
          {isSelectableMode ? (
            <>
              {/* Selectable mode buttons */}
              {/* <Button
                onClick={handleSelectAll}
                variant="outline"
                size="sm"
                className="px-3 py-1.5"
              >
                {selectedCategories.length === categories.length
                  ? "Deselect All"
                  : "Select All"}
              </Button> */}

              <Button
                onClick={handleCancelSelection}
                variant="outline"
                size="sm"
                disabled={isProofreadRunning}
              >
                Cancel
              </Button>

              <Button
                onClick={handleRunClick}
                loading={isProofreadRunning}
                disabled={selectedCategories.length === 0 || isProofreadRunning}
                size="sm"
              >
                Re-run Proofread
              </Button>
            </>
          ) : (
            <>
              {/* Normal mode buttons */}
              {/* <Button
                onClick={() => onRunAllProofread()}
                loading={isProofreadRunning}
                size="sm"
                className="px-3"
              >
                {isProofreadRunning
                  ? "Running..."
                  : "Run Proofread"}
              </Button> */}

              {/* Re-run Button - only show when there are completed results */}
              {runStatus?.data?.status === "completed" ? (
                <Button
                  onClick={handleReRunClick}
                  size="sm"
                  className="px-3 py-1.5"
                  disabled={isProofreadRunning}
                >
                  Rerun Proofread
                  <ChevronRight className="size-3" />
                </Button>
              ) : (
                <Button
                  onClick={() => onRunAllProofread()}
                  loading={isProofreadRunning}
                  disabled={isProofreadRunning}
                  size="sm"
                  className="px-3"
                >
                  Run Proofread
                </Button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
