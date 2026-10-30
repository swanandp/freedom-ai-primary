import { Button } from "@/frontend/components/ui/button";
import { Input } from "@/frontend/components/ui/input";
import { ArrowLeft, Pencil, Play, Search } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import useDebounce from "@frontend/hooks/utils/useDebounce";
import { RuleListContent } from "@frontend/components/playbook/rule-list";
import { toast } from "sonner";
import { PlaybookDetails } from "@/frontend/hooks/playbook/usePlaybookRules";
import { Skeleton } from "@/frontend/components/ui/skeleton";

/**
 * Page for displaying the details of a playbook
 * @returns JSX element for the playbook details page
 */
const PlaybookDetailsPage = () => {
  const navigate = useNavigate();
  const { id: playbookId } = useParams<{ id: string }>();

  const [searchQuery, setSearchQuery] = useState("");
  const [playbookDetails, setPlaybookDetails] =
    useState<PlaybookDetails | null>(null);
  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  /**
   * Handles creating a new rule
   */
  const handleEditRules = () => {
    navigate(`/home/playbook/${playbookId}/add-rule`, {
      state: {
        playbookId,
      },
    });
  };

  /**
   * Handles running a playbook
   */
  const handleRunPlaybook = () => {
    if (playbookDetails?.ruleCount === 0) {
      toast.error("Unable to run playbook", {
        description: "No rules found",
        position: "bottom-center",
      });
      return;
    }

    if (!playbookId) {
      toast.error("Unable to run playbook", {
        description: "Playbook ID not found",
        position: "bottom-center",
      });
      return;
    }

    navigate(`/home/playbook/${playbookId}/execute`);
  };

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden px-5 py-2">
      {/* Header */}
      <div className="flex items-start justify-start gap-1">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate(-1)}
          className="mr-2 flex size-4 items-center justify-center hover:bg-transparent"
        >
          <ArrowLeft size={16} className="text-primary" />
        </Button>
        {playbookDetails ? (
          <div className="flex flex-col gap-0.5">
            <div className="text-sm font-medium text-secondary">
              {playbookDetails.title}
            </div>
            <div className="text-xs font-medium text-tertiary">
              {playbookDetails.ruleCount}{" "}
              {`rule${playbookDetails.ruleCount === 1 ? "" : "s"}`}
            </div>
          </div>
        ) : (
          // show loading until playbook details are fetched
          <div className="flex w-40 flex-col gap-0.5">
            <Skeleton className="mb-1 h-4 w-5/6 rounded" />
            <Skeleton className="h-3 w-2/5 rounded" />
          </div>
        )}
      </div>

      {/* Search Bar, New Rule Button, Execute Playbook Button */}
      <div className="my-2 flex h-8 gap-2">
        <Input
          endIcon={Search}
          type="search"
          placeholder="Search playbook"
          className="search-clear-hidden h-8 text-xs"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
        />

        {/* New Rule Button */}
        <Button
          variant="outline"
          className="h-8 border-primary-active text-primary-active hover:text-primary-active"
          onClick={handleEditRules}
        >
          <Pencil size={12} />
          <span className="text-2xs font-semibold">Edit Rules</span>
        </Button>

        {/* Exexute Playbook Button */}
        <Button
          size="icon"
          className="h-8 text-primary-active hover:text-primary-active"
          onClick={handleRunPlaybook}
          disabled={playbookDetails?.ruleCount === 0}
        >
          <Play size={12} className="text-primary-on-button" />
        </Button>
      </div>

      {/* Description */}
      <div className="flex flex-col gap-2 pt-2">
        {typeof playbookDetails?.description === "string" ? (
          <div className="text-xs text-secondary">
            {playbookDetails.description}
          </div>
        ) : (
          <Skeleton className="h-6 w-full rounded" />
        )}
      </div>

      {/* Rules List */}
      <div className="mt-4 flex min-h-0 flex-1 overflow-hidden">
        <RuleListContent
          playbookId={playbookId!}
          searchQuery={debouncedSearchQuery}
          onCreateRule={handleEditRules}
          setPlaybookDetails={setPlaybookDetails}
          className="flex-1"
          gap={16}
          paddingEnd={16}
        />
      </div>
    </div>
  );
};

export { PlaybookDetailsPage };
