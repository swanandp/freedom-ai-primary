import { Button } from "@/frontend/components/ui/button";
import { Plus } from "lucide-react";
import { CreatePlaybookButton } from "./create-playbook-button";

/**
 * Component displayed when there are no playbooks
 * @returns JSX element for empty state
 */
const PlaybookListEmpty = () => {
  return (
    <div className="flex h-3/4 items-center justify-center px-4">
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="space-y-2">
          <div className="text-sm font-medium text-primary">
            Your playbook shelf is empty.
          </div>

          <div className="max-w-xs text-xs text-secondary">
            Add your first playbook to start capturing rules, fallback
            positions, and red lines.
          </div>
        </div>

        <CreatePlaybookButton
          trigger={
            <Button
              variant="default"
              size="sm"
              className="flex items-center gap-2 text-xs"
            >
              <Plus size={12} />
              <span className="text-primary-on-button">Create Playbook</span>
            </Button>
          }
        />
      </div>
    </div>
  );
};

export { PlaybookListEmpty };
