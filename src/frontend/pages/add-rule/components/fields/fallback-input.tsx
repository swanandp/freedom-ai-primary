import { CircleMinus } from "lucide-react";
import { RuleFormLabel, RuleCardTextarea } from "../form-components";
import { AIEnhancedRuleFieldWrapper } from "../ai-enhanced-rule-field-wrapper";

interface FallbackInputProps {
  index: number;
  value: string;
  onChange: (value: string) => void;
  onRemove: () => void;
  enhancedValue?: string;
  onApplyEnhancement?: () => void;
  onDismissEnhancement?: () => void;
  isEnhancing?: boolean;
}

/**
 * A component for adding a fallback
 * @param index - The index of the fallback
 * @param value - The value of the fallback
 * @param onChange - The function to call when the value changes
 * @param onRemove - The function to call when the fallback is removed
 * @param enhancedValue - Enhanced value from AI (optional)
 * @param onApplyEnhancement - Callback to apply the enhanced value
 * @param onDismissEnhancement - Callback to dismiss the enhanced value
 * @param isEnhancing - Whether enhancement is in progress
 */
const FallbackInput = ({
  index,
  value,
  onChange,
  onRemove,
  enhancedValue,
  onApplyEnhancement,
  onDismissEnhancement,
  isEnhancing,
}: FallbackInputProps) => {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <RuleFormLabel>
          Fallback {String(index + 1).padStart(2, "0")}
        </RuleFormLabel>
        <CircleMinus
          className="size-3 cursor-pointer text-tertiary"
          onClick={isEnhancing ? undefined : onRemove}
        />
      </div>
      {enhancedValue !== undefined && enhancedValue !== "" ? (
        <AIEnhancedRuleFieldWrapper
          originalValue={value}
          enhancedValue={enhancedValue}
          isEnhancing={isEnhancing}
          onApplyEnhancement={onApplyEnhancement}
          onDismissEnhancement={onDismissEnhancement}
        />
      ) : (
        <RuleCardTextarea
          placeholder="Enter acceptable alternative terms here"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={isEnhancing}
        />
      )}
    </div>
  );
};

export { FallbackInput };
