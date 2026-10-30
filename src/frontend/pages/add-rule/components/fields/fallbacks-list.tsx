import { UseFormSetValue, UseFormWatch } from "react-hook-form";
import { FallbackInput } from "./fallback-input";
import type { Fallback } from "@shared/types/playbook";

interface FallbacksListProps {
  watch: UseFormWatch<any>;
  setValue: UseFormSetValue<any>;
  enhancedFallbacks?: Fallback[];
  onApplyFallbackEnhancement?: (index: number) => void;
  onDismissFallbackEnhancement?: (index: number) => void;
  isEnhancing?: boolean;
}

/**
 * A list of fallbacks
 * @param watch - The watch function from react-hook-form
 * @param setValue - The setValue function from react-hook-form
 * @param enhancedFallbacks - Enhanced fallbacks from AI (optional)
 * @param onApplyFallbackEnhancement - Callback to apply enhanced fallback at index
 * @param onDismissFallbackEnhancement - Callback to dismiss enhanced fallback at index
 * @param isEnhancing - Whether enhancement is in progress
 * @returns A list of fallbacks
 */
const FallbacksList = ({
  watch,
  setValue,
  enhancedFallbacks,
  onApplyFallbackEnhancement,
  onDismissFallbackEnhancement,
  isEnhancing,
}: FallbacksListProps) => {
  const fallbacks = watch("fallbacks") || [];

  /**
   * Renumber the list of fallbacks so their 'priority' field is sequential starting from 1.
   * This ensures correct ordering after add/remove operations.
   */
  const renumber = (items: any[]): any[] =>
    items.map((fb, i) => ({ ...fb, priority: i + 1 }));

  /**
   * Remove a fallback from the list.
   * @param index - The index of the fallback to remove.
   */
  const removeFallback = (index: number) => {
    const next = fallbacks.filter((_: any, i: number) => i !== index);
    setValue("fallbacks", renumber(next));
  };

  /**
   * Update a fallback in the list.
   * @param index - The index of the fallback to update.
   * @param value - The new value for the fallback.
   */
  const updateFallback = (index: number, value: string) => {
    const updated = [...fallbacks];
    updated[index] = { ...updated[index], text: value, priority: index + 1 };

    setValue("fallbacks", renumber(updated));
  };

  /**
   * Handle applying enhanced fallback that doesn't exist in form yet
   * @param index - The index of the fallback to apply.
   */
  const handleApplyNewFallback = (index: number) => {
    if (enhancedFallbacks?.[index]) {
      const currentFallbacks = [...fallbacks];

      // Add/replace the enhanced fallback at the specified index, normalize text
      const normalizedText = enhancedFallbacks[index].text?.trim() || "";
      currentFallbacks[index] = {
        ...enhancedFallbacks[index],
        text: normalizedText,
        priority: index + 1,
      } as Fallback;

      setValue("fallbacks", renumber(currentFallbacks));

      // Call the original handler to clean up enhanced data
      onApplyFallbackEnhancement?.(index);
    }
  };

  /**
   * Handle dismissing enhanced fallback that doesn't exist in form yet
   * @param index - The index of the fallback to dismiss.
   */
  const handleDismissNewFallback = (index: number) => {
    onDismissFallbackEnhancement?.(index);
  };

  /**
   * Determine the maximum number of fallbacks to show
   * This should include both existing form fallbacks and enhanced fallbacks
   */
  const maxFallbacks = Math.max(
    fallbacks.length,
    enhancedFallbacks?.length || 0,
  );

  return (
    <>
      {Array.from({ length: maxFallbacks }, (_, index) => {
        const existingFallback = fallbacks[index];
        const enhancedFallback = enhancedFallbacks?.[index];

        // If there's an existing fallback, show it with potential enhancement
        if (existingFallback) {
          return (
            <FallbackInput
              key={`existing-${index}`}
              index={index}
              value={existingFallback.text}
              onChange={(value) => updateFallback(index, value)}
              onRemove={() => removeFallback(index)}
              enhancedValue={enhancedFallback?.text}
              onApplyEnhancement={
                onApplyFallbackEnhancement
                  ? () => onApplyFallbackEnhancement(index)
                  : undefined
              }
              onDismissEnhancement={
                onDismissFallbackEnhancement
                  ? () => onDismissFallbackEnhancement(index)
                  : undefined
              }
              isEnhancing={isEnhancing}
            />
          );
        }

        // If there's no existing fallback but there's an enhanced one with non-empty text, show it
        if (enhancedFallback && enhancedFallback.text?.trim()) {
          return (
            <FallbackInput
              key={`enhanced-${index}`}
              index={index}
              value="" // Empty value since this fallback doesn't exist in form yet
              onChange={() => {}} // No-op since this is just for display
              onRemove={() => handleDismissNewFallback(index)} // Treat remove as dismiss for enhanced-only fallback
              enhancedValue={enhancedFallback.text}
              onApplyEnhancement={() => handleApplyNewFallback(index)}
              onDismissEnhancement={() => handleDismissNewFallback(index)}
              isEnhancing={isEnhancing}
            />
          );
        }

        // This shouldn't happen due to maxFallbacks calculation, but just in case
        return null;
      })}
    </>
  );
};

export { FallbacksList };
