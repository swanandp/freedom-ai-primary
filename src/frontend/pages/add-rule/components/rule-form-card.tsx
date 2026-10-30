"use client";

import { useForm } from "react-hook-form";
import { Trash2, Sparkle } from "lucide-react";
import { Button } from "@frontend/components/ui/button";
import { Form } from "@frontend/components/ui/form";
import { TitleField } from "./fields/title-field";
import { StartingPositionField } from "./fields/starting-position-field";
import { ExampleLanguageField } from "./fields/example-language-field";
import { UnacceptablePositionField } from "./fields/unacceptable-position-field";
import { FallbacksList } from "./fields/fallbacks-list";
import { AddFallbackButton } from "./fields/add-fallback-button";
import { useEnhanceRule } from "@frontend/hooks/playbook";
import { useState } from "react";
import { toast } from "sonner";
import type { RuleFormData, EnhancedRuleData } from "@shared/types/playbook";
import { MAX_FALLBACKS } from "@shared/constants/playbook";

interface RuleFormCardProps {
  ruleNumber: number;
  onDelete?: () => void;
  onSubmit: (data: RuleFormData) => void;
  isSubmitting?: boolean;
  mode?: "add" | "edit";
  defaultValues?: Partial<RuleFormData>;
  onCancel?: () => void;
  ruleId?: string;
  playbookId: string;
}

/**
 * A form card for adding or editing a rule
 * @param ruleNumber - The number of the rule
 * @param onDelete - Callback when delete button is clicked
 * @param onSubmit - Callback when form is submitted
 * @param isSubmitting - Whether the form is currently submitting
 * @param mode - Whether this is for adding a new rule or editing an existing one
 * @param defaultValues - Default values for the form (used in edit mode)
 * @param onCancel - Callback when cancel button is clicked (edit mode only)
 * @param ruleId - The rule ID (required for enhancement in edit mode)
 * @param playbookId - The playbook ID (required for enhancement)
 */
