import { Control } from "react-hook-form";
import {
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from "@frontend/components/ui/form";
import { RuleFormLabel, RuleCardTextarea } from "../form-components";
import { AIEnhancedRuleFieldWrapper } from "../ai-enhanced-rule-field-wrapper";

interface StartingPositionFieldProps {
  control: Control<any>;
  enhancedValue?: string;
  onApplyEnhancement?: () => void;
  onDismissEnhancement?: () => void;
  isEnhancing?: boolean;
}

/**
 * A field for adding a starting position
 * @param control - The control function from react-hook-form
 * @param enhancedValue - Enhanced value from AI (optional)
 * @param onApplyEnhancement - Callback to apply the enhanced value
 * @param onDismissEnhancement - Callback to dismiss the enhanced value
 * @param isEnhancing - Whether enhancement is in progress
 */
const StartingPositionField = ({
  control,
  enhancedValue,
  onApplyEnhancement,
  onDismissEnhancement,
  isEnhancing,
}: StartingPositionFieldProps) => {
  return (
    <FormField
      control={control}
      name="startingPosition"
      rules={{
        required: "Starting position is required",
        validate: (value) =>
          value.trim().length > 0 || "Starting position cannot be empty",
      }}
      render={({ field }) => (
        <FormItem className="mb-1">
          <RuleFormLabel>Starting Position*</RuleFormLabel>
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
                placeholder="Preferred clause wording — how you would ideally draft it"
                {...field}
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

export { StartingPositionField };
