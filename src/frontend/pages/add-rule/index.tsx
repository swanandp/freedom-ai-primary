import { Button } from "@/frontend/components/ui/button";
import { ArrowLeft, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { RuleFormCard } from "./components/rule-form-card";
import { useCreateRule } from "@frontend/hooks/playbook/useCreateRule";
import { useUpdateRule } from "@frontend/hooks/playbook/useUpdateRule";
import { useDeleteRule } from "@frontend/hooks/playbook/useDeleteRule";
import { toast } from "sonner";
import { RuleListContent } from "@frontend/components/playbook/rule-list";
import { RuleFormData, Fallback } from "@/shared/types/playbook";

/** Normalize fallbacks before submission to ensure that only valid and clean entries are sent to the backend/system.
 * This fixes issues where users might add blank fallback rows, leading/trailing spaces, or leave gaps between items.
 * Without normalization, it could lead to:
 *  - Empty or whitespace-only fallbacks being saved (confusing UI/backend issues)
 *  - Out-of-order priorities (if skipped/removed items)
 *  - Extra spaces saved in text fields
 *
 * @param fallbacks - The fallbacks to normalize
 * @returns The normalized fallbacks
 */
const normalizeFallbacks = (fallbacks?: Fallback[]): Fallback[] => {
  return (fallbacks || [])
    .filter(
      (fb) => fb && typeof fb.text === "string" && fb.text.trim().length > 0,
    )
    .map((fb, idx) => ({
      text: fb.text.trim(),
      priority: idx + 1,
      ...(typeof fb.exampleLanguage === "string" &&
      fb.exampleLanguage.trim().length > 0
        ? { exampleLanguage: fb.exampleLanguage }
        : {}),
    }));
};

/**
 * Scrolls to the bottom of the rules list container
 */
const scrollToBottom = () => {
  // Find the scroll container using a stable data attribute
  const scrollContainer = document.querySelector(
    "[data-virtualized-list-scroll-container]",
  ) as HTMLElement;

  if (scrollContainer) {
    scrollContainer.scrollTop = scrollContainer.scrollHeight;
  }
};

/**
 * Page for adding a new rule to a playbook
 * @returns JSX element for the add rule page
 */
const AddRulePage = () => {
  const navigate = useNavigate();
  const { id: playbookId } = useParams<{ id: string }>();
  const createRule = useCreateRule();
  const updateRule = useUpdateRule();
  const deleteRule = useDeleteRule();

  const [showNewRuleFormCard, setShowNewRuleFormCard] = useState(false); // toggle to true if needed to show new rule form card by default on page load
  const [editingRuleIds, setEditingRuleIds] = useState<Set<string>>(new Set());

  // Show toast if playbookId is not present.
  // This would ideally never happen, but added to handle the error gracefully if it does.
  useEffect(() => {
    if (!playbookId) {
      toast.error("Unable to get playbook ID", {
        position: "bottom-center",
      });

      navigate(-1);
    }
  }, [playbookId, navigate]);

  // Scroll to bottom when the component mounts and showForm is true
  useEffect(() => {
    if (showNewRuleFormCard) {
      // Use a small delay to ensure the list is rendered
      const timer = setTimeout(scrollToBottom, 150);
      return () => clearTimeout(timer);
    }
  }, [showNewRuleFormCard]);

  /**
   * Handles creating a new rule with the provided form data
   * @param formData - The rule form data to submit
   */
  const handleSubmitRule = (formData: RuleFormData) => {
    if (!playbookId) return;

    // Normalize fallbacks before submitting
    const normalizedFallbacks: Fallback[] = normalizeFallbacks(
      formData.fallbacks,
    );

    createRule.mutate(
      {
        playbookId,
        title: formData.title,
        starting: formData.startingPosition,
        unacceptable: formData.unacceptablePosition,
        fallbacks: normalizedFallbacks,
        exampleLanguage: formData.exampleLanguage,
      },
      {
        onSuccess: () => {
          toast.success("Rule created successfully", {
            position: "bottom-center",
          });
          setShowNewRuleFormCard(false);
        },
        onError: (error) => {
          toast.error(error.message || "Failed to create rule", {
            position: "bottom-center",
          });
        },
      },
    );
  };

  /**
   * Cancels the new rule creation and hides the form
   */
  const handleDeleteNewRule = () => {
    setShowNewRuleFormCard(false);
  };

  /**
   * Shows the new rule form for creating a rule
   */
  const handleAddRule = () => {
    // Scroll happens automatically via useEffect when showForm becomes true
    setShowNewRuleFormCard(true);
  };

  /**
   * Initiates editing mode for a specific rule
   * @param ruleId - The ID of the rule to edit
   */
  const handleEditRule = (ruleId: string) => {
    setEditingRuleIds((prev) => {
      const newSet = new Set(prev);
      newSet.add(ruleId);
      return newSet;
    });
    setShowNewRuleFormCard(false); // Hide the new rule form when editing
  };

  /**
   * Cancels editing mode for a specific rule
   * @param ruleId - The ID of the rule to stop editing
   */
  const handleCancelEdit = (ruleId: string) => {
    setEditingRuleIds((prev) => {
      const newSet = new Set(prev);
      newSet.delete(ruleId);
      return newSet;
    });
  };

  /**
   * Updates an existing rule with new form data
   * @param ruleId - The ID of the rule to update
   * @param formData - The updated rule form data
   */
  const handleUpdateRule = (ruleId: string, formData: RuleFormData) => {
    if (!playbookId) return;

    // Normalize fallbacks before updating
    const normalizedFallbacks: Fallback[] = normalizeFallbacks(
      formData.fallbacks,
    );

    updateRule.mutate(
      {
        playbookId,
        ruleId,
        title: formData.title,
        starting: formData.startingPosition,
        unacceptable:
          formData.unacceptablePosition?.trim() === ""
            ? undefined
            : formData.unacceptablePosition,
        fallbacks: normalizedFallbacks,
        exampleLanguage: formData.exampleLanguage,
      },
      {
        onSuccess: () => {
          toast.success("Rule updated successfully", {
            position: "bottom-center",
          });
          // Remove this rule from editing set
          setEditingRuleIds((prev) => {
            const newSet = new Set(prev);
            newSet.delete(ruleId);
            return newSet;
          });
        },
        onError: (error) => {
          toast.error(error.message || "Failed to update rule", {
            position: "bottom-center",
          });
        },
      },
    );
  };

  /**
   * Deletes a rule from the playbook
   * @param ruleId - The ID of the rule to delete
   */
  const handleDeleteRule = (ruleId: string) => {
    if (!playbookId) return;

    deleteRule.mutate(
      {
        playbookId,
        ruleId,
      },
      {
        onSuccess: () => {
          toast.success("Rule deleted successfully", {
            position: "bottom-center",
          });
          // Remove this rule from editing set
          setEditingRuleIds((prev) => {
            const newSet = new Set(prev);
            newSet.delete(ruleId);
            return newSet;
          });
        },
        onError: (error) => {
          toast.error(error.message || "Failed to delete rule", {
            position: "bottom-center",
          });
        },
      },
    );
  };

  return (
    <div className="flex h-full min-h-0 flex-col py-2">
      {/* Header */}
      <div className="mb-4 flex h-8 flex-row items-center justify-between gap-1 px-5">
        <div className="flex flex-row items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(-1)}
            className="mr-2 flex size-4 items-center justify-center hover:bg-transparent"
          >
            <ArrowLeft size={16} className="text-primary" />
          </Button>

          <div className="text-sm font-medium text-secondary">Edit Rules</div>
        </div>

        <Button
          variant="outline"
          className="h-8 border-primary-active text-primary-active hover:text-primary-active"
          onClick={handleAddRule}
          disabled={showNewRuleFormCard}
        >
          <Plus size={12} />
          <span className="text-2xs font-semibold">New Rule</span>
        </Button>
      </div>

      {/* Rules List */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <RuleListContent
          playbookId={playbookId!}
          limit={12}
          onCreateRule={handleAddRule}
          editable={true}
          onEdit={handleEditRule}
          editingRuleIds={editingRuleIds}
          onCancelEdit={handleCancelEdit}
          onUpdateRule={handleUpdateRule}
          onDeleteRule={handleDeleteRule}
          isUpdating={updateRule.isPending || deleteRule.isPending}
          className="flex-1 px-5"
          gap={16}
          paddingEnd={16}
          footer={
            showNewRuleFormCard && playbookId
              ? (ruleCount) => (
                  <div className="pb-5">
                    <RuleFormCard
                      ruleNumber={ruleCount + 1}
                      onDelete={handleDeleteNewRule}
                      onSubmit={handleSubmitRule}
                      isSubmitting={createRule.isPending}
                      mode="add"
                      playbookId={playbookId}
                    />
                  </div>
                )
              : undefined
          }
        />
      </div>
    </div>
  );
};

export { AddRulePage };
