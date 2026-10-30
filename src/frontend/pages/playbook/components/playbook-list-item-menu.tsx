import { useState } from "react";
import { Button } from "@/frontend/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/frontend/components/ui/dropdown-menu";
import { MoreVertical } from "lucide-react";
import { PlaybookVisibility } from "@shared/types/playbook";
import { SharePlaybookDialog } from "./share-playbook-dialog";
import { RenamePlaybookDialog } from "./rename-playbook-dialog";
import { PlaybookDeleteDialog } from "./playbook-delete-dialog";

interface PlaybookListItemMenuProps {
  playbookId: string;
  playbookTitle: string;
  playbookDescription: string | null;
  playbookVisibility: PlaybookVisibility;
}

/**
 * Component for the playbook list item menu with share, rename, and delete options
 * @param playbookId - The ID of the playbook
 * @param playbookTitle - The title of the playbook
 * @param playbookDescription - The description of the playbook
 * @param playbookVisibility - The visibility of the playbook
 * @returns JSX element for the playbook list item menu
 */
const PlaybookListItemMenu = ({
  playbookId,
  playbookTitle,
  playbookDescription,
  playbookVisibility,
}: PlaybookListItemMenuProps) => {
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [renameDialogOpen, setRenameDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  /**
   * Handles the share click event
   * @param event - The click event
   */
  const handleShareClick = (event: React.MouseEvent) => {
    event.stopPropagation();
    setShareDialogOpen(true);
  };

  /**
   * Handles the rename click event
   * @param event - The click event
   */
  const handleRenameClick = (event: React.MouseEvent) => {
    event.stopPropagation();
    setRenameDialogOpen(true);
  };

  /**
   * Handles the delete click event
   * @param event - The click event
   */
  const handleDeleteClick = (event: React.MouseEvent) => {
    event.stopPropagation();
    setDeleteDialogOpen(true);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
          <Button
            size="icon"
            variant="ghost"
            className="h-6 w-6 hover:bg-elevated-subtle"
          >
            <MoreVertical size={16} className="text-secondary" />
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" className="rounded-0 w-40 p-0">
          <DropdownMenuItem
            onClick={handleShareClick}
            className="rounded-none text-xs text-primary focus:bg-back-bg"
          >
            Share
          </DropdownMenuItem>

          <DropdownMenuSeparator className="my-0" />

          <DropdownMenuItem
            onClick={handleRenameClick}
            className="rounded-none text-xs text-primary focus:bg-back-bg"
          >
            Rename
          </DropdownMenuItem>

          <DropdownMenuSeparator className="my-0" />

          <DropdownMenuItem
            onClick={handleDeleteClick}
            className="rounded-none text-xs text-red-700 focus:bg-back-bg focus:text-red-700"
          >
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <SharePlaybookDialog
        playbookId={playbookId}
        title={playbookTitle}
        currentVisibility={playbookVisibility}
        open={shareDialogOpen}
        onOpenChange={setShareDialogOpen}
      />

      <RenamePlaybookDialog
        playbookId={playbookId}
        currentTitle={playbookTitle}
        currentDescription={playbookDescription}
        open={renameDialogOpen}
        onOpenChange={setRenameDialogOpen}
      />

      <PlaybookDeleteDialog
        playbook={{ id: playbookId, title: playbookTitle }}
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
      />
    </>
  );
};

export { PlaybookListItemMenu };
