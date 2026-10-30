import { Control } from "react-hook-form";
import {
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from "@frontend/components/ui/form";
import { RuleFormLabel, RuleCardTextarea } from "../form-components";
import { AIEnhancedRuleFieldWrapper } from "../ai-enhanced-rule-field-wrapper";

interface UnacceptablePositionFieldProps {
  control: Control<any>;
  enhancedValue?: string;
  onApplyEnhancement?: () => void;
  onDismissEnhancement?: () => void;
  isEnhancing?: boolean;
}

/**
 * A field for adding an unacceptable position
 * @param control - The control function from react-hook-form
 * @param enhancedValue - Enhanced value from AI (optional)
 * @param onApplyEnhancement - Callback to apply the enhanced value
 * @param onDismissEnhancement - Callback to dismiss the enhanced value
 * @param isEnhancing - Whether enhancement is in progress
 */
const UnacceptablePositionField = ({
  control,
  enhancedValue,
  onApplyEnhancement,
  onDismissEnhancement,
  isEnhancing,
}: UnacceptablePositionFieldProps) => {
  return (
    <FormField
      control={control}
      name="unacceptablePosition"
      render={({ field }) => (
        <FormItem>
          <RuleFormLabel>Unacceptable Position</RuleFormLabel>
          <FormControl>
            {enhancedValue ? (
              <AIEnhancedRuleFieldWrapper
                originalValue={field.value}
                enhancedValue={enhancedValue}
                isEnhancing={isEnhancing}
                onApplyEnhancement={onApplyEnhancement}
                onDismissEnhancement={onDismissEnhancement}
              />
            ) : (
              <RuleCardTextarea
                placeholder={`Language or omissions that fall outside the acceptable scope — typically anything weaker than the start or fallback positions.\n\nDefault : The clause deviates from the preferred position and permitted fallbacks.`}
                {...field}
                className="min-h-31.5"
                disabled={isEnhancing}
              />
            )}
          </FormControl>
          <FormMessage className="text-2xs text-red-700" />
        </FormItem>
      )}
    />
  );
};

export { UnacceptablePositionField };
