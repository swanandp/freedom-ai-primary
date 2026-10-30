import { Skeleton } from "@/frontend/components/ui/skeleton";

const PlaybookListItemLoader = () => {
  return (
    <div className="w-full rounded-md border-[0.5px] border-border-subtle bg-block-bg p-2.5 drop-shadow-xs">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-6 rounded" />
            <Skeleton className="h-4 w-2/3" />
          </div>
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-4/5" />
          <div className="flex items-center gap-2 pt-1">
            <Skeleton className="h-3 w-16" />
          </div>
        </div>
        <Skeleton className="h-4 w-4" />
      </div>
    </div>
  );
};

/**
 * Component displayed when loading playbooks
 * @param count - The number of playbooks to load
 * @returns JSX element for loader state
 */
const PlaybookListLoader = ({ count }: { count: number }) => {
  return (
    <div className="space-y-5">
      {Array.from({ length: count }, (_, index) => (
        <PlaybookListItemLoader key={index} />
      ))}
    </div>
  );
};

export { PlaybookListLoader };
