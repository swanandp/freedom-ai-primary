import { Skeleton } from "@/frontend/components/ui/skeleton";

const HistoryListItemLoader = () => {
  return (
    <div className="w-full rounded-md">
      <div className="flex items-center gap-3 p-1.5">
        <Skeleton className="h-7 w-7 rounded-full" />

        <div className="min-w-0 flex-1 space-y-1">
          <Skeleton className="h-3 w-3/4" />
          <Skeleton className="h-3 w-12" />
        </div>

        <Skeleton className="h-4 w-4" />
      </div>
    </div>
  );
};

const HistoryListLoader = ({ count }: { count: number }) => {
  return (
    <div className="space-y-1">
      {Array.from({ length: count }, (_, index) => (
        <HistoryListItemLoader key={index} />
      ))}
    </div>
  );
};

export { HistoryListLoader };
