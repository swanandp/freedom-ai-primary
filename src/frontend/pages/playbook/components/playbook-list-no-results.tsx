import { Button } from "@/frontend/components/ui/button";
import { Plus } from "lucide-react";
import { CreatePlaybookButton } from "./create-playbook-button";

/**
 * Component displayed when search returns no results
 * @returns JSX element for no search results state
 */
const PlaybookListNoResults = () => {
  return (
    <div className="flex h-[calc(100vh-350px)] items-center justify-center px-4">
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="space-y-1">
          <div className="text-sm font-medium text-primary">
            No playbooks match your search.
          </div>

          <div className="max-w-xs text-xs text-secondary">
            You can create a new one to get started
          </div>
        </div>

        <CreatePlaybookButton
          trigger={
            <Button
              variant="default"
              size="sm"
              className="flex items-center gap-2 text-2xs"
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

export { PlaybookListNoResults };
