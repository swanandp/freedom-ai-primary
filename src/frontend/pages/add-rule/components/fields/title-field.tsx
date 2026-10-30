import { Control } from "react-hook-form";
import {
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from "@frontend/components/ui/form";
import { RuleFormLabel, RuleCardInput } from "../form-components";

interface TitleFieldProps {
  control: Control<any>;
  disabled?: boolean;
}

/**
 * A field for adding a title
 * @param control - The control function from react-hook-form
 * @param disabled - Whether the field is disabled
 */
const TitleField = ({ control, disabled }: TitleFieldProps) => {
  return (
    <FormField
      control={control}
      name="title"
      rules={{
        required: "Title is required",
        validate: (value) => value.trim().length > 0 || "Title cannot be empty",
      }}
      render={({ field }) => (
        <FormItem>
          <RuleFormLabel>Title*</RuleFormLabel>
          <FormControl>
            <RuleCardInput
              placeholder="Provide this clause a name"
              {...field}
              disabled={disabled}
            />
          </FormControl>
          <FormMessage className="text-2xs text-red-700" />
        </FormItem>
      )}
    />
  );
};

export { TitleField };