const RuleFormCard = ({
  ruleNumber,
  onDelete,
  onSubmit,
  isSubmitting,
  mode = "add",
  defaultValues,
  onCancel,
  ruleId,
  playbookId,
}: RuleFormCardProps) => {
  const form = useForm<RuleFormData>({
    mode: "onTouched",
    defaultValues: {
      title: defaultValues?.title || "",
      startingPosition: defaultValues?.startingPosition || "",
      exampleLanguage: defaultValues?.exampleLanguage || undefined,
      unacceptablePosition: defaultValues?.unacceptablePosition || "",
      fallbacks: defaultValues?.fallbacks || [],
    },
  });

  // Enhancement state
  const [enhancedData, setEnhancedData] = useState<EnhancedRuleData | null>(
    null,
  );
  const enhanceRuleMutation = useEnhanceRule();

  // Check if there are fallbacks or starting example language in edit mode
  const hasFallbacks = (defaultValues?.fallbacks?.length || 0) > 0;
  const hasStartingExampleLanguage = !!defaultValues?.exampleLanguage?.starting;

  // Check if there are enhanced fallbacks with non-empty text
  const hasEnhancedFallbacks = Boolean(
    enhancedData?.fallbacks?.some((f) => f?.text?.trim()),
  );

  // Handle enhance button click
  const handleEnhance = async () => {
    // Trigger validation for required fields
    const titleValid = await form.trigger("title");
    const startingPositionValid = await form.trigger("startingPosition");

    // If validation fails, stop here and let FormMessage display errors
    if (!titleValid || !startingPositionValid) {
      return;
    }

    // Return if playbookId is not present
    if (!playbookId) {
      toast.error("Playbook ID is required for AI enhancement", {
        position: "bottom-center",
      });
      return;
    }

    // In edit mode, ensure ruleId is present
    if (mode === "edit" && !ruleId) {
      toast.error("Rule ID is required for AI enhancement in edit mode", {
        position: "bottom-center",
      });
      return;
    }

    // Get current form values
    const formValues = form.getValues();

    try {
      const result = await enhanceRuleMutation.mutateAsync({
        playbookId,
        mode: mode === "edit" ? "edit" : "add",
        ruleId: mode === "edit" ? ruleId : undefined,
        title: formValues.title,
        starting: formValues.startingPosition,
        unacceptable: formValues.unacceptablePosition,
        fallbacks: formValues.fallbacks,
        reasoning: undefined, // Add reasoning field if needed
      });

      if (result.success && result.data) {
        const enhancedRule = result.data.enhancedRule;
        setEnhancedData({
          ...enhancedRule,
          // Clamp the fallbacks to the MAX_FALLBACKS limit, even if the backend returns more than the allowed number of fallbacks.
          fallbacks: enhancedRule.fallbacks
            ? enhancedRule.fallbacks.slice(0, MAX_FALLBACKS)
            : undefined,
        });
      }
    } catch (error: any) {
      console.error("Failed to enhance rule:", error);
      toast.error("Failed to enhance rule. Please try again.", {
        description: error?.message || error?.response?.data?.message,
        position: "bottom-center",
      });
    }
  };

  // Handle apply enhancement for individual fields
  const handleApplyStarting = () => {
    if (enhancedData?.starting) {
      form.setValue("startingPosition", enhancedData.starting);
      setEnhancedData((prev) =>
        prev ? { ...prev, starting: undefined } : null,
      );
    } else {
      console.warn("Enhanced starting position is not present");
    }
  };

  /**
   * Handles applying the enhanced unacceptable position
   */
  const handleApplyUnacceptable = () => {
    if (enhancedData?.unacceptable) {
      form.setValue("unacceptablePosition", enhancedData.unacceptable);
      setEnhancedData((prev) =>
        prev ? { ...prev, unacceptable: undefined } : null,
      );
    } else {
      console.warn("Enhanced unacceptable position is not present");
    }
  };

  /**
   * Handles applying the enhanced example language starting position
   */
  const handleApplyExampleLanguage = () => {
    if (enhancedData?.exampleLanguage?.starting) {
      form.setValue(
        "exampleLanguage.starting",
        enhancedData.exampleLanguage.starting,
      );
      setEnhancedData((prev) =>
        prev ? { ...prev, exampleLanguage: undefined } : null,
      );
    } else {
      console.warn(
        "Enhanced example language starting position is not present",
      );
    }
  };

  /**
   * Handles applying the enhanced fallback
   */
  const handleApplyFallback = (index: number) => {
    if (enhancedData?.fallbacks?.[index]) {
      const currentFallbacks = form.getValues("fallbacks");
      const updatedFallbacks = [...currentFallbacks];

      /**
       * Ensure we have a slot for this fallback enhancement:
       * - The goal is to either update an existing fallback in the list, or insert a new one, while always keeping the array in sync with the MAX_FALLBACKS constraint.
       * - If the user clicks to apply an enhanced fallback at index i, but the fallbacks array is too short (e.g. user never added that many), we pad it so it can be inserted at the correct index.
       *
       * Why? Without this, enhancements could fail to apply, or overwrite the wrong fallback, if the array length doesn't match. This handles users who apply enhancements out of order, or after deleting rows.
       */
      while (updatedFallbacks.length <= index) {
        updatedFallbacks.push({
          text: "",
          priority: updatedFallbacks.length + 1,
        });
      }

      const enhancedFallback = enhancedData.fallbacks[index];
      // Always trim whitespace to avoid blank entries from being saved. This solves user-friendliness/data consistency issues.
      const normalizedText = enhancedFallback.text?.trim() || "";

      /**
       * If the user applies a fallback enhancement to an index that would exceed the MAX_FALLBACKS,
       * we clamp it to the last valid slot.
       * This prevents accidentally creating excess fallbacks, avoids array overrun,
       * and keeps the priorities in correct range.
       *
       * Without this, enhancements could be lost or assigned to a non-existent or invalid slot,
       * resulting in a mismatched UI and data structure.
       */
      const targetIndex = index >= MAX_FALLBACKS ? MAX_FALLBACKS - 1 : index;

      updatedFallbacks[targetIndex] = {
        ...enhancedFallback,
        text: normalizedText,
        priority: targetIndex + 1,
      };

      /**
       * After modifications, renumber all fallback priorities
       * and clamp the list to MAX_FALLBACKS.
       *
       * Why:
       * - Ensures fallback priorities are always sequential (1, 2, 3)
       * - Prevents UI confusion or backend errors from duplicate/missing priorities
       * - Truncates array so we never end up with more than the allowed maximum.
       *
       * This solves cases where after lots of adding/removing/applying enhancements,
       * priorities could fall out of sync or there could be excess blank slots.
       */
      const renumbered = updatedFallbacks
        .slice(0, MAX_FALLBACKS)
        .map((fb, i) => ({ ...fb, priority: i + 1 }));

      form.setValue("fallbacks", renumbered);

      // Remove this fallback from enhanced data
      setEnhancedData((prev) => {
        if (!prev?.fallbacks) return prev;
        const newFallbacks = [...prev.fallbacks];
        newFallbacks[index] = { text: "", priority: index + 1 };
        return { ...prev, fallbacks: newFallbacks };
      });
    } else {
      console.warn("Enhanced fallback is not present");
    }
  };

  /**
   * Handles dismissing the enhanced starting position
   */
  const handleDismissStarting = () => {
    setEnhancedData((prev) => (prev ? { ...prev, starting: undefined } : null));
  };

  /**
   * Handles dismissing the enhanced unacceptable position
   */
  const handleDismissUnacceptable = () => {
    setEnhancedData((prev) =>
      prev ? { ...prev, unacceptable: undefined } : null,
    );
  };

  /**
   * Handles dismissing the enhanced example language starting position
   */
  const handleDismissExampleLanguage = () => {
    setEnhancedData((prev) =>
      prev ? { ...prev, exampleLanguage: undefined } : null,
    );
  };

  /**
   * Handles dismissing the enhanced fallback
   */
  const handleDismissFallback = (index: number) => {
    setEnhancedData((prev) => {
      if (!prev?.fallbacks) return prev;

      const newFallbacks = [...prev.fallbacks];
      newFallbacks[index] = { text: "", priority: index + 1 };

      return { ...prev, fallbacks: newFallbacks };
    });
  };

  // Handle cancel - reset form to original default values
  const handleCancel = () => {
    form.reset({
      title: defaultValues?.title || "",
      startingPosition: defaultValues?.startingPosition || "",
      exampleLanguage: defaultValues?.exampleLanguage || undefined,
      unacceptablePosition: defaultValues?.unacceptablePosition || "",
      fallbacks: defaultValues?.fallbacks || [],
    });
    setEnhancedData(null);
    onCancel?.();
  };

  /** Before submitting the rule form, we need to normalize the data.
   * Normalization is essential for several reasons:
   * - Removes empty or whitespace-only fallbacks, preventing accidental submission of blanks.
   * - Trims leading/trailing whitespace so the backend receives clean text, ensuring consistency and reducing subtle bugs.
   * - Respects the MAX_FALLBACKS limit so users cannot submit more than the allowed number of fallbacks.
   * - Recalculates fallback priorities so that any changes from removal/addition/reordering of the list are kept correct and contiguous.
   * - It mirrors backend validation and avoids UI/backend mismatch.
   * - Also trims all main fields (title, positions) so server and DB data are normalized and downstream consumers have reliable data.
   */
  const normalizeAndSubmit = (values: RuleFormData) => {
    const normalizedFallbacks = (values.fallbacks || [])
      // Trim each fallback's text and keep all property values
      .map((fb) => ({ ...fb, text: (fb.text || "").trim() }))
      // Remove fallbacks that are now empty after trim
      .filter((fb) => fb.text.length > 0)
      // Limit to the allowed number of fallbacks
      .slice(0, MAX_FALLBACKS)
      // Reassign priorities so they're sequential after filtering
      .map((fb, i) => ({ ...fb, priority: i + 1 }));

    const payload: RuleFormData = {
      title: values.title.trim(),
      startingPosition: values.startingPosition.trim(),
      exampleLanguage: values.exampleLanguage?.starting?.trim()
        ? { starting: values.exampleLanguage.starting.trim() }
        : undefined,
      unacceptablePosition: values.unacceptablePosition.trim(),
      fallbacks: normalizedFallbacks,
    };

    onSubmit(payload);
  };

  // Watch form values for button validation in edit mode
  const titleValue = form.watch("title");
  const startingPositionValue = form.watch("startingPosition");
  const fallbackValues = form.watch("fallbacks");
  const hasFormFallbacks = (fallbackValues?.length || 0) > 0;

  // In add mode, disable submit if required fields are empty
  const isSubmitDisabled =
    isSubmitting ||
    enhanceRuleMutation.isPending ||
    // disable save rule if title or starting position is empty
    (mode === "add" && (!titleValue?.trim() || !startingPositionValue?.trim()));

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(normalizeAndSubmit)}
        className="flex flex-col gap-4"
      >
        <div className="rounded-md border border-border-subtle">
          {/* Header */}
          <div className="flex items-center justify-between p-3">
            {/* Rule Number */}
            <h3 className="text-xs font-semibold text-secondary">
              {String(ruleNumber).padStart(2, "0")}
            </h3>

            {/* Action Buttons */}
            <div className="flex items-center gap-2">
              {/* Enhance with AI Button - Show in both add and edit modes */}
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-6 w-9 border-primary-active"
                onClick={handleEnhance}
                loading={enhanceRuleMutation.isPending}
                disabled={enhanceRuleMutation.isPending || isSubmitting}
              >
                {/* Hide sprakle icon when loading is true, as we show spinner instead */}
                {!enhanceRuleMutation.isPending && (
                  <Sparkle className="size-3 text-primary-active" />
                )}
              </Button>

              {/* Delete Rule Button */}
              {onDelete && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-6 w-9 border-red-700"
                  onClick={onDelete}
                  disabled={enhanceRuleMutation.isPending || isSubmitting}
                >
                  <Trash2 className="size-3 text-red-700" />
                </Button>
              )}
            </div>
          </div>

          <div className="space-y-6 px-3 pb-3">
            <TitleField
              control={form.control}
              disabled={enhanceRuleMutation.isPending || !!isSubmitting}
            />

            <StartingPositionField
              control={form.control}
              enhancedValue={
                enhanceRuleMutation.isPending
                  ? undefined
                  : enhancedData?.starting
              }
              onApplyEnhancement={handleApplyStarting}
              onDismissEnhancement={handleDismissStarting}
              isEnhancing={enhanceRuleMutation.isPending || !!isSubmitting}
            />

            {/* Always render example language so the add button is available in edit mode */}
            <ExampleLanguageField
              control={form.control}
              setValue={form.setValue}
              initialOpen={mode === "edit" && hasStartingExampleLanguage}
              enhancedValue={
                enhanceRuleMutation.isPending
                  ? undefined
                  : enhancedData?.exampleLanguage?.starting
              }
              onApplyEnhancement={handleApplyExampleLanguage}
              onDismissEnhancement={handleDismissExampleLanguage}
              isEnhancing={enhanceRuleMutation.isPending || !!isSubmitting}
            />

            {/* Show fallbacks list when the user adds one, when editing existing ones, or when AI provides them */}
            {(mode === "add" ||
              (mode === "edit" && hasFallbacks) ||
              hasFormFallbacks ||
              hasEnhancedFallbacks) && (
              <FallbacksList
                watch={form.watch}
                setValue={form.setValue}
                enhancedFallbacks={
                  enhanceRuleMutation.isPending
                    ? undefined
                    : enhancedData?.fallbacks
                }
                onApplyFallbackEnhancement={handleApplyFallback}
                onDismissFallbackEnhancement={handleDismissFallback}
                isEnhancing={enhanceRuleMutation.isPending || !!isSubmitting}
              />
            )}

            <UnacceptablePositionField
              control={form.control}
              enhancedValue={
                enhanceRuleMutation.isPending
                  ? undefined
                  : enhancedData?.unacceptable
              }
              onApplyEnhancement={handleApplyUnacceptable}
              onDismissEnhancement={handleDismissUnacceptable}
              isEnhancing={enhanceRuleMutation.isPending || !!isSubmitting}
            />

            {/* Show add fallback button in both modes */}
            <AddFallbackButton
              watch={form.watch}
              setValue={form.setValue}
              disabled={enhanceRuleMutation.isPending || !!isSubmitting}
            />
          </div>

          {/* Action Buttons */}
          <div className="flex flex-row items-center justify-end gap-2 p-3">
            {/* Cancel Button - Only show in edit mode */}
            {mode === "edit" && (
              <Button
                type="button"
                variant="outline"
                onClick={handleCancel}
                disabled={isSubmitting || enhanceRuleMutation.isPending}
              >
                <span className="text-2xs">Cancel</span>
              </Button>
            )}

            {/* Submit Button */}
            <Button
              type="submit"
              loading={isSubmitting}
              disabled={isSubmitDisabled}
            >
              <span className="text-2xs text-primary-on-button">
                {mode === "edit" ? "Update Rule" : "Save Rule"}
              </span>
            </Button>
          </div>
        </div>
      </form>
    </Form>
  );
};

export { RuleFormCard };
