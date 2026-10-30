import { Button } from "@/frontend/components/ui/button";
import { Plus } from "lucide-react";

interface RuleListNoResultsProps {
  onCreateRule: () => void;
}

/**
 * Component displayed when search returns no results
 * @param onCreateRule - Callback to create a new rule
 * @returns JSX element for no search results state
 */
const RuleListNoResults = ({ onCreateRule }: RuleListNoResultsProps) => {
  return (
    <div className="flex h-3/4 items-center justify-center px-4">
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="space-y-1">
          <div className="text-sm font-medium text-primary">
            No rules match your search.
          </div>

          <div className="max-w-xs text-xs text-secondary">
            You can create a new one to get started
          </div>
        </div>

        <Button
          variant="default"
          size="sm"
          onClick={onCreateRule}
          className="flex items-center gap-2 text-2xs"
        >
          <Plus size={12} className="text-primary-on-button" />
          <span className="text-primary-on-button">New Rule</span>
        </Button>
      </div>
    </div>
  );
};

export { RuleListNoResults };
