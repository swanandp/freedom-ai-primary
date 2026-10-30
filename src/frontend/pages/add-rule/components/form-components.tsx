import { FormLabel } from "@/frontend/components/ui/form";
import { Input, InputProps } from "@/frontend/components/ui/input";
import { Textarea } from "@/frontend/components/ui/textarea";
import { cn } from "@/frontend/lib/utils";
import { ComponentProps } from "react";

// Common styled components exported for use in field components

/**
 * A styled form label component
 */
export const RuleFormLabel = ({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) => {
  return (
    <FormLabel className={cn("text-2xs font-semibold text-primary", className)}>
      {children}
    </FormLabel>
  );
};

/**
 * A styled form input component
 */
export const RuleCardInput = ({ className, ref, ...props }: InputProps) => {
  return (
    <Input
      ref={ref}
      className={cn(
        "border border-border-subtle bg-back-bg text-xs placeholder:text-neutral-mid",
        className,
      )}
      {...props}
    />
  );
};

/**
 * A styled form textarea component
 */
export const RuleCardTextarea = ({
  className,
  ref,
  ...props
}: ComponentProps<typeof Textarea>) => {
  return (
    <Textarea
      ref={ref}
      className={cn(
        "max-h-60 min-h-15 border border-border-subtle bg-back-bg text-xs placeholder:text-neutral-mid",
        className,
      )}
      {...props}
    />
  );
};
