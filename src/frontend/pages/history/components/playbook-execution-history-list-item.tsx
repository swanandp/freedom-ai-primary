import { formatDistanceToNowStrict } from "date-fns";
import { X } from "lucide-react";
import { PlaybookIcon } from "@/frontend/assets/icons/playbook-icon";
import { Button } from "@/frontend/components/ui/button";
import type { PlaybookExecutionHistoryItem } from "@/frontend/hooks/playbook/useInfinitePlaybookExecutions";

interface PlaybookExecutionHistoryListItemProps {
  execution: PlaybookExecutionHistoryItem;
  height: number;
  transform: string;
  onItemClick: (execution: PlaybookExecutionHistoryItem) => void;
  onDeleteRequest: (execution: PlaybookExecutionHistoryItem) => void;
}

const PlaybookExecutionHistoryListItem = ({
  execution,
  height,
  transform,
  onItemClick,
  onDeleteRequest,
}: PlaybookExecutionHistoryListItemProps) => {
  const executedAtRaw = execution.completedAt ?? execution.startedAt ?? null;
  const executedAt = executedAtRaw ? new Date(executedAtRaw) : null;

  const relativeTime =
    executedAt && !Number.isNaN(executedAt.getTime())
      ? formatDistanceToNowStrict(executedAt, {
          addSuffix: true,
        })
      : "Unknown";

  const title = execution.playbookTitle || "Untitled playbook";

  return (
    <div
      className="group absolute top-0 left-0 w-full cursor-pointer rounded-md hover:bg-elevated-subtle"
      style={{
        height: `${height}px`,
        transform,
      }}
      onClick={() => onItemClick(execution)}
    >
      <div className="flex items-center gap-3 p-1.5">
        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-elevated-subtle text-secondary group-hover:bg-block-bg">
          <PlaybookIcon height={12} width={12} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="line-clamp-1 text-xs font-medium text-secondary">
            {title}
          </div>
          <div className="flex items-center gap-2 text-xs font-medium text-neutral-mid">
            <span>Playbook · {relativeTime}</span>
          </div>
        </div>

        <Button
          size="icon"
          variant="ghost"
          onClick={(event) => {
            event.stopPropagation();
            onDeleteRequest(execution);
          }}
          className="hover:bg-transparent"
        >
          <X size={16} color="var(--tertiary)" />
        </Button>
      </div>
    </div>
  );
};

export { PlaybookExecutionHistoryListItem };
