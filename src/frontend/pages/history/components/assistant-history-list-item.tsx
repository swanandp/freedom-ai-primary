import type { Conversation } from "@prisma/client";
import { formatDistanceToNowStrict } from "date-fns";
import { X } from "lucide-react";
import { AssistantIcon } from "@/frontend/assets/icons/assistant-icon";
import { Button } from "@/frontend/components/ui/button";

interface AssistantHistoryListItemProps {
  conversation: Conversation;
  height: number;
  transform: string;
  onItemClick: (conversation: Conversation) => void;
  onDeleteRequest: (conversation: Conversation) => void;
}

const AssistantHistoryListItem = ({
  conversation,
  height,
  transform,
  onItemClick,
  onDeleteRequest,
}: AssistantHistoryListItemProps) => {
  const createdAt = conversation.createdAt
    ? new Date(conversation.createdAt)
    : null;

  const relativeTime =
    createdAt && !Number.isNaN(createdAt.getTime())
      ? formatDistanceToNowStrict(createdAt, {
          addSuffix: true,
        })
      : "Unknown";

  const title = conversation.title || "New conversation";

  return (
    <div
      key={`conversation:${conversation.id}`}
      className="group absolute top-0 left-0 w-full cursor-pointer rounded-md hover:bg-elevated-subtle"
      style={{
        height: `${height}px`,
        transform,
      }}
      onClick={() => onItemClick(conversation)}
    >
      <div className="flex items-center gap-3 p-1.5">
        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-elevated-subtle text-secondary group-hover:bg-block-bg">
          <AssistantIcon height={12} width={12} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="line-clamp-1 text-xs font-medium text-secondary">
            {title}
          </div>
          <div className="flex items-center gap-2 text-xs font-medium text-neutral-mid">
            <span>Assistant · {relativeTime}</span>
          </div>
        </div>

        <Button
          size="icon"
          variant="ghost"
          onClick={(event) => {
            event.stopPropagation();
            onDeleteRequest(conversation);
          }}
          className="hover:bg-transparent"
        >
          <X size={16} color="var(--tertiary)" />
        </Button>
      </div>
    </div>
  );
};

export { AssistantHistoryListItem };
