import { Button } from "@frontend/components/ui/button";
import { RuleCardTextarea } from "./form-components";

interface AIEnhancedRuleFieldWrapperProps {
  originalValue: string;
  enhancedValue: string;
  isEnhancing?: boolean;
  onApplyEnhancement?: () => void;
  onDismissEnhancement?: () => void;
  placeholder?: string;
}

/**
 * A reusable component for displaying AI-enhanced values alongside original values
 * @param originalValue - The original user-entered value
 * @param enhancedValue - The AI-enhanced value
 * @param isEnhancing - Whether enhancement is in progress
 * @param onApplyEnhancement - Callback to apply the enhanced value
 * @param onDismissEnhancement - Callback to dismiss the enhanced value
 * @param placeholder - Placeholder for the enhanced value textarea
 */
const AIEnhancedRuleFieldWrapper = ({
  originalValue,
  enhancedValue,
  isEnhancing,
  onApplyEnhancement,
  onDismissEnhancement,
  placeholder = "Enhanced by AI",
}: AIEnhancedRuleFieldWrapperProps) => {
  return (
    <div className="space-y-2 rounded-md border border-border-subtle bg-back-bg px-5 py-3">
      {/* Original value as text */}
      <div className="text-xs text-primary">{originalValue}</div>

      {/* Enhanced value in textarea */}
      <RuleCardTextarea
        placeholder={placeholder}
        value={enhancedValue}
        disabled={isEnhancing}
        className="border-primary-active bg-white"
        readOnly
      />

      {/* Action buttons */}
      <div className="flex flex-row items-center justify-between gap-2 pt-6">
        {/* Dismiss button */}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onDismissEnhancement}
          disabled={isEnhancing || !onDismissEnhancement}
          className="text-2xs"
        >
          Dismiss
        </Button>

        {/* Apply changes button */}
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onApplyEnhancement}
          disabled={isEnhancing || !onApplyEnhancement}
          className="border-primary-active text-2xs text-primary-active hover:text-primary-active"
        >
          Apply Changes
        </Button>
      </div>
    </div>
  );
};

export { AIEnhancedRuleFieldWrapper };
