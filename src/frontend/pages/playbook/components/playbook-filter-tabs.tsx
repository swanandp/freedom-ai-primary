import * as React from "react";
import { cva } from "class-variance-authority";

import { cn } from "@frontend/lib/utils";
import { Separator } from "@frontend/components/ui/separator";

const playbookFilterTabsVariants = cva(
  "inline-flex items-center gap-2 text-sm font-medium",
  {
    variants: {},
    defaultVariants: {},
  },
);

const playbookFilterTabTriggerVariants = cva(
  "inline-flex items-center justify-center px-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      state: {
        active: "text-foreground underline underline-offset-4 decoration-2",
        inactive: "text-muted-foreground hover:text-foreground/80 no-underline",
      },
    },
    defaultVariants: {
      state: "inactive",
    },
  },
);

interface PlaybookFilterTabsProps<T extends string>
  extends Omit<React.ComponentProps<"div">, "onChange"> {
  value: T;
  onValueChange: (value: T) => void;
  options: readonly { value: T; label: string }[];
}

/**
 * Playbook filter tabs component, showing all, private, and shared playbooks.
 */
function PlaybookFilterTabs<T extends string>({
  className,
  value,
  onValueChange,
  options,
  ...props
}: PlaybookFilterTabsProps<T>) {
  // Handle keyboard navigation for the filter tabs
  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const buttons = document.querySelectorAll<HTMLButtonElement>(
      "[data-filter-tab-trigger]",
    );

    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const nextIndex =
        e.key === "ArrowRight"
          ? (index + 1) % options.length
          : (index - 1 + options.length) % options.length;
      buttons[nextIndex]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      buttons[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      buttons[buttons.length - 1]?.focus();
    }
  };

  return (
    <div
      role="tablist"
      aria-orientation="horizontal"
      className={cn(playbookFilterTabsVariants(), className)}
      {...props}
    >
      {options.map((option, index) => (
        <React.Fragment key={option.value}>
          <button
            role="tab"
            type="button"
            data-filter-tab-trigger
            aria-selected={value === option.value}
            tabIndex={value === option.value ? 0 : -1}
            className={cn(
              playbookFilterTabTriggerVariants({
                state: value === option.value ? "active" : "inactive",
              }),
            )}
            onClick={() => onValueChange(option.value)}
            onKeyDown={(e) => handleKeyDown(e, index)}
          >
            {option.label}
          </button>

          {/* Show separator between the first and second filter tab only as per figma design */}
          {index === 0 && (
            <Separator
              orientation="vertical"
              className="h-4 bg-black"
              decorative
              aria-hidden="true"
            />
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

export { PlaybookFilterTabs, type PlaybookFilterTabsProps };
