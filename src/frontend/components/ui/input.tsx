import * as React from "react";
import { LucideIcon } from "lucide-react";

import { cn } from "@frontend/lib/utils";

export interface InputProps extends React.ComponentProps<"input"> {
  startIcon?: LucideIcon;
  endIcon?: LucideIcon;
}

function Input({ className, type, startIcon, endIcon, ...props }: InputProps) {
  const StartIcon = startIcon;
  const EndIcon = endIcon;

  return (
    <div className="relative w-full">
      {StartIcon && (
        <div className="absolute top-1/2 left-1.5 -translate-y-1/2 transform">
          <StartIcon size={12} className="text-neutral-mid" />
        </div>
      )}

      <input
        type={type}
        data-slot="input"
        className={cn(
          "flex h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none selection:bg-primary selection:text-primary-foreground file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm dark:bg-input/30",
          "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
          "aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40",
          startIcon ? "pl-6" : "",
          endIcon ? "pr-6" : "",
          className,
        )}
        {...props}
      />

      {EndIcon && (
        <div className="absolute top-1/2 right-3 -translate-y-1/2 transform">
          <EndIcon className="text-neutral-mid" size={12} />
        </div>
      )}
    </div>
  );
}

export { Input };
