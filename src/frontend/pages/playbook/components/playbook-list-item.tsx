import { VirtualItem } from "@tanstack/react-virtual";
import { Book } from "lucide-react";
import { PlaybookItem } from "@/frontend/hooks/playbook/useInfinitePlaybooks";
import { PlaybookListItemMenu } from "./playbook-list-item-menu";
import { useNavigate } from "react-router";

interface PlaybookListItemProps {
  item: VirtualItem;
  playbook: PlaybookItem;
}

/**
 * Component displayed for each playbook in the list
 * @param item - The virtual item
 * @param playbook - The playbook
 * @returns JSX element for the playbook list item
 */
const PlaybookListItem = ({ item, playbook }: PlaybookListItemProps) => {
  const navigate = useNavigate();

  /**
   * Handles the item click event
   */
  const handleItemClick = () => {
    navigate(`/home/playbook/${playbook.playbookId}`);
  };

  return (
    <div
      className="group absolute top-0 left-0 w-full cursor-pointer"
      style={{
        height: `${item.size}px`,
        transform: `translateY(${item.start}px)`,
      }}
      onClick={handleItemClick}
    >
      <div className="rounded-md border-[0.5px] border-border-subtle bg-block-bg p-2.5 drop-shadow-xs">
        <div className="flex flex-col gap-2">
          {/* First row: Icon, Title, and Menu Button */}
          <div className="flex items-center gap-1.5">
            <div className="flex h-4 w-4 items-center justify-center text-primary">
              <Book size={16} />
            </div>

            <div className="line-clamp-1 min-w-0 flex-1 text-xs text-primary">
              {playbook.title}
            </div>

            <PlaybookListItemMenu
              playbookId={playbook.playbookId}
              playbookTitle={playbook.title}
              playbookDescription={playbook.description}
              playbookVisibility={playbook.visibility}
            />
          </div>

          {/* Second row: Description and Rule count */}
          <div className="space-y-1">
            {playbook.description && (
              <div className="line-clamp-2 text-2xs text-secondary">
                {playbook.description}
              </div>
            )}

            <div className="flex items-center gap-1 text-2xs text-tertiary">
              <span>
                {playbook.ruleCount}{" "}
                {`rule${playbook.ruleCount === 1 ? "" : "s"}`}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export { PlaybookListItem };
