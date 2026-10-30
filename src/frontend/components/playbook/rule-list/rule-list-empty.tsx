import { PlusIcon } from "lucide-react";
import { Button } from "@/frontend/components/ui/button";

interface RuleListEmptyProps {
  onAddRule: () => void;
}

/**
 * Component displayed when a playbook has no rules
 * @param onAddRule - Callback function to handle adding a new rule
 * @returns JSX element for empty state
 */
const RuleListEmpty = ({ onAddRule }: RuleListEmptyProps) => {
  return (
    <div className="flex h-3/4 grow-1 flex-col items-center justify-center gap-6">
      <div className="text-center">
        <h3 className="mb-1 text-sm font-medium text-primary">No Rules Yet</h3>

        <p className="text-xs text-secondary">
          Start by adding rules to build your playbook.
        </p>
      </div>

      <Button onClick={onAddRule} className="gap-2">
        <PlusIcon size={12} className="text-primary-on-button" />
        <span className="text-2xs font-semibold text-primary-on-button">
          Add New Rule
        </span>
      </Button>
    </div>
  );
};

export { RuleListEmpty };
