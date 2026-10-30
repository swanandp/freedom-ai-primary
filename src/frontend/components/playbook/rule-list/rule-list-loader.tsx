import { Skeleton } from "@/frontend/components/ui/skeleton";

const RuleListItemLoader = () => {
  return (
    <div className="w-full rounded-md border-[0.5px] border-border-subtle bg-block-bg p-2.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex w-full items-center gap-2">
          <Skeleton className="h-4 w-6 rounded" />
          <Skeleton className="h-4 w-2/3" />
        </div>
        <Skeleton className="h-4 w-4" />
      </div>
    </div>
  );
};

/**
 * Component displayed when loading playbook rules
 * @param count - The number of rules to load
 * @returns JSX element for loader state
 */
const RuleListLoader = ({ count }: { count: number }) => {
  return (
    <div className="space-y-5">
      {Array.from({ length: count }, (_, index) => (
        <RuleListItemLoader key={index} />
      ))}
    </div>
  );
};

export { RuleListLoader };
