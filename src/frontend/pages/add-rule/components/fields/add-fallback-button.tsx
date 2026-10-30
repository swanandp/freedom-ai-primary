import { Plus } from "lucide-react";
import { UseFormSetValue, UseFormWatch } from "react-hook-form";
import { Button } from "@frontend/components/ui/button";
import { Fallback } from "@/shared/types/playbook";
import { MAX_FALLBACKS } from "@shared/constants/playbook";

interface AddFallbackButtonProps {
  watch: UseFormWatch<any>;
  setValue: UseFormSetValue<any>;
  disabled?: boolean;
}

/**
 * A button for adding a fallback
 * @param watch - The watch function from react-hook-form
 * @param setValue - The setValue function from react-hook-form
 * @param disabled - Whether the button is disabled
 */
const AddFallbackButton = ({
  watch,
  setValue,
  disabled,
}: AddFallbackButtonProps) => {
  const fallbacks = watch("fallbacks") || [];

  const addFallback = () => {
    if (fallbacks.length < MAX_FALLBACKS) {
      /**
       * We normalize fallback priorities here to ensure they are always sequential and correct
       * before adding a new fallback. This prevents issues where, due to user edits, removals,
       * or enhancements, the priorities could become out of order, duplicated, or have gaps.
       *
       * Why is this needed?
       * - The UI allows users to add, remove, and enhance fallbacks in any order.
       * - Over time, priorities could become non-contiguous (e.g., [1,3] or [2,2]).
       * - When we add a new fallback, we want its priority (used for sorting and business logic)
       *   to be correct and not collide with existing ones.
       * - By always re-assigning 1-based priorities to the current list before appending,
       *   we maintain data integrity, avoid backend bugs, and keep the form state predictable.
       */
      const normalizedExisting = fallbacks.map((fb: any, i: number) => ({
        ...fb,
        priority: i + 1,
      }));
      const nextIndex = normalizedExisting.length;
      const newFallback: Fallback = { text: "", priority: nextIndex + 1 };

      setValue("fallbacks", [...normalizedExisting, newFallback]);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      className="h-7"
      onClick={addFallback}
      disabled={disabled || fallbacks.length >= MAX_FALLBACKS}
    >
      <Plus className="size-3 text-primary" />
      <span className="text-2xs font-medium text-secondary">Add fallback</span>
    </Button>
  );
};

export { AddFallbackButton };
