import { Skeleton } from "@/frontend/components/ui/skeleton";

const PlaybookExecuteRuleListItemLoader = () => {
  return (
    <div className="mb-2 w-full rounded-md border border-border-subtle bg-block-bg p-2.5 drop-shadow-xs">
      <div className="flex items-center justify-between gap-3">
        <div className="flex w-full items-center gap-2">
          {/* Circle indicator skeleton */}
          <Skeleton className="size-2 shrink-0 rounded-full" />
          {/* Rule title skeleton */}
          <Skeleton className="h-3 w-2/3" />
        </div>
        {/* Chevron skeleton */}
        <Skeleton className="size-3 shrink-0" />
      </div>
    </div>
  );
};

/**
 * Loader component for playbook execution rule list
 * Shows skeleton loaders matching the rule item design
 */
const PlaybookExecuteRuleListLoader = ({ count }: { count: number }) => {
  return (
    <div className="space-y-0">
      {Array.from({ length: count }, (_, index) => (
        <PlaybookExecuteRuleListItemLoader key={index} />
      ))}
    </div>
  );
};

export { PlaybookExecuteRuleListLoader };
