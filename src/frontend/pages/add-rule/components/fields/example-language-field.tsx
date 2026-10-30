import { Control, UseFormSetValue } from "react-hook-form";
import { CircleMinus } from "lucide-react";
import { Button } from "@frontend/components/ui/button";
import { FormControl, FormField, FormItem } from "@frontend/components/ui/form";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@frontend/components/ui/collapsible";
import { RuleFormLabel, RuleCardTextarea } from "../form-components";
import { AIEnhancedRuleFieldWrapper } from "../ai-enhanced-rule-field-wrapper";
import { useState } from "react";

interface ExampleLanguageFieldProps {
  control: Control<any>;
  setValue: UseFormSetValue<any>;
  initialOpen?: boolean;
  enhancedValue?: string;
  onApplyEnhancement?: () => void;
  onDismissEnhancement?: () => void;
  isEnhancing?: boolean;
}

/**
 * A field for adding an example language
 * @param control - The control function from react-hook-form
 * @param setValue - The setValue function from react-hook-form
 * @param initialOpen - Whether the field should be open initially
 * @param enhancedValue - Enhanced value from AI (optional)
 * @param onApplyEnhancement - Callback to apply the enhanced value
 * @param onDismissEnhancement - Callback to dismiss the enhanced value
 * @param isEnhancing - Whether enhancement is in progress
 */
const ExampleLanguageField = ({
  control,
  setValue,
  initialOpen = false,
  enhancedValue,
  onApplyEnhancement,
  onDismissEnhancement,
  isEnhancing,
}: ExampleLanguageFieldProps) => {
  const [exampleLanguageOpen, setExampleLanguageOpen] = useState(initialOpen);

  return (
    <Collapsible
      open={exampleLanguageOpen}
      onOpenChange={setExampleLanguageOpen}
    >
      <CollapsibleTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="h-5.5 border border-border-subtle bg-block-bg px-3 py-1 text-2xs font-medium"
          disabled={exampleLanguageOpen || isEnhancing}
        >
          Add example language
        </Button>
      </CollapsibleTrigger>

      <CollapsibleContent className="mt-4">
        <FormField
          control={control}
          name="exampleLanguage.starting"
          render={({ field }) => (
            <FormItem>
              <RuleFormLabel className="flex items-center justify-between">
                Starting Position Example Language
                <CircleMinus
                  className="size-3 cursor-pointer text-tertiary"
                  onClick={() => {
                    setExampleLanguageOpen(false);
                    setValue("exampleLanguage", undefined);
                  }}
                />
              </RuleFormLabel>
              <FormControl>
                {enhancedValue ? (
                  <AIEnhancedRuleFieldWrapper
                    originalValue={field.value || ""}
                    enhancedValue={enhancedValue}
                    isEnhancing={isEnhancing}
                    onApplyEnhancement={onApplyEnhancement}
                    onDismissEnhancement={onDismissEnhancement}
                  />
                ) : (
                  <RuleCardTextarea
                    placeholder="Write a sample clause to guide suggestions"
                    {...field}
                    disabled={isEnhancing}
                  />
                )}
              </FormControl>
            </FormItem>
          )}
        />
      </CollapsibleContent>
    </Collapsible>
  );
};

export { ExampleLanguageField };
